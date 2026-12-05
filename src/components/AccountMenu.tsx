import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, KeyRound, LoaderCircle, LogOut, UserRound } from 'lucide-react';
import { initials, type User } from '../../shared/auth';

export function AccountMenu({
  user,
  onLogout,
  pending,
}: {
  user: User;
  onLogout: () => void;
  pending: boolean;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) ref.current.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && ref.current?.open) {
        ref.current.open = false;
        ref.current.querySelector('summary')?.focus();
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  const close = () => {
    if (ref.current) ref.current.open = false;
  };
  return (
    <details ref={ref} className="account-menu">
      <summary aria-label="Open account menu">
        <span className="avatar small-avatar">{initials(user.name)}</span>
        <ChevronDown size={14} />
      </summary>
      <div className="account-dropdown">
        <div className="account-menu-heading">
          <strong>{user.name}</strong>
          <span>{user.email}</span>
        </div>
        <Link to="/profile" onClick={close}>
          <UserRound size={17} />
          My profile
        </Link>
        <Link to="/profile?section=security" onClick={close}>
          <KeyRound size={17} />
          Password & security
        </Link>
        <div className="account-menu-divider" />
        <button disabled={pending} onClick={onLogout}>
          {pending ? <LoaderCircle size={17} className="spin" /> : <LogOut size={17} />}
          {pending ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    </details>
  );
}
