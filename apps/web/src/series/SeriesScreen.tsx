import { useRef, type CSSProperties, type ReactNode } from 'react';
import { plural } from '../ui/format';
import { colorOf, numberOf } from '../remisalts/puzzle';
import { GameTop, Head, HelpDialog, LevelBar, LevelWin, SeriesDots, Tools } from './Frame';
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

/** El que cada joc diu del tauler, sigui d’un nivell o del repte del dia. */
export interface BoardProps {
  left: string;
  /** Part feta del repte, de 0 a 1. */
  ratio: number;
  status: string;
  stuck?: boolean;
  /** Un avís bo o dolent, que es veu amb un altre color. */
  tone?: 'ok' | 'bad';
  /** Mida i dificultat, si cal dir-les. */
  detail?: string;
  shape: { cols: number; rows: number };
  canUndo: boolean;
  canHint: boolean;
  canReset?: boolean;
  onUndo(): void;
  onReset(): void;
  onHint(): void;
  hint?: string;
  /** Un botó que acompanya l’avís. */
  action?: ReactNode;
  /** El que va entre el tauler i l’avís. */
  below?: ReactNode;
  /** Els botons propis del joc. */
  tools?: ReactNode;
  /** Què dona la tercera estrella, als jocs on no és per no fer cap pas enrere. */
  third?: { rule: string; result(extra: number): string };
  help: ReactNode;
  children: ReactNode;
}

interface Props extends BoardProps {
  name: string;
  winTitle: string;
  game: SeriesState;
  onHome(): void;
  onRanking?(): void;
  today?: { day: string; done: boolean; open(): void };
  /** El repte del dia: el joc no és en cap nivell. */
  daily?: { info: ReactNode; open(index: number): void };
}

/** El marc dels jocs de sèries. El tauler, el posa cada joc. */
export function SeriesScreen({ name, winTitle, game, onHome, onRanking, today, daily, left, ratio, status, stuck, tone, detail, shape,
  canUndo, canHint, canReset, onUndo, onReset, onHint, hint, action, below, tools, third, help, children }: Props) {
  const { path, play, won } = game;
  const index = daily ? null : game.index;
  const helpBox = useRef<HTMLDialogElement>(null);
  const chooser = useRef<HTMLDialogElement>(null);
  const open = daily?.open ?? game.open;
  return (
    <section className={'rj rj-' + name.replace('Remi', '').toLowerCase()} aria-label={name} data-no-app-swipe>
      <Head>
        <GameTop name={name} onHome={onHome} onRanking={onRanking} sound={game.sound} onSound={game.toggleSound}
          onHelp={() => helpBox.current?.showModal()} />
        <LevelBar path={path} index={index} onOpen={open} chooser={chooser} today={today} detail={daily?.info ?? detail} left={left} ratio={ratio} />
      </Head>
      <div className="rj-frame" style={{ '--cols': shape.cols, '--rows': shape.rows, '--shape': shape.cols / shape.rows } as CSSProperties}>
        {children}
      </div>
      {below}
      <div className="rj-message" data-stuck={stuck || tone === 'bad' || undefined} data-ok={tone === 'ok' || undefined}><span role="status">{status}</span>{action}</div>
      <Tools onUndo={onUndo} onHint={onHint} onReset={onReset} canUndo={canUndo} canHint={canHint} canReset={canReset} hint={hint} stuck={stuck}>{tools}</Tools>
      {index !== null && <SeriesDots path={path} index={index} />}
      {index !== null && won && <LevelWin path={path} index={index} title={winTitle} effort={play} third={third?.result(play.undos)} chooser={chooser} onOpen={open} onHome={onHome} />}
      <HelpDialog box={helpBox} third={third?.rule}>{help}</HelpDialog>
    </section>
  );
}
