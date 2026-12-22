import React from 'react'
import { API_URL } from '../api';
import { useState } from 'react'
import { Link } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';

export default function Login() {
  const [formData, setFormData] = useState({email:'', password:''});
  const [status, setStatus] = useState({username: "", error: false})

  const redirect = useNavigate();
   const handleEmail=(e)=>{
    setFormData({...formData, email: e.target.value});
  }
  const handlePassword=(e)=>{
    setFormData({...formData, password: e.target.value});
  }

    const handleSubmit = async (e) => {
    e.preventDefault(); 

    const res = await fetch(`${API_URL}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
      credentials: 'include'
    });

    
    const result = await res.json();
    if(res.ok){
        console.log("Login success:", result);
        redirect('/dashboard');
        setFormData({username: '', email:'', password:''});
    }
    else{
        console.log(result.message)
        setStatus({message:result.message, error: true});
        setFormData({username: '', email:'', password:''});
    }
  };

  return (
    <div className='ms-5 mt-4'>
        <h2 className='mb-3'>Login</h2>
         {status.message &&(
          <p className={`alert ${status.error ? 'alert-danger' : 'alert-success'}`}>{status.message}</p>
        )}
      <form onSubmit={handleSubmit}>
       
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
            <p>Forgot Your Password <Link to='/forgot-password'>Reset</Link></p>
        </div>
        <button className='btn btn-primary' type="submit">login</button>
        <p>Don't have an account? <Link to="/signup">Sign up</Link></p>
     </form> 
    </div>
  )
}
