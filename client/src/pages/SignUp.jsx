import React from 'react'
import { API_URL } from '../api';
import { useState } from 'react'
import { Link } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
  export default function SignUp() {
  const [formData, setFormData] = useState({username: '', email:'', password:''});
  const [message, setMessage] = useState('');
  const [checkAcc, setCheckAcc] = useState(false);
  const redirect = useNavigate();
  const handleUsername=(e)=>{
    setFormData({...formData, username: e.target.value});
}
   const handleEmail=(e)=>{
    setFormData({...formData, email: e.target.value});
  }
  const handlePassword=(e)=>{
    setFormData({...formData, password: e.target.value});
  }

  const handleSubmit = async (e) => {
    e.preventDefault();

    const res = await fetch(`${API_URL}/api/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    });

    const result = await res.json();
    if (res.status === 201) {
      setFormData({ username: '', email: '', password: '' });
      setMessage(result.message);
      setCheckAcc(true);
      setTimeout(() => {
        redirect('/login');
      }, 2500);

    } else {
      setMessage(result.message || result.error || "Signup failed.");
      setCheckAcc(false);
    }
  };

  return (
    <div className='ms-5 mt-4'>
        <h2 className='mb-3'>Sign Up</h2>
       <p>
  {checkAcc
    ? 'Success account created.'
    : message && 
    <>{message} {message.includes('already registered') && 
    <Link to={'/login'}>Login</Link>}</>
  }
</p>
      <form onSubmit={handleSubmit}>
        <div className="mb-3">
        <label htmlFor="name" className="form-label">User Name: </label> 
            <input 
             className='form-control'
             type="name"
             value={formData.username} 
             placeholder='Enter your user name here'
             onChange={handleUsername}
             required
            />
       </div>
        <div className="mb-3">
         <label htmlFor="name" className="form-label">Email:</label> 
            <input 
            className='form-control'
            type="email" 
            value={formData.email} 
            placeholder='Enter your email here'
            onChange={handleEmail}
            required
            />
        </div>
        <div className='mb-3'>
        <label htmlFor="password" className="form-label">Password:</label> 
            <input 
            className='form-control'
            type="password" 
            value={formData.password} 
            placeholder='Enter your password here'
            onChange={handlePassword}
            required
            />
        </div>
        <button className='btn btn-primary' type="submit">Sign up</button>
        <p>Already have account? <Link to={'/login'} >Login</Link></p>
     </form> 
    </div>
  )
}
