// components/admin/report/ProgramExamReports.js
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FaBars } from 'react-icons/fa';
import Sidebar from '../Sidebar';

const ProgramExamReports = ({ user, onLogout }) => {
  const { schoolId, programId } = useParams();
  const navigate = useNavigate();
  const [program, setProgram] = useState(null);
  const [schoolName, setSchoolName] = useState('');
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
    const fetch = async () => {
      const [schoolRes, examsRes] = await Promise.all([
        axios.get(`${process.env.REACT_APP_API_URL}/api/schools/${schoolId}`),
        axios.get(`${process.env.REACT_APP_API_URL}/api/exams`)
      ]);
      const school = schoolRes.data;
      const prog = school.programs.find(p => p._id === programId);
      setProgram(prog);
      setSchoolName(school.name);
      setExams(examsRes.data);
      setLoading(false);
    };
    fetch();
  }, [schoolId, programId]);

  const getBatchExamCount = (batchId) => {
    return exams.filter(e => e.class?.toString() === batchId).length;
  };

  if (loading) return <div className="loading-brd">Loading...</div>;

  return (
    <div className="exam-report-container-brd">
      <Sidebar user={user} onLogout={onLogout} onToggle={setIsSidebarOpen} isOpen={isSidebarOpen} />
      <main className={`exam-report-content-brd ${isSidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        <div className="exam-report-header-brd">
          <h2>{schoolName} → {program?.name} → Batches</h2>
          <button className="back-btn-brd" onClick={() => navigate(-1)}>Back</button>
        </div>
        <div className="exam-grid-brd">
          {program?.semesters.map(batch => (
            <div
              key={batch._id}
              className="exam-card-brd"
              onClick={() => navigate(`/admin/exam-reports/school/${schoolId}/program/${programId}/batch/${batch._id}`)}
            >
              <h3>{batch.name}</h3>
              <p><strong>Exams:</strong> {getBatchExamCount(batch._id)}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
};

export default ProgramExamReports;