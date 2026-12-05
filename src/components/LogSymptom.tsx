import { useState, type FormEvent } from 'react';
import { Activity, AlertCircle, Check, LoaderCircle } from 'lucide-react';
import {
  createSymptomSchema,
  SYMPTOM_TYPES,
  type SymptomLog,
  type SymptomType,
} from '../../shared/symptoms';
import { api, RequestError } from '../lib/api';
import { severityLabel } from '../lib/format';
import { useAuth } from '../auth/AuthProvider';
import { Modal } from './Modal';

const datetimeLocal = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export function LogSymptom({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (log: SymptomLog) => void;
}) {
  const { user } = useAuth();
  const [symptom, setSymptom] = useState<SymptomType>('Headache');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState(4);
  const [timestamp, setTimestamp] = useState(datetimeLocal);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState('');
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setFailure('');
    const date = new Date(timestamp);
    const input = {
      patientId: user!.id,
      symptom,
      description,
      severity,
      timestamp: Number.isFinite(date.getTime()) ? date.toISOString() : '',
    };
    const parsed = createSymptomSchema.safeParse(input);
    const fields: Record<string, string> = {};
    if (!parsed.success)
      for (const issue of parsed.error.issues) fields[String(issue.path[0])] = issue.message;
    if (!timestamp || !Number.isFinite(date.getTime()))
      fields.timestamp = 'Choose a valid date and time.';
    else if (date.getTime() > Date.now() + 60_000)
      fields.timestamp = 'The time cannot be in the future.';
    setErrors(fields);
    if (Object.keys(fields).length) {
      document.getElementById(Object.keys(fields)[0])?.focus();
      return;
    }
    setPending(true);
    try {
      const result = await api.create(input);
      onSaved(result.data);
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : 'We couldn’t save this entry. Please try again.',
      );
      if (error instanceof RequestError) setErrors(error.fields);
    } finally {
      setPending(false);
    }
  }
  return (
    <Modal
      title="Log a symptom"
      subtitle="A small check-in. A clearer picture over time."
      onClose={() => {
        if (!pending) onClose();
      }}
    >
      <form className="symptom-form" onSubmit={submit} noValidate>
        {failure && (
          <div className="error-banner" role="alert">
            <AlertCircle size={18} />
            <span>{failure} Your entry is still here.</span>
          </div>
        )}
        <fieldset>
          <legend>What are you experiencing?</legend>
          <div className="symptom-options">
            {SYMPTOM_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                className={`symptom-option ${symptom === type ? 'selected' : ''}`}
                aria-pressed={symptom === type}
                onClick={() => setSymptom(type)}
              >
                {symptom === type && <Check size={14} />}
                {type}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="form-field">
          <label htmlFor="description">
            Tell us a little more <span className="required-mark">*</span>
          </label>
          <textarea
            id="description"
            data-autofocus
            placeholder="What does it feel like? When did you notice it?"
            rows={3}
            maxLength={1000}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setErrors((previous) => ({ ...previous, description: '' }));
            }}
            aria-invalid={!!errors.description}
            aria-describedby={errors.description ? 'description-error' : 'description-help'}
            required
          />
          <div className="field-bottom">
            {errors.description ? (
              <span id="description-error" className="field-error">
                {errors.description}
              </span>
            ) : (
              <span id="description-help">A few words are enough.</span>
            )}
            <span>{description.length}/1,000</span>
          </div>
        </div>
        <div className="form-field severity-field">
          <div className="severity-title">
            <label htmlFor="severity">How intense is it?</label>
            <span
              className={`severity-value ${severity <= 3 ? 'mild' : severity <= 6 ? 'moderate' : 'severe'}`}
            >
              {severity}
              <small>/10 · {severityLabel(severity)}</small>
            </span>
          </div>
          <input
            id="severity"
            type="range"
            min="1"
            max="10"
            step="1"
            value={severity}
            onChange={(e) => setSeverity(Number(e.target.value))}
            aria-valuetext={`${severity} out of 10, ${severityLabel(severity)}`}
            style={{ '--range-progress': `${((severity - 1) / 9) * 100}%` } as React.CSSProperties}
          />
          <div className="range-labels">
            <span>1 · Very mild</span>
            <span>10 · Most intense</span>
          </div>
        </div>
        <div className="form-field">
          <label htmlFor="timestamp">
            When did it happen? <span className="required-mark">*</span>
          </label>
          <input
            id="timestamp"
            type="datetime-local"
            value={timestamp}
            max={datetimeLocal()}
            onChange={(e) => setTimestamp(e.target.value)}
            required
            aria-invalid={!!errors.timestamp}
            aria-describedby={errors.timestamp ? 'timestamp-error' : 'timestamp-help'}
          />
          {errors.timestamp ? (
            <span id="timestamp-error" className="field-error">
              {errors.timestamp}
            </span>
          ) : (
            <span id="timestamp-help" className="field-hint">
              Your local time · {Intl.DateTimeFormat().resolvedOptions().timeZone}
            </span>
          )}
        </div>
        <div className="form-footer">
          <button type="button" className="button secondary" disabled={pending} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button primary" disabled={pending}>
            {pending ? <LoaderCircle className="spin" size={17} /> : <Activity size={17} />}
            {pending ? 'Saving entry…' : 'Save symptom'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
