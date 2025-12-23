// components/admin/report/SchoolExamReports.js
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { FaBars } from 'react-icons/fa';
import Sidebar from '../Sidebar';
import './SemesterExamReports.css';

const SchoolExamReports = ({ user, onLogout }) => {
  const { schoolId } = useParams();
  const navigate = useNavigate();
  const [school, setSchool] = useState(null);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [schoolRes, examsRes] = await Promise.all([
          axios.get(`${process.env.REACT_APP_API_URL}/api/schools/${schoolId}`),
          axios.get(`${process.env.REACT_APP_API_URL}/api/exams`)
        ]);
        setSchool(schoolRes.data);
        setExams(examsRes.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [schoolId]);

  const getProgramExamCount = (programId) => {
    const program = school?.programs.find(p => p._id === programId);
    if (!program) return 0;
    return exams.filter(e => 
      program.semesters.some(s => s._id.toString() === e.class?.toString())
    ).length;
  };

  if (loading) return <div className="loading-brd">Loading...</div>;
  if (!school) return <div className="no-results-brd">School not found</div>;

  return (
    <div className="exam-report-container-brd">
      <Sidebar user={user} onLogout={onLogout} onToggle={setIsSidebarOpen} isOpen={isSidebarOpen} />
      <main className={`exam-report-content-brd ${isSidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        {isMobile && (
          <div className="exam-report-mobile-navbar-brd">
            <button className="exam-report-toggle-button-brd" onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
              <FaBars />
            </button>
            <h1 className="exam-report-navbar-title-brd">{school.name}</h1>
          </div>
        )}
        <div className="exam-report-container-el1-brd">
          <div className="exam-report-header-brd">
            <h2>{school.name} - Programs</h2>
            <button className="back-btn-brd" onClick={() => navigate('/admin/exam-reports')}>Back</button>
          </div>
          <div className="exam-grid-brd">
            {school.programs.map(program => (
              <div
                key={program._id}
                className="exam-card-brd"
                onClick={() => navigate(`/admin/exam-reports/school/${schoolId}/program/${program._id}`)}
              >
                <h3>{program.name}</h3>
                <p><strong>Batches:</strong> {program.semesters.length}</p>
                <p><strong>Exams:</strong> {getProgramExamCount(program._id)}</p>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};

export default SchoolExamReports;