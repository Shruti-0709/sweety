import { lazy, Suspense, useEffect, useState } from 'react';
import { CalendarDays, LogOut, Plus } from 'lucide-react';
import { api } from '../api.js';
import { formatDate, minimumDate, previousDay } from '../dates.js';
import { Brand } from './Brand.jsx';
import { Metrics, MonthlyReports } from './Reports.jsx';
import { ReadingList } from './ReadingList.jsx';
import { ReadingDialog } from './ReadingDialog.jsx';
import { slots } from './slots.js';

const GlucoseChart = lazy(() => import('./GlucoseChart.jsx'));

export function Dashboard({ session, onLogout, onExpired }) {
  const { user, today } = session;
  const doctor = user.role === 'doctor';
  const [roster, setRoster] = useState(null);
  const [rosterAttempt, setRosterAttempt] = useState(0);
  const [patientId, setPatientId] = useState('');
  const reportPath = doctor ? (patientId ? `/doctor/patients/${patientId}/reports` : null) : '/reports';
  const [date, setDate] = useState(today);
  const [response, setResponse] = useState(null);
  const [revision, setRevision] = useState(0);
  const [draft, setDraft] = useState(null);
  const [notice, setNotice] = useState('');
  const [logoutError, setLogoutError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const current = response?.date === date && response.revision === revision && response.path === reportPath;
  const reports = current ? response.reports : null;
  const reportError = current ? response.error : '';

  useEffect(() => {
    if (!doctor) return;
    const controller = new AbortController();
    api('/doctor/patients', { signal: controller.signal })
      .then((patients) => {
        if (controller.signal.aborted) return;
        setRoster({ patients });
        setPatientId((id) => patients.some((patient) => String(patient.id) === id)
          ? id : String(patients[0]?.id ?? ''));
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (error.status === 401) onExpired();
        else setRoster({ error: error.message });
      });
    return () => controller.abort();
  }, [doctor, rosterAttempt, onExpired]);

  function refreshPatients() {
    setRoster(null);
    setPatientId('');
    setRosterAttempt((attempt) => attempt + 1);
  }

  useEffect(() => {
    if (!reportPath) return;
    const controller = new AbortController();
    api(`${reportPath}?date=${date}`, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setResponse({ date, revision, path: reportPath, reports: result });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (error.status === 401) onExpired();
        else setResponse({ date, revision, path: reportPath, error: error.message, status: error.status });
      });
    return () => controller.abort();
  }, [date, revision, reportPath, onExpired]);

  function chooseDate(next) {
    if (next.length === 10 && next >= minimumDate && next <= today) {
      setNotice('');
      setDate(next);
    }
  }

  function add(slot) {
    const occupied = new Set(reports?.daily.readings.map((reading) => reading.slot));
    setDraft({ date, slot: slot ?? slots.find(({ id }) => !occupied.has(id))?.id ?? 1 });
  }

  async function changeReading(path, method, body, message) {
    try {
      await api(path, { method, body });
      if (body) setDate(body.date);
      setRevision((current) => current + 1);
      setDraft(null);
      setNotice(message);
    } catch (error) {
      if (error.status === 401) onExpired();
      throw error;
    }
  }

  async function logout() {
    setLoggingOut(true);
    setLogoutError('');
    try {
      await api('/auth/logout', { method: 'POST' });
      onLogout();
    } catch (error) {
      setLogoutError(error.message);
      setLoggingOut(false);
    }
  }

  return (
    <>
      <header className="topbar">
        <div className="page-width topbar-inner">
          <Brand />
          <div className="account">
            <span className="account-avatar" aria-hidden="true">{Array.from(user.name)[0].toUpperCase()}</span>
            <span className="account-name" title={user.name}>{user.name}</span>
            <button type="button" className="button secondary logout" onClick={logout} disabled={loggingOut}>
              <LogOut size={16} aria-hidden="true" /> Log out
            </button>
          </div>
        </div>
      </header>
      <main className="page-width dashboard">
        <div className="page-heading">
          <div>
            <h1>{doctor ? 'Patient reports' : 'Glucose dashboard'}</h1>
            <p>{doctor ? 'Review the glucose reports of your assigned patients.' : 'Track your readings and review your daily and monthly reports.'}</p>
          </div>
          {!doctor && <button type="button" className="button primary" onClick={() => add()}
            disabled={!reports || reports.daily.count === 4}
            title={reports?.daily.count === 4 ? 'You can add only 4 readings per day.' : undefined}>
            <Plus size={20} aria-hidden="true" /> Add reading
          </button>}
        </div>
        {logoutError && <p className="notice error" role="alert">{logoutError}</p>}
        {doctor && !roster && <p className="loading" role="status">Loading assigned patients…</p>}
        {roster?.error && <p className="notice error" role="alert">{roster.error}{' '}
          <button className="text-button" onClick={refreshPatients}>Retry</button>
        </p>}
        {roster?.patients?.length === 0 && <p className="notice">No patients have been assigned to you yet.</p>}
        {reportPath && <div className="date-toolbar">
          {doctor && <label className="date-label">
            <span>Patient</span>
            <select value={patientId} onChange={(event) => {
              setPatientId(event.target.value);
              setRevision((current) => current + 1);
            }}>
              {roster.patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}
            </select>
          </label>}
          <label className="date-label"><CalendarDays size={18} aria-hidden="true" />
            <span>Report date</span>
            <input type="date" value={date} min={minimumDate} max={today} onChange={(event) => chooseDate(event.target.value)} />
          </label>
          <div className="date-shortcuts">
            <button className={date === today ? 'selected' : ''} onClick={() => chooseDate(today)}
              aria-pressed={date === today}>Today</button>
            <button className={date === previousDay(today) ? 'selected' : ''} onClick={() => chooseDate(previousDay(today))}
              aria-pressed={date === previousDay(today)}>Yesterday</button>
          </div>
        </div>}
        {notice && <p className="notice" role="status">{notice}</p>}
        {reportError && <p className="notice error" role="alert">{reportError}{' '}
          <button className="text-button" onClick={response.status === 404 && doctor
            ? refreshPatients : () => setRevision((current) => current + 1)}>
            {response.status === 404 && doctor ? 'Refresh assigned patients' : 'Retry'}
          </button>
        </p>}
        {reportPath && !reports && !reportError && <p className="loading" role="status">Loading reports…</p>}
        {reports && (
          <>
            <section className="daily" aria-labelledby="daily-heading">
              <div className="section-heading"><h2 id="daily-heading">Daily report</h2><span>{formatDate(date)}</span></div>
              <Metrics report={reports.daily} />
              <ReadingList readings={reports.daily.readings}
                onEdit={doctor ? undefined : setDraft} onAdd={doctor ? undefined : add} />
            </section>
            <MonthlyReports reports={reports} />
            <Suspense fallback={<p className="loading" role="status">Loading glucose trend…</p>}>
              <GlucoseChart report={reports.monthToDate} readings={reports.monthReadings} />
            </Suspense>
          </>
        )}
      </main>
      {draft && <ReadingDialog reading={draft} today={today} onClose={() => setDraft(null)}
        onSave={(body) => draft.id
          ? changeReading(`/readings/${draft.id}`, 'PUT', body, 'Reading updated.')
          : changeReading('/readings', 'POST', body, 'Reading added.')}
        onDelete={() => changeReading(`/readings/${draft.id}`, 'DELETE', undefined, 'Reading deleted.')} />}
    </>
  );
}
