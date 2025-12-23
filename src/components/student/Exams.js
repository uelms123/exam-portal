import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import StudentSidebar from './StudentSidebar';
import './StudentExams.css';
import axios from 'axios';

const Exams = ({ user, onLogout }) => {
  const [currentTab, setCurrentTab] = useState('ongoing');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedExam, setSelectedExam] = useState(null);
  const [exams, setExams] = useState([]);
  const [schools, setSchools] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const uid = localStorage.getItem('uid') || location.state?.uid;

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        console.log(`Fetching exams and schools for uid: ${uid}`);
        const [examsResponse, schoolsResponse] = await Promise.all([
          axios.get(`${process.env.REACT_APP_API_URL}/api/exams`, { params: { uid } }),
          axios.get(`${process.env.REACT_APP_API_URL}/api/schools`),
        ]);
        console.log('Exams fetched:', examsResponse.data);
        console.log('Schools fetched:', schoolsResponse.data);

        // Map exams to include program, semester names, and check completion status
        const enrichedExams = await Promise.all(
          examsResponse.data.map(async (exam) => {
            const classId = exam.class?.toString();
            let programName = 'N/A';
            let semesterName = 'N/A';
            let completed = exam.completed || false;

            // Find the school, program, and semester for the exam's class ID
            for (const school of schoolsResponse.data) {
              for (const program of school.programs) {
                const semester = program.semesters.find(s => s._id.toString() === classId);
                if (semester) {
                  programName = program.name;
                  semesterName = semester.name;
                  break;
                }
              }
              if (programName !== 'N/A') break;
            }

            // Check if an exam report exists to confirm completion
            try {
              const reportResponse = await axios.get(
                `${process.env.REACT_APP_API_URL}/api/exams/${exam._id}/report/${uid}`
              );
              if (reportResponse.data && reportResponse.data.completed) {
                completed = true;
              }
            } catch (err) {
              console.log(`No report found for exam ${exam._id} and uid ${uid}`);
            }

            return {
              ...exam,
              program: { name: programName },
              semester: { name: semesterName },
              completed,
            };
          })
        );

        // Filter enriched exams to include only those where the student is enrolled in the semester
        const studentExams = enrichedExams.filter(exam => {
          const classId = exam.class?.toString();
          for (const school of schoolsResponse.data) {
            for (const program of school.programs) {
              const semester = program.semesters.find(s => s._id.toString() === classId);
              if (semester && semester.students.some(stu => stu.uid === uid)) {
                return true;
              }
            }
          }
          return false;
        });

        setExams(studentExams);
        setSchools(schoolsResponse.data);
        setLoading(false);
      } catch (err) {
        console.error('Error fetching data:', err.message);
        setError('Failed to fetch exams or schools. Please try again later.');
        setLoading(false);
      }
    };

    if (uid) {
      fetchData();
    } else {
      console.error('No uid found');
      setError('User ID not found. Please log in again.');
      setLoading(false);
      setTimeout(() => navigate('/login', { replace: true }), 3000);
    }
  }, [uid, navigate]);

  const getExamStatus = (exam) => {
    const currentTime = new Date();
    const startDateTime = new Date(exam.startDate);
    const endDateTime = new Date(exam.endDate);

    if (exam.completed) {
      return 'completed';
    }
    if (currentTime < startDateTime) {
      return 'upcoming';
    }
    if (currentTime >= startDateTime && currentTime <= endDateTime) {
      return 'ongoing';
    }
    return 'completed'; // Exams past end date are considered completed
  };

  const isExamTimeOver = (exam) => {
    const currentTime = new Date();
    const endDateTime = new Date(exam.endDate);
    return currentTime > endDateTime;
  };

  const filteredExams = exams.filter((exam) => {
    const status = getExamStatus(exam);
    const matchesSearch = exam.title.toLowerCase().includes(searchTerm.toLowerCase());
    console.log(`Exam ${exam._id}: status=${status}, completed=${exam.completed}, matchesSearch=${matchesSearch}`);
    return status === currentTab && matchesSearch;
  });

  const openModal = async (exam) => {
    try {
      console.log(`Fetching report for exam: ${exam._id}, uid: ${uid}`);
      const response = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/exams/${exam._id}/report/${uid}`
      );
      console.log('Exam report:', response.data);
      setSelectedExam({ ...exam, report: response.data });
    } catch (err) {
      console.error('Error fetching exam report:', err.message);
      setSelectedExam({ ...exam, report: null });
    }
  };

  const closeModal = () => {
    setSelectedExam(null);
  };

  const startExam = () => {
    if (selectedExam) {
      if (selectedExam.completed) {
        alert('This exam has already been completed.');
        closeModal();
        return;
      }
      if (isExamTimeOver(selectedExam)) {
        alert('This exam has ended and cannot be attended.');
        closeModal();
        return;
      }
      console.log(`Starting exam: ${selectedExam._id}`);
      window.open(`/student/exam/${selectedExam._id}?uid=${uid}`, '_blank');
      closeModal();
    }
  };

  const getFileNameFromUrl = (url) => {
    if (!url) return 'No file uploaded';
    const parts = url.split('/');
    return parts[parts.length - 1] || 'Unknown file';
  };

  const handleSidebarToggle = (isOpen) => {
    setIsSidebarOpen(isOpen);
  };

  const formatDate = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleString('en-US', { month: 'short', day: 'numeric' });
  };

  const formatTime = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  };

  const getNoExamsMessage = () => {
    switch (currentTab) {
      case 'ongoing':
        return 'No exams scheduled for today.';
      case 'upcoming':
        return 'No upcoming exams found.';
      case 'completed':
        return 'No completed exams found.';
      default:
        return 'No exams available.';
    }
  };

  if (loading) return <div className="loading-std">Loading exams...</div>;
  if (error) return <div className="error-std">{error}</div>;

  return (
    <div className="exams-container-std">
      <StudentSidebar
        user={user}
        onLogout={onLogout}
        onToggle={handleSidebarToggle}
        isOpen={isSidebarOpen}
      />
      <main className={`exams-content-std ${isSidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        <div className="student-exams-std">
          <h2>Exams</h2>
          <input
            type="text"
            placeholder="Search exams..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input-std"
          />
          <div className="tabs-std">
            <button
              className={currentTab === 'ongoing' ? 'active' : ''}
              onClick={() => setCurrentTab('ongoing')}
            >
              Ongoing
            </button>
            <button
              className={currentTab === 'upcoming' ? 'active' : ''}
              onClick={() => setCurrentTab('upcoming')}
            >
              Upcoming
            </button>
            <button
              className={currentTab === 'completed' ? 'active' : ''}
              onClick={() => setCurrentTab('completed')}
            >
              Completed
            </button>
          </div>
          {filteredExams.length === 0 ? (
            <div className="no-exams-std">{getNoExamsMessage()}</div>
          ) : (
            <ul className="exam-list-std">
              {filteredExams.map((exam) => (
                <li key={exam._id} onClick={() => openModal(exam)} className="exam-item-std">
                  <div className="exam-header-std">
                    <span className="exam-program-std">{exam.program?.name || 'N/A'}</span>
                    <h3 className="exam-title-std">{exam.title || 'Untitled Exam'}</h3>
                    <span className="exam-semester-std">{exam.semester?.name || 'N/A'}</span>
                  </div>
                  <ul className="exam-details-list-std">
                    <li className="date-std">
                      <span className="label-std">Date:</span> {formatDate(exam.startDate)}
                    </li>
                    <li className="start-time-std">
                      <span className="label-std">Start Time:</span> {formatTime(exam.startDate)}
                    </li>
                    <li className="end-time-std">
                      <span className="label-std">End Time:</span> {formatTime(exam.endDate)}
                    </li>
                    <li className="duration-std">
                      <span className="label-std">Duration:</span> {exam.duration} minutes
                    </li>
                    <li className="status-std">
                      <span className="label-std">Status:</span>{' '}
                      {exam.completed
                        ? 'Completed'
                        : exam.attended
                        ? 'Submitted'
                        : isExamTimeOver(exam)
                        ? 'Missed'
                        : getExamStatus(exam)}
                    </li>
                  </ul>
                </li>
              ))}
            </ul>
          )}
          {selectedExam && (
            <div className="modal-std" onClick={closeModal}>
              <div className="modal-content-std" onClick={(e) => e.stopPropagation()}>
                <h3>{selectedExam.title}</h3>
                <p>
                  <span className="label-std">Program:</span>{' '}
                  {selectedExam.program?.name || 'N/A'}
                </p>
                <p>
                  <span className="label-std">Semester:</span>{' '}
                  {selectedExam.semester?.name || 'N/A'}
                </p>
                <p>
                  <span className="label-std">Start Date:</span>{' '}
                  {formatDate(selectedExam.startDate)}
                </p>
                <p>
                  <span className="label-std">Start Time:</span>{' '}
                  {formatTime(selectedExam.startDate)}
                </p>
                <p>
                  <span className="label-std">End Date:</span>{' '}
                  {formatDate(selectedExam.endDate)}
                </p>
                <p>
                  <span className="label-std">End Time:</span>{' '}
                  {formatTime(selectedExam.endDate)}
                </p>
                <p>
                  <span className="label-std">Duration:</span> {selectedExam.duration} minutes
                </p>
                {selectedExam.description && (
                  <p>
                    <span className="label-std">Details:</span>{' '}
                    {selectedExam.completed
                      ? 'Exam Completed'
                      : isExamTimeOver(selectedExam) && !selectedExam.attended
                      ? 'Exam Not Attended'
                      : selectedExam.description}
                  </p>
                )}
                {selectedExam.report && (selectedExam.completed || selectedExam.attended) && (
                  <>
                    <p>
                      <span className="label-std">Attend Time:</span>{' '}
                      {selectedExam.report.examStartTime
                        ? new Date(selectedExam.report.examStartTime).toLocaleString()
                        : 'Not available'}
                    </p>
                    <p>
                      <span className="label-std">Finish Time:</span>{' '}
                      {selectedExam.report.examEndTime
                        ? new Date(selectedExam.report.examEndTime).toLocaleString()
                        : 'Not available'}
                    </p>
                    <p>
                      <span className="label-std">Uploaded File:</span>{' '}
                      {getFileNameFromUrl(selectedExam.report.reportUrl)}
                    </p>
                  </>
                )}
                {getExamStatus(selectedExam) === 'ongoing' &&
                  !selectedExam.completed &&
                  !isExamTimeOver(selectedExam) && (
                    <button className="start-btn-std" onClick={startExam}>
                      Start Exam
                    </button>
                  )}
                {getExamStatus(selectedExam) === 'completed' && (
                  <>
                    {isExamTimeOver(selectedExam) && !selectedExam.attended && !selectedExam.completed ? (
                      <p>Exam Not Attended</p>
                    ) : (
                      <p>Exam Completed</p>
                    )}
                  </>
                )}
                {getExamStatus(selectedExam) === 'upcoming' && (
                  <p>Scheduled exam, check back later!</p>
                )}
                <button className="close-btn-std" onClick={closeModal}>
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Exams;