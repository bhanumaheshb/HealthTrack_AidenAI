import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  CalendarDays,
  Check,
  ChevronRight,
  Download,
  LoaderCircle,
  LockKeyhole,
  Menu,
  Plus,
  Printer,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { SymptomLog } from '../shared/symptoms';
import { useAuth } from './auth/AuthProvider';
import { usePatientSymptoms } from './hooks/usePatientSymptoms';
import { downloadCsv, formatDate } from './lib/format';
import { NAV, PAGE_TITLES, type View } from './lib/navigation';
import { AccountMenu } from './components/AccountMenu';
import { CareReport } from './components/CareReport';
import { LogSymptom } from './components/LogSymptom';
import { Modal } from './components/Modal';
import { Sidebar } from './components/Sidebar';
import { HealthDashboard } from './pages/HealthDashboard';
import { ProfilePage } from './pages/ProfilePage';

export function App() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const page = location.pathname.replace(/^\//, '').replace(/\/$/, '');
  const view = Object.hasOwn(PAGE_TITLES, page) ? (page as View) : null;
  const title = view
    ? PAGE_TITLES[view]
    : {
        title: 'This page took a wrong turn.',
        description: 'Let’s get you back to your health workspace.',
      };
  const label =
    view === 'profile'
      ? 'My profile'
      : (NAV.find((item) => item.id === view)?.label ?? 'Page not found');
  const [dialog, setDialog] = useState<'log' | 'about' | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [toast, setToast] = useState('');
  const [accountError, setAccountError] = useState('');
  const { logs, trends, loading, loaded, error, refresh, acceptSaved } = usePatientSymptoms(
    user!.id,
  );
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 5500);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    setMobileNav(false);
    document.title = `HealthTrack · ${label}`;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname, label]);
  useEffect(() => {
    if (!mobileNav) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileNav(false);
        document.querySelector<HTMLButtonElement>('.mobile-menu')?.focus();
      }
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [mobileNav]);
  async function signOut() {
    if (loggingOut) return;
    setLoggingOut(true);
    setAccountError('');
    try {
      await logout();
      navigate('/login', {
        replace: true,
        state: { message: 'You’ve signed out. See you next time.' },
      });
    } catch (reason) {
      setAccountError(
        reason instanceof Error ? reason.message : 'We couldn’t sign you out. Please try again.',
      );
    } finally {
      setLoggingOut(false);
    }
  }
  function saved(log: SymptomLog) {
    acceptSaved(log);
    setDialog(null);
    setToast('Symptom saved. Your health story is up to date.');
  }
  const showData = view !== 'profile' && view !== null;
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Sidebar
        open={mobileNav}
        onClose={() => setMobileNav(false)}
        onAbout={() => setDialog('about')}
        user={user!}
        onLogout={() => void signOut()}
        loggingOut={loggingOut}
      />
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              aria-expanded={mobileNav}
              aria-controls="main-navigation"
              onClick={() => setMobileNav(true)}
            >
              <Menu size={22} />
            </button>
            <Link to="/overview">Patient portal</Link>
            <ChevronRight size={14} />
            <strong>{label}</strong>
          </div>
          <div className="topbar-right">
            <span className="local-status">
              <LockKeyhole size={13} />
              Personal workspace
            </span>
            <span className="topbar-divider" />
            <span className="topbar-date">
              <CalendarDays size={15} />
              {formatDate(new Date().toISOString(), {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </span>
            <AccountMenu user={user!} onLogout={() => void signOut()} pending={loggingOut} />
          </div>
        </header>
        <main id="main-content" tabIndex={-1}>
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                {view === 'overview'
                  ? `WELCOME, ${user!.name.split(/\s+/)[0].toUpperCase()}`
                  : view === 'profile'
                    ? 'MADE PERSONAL'
                    : 'YOUR PERSONAL HEALTH SPACE'}
              </div>
              <h1>{title.title}</h1>
              <p>{title.description}</p>
            </div>
            <div className="heading-actions">
              {view === 'profile' ? (
                <Link to="/overview" className="button secondary">
                  Back to overview
                </Link>
              ) : view === 'care-summary' ? (
                <button
                  className="button primary"
                  disabled={!loaded}
                  onClick={() => window.print()}
                >
                  <Printer size={17} />
                  Print summary
                </button>
              ) : (
                view && (
                  <>
                    <button
                      className="button secondary export-button"
                      disabled={!loaded || !logs.length}
                      onClick={() => {
                        downloadCsv(logs);
                        setToast('Your symptom history has been exported as a CSV.');
                      }}
                    >
                      <Download size={16} />
                      Export logs
                    </button>
                    <button className="button primary" onClick={() => setDialog('log')}>
                      <Plus size={18} />
                      Log a symptom
                    </button>
                  </>
                )
              )}
            </div>
          </div>
          {accountError && (
            <div className="error-banner" role="alert">
              <AlertCircle size={18} />
              <span>{accountError}</span>
              <button className="text-button" onClick={() => void signOut()}>
                Try again
              </button>
            </div>
          )}
          {showData && error && (
            <div className="error-banner page-error" role="alert">
              <AlertCircle size={19} />
              <span>{loaded ? `Your health data may be out of date. ${error}` : error}</span>
              <button className="text-button" onClick={() => void refresh()} disabled={loading}>
                {loading ? <LoaderCircle size={16} className="spin" /> : <RefreshCw size={16} />}Try
                again
              </button>
            </div>
          )}
          {view === 'profile' ? (
            <ProfilePage onLogout={() => void signOut()} loggingOut={loggingOut} />
          ) : !view ? (
            <div className="card connection-empty">
              <Activity size={36} />
              <h2>Your workspace is right here.</h2>
              <p>Choose a page from the navigation or return to your overview.</p>
              <Link to="/overview" className="button primary">
                Go to overview
              </Link>
            </div>
          ) : !loaded && error ? (
            <div className="card connection-empty">
              <Activity size={36} />
              <h2>Your health history is temporarily unavailable.</h2>
              <p>Reconnect to see your saved entries.</p>
              <button className="button primary" disabled={loading} onClick={() => void refresh()}>
                Retry connection
              </button>
            </div>
          ) : view === 'care-summary' ? (
            loaded ? (
              <CareReport embedded logs={logs} user={user!} onClose={() => navigate('/overview')} />
            ) : (
              <div className="card care-loading" role="status">
                <LoaderCircle className="spin" size={24} />
                Preparing your care summary…
              </div>
            )
          ) : (
            <HealthDashboard
              view={view}
              logs={logs}
              trends={trends}
              loaded={loaded}
              loading={loading}
              onLog={() => setDialog('log')}
            />
          )}
          <footer className="page-footer">
            <span>
              <ShieldCheck size={14} />
              Your everyday observations. More informed conversations.
            </span>
            <span>
              HealthTrack<span className="footer-divider">·</span>A clearer picture of you
            </span>
          </footer>
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          <span className="toast-icon">
            <Check size={17} />
          </span>
          {toast}
          <button
            className="icon-button small"
            aria-label="Dismiss notification"
            onClick={() => setToast('')}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {dialog === 'log' && <LogSymptom onClose={() => setDialog(null)} onSaved={saved} />}
      {dialog === 'about' && (
        <Modal
          title="A little clarity, every day."
          subtitle="Your guide to getting the most out of HealthTrack."
          onClose={() => setDialog(null)}
        >
          <div className="about-content">
            <div className="about-icon">
              <Activity size={30} />
            </div>
            <p>
              Capture what you’re experiencing, understand changes over time, and bring useful
              context to your next appointment.
            </p>
            <h3>Make a quick check-in</h3>
            <p>
              Choose a symptom, describe how it feels, and rate its intensity from 1 to 10. You can
              add an earlier time when you need to catch up.
            </p>
            <h3>See your patterns</h3>
            <p>
              Health insights shows the average severity for each recorded day in your local
              timezone. Empty days stay unscored. These observations don’t provide a diagnosis.
            </p>
            <h3>Take your story with you</h3>
            <p>
              Open Care summary to review and print the last 30 days, or export your history as a
              CSV. Nothing is sent to anyone automatically.
            </p>
            <h3>Your personal workspace</h3>
            <p>
              Manage your details and password in My profile. Sign out from your account menu when
              you’re finished, especially on a shared device.
            </p>
          </div>
          <div className="form-footer">
            <button className="button primary" onClick={() => setDialog(null)}>
              Got it
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
