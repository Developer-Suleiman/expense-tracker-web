import './App.css'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Login from './pages/Login'
import SignUp from './pages/SignUp'
import Dashboard from './pages/Dashboard';
import Logout from './pages/Logout';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
function App() {

  return (
    <>
      <Router>
        <Routes>
          <Route path="/signup"element={<SignUp/>}/>
          <Route path="/login"element={<Login/>}/>
          <Route path="/" element={<Login />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/logout" element={<Logout />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />  
          <Route path="/reset-password/:token" element={<ResetPassword />} />        </Routes>
      </Router>
    </>
  )
}

export default App
