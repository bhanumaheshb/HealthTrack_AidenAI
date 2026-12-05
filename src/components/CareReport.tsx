import { Download, Printer, ClipboardList, CalendarDays } from 'lucide-react';
import { DEMO_PATIENT_ID, type SymptomLog } from '../../shared/symptoms';
import {
  average,
  downloadCsv,
  formatDate,
  formatTime,
  lastDays,
  severityLabel,
} from '../lib/format';
import { Modal } from './Modal';
import type { User } from '../../shared/auth';

export function CareReport({
  logs,
  onClose,
  user,
  embedded = false,
}: {
  logs: SymptomLog[];
  user: User;
  onClose: () => void;
  embedded?: boolean;
}) {
  const recent = lastDays(logs, 30);
  const avg = average(recent);
  const content = (
    <>
      <div className="care-report">
        <div className="report-identification">
          <div className="report-logo">
            <ClipboardList size={22} />
            <div>
              <strong>HealthTrack</strong>
              <span>Patient-reported symptom summary</span>
            </div>
          </div>
          <span className="demo-badge">
            {[DEMO_PATIENT_ID, 'patient-demo-001'].includes(user.id)
              ? 'Fictional demo patient'
              : 'Patient-reported'}
          </span>
        </div>
        <div className="report-patient">
          <strong>{user.name}</strong>
          <span>Patient ID: {user.id}</span>
          <span>
            <CalendarDays size={14} />
            Generated {formatDate(new Date().toISOString())}
          </span>
        </div>
        <div className="report-stats">
          <div>
            <span>Period</span>
            <strong>Last 30 days</strong>
          </div>
          <div>
            <span>Symptoms logged</span>
            <strong>{recent.length}</strong>
          </div>
          <div>
            <span>Average severity</span>
            <strong>{avg === null ? '—' : `${avg.toFixed(1)} / 10`}</strong>
          </div>
        </div>
        <h3>Recorded symptoms</h3>
        <p className="mobile-table-hint">
          Swipe the table to see the full record, including your notes.
        </p>
        <div className="report-table-wrap">
          <table className="report-table">
            <thead>
              <tr>
                <th>Date & time</th>
                <th>Symptom</th>
                <th>Severity</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((log) => (
                <tr key={log.id}>
                  <td>
                    {formatDate(log.timestamp)}
                    <br />
                    <small>{formatTime(log.timestamp)}</small>
                  </td>
                  <td>{log.symptom}</td>
                  <td>
                    {log.severity}/10
                    <br />
                    <small>{severityLabel(log.severity)}</small>
                  </td>
                  <td>{log.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!recent.length && (
            <p className="report-empty">No symptoms were logged during this period.</p>
          )}
        </div>
        <p className="report-disclaimer">
          Self-reported observations only. Missing days do not indicate an absence of symptoms. This
          summary does not provide a diagnosis. Times use{' '}
          {Intl.DateTimeFormat().resolvedOptions().timeZone}.
        </p>
      </div>
      <div className="form-footer report-actions">
        <button
          className="button secondary"
          disabled={!recent.length}
          onClick={() => downloadCsv(recent)}
        >
          <Download size={16} />
          Download CSV
        </button>
        <button className="button primary" onClick={() => window.print()}>
          <Printer size={16} />
          Print summary
        </button>
      </div>
    </>
  );
  return embedded ? (
    <section className="card care-summary-card">{content}</section>
  ) : (
    <Modal
      wide
      title="Your care summary"
      subtitle="A conversation starter for your next appointment."
      onClose={onClose}
    >
      {content}
    </Modal>
  );
}
