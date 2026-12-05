import { Activity, RefreshCw } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './AuthProvider';

export function AccessGate({ children, guest = false }: { children: ReactNode; guest?: boolean }) {
  const { user, checking, error, refresh } = useAuth();
  const location = useLocation();
  if (checking)
    return (
      <div className="session-screen" role="status">
        <span className="brand-symbol">
          <Activity size={27} />
        </span>
        <h1>HealthTrack</h1>
        <p>Getting your workspace ready…</p>
        <span className="loading-bar" />
      </div>
    );
  if (error)
    return (
      <div className="session-screen">
        <span className="brand-symbol">
          <Activity size={27} />
        </span>
        <h1>Let’s reconnect.</h1>
        <p role="alert">{error}</p>
        <button className="button primary" onClick={() => void refresh()}>
          <RefreshCw size={16} />
          Try again
        </button>
      </div>
    );
  if (guest && user) return <Navigate to="/overview" replace />;
  if (!guest && !user)
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return children;
}
