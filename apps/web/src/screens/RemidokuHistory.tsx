import { useState } from 'react';
import { previousDay } from '../dia/daily';
import { dailySpec } from '../remidoku/modes';
import type { RemidokuStore } from '../remidoku/desat';

interface Props {
  today: string;
  day: string;
  store: RemidokuStore;
  onExport(): void;
  choose(day: string): void;
}

export function RemidokuHistory({ today, day, store, choose, onExport }: Props) {
  const [offset, setOffset] = useState(0);
  const [year, month] = today.split('-').map(Number);
  const end = new Date(Date.UTC(year, month - offset, 0));
  const last = offset ? end.toISOString().slice(0, 10) : today;
  const dates = [];
  for (let d = last; d.slice(0, 7) === last.slice(0, 7); d = previousDay(d)) dates.push(d);
  return (
    <details className="rd-history">
      <summary>Historial</summary>
      <button type="button" className="secondary rd-export" onClick={onExport}>Exporta l’historial (JSON)</button>
      <div className="rd-month">
        <button type="button" aria-label="Mes anterior" onClick={() => setOffset(offset + 1)}>‹</button>
        <strong>{end.toLocaleDateString('ca', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</strong>
        <button type="button" aria-label="Mes següent" disabled={!offset} onClick={() => setOffset(offset - 1)}>›</button>
      </div>
      <div className="rd-dates">
        {dates.map(d => (
          <button type="button" key={d} aria-current={day === d ? 'date' : undefined}
            onClick={e => { e.currentTarget.closest('details')!.open = false; choose(d); }}>
            {d === today ? 'Avui' : dailySpec(d).label}
            <span>{store.daily[d] || store.archive[d] ? '✓ Fet' : d === day || store.games[d] ? 'En curs' : 'Juga'}</span>
          </button>
        ))}
      </div>
    </details>
  );
}
