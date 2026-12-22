import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { ArrowIcon, BackIcon, HelpIcon, HintIcon, ResetIcon, SpeakerIcon, UndoIcon } from '../components/icons';
import { plural } from '../ui/format';
import { colorOf, numberOf } from '../remisalts/puzzle';
import { isOpen, LEVELS, PER_SERIES, starsFor } from './progress';
import type { SeriesState } from './useSeries';
import './series.css';

export { plural };

const colors = ['blau', 'vermell', 'groc', 'negre'];
const symbols = ['●', '◆', '▲', '■'];
export const tileName = (tile: number) => numberOf(tile) + ' ' + colors[colorOf(tile)];
export const place = (cell: number, cols: number) =>
  ({ '--x': cell % cols, '--y': Math.floor(cell / cols) } as CSSProperties);

/** La cara d’una fitxa. Quan `refused` canvia, la fitxa fa que no. */
export function TileFace({ tile, refused = 0 }: { tile: number; refused?: number }) {
  return <span key={refused} data-refused={refused || undefined}>{numberOf(tile)}<small>{symbols[colorOf(tile)]}</small></span>;
}

function Stars({ count }: { count: number }) {
  return <span className="rj-stars" role="img" aria-label={plural(count, 'estrella', 'estrelles') + ' de 3'}>
    {[1, 2, 3].map(n => <span key={n} data-on={n <= count || undefined}>★</span>)}
  </span>;
}

function Group({ game: { group, index }, hidden }: { game: SeriesState; hidden?: boolean }) {
  return <div className="rj-series" {...hidden ? { 'aria-hidden': true } : { role: 'img',
    'aria-label': `Sèrie ${group.number + 1}, ${group.solved.filter(Boolean).length} de ${PER_SERIES} resolts` }}>
    <span>Sèrie {group.number + 1}</span>
    {group.solved.map((solved, i) => <i key={i} data-on={solved || undefined} data-here={i === index % PER_SERIES || undefined} />)}
  </div>;
}

/** El que cada joc diu del tauler, sigui d’una sèrie o del repte del dia. */
export interface BoardProps {
  left: string;
  /** Part feta del repte, de 0 a 1. */
  ratio: number;
  status: string;
  stuck: boolean;
  shape: { cols: number; rows: number };
  canUndo: boolean;
  canHint: boolean;
  onUndo(): void;
  onReset(): void;
  onHint(): void;
  /** Un botó que acompanya l’avís. */
  action?: ReactNode;
  help: ReactNode;
  children: ReactNode;
}

interface FrameProps extends BoardProps {
  /** La segona meitat del nom, després de «Remi». */
  name: string;
  sound: boolean;
  onSound(): void;
  onHome(): void;
  /** Un botó més a la capçalera. */
  extra?: ReactNode;
  /** El que surt a l’esquerra del recompte de fitxes. */
  info: ReactNode;
  footer: ReactNode;
  dialogs?: ReactNode;
}

/** El marc del tauler: capçalera, avisos, controls i ajuda. */
export function BoardFrame({ name, sound, onSound, onHome, extra, info, footer, dialogs, left, ratio, status, stuck, shape,
  canUndo, canHint, onUndo, onReset, onHint, action, help, children }: FrameProps) {
  const helpBox = useRef<HTMLDialogElement>(null);
  return (
    <section className={'rj rj-' + name.toLowerCase()} aria-label={'Remi' + name} data-no-app-swipe>
      <header className="rj-top">
        <button onClick={onHome} aria-label="Inici"><BackIcon /></button>
        <h1>Remi<span>{name}</span></h1>
        {extra}
        <button onClick={onSound} aria-label={sound ? 'Silencia el so' : 'Activa el so'}><SpeakerIcon off={!sound} /></button>
        <button onClick={() => helpBox.current?.showModal()} aria-label="Com es juga"><HelpIcon /></button>
      </header>
      <div className="rj-info">
        {info}
        <span className="rj-left">{left}</span>
      </div>
      <div className="rj-meter" aria-hidden="true"><i style={{ width: 100 * ratio + '%' }} /></div>
      <div className="rj-frame" style={{ '--cols': shape.cols, '--rows': shape.rows, '--shape': shape.cols / shape.rows } as CSSProperties}>
        {children}
      </div>
      <div className="rj-message" data-stuck={stuck || undefined}><span role="status">{status}</span>{action}</div>
      <div className="rj-tools">
        <button onClick={onUndo} disabled={!canUndo} data-pulse={stuck || undefined}><UndoIcon /> Desfés</button>
        <button onClick={onHint} disabled={!canHint}><HintIcon /> Pista</button>
        <button onClick={onReset} disabled={!canUndo}><ResetIcon /> Reinicia</button>
      </div>
      {footer}
      {dialogs}
      <dialog ref={helpBox} aria-labelledby="rj-how">
        <h2 id="rj-how">Com es juga</h2>
        {help}
        <form method="dialog"><button className="rj-primary">Entesos</button></form>
      </dialog>
    </section>
  );
}

interface Props extends BoardProps {
  name: string;
  winTitle: string;
  game: SeriesState;
  onHome(): void;
  extra?: ReactNode;
}

/** El marc comú dels jocs de sèries. El tauler, el posa cada joc. */
export function SeriesScreen({ winTitle, game, help, ...board }: Props) {
  const { index, play, won, next, progress, stars } = game;
  const { onHome } = board;
  const chooser = useRef<HTMLDialogElement>(null);
  const win = useRef<HTMLDialogElement>(null);
  const earned = starsFor(play);

  // El diàleg espera que s’acabi l’últim gest. Així el toc no arriba als botons.
  useEffect(() => {
    if (!won) return;
    const timer = window.setTimeout(() => win.current?.showModal(), 450);
    return () => window.clearTimeout(timer);
  }, [won]);

  function open(target: number) {
    win.current?.close();
    chooser.current?.close();
    game.open(target);
  }
  function choose() {
    win.current?.close();
    chooser.current?.showModal();
    chooser.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
  }

  return (
    <BoardFrame {...board} sound={game.sound} onSound={game.toggleSound}
      info={<button className="rj-level" onClick={choose} aria-label={`Repte ${index + 1}, tria’n un altre`}>Repte {index + 1} <span aria-hidden="true">⌄</span></button>}
      footer={<Group game={game} />}
      help={<>{help}
        <p>★ Resolt · ★★ Sense pistes o sense desfer · ★★★ Sense cap de les dues coses. Sempre tens tres reptes pendents oberts.</p></>}
      dialogs={<>
      <dialog ref={win} aria-labelledby="rj-won" className="rj-win">
        <h2 id="rj-won">{index % PER_SERIES === PER_SERIES - 1 ? 'Cim de la sèrie superat!' : winTitle}</h2>
        <Stars count={earned} />
        <p>{earned === 3 ? 'Perfecte. Sense pistes i sense fer cap pas enrere.' :
          [play.hints ? plural(play.hints, 'pista', 'pistes') : 'Sense pistes',
            play.undos ? plural(play.undos, 'cop enrere', 'cops enrere') : 'sense fer cap pas enrere'].join(' · ')}</p>
        <Group game={game} hidden />
        {next >= 0 ? <button className="rj-primary" onClick={() => open(next)}>Repte {next + 1} <ArrowIcon /></button> :
          <p><strong>Has resolt els {LEVELS} reptes!</strong></p>}
        <div className="rj-tools">
          {earned < 3 && <button onClick={() => open(index)}><ResetIcon /> Repeteix</button>}
          <button onClick={choose}>Reptes</button>
          <button onClick={onHome}>Inici</button>
        </div>
      </dialog>

      <dialog ref={chooser} aria-labelledby="rj-choose" className="rj-chooser">
        <h2 id="rj-choose">Tria un repte</h2>
        <p>{Object.keys(progress.best).length} de {LEVELS} resolts · {Object.values(stars).reduce((a, b) => a + b, 0)} ★</p>
        <div className="rj-list">
          {Array.from({ length: LEVELS / PER_SERIES }, (_, s) => (
            <section key={s} aria-label={'Sèrie ' + (s + 1)}>
              <h3>Sèrie {s + 1}</h3>
              <div>{Array.from({ length: PER_SERIES }, (_, i) => {
                const id = s * PER_SERIES + i;
                const count = stars[id] ?? (progress.best[id] ? 1 : 0);
                const available = isOpen(progress, id);
                return <button key={id} disabled={!available} aria-current={id === index || undefined} data-solved={!!count || undefined}
                  aria-label={`Repte ${id + 1}${count ? ', ' + plural(count, 'estrella', 'estrelles') : available ? '' : ', tancat'}`}
                  onClick={() => open(id)}>{id + 1}<small aria-hidden="true">{count ? '★'.repeat(count) : available ? '·' : '🔒'}</small></button>;
              })}</div>
            </section>
          ))}
        </div>
        <form method="dialog"><button className="rj-primary">Tanca</button></form>
      </dialog>
      </>} />
  );
}
