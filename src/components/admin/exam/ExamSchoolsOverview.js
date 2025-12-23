// ExamSchoolsOverview.js
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import Sidebar from '../Sidebar';
import { FaBars, FaPlus } from 'react-icons/fa';
import './ExamList.css';

const ExamSchoolsOverview = ({ user, onLogout }) => {
  const navigate = useNavigate();
  const [schools, setSchools] = useState([]);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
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
        const [schoolsRes, examsRes] = await Promise.all([
          axios.get(`${process.env.REACT_APP_API_URL}/api/schools`),
          axios.get(`${process.env.REACT_APP_API_URL}/api/exams`)
        ]);
        setSchools(schoolsRes.data);
        setExams(examsRes.data);
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleCreateExam = () => {
    navigate('/admin/exam-creation');
  };

  const getExamCountForSchool = (schoolId) => {
    return exams.filter(exam => {
      const school = schools.find(s => s._id === schoolId);
      if (!school || !exam.class) return false;
      return school.programs.some(program =>
        program.semesters.some(semester => semester._id.toString() === exam.class.toString())
      );
    }).length;
  };

  const filteredSchools = schools.filter((school) => {
    const matchesSearch = school && school.name && typeof school.name === 'string'
      ? school.name.toLowerCase().includes(searchQuery.toLowerCase())
      : false;
    
    const hasExams = getExamCountForSchool(school._id) > 0;

    return matchesSearch && hasExams;
  });

  const handleSidebarToggle = (isOpen) => {
    setIsSidebarOpen(isOpen);
  };

  if (loading) {
    return <div className="loading-el1">Loading...</div>;
  }

  return (
    <div className="exam-list-container">
      <Sidebar
        user={user}
        onLogout={onLogout}
        onToggle={handleSidebarToggle}
        isOpen={isSidebarOpen}
      />
      <main className={`exam-list-content ${isSidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>

        {/* Mobile Navbar */}
        {isMobile && (
          <div className="exam-list-mobile-navbar">
            <button
              className="exam-list-toggle-button"
              onClick={() => handleSidebarToggle(!isSidebarOpen)}
            >
              <FaBars />
            </button>
            <h1 className="exam-list-navbar-title">Exams by School</h1>
            <button
              className="exam-list-create-button"
              onClick={handleCreateExam}
              title="Create Exam"
            >
              <FaPlus />
            </button>
          </div>
        )}

        <div className={`exam-list-container-el1 ${isMobile ? 'exam-list-mobile' : ''}`}>
          <div className="exam-list-wrapper-el1">
            <div className="exam-list-header-el1">
              {!isMobile && (
                <>
                  <h2>Exams by School</h2>
                  <div>
                    <button className="create-exam-btn-el1" onClick={handleCreateExam}>
                      <FaPlus /> Create Exam
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Search Bar */}
            <div className="search-bar-el1">
              <input
                type="text"
                placeholder="Search schools by name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="search-input-el1"
              />
            </div>

            {/* Schools Grid */}
            <div className="exam-grid-el1">
              {filteredSchools.length > 0 ? (
                filteredSchools.map(school => {
                  const totalBatches = school.programs.reduce((sum, program) => sum + (program.semesters?.length || 0), 0);
                  const totalExams = getExamCountForSchool(school._id);

                  return (
                    <div
                      className="exam-card-el1"
                      key={school._id}
                      onClick={() => navigate(`/admin/exams/school/${school._id}/programs`)}
                      style={{ cursor: 'pointer' }}
                    >
                      <div className="exam-card-header-el1">
                        <h3>{school.name || 'Unnamed School'}</h3>
                      </div>
                      <div className="exam-card-body-el1">
                        <div className="exam-info-el1">
                          <div className="info-item-el1">
                            <span>Programs:</span>
                            <span>{school.programs.length}</span>
                          </div>
                          <div className="info-item-el1">
                            <span>Batches:</span>
                            <span>{totalBatches}</span>
                          </div>
                          <div className="info-item-el1">
                            <span>Exams:</span>
                            <span>{totalExams}</span>
                          </div>
                        </div>
                        <button
                          className="view-details-btn-el1"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/admin/exams/school/${school._id}/programs`);
                          }}
                        >
                          View Programs
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="no-results-el1">
                  No schools with exams found.
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ExamSchoolsOverview;