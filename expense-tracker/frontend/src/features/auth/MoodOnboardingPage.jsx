import { Navigate, useNavigate } from 'react-router';
import { useCurrentUser } from '../../app/useAuth';
import { useRoles } from '../../app/useRoles';
import { RoleChooser } from '../roles/RolePrompt';
import { MoodChooser } from '../mood/MoodPrompt';
import { PageLoader } from '../../components/ui/States';
import './auth.css';

// After Clerk registration: "Who are you?" (F31), then "What kind of person are you?" (F30).
export default function MoodOnboardingPage() {
  const navigate = useNavigate();
  const { data: user, isPending } = useCurrentUser();
  const { chosen } = useRoles();

  if (isPending) return <PageLoader />;
  if (!user) return <Navigate to="/welcome" replace />;
  if (user.moodChosenAt) return <Navigate to="/" replace />;

  return (
    <div className="auth">
      <main className="auth__card card">
        {chosen ? (
          <>
            <h1 className="auth__title">
              What kind of person <em>are you?</em>
            </h1>
            <MoodChooser onDone={() => navigate('/', { replace: true })} />
          </>
        ) : (
          <>
            <h1 className="auth__title">
              Who <em>are</em> you?
            </h1>
            <RoleChooser />
          </>
        )}
      </main>
    </div>
  );
}
