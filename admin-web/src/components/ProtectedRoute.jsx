import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/AuthContext';

export default function ProtectedRoute() {
  const { user, accessToken } = useAuth();
  if (!accessToken || user?.role !== 'admin') {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}
