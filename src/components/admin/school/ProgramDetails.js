import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FaEdit, FaTrash, FaBars, FaArrowLeft } from 'react-icons/fa';
import Sidebar from '../Sidebar';
import './ProgramDetails.css';

const ProgramDetails = ({ user, onLogout }) => {
  const { schoolId, programId } = useParams();
  const navigate = useNavigate();
  const [program, setProgram] = useState(null);
  const [school, setSchool] = useState(null);
  const [newBatch, setNewBatch] = useState({ name: '' });
  const [editBatch, setEditBatch] = useState({ id: null, name: '' });
  const [addBatchLoading, setAddBatchLoading] = useState(false);
  const [editBatchLoading, setEditBatchLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState({});
  const [batchSearch, setBatchSearch] = useState('');
  const [showAddBatchModal, setShowAddBatchModal] = useState(false);
  const [showEditBatchModal, setShowEditBatchModal] = useState(false);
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
    fetchProgram();
  }, [schoolId, programId]);

  const fetchProgram = async () => {
    try {
      console.log(`Fetching school with ID: ${schoolId}`);
      const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/schools/${schoolId}`);
      const schoolData = response.data;
      setSchool(schoolData);
      
      // Find the specific program
      const foundProgram = schoolData.programs.find(p => p._id === programId);
      if (!foundProgram) {
        console.log('Program not found for ID:', programId);
        setError('Program not found');
        setLoading(false);
        return;
      }
      
      setProgram(foundProgram);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching program:', error.response?.data, error.response?.status);
      if (error.response?.status === 404) {
        setError('School or program not found');
      } else {
        setError(error.response?.data?.error || 'Failed to fetch program. Please check your connection or contact support.');
      }
      setLoading(false);
    }
  };

  const handleBatchInputChange = (e) => {
    const { name, value } = e.target;
    setNewBatch(prev => ({ ...prev, [name]: value }));
  };

  const handleEditBatchInputChange = (e) => {
    const { name, value } = e.target;
    setEditBatch(prev => ({ ...prev, [name]: value }));
  };

  const handleAddBatch = async (e) => {
    e.preventDefault();
    setAddBatchLoading(true);

    if (!newBatch.name.trim()) {
      alert('Batch name is required.');
      setAddBatchLoading(false);
      return;
    }

    const url = `${process.env.REACT_APP_API_URL}/api/schools/${schoolId}/programs/${programId}/semesters`;
    console.log('Sending POST request to:', url, 'with data:', { name: newBatch.name });

    try {
      const response = await axios.post(url, { name: newBatch.name });
      
      // Update the program state with the new batch
      setProgram(prev => ({
        ...prev,
        semesters: [...prev.semesters, response.data]
      }));
      
      alert(`Batch ${newBatch.name} added successfully!`);
      setNewBatch({ name: '' });
      setShowAddBatchModal(false);
    } catch (error) {
      console.error('Error adding batch:', error.response?.data, error.response?.status);
      alert(error.response?.data?.error || 'Failed to add batch. Please check your connection or contact support.');
    } finally {
      setAddBatchLoading(false);
    }
  };

  const handleEditBatch = async (e) => {
    e.preventDefault();
    setEditBatchLoading(true);

    if (!editBatch.name.trim()) {
      alert('Batch name is required.');
      setEditBatchLoading(false);
      return;
    }

    const url = `${process.env.REACT_APP_API_URL}/api/schools/${schoolId}/programs/${programId}/semesters/${editBatch.id}`;
    console.log('Sending PUT request to:', url, 'with data:', { name: editBatch.name });

    try {
      const response = await axios.put(url, { name: editBatch.name });
      
      setProgram(prev => ({
        ...prev,
        semesters: prev.semesters.map(batch => 
          batch._id === editBatch.id ? response.data : batch
        )
      }));
      
      alert(`Batch ${editBatch.name} updated successfully!`);
      setEditBatch({ id: null, name: '' });
      setShowEditBatchModal(false);
    } catch (error) {
      console.error('Error updating batch:', error.response?.data, error.response?.status);
      if (error.response?.status === 404) {
        alert('Batch not found. It may have been deleted.');
        setShowEditBatchModal(false);
        fetchProgram(); // Refresh data
      } else {
        alert(error.response?.data?.error || 'Failed to update batch. Please check your connection or contact support.');
      }
    } finally {
      setEditBatchLoading(false);
    }
  };

  const handleDeleteBatch = async (batchId) => {
    const confirmed = window.confirm(`Are you sure you want to delete this batch?`);
    if (!confirmed) return;

    setDeleteLoading(prev => ({ ...prev, [`batch-${batchId}`]: true }));

    const url = `${process.env.REACT_APP_API_URL}/api/schools/${schoolId}/programs/${programId}/semesters/${batchId}`;
    console.log('Sending DELETE request to:', url);

    try {
      await axios.delete(url);
      
      // Update local state
      setProgram(prev => ({
        ...prev,
        semesters: prev.semesters.filter(batch => batch._id !== batchId)
      }));
      
      alert('Batch deleted successfully!');
    } catch (error) {
      console.error('Error deleting batch:', error.response?.data, error.response?.status);
      if (error.response?.status === 404) {
        // If batch not found, remove it from local state anyway
        setProgram(prev => ({
          ...prev,
          semesters: prev.semesters.filter(batch => batch._id !== batchId)
        }));
        alert('Batch was already deleted.');
      } else {
        alert(error.response?.data?.error || 'Failed to delete batch. Please check your connection or contact support.');
      }
    } finally {
      setDeleteLoading(prev => ({ ...prev, [`batch-${batchId}`]: false }));
    }
  };

  const closeModal = () => {
    setShowAddBatchModal(false);
    setShowEditBatchModal(false);
    setNewBatch({ name: '' });
    setEditBatch({ id: null, name: '' });
  };

  if (loading) return <div className="hierarchy-loading-sem">Loading...</div>;
  if (error) return <div className="hierarchy-error-sem">{error}</div>;
  if (!program) return <div className="hierarchy-error-sem">Program not found</div>;

  const filteredBatches = program.semesters ? program.semesters.filter(batch =>
    batch.name.toLowerCase().includes(batchSearch.toLowerCase())
  ) : [];

  return (
    <div className="hierarchy-container-sem">
      <Sidebar user={user} onLogout={onLogout} onToggle={setIsSidebarOpen} isOpen={isSidebarOpen} />
      <main className={`hierarchy-content-sem ${isSidebarOpen ? 'sidebar-open-sem' : 'sidebar-closed-sem'}`}>
        {isMobile && (
          <div className="hierarchy-mobile-navbar-sem">
            <button
              className="hierarchy-toggle-button-sem"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            >
              <FaBars />
            </button>
            <h1 className="hierarchy-navbar-title-sem">{program.name}</h1>
            <button
              className="hierarchy-back-button-mobile-sem"
              onClick={() => navigate(`/admin/school-details/${schoolId}`)}
            >
              <FaArrowLeft />
            </button>
          </div>
        )}
        <div className="hierarchy-page-container-sem">
          {!isMobile && (
            <div className="hierarchy-page-header-sem">
              <h1 className="hierarchy-page-title-sem">{program.name}</h1>
              <div className="hierarchy-button-group-sem">
                <button
                  className="hierarchy-add-button-sem"
                  onClick={() => setShowAddBatchModal(true)}
                >
                  Add Batch
                </button>
                <button
                  className="hierarchy-back-button-sem"
                  onClick={() => navigate(`/admin/school-details/${schoolId}`)}
                >
                  Back to Programs
                </button>
              </div>
            </div>
          )}
          <div className="hierarchy-search-section-sem">
            <input
              type="text"
              placeholder="Search batches by name..."
              value={batchSearch}
              onChange={(e) => setBatchSearch(e.target.value)}
              className="hierarchy-search-input-sem"
            />
            {batchSearch && (
              <button
                className="hierarchy-clear-search-button-sem"
                onClick={() => setBatchSearch('')}
              >
                Clear
              </button>
            )}
          </div>
          {filteredBatches.length === 0 ? (
            <div className="hierarchy-empty-state-sem">
              {batchSearch ? 'No batches match your search.' : 'No batches found.'}
            </div>
          ) : (
            <div className="hierarchy-list-container-sem">
              {filteredBatches.map(batch => (
                <div 
                  key={batch._id} 
                  className="hierarchy-item-sem"
                  onClick={() => navigate(`/admin/batch-details/${schoolId}/${programId}/${batch._id}`)}
                >
                  <div className="hierarchy-item-header-sem">
                    <h3 className="hierarchy-name-sem">{batch.name}</h3>
                    <p className="hierarchy-item-info-sem">
                      {batch.students ? batch.students.length : 0} students
                    </p>
                    <div className="hierarchy-item-actions-sem" onClick={e => e.stopPropagation()}>
                      <button
                        className="hierarchy-icon-button-sem"
                        onClick={() => {
                          setEditBatch({ id: batch._id, name: batch.name });
                          setShowEditBatchModal(true);
                        }}
                        title="Edit Batch"
                      >
                        <FaEdit />
                      </button>
                      <button
                        className="hierarchy-icon-button-sem hierarchy-delete-button-sem"
                        onClick={() => handleDeleteBatch(batch._id)}
                        disabled={deleteLoading[`batch-${batch._id}`]}
                        title="Delete Batch"
                      >
                        {deleteLoading[`batch-${batch._id}`] ? 'Deleting...' : <FaTrash />}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add Batch Modal */}
          {showAddBatchModal && (
            <div className="hierarchy-modal-overlay-sem" onClick={closeModal}>
              <div className={`hierarchy-modal-content-sem ${isMobile ? 'hierarchy-modal-mobile-sem' : ''}`} onClick={(e) => e.stopPropagation()}>
                <div className="hierarchy-modal-header-sem">
                  <h3>Add Batch</h3>
                  <button className="hierarchy-close-button-sem" onClick={closeModal}>×</button>
                </div>
                <div className="hierarchy-modal-body-sem">
                  <div className="hierarchy-form-section-sem">
                    <h4>Add New Batch</h4>
                    <form onSubmit={handleAddBatch}>
                      <input
                        type="text"
                        name="name"
                        placeholder="Batch Name"
                        value={newBatch.name}
                        onChange={handleBatchInputChange}
                        className="hierarchy-form-input-sem"
                        required
                      />
                      <button 
                        type="submit" 
                        disabled={addBatchLoading} 
                        className="hierarchy-primary-button-sem"
                      >
                        {addBatchLoading ? 'Adding...' : 'Add Batch'}
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Edit Batch Modal */}
          {showEditBatchModal && (
            <div className="hierarchy-modal-overlay-sem" onClick={closeModal}>
              <div className={`hierarchy-modal-content-sem ${isMobile ? 'hierarchy-modal-mobile-sem' : ''}`} onClick={(e) => e.stopPropagation()}>
                <div className="hierarchy-modal-header-sem">
                  <h3>Edit Batch</h3>
                  <button className="hierarchy-close-button-sem" onClick={closeModal}>×</button>
                </div>
                <div className="hierarchy-modal-body-sem">
                  <div className="hierarchy-form-section-sem">
                    <h4>Edit Batch</h4>
                    <form onSubmit={handleEditBatch}>
                      <input
                        type="text"
                        name="name"
                        placeholder="Batch Name"
                        value={editBatch.name}
                        onChange={handleEditBatchInputChange}
                        className="hierarchy-form-input-sem"
                        required
                      />
                      <button 
                        type="submit" 
                        disabled={editBatchLoading} 
                        className="hierarchy-primary-button-sem"
                      >
                        {editBatchLoading ? 'Updating...' : 'Update Batch'}
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default ProgramDetails;