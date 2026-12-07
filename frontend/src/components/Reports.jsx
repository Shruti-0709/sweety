import { Activity, ArrowDown, ArrowUp, CalendarRange, Hash } from 'lucide-react';
import { formatRange } from '../dates.js';

const metrics = [
  { key: 'highest', label: 'Highest', icon: ArrowUp },
  { key: 'lowest', label: 'Lowest', icon: ArrowDown },
  { key: 'average', label: 'Average', icon: Activity },
  { key: 'count', label: 'Readings', icon: Hash },
];

export function Metrics({ report, compact = false }) {
  return (
    <dl className={compact ? 'metrics compact' : 'metrics'}>
      {metrics.map(({ key, label, icon: Icon }) => {
        const value = report[key];
        return (
          <div className="metric" key={key}>
            <dt>{!compact && <span className="metric-icon"><Icon size={17} aria-hidden="true" /></span>}{label}</dt>
            <dd>{value === null ? '—' : key === 'average' ? value.toFixed(1) : value}
              {!compact && value !== null && key !== 'count' && <small>mg/dl</small>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function PeriodReport({ title, report }) {
  return (
    <article className="panel period">
      <div className="period-header">
        <span className="metric-icon"><CalendarRange size={17} aria-hidden="true" /></span>
        <div><h3>{title}</h3><p>{formatRange(report.start, report.end)}</p></div>
      </div>
      {report.count ? <Metrics report={report} compact /> : (
        <p className="period-empty">No readings for this period yet.</p>
      )}
    </article>
  );
}

export function MonthlyReports({ reports }) {
  return (
    <section className="monthly" aria-labelledby="monthly-heading">
      <div className="section-heading"><h2 id="monthly-heading">Monthly reports</h2><span>Values in mg/dl</span></div>
      <div className="period-grid">
        <PeriodReport title="Month-to-date" report={reports.monthToDate} />
        <PeriodReport title="Previous month" report={reports.monthly} />
      </div>
    </section>
  );
}
