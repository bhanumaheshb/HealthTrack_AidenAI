import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartNoAxesCombined } from 'lucide-react';
import type { TrendDay } from '../../shared/symptoms';
import { formatDate } from '../lib/format';

type ChartPoint = TrendDay & { day: number };
function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartPoint }>;
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point || point.averageSeverity === null) return null;
  return (
    <div className="chart-tooltip">
      <strong>{formatDate(`${point.date}T12:00:00`, { month: 'short', day: 'numeric' })}</strong>
      <span>
        Average severity <b>{point.averageSeverity.toFixed(1)} / 10</b>
      </span>
      <small>
        {point.count} {point.count === 1 ? 'entry' : 'entries'} logged
      </small>
    </div>
  );
}
export function TrendChart({ trends, loading }: { trends: TrendDay[]; loading: boolean }) {
  const [period, setPeriod] = useState<7 | 30>(30);
  const data = trends
    .slice(-period)
    .map((day) => ({ ...day, day: new Date(`${day.date}T12:00:00`).getTime() }));
  const hasData = data.some((day) => day.count);
  return (
    <section className="card trends-card" aria-labelledby="trends-title">
      <div className="card-heading">
        <div>
          <h2 id="trends-title">Symptom trends</h2>
          <p>A little perspective on how you’ve been feeling.</p>
        </div>
        <div className="segmented" aria-label="Chart time range">
          {([7, 30] as const).map((days) => (
            <button
              key={days}
              className={period === days ? 'active' : ''}
              onClick={() => setPeriod(days)}
              aria-pressed={period === days}
            >
              {days} days
            </button>
          ))}
        </div>
      </div>
      <div className="chart-legend">
        <span className="legend-dot" />
        Average daily severity <span className="chart-scale">Scale of 1–10</span>
      </div>
      <div
        className="chart-container"
        aria-label={`Average daily symptom severity over the last ${period} days`}
      >
        {loading ? (
          <div className="chart-skeleton skeleton" />
        ) : !hasData ? (
          <div className="chart-empty">
            <ChartNoAxesCombined size={32} />
            <strong>Your story starts with one entry.</strong>
            <span>Log a symptom to see your trends here.</span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart
              data={data}
              margin={{ top: 12, right: 12, left: -29, bottom: 0 }}
              accessibilityLayer
            >
              <defs>
                <linearGradient id="severity-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b76e7" stopOpacity={0.18} />
                  <stop offset="100%" stopColor="#3b76e7" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#e4eaf3" strokeDasharray="4 5" vertical={false} />
              <XAxis
                dataKey="day"
                type="number"
                domain={['dataMin', 'dataMax']}
                ticks={data
                  .filter(
                    (_, index) =>
                      index % (period === 30 ? 6 : 2) === 0 || index === data.length - 1,
                  )
                  .map((point) => point.day)}
                tickFormatter={(value) =>
                  formatDate(new Date(value).toISOString(), { month: 'short', day: 'numeric' })
                }
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#647696', fontSize: 12 }}
                tickMargin={14}
                minTickGap={12}
              />
              <YAxis
                domain={[0, 10]}
                ticks={[0, 2, 4, 6, 8, 10]}
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#647696', fontSize: 12 }}
              />
              <Tooltip
                content={<ChartTooltip />}
                cursor={{ stroke: '#9aa2af', strokeDasharray: '3 3' }}
              />
              <Area
                type="linear"
                dataKey="averageSeverity"
                stroke="#3b76e7"
                strokeWidth={2.5}
                fill="url(#severity-fill)"
                connectNulls
                dot={{ r: 3.5, fill: '#fff', stroke: '#3b76e7', strokeWidth: 2 }}
                activeDot={{ r: 5, stroke: '#fff', strokeWidth: 3 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
      <div className="chart-footnote">
        <span className="small-line" />
        Line connects logged days. Days without entries are not scored.
      </div>
    </section>
  );
}
