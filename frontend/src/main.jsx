import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api } from './api.js';
import { AuthForm } from './components/AuthForm.jsx';
import { Dashboard } from './components/Dashboard.jsx';
import './styles.css';

function App() {
  const [session, setSession] = useState(undefined);
  const [message, setMessage] = useState('');
  const [startupError, setStartupError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api('/auth/session', { signal: controller.signal })
      .then(setSession)
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (error.status === 401) setSession(null);
        else setStartupError(error.message);
      });
    return () => controller.abort();
  }, [attempt]);

  const expired = useCallback(() => {
    setMessage('Your session ended. Log in to continue.');
    setSession(null);
  }, []);

  if (startupError) return <main className="page-width loading">
    <p role="alert">{startupError}</p>
    <button className="button secondary" onClick={() => {
      setStartupError('');
      setAttempt((current) => current + 1);
    }}>Retry</button>
  </main>;
  if (session === undefined) return <main className="page-width loading" role="status">Opening Sweety…</main>;
  if (!session) return <AuthForm sessionMessage={message} onLogin={(next) => { setMessage(''); setSession(next); }} />;
  return <Dashboard session={session} onExpired={expired} onLogout={() => setSession(null)} />;
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
