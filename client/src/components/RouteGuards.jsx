import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function Splash() {
  return <div className="splash" role="status" aria-live="polite">Loading…</div>;
}

export function ProtectedRoute() {
  const { student, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Splash />;
  if (!student) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { student, loading } = useAuth();
  if (loading) return <Splash />;
  if (student) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
