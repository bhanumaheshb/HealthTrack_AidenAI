import {
  Activity,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Heart,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { SymptomLog, TrendDay } from '../../shared/symptoms';
import { average, lastDays, localDateKey, severityClass } from '../lib/format';
import { TrendChart } from '../components/TrendChart';
import { SymptomTable } from '../components/SymptomTable';
import { CheckInCard } from '../components/CheckInCard';

function StatCard({
  icon: Icon,
  title,
  value,
  suffix,
  children,
  color = 'teal',
}: {
  icon: LucideIcon;
  title: string;
  value: string;
  suffix?: string;
  children: React.ReactNode;
  color?: string;
}) {
  return (
    <div className="card stat-card">
      <div className="stat-top">
        <span>{title}</span>
        <span className={`stat-icon ${color}`}>
          <Icon size={18} strokeWidth={1.8} />
        </span>
      </div>
      <div className="stat-value">
        {value}
        {suffix && <span>{suffix}</span>}
      </div>
      <div className="stat-caption">{children}</div>
    </div>
  );
}

export function HealthDashboard({
  view,
  logs,
  trends,
  loaded,
  loading,
  onLog,
}: {
  view: 'overview' | 'history' | 'insights';
  logs: SymptomLog[];
  trends: TrendDay[];
  loaded: boolean;
  loading: boolean;
  onLog: () => void;
}) {
  const navigate = useNavigate();
  const recent = lastDays(logs, 30);
  const week = lastDays(logs, 7);
  const previousWeek = lastDays(logs, 7, 7);
  const avg = average(recent);
  const weekAvg = average(week);
  const previousAvg = average(previousWeek);
  const change = weekAvg !== null && previousAvg !== null ? weekAvg - previousAvg : null;
  const frequencies = recent.reduce<Record<string, number>>((acc, log) => {
    acc[log.symptom] = (acc[log.symptom] ?? 0) + 1;
    return acc;
  }, {});
  const common = Object.entries(frequencies).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  )[0];
  const loggedDays = new Set(recent.map((log) => localDateKey(log.timestamp))).size;
  const loggedToday = logs.some(
    (log) => localDateKey(log.timestamp) === localDateKey(new Date().toISOString()),
  );
  const hasData = loaded && recent.length > 0;
  return (
    <>
      <div className="section-meta">
        <h2>{view === 'history' ? 'YOUR RECORDS' : 'AT A GLANCE'}</h2>
        <span>
          <CalendarDays size={13} />
          Last 30 days
        </span>
      </div>
      <div
        className={`stats-grid ${loading && !loaded ? 'is-loading' : ''}`}
        aria-busy={loading && !loaded}
      >
        <StatCard
          title="Symptoms logged"
          value={loaded ? String(recent.length) : '—'}
          icon={ClipboardList}
        >
          <span className="caption-dot teal-dot" />
          {week.length} {week.length === 1 ? 'entry' : 'entries'} in the last 7 days
        </StatCard>
        <StatCard
          title="Average severity"
          value={avg === null ? '—' : avg.toFixed(1)}
          suffix={avg === null ? undefined : '/ 10'}
          icon={Activity}
          color="peach"
        >
          <span className="caption-dot peach-dot" />
          Across {recent.length} logged {recent.length === 1 ? 'entry' : 'entries'}
        </StatCard>
        <StatCard
          title="Most logged symptom"
          value={common?.[0] ?? '—'}
          icon={Heart}
          color="purple"
        >
          <span className="caption-dot purple-dot" />
          {common
            ? `${common[1]} ${common[1] === 1 ? 'entry' : 'entries'} in the last 30 days`
            : 'Your patterns will appear here'}
        </StatCard>
        <StatCard
          title="Days with entries"
          value={loaded ? String(loggedDays) : '—'}
          suffix="/ 30"
          icon={CalendarDays}
          color="blue"
        >
          <span className="caption-dot blue-dot" />
          {loggedDays ? 'Each check-in adds context' : 'Start with how you feel today'}
        </StatCard>
      </div>
      {view === 'history' ? (
        <SymptomTable
          key="full"
          full
          logs={logs}
          loading={loading && !loaded}
          onViewAll={() => navigate('/history')}
          onLog={() => onLog()}
        />
      ) : (
        <>
          <div className="chart-row">
            <TrendChart trends={trends} loading={loading && !loaded} />
            <CheckInCard loggedToday={loggedToday} onLog={() => onLog()} />
          </div>
          {view === 'insights' ? (
            <section className="card breakdown-card">
              <div className="card-heading">
                <div>
                  <h2>Patterns in your entries</h2>
                  <p>Symptom frequency and average severity over the last 30 days.</p>
                </div>
                <Sparkles size={20} className="muted-icon" />
              </div>
              {!hasData ? (
                <div className="table-empty">
                  <h3>More context, one entry at a time.</h3>
                  <p>Log a symptom to start exploring your patterns.</p>
                </div>
              ) : (
                <div className="breakdown-list">
                  {Object.entries(frequencies)
                    .sort((a, b) => b[1] - a[1])
                    .map(([symptom, count]) => {
                      const severity = average(recent.filter((log) => log.symptom === symptom))!;
                      return (
                        <div className="breakdown-item" key={symptom}>
                          <div className="breakdown-name">
                            <Activity size={17} />
                            <strong>{symptom}</strong>
                            <span>
                              {count} {count === 1 ? 'entry' : 'entries'}
                            </span>
                          </div>
                          <div className="frequency-track">
                            <span style={{ width: `${(count / recent.length) * 100}%` }} />
                          </div>
                          <span className={`breakdown-severity ${severityClass(severity)}`}>
                            {severity.toFixed(1)}
                            <small> / 10 avg.</small>
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}
              <div className="insight-note">
                <ShieldCheck size={17} />
                <span>
                  These are observations from your entries, not a diagnosis. Logging frequency can
                  affect these patterns.
                </span>
              </div>
            </section>
          ) : (
            <>
              <div className="insight-strip">
                <span className="insight-icon">
                  <Sparkles size={18} />
                </span>
                <div>
                  <strong>
                    {change !== null && change < 0
                      ? 'A little lighter this week.'
                      : 'Your observations matter.'}
                  </strong>
                  <span>
                    {change !== null && change < 0
                      ? `Your average logged severity is ${Math.abs(change).toFixed(1)} points lower than the previous 7 days. Keep sharing how you feel.`
                      : 'Regular check-ins help you and your care team see changes over time.'}
                  </span>
                </div>
                <button className="text-button" onClick={() => navigate('/insights')}>
                  Explore insights
                  <ChevronRight size={16} />
                </button>
              </div>
              <SymptomTable
                key="recent"
                logs={logs}
                loading={loading && !loaded}
                onViewAll={() => navigate('/history')}
                onLog={() => onLog()}
              />
            </>
          )}
        </>
      )}
    </>
  );
}
