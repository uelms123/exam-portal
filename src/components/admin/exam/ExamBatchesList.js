// ExamBatchesList.js
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import Sidebar from '../Sidebar';
import { FaBars, FaArrowLeft } from 'react-icons/fa';
import './ExamList.css';

const ExamBatchesList = ({ user, onLogout }) => {
  const { schoolId, programId } = useParams();
  const navigate = useNavigate();
  const [program, setProgram] = useState(null);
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
        const foundSchool = schoolRes.data;
        setSchool(foundSchool);
        const foundProgram = foundSchool.programs.find(p => p._id === programId);
        setProgram(foundProgram);
        setExams(examsRes.data);
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [schoolId, programId]);

  const getExamCountForBatch = (batchId) => {
    return exams.filter(exam => exam.class?.toString() === batchId).length;
  };

  const filteredBatches = (program?.semesters || []).filter(batch =>
    batch.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSidebarToggle = (isOpen) => {
    setIsSidebarOpen(isOpen);
  };

  if (loading) return <div className="loading-el1">Loading...</div>;
  if (!program || !school) return <div className="no-results-el1">Program not found.</div>;

  return (
    <div className="exam-list-container">
      <Sidebar user={user} onLogout={onLogout} onToggle={handleSidebarToggle} isOpen={isSidebarOpen} />
      <main className={`exam-list-content ${isSidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>

        {isMobile && (
          <div className="exam-list-mobile-navbar">
            <button className="exam-list-toggle-button" onClick={() => handleSidebarToggle(!isSidebarOpen)}>
              <FaBars />
            </button>
            <h1 className="exam-list-navbar-title">{program.name} Batches</h1>
            <button className="exam-list-back-button" onClick={() => navigate(-1)}>
              <FaArrowLeft />
            </button>
          </div>
        )}

        <div className={`exam-list-container-el1 ${isMobile ? 'exam-list-mobile' : ''}`}>
          <div className="exam-list-wrapper-el1">
            <div className="exam-list-header-el1">
              {!isMobile && (
                <>
                  <h2>{school.name} → {program.name} → Batches</h2>
                  <button className="back-btn" onClick={() => navigate(-1)}>
                    Back to Programs
                  </button>
                </>
              )}
            </div>

            <div className="search-bar-el1">
              <input
                type="text"
                placeholder="Search batches..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="search-input-el1"
              />
            </div>

            <div className="exam-grid-el1">
              {filteredBatches.length > 0 ? (
                filteredBatches.map(batch => {
                  const examCount = getExamCountForBatch(batch._id);
                  return (
                    <div
                      key={batch._id}
                      className="exam-card-el1"
                      onClick={() => navigate(`/admin/exams/school/${schoolId}`, { state: { selectedBatchId: batch._id } })}
                      style={{ cursor: 'pointer' }}
                    >
                      <div className="exam-card-header-el1">
                        <h3>{batch.name}</h3>
                      </div>
                      <div className="exam-card-body-el1">
                        <div className="exam-info-el1">
                          <div className="info-item-el1">
                            <span>Students:</span>
                            <span>{batch.students?.length || 0}</span>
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
                            navigate(`/admin/exams/school/${schoolId}`, { state: { selectedBatchId: batch._id } });
                          }}
                        >
                          View Exams
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="no-results-el1">
                  No batches found.
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ExamBatchesList;