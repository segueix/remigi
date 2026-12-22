import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowIcon, BackIcon, HelpIcon, HintIcon, RankingIcon, ResetIcon, SpeakerIcon, UndoIcon } from '../components/icons';
import { SoundToggle } from '../components/SoundToggle';
import { useMusicPrefs } from '../musica/useMusicPrefs';
import { formatTime } from '../remidoku/diari';
import { plural } from '../ui/format';
import { CircuitMap, CircuitStrip, openMap, shortDate, theLevel, type DialogRef, type Today } from './CircuitMap';
import { LEVELS, MILESTONE, starsFor, type Effort } from './progress';
import type { LevelPath } from './usePath';
import './frame.css';

// Les peces que comparteixen tots els minijocs. Cada joc hi posa el tauler i els colors.

export { shortDate, type DialogRef };

interface TopProps {
  name: string;
  onHome(): void;
  /** Només als jocs amb classificació. */
  onRanking?(): void;
  sound: boolean;
  onSound(): void;
  onHelp(): void;
}

/** La capçalera: inici, nom, classificació, so i ajuda, sempre en aquest ordre. */
export function GameTop({ name, onHome, onRanking, sound, onSound, onHelp }: TopProps) {
  const cut = name.startsWith('Remi') ? 4 : 2;
  return (
    <header className="mj mj-top">
      <button type="button" onClick={onHome} aria-label="Torna a l’inici"><BackIcon /></button>
      <h1 aria-label={name}>{name.slice(0, cut)}<span>{name.slice(cut)}</span></h1>
      {onRanking && <button type="button" onClick={onRanking} aria-label={'Classificació del ' + name}><RankingIcon /></button>}
      <button type="button" onClick={onSound} aria-label={sound ? 'Silencia el so' : 'Activa el so'}><SpeakerIcon off={!sound} /></button>
      <button type="button" onClick={onHelp} aria-label="Com es juga"><HelpIcon /></button>
    </header>
  );
}

/** La capçalera i la línia del nivell. En apaïsat van de costat. */
export function Head({ children }: { children: ReactNode }) {
  return <div className="mj-head">{children}</div>;
}

export function Stars({ count }: { count: number }) {
  return <span className="mj-stars" role="img" aria-label={plural(count, 'estrella', 'estrelles') + ' de 3'}>
    {[1, 2, 3].map(n => <span key={n} data-on={n <= count || undefined}>★</span>)}
  </span>;
}

/** Un rellotge que es repinta sol, sense fer-ho amb tot el tauler. */
export function Clock({ elapsed }: { elapsed(): number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => tick(n => n + 1), 500);
    return () => window.clearInterval(timer);
  }, []);
  return <time>{formatTime(Math.floor(elapsed() / 1000))}</time>;
}

export interface InfoProps {
  /** Dificultat, mida o el que calgui, al costat del botó. */
  detail?: ReactNode;
  /** El recompte. */
  left: ReactNode;
  /** Part feta, de 0 a 1. */
  ratio: number;
}

/** La línia amb el que es juga i la part feta. */
export function InfoBar({ detail, left, ratio, children, end }: InfoProps & { children: ReactNode; end?: ReactNode }) {
  return <>
    <div className="mj mj-info">
      {children}
      {detail && <span className="mj-detail">{detail}</span>}
      <span className="mj-left">{left}</span>
      {end}
    </div>
    <div className="mj-meter" aria-hidden="true"><i style={{ width: 100 * ratio + '%' }} /></div>
  </>;
}

interface BarProps extends InfoProps {
  path: LevelPath;
  /** El nivell obert. Sense nivell, es juga el repte del dia. */
  index: number | null;
  onOpen(index: number): void;
  onHome(): void;
  map: DialogRef;
  /** El repte del dia, als jocs que en tenen. */
  today?: Today;
  /** El que el joc afegeix al mapa, com les estadístiques. */
  children?: ReactNode;
}

/** El nivell o el repte del dia, amb el botó que obre el mapa. */
export function LevelBar({ path, index, onOpen, onHome, map, today, children, ...info }: BarProps) {
  const title = index === null ? 'Avui · ' + shortDate(today!.day) : 'Nivell ' + (index + 1);
  return <>
    <InfoBar {...info}>
      <button type="button" className="mj-level" onClick={() => openMap(map)} aria-label={title + ', obre el mapa'}><MapIcon /> {title}</button>
    </InfoBar>
    <CircuitMap path={path} box={map} onOpen={onOpen} onHome={onHome} today={today}>{children}</CircuitMap>
  </>;
}

const MapIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
  <path d="M7 6h10v6H7v6h10" /><g fill="currentColor"><circle cx="6" cy="6" r="2" /><circle cx="18" cy="18" r="2" /></g></svg>;

interface ToolsProps {
  onUndo(): void;
  onHint(): void;
  onReset(): void;
  canUndo: boolean;
  canHint: boolean;
  canReset?: boolean;
  /** «Pista», o el que fa el segon toc. */
  hint?: string;
  /** Crida l’atenció sobre «Desfés» quan no hi ha sortida. */
  stuck?: boolean;
  /** Els botons propis del joc, a la fila de sota. */
  children?: ReactNode;
}

/** Desfés, pista i reinicia, iguals a tots els jocs. */
export function Tools({ onUndo, onHint, onReset, canUndo, canHint, canReset = canUndo, hint = 'Pista', stuck, children }: ToolsProps) {
  return <div className="mj mj-controls">
    <div className="mj-tools">
      <button type="button" onClick={onUndo} disabled={!canUndo} data-pulse={stuck || undefined}><UndoIcon /> Desfés</button>
      <button type="button" onClick={onHint} disabled={!canHint}><HintIcon /> {hint}</button>
      <button type="button" onClick={onReset} disabled={!canReset}><ResetIcon /> Reinicia</button>
    </div>
    {children && <div className="mj-tools">{children}</div>}
  </div>;
}

interface WinProps {
  title: string;
  effort: Effort;
  /** Substitueix «sense fer cap pas enrere» als jocs on la tercera estrella és una altra. */
  third?: string;
  onHome(): void;
  /** El que va entre el resultat i els botons. */
  middle?: ReactNode;
  /** El botó principal. `close` tanca la finestra abans d’obrir res més. */
  main(close: (open: () => void) => void): ReactNode;
  /** Els altres botons, abans d’«Inici». */
  more(close: (open: () => void) => void): ReactNode;
}

/** La finestra de victòria. Es munta quan el tauler s’ha resolt. */
export function WinDialog({ title, effort, third, onHome, middle, main, more }: WinProps) {
  const box = useRef<HTMLDialogElement>(null);
  // La finestra espera que s’acabi l’últim gest. Així el toc no arriba als botons.
  useEffect(() => {
    const timer = window.setTimeout(() => box.current?.showModal(), 450);
    return () => window.clearTimeout(timer);
  }, []);
  function close(open: () => void) {
    box.current?.close();
    open();
  }
  return (
    <dialog ref={box} aria-labelledby="mj-won" className="mj mj-dialog mj-win">
      <h2 id="mj-won">{title}</h2>
      <Stars count={starsFor(effort)} />
      <p>{[effort.hints ? plural(effort.hints, 'pista', 'pistes') : 'Sense pistes',
        third ?? (effort.undos ? plural(effort.undos, 'cop enrere', 'cops enrere') : 'sense fer cap pas enrere'),
        formatTime(Math.max(1, Math.round(effort.elapsed / 1000)))].join(' · ')}</p>
      {middle}
      {main(close)}
      <div className="mj-tools">
        {more(close)}
        <button type="button" onClick={onHome}>Inici</button>
      </div>
    </dialog>
  );
}

interface LevelWinProps {
  path: LevelPath;
  index: number;
  title: string;
  effort: Effort;
  third?: string;
  map: DialogRef;
  onOpen(index: number): void;
  onHome(): void;
}

/** Un nivell fet: el número queda marcat al circuit i s’obre el següent. */
export function LevelWin({ path, index, title, map, onOpen, ...win }: LevelWinProps) {
  const { next, levels } = path;
  return <WinDialog {...win} title={next < 0 ? 'Circuit complet!' : (index + 1) % MILESTONE === 0 && next === index + 1 ? `${index + 1} nivells fets!` : title}
    middle={<CircuitStrip path={path} index={index} />}
    main={close => next < 0 ? <p><strong>Has fet els {levels} nivells!</strong></p> :
      <button type="button" className="mj-primary" onClick={() => close(() => onOpen(next))}>Juga {theLevel(next + 1)} <ArrowIcon /></button>}
    more={close => <>
      {starsFor(win.effort) < 3 && <button type="button" onClick={() => close(() => onOpen(index))}>Repeteix</button>}
      <button type="button" onClick={() => close(() => openMap(map))}>Mapa</button>
    </>} />;
}

/** Després del repte del dia, el camí continua pel circuit. */
export function NextLevel({ path, onOpen }: { path: LevelPath; onOpen(index: number): void }) {
  return <button type="button" className="mj-next" onClick={() => onOpen(path.current)}>Nivell {path.current + 1} <ArrowIcon /></button>;
}

interface HelpProps {
  box: DialogRef;
  /** La música de piano, als jocs que en tenen. */
  music?: boolean;
  /** El que dona la tercera estrella. */
  third?: string;
  /** Altres preferències del joc. */
  extra?: ReactNode;
  /** Els reptes d’Avui no tenen circuit. Es continua amb els daus. */
  dice?: boolean;
  children: ReactNode;
}

export function HelpDialog({ box, music, third = 'sense fer cap pas enrere', extra, dice, children }: HelpProps) {
  return (
    <dialog ref={box} aria-labelledby="mj-how" className="mj mj-dialog mj-help">
      <h2 id="mj-how">Com es juga</h2>
      {children}
      <p>{dice ? 'Els daus liles obren una partida a l’atzar de dificultat mitjana-difícil. En pots fer tantes com vulguis.'
        : `Al mapa hi ha ${LEVELS} nivells, de dificultat mitjana a mitjana-difícil. En fer-ne un, s’obre el següent.`} Guanyes una estrella per resoldre{dice ? '-la' : '’l'}, una altra sense pistes i una altra {third}.</p>
      {(music || extra) && <div className="mj-tools">{music && <Music />}{extra}</div>}
      <form method="dialog"><button className="mj-primary">Entesos</button></form>
    </dialog>
  );
}

function Music() {
  const [music, setMusic] = useMusicPrefs();
  return <SoundToggle kind="music" on={music.on && music.volume > 0}
    onToggle={() => setMusic({ ...music, on: !music.on, volume: music.volume || 60 })} />;
}
