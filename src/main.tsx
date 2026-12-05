import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { AccessGate } from './auth/AccessGate';
import { AuthPage } from './pages/AuthPage';
import '@fontsource-variable/inter';
import './styles.css';

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <main className="fatal-error">
          <h1>Let’s try that again.</h1>
          <p>
            HealthTrack couldn’t display this page. Your saved entries are still in the database.
          </p>
          <button className="button primary" onClick={() => window.location.reload()}>
            Reload HealthTrack
          </button>
        </main>
      );
    return this.props.children;
  }
}
function SignedInApp() {
  const { user } = useAuth();
  return <App key={user!.id} />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route
              path="/login"
              element={
                <AccessGate guest>
                  <AuthPage key="login" mode="login" />
                </AccessGate>
              }
            />
            <Route
              path="/register"
              element={
                <AccessGate guest>
                  <AuthPage key="register" mode="register" />
                </AccessGate>
              }
            />
            <Route path="/" element={<Navigate to="/overview" replace />} />
            <Route
              path="*"
              element={
                <AccessGate>
                  <SignedInApp />
                </AccessGate>
              }
            />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>,
);
