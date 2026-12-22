import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ArrowIcon, BackIcon, HelpIcon, HintIcon, RankingIcon, ResetIcon, SpeakerIcon, UndoIcon } from '../components/icons';
import { SoundToggle } from '../components/SoundToggle';
import { useMusicPrefs } from '../musica/useMusicPrefs';
import { formatTime } from '../remidoku/diari';
import { plural } from '../ui/format';
import { PER_SERIES, starsFor, type Effort } from './progress';
import type { LevelPath } from './usePath';
import './frame.css';

// Les peces que comparteixen tots els minijocs. Cada joc hi posa el tauler i els colors.

export type DialogRef = RefObject<HTMLDialogElement | null>;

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

/** «2026-12-23» → «23/12». */
export const shortDate = (day: string) => day.slice(8) + '/' + day.slice(5, 7);

/** Un rellotge que es repinta sol, sense fer-ho amb tot el tauler. */
export function Clock({ elapsed }: { elapsed(): number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => tick(n => n + 1), 500);
    return () => window.clearInterval(timer);
  }, []);
  return <time>{formatTime(Math.floor(elapsed() / 1000))}</time>;
}

interface BarProps {
  path: LevelPath;
  /** El nivell obert. Sense nivell, es juga el repte del dia. */
  index: number | null;
  onOpen(index: number): void;
  chooser: DialogRef;
  /** El repte del dia, als jocs que en tenen. */
  today?: { day: string; done: boolean; open(): void; label?: string };
  /** Dificultat, mida o el que calgui, al costat del botó. */
  detail?: ReactNode;
  /** El recompte, a la dreta. */
  left: ReactNode;
  /** Part feta, de 0 a 1. */
  ratio: number;
  /** El que el joc afegeix al selector, com els reptes d’altres dies. */
  children?: ReactNode;
}

/** El repte del dia o el nivell, el recompte i el selector. */
export function LevelBar({ path, index, onOpen, chooser, today, detail, left, ratio, children }: BarProps) {
  const { levels, solved, stars, progress, available } = path;
  const title = index === null ? today?.label ?? 'Avui · ' + shortDate(today!.day) : 'Nivell ' + (index + 1);
  function pick(open: () => void) {
    chooser.current?.close();
    open();
  }
  return <>
    <div className="mj mj-info">
      <button type="button" className="mj-level" onClick={() => openChooser(chooser)}
        aria-label={index === null ? title + ', tria un nivell' : title + ', tria’n un altre'}>{title} <span aria-hidden="true">⌄</span></button>
      {detail && <span className="mj-detail">{detail}</span>}
      <span className="mj-left">{left}</span>
    </div>
    <div className="mj-meter" aria-hidden="true"><i style={{ width: 100 * ratio + '%' }} /></div>
    <dialog ref={chooser} aria-labelledby="mj-choose" className="mj mj-dialog mj-chooser">
      <h2 id="mj-choose">Tria un nivell</h2>
      <p>{solved} de {levels} resolts · {Object.values(stars).reduce((a, b) => a + b, 0)} ★</p>
      {today && <button type="button" className="mj-today" aria-current={index === null && !today.label || undefined} onClick={() => pick(today.open)}>
        <span>Repte del dia · {shortDate(today.day)}</span><small>{today.done ? '✓ Fet' : 'Pendent'}</small></button>}
      {children}
      <div className="mj-list">
        {Array.from({ length: Math.ceil(levels / PER_SERIES) }, (_, s) => (
          <section key={s} aria-label={'Sèrie ' + (s + 1)}>
            <h3>Sèrie {s + 1}</h3>
            <div>{Array.from({ length: Math.min(PER_SERIES, levels - s * PER_SERIES) }, (_, i) => {
              const id = s * PER_SERIES + i;
              const count = stars[id] ?? (progress.best[id] ? 1 : 0);
              const open = available(id);
              return <button type="button" key={id} disabled={!open} aria-current={id === index || undefined} data-solved={!!count || undefined}
                aria-label={`Nivell ${id + 1}${count ? ', ' + plural(count, 'estrella', 'estrelles') : open ? '' : ', tancat'}`}
                onClick={() => pick(() => onOpen(id))}>{id + 1}<small aria-hidden="true">{count ? '★'.repeat(count) : open ? '·' : '🔒'}</small></button>;
            })}</div>
          </section>
        ))}
      </div>
      <form method="dialog"><button className="mj-primary">Tanca</button></form>
    </dialog>
  </>;
}

export function openChooser(chooser: DialogRef) {
  chooser.current?.showModal();
  chooser.current?.querySelector('.mj-list [aria-current]')?.scrollIntoView({ block: 'center' });
}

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

/** La sèrie de deu on és el nivell. */
export function SeriesDots({ path, index, hidden }: { path: LevelPath; index: number; hidden?: boolean }) {
  const number = Math.floor(index / PER_SERIES);
  const solved = Array.from({ length: Math.min(PER_SERIES, path.levels - number * PER_SERIES) }, (_, i) => !!path.progress.best[number * PER_SERIES + i]);
  return <div className="mj-series" {...hidden ? { 'aria-hidden': true } : { role: 'img',
    'aria-label': `Sèrie ${number + 1}, ${solved.filter(Boolean).length} de ${solved.length} resolts` }}>
    <span>Sèrie {number + 1}</span>
    {solved.map((on, i) => <i key={i} data-on={on || undefined} data-here={i === index % PER_SERIES || undefined} />)}
  </div>;
}

interface WinProps {
  path: LevelPath;
  index: number;
  title: string;
  effort: Effort;
  /** Substitueix «sense fer cap pas enrere» als jocs on la tercera estrella és una altra. */
  third?: string;
  chooser: DialogRef;
  onOpen(index: number): void;
  onHome(): void;
}

/** La finestra de victòria d’un nivell. Es munta quan el nivell s’ha resolt. */
export function LevelWin({ path, index, title, effort, third, chooser, onOpen, onHome }: WinProps) {
  const box = useRef<HTMLDialogElement>(null);
  const earned = starsFor(effort);
  const next = path.next(index);
  // La finestra espera que s’acabi l’últim gest. Així el toc no arriba als botons.
  useEffect(() => {
    const timer = window.setTimeout(() => box.current?.showModal(), 450);
    return () => window.clearTimeout(timer);
  }, []);
  function open(target: number) {
    box.current?.close();
    onOpen(target);
  }
  return (
    <dialog ref={box} aria-labelledby="mj-won" className="mj mj-dialog mj-win">
      <h2 id="mj-won">{index % PER_SERIES === PER_SERIES - 1 ? 'Cim de la sèrie superat!' : title}</h2>
      <Stars count={earned} />
      <p>{[effort.hints ? plural(effort.hints, 'pista', 'pistes') : 'Sense pistes',
        third ?? (effort.undos ? plural(effort.undos, 'cop enrere', 'cops enrere') : 'sense fer cap pas enrere'),
        formatTime(Math.max(1, Math.round(effort.elapsed / 1000)))].join(' · ')}</p>
      <SeriesDots path={path} index={index} hidden />
      {next >= 0 ? <button type="button" className="mj-primary" onClick={() => open(next)}>Nivell {next + 1} <ArrowIcon /></button> :
        <p><strong>Has resolt els {path.levels} nivells!</strong></p>}
      <div className="mj-tools">
        {earned < 3 && <button type="button" onClick={() => open(index)}><ResetIcon /> Repeteix</button>}
        <button type="button" onClick={() => { box.current?.close(); openChooser(chooser); }}>Nivells</button>
        <button type="button" onClick={onHome}>Inici</button>
      </div>
    </dialog>
  );
}

/** Després del repte del dia, el camí continua pels nivells. */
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
  children: ReactNode;
}

export function HelpDialog({ box, music, third = 'sense fer cap pas enrere', extra, children }: HelpProps) {
  return (
    <dialog ref={box} aria-labelledby="mj-how" className="mj mj-dialog mj-help">
      <h2 id="mj-how">Com es juga</h2>
      {children}
      <p>Els nivells van de menys a més difícils i sempre en tens tres de pendents oberts. Guanyes una estrella per resoldre’ls, una altra sense pistes i una altra {third}.</p>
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
