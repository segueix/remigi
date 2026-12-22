import { useEffect, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { BackIcon } from '../components/icons';
import { Scene } from './decor';
import { MILESTONE } from './progress';
import type { LevelPath } from './usePath';
import './map.css';

export type DialogRef = RefObject<HTMLDialogElement | null>;

const COLS = 5;
/** Una filera plena i la casella que la uneix amb la següent. */
const LAP = COLS + 1;
/** La casella del nivell: les fileres van alternant el sentit. */
export function stepPlace(index: number) {
  const lap = Math.floor(index / LAP), step = index % LAP, forward = lap % 2 === 0;
  if (step === COLS) return { row: 2 * lap + 1, col: forward ? COLS - 1 : 0 };
  return { row: 2 * lap, col: forward ? step : COLS - 1 - step };
}

/** «el 48», però «l’1» i «l’11». */
export const theLevel = (n: number) => (n === 1 || n === 11 ? 'l’' : 'el ') + n;
/** «2026-12-23» → «23/12». */
export const shortDate = (day: string) => day.slice(8) + '/' + day.slice(5, 7);

/** Posa el nivell que toca al mig de la pantalla. */
function center(map: HTMLDialogElement, behavior: ScrollBehavior = 'instant') {
  map.querySelector('[data-state="now"], .mj-goal')?.scrollIntoView({ block: 'center', behavior });
}
export function openMap({ current: map }: DialogRef) {
  if (!map || map.open) return;
  map.showModal();
  map.querySelector<HTMLElement>('.mj-play')?.focus({ preventScroll: true });
  center(map);
}

const points = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => {
  const { row, col } = stepPlace(from + i);
  return `${col + .5},${row + .5}`;
}).join(' ');

export interface Today {
  day: string;
  done: boolean;
  open(): void;
}
interface Props {
  path: LevelPath;
  box: DialogRef;
  onOpen(index: number): void;
  onHome(): void;
  /** El repte del dia, als jocs que en tenen. */
  today?: Today;
  /** El que el joc afegeix al mapa, com les estadístiques. */
  children?: ReactNode;
}

/** El circuit de 140 nivells: un camí de fitxes amb peces del joc als buits. */
export function CircuitMap({ path, box, onOpen, onHome, today, children }: Props) {
  const { id, name, levels, reached, next, entered } = path;
  const { row: lastRow } = stepPlace(levels - 1);
  useEffect(() => {
    if (entered.current) return;
    entered.current = true;
    openMap(box);
  }, [box, entered]);
  function pick(open: () => void) {
    box.current?.close();
    open();
  }
  const target = next < 0 ? 0 : next;

  return (
    <dialog ref={box} className="mj mj-map" aria-labelledby="mj-map-name" data-no-app-swipe>
      <header className="mj-map-top">
        <button type="button" onClick={onHome} aria-label="Torna a l’inici"><BackIcon /></button>
        <h2 id="mj-map-name">{name}</h2>
        <button type="button" onClick={() => box.current && center(box.current, 'smooth')} aria-label="Vés a on ets">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="1.6" /><path d="M12 2v4m0 12v4M2 12h4m12 0h4" /></svg>
        </button>
      </header>
      {(today || children) && <div className="mj-tools mj-map-extra">
        {today && <button type="button" className="mj-today" onClick={() => pick(today.open)}>
          <span>Repte del dia · {shortDate(today.day)}</span><small>{today.done ? '✓ Fet' : 'Pendent'}</small></button>}
        {children}
      </div>}
      <div className="mj-road" tabIndex={-1}>
        <div className="mj-wood">
          <div className="mj-steps" style={{ '--rows': lastRow + 1 } as CSSProperties}>
            <svg viewBox={`0 0 ${COLS} ${lastRow + 1}`} aria-hidden="true">
              <polyline points={points(0, levels)} />
              {reached > 0 && <polyline className="mj-trail" points={points(0, Math.min(reached + 1, levels))} />}
            </svg>
            {Array.from({ length: Math.floor(levels / LAP) }, (_, lap) => (
              <div key={lap} className="mj-scene" aria-hidden="true" style={{ gridRow: 2 * lap + 2, gridColumn: lap % 2 ? '2 / 6' : '1 / 5' }}>
                <Scene game={id} lap={lap} />
              </div>
            ))}
            {Array.from({ length: levels }, (_, i) => {
              const { row, col } = stepPlace(i);
              const state = i < reached ? 'done' : i === reached ? 'now' : 'later';
              return <button key={i} type="button" className="mj-step" data-level={i + 1} data-state={state} data-color={i % 4}
                data-ten={(i + 1) % MILESTONE === 0 || undefined} disabled={state === 'later'} aria-current={state === 'now' ? 'step' : undefined}
                style={{ gridArea: `${row + 1} / ${col + 1}` }}
                aria-label={'Nivell ' + (i + 1) + (state === 'done' ? ', fet' : state === 'later' ? ', tancat' : ', el que toca')}
                onClick={() => pick(() => onOpen(i))}>{i + 1}{state === 'done' && <small aria-hidden="true">✓</small>}</button>;
            })}
            <span className="mj-goal" data-full={next < 0 || undefined} style={{ gridRow: lastRow + 1, gridColumn: '1 / 4' }}>Arribada</span>
          </div>
        </div>
      </div>
      <footer className="mj-map-foot">
        <p><strong>{reached}</strong> de {levels} nivells fets</p>
        <div className="mj-meter" aria-hidden="true"><i style={{ width: 100 * reached / levels + '%' }} /></div>
        <button type="button" className="mj-primary mj-play" onClick={() => pick(() => onOpen(target))}>
          {next < 0 ? 'Circuit complet! Torna a l’1' : 'Juga ' + theLevel(target + 1)}</button>
      </footer>
    </dialog>
  );
}

/** El tros del circuit que s’acaba de fer. */
export function CircuitStrip({ path, index }: { path: LevelPath; index: number }) {
  const { levels, reached } = path;
  const first = Math.max(0, Math.min(index - 1, levels - 4));
  return <div className="mj-strip" role="img" aria-label={`${reached} de ${levels} nivells fets`}>
    {[0, 1, 2, 3].map(i => first + i).map(i => <span key={i} className="mj-step" data-color={i % 4} data-fresh={i === index || undefined}
      data-state={i < reached ? 'done' : i === reached ? 'now' : 'later'} data-ten={(i + 1) % MILESTONE === 0 || undefined}>
      {i + 1}{i < reached && <small>✓</small>}</span>)}
  </div>;
}
