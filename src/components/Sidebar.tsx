import { Link, NavLink } from 'react-router-dom';
import {
  Activity,
  ChevronRight,
  CircleHelp,
  Heart,
  LogOut,
  LoaderCircle,
  UserRound,
  X,
} from 'lucide-react';
import { initials, type User } from '../../shared/auth';
import { NAV } from '../lib/navigation';

export function Sidebar({
  open,
  onClose,
  onAbout,
  user,
  onLogout,
  loggingOut,
}: {
  open: boolean;
  onClose: () => void;
  onAbout: () => void;
  user: User;
  onLogout: () => void;
  loggingOut: boolean;
}) {
  return (
    <>
      {open && (
        <button className="nav-backdrop" aria-label="Dismiss navigation" onClick={onClose} />
      )}
      <aside
        id="main-navigation"
        className={`sidebar ${open ? 'is-open' : ''}`}
        aria-label="Main navigation"
      >
        <Link className="brand" to="/overview" onClick={onClose}>
          <span className="brand-symbol">
            <Activity size={25} strokeWidth={2.3} />
          </span>
          <span>
            Health<span className="brand-light">Track</span>
            <small>YOUR EVERYDAY HEALTH</small>
          </span>
        </Link>
        <button
          className="icon-button mobile-close"
          aria-label="Close navigation"
          onClick={onClose}
        >
          <X size={20} />
        </button>
        <div className="workspace-label">MY HEALTH</div>
        <nav aria-label="Health navigation">
          {NAV.map(({ path, label, icon: Icon }) => (
            <NavLink
              key={path}
              className={({ isActive }) => `nav-item ${isActive ? 'selected' : ''}`}
              to={path}
              onClick={onClose}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{label}</span>
              <span className="nav-active-dot" />
            </NavLink>
          ))}
          <div className="nav-divider" />
          <div className="workspace-label account-section-label">MY ACCOUNT</div>
          <NavLink
            className={({ isActive }) => `nav-item ${isActive ? 'selected' : ''}`}
            to="/profile"
            onClick={onClose}
          >
            <UserRound size={19} strokeWidth={1.8} />
            <span>My profile</span>
            <span className="nav-active-dot" />
          </NavLink>
        </nav>
        <div className="sidebar-bottom">
          <div className="care-note">
            <div className="care-note-icon">
              <Heart size={19} />
            </div>
            <h3>A little context. Better care.</h3>
            <p>Bring your everyday observations to your next appointment.</p>
            <Link to="/care-summary" onClick={onClose}>
              Prepare your care summary
              <ChevronRight size={14} />
            </Link>
          </div>
          <button
            className="nav-item help-link"
            onClick={() => {
              onAbout();
              onClose();
            }}
          >
            <CircleHelp size={18} />
            Help & guidance
          </button>
          <div className="profile sidebar-profile">
            <Link to="/profile" className="sidebar-profile-link" onClick={onClose}>
              <div className="avatar">{initials(user.name)}</div>
              <div>
                <strong>{user.name}</strong>
                <span>Personal account</span>
              </div>
              <ChevronRight size={14} />
            </Link>
            <button
              className="icon-button sidebar-signout"
              title="Sign out"
              aria-label="Sign out"
              onClick={onLogout}
              disabled={loggingOut}
            >
              {loggingOut ? <LoaderCircle size={16} className="spin" /> : <LogOut size={16} />}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
