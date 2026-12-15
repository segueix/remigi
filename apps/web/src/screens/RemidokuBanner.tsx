import { useMemo } from 'react';
import { ArrowIcon, CheckIcon, FlameIcon, RankingIcon, RemidokuIcon } from '../components/icons';
import { dailySummary } from '../remidoku/diari';
import { RemidokuLogo } from './RemidokuLogo';
import './RemidokuBanner.css';

/**
 * El tauler en miniatura del bàner: feltre verd amb el marc daurat, com el
 * del joc. Els números lila són els fixos; les caselles fosques no es fan
 * servir. Una fitxa blava entra al forat que queda, s'il·lumina i torna a
 * començar (en bucle; quiet si es demana menys moviment).
 */
type MiniCell = { clue: number } | { color: 'red' | 'blue' | 'black' | 'orange'; value: number } | 'fosca' | 'forat';
const MINI_TAULER: MiniCell[] = [
  { clue: 3 }, { color: 'red', value: 4 }, 'fosca', { color: 'blue', value: 5 },
  { color: 'black', value: 2 }, 'forat', { color: 'orange', value: 3 }, 'fosca',
  'fosca', { color: 'red', value: 5 }, { clue: 5 }, { color: 'black', value: 4 },
  { color: 'blue', value: 2 }, 'fosca', { color: 'orange', value: 6 }, { clue: 2 },
];

interface Props {
  today: string;
  onPlay(): void;
  onRanking?(): void;
}

/**
 * El RemiDoku del dia a l'inici, al costat de la partida del dia: el nom del
 * joc, el repte d'avui (el dia i el nivell), com el portes, la ratxa i la
 * classificació. Tot el bàner porta al joc (el botó principal s'estén per
 * sobre); la classificació hi queda per damunt.
 */
export function RemidokuBanner({ today, onPlay, onRanking }: Props) {
  const summary = useMemo(() => dailySummary(today), [today]);
  const { plan, result, inProgress, streak, best, score } = summary;
  const status = result
    ? `Resolt en ${result.moves} ${result.moves === 1 ? 'moviment' : 'moviments'}`
    : inProgress !== null
      ? `A mitges: ${inProgress} ${inProgress === 1 ? 'moviment' : 'moviments'}`
      : 'Posa cada fitxa al seu lloc';

  return (
    <div className="rd-banner">
      <span className="bn-cap">
        <span className="bn-cap-icona" aria-hidden="true">
          <RemidokuIcon />
        </span>
        <span className="bn-kicker">Trencaclosques diari</span>
      </span>

      <span className="rd-banner-text">
        <strong className="rd-banner-titol">
          <span className="rd-banner-amagat">RemiDoku del dia</span>
          <RemidokuLogo className="rd-banner-logo" />
          <span className="rd-banner-del-dia" aria-hidden="true">
            del dia
          </span>
        </strong>
        <span className="rd-banner-nivell">
          {plan.weekday} · {plan.label.split(' · ')[1]} · {plan.size}×{plan.size}
        </span>
        <span className="rd-banner-estat">
          {result && (
            <span className="rd-banner-check" aria-hidden="true">
              <CheckIcon />
            </span>
          )}
          {status}
        </span>
        {score !== undefined && <span className="rd-banner-punts">{score.toLocaleString('ca')} punts</span>}
      </span>

      <span className="rd-banner-mini" aria-hidden="true">
        <span className="rd-mini-tauler">
          {MINI_TAULER.map((cell, i) =>
            cell === 'fosca' ? (
              <span key={i} className="rd-mini-cela fosca" />
            ) : cell === 'forat' ? (
              <span key={i} className="rd-mini-cela forat">
                <span className="tile tile-blue rd-mini-fitxa entra">3</span>
              </span>
            ) : 'clue' in cell ? (
              <span key={i} className="rd-mini-cela numerada">
                {cell.clue}
              </span>
            ) : (
              <span key={i} className="rd-mini-cela">
                <span className={`tile tile-${cell.color} rd-mini-fitxa`}>{cell.value}</span>
              </span>
            ),
          )}
        </span>
      </span>

      <span
        className={streak > 0 ? 'rd-banner-ratxa encesa' : 'rd-banner-ratxa'}
        aria-label={`La teva ratxa al RemiDoku: ${streak} ${streak === 1 ? 'dia' : 'dies'}; el rècord, ${best}`}
      >
        <span className="rd-banner-flama" aria-hidden="true">
          <FlameIcon />
        </span>
        <span aria-hidden="true">
          Ratxa <b>{streak}</b> · Rècord <b>{best}</b>
        </span>
      </span>

      {onRanking && (
        <div className="rd-banner-accions">
          <button type="button" className="dia-boto-enllac" onClick={onRanking} aria-label="Classificació del RemiDoku">
            <span className="dia-boto-enllac-icona" aria-hidden="true">
              <RankingIcon />
            </span>{' '}
            Classificació
          </button>
        </div>
      )}

      <button type="button" className="rd-banner-cta" onClick={onPlay} aria-label="RemiDoku del dia">
        <span>{result ? 'Resultat' : inProgress !== null ? 'Continua' : 'Juga'}</span>
        <ArrowIcon />
      </button>
    </div>
  );
}
