// src/components/admin/report/BatchExamReports.js
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FaBars } from 'react-icons/fa';
import Sidebar from '../Sidebar';
import './SemesterExamReports.css'; // Reusing your existing styles

const BatchExamReports = ({ user, onLogout }) => {
  const { schoolId, programId, batchId } = useParams();
  const navigate = useNavigate();

  const [exams, setExams] = useState([]);
  const [batchName, setBatchName] = useState('Loading...');
  const [programName, setProgramName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [reports, setReports] = useState([]);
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
      if (!schoolId || !programId || !batchId) return;

      try {
        setLoading(true);

        // Fetch school + exams in parallel
        const [schoolRes, allExamsRes] = await Promise.all([
          axios.get(`${process.env.REACT_APP_API_URL}/api/schools/${schoolId}`),
          axios.get(`${process.env.REACT_APP_API_URL}/api/exams`)
        ]);

        const school = schoolRes.data;
        setSchoolName(school.name || 'Unknown School');

        const program = school.programs?.find(p => p._id === programId);
        setProgramName(program?.name || 'Unknown Program');

        const batch = program?.semesters?.find(s => s._id === batchId);
        setBatchName(batch?.name || 'Unknown Batch');

        // Filter exams belonging to this exact batch
        const batchExams = allExamsRes.data.filter(exam => 
          exam.class && exam.class.toString() === batchId
        );

        setExams(batchExams);

        // Fetch reports for all exams in this batch
        if (batchExams.length > 0) {
          const reportRequests = batchExams.map(exam =>
            axios.get(`${process.env.REACT_APP_API_URL}/api/exams/${exam._id}/reports`)
              .catch(err => {
                console.warn(`No reports for exam ${exam._id}`, err);
                return { data: [] };
              })
          );

          const responses = await Promise.all(reportRequests);
          const allReports = responses.flatMap(res => res.data);
          setReports(allReports);
        } else {
          setReports([]);
        }

      } catch (err) {
        console.error('Error loading batch exams:', err);
        setBatchName('Error loading batch');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [schoolId, programId, batchId]);

  const getTotalViolations = (examId) => {
    return reports
      .filter(r => r.examId === examId)
      .reduce((sum, r) => sum + (r.totalViolations || 0), 0);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const formatTime = (dateString) => {
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  };

  if (loading) {
    return <div className="loading-brd">Loading exams...</div>;
  }

  return (
    <div className="exam-report-container-brd">
      <Sidebar
        user={user}
        onLogout={onLogout}
        onToggle={setIsSidebarOpen}
        isOpen={isSidebarOpen}
      />

      <main className={`exam-report-content-brd ${isSidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        {/* Mobile Header */}
        {isMobile && (
          <div className="exam-report-mobile-navbar-brd">
            <button
              className="exam-report-toggle-button-brd"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            >
              <FaBars />
            </button>
            <h1 className="exam-report-navbar-title-brd">
              {batchName} Exams
            </h1>
          </div>
        )}

        <div className={`exam-report-container-el1-brd ${isMobile ? 'exam-report-mobile-brd' : ''}`}>
          <div className="exam-report-wrapper-brd">
            {/* Desktop Header */}
            <div className="exam-report-header-brd">
              {!isMobile && (
                <>
                  <h2>
                    {schoolName} → {programName} → {batchName}
                  </h2>
                  <button className="back-btn-brd" onClick={() => navigate(-1)}>
                    Back
                  </button>
                </>
              )}
            </div>

            {/* Exam Cards Grid */}
            <div className="exam-grid-brd">
              {exams.length > 0 ? (
                exams.map(exam => {
                  const totalViolations = getTotalViolations(exam._id);

                  return (
                    <div
                      key={exam._id}
                      className="exam-card-brd"
                      onClick={() => navigate(`/admin/exam-report/${exam._id}`)}
                    >
                      <div className="exam-card-header-brd">
                        <h3>{exam.title || 'Untitled Exam'}</h3>
                      </div>

                      <div className="exam-card-body-brd">
                        <div className="exam-info-brd">
                          <div className="info-item-brd">
                            <span>Date:</span>
                            <span>{formatDate(exam.startDate)}</span>
                          </div>
                          <div className="info-item-brd">
                            <span>Time:</span>
                            <span>{formatTime(exam.startDate)}</span>
                          </div>
                          <div className="info-item-brd">
                            {/* <span>Total Violations:</span> */}
                            {/* <span style={{
                              fontWeight: 'bold',
                              color: totalViolations > 50 ? '#d32f2f' 
                                : totalViolations > 20 ? '#ff9800' 
                                : '#4caf50'
                            }}>
                              {totalViolations}
                            </span> */}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="no-results-brd">
                  No exams found for this batch.
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default BatchExamReports;