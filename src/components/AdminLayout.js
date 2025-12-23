import { Link, Outlet } from 'react-router-dom';
import './admin.css';

const AdminLayout = () => {
  return (
    <div className="admin-layout">
      <nav className="admin-sidebar">
        <h2>Admin Panel</h2>
        <ul>
          <li><Link to="/admin/dashboard">Dashboard</Link></li>
          <li><Link to="/admin/students">Students</Link></li>
          <li><Link to="/admin/exams">Exams</Link></li>
          <li><Link to="/admin/reports">Reports</Link></li>
          <li><Link to="/admin/settings">Settings</Link></li>
        </ul>
      </nav>
      <main className="admin-content">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;