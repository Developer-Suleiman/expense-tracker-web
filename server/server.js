const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
require('dotenv').config();
const port = Number(process.env.PORT) || 5000;
const app = express();
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const session = require('express-session')
const MySQLStore = require('express-mysql-session')(session);




app.use(cors({
    origin: (origin, callback) => {
        const configuredOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
            .split(',')
            .map((configuredOrigin) => configuredOrigin.trim())
            .filter(Boolean);
        const isLocalDevelopmentOrigin = origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

        if (!origin || configuredOrigins.includes(origin) || isLocalDevelopmentOrigin) {
            return callback(null, true);
        }

        return callback(new Error('Origin is not allowed by CORS.'));
    },
    credentials: true
}));
app.use(express.json());

const cleanEmail = (email) => email.trim().toLowerCase();
const isBcryptHash = (value) => /^\$2[aby]\$\d{2}\$/.test(value);
const buildTransactionDateTime = (transactionDate, transactionTime) => {
    if (!transactionDate) {
        throw new Error('Transaction date is required.');
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(transactionDate)) {
        throw new Error('Invalid transaction date.');
    }

    const safeTime = transactionTime || '00:00';
    if (!/^\d{2}:\d{2}$/.test(safeTime)) {
        throw new Error('Invalid transaction time.');
    }

    const [year, month, day] = transactionDate.split('-').map(Number);
    const dateCheck = new Date(year, month - 1, day);
    if (
        dateCheck.getFullYear() !== year
        || dateCheck.getMonth() !== month - 1
        || dateCheck.getDate() !== day
    ) {
        throw new Error('Invalid transaction date.');
    }

    const [hours, minutes] = safeTime.split(':').map(Number);
    if (hours > 23 || minutes > 59) {
        throw new Error('Invalid transaction time.');
    }

    return `${transactionDate} ${safeTime}:00`;
};

const normalizeTransactionInput = (input) => {
    const description = typeof input.description === 'string' ? input.description.trim() : '';
    const amount = Number(input.amount);
    const type = String(input.type || '').trim().toLowerCase();
    const frequency = String(input.frequency || 'one-time').trim().toLowerCase();
    const category = typeof input.category === 'string' ? input.category.trim() : '';

    if (!description) {
        throw new Error('Description is required.');
    }

    if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Amount must be greater than zero.');
    }

    if (!['income', 'expense'].includes(type)) {
        throw new Error('Transaction type must be income or expense.');
    }

    if (!['one-time', 'weekly', 'monthly', 'yearly'].includes(frequency)) {
        throw new Error('Invalid transaction frequency.');
    }

    return {
        description,
        amount,
        type,
        frequency,
        category: category || (type === 'income' ? 'Salary' : 'Food')
    };
};

const conn = mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'expense_tracker_db'
});

//session setup
const sessionStore = new MySQLStore({}, conn);
app.use(session({
    name: 'user_id',                  secret: process.env.JWT_SECRET,     store: sessionStore,                resave: false,                     saveUninitialized: false,          cookie: {
    maxAge: 1000 * 60 * 60 * 24,         httpOnly: true,                     secure: false,                    sameSite: 'lax'                   }
}));

conn.connect((err) => {
  if (err) {
    console.error('Error connecting to the database: ' + err.stack);
    return;
  }
  console.log('Now You are connected to the database '+port);
});


// Signup endpoint
app.post('/api/signup', async (req, res) => {
    try {
        const username = req.body.username?.trim();
        const email = cleanEmail(req.body.email ?? '');
        const password = req.body.password?.trim();

        if (!username || !email || !password) {
            return res.status(400).json({ message: 'Username, email, and password are required.' });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);

        const sql = "INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)";
         
        conn.query(sql, [username, email, hashedPassword], (err, result) => {
            if (err) {
                if (err.errno === 1062) {
                return res.status(400).json({ 
                    message: "This email is already registered. Try logging in!" 
                });
            }
                console.error('Signup error:', err);
                return res.status(500).json({ message: "Could not create the account. Please try again." });
            }
            res.status(201).json({ message: "Account created. You can now log in." });
        });
    } catch (error) {
        res.status(500).json({ error: "Server error during signup" });
    }
});

//login endpoint
app.post('/api/login', (req, res) => {
    const email = cleanEmail(req.body.email ?? '');
    const password = req.body.password?.trim();

    if (!email || !password) {
        return res.status(400).json({ message: 'Email and password are required.' });
    }

    const sql = "SELECT * FROM users WHERE email = ?";

    conn.query(sql, [email], async (err, results) => {
        if (err) 
          return res.status(500).json({ message: "Server error" });

        if (results.length === 0) {
            return res.status(401).json({ message: "Invalid email or password" });
        }

        const user = results[0];

        let isMatch = false;

        if (isBcryptHash(user.password_hash)) {
            isMatch = await bcrypt.compare(password, user.password_hash);
        } else {
            isMatch = password === user.password_hash;

            if (isMatch) {
                const upgradedHash = await bcrypt.hash(password, 10);
                conn.query('UPDATE users SET password_hash = ? WHERE id = ?', [upgradedHash, user.id]);
            }
        }
        
        if (isMatch) {
            req.session.user={
                id: user.id,
                username: user.username,
                email: user.email
            };
            req.session.save((saveErr) => {
                if (saveErr) {
                    return res.status(500).json({ message: "Could not create login session" });
                }

                res.status(200).json({ 
                    message: "Login successful!", 
                    username: user.username 
                });
            });
        } else {
             res.status(401).json({message: "Invalid email or password" });
        }
    });
});

//reset forgot password endpoint
app.post('/api/forgot-password', (req, res) => {
    const email = cleanEmail(req.body.email ?? '');

    if (!email) {
        return res.status(400).json({ message: 'Email is required.' });
    }

    if (!process.env.JWT_SECRET || !process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        return res.status(500).json({ message: 'Email reset is not configured on the server.' });
    }

   const sql = 'SELECT * FROM users where email = ?';
   conn.query(sql, [email], (err, results) => {
        if (err || results.length === 0) {
            return res.status(200).json({ message: "If email is registered, a reset link has been sent." });
        }

        const user = results[0];

        try {
            const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '10m' });
            const transporter = nodemailer.createTransport({
                service: 'gmail',
                auth: {
                    user: process.env.EMAIL_USER,
                    pass: process.env.EMAIL_PASS
                }
            });

            const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim();
            const resetLink = `${clientUrl}/reset-password/${token}`;

            const mailOptions = {
                from: process.env.EMAIL_USER,
                to: email,
                subject: 'Password Reset Link',
                html:
                   `<p>You requested a password reset</p>
                    <p>Click the link below to reset your password. This link expires in 10 minutes </p>
                    <a href="${resetLink}">${resetLink}</a>`
            };

            transporter.sendMail(mailOptions, (mailError) => {
                if (mailError) {
                    console.error('Forgot password email error:', mailError);

                    // Only hand the link back in the response during local development,
                    // otherwise anyone could reset someone else's password.
                    if (process.env.NODE_ENV === 'development') {
                        console.log(`Password reset link for ${email}: ${resetLink}`);
                        return res.status(200).json({
                            message: 'Email delivery is unavailable locally. Use the reset link from the server log.',
                            resetLink
                        });
                    }

                    return res.status(200).json({ message: 'If email is registered, a reset link has been sent.' });
                }

                res.status(200).json({ message: 'Reset link sent to your email!' });
            });
        } catch (resetError) {
            console.error('Forgot password setup error:', resetError);
            return res.status(500).json({ message: 'Unable to create a reset link right now.' });
        }
    });
});

//logout endpoint
app.post('/api/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) return res.status(500).send("Logout failed");
        res.clearCookie('user_id', { httpOnly: true, secure: false, sameSite: 'lax' });
        res.status(200).send("Logged out");
    });
});

app.get('/api/current-user', (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({ message: 'Unauthorized' });
    }

    res.status(200).json({
        id: req.session.user.id,
        username: req.session.user.username,
        email: req.session.user.email
    });
});


//reset password
app.post('/api/reset-password/:token', async (req, res) => {
    const { token } = req.params;
    const password = typeof req.body.password === 'string' ? req.body.password.trim() : '';

    if (password.length < 6) {
        return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    try {
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({ message: 'Password reset is not configured on the server.' });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const userId = decoded.id;

        const newPasswordHashed = await bcrypt.hash(password, 10);
        const sql = "UPDATE users SET password_hash = ? WHERE id = ?";
        conn.query(sql, [newPasswordHashed, userId], (err, result) => {
            if (err) return res.status(500).json({ message: "Database error" });
            res.status(200).json({ message: "Password updated successfully!" });
        });
    } catch (err) {
        res.status(400).json({ message: "This reset link is invalid or has expired." });
    }
});

//Edit transaction endpoint
    app.put('/api/transactions/edit/:id', (req, res) => {
    if (!req.session.user) return res.status(401).json({ message: "Unauthorized" });

        const { id } = req.params;

        let transaction;
        let dateValue;
        try {
            transaction = normalizeTransactionInput(req.body);
            dateValue = buildTransactionDateTime(req.body.transactionDate, req.body.transactionTime);
        } catch (error) {
            return res.status(400).json({ message: error.message });
        }

        const sql = "UPDATE transactions SET description = ?, amount = ?, category = ?, type = ?, frequency = ?, date = ? WHERE id = ? AND user_id = ?";
    
        conn.query(sql, [transaction.description, transaction.amount, transaction.category, transaction.type, transaction.frequency, dateValue, id, req.session.user.id], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });

            if (result.affectedRows === 0) {
                conn.query(
                    'SELECT id FROM transactions WHERE id = ? AND user_id = ?',
                    [id, req.session.user.id],
                    (lookupError, rows) => {
                        if (lookupError) return res.status(500).json({ error: lookupError.message });
                        if (rows.length === 0) {
                            return res.status(404).json({ message: "Transaction not found" });
                        }

                        return res.status(200).json({ message: "Updated successfully" });
                    }
                );
                return;
            }
        res.status(200).json({ message: "Updated successfully" });
    });
});

//transactions endpoint 

app.post('/api/transactions', (req, res) => {
    if (!req.session.user)
        return res.status(401).json({ message: "Session expired. Please log in again." });

    let transaction;
    let dateValue;
    try {
        transaction = normalizeTransactionInput(req.body);
        dateValue = buildTransactionDateTime(req.body.transactionDate, req.body.transactionTime);
    } catch (error) {
        return res.status(400).json({ message: error.message });
    }

    const userId = req.session.user.id;

    const sql = "INSERT INTO transactions (user_id, description, amount, type, category, frequency, date) VALUES (?, ?, ?, ?, ?, ?, ?)";
    conn.query(sql, [userId, transaction.description, transaction.amount, transaction.type, transaction.category, transaction.frequency, dateValue], (err, result) => {
        if (err)
            return res.status(500).json({ error: "Sorry, we couldn't save your transaction. Please try again." });
        res.status(200).json({ message: "Transaction saved!", id: result.insertId });
    });
});



app.get('/api/get-transactions', (req, res) => {
    if (!req.session.user) return res.status(401).json({ message: "Please log in" });

    const userId = req.session.user.id;
    const sql = "SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC";

    conn.query(sql, [userId], (err, results) => {
        if (err) return res.status(500).json({ error: "Could not fetch data" });
        // Add Euro as default currency if not present (for future extensibility)
        const withCurrency = results.map(row => ({ ...row, currency: '€' }));
        res.status(200).json(withCurrency);
    });
});



//delete transaction endpoint
app.delete('/api/transaction/delete/:id', (req, res) => {
    if (!req.session.user) return res.status(401).json({ message: "Unauthorized" });

    const { id } = req.params;
    const sql = "DELETE FROM transactions WHERE id = ? AND user_id = ?";

    conn.query(sql, [id, req.session.user.id], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Transaction not found" });
        }

        res.status(200).json({ message: "Deleted successfully" });
    });
});


app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});