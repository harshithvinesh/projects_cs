import { Navigate, useLocation } from 'react-router';
import { PageLoader } from '../components/ui/States';
import { useCurrentUser } from './useAuth';

// Logged-out visitors land on the Welcome screen, then come back here after logging in.
export default function RequireAuth({ children }) {
  const { data: user, isPending } = useCurrentUser();
  const location = useLocation();
  if (isPending) return <PageLoader />;
  if (!user) return <Navigate to="/welcome" replace state={{ from: location.pathname }} />;
  return children;
}
