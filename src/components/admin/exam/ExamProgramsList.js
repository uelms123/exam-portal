// ExamProgramsList.js
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import Sidebar from '../Sidebar';
import { FaBars, FaArrowLeft } from 'react-icons/fa';
import './ExamList.css';

const ExamProgramsList = ({ user, onLogout }) => {
  const { schoolId } = useParams();
  const navigate = useNavigate();
  const [school, setSchool] = useState(null);
  const [exams, setExams] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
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
    const fetchData = async () => {
      try {
        const [schoolRes, examsRes] = await Promise.all([
          axios.get(`${process.env.REACT_APP_API_URL}/api/schools/${schoolId}`),
          axios.get(`${process.env.REACT_APP_API_URL}/api/exams`)
        ]);
        setSchool(schoolRes.data);
        setExams(examsRes.data);
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [schoolId]);

  const getExamCountForProgram = (programId) => {
    return exams.filter(exam => {
      if (!exam.class) return false;
      return school?.programs.find(p => p._id === programId)?.semesters.some(
        s => s._id.toString() === exam.class.toString()
      );
    }).length;
  };

  const filteredPrograms = (school?.programs || []).filter(program =>
    program.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSidebarToggle = (isOpen) => {
    setIsSidebarOpen(isOpen);
  };

  if (loading) return <div className="loading-el1">Loading...</div>;
  if (!school) return <div className="no-results-el1">School not found.</div>;

  return (
    <div className="exam-list-container">
      <Sidebar user={user} onLogout={onLogout} onToggle={handleSidebarToggle} isOpen={isSidebarOpen} />
      <main className={`exam-list-content ${isSidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>

        {isMobile && (
          <div className="exam-list-mobile-navbar">
            <button className="exam-list-toggle-button" onClick={() => handleSidebarToggle(!isSidebarOpen)}>
              <FaBars />
            </button>
            <h1 className="exam-list-navbar-title">{school.name} Programs</h1>
            <button className="exam-list-back-button" onClick={() => navigate('/admin/exams')}>
              <FaArrowLeft />
            </button>
          </div>
        )}

        <div className={`exam-list-container-el1 ${isMobile ? 'exam-list-mobile' : ''}`}>
          <div className="exam-list-wrapper-el1">
            <div className="exam-list-header-el1">
              {!isMobile && (
                <>
                  <h2>{school.name} - Programs</h2>
                  <button className="back-btn" onClick={() => navigate('/admin/exams')}>
                    Back to Schools
                  </button>
                </>
              )}
            </div>

            <div className="search-bar-el1">
              <input
                type="text"
                placeholder="Search programs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="search-input-el1"
              />
            </div>

            <div className="exam-grid-el1">
              {filteredPrograms.length > 0 ? (
                filteredPrograms.map(program => {
                  const examCount = getExamCountForProgram(program._id);
                  return (
                    <div
                      key={program._id}
                      className="exam-card-el1"
                      onClick={() => navigate(`/admin/exams/school/${schoolId}/program/${program._id}/batches`)}
                      style={{ cursor: 'pointer' }}
                    >
                      <div className="exam-card-header-el1">
                        <h3>{program.name}</h3>
                      </div>
                      <div className="exam-card-body-el1">
                        <div className="exam-info-el1">
                          <div className="info-item-el1">
                            <span>Batches:</span>
                            <span>{program.semesters?.length || 0}</span>
                          </div>
                          <div className="info-item-el1">
                            <span>Exams:</span>
                            <span>{examCount}</span>
                          </div>
                        </div>
                        <button
                          className="view-details-btn-el1"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/admin/exams/school/${schoolId}/program/${program._id}/batches`);
                          }}
                        >
                          View Batches
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="no-results-el1">
                  No programs found.
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ExamProgramsList;