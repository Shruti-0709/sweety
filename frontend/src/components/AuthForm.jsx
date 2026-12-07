import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api } from '../api.js';
import { Brand } from './Brand.jsx';

export function AuthForm({ onLogin, sessionMessage }) {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (register) {
        await api('/auth/register', { method: 'POST', body });
        form.reset();
        setRegister(false);
        setMessage('Your account is ready. Log in to begin.');
      } else {
        onLogin(await api('/auth/login', { method: 'POST', body }));
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  function switchMode() {
    setRegister(!register);
    setError('');
    setMessage('');
  }

  return (
    <main className="auth-layout">
      <section className="auth-intro">
        <Brand />
        <div>
          <h1>Blood glucose tracking</h1>
          <p>Log your readings throughout the day and review your daily and monthly reports.</p>
        </div>
      </section>
      <div className="auth-content">
        <section className="panel auth-panel">
          <h2>{register ? 'Create an account' : 'Log in to Sweety'}</h2>
          <form onSubmit={submit}>
            {register && <label>Name<input name="name" autoComplete="name" required maxLength={100} /></label>}
            <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254}
              value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <label>Password<input key={register ? 'new' : 'current'} name="password" type="password"
              autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 8 : undefined} /></label>
            {register && <p className="hint">Use at least 8 characters.</p>}
            {error && <p className="notice error" role="alert">{error}</p>}
            {(message || sessionMessage) && <p className="notice" role="status">{message || sessionMessage}</p>}
            <button className="button primary auth-submit" disabled={busy}>
              {busy ? 'Please wait…' : register ? 'Sign up' : 'Log in'} <ArrowRight size={17} aria-hidden="true" />
            </button>
          </form>
          <p className="auth-switch">{register ? 'Already have an account?' : 'New to Sweety?'}{' '}
            <button className="text-button" type="button" onClick={switchMode} disabled={busy}>
              {register ? 'Log in' : 'Sign up'}
            </button>
          </p>
        </section>
      </div>
    </main>
  );
}
