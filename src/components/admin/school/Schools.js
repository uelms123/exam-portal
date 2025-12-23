import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Papa from 'papaparse';
import axios from 'axios';
import { FaEdit, FaTrash, FaBars, FaPlus } from 'react-icons/fa';
import Sidebar from '../Sidebar';
import './Schools.css';

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const Schools = ({ user, onLogout }) => {
  const navigate = useNavigate();
  const [schools, setSchools] = useState([]);
  const [newSchool, setNewSchool] = useState({ name: '' });
  const [editSchool, setEditSchool] = useState({ id: null, name: '' });
  const [addSchoolLoading, setAddSchoolLoading] = useState(false);
  const [editSchoolLoading, setEditSchoolLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState({});
  const [schoolSearch, setSchoolSearch] = useState('');
  const [showAddSchoolModal, setShowAddSchoolModal] = useState(false);
  const [showEditSchoolModal, setShowEditSchoolModal] = useState(false);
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
    fetchSchools();
  }, []);

  const fetchSchools = async () => {
    try {
      console.log('Fetching schools from /api/schools...');
      const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/schools`);
      setSchools(response.data);
    } catch (error) {
      console.error('Error fetching schools:', error.response?.data, error.response?.status);
      if (error.response?.status === 404 && error.response?.data?.message === 'No schools found') {
        setSchools([]);
      } else {
        console.error('Unexpected error:', error.response?.data?.error || error.message);
      }
    }
  };

  const handleSchoolInputChange = (e) => {
    const { name, value } = e.target;
    setNewSchool(prev => ({ ...prev, [name]: value }));
  };

  const handleEditSchoolInputChange = (e) => {
    const { name, value } = e.target;
    setEditSchool(prev => ({ ...prev, [name]: value }));
  };

  const handleAddSchool = async (e) => {
    e.preventDefault();
    setAddSchoolLoading(true);

    if (!newSchool.name.trim()) {
      alert('School name is required.');
      setAddSchoolLoading(false);
      return;
    }

    try {
      const response = await axios.post(`${process.env.REACT_APP_API_URL}/api/schools`, {
        name: newSchool.name,
      });
      setSchools(prev => [...prev, response.data]);
      alert(`School ${newSchool.name} added successfully!`);
      setNewSchool({ name: '' });
      setShowAddSchoolModal(false);
    } catch (error) {
      console.error('Error adding school:', error.response?.data, error.response?.status);
      alert(error.response?.data?.error || 'Failed to add school.');
    } finally {
      setAddSchoolLoading(false);
    }
  };

  const handleEditSchool = async (e) => {
    e.preventDefault();
    setEditSchoolLoading(true);

    if (!editSchool.name.trim()) {
      alert('School name is required.');
      setEditSchoolLoading(false);
      return;
    }

    try {
      const response = await axios.put(`${process.env.REACT_APP_API_URL}/api/schools/${editSchool.id}`, {
        name: editSchool.name,
      });
      setSchools(prev =>
        prev.map(school => (school._id === editSchool.id ? response.data : school))
      );
      alert(`School ${editSchool.name} updated successfully!`);
      setEditSchool({ id: null, name: '' });
      setShowEditSchoolModal(false);
    } catch (error) {
      console.error('Error updating school:', error.response?.data, error.response?.status);
      alert(error.response?.data?.error || 'Failed to update school.');
    } finally {
      setEditSchoolLoading(false);
    }
  };

  const handleDeleteSchool = async (schoolId) => {
    const confirmed = window.confirm(`Are you sure you want to delete this school?`);
    if (!confirmed) return;

    setDeleteLoading(prev => ({ ...prev, [`school-${schoolId}`]: true }));

    try {
      await axios.delete(`${process.env.REACT_APP_API_URL}/api/schools/${schoolId}`);
      setSchools(prev => prev.filter(school => school._id !== schoolId));
      alert('School deleted successfully!');
    } catch (error) {
      console.error('Error deleting school:', error.response?.data, error.response?.status);
      alert(error.response?.data?.error || 'Failed to delete school.');
    } finally {
      setDeleteLoading(prev => ({ ...prev, [`school-${schoolId}`]: false }));
    }
  };

  const closeModal = () => {
    setShowAddSchoolModal(false);
    setShowEditSchoolModal(false);
    setNewSchool({ name: '' });
    setEditSchool({ id: null, name: '' });
  };

  const filteredSchools = schools.filter(school =>
    school.name.toLowerCase().includes(schoolSearch.toLowerCase())
  );

  return (
    <div className="hierarchy-container-mn">
      <Sidebar user={user} onLogout={onLogout} onToggle={setIsSidebarOpen} isOpen={isSidebarOpen} />
      <main className={`hierarchy-content-mn ${isSidebarOpen ? 'sidebar-open-mn' : 'sidebar-closed-mn'}`}>
        {isMobile && (
          <div className="hierarchy-mobile-navbar-mn">
            <button
              className="hierarchy-toggle-button-mn"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            >
              <FaBars />
            </button>
            <h1 className="hierarchy-navbar-title-mn">School Management</h1>
            <button
              className="hierarchy-create-button-mn"
              onClick={() => setShowAddSchoolModal(true)}
            >
              <FaPlus />
            </button>
          </div>
        )}
        <div className="hierarchy-page-container-mn">
          {!isMobile && (
            <div className="hierarchy-page-header-mn">
              <h1 className="hierarchy-page-title-mn">School Management</h1>
              <button
                className="hierarchy-add-button-mn"
                onClick={() => setShowAddSchoolModal(true)}
              >
                Add School
              </button>
            </div>
          )}
          <div className="hierarchy-search-section-mn">
            <input
              type="text"
              placeholder="Search schools by name..."
              value={schoolSearch}
              onChange={(e) => setSchoolSearch(e.target.value)}
              className="hierarchy-search-input-mn"
            />
            {schoolSearch && (
              <button
                className="hierarchy-clear-search-button-mn"
                onClick={() => setSchoolSearch('')}
              >
                Clear
              </button>
            )}
          </div>
          {filteredSchools.length === 0 ? (
            <p className="hierarchy-empty-state-mn">
              {schoolSearch ? 'No schools match your search.' : 'No schools found.'}
            </p>
          ) : (
            <div className="hierarchy-list-container-mn">
              {filteredSchools.map(school => (
                <div 
                  key={school._id} 
                  className="hierarchy-item-mn"
                  onClick={school._id ? () => navigate(`/admin/school-details/${school._id}`) : undefined}
                >
                  <div className="hierarchy-item-header-mn">
                    <h3 className="hierarchy-name-mn">{school.name}</h3>
                    <p className="hierarchy-item-info-mn">{school.programs.length} programs</p>
                    <div className="hierarchy-item-actions-mn" onClick={e => e.stopPropagation()}>
                      <button
                        className="hierarchy-icon-button-mn"
                        onClick={() => {
                          setEditSchool({ id: school._id, name: school.name });
                          setShowEditSchoolModal(true);
                        }}
                        title="Edit School"
                      >
                        <FaEdit />
                      </button>
                      <button
                        className="hierarchy-icon-button-mn"
                        onClick={() => handleDeleteSchool(school._id)}
                        disabled={deleteLoading[`school-${school._id}`]}
                        title="Delete School"
                      >
                        {deleteLoading[`school-${school._id}`] ? 'Deleting...' : <FaTrash />}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add School Modal */}
          {showAddSchoolModal && (
            <div className="hierarchy-modal-overlay-mn" onClick={closeModal}>
              <div className={`hierarchy-modal-content-mn ${isMobile ? 'hierarchy-modal-mobile-mn' : ''}`} onClick={(e) => e.stopPropagation()}>
                <div className="hierarchy-modal-header-mn">
                  <h3>Add School</h3>
                  <button className="hierarchy-close-button-mn" onClick={closeModal}>×</button>
                </div>
                <div className="hierarchy-modal-body-mn">
                  <div className="hierarchy-form-section-mn">
                    <h4>Add New School</h4>
                    <form onSubmit={handleAddSchool}>
                      <input
                        type="text"
                        name="name"
                        placeholder="School Name"
                        value={newSchool.name}
                        onChange={handleSchoolInputChange}
                        className="hierarchy-form-input-mn"
                        required
                      />
                      <button type="submit" disabled={addSchoolLoading} className="hierarchy-primary-button-mn">
                        {addSchoolLoading ? 'Adding...' : 'Add School'}
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Edit School Modal */}
          {showEditSchoolModal && (
            <div className="hierarchy-modal-overlay-mn" onClick={closeModal}>
              <div className={`hierarchy-modal-content-mn ${isMobile ? 'hierarchy-modal-mobile-mn' : ''}`} onClick={(e) => e.stopPropagation()}>
                <div className="hierarchy-modal-header-mn">
                  <h3>Edit School</h3>
                  <button className="hierarchy-close-button-mn" onClick={closeModal}>×</button>
                </div>
                <div className="hierarchy-modal-body-mn">
                  <div className="hierarchy-form-section-mn">
                    <h4>Edit School</h4>
                    <form onSubmit={handleEditSchool}>
                      <input
                        type="text"
                        name="name"
                        placeholder="School Name"
                        value={editSchool.name}
                        onChange={handleEditSchoolInputChange}
                        className="hierarchy-form-input-mn"
                        required
                      />
                      <button type="submit" disabled={editSchoolLoading} className="hierarchy-primary-button-mn">
                        {editSchoolLoading ? 'Updating...' : 'Update School'}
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

export default Schools;