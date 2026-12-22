import React, { useState } from 'react';
import { API_URL } from '../api';
import { Link } from 'react-router-dom';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState({ message: "", error: false, resetLink: "" });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus({ message: "", error: false, resetLink: "" });

    try {
      const res = await fetch(`${API_URL}/api/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }) 
      });

      const result = await res.json();

      if (res.ok) {
        setStatus({
          message: result.message || "Check your email for the reset link!",
          error: false,
          resetLink: result.resetLink || ""
        });
        setEmail(''); 
      } else {
        setStatus({ message: result.message, error: true, resetLink: "" });
      }
    } catch {
      setStatus({ message: "Server error. Please try again later.", error: true, resetLink: "" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='ms-5 mt-4' style={{ maxWidth: '400px' }}>
      <h2 className='mb-3'>Forgot Password</h2>
      <p className='text-muted'>Enter your email and we'll send you a link to reset your password.</p>

      {status.message && (
        <div className={`alert ${status.error ? 'alert-danger' : 'alert-success'}`}>
          <p className='mb-0'>{status.message}</p>
          {status.resetLink && (
            <a href={status.resetLink} className='d-inline-block mt-2'>
              Open reset link
            </a>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <label className="form-label">Email Address:</label>
          <input
            className='form-control'
            type="email"
            value={email}
            placeholder='e.g. john@example.com'
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <button 
          className='btn btn-primary w-100' 
          type="submit" 
          disabled={loading}
        >
          {loading ? 'Sending...' : 'Send Reset Link'}
        </button>

        <div className='mt-3'>
          <Link to="/login">Back to Login</Link>
        </div>
      </form>
    </div>
  );
}