import { useState } from 'react';
import {
  Activity,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { SYMPTOM_TYPES, type SymptomLog } from '../../shared/symptoms';
import { formatDate, formatTime, severityClass, severityLabel } from '../lib/format';

const COLORS: Record<string, string> = {
  Headache: 'purple',
  Fatigue: 'amber',
  Nausea: 'green',
  'Body pain': 'blue',
  Dizziness: 'pink',
  Other: 'gray',
};
export function SymptomTable({
  logs,
  loading,
  full = false,
  onViewAll,
  onLog,
}: {
  logs: SymptomLog[];
  loading: boolean;
  full?: boolean;
  onViewAll: () => void;
  onLog: () => void;
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All symptoms');
  const [page, setPage] = useState(0);
  const filtered = logs.filter(
    (log) =>
      (filter === 'All symptoms' || log.symptom === filter) &&
      `${log.symptom} ${log.description}`.toLowerCase().includes(search.toLowerCase()),
  );
  const pageSize = 8;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const visible = full
    ? filtered.slice(safePage * pageSize, (safePage + 1) * pageSize)
    : filtered.slice(-5);
  return (
    <section className="card history-card" aria-labelledby="history-title">
      <div className="card-heading">
        <div>
          <h2 id="history-title">
            {full ? 'Your symptom history' : 'Recent symptom logs'}
            <span className="count-badge">{logs.length}</span>
          </h2>
          <p>Every entry adds to your health story.</p>
        </div>
        {!full && (
          <button className="text-button" onClick={onViewAll}>
            View all entries <ChevronRight size={16} />
          </button>
        )}
      </div>
      {full && (
        <div className="table-toolbar">
          <div className="search-field">
            <Search size={17} />
            <input
              aria-label="Search symptoms or notes"
              placeholder="Search symptoms or notes…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
            {search && (
              <button
                className="icon-button small"
                aria-label="Clear search"
                onClick={() => setSearch('')}
              >
                <X size={15} />
              </button>
            )}
          </div>
          <div className="filter-select">
            <SlidersHorizontal size={16} />
            <select
              aria-label="Filter by symptom"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(0);
              }}
            >
              <option>All symptoms</option>
              {SYMPTOM_TYPES.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </div>
        </div>
      )}
      <p className="mobile-table-hint">
        Swipe the table to see the full record, including your notes.
      </p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">
                Date & time <ArrowDown size={12} />
              </th>
              <th scope="col">Symptom</th>
              <th scope="col">Severity</th>
              <th scope="col">Your notes</th>
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 4 }, (_, index) => (
                  <tr key={index} aria-hidden="true">
                    <td colSpan={4}>
                      <div className="table-skeleton skeleton" />
                    </td>
                  </tr>
                ))
              : visible.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <span className="table-date">
                        {formatDate(log.timestamp, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                      <span className="table-time">{formatTime(log.timestamp)}</span>
                    </td>
                    <td>
                      <span className="symptom-cell">
                        <span className={`symptom-icon ${COLORS[log.symptom]}`}>
                          <Activity size={16} />
                        </span>
                        {log.symptom}
                      </span>
                    </td>
                    <td>
                      <span className={`severity-pill ${severityClass(log.severity)}`}>
                        <span className="severity-dot" />
                        {severityLabel(log.severity)}
                        <span className="severity-number">
                          {log.severity}
                          <small>/10</small>
                        </span>
                      </span>
                    </td>
                    <td className="note-cell">{log.description}</td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {!loading && !visible.length && (
        <div className="table-empty">
          <div className="empty-icon">
            <Activity size={24} />
          </div>
          <h3>
            {logs.length ? 'No entries match your search' : 'Your first step to a clearer picture'}
          </h3>
          <p>
            {logs.length
              ? 'Try another symptom or a different search.'
              : 'Start with how you’re feeling. Even a small detail can help.'}
          </p>
          <button
            className="button secondary"
            onClick={
              logs.length
                ? () => {
                    setSearch('');
                    setFilter('All symptoms');
                  }
                : onLog
            }
          >
            {logs.length ? 'Clear filters' : 'Log your first symptom'}
          </button>
        </div>
      )}
      <div className="table-footer">
        <span>
          {full
            ? `${filtered.length ? safePage * pageSize + 1 : 0}–${Math.min((safePage + 1) * pageSize, filtered.length)} of ${filtered.length} entries`
            : `Showing ${Math.min(5, logs.length)} recent ${logs.length === 1 ? 'entry' : 'entries'}`}
          <span className="footer-divider">·</span>Oldest to newest
        </span>
        {full && pageCount > 1 ? (
          <div className="pagination">
            <button
              className="icon-button small"
              aria-label="Previous page"
              disabled={safePage === 0}
              onClick={() => setPage(safePage - 1)}
            >
              <ChevronLeft size={17} />
            </button>
            <span>
              Page {safePage + 1} of {pageCount}
            </span>
            <button
              className="icon-button small"
              aria-label="Next page"
              disabled={safePage === pageCount - 1}
              onClick={() => setPage(safePage + 1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        ) : (
          <span className="timezone-note">Times shown in your local timezone</span>
        )}
      </div>
    </section>
  );
}
