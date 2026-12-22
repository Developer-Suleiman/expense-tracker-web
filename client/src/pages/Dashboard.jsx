import React, { useCallback, useEffect, useState } from 'react';
import { API_URL } from '../api';
import { useNavigate } from 'react-router-dom';
import {
  ArcElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip
} from 'chart.js';
import { Doughnut, Line } from 'react-chartjs-2';
import logo from '../assets/web-logo.png';
import styles from '../styles/Dashboard.module.css';

ChartJS.register(ArcElement, CategoryScale, Filler, Legend, LineElement, LinearScale, PointElement, Tooltip);

const CATEGORY_OPTIONS = {
  income: ['Salary', 'Freelance', 'Business', 'Investment', 'Gift', 'Refund', 'Other'],
  expense: ['Food', 'Transport', 'Rent', 'Bills', 'Health', 'Shopping', 'Entertainment', 'Education', 'Travel', 'Other']
};

const DOUGHNUT_COLORS = ['#ff7a59', '#38bdf8', '#fbbf24', '#6ee7b7', '#a78bfa', '#fb7185'];
const CATEGORY_ACCENT_COLORS = ['#0ea5e9', '#14b8a6', '#f59e0b', '#f43f5e', '#8b5cf6', '#22c55e'];

const getTodayDate = () => new Date().toISOString().split('T')[0];
const getCurrentTime = () => new Date().toTimeString().slice(0, 5);
const getFormFrequency = (frequency) => {
  const normalizedFrequency = String(frequency || 'monthly').trim().toLowerCase();

  if (normalizedFrequency === 'one-time') {
    return 'One-time';
  }

  return `${normalizedFrequency.charAt(0).toUpperCase()}${normalizedFrequency.slice(1)}`;
};

const getMonthTransactionAmount = (transaction, year, month) => {
  const amount = Number(transaction.amount || 0);
  const parsedStartDate = new Date(transaction.date);

  if (!Number.isFinite(amount) || amount <= 0 || Number.isNaN(parsedStartDate.getTime())) {
    return 0;
  }

  const startDate = new Date(
    parsedStartDate.getFullYear(),
    parsedStartDate.getMonth(),
    parsedStartDate.getDate()
  );
  const frequency = String(transaction.frequency || 'One-time').trim().toLowerCase();
  const monthStart = new Date(year, month, 1);
  const monthEnd = new Date(year, month + 1, 0);

  if (frequency === 'one-time') {
    return startDate.getFullYear() === year && startDate.getMonth() === month ? amount : 0;
  }

  if (monthEnd < startDate) {
    return 0;
  }

  if (frequency === 'weekly') {
    const firstOccurrence = startDate > monthStart
      ? startDate
      : new Date(year, month, 1 + ((startDate.getDay() - monthStart.getDay() + 7) % 7));
    const daysUntilMonthEnd = Math.round((monthEnd - firstOccurrence) / (1000 * 60 * 60 * 24));
    return (Math.floor(daysUntilMonthEnd / 7) + 1) * amount;
  }

  if (frequency === 'monthly') {
    return amount;
  }

  if (frequency === 'yearly') {
    return startDate.getMonth() === month && year >= startDate.getFullYear() ? amount : 0;
  }

  return startDate.getFullYear() === year && startDate.getMonth() === month ? amount : 0;
};

const parseTransactionDateTime = (value) => {
  if (!value) {
    return {
      transactionDate: getTodayDate(),
      transactionTime: getCurrentTime()
    };
  }

  const parsedDate = new Date(value);

  if (!Number.isNaN(parsedDate.getTime())) {
    return {
      transactionDate: parsedDate.toISOString().split('T')[0],
      transactionTime: parsedDate.toTimeString().slice(0, 5)
    };
  }

  return {
    transactionDate: value.slice(0, 10) || getTodayDate(),
    transactionTime: value.slice(11, 16) || getCurrentTime()
  };
};

const formatTransactionDate = (value) => {
  if (!value) {
    return 'No date';
  }

  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    return value.slice(0, 10) || 'No date';
  }

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }).format(parsedDate);
};

const formatTransactionTime = (value) => {
  if (!value) {
    return 'No time';
  }

  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    return value.slice(11, 16) || 'No time';
  }

  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit'
  }).format(parsedDate);
};

const formatMonthLabel = (value) => {
  const [year, month] = value.split('-').map(Number);
  const labelDate = new Date(year, month - 1, 1);

  if (Number.isNaN(labelDate.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(undefined, {
    month: 'short'
  }).format(labelDate);
};

const formatCurrencyValue = (value, currencySymbol) => {
  return `${currencySymbol}${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
};

const getCategoryBadge = (categoryName) => {
  const safeName = (categoryName || 'General').trim();
  const parts = safeName.split(/\s+/).filter(Boolean);

  if (parts.length === 0) {
    return 'GE';
  }

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
};

const buildSparklinePath = (values, width = 132, height = 48) => {
  if (values.length === 0) {
    return '';
  }

  if (values.length === 1) {
    return `M 0 ${height / 2} L ${width} ${height / 2}`;
  }

  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const range = maxValue - minValue || 1;

  return values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = height - ((value - minValue) / range) * height;
      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(' ');
};

const getTransactionTimestamp = (transaction) => {
  const parsedDate = new Date(transaction.date);
  return Number.isNaN(parsedDate.getTime()) ? 0 : parsedDate.getTime();
};

const StatIcon = ({ variant }) => {
  if (variant === 'income') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 4v16M7 9l5-5 5 5M6 20h12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (variant === 'expense') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20V4M17 15l-5 5-5-5M6 4h12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3v18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M17 7.5c0-1.93-2.24-3.5-5-3.5s-5 1.57-5 3.5 2.24 3.5 5 3.5 5 1.57 5 3.5-2.24 3.5-5 3.5-5-1.57-5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

export default function Dashboard() {
  const navigate = useNavigate();

  const [transactions, setTransactions] = useState([]);
  const [username, setUsername] = useState('');
  const [inputValue, setInputValue] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('General');
  const [type, setType] = useState('income');
  const CURRENCY_OPTIONS = [
    { symbol: '€', label: 'EUR' },
    { symbol: '$', label: 'USD' },
    { symbol: '£', label: 'GBP' },
    { symbol: '₹', label: 'INR' },
    { symbol: '¥', label: 'JPY' },
    { symbol: 'C$', label: 'CAD' },
    { symbol: 'A$', label: 'AUD' },
    { symbol: 'CHF', label: 'CHF' }
  ];
  const [currency, setCurrency] = useState(CURRENCY_OPTIONS[0].symbol);
  const [recurrence, setRecurrence] = useState('Monthly');
  const [transactionDate, setTransactionDate] = useState(getTodayDate());
  const [transactionTime, setTransactionTime] = useState(getCurrentTime());
  const [isEditing, setIsEditing] = useState(false);
  const [currentId, setCurrentId] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const categoryOptions = CATEGORY_OPTIONS[type] || CATEGORY_OPTIONS.expense;

  const resetForm = useCallback(() => {
    setIsEditing(false);
    setCurrentId(null);
    setInputValue('');
    setDescription('');
    setType('income');
    setCategory(CATEGORY_OPTIONS.income[0]);
    setRecurrence('Monthly');
    setTransactionDate(getTodayDate());
    setTransactionTime(getCurrentTime());
  }, []);

  // Switching between income and expense also switches to a category that belongs to that type.
  const handleTypeChange = (nextType) => {
    const nextOptions = CATEGORY_OPTIONS[nextType] || CATEGORY_OPTIONS.expense;
    setType(nextType);
    setCategory((current) => (nextOptions.includes(current) ? current : nextOptions[0]));
  };

  const loadData = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/api/get-transactions`, {
        credentials: 'include'
      });

      if (response.status === 401) {
        navigate('/login');
        return;
      }

      if (response.ok) {
        const data = await response.json();
        setTransactions(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error('Error loading data:', error);
      setErrorMessage('Unable to load transactions right now.');
    }
  }, [navigate]);

  const loadCurrentUser = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/api/current-user`, {
        credentials: 'include'
      });

      if (response.status === 401) {
        navigate('/login');
        return;
      }

      if (response.ok) {
        const data = await response.json();
        setUsername(data.username || '');
      }
    } catch (error) {
      console.error('Error loading current user:', error);
    }
  }, [navigate]);

  // Load the user's data once when the dashboard opens. State is only set after the requests finish.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
    loadCurrentUser();
  }, [loadData, loadCurrentUser]);

  const sortedTransactions = [...transactions].sort((leftTransaction, rightTransaction) => {
    return getTransactionTimestamp(rightTransaction) - getTransactionTimestamp(leftTransaction);
  });


  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const projectedMonthLabel = new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric'
  }).format(new Date(currentYear, currentMonth, 1));

  let totalIncome = 0;
  let totalExpenses = 0;

  transactions.forEach((transaction) => {
    const transactionType = String(transaction.type || '').toLowerCase();
    const amount = getMonthTransactionAmount(transaction, currentYear, currentMonth);

    if (transactionType === 'income') {
      totalIncome += amount;
    } else if (transactionType === 'expense') {
      totalExpenses += amount;
    }
  });

  const totalBalance = totalIncome - totalExpenses;

  const sparklineValues = Array.from({ length: 8 }, (_, index) => {
    const monthDate = new Date(currentYear, currentMonth - 7 + index, 1);
    const monthIncome = transactions.reduce((total, transaction) => {
      return String(transaction.type || '').toLowerCase() === 'income'
        ? total + getMonthTransactionAmount(transaction, monthDate.getFullYear(), monthDate.getMonth())
        : total;
    }, 0);
    const monthExpenses = transactions.reduce((total, transaction) => {
      return String(transaction.type || '').toLowerCase() === 'expense'
        ? total + getMonthTransactionAmount(transaction, monthDate.getFullYear(), monthDate.getMonth())
        : total;
    }, 0);

    return monthIncome - monthExpenses;
  });

  const sparklinePath = buildSparklinePath(sparklineValues);

  const expenseCategoryTotals = transactions.reduce((totals, transaction) => {
    if (String(transaction.type || '').toLowerCase() !== 'expense') {
      return totals;
    }

    const amount = getMonthTransactionAmount(transaction, currentYear, currentMonth);

    if (amount === 0) {
      return totals;
    }

    const categoryName = transaction.category || 'General';
    totals[categoryName] = (totals[categoryName] || 0) + amount;
    return totals;
  }, {});

  const expenseCategoryEntries = Object.entries(expenseCategoryTotals)
    .sort(([, leftAmount], [, rightAmount]) => rightAmount - leftAmount)
    .slice(0, 6);

  const monthlyEntries = Array.from({ length: 6 }, (_, index) => {
    const monthDate = new Date(currentYear, currentMonth - 5 + index, 1);
    const monthYear = monthDate.getFullYear();
    const monthNumber = monthDate.getMonth();
    const monthKey = `${monthYear}-${String(monthNumber + 1).padStart(2, '0')}`;
    const amount = transactions.reduce((total, transaction) => {
      if (String(transaction.type || '').toLowerCase() !== 'expense') {
        return total;
      }

      return total + getMonthTransactionAmount(transaction, monthYear, monthNumber);
    }, 0);

    return [monthKey, amount];
  });

  const spendingAreaData = {
    labels: monthlyEntries.map(([monthKey]) => formatMonthLabel(monthKey)),
    datasets: [
      {
        label: 'Spending',
        data: monthlyEntries.map(([, amount]) => Number(amount.toFixed(2))),
        borderColor: '#34d399',
        backgroundColor: (context) => {
          const chart = context.chart;
          const { ctx, chartArea } = chart;

          if (!chartArea) {
            return 'rgba(52, 211, 153, 0.18)';
          }

          const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          gradient.addColorStop(0, 'rgba(52, 211, 153, 0.42)');
          gradient.addColorStop(1, 'rgba(52, 211, 153, 0.02)');
          return gradient;
        },
        fill: true,
        tension: 0.38,
        borderWidth: 2.5,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: '#34d399',
        pointBorderColor: '#0f172a',
        pointBorderWidth: 2
      }
    ]
  };

  const doughnutData = {
    labels: expenseCategoryEntries.map(([label]) => label),
    datasets: [
      {
        data: expenseCategoryEntries.map(([, amount]) => Number(amount.toFixed(2))),
        backgroundColor: expenseCategoryEntries.map((_, index) => DOUGHNUT_COLORS[index % DOUGHNUT_COLORS.length]),
        borderColor: '#1E293B',
        borderWidth: 3,
        hoverOffset: 6
      }
    ]
  };

  const areaChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      },
      tooltip: {
        backgroundColor: '#0f172a',
        borderColor: '#334155',
        borderWidth: 1,
        titleColor: '#f8fafc',
        bodyColor: '#cbd5e1',
        callbacks: {
          label: (context) => formatCurrencyValue(context.parsed.y, currency)
        }
      }
    },
    scales: {
      x: {
        grid: {
          color: 'rgba(51, 65, 85, 0.28)',
          drawTicks: false
        },
        ticks: {
          color: '#94a3b8'
        },
        border: {
          color: '#334155'
        }
      },
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(51, 65, 85, 0.32)'
        },
        ticks: {
          color: '#94a3b8',
          callback: (value) => `${currency}${value}`
        },
        border: {
          color: '#334155'
        }
      }
    }
  };

  const doughnutChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '68%',
    plugins: {
      legend: {
        display: false
      },
      tooltip: {
        backgroundColor: '#0f172a',
        borderColor: '#334155',
        borderWidth: 1,
        titleColor: '#f8fafc',
        bodyColor: '#cbd5e1',
        callbacks: {
          label: (context) => `${context.label}: ${formatCurrencyValue(context.parsed, currency)}`
        }
      }
    }
  };

  const handleLogout = async () => {
    try {
      const response = await fetch(`${API_URL}/api/logout`, {
        method: 'POST',
        credentials: 'include'
      });

      if (response.ok) {
        navigate('/login');
      }
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const amount = Number(inputValue);

    if (!description.trim() || Number.isNaN(amount) || amount <= 0) {
      setErrorMessage('Enter a description and an amount greater than zero.');
      return;
    }

    const url = isEditing
      ? `${API_URL}/api/transactions/edit/${currentId}`
      : `${API_URL}/api/transactions`;

    const method = isEditing ? 'PUT' : 'POST';

    try {
      setIsSaving(true);
      setErrorMessage('');

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({
          amount,
          description: description.trim(),
          type,
          category: category.trim(),
          frequency: recurrence,
          transactionDate,
          transactionTime
        })
      });

      if (response.status === 401) {
        navigate('/login');
        return;
      }

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || data.error || 'Unable to save transaction.');
      }

      resetForm();
      await loadData();
    } catch (error) {
      setErrorMessage(error.message || 'Unable to save transaction.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (transactionId) => {
    const shouldDelete = window.confirm('Delete this transaction?');

    if (!shouldDelete) {
      return;
    }

    try {
      setDeletingId(transactionId);
      setErrorMessage('');

      const response = await fetch(`${API_URL}/api/transaction/delete/${transactionId}`, {
        method: 'DELETE',
        credentials: 'include'
      });

      if (response.status === 401) {
        navigate('/login');
        return;
      }

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || data.error || 'Unable to delete transaction.');
      }

      if (currentId === transactionId) {
        resetForm();
      }

      await loadData();
    } catch (error) {
      setErrorMessage(error.message || 'Unable to delete transaction.');
    } finally {
      setDeletingId(null);
    }
  };

  const startEdit = (transaction) => {
    setErrorMessage('');
    setIsEditing(true);
    setCurrentId(transaction.id);
    setInputValue(String(transaction.amount ?? ''));
    setDescription(transaction.description || '');
    const editType = transaction.type || 'expense';
    const editOptions = CATEGORY_OPTIONS[editType] || CATEGORY_OPTIONS.expense;
    setType(editType);
    setCategory(editOptions.includes(transaction.category) ? transaction.category : editOptions[0]);
    setRecurrence(getFormFrequency(transaction.frequency));

    const parsedDateTime = parseTransactionDateTime(transaction.date);
    setTransactionDate(parsedDateTime.transactionDate);
    setTransactionTime(parsedDateTime.transactionTime);
  };

  return (
    <div className={styles.dashboard}>
      <header className={styles.dashboardHeader}>
        <div className={styles.headerBrand}>
          <div className={styles.logoWrap}>
            <img className={styles.logo} src={logo} alt="Expenses Tracker logo" />
          </div>
          <div>
            <div className={styles.eyebrow}>Expenses Tracker</div>
            <h1 className={styles.dashboardTitle}>Track Your Expenses Easily</h1>
            <p className={styles.dashboardSubtitle}>
              Track, edit, and review your finances with ease.
            </p>
          </div>
        </div>
        <div className={styles.headerActions}>
          <div className={styles.statusPill}>Hello, {username || 'Guest'}!</div>
          <button type="button" className={`${styles.button} ${styles.logoutButton}`} onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <section className={styles.statsGrid}>
        <article className={`${styles.surfaceCard} ${styles.statCard} ${styles.balanceCard}`}>
          <div className={styles.statHeaderRow}>
            <div>
              <div className={styles.statMeta}>Balance ({projectedMonthLabel})</div>
              <div className={styles.statValue}>{formatCurrencyValue(totalBalance, currency)}</div>
            </div>
            <div className={styles.iconShell}>
              <StatIcon variant="balance" />
            </div>
          </div>
          <div className={styles.statFootnote}>Income minus expenses scheduled for this month.</div>
          <div className={styles.sparklineWrap}>
            {sparklinePath ? (
              <svg className={styles.sparkline} viewBox="0 0 132 48" preserveAspectRatio="none" aria-hidden="true">
                <path d={sparklinePath} />
              </svg>
            ) : (
              <div className={styles.sparklinePlaceholder} />
            )}
          </div>
        </article>

        <article className={`${styles.surfaceCard} ${styles.statCard}`}>
          <div className={styles.statHeaderRow}>
            <div>
              <div className={styles.statMeta}>Income ({projectedMonthLabel})</div>
              <div className={styles.statValue}>{formatCurrencyValue(totalIncome, currency)}</div>
            </div>
            <div className={styles.iconShell}>
              <StatIcon variant="income" />
            </div>
          </div>
          <div className={styles.statFootnote}>Monthly and weekly income, plus yearly income in its anniversary month.</div>
        </article>

        <article className={`${styles.surfaceCard} ${styles.statCard}`}>
          <div className={styles.statHeaderRow}>
            <div>
              <div className={styles.statMeta}>Expenses ({projectedMonthLabel})</div>
              <div className={styles.statValue}>{formatCurrencyValue(totalExpenses, currency)}</div>
            </div>
            <div className={styles.iconShell}>
              <StatIcon variant="expense" />
            </div>
          </div>
          <div className={styles.statFootnote}>Monthly and weekly expenses, plus yearly expenses in their anniversary month.</div>
        </article>
      </section>

      <section className={styles.composerGrid}>
        <article className={`${styles.surfaceCard} ${styles.composerCard}`}>
          <div className={styles.sectionHeaderRow}>
            <div>
              <div className={styles.sectionEyebrow}>Transaction Workspace</div>
              <h2 className={styles.sectionTitle}>{isEditing ? 'Update Transaction' : 'Add New Transaction'}</h2>
            </div>
            {errorMessage ? <div className={styles.errorMessage}>{errorMessage}</div> : null}
          </div>

          <form className={styles.composerForm} onSubmit={handleSubmit}>
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="description">Description</label>
              <input
                id="description"
                className={styles.inputField}
                type="text"
                placeholder="Salary, groceries, rent..."
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                required
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="amount">Amount</label>
              <input
                id="amount"
                className={styles.inputField}
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                required
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="type">Type</label>
              <select
                id="type"
                className={styles.selectField}
                value={type}
                onChange={(event) => handleTypeChange(event.target.value)}
              >
                <option value="income">Income</option>
                <option value="expense">Expense</option>
              </select>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="category">Category</label>
              <select
                id="category"
                className={styles.selectField}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                required
              >
                {categoryOptions.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="date">Date</label>
              <input
                id="date"
                className={styles.inputField}
                type="date"
                value={transactionDate}
                onChange={(event) => setTransactionDate(event.target.value)}
                required
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="time">Time</label>
              <input
                id="time"
                className={styles.inputField}
                type="time"
                value={transactionTime}
                onChange={(event) => setTransactionTime(event.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="frequency">Frequency</label>
              <select
                id="frequency"
                className={styles.selectField}
                value={recurrence}
                onChange={(event) => setRecurrence(event.target.value)}
              >
                <option value="One-time">One-time</option>
                <option value="Weekly">Weekly</option>
                <option value="Monthly">Monthly</option>
                <option value="Yearly">Yearly</option>
              </select>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="currency">Currency</label>
              <select
                id="currency"
                className={styles.selectField}
                value={currency}
                onChange={e => setCurrency(e.target.value)}
              >
                {CURRENCY_OPTIONS.map(opt => (
                  <option key={opt.symbol} value={opt.symbol}>{opt.label} ({opt.symbol})</option>
                ))}
              </select>
            </div>

            <div className={styles.composerActions}>
              <button type="submit" className={`${styles.button} ${styles.primaryButton}`} disabled={isSaving}>
                {isSaving ? 'Saving...' : isEditing ? 'Update Transaction' : 'Add Transaction'}
              </button>
              {isEditing ? (
                <button type="button" className={`${styles.button} ${styles.ghostButton}`} onClick={resetForm} disabled={isSaving}>
                  Cancel
                </button>
              ) : null}
            </div>
          </form>
        </article>
      </section>

      <section className={styles.analyticsGrid}>
        <article className={`${styles.surfaceCard} ${styles.analyticsCard}`}>
          <div className={styles.sectionHeaderRow}>
            <div>
              <div className={styles.sectionEyebrow}>Spending Trend</div>
              <h2 className={styles.sectionTitle}>Monthly Expense Flow ({currency})</h2>
            </div>
            <div className={styles.chartHint}>Last six months of expense activity</div>
          </div>

          <div className={styles.chartCanvasLarge}>
            {monthlyEntries.length > 0 ? (
              <Line data={spendingAreaData} options={areaChartOptions} />
            ) : (
              <div className={styles.emptyChartState}>Add expense transactions with valid dates to render your chart.</div>
            )}
          </div>
        </article>

        <article className={`${styles.surfaceCard} ${styles.doughnutCard}`}>
          <div className={styles.sectionHeaderRow}>
            <div>
              <div className={styles.sectionEyebrow}>Category Mix</div>
              <h2 className={styles.sectionTitle}>Expense Breakdown ({currency}, {projectedMonthLabel})</h2>
            </div>
          </div>

          <div className={styles.chartCanvasCompact}>
            {expenseCategoryEntries.length > 0 ? (
              <Doughnut data={doughnutData} options={doughnutChartOptions} />
            ) : (
              <div className={styles.emptyChartState}>Add categorized expenses to generate the doughnut chart.</div>
            )}
          </div>

          {expenseCategoryEntries.length > 0 ? (
            <div className={styles.legendList}>
              {expenseCategoryEntries.map(([label, amount], index) => (
                <div key={label} className={styles.legendItem}>
                  <span
                    className={styles.legendSwatch}
                    style={{ backgroundColor: DOUGHNUT_COLORS[index % DOUGHNUT_COLORS.length] }}
                  />
                  <span className={styles.legendLabel}>{label}</span>
                  <span className={styles.legendValue}>{formatCurrencyValue(amount, currency)}</span>
                </div>
              ))}
            </div>
          ) : null}
        </article>
      </section>

      <section className={`${styles.surfaceCard} ${styles.tableContainer}`}>
        <div className={styles.sectionHeaderRow}>
          <div>
            <div className={styles.sectionEyebrow}>Recent Activity</div>
            <h2 className={styles.sectionTitle}>Transactions</h2>
          </div>
          <div className={styles.chartHint}>{sortedTransactions.length} entries tracked</div>
        </div>

        <div className={styles.transactionsTableWrap}>
          <table className={styles.transactionsTable}>
            <thead>
              <tr>
                <th>Transaction</th>
                <th>When</th>
                <th className={styles.typeHeader}>Type</th>
                <th className={styles.amountHeader}>Amount</th>
                <th className={styles.actionsHeader}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedTransactions.length > 0 ? (
                sortedTransactions.map((transaction, index) => {
                  const badge = getCategoryBadge(transaction.category);
                  const accentColor = CATEGORY_ACCENT_COLORS[index % CATEGORY_ACCENT_COLORS.length];
                  const transactionType = String(transaction.type || '').toLowerCase();
                  const projectedAmount = getMonthTransactionAmount(transaction, currentYear, currentMonth);
                  const projectedSign = transactionType === 'income' ? '+' : '-';

                  return (
                    <tr key={transaction.id}>
                      <td>
                        <div className={styles.transactionPrimaryCell}>
                          <span className={styles.categoryBadge} style={{ backgroundColor: `${accentColor}22`, color: accentColor }}>
                            {badge}
                          </span>
                          <div>
                            <div className={styles.transactionDescription}>{transaction.description}</div>
                            <div className={styles.transactionMeta}>
                              {transaction.category || 'General'}
                              <span className={styles.transactionMetaStrong}> · {transaction.frequency || 'One-time'}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className={styles.transactionDate}>{formatTransactionDate(transaction.date)}</div>
                        <div className={styles.transactionMeta}>{formatTransactionTime(transaction.date)}</div>
                      </td>
                      <td className={styles.typeHeader}>
                        <span
                          className={`${styles.transactionTypePill} ${transaction.type === 'income' ? styles.incomePill : styles.expensePill}`}
                        >
                          {transaction.type}
                        </span>
                      </td>
                      <td className={styles.amountHeader}>
                        <span
                          className={`${styles.transactionAmount} ${transactionType === 'income' ? styles.positiveAmount : styles.negativeAmount}`}
                        >
                          {projectedSign}
                          {formatCurrencyValue(transaction.amount, currency)}
                        </span>
                        <div className={styles.transactionProjection}>
                          This month: {projectedSign}{formatCurrencyValue(projectedAmount, currency)}
                        </div>
                      </td>
                      <td>
                        <div className={styles.actionButtons}>
                          <button
                            type="button"
                            className={`${styles.button} ${styles.ghostButton}`}
                            onClick={() => startEdit(transaction)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className={`${styles.button} ${styles.dangerButton}`}
                            onClick={() => handleDelete(transaction.id)}
                            disabled={deletingId === transaction.id}
                          >
                            {deletingId === transaction.id ? 'Deleting...' : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="5">
                    <div className={styles.emptyTableState}>No transactions yet. Add your first record to populate the workspace.</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}