import React, { useEffect, useState } from 'react';
import { FileText, FileCheck, Users } from 'lucide-react';
import axios from 'axios';
import Sidebar from './Sidebar';
import { FaBars } from 'react-icons/fa';
import './ExamDashboard.css';

const ExamDashboard = ({ user, onLogout }) => {
  const [counts, setCounts] = useState({
    exams: 0,
    schools: 0,
    students: 0,
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const fetchCounts = async () => {
      try {
        const [examsResponse, schoolsResponse, studentsResponse] = await Promise.all([
          axios.get(`${process.env.REACT_APP_API_URL}/api/exams`),
          axios.get(`${process.env.REACT_APP_API_URL}/api/schools`),
          axios.get(`${process.env.REACT_APP_API_URL}/api/students`),
        ]);
        setCounts({
          exams: examsResponse.data.length || 0,
          schools: schoolsResponse.data.length || 0,
          students: studentsResponse.data.length || 0,
        });
      } catch (err) {
        console.error('Error fetching counts:', err.message);
      }
    };
    fetchCounts();
  }, []);

  const menuItems = [
    { path: '/admin/exams', label: 'Exams', count: counts.exams, bgClass: 'bg-exams', icon: FileText },
    { path: '/admin/exam-reports', label: 'Reports', count: null, bgClass: 'bg-reports', icon: FileCheck },
    { path: '/admin/schools', label: 'Schools', count: counts.schools, bgClass: 'bg-schools', icon: Users },
    { path: '/admin/students', label: 'Students', count: counts.students, bgClass: 'bg-students', icon: Users },
  ];

  const handleSidebarToggle = (isOpen) => {
    setIsSidebarOpen(isOpen);
  };

  return (
    <div className="dashboard-container">
      <Sidebar
        user={user}
        onLogout={onLogout}
        onToggle={handleSidebarToggle}
        isOpen={isSidebarOpen}
      />
      <main className={`dashboard-content ${isSidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        {isMobile && (
          <div className="dashboard-mobile-navbar">
            <button
              className="dashboard-toggle-button"
              onClick={() => handleSidebarToggle(!isSidebarOpen)}
            >
            </button>
            <h1 className="dashboard-navbar-title">Dashboard</h1>
          </div>
        )}
        <div className={`dashboard-container-el1 ${isMobile ? 'dashboard-mobile' : ''}`}>
          {!isMobile && (
            <div className="dashboard-header-el1">
            </div>
          )}
          <div className="dashboard-grid">
            {menuItems.map((item, index) => (
              <a
                key={index}
                href={item.path}
                className={`dashboard-card ${item.bgClass}`}
              >
                <div className="card-content">
                  <div className="card-footer">
                    <span className="footer-label">{item.label}</span>
                    {item.count !== null && (
                      <span className="footer-count">{item.count}</span>
                    )}
                  </div>
                </div>
              </a>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};

export default ExamDashboard;