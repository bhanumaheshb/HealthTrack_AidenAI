import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Mail,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { changePasswordSchema, initials, profileSchema } from '../../shared/auth';
import { useAuth } from '../auth/AuthProvider';
import { api, RequestError } from '../lib/api';
import { formatDate } from '../lib/format';
import { PasswordInput } from '../components/PasswordInput';

function FormMessage({ error, success }: { error: string; success: string }) {
  return error ? (
    <div className="error-banner" role="alert">
      <AlertCircle size={18} />
      <span>{error}</span>
    </div>
  ) : success ? (
    <div className="success-banner" role="status">
      <CheckCircle2 size={18} />
      <span>{success}</span>
    </div>
  ) : null;
}
export function ProfilePage({
  onLogout,
  loggingOut,
}: {
  onLogout: () => void;
  loggingOut: boolean;
}) {
  const { user, setUser } = useAuth();
  const [params, setParams] = useSearchParams();
  const security = params.get('section') === 'security';
  const [name, setName] = useState(user!.name);
  const [phone, setPhone] = useState(user!.phone);
  const [dateOfBirth, setDateOfBirth] = useState(user!.dateOfBirth);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const dirty = name !== user!.name || phone !== user!.phone || dateOfBirth !== user!.dateOfBirth;
  const clear = (field: string) => {
    setFields((previous) => ({ ...previous, [field]: '' }));
    setSuccess('');
  };
  async function save(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setError('');
    setSuccess('');
    const parsed = profileSchema.safeParse({ name, phone, dateOfBirth });
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
      setFields(errors);
      document.getElementById(`profile-${Object.keys(errors)[0]}`)?.focus();
      return;
    }
    setFields({});
    setPending(true);
    try {
      const result = await api.profile(parsed.data);
      setUser(result.user);
      setName(result.user.name);
      setPhone(result.user.phone);
      setDateOfBirth(result.user.dateOfBirth);
      setSuccess(result.message);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We couldn’t update your profile.');
      if (reason instanceof RequestError) setFields(reason.fields);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="profile-page">
      <section className="card profile-identity">
        <div className="identity-main">
          <div className="avatar identity-avatar">{initials(user!.name)}</div>
          <div>
            <h2>{user!.name}</h2>
            <span className="identity-email">
              <Mail size={14} />
              {user!.email}
            </span>
            <span className="patient-badge">
              <UserRound size={12} />
              Patient account
            </span>
          </div>
        </div>
        <div className="identity-meta">
          <CalendarDays size={17} />
          <div>
            <span>Member since</span>
            <strong>{formatDate(user!.createdAt, { month: 'long', year: 'numeric' })}</strong>
          </div>
        </div>
      </section>
      <div className="profile-tabs" aria-label="Profile sections">
        <button
          className={!security ? 'active' : ''}
          aria-pressed={!security}
          onClick={() => setParams({})}
        >
          <UserRound size={17} />
          Personal details
        </button>
        <button
          className={security ? 'active' : ''}
          aria-pressed={security}
          onClick={() => setParams({ section: 'security' })}
        >
          <KeyRound size={17} />
          Password & security
        </button>
      </div>
      <div className="profile-layout">
        <section className="card profile-form-card">
          {security ? (
            <PasswordSettings />
          ) : (
            <>
              <div className="card-heading">
                <div>
                  <h2>Personal information</h2>
                  <p>Keep your details up to date. Optional fields can be left blank.</p>
                </div>
                <span className="section-icon">
                  <UserRound size={20} />
                </span>
              </div>
              <form onSubmit={save} noValidate>
                <FormMessage error={error} success={success} />
                <fieldset disabled={pending}>
                  <div className="form-field">
                    <label htmlFor="profile-name">
                      Full name <span className="required-mark">*</span>
                    </label>
                    <input
                      id="profile-name"
                      autoComplete="name"
                      maxLength={80}
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        clear('name');
                      }}
                      aria-invalid={!!fields.name}
                      aria-describedby={fields.name ? 'profile-name-error' : undefined}
                      required
                    />
                    {fields.name && (
                      <span className="field-error" id="profile-name-error">
                        {fields.name}
                      </span>
                    )}
                  </div>
                  <div className="form-field">
                    <label htmlFor="profile-email">Email address</label>
                    <div className="readonly-input">
                      <Mail size={16} />
                      <input id="profile-email" type="email" value={user!.email} readOnly />
                      <LockKeyhole size={14} />
                    </div>
                    <span className="field-hint">
                      Your sign-in email. It stays the same when you edit your profile.
                    </span>
                  </div>
                  <div className="form-two-column">
                    <div className="form-field">
                      <label htmlFor="profile-dateOfBirth">
                        Date of birth <span className="optional-label">Optional</span>
                      </label>
                      <input
                        id="profile-dateOfBirth"
                        type="date"
                        onInput={(event) => {
                          setDateOfBirth(event.currentTarget.value);
                          clear('dateOfBirth');
                        }}
                        autoComplete="bday"
                        value={dateOfBirth}
                        max={new Date().toISOString().slice(0, 10)}
                        onChange={(e) => {
                          setDateOfBirth(e.target.value);
                          clear('dateOfBirth');
                        }}
                        aria-invalid={!!fields.dateOfBirth}
                        aria-describedby={fields.dateOfBirth ? 'profile-dob-error' : undefined}
                      />
                      {fields.dateOfBirth && (
                        <span className="field-error" id="profile-dob-error">
                          {fields.dateOfBirth}
                        </span>
                      )}
                    </div>
                    <div className="form-field">
                      <label htmlFor="profile-phone">
                        Phone number <span className="optional-label">Optional</span>
                      </label>
                      <input
                        id="profile-phone"
                        type="tel"
                        autoComplete="tel"
                        maxLength={24}
                        value={phone}
                        placeholder="Add a phone number"
                        onChange={(e) => {
                          setPhone(e.target.value);
                          clear('phone');
                        }}
                        aria-invalid={!!fields.phone}
                        aria-describedby={fields.phone ? 'profile-phone-error' : undefined}
                      />
                      {fields.phone && (
                        <span className="field-error" id="profile-phone-error">
                          {fields.phone}
                        </span>
                      )}
                    </div>
                  </div>
                </fieldset>
                <div className="profile-form-footer">
                  <span>
                    {dirty ? 'You have unsaved changes.' : 'Your details are up to date.'}
                  </span>
                  <div>
                    <button
                      className="button secondary"
                      type="button"
                      disabled={!dirty || pending}
                      onClick={() => {
                        setName(user!.name);
                        setPhone(user!.phone);
                        setDateOfBirth(user!.dateOfBirth);
                        setFields({});
                        setError('');
                        setSuccess('');
                      }}
                    >
                      Reset changes
                    </button>
                    <button className="button primary" type="submit" disabled={!dirty || pending}>
                      {pending ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />}
                      {pending ? 'Saving…' : 'Save changes'}
                    </button>
                  </div>
                </div>
              </form>
            </>
          )}
        </section>
        <aside className="profile-aside">
          <section className="card privacy-card">
            <span className="privacy-icon">
              <ShieldCheck size={25} />
            </span>
            <h3>Your history. Your space.</h3>
            <p>
              Your account has its own symptom history. You choose when to share a summary with your
              care team.
            </p>
            <Link className="text-button" to="/care-summary">
              <ClipboardList size={15} />
              View your care summary
            </Link>
          </section>
          <section className="card account-details-card">
            <h3>Account details</h3>
            <div>
              <span>Patient ID</span>
              <code>{user!.id}</code>
            </div>
            <div>
              <span>Times displayed in</span>
              <strong>
                {Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll('_', ' ')}
              </strong>
            </div>
            <div className="account-signout">
              <span>Finished for now?</span>
              <button className="button secondary" disabled={loggingOut} onClick={onLogout}>
                {loggingOut ? <LoaderCircle size={16} className="spin" /> : <LogOut size={16} />}
                {loggingOut ? 'Signing out…' : 'Sign out'}
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function PasswordSettings() {
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [pending, setPending] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setError('');
    setSuccess('');
    const parsed = changePasswordSchema.safeParse({ currentPassword, newPassword });
    const errors: Record<string, string> = {};
    if (!parsed.success)
      for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    if (newPassword !== confirmation) errors.confirmation = 'Your passwords don’t match.';
    setFields(errors);
    if (Object.keys(errors).length) {
      document.getElementById(`security-${Object.keys(errors)[0]}`)?.focus();
      return;
    }
    setPending(true);
    try {
      const result = await api.password({ currentPassword, newPassword });
      setSuccess(result.message);
      setCurrent('');
      setNew('');
      setConfirmation('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We couldn’t update your password.');
      if (reason instanceof RequestError) setFields(reason.fields);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <div className="card-heading">
        <div>
          <h2>Password & security</h2>
          <p>Update your password and keep access to your account in your hands.</p>
        </div>
        <span className="section-icon">
          <KeyRound size={20} />
        </span>
      </div>
      <form onSubmit={submit} noValidate>
        <FormMessage error={error} success={success} />
        <div className="security-info">
          <LockKeyhole size={18} />
          <p>
            Changing your password signs out your other sessions. You’ll stay signed in on this
            device.
          </p>
        </div>
        <fieldset disabled={pending}>
          {[
            {
              id: 'currentPassword',
              label: 'Current password',
              value: currentPassword,
              set: setCurrent,
            },
            { id: 'newPassword', label: 'New password', value: newPassword, set: setNew },
            {
              id: 'confirmation',
              label: 'Confirm new password',
              value: confirmation,
              set: setConfirmation,
            },
          ].map((field) => (
            <div className="form-field" key={field.id}>
              <label htmlFor={`security-${field.id}`}>{field.label}</label>
              <PasswordInput
                id={`security-${field.id}`}
                value={field.value}
                maxLength={128}
                autoComplete={field.id === 'currentPassword' ? 'current-password' : 'new-password'}
                onChange={(e) => {
                  field.set(e.target.value);
                  setFields((previous) => ({ ...previous, [field.id]: '' }));
                }}
                aria-invalid={!!fields[field.id]}
                aria-describedby={
                  fields[field.id]
                    ? `security-${field.id}-error`
                    : field.id === 'newPassword'
                      ? 'new-password-hint'
                      : undefined
                }
                required
              />
              {fields[field.id] ? (
                <span className="field-error" id={`security-${field.id}-error`}>
                  {fields[field.id]}
                </span>
              ) : (
                field.id === 'newPassword' && (
                  <span className="field-hint" id="new-password-hint">
                    Use at least 12 characters. A unique phrase works well.
                  </span>
                )
              )}
            </div>
          ))}
        </fieldset>
        <div className="profile-form-footer">
          <span>
            <ShieldCheck size={14} />
            Choose a password you don’t use elsewhere.
          </span>
          <button className="button primary" type="submit" disabled={pending}>
            {pending ? <LoaderCircle size={16} className="spin" /> : <KeyRound size={16} />}
            {pending ? 'Updating password…' : 'Update password'}
          </button>
        </div>
      </form>
    </>
  );
}
