import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import axios from 'axios';
import Sidebar from '../Sidebar';
import { FaBars } from 'react-icons/fa';
import './ExamList.css';

const SchoolExamsList = ({ user, onLogout }) => {
  const navigate = useNavigate();
  const { schoolId } = useParams();
  const location = useLocation();
  const selectedBatchId = location.state?.selectedBatchId;

  const [exams, setExams] = useState([]);
  const [schools, setSchools] = useState([]);
  const [schoolName, setSchoolName] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [programFilter, setProgramFilter] = useState('');
  const [semesterFilter, setSemesterFilter] = useState('');
  const [selectedExam, setSelectedExam] = useState(null);
  const [showModal, setShowModal] = useState(false);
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
        const foundSchool = schoolsRes.data.find(s => s._id === schoolId);
        setSchoolName(foundSchool ? foundSchool.name : '');
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [schoolId]);

  const handleViewDetails = (exam) => {
    setSelectedExam(exam);
    setShowModal(true);
  };

  const handleView = (exam) => {
    navigate('/admin/exam-creation', { state: { exam, isView: true } });
  };

  const handleEdit = (exam) => {
    navigate('/admin/exam-creation', { state: { exam } });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this exam?')) {
      return;
    }
    try {
      await axios.delete(`${process.env.REACT_APP_API_URL}/api/exams/${id}`);
      setExams(exams.filter(exam => Q => Q._id !== id));
      setShowModal(false);
    } catch (error) {
      console.error('Error deleting exam:', error.message);
      alert('Failed to delete exam');
    }
  };

  const formatDate = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric'
    });
  };

  const formatTime = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  };

  const getProgramAndSemesterName = (exam) => {
    let programName = 'N/A';
    let semesterName = 'N/A';
    for (const school of schools) {
      if (school._id === schoolId) {
        for (const program of school.programs) {
          const semester = program.semesters.find(s => s._id.toString() === exam.class?.toString());
          if (semester) {
            programName = program.name;
            semesterName = semester.name;
            break;
          }
        }
        break;
      }
    }
    return { programName, semesterName };
  };

  // NEW: Extract first question description (or fallback)
  const getQuestionDescription = (exam) => {
    if (!exam.questions || exam.questions.length === 0) return 'No questions';
    const firstQ = exam.questions[0];
    return firstQ.description || firstQ.text || 'Question added';
  };

  const getFilteredExams = () => {
    return exams.filter((exam) => {
      if (!exam || !exam.class) return false;
      const school = schools.find(s => s._id === schoolId);
      if (!school) return false;

      const isExamInSchool = school.programs.some(program =>
        program.semesters.some(semester => semester._id.toString() === exam.class.toString())
      );
      if (!isExamInSchool) return false;

      if (selectedBatchId && exam.class?.toString() !== selectedBatchId) return false;

      if (searchQuery && (!exam.title || !exam.title.toLowerCase().includes(searchQuery.toLowerCase()))) return false;

      const examDate = new Date(exam.startDate).setHours(0, 0, 0, 0);
      if (dateFilter && examDate !== new Date(dateFilter).setHours(0, 0, 0, 0)) return false;

      if (programFilter) {
        const { programName } = getProgramAndSemesterName(exam);
        if (programFilter !== programName) return false;
      }

      if (semesterFilter) {
        const { semesterName } = getProgramAndSemesterName(exam);
        if (semesterFilter !== semesterName) return false;
      }

      return true;
    });
  };

  const filteredExams = getFilteredExams();

  const handleSidebarToggle = (isOpen) => {
    setIsSidebarOpen(isOpen);
  };

  const handleBack = () => {
    navigate(-1);
  };

  if (loading) {
    return <div className="loading-el1">Loading...</div>;
  }

  if (!schoolName) {
    return <div className="no-results-el1">School not found.</div>;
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
        {isMobile && (
          <div className="exam-list-mobile-navbar">
            <button
              className="exam-list-toggle-button"
              onClick={() => handleSidebarToggle(!isSidebarOpen)}
            >
              <FaBars />
            </button>
            <h1 className="exam-list-navbar-title">{schoolName} Exams</h1>
          </div>
        )}
        <div className={`exam-list-container-el1 ${isMobile ? 'exam-list-mobile' : ''}`}>
          <div className="exam-list-wrapper-el1">
            <div className="exam-list-header-el1">
              {!isMobile && (
                <>
                  <h2>{schoolName} Exams</h2>
                  <button className="back-btn" onClick={handleBack}>
                    Back
                  </button>
                </>
              )}
            </div>
            <div className="filter-bar-el1">
              <div className="filter-select-el">
                <select
                  value={programFilter}
                  onChange={(e) => setProgramFilter(e.target.value)}
                  className="date-input-el1"
                >
                  <option value="">All Programs</option>
                  {schools.find(s => s._id === schoolId)?.programs.map(program => (
                    <option key={program._id} value={program.name}>{program.name}</option>
                  ))}
                </select>
              </div>
              <div className="filter-select-el">
                <select
                  value={semesterFilter}
                  onChange={(e) => setSemesterFilter(e.target.value)}
                  className="date-input-el1"
                >
                  <option value="">All Batches</option>
                  {schools.find(s => s._id === schoolId)?.programs.flatMap(program =>
                    program.semesters.map(semester => (
                      <option key={semester._id} value={semester.name}>{semester.name}</option>
                    ))
                  )}
                </select>
              </div>
              <div className="date-filter-el1">
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="date-input-el1"
                />
              </div>
              <input
                type="text"
                placeholder="Search exams by title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="search-input-el1"
              />
            </div>

            {/* EXAM GRID - NOW WITH DESCRIPTION UNDER TIME */}
            <div className="exam-grid-el1">
              {filteredExams.length > 0 ? (
                filteredExams.map(item => {
                  const { programName, semesterName } = getProgramAndSemesterName(item);
                  const questionDesc = getQuestionDescription(item);

                  return (
                    <div key={item._id} className="exam-card-el1">
                      <div className="exam-card-header-el1">
                        <h3>{item.title || 'Untitled Exam'}</h3>
                      </div>
                      <div className="exam-card-body-el1">
                        <div className="exam-info-el1">
                          <div className="info-item-el1">
                            <span>Program:</span>
                            <span>{programName}</span>
                          </div>
                          <div className="info-item-el1">
                            <span>Batch:</span>
                            <span>{semesterName}</span>
                          </div>
                          <div className="info-item-el1">
                            <span>Date:</span>
                            <span>{formatDate(item.startDate)}</span>
                          </div>
                          <div className="info-item-el1">
                            <span>Time:</span>
                            <span>{formatTime(item.startDate)}</span>
                          </div>
                          {/* NEW: Question Description under Time */}
                          <div className="info-item-el1 question-desc-item">
                            <span>Description:</span>
                            <span className="question-desc-text">
                              {questionDesc.length > 50 
                                ? questionDesc.substring(0, 50) + '...' 
                                : questionDesc}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="exam-card-footer-el1">
                        <button
                          className="view-details-btn-el1"
                          onClick={() => handleViewDetails(item)}
                        >
                          View Details
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="no-results-el1">
                  No exams found.
                </div>
              )}
            </div>

            {/* MODAL - ALSO SHOWS FULL QUESTIONS */}
            {showModal && selectedExam && (
              <div className="modal-overlay-el1" onClick={() => setShowModal(false)}>
                <div className="modal-content-el1" onClick={e => e.stopPropagation()}>
                  <div className="modal-header-el1">
                    <h3>{selectedExam.title || 'Untitled Exam'}</h3>
                    <button
                      className="close-modal-el1"
                      onClick={() => setShowModal(false)}
                    >
                      ×
                    </button>
                  </div>
                  <div className="modal-body-el1">
                    <div className="exam-details-el1">
                      <div className="detail-row-el1">
                        <span className="detail-label-el1">Program:</span>
                        <span className="detail-value-el1">{getProgramAndSemesterName(selectedExam).programName || 'N/A'}</span>
                      </div>
                      <div className="detail-row-el1">
                        <span className="detail-label-el1">Batch:</span>
                        <span className="detail-value-el1">{getProgramAndSemesterName(selectedExam).semesterName || 'N/A'}</span>
                      </div>
                      <div className="detail-row-el1">
                        <span className="detail-label-el1">Duration:</span>
                        <span className="detail-value-el1">{selectedExam.duration || 'N/A'} minutes</span>
                      </div>
                      <div className="detail-row-el1">
                        <span className="detail-label-el1">Start Time:</span>
                        <span className="detail-value-el1">{formatDate(selectedExam.startDate)} {formatTime(selectedExam.startDate)}</span>
                      </div>
                      <div className="detail-row-el1">
                        <span className="detail-label-el1">End Time:</span>
                        <span className="detail-value-el1">{formatDate(selectedExam.endDate)} {formatTime(selectedExam.endDate)}</span>
                      </div>
                      <div className="detail-row-el1">
                        <span className="detail-label-el1">Questions:</span>
                        <div className="detail-value-el1">
                          {selectedExam.questions && selectedExam.questions.length > 0 ? (
                            selectedExam.questions.map((q, idx) => (
                              <div key={idx} className="modal-question-item">
                                <strong>Q{idx + 1}:</strong> {q.description || q.text || 'No description'}
                              </div>
                            ))
                          ) : (
                            'N/A'
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="modal-footer-el1">
                    <button className="view-btn-el1" onClick={() => handleView(selectedExam)}>View</button>
                    <button className="edit-btn-el1" onClick={() => handleEdit(selectedExam)}>Edit</button>
                    <button className="delete-btn-el1" onClick={() => handleDelete(selectedExam._id)}>Delete</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default SchoolExamsList;