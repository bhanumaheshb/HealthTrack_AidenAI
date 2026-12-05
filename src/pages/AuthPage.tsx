import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  ChartNoAxesCombined,
  ClipboardList,
  Heart,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { DEMO_ACCOUNT, loginSchema, registerSchema } from '../../shared/auth';
import { api, RequestError } from '../lib/api';
import { useAuth } from '../auth/AuthProvider';
import { PasswordInput } from '../components/PasswordInput';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const register = mode === 'register';
  const { setUser, notice } = useAuth();
  useEffect(() => {
    document.title = `HealthTrack · ${register ? 'Create account' : 'Sign in'}`;
  }, [register]);
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [pending, setPending] = useState<'form' | 'demo' | null>(null);
  const finish = (user: Awaited<ReturnType<typeof api.login>>['user']) => {
    setUser(user);
    const from = location.state?.from;
    navigate(
      typeof from === 'string' &&
        ['/overview', '/history', '/insights', '/profile', '/care-summary'].includes(
          from.split(/[?#]/)[0],
        )
        ? from
        : '/overview',
      { replace: true },
    );
  };
  const failure = (reason: unknown) => {
    setError(reason instanceof Error ? reason.message : 'Please try again.');
    if (reason instanceof RequestError) setFields(reason.fields);
  };
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setError('');
    const parsed = register
      ? registerSchema.safeParse({ name, email, password })
      : loginSchema.safeParse({ email, password });
    const errors: Record<string, string> = {};
    if (!parsed.success)
      for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    if (register && confirmation !== password) errors.confirmation = 'Your passwords don’t match.';
    setFields(errors);
    if (Object.keys(errors).length) {
      document.getElementById(`auth-${Object.keys(errors)[0]}`)?.focus();
      return;
    }
    setPending('form');
    try {
      finish(
        (register
          ? await api.register({ name, email, password })
          : await api.login({ email, password })
        ).user,
      );
    } catch (reason) {
      failure(reason);
    } finally {
      setPending(null);
    }
  }
  async function demo() {
    if (pending) return;
    setPending('demo');
    setError('');
    setFields({});
    try {
      finish((await api.login(DEMO_ACCOUNT)).user);
    } catch (reason) {
      failure(reason);
    } finally {
      setPending(null);
    }
  }
  const clear = (field: string) => setFields((previous) => ({ ...previous, [field]: '' }));
  return (
    <main className="auth-layout">
      <section className="auth-story" aria-label="Welcome to HealthTrack">
        <Link className="brand auth-brand" to="/login">
          <span className="brand-symbol">
            <Activity size={26} />
          </span>
          <span>
            Health<span className="brand-light">Track</span>
          </span>
        </Link>
        <div className="auth-story-content">
          <span className="auth-eyebrow">
            <span />A CLEARER PICTURE OF YOU
          </span>
          <h1>
            Better conversations <br />
            start with <br />
            <em>everyday details.</em>
          </h1>
          <p>
            Your symptoms, your patterns, your health story.
            <br className="desktop-break" /> All in one thoughtful space.
          </p>
          <div className="auth-preview">
            <div className="preview-header">
              <span className="preview-icon">
                <Heart size={19} />
              </span>
              <div>
                <strong>A little more clarity.</strong>
                <span>One check-in at a time.</span>
              </div>
              <span className="preview-check">
                <Check size={15} />
              </span>
            </div>
            <svg viewBox="0 0 360 105" role="img" aria-label="Illustrative symptom trend">
              <defs>
                <linearGradient id="auth-gradient" x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor="#6e9fff" stopOpacity=".22" />
                  <stop offset="1" stopColor="#6e9fff" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0 32L36 22L72 47L108 35L144 59L180 49L216 70L252 63L288 83L324 72L360 83V105H0Z"
                fill="url(#auth-gradient)"
              />
              <path
                d="M0 32L36 22L72 47L108 35L144 59L180 49L216 70L252 63L288 83L324 72L360 83"
                fill="none"
                stroke="#94baff"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              {[
                [36, 22],
                [108, 35],
                [180, 49],
                [252, 63],
                [324, 72],
              ].map(([cx, cy]) => (
                <circle
                  key={cx}
                  cx={cx}
                  cy={cy}
                  r="4"
                  fill="#173c79"
                  stroke="#a7c7ff"
                  strokeWidth="2"
                />
              ))}
            </svg>
            <div className="preview-footer">
              <span>
                <span />
                Your daily perspective
              </span>
              <span>Illustrative preview</span>
            </div>
          </div>
          <div className="auth-features">
            <span>
              <ClipboardList size={16} />
              Capture how you feel
            </span>
            <span>
              <ChartNoAxesCombined size={16} />
              Understand your patterns
            </span>
            <span>
              <ShieldCheck size={16} />
              Prepare for better care
            </span>
          </div>
        </div>
        <div className="auth-story-bottom">
          <span>BUILT AROUND YOUR EVERYDAY HEALTH</span>
          <span>HealthTrack © {new Date().getFullYear()}</span>
        </div>
      </section>
      <section className="auth-form-side">
        <div className="auth-top-note">
          {register ? 'Already have an account?' : 'New to HealthTrack?'}
          <Link to={register ? '/login' : '/register'}>
            {register ? 'Sign in' : 'Create an account'}
          </Link>
        </div>
        <div className="auth-form-wrap">
          <span className="auth-welcome-icon">
            {register ? <Sparkles size={25} /> : <Activity size={27} />}
          </span>
          <div className="auth-form-heading">
            <span className="eyebrow">
              {register ? 'YOUR HEALTH STORY STARTS HERE' : 'YOUR PERSONAL HEALTH SPACE'}
            </span>
            <h2>{register ? 'A healthier habit starts here.' : 'Welcome back.'}</h2>
            <p>
              {register
                ? 'Create your account and make room for a little clarity.'
                : 'Sign in to pick up where you left off.'}
            </p>
          </div>
          {!register && (notice || location.state?.message) && (
            <div className="success-banner" role="status">
              <CheckCircle2 size={18} />
              {notice || location.state?.message}
            </div>
          )}
          {error && (
            <div className="error-banner" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}
          <form onSubmit={submit} className="auth-form" noValidate>
            {register && (
              <div className="form-field">
                <label htmlFor="auth-name">Full name</label>
                <input
                  id="auth-name"
                  autoComplete="name"
                  value={name}
                  placeholder="Your full name"
                  maxLength={80}
                  onChange={(e) => {
                    setName(e.target.value);
                    clear('name');
                  }}
                  aria-invalid={!!fields.name}
                  aria-describedby={fields.name ? 'name-error' : undefined}
                  required
                />
                {fields.name && (
                  <span className="field-error" id="name-error">
                    {fields.name}
                  </span>
                )}
              </div>
            )}
            <div className="form-field">
              <label htmlFor="auth-email">Email address</label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                maxLength={254}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clear('email');
                }}
                aria-invalid={!!fields.email}
                aria-describedby={fields.email ? 'email-error' : undefined}
                required
              />
              {fields.email && (
                <span className="field-error" id="email-error">
                  {fields.email}
                </span>
              )}
            </div>
            <div className="form-field">
              <label htmlFor="auth-password">Password</label>
              <PasswordInput
                id="auth-password"
                autoComplete={register ? 'new-password' : 'current-password'}
                placeholder={register ? 'Create a password' : 'Enter your password'}
                value={password}
                maxLength={128}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clear('password');
                }}
                aria-invalid={!!fields.password}
                aria-describedby={
                  fields.password ? 'password-error' : register ? 'password-hint' : undefined
                }
                required
              />
              {fields.password ? (
                <span className="field-error" id="password-error">
                  {fields.password}
                </span>
              ) : (
                register && (
                  <span className="field-hint" id="password-hint">
                    At least 12 characters. A memorable phrase works well.
                  </span>
                )
              )}
            </div>
            {register && (
              <div className="form-field">
                <label htmlFor="auth-confirmation">Confirm password</label>
                <PasswordInput
                  id="auth-confirmation"
                  autoComplete="new-password"
                  placeholder="Enter your password again"
                  maxLength={128}
                  value={confirmation}
                  onChange={(e) => {
                    setConfirmation(e.target.value);
                    clear('confirmation');
                  }}
                  aria-invalid={!!fields.confirmation}
                  aria-describedby={fields.confirmation ? 'confirmation-error' : undefined}
                  required
                />
                {fields.confirmation && (
                  <span className="field-error" id="confirmation-error">
                    {fields.confirmation}
                  </span>
                )}
              </div>
            )}
            <button className="button primary auth-submit" type="submit" disabled={!!pending}>
              {pending === 'form' && <LoaderCircle className="spin" size={18} />}
              {pending === 'form'
                ? register
                  ? 'Creating account…'
                  : 'Signing in…'
                : register
                  ? 'Create your account'
                  : 'Sign in to HealthTrack'}
            </button>
          </form>
          {!register && (
            <>
              <div className="auth-divider">
                <span />
                or take a look around
                <span />
              </div>
              <button
                className="button secondary demo-login"
                onClick={() => void demo()}
                disabled={!!pending}
              >
                {pending === 'demo' ? (
                  <LoaderCircle size={17} className="spin" />
                ) : (
                  <Sparkles size={17} />
                )}
                Explore the demo
              </button>
              <p className="demo-description">
                Meet Ravi Kiran. A fictional patient with sample entries.
              </p>
            </>
          )}
          <div className="auth-privacy">
            <LockKeyhole size={15} />
            <span>
              {register
                ? 'Your account opens a separate, personal symptom history.'
                : 'Your health history is available only after you sign in.'}
            </span>
          </div>
        </div>
        <div className="auth-footnote">
          <ShieldCheck size={14} />
          <span>Thoughtful tracking. More informed conversations.</span>
        </div>
      </section>
    </main>
  );
}
