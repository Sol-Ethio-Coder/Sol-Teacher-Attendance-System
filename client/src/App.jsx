import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Students from './pages/Students.jsx';
import Attendance from './pages/Attendance.jsx';
import Schedule from './pages/Schedule.jsx';
import Reports from './pages/Reports.jsx';
import Admin from './pages/Admin.jsx';
import { Empty } from './components/ui.jsx';
import { ShieldAlert } from 'lucide-react';

function Protected() {
  const { user } = useAuth();
  const loc = useLocation();
  return user ? <Layout /> : <Navigate to="/login" state={{ from: loc.pathname }} replace />;
}
function AdminOnly({ children }) {
  const { user } = useAuth();
  return user.role === 'admin' ? children : <Empty icon={ShieldAlert} title="Administrators only">Ask an administrator to open this panel or to change your role.</Empty>;
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route element={<Protected />}>
        <Route index element={<Dashboard />} />
        <Route path="students" element={<Students />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="schedule" element={<Schedule />} />
        <Route path="reports" element={<Reports />} />
        <Route path="admin" element={<AdminOnly><Admin /></AdminOnly>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
