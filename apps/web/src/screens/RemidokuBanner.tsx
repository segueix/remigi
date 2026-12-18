import { createContext, useContext, useMemo } from 'react';
import { ArrowIcon, RankingIcon } from '../components/icons';
import { dailySummary } from '../remidoku/diari';
import type { ResultSection } from '../components/ResultWindow';
import './RemidokuBanner.css';

const reptes = {
  doku: ['RemiDoku', 'Completa el tauler'],
  glific: ['RemiGlífic', 'Troba la parella'],
  codi: ['RemiCodi', 'Desxifra el codi'],
  crack: ['RemiCrack del dia', 'Encadena línies'],
} as const;
type Mode = keyof typeof reptes;

function Miniatura({ mode }: { mode: Mode }) {
  const values = {
    doku: ['1', '2', '3', '1', '2', '3', '1', '2', '3'],
    glific: ['7', '?', '7'],
    codi: ['2', '1', '3', '2'],
    crack: ['1', '2', '1', '3', '3', '3', '2', '1', '2'],
  }[mode];
  const colors = {
    doku: ['blue', 'blue', 'blue', 'red', 'red', 'red', 'orange', 'orange', 'orange'],
    glific: ['blue', 'black', 'red'],
    codi: ['red', 'blue', 'orange', 'black'],
    crack: ['black', 'orange', 'blue', 'red', 'blue', 'orange', 'blue', 'red', 'black'],
  }[mode];
  return (
    <span className="repte-art" aria-hidden="true">
      {mode === 'codi' && values.map((_, i) => <span key={`secret-${i}`} className="repte-secret">?</span>)}
      {values.map((n, i) => (
        <span key={i} className={`repte-fitxa tile-${colors[i]}`}
          data-trio={mode === 'crack' && i >= 3 && i <= 5 ? '' : undefined}>{n}</span>
      ))}
    </span>
  );
}

interface BannerProps {
  mode: Mode;
  onPlay(): void;
  onRanking?(): void;
  action?: string;
  detail?: string;
  status?: string;
}

export function RepteBanner({ mode, onPlay, onRanking, action = 'Juga', detail, status }: BannerProps) {
  const [name, hint] = reptes[mode];
  const label = mode === 'doku' ? 'RemiDoku del dia' : name;
  return (
    <div className={`repte-card repte-${mode}${mode === 'doku' ? ' rd-banner' : ''}`} title={status}>
      <strong>{name}</strong>
      <span className="repte-detall">{detail ?? hint}</span>
      <Miniatura mode={mode} />
      <div className="repte-peu">
        {onRanking && (
          <button type="button" className="repte-ranking" aria-label="Classificació del RemiDoku" onClick={onRanking}>
            <RankingIcon />
          </button>
        )}
        <button type="button" className="repte-juga" aria-label={label} onClick={onPlay}>
          <span>{action}<ArrowIcon /></span>
        </button>
      </div>
    </div>
  );
}

export function RemidokuBanner({ today, onPlay, onRanking }: { today: string; onPlay(): void; onRanking?(): void }) {
  const { plan, result, inProgress, streak, best, score } = useMemo(() => dailySummary(today), [today]);
  const detail = `${plan.weekday} · ${plan.label.split(' · ')[1]} · ${plan.size}×${plan.size}`;
  return (
    <RepteBanner mode="doku" onPlay={onPlay} onRanking={onRanking}
      detail={score === undefined ? detail : `${score} punts · Ratxa ${streak}`}
      status={`RemiDoku del dia · ${detail} · Ratxa ${streak} · Rècord ${best}`}
      action={result ? 'Resultat' : inProgress !== null ? 'Continua' : 'Juga'} />
  );
}

// La continuació depèn del resultat visible, també si s'ha entrat per un enllaç o pel dau.
type Destination = 'remidoku' | 'remicodi' | 'remiglific' | 'remicrackdia';
const nextChallenge: Partial<Record<ResultSection, { view: Destination; mode: Mode }>> = {
  dia: { view: 'remidoku', mode: 'doku' },
  remidoku: { view: 'remicodi', mode: 'codi' },
  remicodi: { view: 'remiglific', mode: 'glific' },
  remiglific: { view: 'remicrackdia', mode: 'crack' },
};

export const ChallengeNavigation = createContext<((view: Destination) => void) | null>(null);

export function NextChallengeBanner({ section }: { section: ResultSection }) {
  const navigate = useContext(ChallengeNavigation);
  const next = nextChallenge[section];
  if (!next || !navigate) return null;
  return (
    <button type="button" className={`repte-seguent repte-${next.mode}`} onClick={() => navigate(next.view)}>
      <span className="repte-mini"><Miniatura mode={next.mode} /></span>
      <span className="repte-nom">
        <small>Següent repte</small>
        <strong>{reptes[next.mode][0]}</strong>
      </span>
      <span className="repte-fletxa" aria-hidden="true"><ArrowIcon /></span>
    </button>
  );
}
