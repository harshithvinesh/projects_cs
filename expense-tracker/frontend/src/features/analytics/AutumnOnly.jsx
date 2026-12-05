import { Navigate } from 'react-router';
import { useMood } from '../../app/useMood';

// The Analytics page belongs to the Autumn mood (spec: 2026-12-06-autumn-analytics-design.md): on any other
// mood its address goes back to the Overview, including right after switching mood in Settings.
export default function AutumnOnly({ children }) {
  const { mood } = useMood();
  return mood === 'AUTUMN' ? children : <Navigate to="/" replace />;
}
