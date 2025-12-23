// src/App.js
import React, { useState, useEffect } from 'react';
import { Route, Routes, Navigate } from 'react-router-dom';

// Auth
import Login from './Login';

// Student Components
import ExamWindow from './components/student/ExamWindow';
import StudentDashboard from './components/student/StudentDashboard';
import StudentExams from './components/student/Exams';

// Admin Dashboard
import ExamDashboard from './components/admin/ExamDashboard';

// Exam Posting
import ExamPosting from './components/admin/exam/ExamPosting';

// School Management
import Schools from './components/admin/school/Schools';
import SchoolDetails from './components/admin/school/SchoolDetails';
import ProgramDetails from './components/admin/school/ProgramDetails';
import BatchDetails from './components/admin/school/BatchDetails';
import Students from './components/admin/Students';

// Hierarchical Exam Posting (Both old + new)
import ExamSchoolsOverview from './components/admin/exam/ExamSchoolsOverview';
import ExamProgramsList from './components/admin/exam/ExamProgramsList';
import ExamBatchesList from './components/admin/exam/ExamBatchesList';
import SchoolExamsList from './components/admin/exam/SchoolExamsList';

// EXAM REPORT HIERARCHY (full old routes)
import ExamReport from './components/admin/report/ExamReport';
import SchoolExamReports from './components/admin/report/SchoolExamReports';
import ProgramExamReports from './components/admin/report/ProgramExamReports';
import BatchExamReports from './components/admin/report/BatchExamReports';
import ExamDetailedReport from './components/admin/report/ExamDetailedReport';

const App = () => {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem('user');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {
        localStorage.removeItem('user');
        return null;
      }
    }
    return null;
  });

  useEffect(() => {
    const stored = localStorage.getItem('user');
    if (stored && !user) {
      try {
        setUser(JSON.parse(stored));
      } catch (e) {
        localStorage.removeItem('user');
      }
    }
  }, [user]);

  const handleLogin = (userData) => {
    if (userData?.role && userData?.uid) {
      setUser(userData);
      localStorage.setItem('user', JSON.stringify(userData));
    }
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('user');
  };

  return (
    <div className="app-container">
      <Routes>

        {/* Default Route */}
        <Route
          path="/"
          element={
            user ? (
              <Navigate
                to={user.role === 'admin' ? '/admin/dashboard' : '/student/exams'}
                replace
              />
            ) : (
              <Login onLogin={handleLogin} />
            )
          }
        />

        {/* Shared Exam Window */}
        <Route path="/exam" element={<ExamWindow />} />

        {/* Student Exam Window */}
        <Route
          path="/student/exam/:examId"
          element={
            user?.role === 'student'
              ? <ExamWindow user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        {/* ===================== ADMIN ROUTES ===================== */}

        <Route
          path="/admin/dashboard"
          element={
            user?.role === 'admin'
              ? <ExamDashboard user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        {/* ======= EXAM POSTING – Hierarchical ======= */}
        <Route
          path="/admin/exams"
          element={
            user?.role === 'admin'
              ? <ExamSchoolsOverview user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/admin/exams/school/:schoolId"
          element={
            user?.role === 'admin'
              ? <SchoolExamsList user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/admin/exams/school/:schoolId/programs"
          element={
            user?.role === 'admin'
              ? <ExamProgramsList user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/admin/exams/school/:schoolId/program/:programId/batches"
          element={
            user?.role === 'admin'
              ? <ExamBatchesList user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        {/* Single Exam Creation */}
        <Route
          path="/admin/exam-creation"
          element={
            user?.role === 'admin'
              ? <ExamPosting user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        {/* ========== EXAM REPORTS – FULL HIERARCHY ========== */}
        <Route
          path="/admin/exam-reports"
          element={
            user?.role === 'admin'
              ? <ExamReport user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/admin/exam-reports/school/:schoolId"
          element={
            user?.role === 'admin'
              ? <SchoolExamReports user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/admin/exam-reports/school/:schoolId/program/:programId"
          element={
            user?.role === 'admin'
              ? <ProgramExamReports user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/admin/exam-reports/school/:schoolId/program/:programId/batch/:batchId"
          element={
            user?.role === 'admin'
              ? <BatchExamReports user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/admin/exam-report/:examId"
          element={
            user?.role === 'admin'
              ? <ExamDetailedReport user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        {/* ===== SCHOOL & STUDENT MANAGEMENT ===== */}
        <Route
          path="/admin/schools"
          element={
            user?.role === 'admin'
              ? <Schools user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/admin/school-details/:schoolId"
          element={
            user?.role === 'admin'
              ? <SchoolDetails user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/admin/program-details/:schoolId/:programId"
          element={
            user?.role === 'admin'
              ? <ProgramDetails user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/admin/batch-details/:schoolId/:programId/:batchId"
          element={
            user?.role === 'admin'
              ? <BatchDetails user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/admin/students"
          element={
            user?.role === 'admin'
              ? <Students user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        {/* ===================== STUDENT ROUTES ===================== */}

        <Route
          path="/student/dashboard"
          element={
            user?.role === 'student'
              ? <StudentDashboard user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        <Route
          path="/student/exams"
          element={
            user?.role === 'student'
              ? <StudentExams user={user} onLogout={handleLogout} />
              : <Navigate to="/" replace />
          }
        />

        {/* Catch All */}
        <Route path="*" element={<Navigate to="/" replace />} />

      </Routes>
    </div>
  );
};

export default App;
