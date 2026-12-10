import { Navigate, useNavigate } from 'react-router';
import { useCurrentUser } from '../../app/useAuth';
import { MoodChooser } from '../mood/MoodPrompt';
import { PageLoader } from '../../components/ui/States';
import './auth.css';

// Step 2 after Clerk registration: "What kind of person are you?" (F30).
export default function MoodOnboardingPage() {
  const navigate = useNavigate();
  const { data: user, isPending } = useCurrentUser();

  if (isPending) return <PageLoader />;
  if (!user) return <Navigate to="/welcome" replace />;
  if (user.moodChosenAt) return <Navigate to="/" replace />;

  return (
    <div className="auth">
      <main className="auth__card card">
        <p className="mono auth__crumb">
          Know your money / <b>Create account</b> / <b>2 of 2</b>
        </p>
        <h1 className="auth__title">
          What kind of person <em>are you?</em>
        </h1>
        <MoodChooser onDone={() => navigate('/', { replace: true })} />
      </main>
    </div>
  );
}
