import React, { useState } from 'react';
import { API_URL } from '../api';
import { useParams, useNavigate } from 'react-router-dom';

export default function ResetPassword() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState({ message: "", error: false });
  const [loading, setLoading] = useState(false);

  const { token } = useParams();
  const redirect = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      return setStatus({ message: "Passwords do not match!", error: true });
    }

    setLoading(true);
    setStatus({ message: "", error: false });

    try {
      const res = await fetch(`${API_URL}/api/reset-password/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });

      const result = await res.json();

      if (res.ok) {
        setStatus({ message: "Password updated successfully! Navigating to login...", error: false });
        setTimeout(() => redirect('/login'), 2000);
      } else {
        setStatus({ message: result.message, error: true });
      }
    } catch {
      setStatus({ message: "Server error. Try again later.", error: true });
    } finally {
      setLoading(false);
    }
  };

  const passwordHandle=(e)=>{
    e.preventDefault();
    setPassword(e.target.value);
  }
    const confirmPassHandle=(e)=>{
    e.preventDefault();
    setConfirmPassword(e.target.value);
  }

  return (
    <div className='ms-5 mt-4' style={{ maxWidth: '400px' }}>
      <h2 className='mb-3'>Set New Password</h2>
      <p className='text-muted'>Please enter your new password below:</p>

      {status.message && (
        <p className={`alert ${status.error ? 'alert-danger' : 'alert-success'}`}>
          {status.message}
        </p>
      )}

      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <label className="form-label">New Password:</label>
          <input
            className='form-control'
            type="password"
            value={password}
            onChange={passwordHandle}
            required
            placeholder="Min 6 characters"
          />
        </div>

        <div className="mb-3">
          <label className="form-label">Confirm New Password:</label>
          <input
            className='form-control'
            type="password"
            value={confirmPassword}
            onChange={confirmPassHandle}
            required
          />
        </div>

        <button 
          className='btn btn-success w-100' 
          type="submit" 
          disabled={loading}
        >
          {loading ? 'Updating...' : 'Reset Password'}
        </button>
      </form>
    </div>
  );
}