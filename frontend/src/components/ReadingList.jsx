import { Pencil, Plus } from 'lucide-react';
import { slots } from './slots.js';

export function ReadingList({ readings, onEdit, onAdd }) {
  const bySlot = new Map(readings.map((reading) => [reading.slot, reading]));

  return (
    <section className="panel reading-panel" aria-labelledby="readings-heading">
      <div className="reading-header">
        <div>
          <h2 id="readings-heading">Daily readings</h2>
          <p>{readings.length ? 'One reading per time slot.' : onAdd ? 'No readings yet. Choose a slot to add one.' : 'No readings for this date.'}</p>
        </div>
        <span className="reading-count">{readings.length} of 4 logged</span>
      </div>
      <ul className="reading-list">
        {slots.map(({ id, name, icon: Icon }) => {
          const reading = bySlot.get(id);
          return (
            <li key={id}>
              <span className="slot-icon"><Icon size={18} aria-hidden="true" /></span>
              <span className="slot-name">{name}</span>
              {reading ? (
                <><span className="reading-value">{reading.value} <span>mg/dl</span></span>
                  {onEdit && <button type="button" className="icon-button" onClick={() => onEdit(reading)}
                    aria-label={`Edit ${name} reading`}><Pencil size={16} aria-hidden="true" /></button>}</>
              ) : onAdd ? (
                <button type="button" className="text-button add-slot" onClick={() => onAdd(id)}
                  aria-label={`Add ${name} reading`}><Plus size={16} aria-hidden="true" /> Add</button>
              ) : <span className="hint">—</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
