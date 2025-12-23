// components/admin/report/ExamReport.js
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FaBars } from 'react-icons/fa';
import Sidebar from '../Sidebar';
import './ExamReport.css';

const ExamReport = ({ user, onLogout }) => {
  const [schools, setSchools] = useState([]);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const navigate = useNavigate();

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [schoolsRes, examsRes] = await Promise.all([
          axios.get(`${process.env.REACT_APP_API_URL}/api/schools`),
          axios.get(`${process.env.REACT_APP_API_URL}/api/exams`)
        ]);
        setSchools(schoolsRes.data);
        setExams(examsRes.data);
      } catch (err) {
        console.error('Error fetching data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const getExamCountForSchool = (schoolId) => {
    return exams.filter(exam => {
      return schools.find(s => s._id === schoolId)?.programs.some(p =>
        p.semesters.some(sem => sem._id.toString() === exam.class?.toString())
      );
    }).length;
  };

  const filteredSchools = schools.filter(school => {
    const hasExams = getExamCountForSchool(school._id) > 0;
    const matchesSearch = school.name?.toLowerCase().includes(searchQuery.toLowerCase());
    return hasExams && matchesSearch;
  });

  if (loading) return <div className="loading">Loading...</div>;

  return (
    <div className="exam-report-container">
      <Sidebar user={user} onLogout={onLogout} onToggle={setIsSidebarOpen} isOpen={isSidebarOpen} />
      <main className={`exam-report-content ${isSidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        {isMobile && (
          <div className="exam-report-mobile-navbar">
            <button className="exam-report-toggle-button" onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
              <FaBars />
            </button>
            <h1 className="exam-report-navbar-title">Exam Reports</h1>
          </div>
        )}
        <div className={`exam-report ${isMobile ? 'exam-report-page-mobile' : ''}`}>
          <h2>Exam Reports by School</h2>
          <div className="search-bar">
            <input
              type="text"
              placeholder="Search schools..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
          </div>
          <div className="exam-cards">
            {filteredSchools.map(school => (
              <div
                key={school._id}
                className="school-card"
                onClick={() => navigate(`/admin/exam-reports/school/${school._id}`)}
              >
                <h3>{school.name}</h3>
                <p><strong>Exams:</strong> {getExamCountForSchool(school._id)}</p>
              </div>
            ))}
            {filteredSchools.length === 0 && <div className="no-results">No schools with exams found.</div>}
          </div>
        </div>
      </main>
    </div>
  );
};

export default ExamReport;