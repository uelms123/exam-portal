import React, { useState, useEffect } from 'react';
import Papa from 'papaparse';
import axios from 'axios';
import * as XLSX from 'xlsx';
import { FaBars } from 'react-icons/fa';
import Sidebar from './Sidebar';
import './Students.css';

const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
const noSpacesRegex = /^\S*$/;

const Students = ({ user, onLogout }) => {
  const [students, setStudents] = useState([]);
  const [newStudent, setNewStudent] = useState({ email: '', password: '' });
  const [addStudentLoading, setAddStudentLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState({});
  const [studentFile, setStudentFile] = useState(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [showStudentListModal, setShowStudentListModal] = useState(false);
  const [addMode, setAddMode] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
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
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/students`);
      setStudents(response.data);
    } catch (error) {
      console.error('Error fetching students:', error);
      setError('Failed to load students. Please check if the server is running.');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewStudent(prev => ({ ...prev, [name]: value }));
  };

  const validateStudentInput = (email, password) => {
    if (!email) {
      return 'Student email is required.';
    }
    if (!emailRegex.test(email)) {
      return 'Please enter a valid email address.';
    }
    if (!noSpacesRegex.test(email)) {
      return 'Email cannot contain any spaces.';
    }
    if (!password) {
      return 'Student password is required.';
    }
    return null;
  };

  const handleAddStudent = async (e) => {
    e.preventDefault();
    setAddStudentLoading(true);

    const validationError = validateStudentInput(newStudent.email, newStudent.password);
    if (validationError) {
      alert(validationError);
      setAddStudentLoading(false);
      return;
    }

    try {
      await axios.post(`${process.env.REACT_APP_API_URL}/api/students`, {
        email: newStudent.email.trim(),
        password: newStudent.password.trim(),
      });
      await fetchStudents();
      alert(`Student ${newStudent.email} added successfully!`);
      setNewStudent({ email: '', password: '' });
      setShowAddStudentModal(false);
      setAddMode(null);
    } catch (error) {
      console.error('Error adding student:', error);
      alert(error.response?.data?.error || `Failed to add student: ${error.message}`);
    } finally {
      setAddStudentLoading(false);
    }
  };

  const handleBulkUpload = async () => {
    setBulkLoading(true);

    if (!studentFile) {
      alert('No file selected.');
      setBulkLoading(false);
      return;
    }

    const fileExtension = studentFile.name.split('.').pop().toLowerCase();

    const processUsers = async (users) => {
      const errors = [];
      const validUsers = [];
      
      users.forEach((u, index) => {
        const email = u.email?.toString().trim();
        const password = u.password?.toString().trim();
        
        const validationError = validateStudentInput(email, password);
        if (validationError) {
          errors.push(`Row ${index + 2}: ${validationError}`);
        } else {
          validUsers.push({ email, password });
        }
      });

      if (validUsers.length === 0) {
        alert('No valid rows in file! Ensure each row has a valid email (lowercase, no spaces) and password.\n\nErrors:\n' + errors.join('\n'));
        setBulkLoading(false);
        return;
      }

      try {
        const response = await axios.post(`${process.env.REACT_APP_API_URL}/api/students/bulk`, validUsers);
        const { created, errors: apiErrors } = response.data;
        await fetchStudents();
        const message = `Bulk upload completed! Created: ${created.length}, Errors: ${apiErrors.length + errors.length}`;
        if (apiErrors.length > 0 || errors.length > 0) {
          console.log('Bulk upload errors:', [...errors, ...apiErrors]);
        }
        alert(message);
        setStudentFile(null);
        setShowAddStudentModal(false);
        setAddMode(null);
      } catch (error) {
        console.error('Error bulk uploading:', error);
        alert(error.response?.data?.error || `Failed to bulk upload: ${error.message}`);
      } finally {
        setBulkLoading(false);
      }
    };

    if (fileExtension === 'csv') {
      Papa.parse(studentFile, {
        header: true,
        skipEmptyLines: true,
        transform: (value) => value.trim(),
        complete: async (results) => {
          const users = results.data;
          await processUsers(users);
        },
        error: (err) => {
          alert(`Error parsing CSV: ${err.message}`);
          setBulkLoading(false);
        }
      });
    } else if (['xlsx', 'xls'].includes(fileExtension)) {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: ['email', 'password'], range: 1 });

          await processUsers(jsonData);
        } catch (error) {
          alert(`Error parsing Excel file: ${error.message}`);
          setBulkLoading(false);
        }
      };
      reader.readAsArrayBuffer(studentFile);
    } else {
      alert('Unsupported file format. Please upload a CSV or Excel (.xlsx, .xls) file.');
      setBulkLoading(false);
    }
  };

  const handleDeleteStudent = async (email) => {
    setDeleteLoading(prev => ({ ...prev, [email]: true }));

    try {
      await axios.delete(`${process.env.REACT_APP_API_URL}/api/students/${encodeURIComponent(email)}`);
      await fetchStudents();
      alert(`Student ${email} deleted successfully.`);
    } catch (error) {
      console.error('Error deleting student:', error);
      alert(error.response?.data?.error || `Failed to delete student: ${error.message}`);
    } finally {
      setDeleteLoading(prev => ({ ...prev, [email]: false }));
    }
  };

  const closeAllModals = () => {
    setShowAddStudentModal(false);
    setShowStudentListModal(false);
    setStudentSearch('');
    setAddMode(null);
  };

  const handleSidebarToggle = (isOpen) => {
    setIsSidebarOpen(isOpen);
  };

  const filteredStudents = students.filter(student =>
    student.email.toLowerCase().includes(studentSearch.toLowerCase())
  );

  return (
    <div className="student-container">
      <Sidebar
        user={user}
        onLogout={onLogout}
        onToggle={handleSidebarToggle}
        isOpen={isSidebarOpen}
      />
      <main className={`student-content ${isSidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        {isMobile && (
          <div className="student-mobile-navbar">
            <button
              className="student-toggle-button"
              onClick={() => handleSidebarToggle(!isSidebarOpen)}
            >
              <FaBars />
            </button>
            <h1 className="student-navbar-title">Students</h1>
          </div>
        )}
        <div className={`student-page-container ${isMobile ? 'student-page-mobile' : ''}`}>
          <div className="student-page-header">
            {!isMobile && (
              <h1 className="student-page-title">Student's</h1>
            )}
          </div>

          {loading && <div className="loading">Loading students...</div>}
          {error && <div className="error-message">{error}</div>}

          <div className="student-dashboard-grid">
            <div className="student-dashboard-card student-list-card" onClick={() => setShowStudentListModal(true)}>
              <div className="student-card-icon">📝</div>
              <h3>Student List</h3>
              <p>View and manage all students ({students.length})</p>
            </div>
            <div className="student-dashboard-card student-add-card" onClick={() => setShowAddStudentModal(true)}>
              <div className="student-card-icon">👨‍🎓</div>
              <h3>Add Student</h3>
              <p>Add individual students or bulk upload via CSV or Excel</p>
            </div>
          </div>

          {showAddStudentModal && (
            <div className="student-modal-overlay" onClick={closeAllModals}>
              <div className={`student-modal-content ${isMobile ? 'student-modal-mobile' : ''}`} onClick={(e) => e.stopPropagation()}>
                <div className="student-modal-header">
                  <h3>Add Student</h3>
                  <button className="student-close-button" onClick={closeAllModals}>×</button>
                </div>
                <div className="student-modal-body">
                  {!addMode ? (
                    <div className="student-mode-selection">
                      <h4>Choose Add Method</h4>
                      <div className="student-mode-buttons">
                        <button
                          className="student-primary-button"
                          onClick={() => setAddMode('individual')}
                        >
                          Add Individual Student
                        </button>
                        <button
                          className="student-secondary-button"
                          onClick={() => setAddMode('bulk')}
                        >
                          Bulk Upload Students
                        </button>
                      </div>
                    </div>
                  ) : addMode === 'individual' ? (
                    <div className="student-form-section">
                      <h4>Add Individual Student</h4>
                      <form onSubmit={handleAddStudent}>
                        <input
                          type="email"
                          name="email"
                          placeholder="Student Email Address (lowercase, no spaces)"
                          value={newStudent.email}
                          onChange={handleInputChange}
                          className="student-form-input"
                          required
                        />
                        <input
                          type="text"
                          name="password"
                          placeholder="Student Password"
                          value={newStudent.password}
                          onChange={handleInputChange}
                          className="student-form-input"
                          required
                        />
                        <button type="submit" disabled={addStudentLoading} className="student-primary-button">
                          {addStudentLoading ? 'Adding...' : 'Add Student'}
                        </button>
                      </form>
                    </div>
                  ) : (
                    <div className="student-form-section">
                      <h4>Bulk Upload Students</h4>
                      <div className="student-file-upload-section">
                        <input
                          type="file"
                          accept=".csv,.xlsx,.xls"
                          onChange={e => setStudentFile(e.target.files[0])}
                          className="student-file-input"
                          id="student-file"
                        />
                        <label htmlFor="student-file" className="student-file-label">
                          {studentFile ? studentFile.name : 'Choose CSV or Excel file'}
                        </label>
                        <button
                          onClick={handleBulkUpload}
                          disabled={bulkLoading || !studentFile}
                          className="student-secondary-button"
                        >
                          {bulkLoading ? 'Uploading...' : 'Bulk Upload Students'}
                        </button>
                        <small className="student-csv-info">
                          File format: CSV or Excel with columns 'email' (lowercase, no spaces) and 'password'
                        </small>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {showStudentListModal && (
            <div className="student-modal-overlay" onClick={closeAllModals}>
              <div className={`student-modal-content student-large-modal ${isMobile ? 'student-modal-mobile' : ''}`} onClick={(e) => e.stopPropagation()}>
                <div className="student-modal-header">
                  <h3>Student List ({filteredStudents.length})</h3>
                  <button className="student-close-button" onClick={closeAllModals}>×</button>
                </div>
                <div className="student-modal-body">
                  <div className="student-search-section">
                    <input
                      type="text"
                      placeholder="Search students by email..."
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      className="student-form-input student-search-input"
                    />
                  </div>
                  {filteredStudents.length === 0 ? (
                    <div className="student-empty-state">
                      <p>{studentSearch ? 'No students match your search.' : 'No students found.'}</p>
                    </div>
                  ) : (
                    <div className="student-user-list">
                      {filteredStudents.map(student => (
                        <div key={student.uid} className="student-user-item">
                          <span className="student-user-email">{student.email}</span>
                          <button
                            onClick={() => handleDeleteStudent(student.email)}
                            disabled={deleteLoading[student.email]}
                            className="student-delete-button"
                          >
                            {deleteLoading[student.email] ? 'Deleting...' : 'Delete'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Students;