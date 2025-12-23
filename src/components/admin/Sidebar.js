import React, { useState, useRef, useEffect } from 'react';
import { 
  Menu, 
  X, 
  BarChart3, 
  FileText, 
  Monitor, 
  FileCheck, 
  BookOpen, 
  Users, 
  User,
  LogOut
} from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import './Sidebar.css';

const Sidebar = ({ user, onLogout, onToggle, isOpen: propIsOpen }) => {
  const [isOpen, setIsOpen] = useState(propIsOpen);
  const [isProfilePopupOpen, setIsProfilePopupOpen] = useState(false);
  const profileRef = useRef(null);
  const popupRef = useRef(null);
  const navigate = useNavigate();

  // Derive short name from email, replacing numbers with spaces and capitalizing words
  const getShortName = (email) => {
    if (!email) return 'Admin';
    const username = email.split('@')[0];
    // Replace numbers with spaces and split into words
    const words = username.replace(/[0-9]+/g, ' ').trim().split(/\s+/);
    // Capitalize first letter of each word and join
    return words
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  };

  const shortName = getShortName(user?.email);

  const toggleSidebar = () => {
    const newState = !isOpen;
    setIsOpen(newState);
    if (onToggle) {
      onToggle(newState);
    }
  };

  const toggleProfilePopup = () => {
    setIsProfilePopupOpen(!isProfilePopupOpen);
  };

  const handleLogout = () => {
    if (typeof onLogout === 'function') {
      onLogout();
    } else {
      console.warn('onLogout is not a function');
    }
    navigate('/');
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        isProfilePopupOpen &&
        profileRef.current &&
        popupRef.current &&
        !profileRef.current.contains(event.target) &&
        !popupRef.current.contains(event.target)
      ) {
        setIsProfilePopupOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isProfilePopupOpen]);

  return (
    <>
      {/* Toggle Button */}
      <button 
        className={`sidebar-toggle ${isOpen ? 'open' : ''}`}
        onClick={toggleSidebar}
        aria-label="Toggle Sidebar"
      >
        {isOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Sidebar */}
      <nav className={`sidebar ${isOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        <div className="sidebar-header">
          <h2 className={`sidebar-title ${!isOpen ? 'hidden' : ''}`}>
            Controller Of Examination
          </h2>
        </div>
        
        <ul className="sidebar-menu">
          {menuItems.map((item, index) => {
            const IconComponent = item.icon;
            return (
              <li key={index} className="sidebar-item">
                <Link 
                  to={item.path} 
                  className="sidebar-link"
                  data-tooltip={item.label}
                  title={!isOpen ? item.label : ''}
                  onClick={() => {
                    // Close sidebar on mobile after click
                    if (window.innerWidth <= 768) {
                      toggleSidebar();
                    }
                  }}
                >
                  <div className="sidebar-icon">
                    <IconComponent size={20} />
                  </div>
                  <span className={`sidebar-label ${!isOpen ? 'hidden' : ''}`}>
                    {item.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Profile Section */}
        <div className="sidebar-profile" ref={profileRef}>
          <button 
            className="profile-button"
            onClick={toggleProfilePopup}
            data-tooltip={isOpen ? '' : 'Profile'}
            title={!isOpen ? 'Profile' : ''}
          >
            <div className="sidebar-icon">
              <User size={20} />
            </div>
            <span className={`sidebar-label ${!isOpen ? 'hidden' : ''}`}>
              {shortName}
            </span>
          </button>

          {isProfilePopupOpen && (
            <div className="profile-popup" ref={popupRef}>
              <button className="logout-button" onClick={handleLogout}>
                <LogOut size={16} />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </nav>

      {/* Overlay for mobile */}
      {isOpen && (
        <div 
          className="sidebar-overlay"
          onClick={toggleSidebar}
        />
      )}
    </>
  );
};

const menuItems = [
  { path: '/admin/dashboard', label: 'Dashboard', icon: BarChart3 },
  { path: '/admin/exams', label: 'Exam', icon: FileText },
  { path: '/admin/exam-reports', label: 'Exam Report', icon: FileCheck },
  { path: '/admin/schools', label: 'Schools', icon: BookOpen }, // Changed from '/admin/classes' to '/admin/schools'
  { path: '/admin/students', label: 'Students', icon: Users },
];

export default Sidebar;