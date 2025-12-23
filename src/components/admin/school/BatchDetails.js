import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import axios from 'axios';
import { FaTrash, FaBars, FaArrowLeft, FaPlus } from 'react-icons/fa';
import Sidebar from '../Sidebar';
import './BatchDetails.css';

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BatchDetails = ({ user, onLogout }) => {
  const { schoolId, programId, batchId } = useParams();
  const navigate = useNavigate();
  const [batch, setBatch] = useState(null);
  const [newStudent, setNewStudent] = useState({ email: '' });
  const [studentFile, setStudentFile] = useState(null);
  const [addStudentLoading, setAddStudentLoading] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState({});
  const [showManageModal, setShowManageModal] = useState(null);
  const [manageMode, setManageMode] = useState(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    fetchBatch();
  }, [schoolId, programId, batchId]);

  const fetchBatch = async () => {
    try {
      console.log(`Fetching school with ID: ${schoolId}, programId: ${programId}, batchId: ${batchId}`);
      console.log('API URL:', `${process.env.REACT_APP_API_URL}/api/schools/${schoolId}`);
      const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/schools/${schoolId}`);
      console.log('Response:', response.data);
      let foundBatch = null;
      response.data.programs.forEach(program => {
        const bat = program.semesters.find(s => s._id === batchId);
        if (bat) foundBatch = bat;
      });
      if (!foundBatch) {
        throw new Error('Batch not found');
      }
      setBatch(foundBatch);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching batch:', error.message, error);
      if (error.response) {
        setError(error.response.data?.error || 'Failed to fetch batch.');
      } else if (error.request) {
        setError('No response from server. Please check if the server is running at the correct URL and port.');
      } else {
        setError(`Error: ${error.message}`);
      }
      setLoading(false);
    }
  };

  const handleAddStudent = async (e) => {
    e.preventDefault();
    setAddStudentLoading(true);

    const trimmedEmail = newStudent.email.trim();
    if (!trimmedEmail) {
      alert('Student email is required.');
      setAddStudentLoading(false);
      return;
    }
    if (!emailRegex.test(trimmedEmail)) {
      alert('Please enter a valid email address.');
      setAddStudentLoading(false);
      return;
    }

    try {
      const response = await axios.post(
        `${process.env.REACT_APP_API_URL}/api/schools/${schoolId}/programs/${programId}/semesters/${batchId}/students`,
        {
          email: trimmedEmail.toLowerCase(),
        }
      );
      setBatch(response.data);
      alert(`Student ${trimmedEmail} added to batch successfully!`);
      setNewStudent({ email: '' });
      setAddStudentLoading(false); // Reset loading state
      setShowManageModal(null);
      setManageMode(null);
    } catch (error) {
      console.error('Error adding student:', error.message, error);
      alert(error.response?.data?.error || 'Failed to add student.');
      setAddStudentLoading(false); // Reset loading state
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
    let emails = [];

    try {
      if (fileExtension === 'csv') {
        Papa.parse(studentFile, {
          header: true,
          skipEmptyLines: true,
          transform: (value) => value.trim(),
          complete: async (results) => {
            const users = results.data;
            emails = users
              .filter(u => u.email && emailRegex.test(u.email))
              .map(u => u.email.toLowerCase());

            if (emails.length === 0) {
              alert('No valid email addresses found in the CSV file.');
              setBulkLoading(false);
              return;
            }

            await uploadEmails(emails);
          },
          error: (err) => {
            alert(`Error parsing CSV file: ${err.message}`);
            setBulkLoading(false);
          },
        });
      } else if (['xlsx', 'xls'].includes(fileExtension)) {
        const reader = new FileReader();
        reader.onload = async (e) => {
          try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const firstSheet = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheet];
            const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

            // Assuming the first row contains headers, and 'email' is one of them
            const headers = jsonData[0];
            const emailIndex = headers.indexOf('email');
            if (emailIndex === -1) {
              alert('No "email" column found in the Excel file.');
              setBulkLoading(false);
              return;
            }

            emails = jsonData
              .slice(1) // Skip header row
              .filter(row => row[emailIndex] && emailRegex.test(row[emailIndex]))
              .map(row => row[emailIndex].toString().trim().toLowerCase());

            if (emails.length === 0) {
              alert('No valid email addresses found in the Excel file.');
              setBulkLoading(false);
              return;
            }

            await uploadEmails(emails);
          } catch (err) {
            alert(`Error parsing Excel file: ${err.message}`);
            setBulkLoading(false);
          }
        };
        reader.onerror = () => {
          alert('Error reading Excel file.');
          setBulkLoading(false);
        };
        reader.readAsArrayBuffer(studentFile);
      } else {
        alert('Unsupported file format. Please upload a CSV or Excel file.');
        setBulkLoading(false);
      }
    } catch (error) {
      console.error('Error processing file:', error.message);
      alert(`Error processing file: ${error.message}`);
      setBulkLoading(false);
    }
  };

  const uploadEmails = async (emails) => {
    try {
      const response = await axios.post(
        `${process.env.REACT_APP_API_URL}/api/schools/${schoolId}/programs/${programId}/semesters/${batchId}/students/bulk`,
        { emails }
      );
      setBatch(response.data.semester);
      const { created, errors } = response.data;
      if (errors.length > 0) {
        alert(`Bulk upload completed. ${created.length} students added. Errors: ${errors.map(e => `${e.email}: ${e.error}`).join(', ')}`);
      } else {
        alert('Bulk students uploaded successfully!');
      }
      setStudentFile(null);
      setBulkLoading(false); // Reset loading state
      setShowManageModal(null);
      setManageMode(null);
    } catch (error) {
      console.error('Error bulk uploading students:', error.message, error);
      alert(error.response?.data?.error || 'Failed to bulk upload students.');
      setBulkLoading(false); // Reset loading state
    }
  };

  const handleDeleteStudent = async (email) => {
    const confirmed = window.confirm(`Are you sure you want to remove student ${email} from the batch?`);
    if (!confirmed) return;

    setDeleteLoading(prev => ({ ...prev, [`student-${batchId}-${email}`]: true }));

    try {
      const response = await axios.delete(
        `${process.env.REACT_APP_API_URL}/api/schools/${schoolId}/programs/${programId}/semesters/${batchId}/students/${email}`
      );
      setBatch(response.data);
      alert(`Student ${email} removed successfully!`);
    } catch (error) {
      console.error('Error removing student:', error.message, error);
      alert(error.response?.data?.error || 'Failed to remove student.');
    } finally {
      setDeleteLoading(prev => ({ ...prev, [`student-${batchId}-${email}`]: false }));
    }
  };

  const closeModal = () => {
    setShowManageModal(null);
    setManageMode(null);
    setNewStudent({ email: '' });
    setStudentFile(null);
    setAddStudentLoading(false); // Reset loading state when modal closes
    setBulkLoading(false); // Reset loading state when modal closes
  };

  if (loading) return <p>Loading...</p>;
  if (error) return <p>{error}</p>;

  const filteredStudents = batch.students.filter(student =>
    student.email.toLowerCase().includes(studentSearch.toLowerCase())
  );

  return (
    <div className="hierarchy-container-bat">
      <Sidebar user={user} onLogout={onLogout} onToggle={setIsSidebarOpen} isOpen={isSidebarOpen} />
      <main className={`hierarchy-content-bat ${isSidebarOpen ? 'sidebar-open-bat' : 'sidebar-closed-bat'}`}>
        {isMobile && (
          <div className="hierarchy-mobile-navbar-bat">
            <button
              className="hierarchy-toggle-button-bat"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            >
              <FaBars />
            </button>
            <h1 className="hierarchy-navbar-title-bat">Students in {batch.name}</h1>
            <button
              className="hierarchy-back-button-mobile-bat"
              onClick={() => navigate(`/admin/program-details/${schoolId}/${programId}`)}
            >
              <FaArrowLeft />
            </button>
          </div>
        )}
        <div className="hierarchy-page-container-bat">
          {!isMobile && (
            <div className="hierarchy-page-header-bat">
              <h1 className="hierarchy-page-title-bat">Students in {batch.name}</h1>
              <div className="hierarchy-button-group-bat">
                <button
                  className="hierarchy-primary-button-bat"
                  onClick={() => {
                    setShowManageModal(true);
                    setManageMode('student');
                  }}
                >
                  Add Student
                </button>
                <button
                  className="hierarchy-secondary-button-bat"
                  onClick={() => {
                    setShowManageModal(true);
                    setManageMode('bulk');
                  }}
                >
                  Bulk Upload Students
                </button>
                <button
                  className="hierarchy-back-button-bat"
                  onClick={() => navigate(`/admin/program-details/${schoolId}/${programId}`)}
                >
                  Back to Batches
                </button>
              </div>
            </div>
          )}
          <div className="hierarchy-search-section-bat">
            <input
              type="text"
              placeholder="Search students by email..."
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              className="hierarchy-search-input-bat"
            />
            {studentSearch && (
              <button
                className="hierarchy-clear-search-button-bat"
                onClick={() => setStudentSearch('')}
              >
                Clear
              </button>
            )}
          </div>
          {filteredStudents.length === 0 ? (
            <p className="hierarchy-empty-state-bat">
              {studentSearch ? 'No students match your search.' : 'No students assigned.'}
            </p>
          ) : (
            <div className="hierarchy-user-list-bat">
              {filteredStudents.map(student => (
                <div 
                  key={student._id} 
                  className="hierarchy-user-item-bat"
                  onClick={() => navigate(`/admin/student-details/${schoolId}/${programId}/${batchId}/${student._id}`)}
                >
                  <span className="hierarchy-user-email-bat">{student.email}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteStudent(student.email);
                    }}
                    disabled={deleteLoading[`student-${batchId}-${student.email}`]}
                    className="hierarchy-user-delete-button-bat"
                    title="Remove Student"
                  >
                    {deleteLoading[`student-${batchId}-${student.email}`]
                      ? 'Removing...'
                      : <FaTrash />}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Manage Students Modal */}
          {showManageModal && (
            <div className="hierarchy-modal-overlay-bat" onClick={closeModal}>
              <div className={`hierarchy-modal-content-bat ${isMobile ? 'hierarchy-modal-mobile-bat' : ''}`} onClick={(e) => e.stopPropagation()}>
                <div className="hierarchy-modal-header-bat">
                  <h3>
                    {manageMode === 'student' ? 'Add Student' : 'Bulk Upload Students'}
                  </h3>
                  <button className="hierarchy-close-button-bat" onClick={closeModal}>×</button>
                </div>
                <div className="hierarchy-modal-body-bat">
                  {manageMode === 'student' ? (
                    <div className="hierarchy-form-section-bat">
                      <h4>Add Individual Student</h4>
                      <form onSubmit={handleAddStudent}>
                        <input
                          type="email"
                          name="email"
                          placeholder="Student Email Address"
                          value={newStudent.email}
                          onChange={(e) => setNewStudent({ ...newStudent, email: e.target.value })}
                          className="hierarchy-form-input-bat"
                          required
                          disabled={addStudentLoading}
                        />
                        <button
                          type="submit"
                          disabled={addStudentLoading}
                          className="hierarchy-primary-button-bat"
                        >
                          {addStudentLoading ? 'Adding...' : 'Add Student'}
                        </button>
                      </form>
                    </div>
                  ) : (
                    <div className="hierarchy-form-section-bat">
                      <h4>Bulk Upload Students</h4>
                      <div className="hierarchy-file-upload-section-bat">
                        <input
                          type="file"
                          accept=".csv,.xlsx,.xls"
                          onChange={e => setStudentFile(e.target.files[0])}
                          className="hierarchy-file-input-bat"
                          id="hierarchy-student-file-bat"
                          disabled={bulkLoading}
                        />
                        <label htmlFor="hierarchy-student-file-bat" className="hierarchy-file-label-bat">
                          {studentFile ? studentFile.name : 'Choose CSV or Excel file'}
                        </label>
                        <button
                          onClick={handleBulkUpload}
                          disabled={bulkLoading || !studentFile}
                          className="hierarchy-secondary-button-bat"
                        >
                          {bulkLoading ? 'Uploading...' : 'Bulk Upload Students'}
                        </button>
                        <small className="hierarchy-csv-info-bat">File format: CSV or Excel with column 'email'</small>
                      </div>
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

export default BatchDetails;