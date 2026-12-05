import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '../../shared/auth';
import { api } from '../lib/api';

interface AuthState {
  user: User | null;
  checking: boolean;
  error: string;
  notice: string;
  refresh: () => Promise<void>;
  setUser: (user: User) => void;
  logout: () => Promise<void>;
}
const AuthContext = createContext<AuthState | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, updateUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const generation = useRef(0);
  const readSession = useCallback(async (quiet = false, signal?: AbortSignal) => {
    const requestId = ++generation.current;
    if (!quiet) {
      setChecking(true);
      setError('');
    }
    try {
      const result = await api.session(signal);
      if (!signal?.aborted && requestId === generation.current) {
        updateUser(result.user);
        setError('');
      }
    } catch (failure) {
      if (!quiet && !signal?.aborted && requestId === generation.current)
        setError(failure instanceof Error ? failure.message : 'Unable to load your session.');
    } finally {
      if (!signal?.aborted && requestId === generation.current) setChecking(false);
    }
  }, []);
  const refresh = useCallback(() => readSession(), [readSession]);
  const setUser = useCallback((next: User) => {
    generation.current++;
    updateUser(next);
    setChecking(false);
    setError('');
    setNotice('');
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void readSession(false, controller.signal);
    const ended = () => {
      generation.current++;
      updateUser(null);
      setNotice('Your session has ended. Please sign in again.');
      setChecking(false);
    };
    // Recheck on return to this window, including sign-out/account changes in another tab.
    const focused = () => {
      if (document.visibilityState === 'visible') void readSession(true, controller.signal);
    };
    window.addEventListener('healthtrack:session-ended', ended);
    window.addEventListener('focus', focused);
    return () => {
      controller.abort();
      window.removeEventListener('healthtrack:session-ended', ended);
      window.removeEventListener('focus', focused);
    };
  }, [readSession]);
  const logout = async () => {
    await api.logout();
    generation.current++;
    updateUser(null);
    setError('');
    setChecking(false);
    setNotice('You’ve signed out. See you next time.');
  };
  return (
    <AuthContext.Provider value={{ user, checking, error, notice, refresh, setUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('AuthProvider is required.');
  return context;
}
