import { useLocation } from 'react-router-dom';
import './StudentDashboard.css';

const StudentDashboard = () => {
  const location = useLocation();
  const uid = localStorage.getItem('uid') || location.state?.uid;

  return (
    <div className="student-dashboard">
      <h2>Student Dashboard</h2>
      <p>Welcome to the student dashboard!</p>
    </div>
  );
};

export default StudentDashboard;