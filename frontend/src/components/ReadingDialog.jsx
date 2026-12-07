import { useEffect, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { slots } from './slots.js';
import { minimumDate } from '../dates.js';

export function ReadingDialog({ reading, today, onClose, onSave, onDelete }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  async function perform(action) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    if (busy || confirmDelete) return;
    const data = new FormData(event.currentTarget);
    const value = data.get('value').trim();
    perform(() => onSave({
      date: data.get('date'),
      slot: Number(data.get('slot')),
      value: value === '' ? null : /^\d+$/.test(value) ? Number(value) : value,
    }));
  }

  return (
    <dialog ref={dialog} aria-labelledby="dialog-title" onCancel={(event) => {
      event.preventDefault();
      if (!busy) onClose();
    }}>
      <div className="dialog-heading">
        <h2 id="dialog-title">{reading.id ? 'Edit reading' : 'Add reading'}</h2>
        <button className="icon-button" type="button" aria-label="Close" disabled={busy} onClick={onClose}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={busy || confirmDelete}>
        <label>Date<input name="date" type="date" defaultValue={reading.date} min={minimumDate} max={today} required /></label>
        <label>Time slot<select name="slot" defaultValue={reading.slot}>
          {slots.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select></label>
        <label>Glucose value (mg/dl)<input name="value" inputMode="numeric" defaultValue={reading.value ?? ''}
          required aria-describedby="value-hint" /></label>
        <p id="value-hint" className="hint">Enter a whole number from 40 to 600.</p>
        </fieldset>
        {error && <p className="notice error" role="alert">{error}</p>}
        {confirmDelete && <p className="notice" role="status">Delete this reading from your log?</p>}
        <div className="dialog-actions">
          {reading.id && !confirmDelete && <button type="button" className="text-button danger"
            disabled={busy} onClick={() => setConfirmDelete(true)}><Trash2 size={16} aria-hidden="true" /> Delete</button>}
          {confirmDelete ? (
            <>
              <button type="button" className="button secondary" disabled={busy} onClick={() => setConfirmDelete(false)}>Keep reading</button>
              <button type="button" className="button delete" disabled={busy} onClick={() => perform(onDelete)}>
                {busy ? 'Deleting…' : 'Delete reading'}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="button secondary" disabled={busy} onClick={onClose}>Cancel</button>
              <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save reading'}</button>
            </>
          )}
        </div>
      </form>
    </dialog>
  );
}
