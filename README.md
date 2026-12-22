# Expenses Tracker

A web app for students and households to keep track of where their money goes. You log your income and expenses, and the dashboard shows your balance, a breakdown by category and how your spending changes over time.

## Features

- Sign up and log in (passwords hashed with bcrypt, sessions stored in MySQL)
- Forgot password: a reset link is emailed to you and expires after 10 minutes
- Add, edit and delete income and expenses, with a category, date, time and how often it repeats
- Dashboard with a doughnut chart by category and a line chart over time
- Each user only ever sees their own transactions

## Tech

- **Frontend:** React, Vite, React Router, Bootstrap, Chart.js
- **Backend:** Node.js, Express
- **Database:** MySQL / MariaDB
- **Other:** Nodemailer for emails, express-session for logins

## Running it locally

You need Node.js 20 or newer and a MySQL or MariaDB server (for example through Laragon or XAMPP).

1. Create the database by running `server/database/schema.sql`.
2. Copy `server/.env.example` to `server/.env` and fill in your own values.
3. Install everything:
   ```
   npm install
   npm run install_all
   ```
4. Start the server and the React app together:
   ```
   npm run dev
   ```
5. Open http://localhost:5173.

If the React app talks to the API on a different address, create `client/.env` with `VITE_API_URL=http://your-api-address`.

## Project structure

```
client/   React app (pages are in client/src/pages)
server/   Express API (server.js) and the database schema
```
