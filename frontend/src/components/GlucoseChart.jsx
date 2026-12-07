import {
  CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { formatDate, formatRange } from '../dates.js';
import { slots } from './slots.js';

function ReadingTooltip({ active, payload }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="chart-tooltip">
      <strong>{point.value} mg/dl</strong>
      <span>{formatDate(point.date)} · {slots[point.slot - 1].name}</span>
    </div>
  );
}

export default function GlucoseChart({ report, readings }) {
  const lastDay = Number(report.end.slice(-2));
  const ticks = [...new Set([1, ...[5, 10, 15, 20, 25, 30].filter((day) => day < lastDay), lastDay])];
  const points = readings.map((reading) => ({
    ...reading, position: Number(reading.date.slice(-2)) + (reading.slot - 1) / 4,
  }));

  return (
    <section className="panel chart-panel" aria-labelledby="chart-heading">
      <div className="section-heading">
        <h2 id="chart-heading">Glucose trend</h2>
        <span>{formatRange(report.start, report.end)}</span>
      </div>
      {points.length ? (
        <>
          <p className="chart-caption">Glucose (mg/dl) by day of the month</p>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={points} margin={{ top: 10, right: 12, bottom: 2, left: 0 }}
                aria-label="Month-to-date blood glucose readings">
                <CartesianGrid stroke="#dce5f2" vertical={false} />
                <XAxis type="number" dataKey="position" domain={[1, lastDay + 0.8]} ticks={ticks}
                  tick={{ fontSize: 12, fill: '#51617a' }} tickLine={false} />
                <YAxis width={42} domain={['auto', 'auto']} allowDecimals={false}
                  tick={{ fontSize: 12, fill: '#51617a' }} tickLine={false} />
                <Tooltip content={<ReadingTooltip />} />
                <Line dataKey="value" stroke="#2457c3" strokeWidth={2} dot={{ r: 3 }}
                  activeDot={{ r: 5 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : <p className="period-empty">No readings for this month yet.</p>}
    </section>
  );
}
