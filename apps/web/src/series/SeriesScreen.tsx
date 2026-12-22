import { useRef, type CSSProperties, type ReactNode } from 'react';
import { plural } from '../ui/format';
import { colorOf, numberOf } from '../remisalts/puzzle';
import { GameTop, Head, HelpDialog, LevelBar, LevelWin, Tools, type InfoProps } from './Frame';
import type { Effort } from './progress';
import type { LevelPath } from './usePath';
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

interface FrameProps extends BoardProps {
  name: string;
  onHome(): void;
  onRanking?(): void;
  sound: boolean;
  onSound(): void;
  /** La línia del nivell o del repte del dia, amb la informació del tauler. */
  bar(info: InfoProps): ReactNode;
  /** La finestra de victòria. */
  win?: ReactNode;
  /** Als reptes d’Avui no hi ha circuit. Es continua amb els daus. */
  dice?: boolean;
}

/** El marc dels jocs de sèries. El tauler, el posa cada joc. */
export function SeriesFrame({ name, onHome, onRanking, sound, onSound, bar, win, dice, left, ratio, status, stuck, tone, detail, shape,
  canUndo, canHint, canReset, onUndo, onReset, onHint, hint, action, below, tools, third, help, children }: FrameProps) {
  const helpBox = useRef<HTMLDialogElement>(null);
  return (
    <section className={'rj rj-' + name.replace('Remi', '').toLowerCase()} aria-label={name} data-no-app-swipe>
      <Head>
        <GameTop name={name} onHome={onHome} onRanking={onRanking} sound={sound} onSound={onSound}
          onHelp={() => helpBox.current?.showModal()} />
        {bar({ detail, left, ratio })}
      </Head>
      <div className="rj-frame" style={{ '--cols': shape.cols, '--rows': shape.rows, '--shape': shape.cols / shape.rows } as CSSProperties}>
        {children}
      </div>
      {below}
      <div className="rj-message" data-stuck={stuck || tone === 'bad' || undefined} data-ok={tone === 'ok' || undefined}><span role="status">{status}</span>{action}</div>
      <Tools onUndo={onUndo} onHint={onHint} onReset={onReset} canUndo={canUndo} canHint={canHint} canReset={canReset} hint={hint} stuck={stuck}>{tools}</Tools>
      {win}
      <HelpDialog box={helpBox} third={third?.rule} dice={dice}>{help}</HelpDialog>
    </section>
  );
}

interface Props extends BoardProps {
  winTitle: string;
  /** El que torna `useSeries` amb el circuit del joc. */
  game: { index: number; play: Effort; won: boolean; path: LevelPath; open(index: number): void };
  onHome(): void;
}

/** Un joc amb circuit: el mapa s’obre en entrar i a cada victòria s’hi marca un número més. */
export function SeriesScreen({ winTitle, game, onHome, ...board }: Props) {
  const { index, path, play, won, open } = game;
  const map = useRef<HTMLDialogElement>(null);
  const way = { path, index, map, onOpen: open, onHome };
  return <SeriesFrame {...board} name={path.name} onHome={onHome} sound={path.sound} onSound={path.toggleSound}
    bar={info => <LevelBar {...way} {...info} />}
    win={won && <LevelWin {...way} title={winTitle} effort={play} third={board.third?.result(play.undos)} />} />;
}
