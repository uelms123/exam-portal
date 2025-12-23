import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import './ExamDetailedReport.css';

const ExamDetailedReport = () => {
  const { examId } = useParams();
  const navigate = useNavigate();

  // 🔥 FIX: BACK BUTTON FUNCTION ADDED
  const handleBack = () => {
    navigate(-1);
  };

  const [exam, setExam] = useState(null);
  const [students, setStudents] = useState([]);
  const [reports, setReports] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [submissions, setSubmissions] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const getStudentName = (email) => {
    if (!email) return 'N/A';
    const namePart = email.split('@')[0].replace(/[0-9]/g, '');
    return namePart.charAt(0).toUpperCase() + namePart.slice(1);
  };

  // Fetch exam details
  useEffect(() => {
    const fetchExam = async () => {
      if (!examId) {
        console.error('No examId provided in URL parameters');
        setError('Invalid exam ID.');
        setLoading(false);
        return;
      }
      try {
        console.log(`Fetching exam details for ID: ${examId}`);
        const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/exams/${examId}`);
        console.log('Exam details fetched:', response.data);
        setExam(response.data);
      } catch (err) {
        console.error('Error fetching exam:', err.message, err.response?.data);
        setError(
          err.response?.status === 404
            ? 'Exam not found. Please check the exam ID or try another exam.'
            : 'Failed to load exam details. Please check the server.'
        );
      } finally {
        setLoading(false);
      }
    };
    fetchExam();
  }, [examId]);

  // Fetch students
  useEffect(() => {
    const fetchStudents = async () => {
      if (examId) {
        try {
          console.log(`Fetching students for exam ID: ${examId}`);
          const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/exams/${examId}/students`);
          console.log('Students fetched:', response.data);
          const studentsWithNames = response.data.map((student) => ({
            ...student,
            name: getStudentName(student.email),
            attended: false,
          }));
          setStudents(studentsWithNames);
        } catch (err) {
          console.error('Error fetching students:', err.message, err.response?.data);
          setError(
            err.response?.status === 404
              ? 'No students found for this exam.'
              : 'Failed to load students. Please check the server.'
          );
        }
      }
    };
    fetchStudents();
  }, [examId]);

  // Fetch reports
  useEffect(() => {
    const fetchReports = async () => {
      if (examId) {
        try {
          console.log(`Fetching reports for exam ID: ${examId}`);
          const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/exams/${examId}/reports`);
          console.log('Reports fetched:', response.data);
          setReports(response.data);
        } catch (err) {
          console.error('Error fetching reports:', err.message, err.response?.data);
          setReports([]);
        }
      }
    };
    fetchReports();
  }, [examId]);

  // Fetch submissions
  useEffect(() => {
    const fetchSubmissions = async () => {
      if (examId && students.length > 0) {
        try {
          console.log(`Fetching submissions for exam ID: ${examId}`);
          const submissionPromises = students.map(async (student) => {
            try {
              console.log(`Fetching submissions for UID: ${student.uid}`);
              const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/exams/${examId}/submissions/${student.uid}`);
              const submissionsData = Array.isArray(response.data) ? response.data : [];
              return { uid: student.uid, submissions: submissionsData };
            } catch (err) {
              console.error(`Error fetching submissions for ${student.uid}:`, err.message);
              return { uid: student.uid, submissions: [] };
            }
          });
          const submissionsArray = await Promise.all(submissionPromises);
          const submissionsMap = submissionsArray.reduce((acc, { uid, submissions }) => {
            acc[uid] = submissions;
            return acc;
          }, {});
          setSubmissions(submissionsMap);

          setStudents((prevStudents) =>
            prevStudents.map((student) => {
              const hasSubmission = submissionsMap[student.uid]?.length > 0;
              const hasReport = reports.some((r) => r.uid === student.uid && (r.userAnswers || r.completed));
              return {
                ...student,
                attended: hasSubmission || hasReport,
              };
            })
          );
        } catch (err) {
          console.error('Error fetching submissions:', err.message);
          setSubmissions({});
        }
      }
    };
    fetchSubmissions();
  }, [examId, students, reports]);

  const handleSearch = (e) => {
    setSearchQuery(e.target.value);
  };

  const handleViewFile = (submission) => {
    if (!submission?.fileUrl) {
      alert('No file available to view.');
      return;
    }
    window.open(submission.fileUrl, '_blank', 'noopener,noreferrer');
  };

  const handleViewReport = async (student) => {
    try {
      const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/exams/${examId}/report/${student.uid}`);
      const report = response.data;
      if (report && report.reportUrl) {
        window.open(report.reportUrl, '_blank', 'noopener,noreferrer');
      } else {
        alert('No report PDF found.');
      }
    } catch (err) {
      if (err.response?.status === 404) {
        const submissionsForStudent = submissions[student.uid] || [];
        const report = reports.find((r) => r.uid === student.uid) || {};
        const data = `
          Exam Report
          Exam: ${exam?.title || 'Unknown'}
          Date: ${exam?.startDate ? new Date(exam.startDate).toLocaleDateString() : 'N/A'}
          Name: ${student.name || 'N/A'}
          Email: ${student.email || 'N/A'}
          Attended: ${student.attended ? 'Yes' : 'No'}
          Submissions:
          ${submissionsForStudent.length > 0
            ? submissionsForStudent
                .map((sub, index) => `Question ${index + 1} File: ${sub.fileUrl || 'None'}`)
                .join('\n')
            : 'No submissions'}
        `;
        alert(data);
      } else {
        alert('Failed to fetch report. Please try again.');
      }
    }
  };

  const handleDownloadAllSubmissions = async () => {
    if (!students.length) {
      alert('No students available.');
      return;
    }
    setDownloading(true);
    try {
      const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/exams/${examId}/download-submissions`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${exam?.title.replace(/[^a-zA-Z0-9-_]/g, '_')}_submissions.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert(`Failed to download submissions: ${err.message}`);
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadAllReports = async () => {
    if (!students.length) {
      alert('No students available.');
      return;
    }
    setDownloading(true);
    try {
      const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/exams/${examId}/download-reports`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${exam?.title.replace(/[^a-zA-Z0-9-_]/g, '_')}_reports.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert(`Failed to download reports: ${err.message}`);
    } finally {
      setDownloading(false);
    }
  };

  const getFilteredStudents = () => {
    if (!Array.isArray(students)) {
      return [];
    }
    return students.filter((student) => {
      const matchesSearch =
        (student.email && student.email.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (student.name && student.name.toLowerCase().includes(searchQuery.toLowerCase()));
      let matchesFilter = true;
      if (filter === 'attended') matchesFilter = student.attended;
      else if (filter === 'not_attended') matchesFilter = !student.attended;
      return matchesSearch && matchesFilter;
    });
  };

  const filteredStudents = getFilteredStudents();

  if (loading) return <div className="loading">Loading exam details...</div>;

  if (error)
    return (
      <div className="top-bar">
        <h2 className="exam-heading">{exam?.title || 'Exam Report'}</h2>
        <button className="navigate-back action-btn secondary-action" onClick={handleBack}>
          ← Back to Batch Exams
        </button>
      </div>
    );

  return (
    <div className="exam-detailed-report">
      <div className="top-bar">
        <h2 className="exam-heading">{exam?.title}</h2>
        <button className="navigate-back action-btn secondary-action" onClick={handleBack}>
          ← Back to Batch Exams
        </button>
      </div>

      <div className="search-filter-section">
        <div className="student-search">
          <input
            type="text"
            placeholder="Search by name or email"
            value={searchQuery}
            onChange={handleSearch}
          />
        </div>
        <div className="filter-buttons">
          <button className={`filter-button ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>
            All
          </button>
          <button className={`filter-button ${filter === 'attended' ? 'active' : ''}`} onClick={() => setFilter('attended')}>
            Attended
          </button>
          <button className={`filter-button ${filter === 'not_attended' ? 'active' : ''}`} onClick={() => setFilter('not_attended')}>
            Not Attended
          </button>
        </div>
      </div>

      <div className="download-all-section">
        <button className="action-btn download-all-btn download-submissions-btn" onClick={handleDownloadAllSubmissions} disabled={downloading}>
          {downloading ? 'Downloading...' : 'Download All Submissions'}
        </button>
        <button className="action-btn download-all-btn download-reports-btn" onClick={handleDownloadAllReports} disabled={downloading}>
          {downloading ? 'Downloading...' : 'Download All Reports'}
        </button>
      </div>

      <div className="students-list">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredStudents.map((student) => {
              const report = reports.find((r) => r.uid === student.uid);
              const studentSubmissions = submissions[student.uid] || [];
              return (
                <tr key={student._id || student.uid}>
                  <td>{student.name || 'N/A'}</td>
                  <td>
                    {student.email || 'N/A'}
                    <span className={`badge ${student.attended ? 'attended' : 'not-attended'}`}>
                      {student.attended ? 'Attended' : 'Not Attended'}
                    </span>
                  </td>
                  <td>
                    {studentSubmissions.length > 0 ? (
                      studentSubmissions.map((sub, index) => (
                        <button
                          key={index}
                          className="action-btn view-file-btn"
                          onClick={() => handleViewFile(sub)}
                          disabled={!sub.fileUrl}
                        >
                          View Submission {index + 1}
                        </button>
                      ))
                    ) : (
                      <button className="action-btn view-file-btn" disabled>
                        No Submissions
                      </button>
                    )}

                    <button className="action-btn view-report-btn" onClick={() => handleViewReport(student)} disabled={!report}>
                      {report ? 'View Report' : 'No Report'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ExamDetailedReport;
