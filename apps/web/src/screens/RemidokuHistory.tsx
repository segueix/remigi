import { useState } from 'react';
import { previousDay } from '../dia/daily';
import { dailySpec } from '../remidoku/modes';
import type { HistoryFormat } from '../remidoku/analysis';
import type { RemidokuStore } from '../remidoku/desat';

type ExportAction = (format: HistoryFormat) => void;

interface Props {
  today: string;
  day: string;
  store: RemidokuStore;
  onExport?: ExportAction;
  choose(day: string): void;
}

function RemidokuExport({ onExport }: { onExport: ExportAction }) {
  const [failed, setFailed] = useState(false);
  const download = (format: HistoryFormat) => {
    try {
      onExport(format);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };
  return (
    <div className="rd-export" role="group" aria-label="Exporta l’historial d’aquest dispositiu">
      <span>Exporta l’historial</span>
      <button type="button" className="secondary" aria-label="Exporta l’historial (CSV)"
        title="Resum per a un full de càlcul" onClick={() => download('csv')}>CSV</button>
      <button type="button" className="secondary" aria-label="Exporta l’historial (JSON)"
        title="Resultats i detall de les jugades" onClick={() => download('json')}>JSON</button>
      {failed && <span role="alert">No s’ha pogut descarregar el fitxer. Torna-ho a provar.</span>}
    </div>
  );
}

export function RemidokuHistory({ today, day, store, choose, onExport }: Props) {
  const [offset, setOffset] = useState(0);
  const [year, month] = today.split('-').map(Number);
  const end = new Date(Date.UTC(year, month - offset, 0));
  const last = offset ? end.toISOString().slice(0, 10) : today;
  const dates = [];
  for (let d = last; d.slice(0, 7) === last.slice(0, 7); d = previousDay(d)) dates.push(d);
  return (
    <div className="rd-history">
      <div className="rd-month">
        <button type="button" aria-label="Mes anterior" onClick={() => setOffset(offset + 1)}>‹</button>
        <strong>{end.toLocaleDateString('ca', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</strong>
        <button type="button" aria-label="Mes següent" disabled={!offset} onClick={() => setOffset(offset - 1)}>›</button>
      </div>
      <div className="rd-dates">
        {dates.map(d => (
          <button type="button" key={d} aria-current={day === d ? 'date' : undefined}
            onClick={() => choose(d)}>
            {d === today ? 'Avui' : dailySpec(d).label}
            <span>{store.daily[d] || store.archive[d] ? '✓ Fet' : d === day || store.games[d] ? 'En curs' : 'Juga'}</span>
          </button>
        ))}
      </div>
      {onExport && <>
        <RemidokuExport onExport={onExport} />
        <p>El CSV resumeix les partides d’aquest dispositiu. El JSON també inclou les jugades de les últimes 100 sessions. S’exporten tots els mesos.</p>
      </>}
    </div>
  );
}
