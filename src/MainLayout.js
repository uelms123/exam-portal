import React from 'react';
import { Outlet, Link, useNavigate } from 'react-router-dom';

const MainLayout = ({ onLogout, user }) => {
  const navigate = useNavigate();

  const handleLogoutClick = () => {
    onLogout();
    navigate('/');
  };

  return (
    <div className="admin-layout">
      <header className="admin-header">
        <div className="header-content">
          <h1>Exam Proctoring System - Admin Panel</h1>
          <div className="user-info">
            <span>Welcome, {user?.name || 'Admin'}</span>
            <button onClick={handleLogoutClick} className="logout-btn">
              Logout
            </button>
          </div>
        </div>
      </header>

      <nav className="admin-nav">
        <ul>
          <li><Link to="/admin/dashboard">Dashboard</Link></li>
          <li><Link to="/admin/exams">Exams</Link></li>
          <li><Link to="/admin/exam-creation">Create Exam</Link></li>
          <li><Link to="/admin/exam-monitoring">Monitoring</Link></li>
          <li><Link to="/admin/exam-report">Reports</Link></li>
          <li><Link to="/admin/classes">Classes</Link></li>
          <li><Link to="/admin/students">Students</Link></li>
          <li><Link to="/admin/staff">Staff</Link></li>
        </ul>
      </nav>

      <main className="admin-main">
        <Outlet /> {/* This renders the nested admin routes */}
      </main>
    </div>
  );
};

export default MainLayout;