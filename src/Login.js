import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import axios from 'axios';
import './Login.css';
import { initializeApp } from 'firebase/app';

const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
  measurementId: process.env.REACT_APP_FIREBASE_MEASUREMENT_ID
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const Login = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    setIsAnimating(true);
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (email === 'uelms2025@gmail.com' && password === 'admin123') {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        localStorage.setItem('uid', user.uid);
        onLogin({ email: user.email, uid: user.uid, role: 'admin' });
        navigate('/admin/dashboard', { state: { uid: user.uid } });
      } else {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        localStorage.setItem('uid', user.uid);
        const response = await axios.post(`${process.env.REACT_APP_API_URL}/api/auth/get-role`, { uid: user.uid });
        const { role } = response.data;
        onLogin({ email: user.email, uid: user.uid, role });
        if (role === 'staff') {
          navigate('/staff/dashboard', { state: { uid: user.uid } });
        } else if (role === 'student') {
          navigate('/exam', { state: { uid: user.uid } });
        } else {
          alert('Unknown role');
        }
      }
    } catch (error) {
      console.error('Login error:', error);
      if (error.code === 'auth/wrong-password') alert('Wrong password. Please enter the correct password.');
      else if (error.code === 'auth/user-not-found') alert('User not found. Please contact admin.');
      else if (error.code === 'auth/invalid-credential') alert('Invalid email or password. Please check your credentials and try again.');
      else if (error.response?.status === 404) alert('User role not found in the system. Please ensure the user is registered.');
      else alert(error.message || 'An error occurred during login.');
    } finally {
      setLoading(false);
    }
  };

  const togglePasswordVisibility = () => setShowPassword(!showPassword);

  return (
    <div className="login-wrapper">
      <div className="login-bg"></div>
      <div className={`login-card ${isAnimating ? 'slide-in' : ''}`}>
        <div className="logo-container">
          <img src="https://cdn-icons-png.flaticon.com/512/508/508970.png" alt="University" className="logo" />
        </div>
        <h1 className="title">UNIVERSITY</h1>
        <p className="info">Sign in to continue</p>
        <form onSubmit={handleLogin} className="login-form">
          <div className="input-group">
            <i className="fas fa-envelope icon"></i>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              required
              className="input"
            />
          </div>
          <div className="input-group">
            <i className="fas fa-lock icon"></i>
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              className="input input-with-toggle"
            />
            <i
              className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'} toggle-icon`}
              onClick={togglePasswordVisibility}
            ></i>
          </div>

          <button type="submit" disabled={loading} className="login-btn">
            {loading ? (
              <>
                <div className="spinner"></div>
                <span>Signing In...</span>
              </>
            ) : (
              'Login'
            )}
          </button>
        </form>
        <footer className="footer">
          © 2025 University Exam Portal. All rights reserved.
        </footer>
      </div>
    </div>
  );
};

export default Login;