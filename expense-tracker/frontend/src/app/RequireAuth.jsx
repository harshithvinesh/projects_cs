import { Navigate, useLocation } from 'react-router';
import { PageLoader } from '../components/ui/States';
import { useCurrentUser } from './useAuth';

// Logged-out visitors land on the Welcome screen, then come back here after logging in.
export default function RequireAuth({ children }) {
  const { data: user, isPending, isError } = useCurrentUser();
  const location = useLocation();
  if (isPending) return <PageLoader />;
  // Signed in with Clerk but the API refused it: the login page explains why.
  if (isError) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!user) return <Navigate to="/welcome" replace state={{ from: location.pathname }} />;
  return children;
}
