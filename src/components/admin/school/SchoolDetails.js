import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FaEdit, FaTrash, FaBars, FaPlus, FaArrowLeft } from 'react-icons/fa';
import Sidebar from '../Sidebar';
import './SchoolDetails.css';

const SchoolDetails = ({ user, onLogout }) => {
  const { schoolId } = useParams();
  const navigate = useNavigate();
  const [school, setSchool] = useState(null);
  const [newProgram, setNewProgram] = useState({ name: '' });
  const [editProgram, setEditProgram] = useState({ id: null, name: '' });
  const [addProgramLoading, setAddProgramLoading] = useState(false);
  const [editProgramLoading, setEditProgramLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState({});
  const [programSearch, setProgramSearch] = useState('');
  const [showAddProgramModal, setShowAddProgramModal] = useState(false);
  const [showEditProgramModal, setShowEditProgramModal] = useState(false);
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
    fetchSchool();
  }, [schoolId]);

  const fetchSchool = async () => {
    try {
      console.log(`Fetching school with ID: ${schoolId}`);
      const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/schools/${schoolId}`);
      setSchool(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching school:', error.response?.data, error.response?.status);
      if (error.response?.status === 404) {
        setError('School not found');
      } else {
        setError(error.response?.data?.error || 'Failed to fetch school. Please check your connection or contact support.');
      }
      setLoading(false);
    }
  };

  const handleProgramInputChange = (e) => {
    const { name, value } = e.target;
    setNewProgram(prev => ({ ...prev, [name]: value }));
  };

  const handleEditProgramInputChange = (e) => {
    const { name, value } = e.target;
    setEditProgram(prev => ({ ...prev, [name]: value }));
  };

  const handleAddProgram = async (e) => {
    e.preventDefault();
    setAddProgramLoading(true);

    if (!newProgram.name.trim()) {
      alert('Program name is required.');
      setAddProgramLoading(false);
      return;
    }

    const url = `${process.env.REACT_APP_API_URL}/api/schools/${schoolId}/programs`;
    console.log('Sending POST request to:', url, 'with data:', { name: newProgram.name });

    try {
      const response = await axios.post(url, { name: newProgram.name });
      
      setSchool(prev => ({
        ...prev,
        programs: [...prev.programs, response.data]
      }));
      
      alert(`Program ${newProgram.name} added successfully!`);
      setNewProgram({ name: '' });
      setShowAddProgramModal(false);
    } catch (error) {
      console.error('Error adding program:', error.response?.data, error.response?.status);
      alert(error.response?.data?.error || 'Failed to add program. Please check your connection or contact support.');
    } finally {
      setAddProgramLoading(false);
    }
  };

  const handleEditProgram = async (e) => {
    e.preventDefault();
    setEditProgramLoading(true);

    if (!editProgram.name.trim()) {
      alert('Program name is required.');
      setEditProgramLoading(false);
      return;
    }

    const url = `${process.env.REACT_APP_API_URL}/api/schools/${schoolId}/programs/${editProgram.id}`;
    console.log('Sending PUT request to:', url, 'with data:', { name: editProgram.name });

    try {
      const response = await axios.put(url, { name: editProgram.name });
      
      setSchool(prev => ({
        ...prev,
        programs: prev.programs.map(program => 
          program._id === editProgram.id ? response.data : program
        )
      }));
      
      alert(`Program ${editProgram.name} updated successfully!`);
      setEditProgram({ id: null, name: '' });
      setShowEditProgramModal(false);
    } catch (error) {
      console.error('Error updating program:', error.response?.data, error.response?.status);
      if (error.response?.status === 404) {
        alert('Program not found. It may have been deleted.');
        setShowEditProgramModal(false);
        fetchSchool();
      } else {
        alert(error.response?.data?.error || 'Failed to update program. Please check your connection or contact support.');
      }
    } finally {
      setEditProgramLoading(false);
    }
  };

  const handleDeleteProgram = async (programId) => {
    const confirmed = window.confirm(`Are you sure you want to delete this program? This will also delete all Batches and student associations.`);
    if (!confirmed) return;

    setDeleteLoading(prev => ({ ...prev, [`program-${programId}`]: true }));

    const url = `${process.env.REACT_APP_API_URL}/api/schools/${schoolId}/programs/${programId}`;
    console.log('Sending DELETE request to:', url);

    try {
      await axios.delete(url);
      
      setSchool(prev => ({
        ...prev,
        programs: prev.programs.filter(program => program._id !== programId)
      }));
      
      alert('Program deleted successfully!');
    } catch (error) {
      console.error('Error deleting program:', error.response?.data, error.response?.status);
      if (error.response?.status === 404) {
        setSchool(prev => ({
          ...prev,
          programs: prev.programs.filter(program => program._id !== programId)
        }));
        alert('Program was already deleted.');
      } else {
        alert(error.response?.data?.error || 'Failed to delete program. Please check your connection or contact support.');
      }
    } finally {
      setDeleteLoading(prev => ({ ...prev, [`program-${programId}`]: false }));
    }
  };

  const closeModal = () => {
    setShowAddProgramModal(false);
    setShowEditProgramModal(false);
    setNewProgram({ name: '' });
    setEditProgram({ id: null, name: '' });
  };

  if (loading) return <div className="hierarchy-loading-pr">Loading...</div>;
  if (error) return <div className="hierarchy-error-pr">{error}</div>;
  if (!school) return <div className="hierarchy-error-pr">School not found</div>;

  const filteredPrograms = school.programs ? school.programs.filter(program =>
    program.name.toLowerCase().includes(programSearch.toLowerCase())
  ) : [];

  return (
    <div className="hierarchy-container-pr">
      <Sidebar user={user} onLogout={onLogout} onToggle={setIsSidebarOpen} isOpen={isSidebarOpen} />
      <main className={`hierarchy-content-pr ${isSidebarOpen ? 'sidebar-open-pr' : 'sidebar-closed-pr'}`}>
        {isMobile && (
          <div className="hierarchy-mobile-navbar-pr">
            <button
              className="hierarchy-toggle-button-pr"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            >
              <FaBars />
            </button>
            <h1 className="hierarchy-navbar-title-pr">{school.name}</h1>
            <button
              className="hierarchy-back-button-mobile-pr"
              onClick={() => navigate('/admin/schools')}
            >
              <FaArrowLeft />
            </button>
          </div>
        )}
        <div className="hierarchy-page-container-pr">
          {!isMobile && (
            <div className="hierarchy-page-header-pr">
              <h1 className="hierarchy-page-title-pr">{school.name}</h1>
              <div className="hierarchy-button-group-pr">
                <button
                  className="hierarchy-add-button-pr"
                  onClick={() => setShowAddProgramModal(true)}
                >
                  Add Program
                </button>
                <button
                  className="hierarchy-back-button-pr"
                  onClick={() => navigate('/admin/schools')}
                >
                  Back to Schools
                </button>
              </div>
            </div>
          )}
          <div className="hierarchy-search-section-pr">
            <input
              type="text"
              placeholder="Search programs by name..."
              value={programSearch}
              onChange={(e) => setProgramSearch(e.target.value)}
              className="hierarchy-search-input-pr"
            />
            {programSearch && (
              <button
                className="hierarchy-clear-search-button-pr"
                onClick={() => setProgramSearch('')}
              >
                Clear
              </button>
            )}
          </div>
          {filteredPrograms.length === 0 ? (
            <div className="hierarchy-empty-state-pr">
              {programSearch ? 'No programs match your search.' : 'No programs found.'}
            </div>
          ) : (
            <div className="hierarchy-list-container-pr">
              {filteredPrograms.map(program => (
                <div 
                  key={program._id} 
                  className="hierarchy-item-pr"
                  onClick={() => navigate(`/admin/program-details/${schoolId}/${program._id}`)}
                >
                  <div className="hierarchy-item-header-pr">
                    <h3 className="hierarchy-name-pr">{program.name}</h3>
                    <p className="hierarchy-item-info-pr">
                      {program.semesters ? program.semesters.length : 0} Batches
                    </p>
                    <div className="hierarchy-item-actions-pr" onClick={e => e.stopPropagation()}>
                      <button
                        className="hierarchy-icon-button-pr"
                        onClick={() => {
                          setEditProgram({ id: program._id, name: program.name });
                          setShowEditProgramModal(true);
                        }}
                        title="Edit Program"
                      >
                        <FaEdit />
                      </button>
                      <button
                        className="hierarchy-icon-button-pr hierarchy-delete-button-pr"
                        onClick={() => handleDeleteProgram(program._id)}
                        disabled={deleteLoading[`program-${program._id}`]}
                        title="Delete Program"
                      >
                        {deleteLoading[`program-${program._id}`] ? 'Deleting...' : <FaTrash />}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add Program Modal */}
          {showAddProgramModal && (
            <div className="hierarchy-modal-overlay-pr" onClick={closeModal}>
              <div className={`hierarchy-modal-content-pr ${isMobile ? 'hierarchy-modal-mobile-pr' : ''}`} onClick={(e) => e.stopPropagation()}>
                <div className="hierarchy-modal-header-pr">
                  <h3>Add Program</h3>
                  <button className="hierarchy-close-button-pr" onClick={closeModal}>×</button>
                </div>
                <div className="hierarchy-modal-body-pr">
                  <div className="hierarchy-form-section-pr">
                    <h4>Add New Program</h4>
                    <form onSubmit={handleAddProgram}>
                      <input
                        type="text"
                        name="name"
                        placeholder="Program Name"
                        value={newProgram.name}
                        onChange={handleProgramInputChange}
                        className="hierarchy-form-input-pr"
                        required
                      />
                      <button 
                        type="submit" 
                        disabled={addProgramLoading} 
                        className="hierarchy-primary-button-pr"
                      >
                        {addProgramLoading ? 'Adding...' : 'Add Program'}
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Edit Program Modal */}
          {showEditProgramModal && (
            <div className="hierarchy-modal-overlay-pr" onClick={closeModal}>
              <div className={`hierarchy-modal-content-pr ${isMobile ? 'hierarchy-modal-mobile-pr' : ''}`} onClick={(e) => e.stopPropagation()}>
                <div className="hierarchy-modal-header-pr">
                  <h3>Edit Program</h3>
                  <button className="hierarchy-close-button-pr" onClick={closeModal}>×</button>
                </div>
                <div className="hierarchy-modal-body-pr">
                  <div className="hierarchy-form-section-pr">
                    <h4>Edit Program</h4>
                    <form onSubmit={handleEditProgram}>
                      <input
                        type="text"
                        name="name"
                        placeholder="Program Name"
                        value={editProgram.name}
                        onChange={handleEditProgramInputChange}
                        className="hierarchy-form-input-pr"
                        required
                      />
                      <button 
                        type="submit" 
                        disabled={editProgramLoading} 
                        className="hierarchy-primary-button-pr"
                      >
                        {editProgramLoading ? 'Updating...' : 'Update Program'}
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

export default SchoolDetails;
