import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Tile, TileColor } from '@remigi/core';
import { Bulb } from './RemiCrackPeces';
import { Espurnes } from './RemiCrackEspurnes';
import type { Grid as CrackGrid } from '../remicrack/remicrack';
import { isChristmas } from '../remicrack/cami';
import './TretigisNadal.css';
import './RemiCrack.css';
import { ColorShape } from '../components/TileView';
import { takeSwapTutorial, TretigisGest } from './TretigisGest';
import { useCloudContext } from '../cloud/useCloud';
import { syncTretigis } from '../cloud/tretigisSync';
import { readRecord, saveRecord } from '../tretigis/record';
import { clearGame, loadGame, saveGame } from '../tretigis/partida';
import { holdUpdates } from '../pwa/updates';
import { createTretigisSound, type SoundSettings, type TretigisSound } from '../tretigis/so';
import { FallingIcon, RankingIcon, ShareIcon } from '../components/icons';
import { ResultShare, ResultWindow } from '../components/ResultWindow';
import { gameUrl } from '../ui/gameUrl';
import { modeShareUrl } from '../ui/shareUrl';
import { useGridSwipe } from '../ui/useGridSwipe';
import { whatsappUrl } from '../lliga/champion';
import {
  COLS,
  MAX_NUMBER,
  ROWS,
  SPAWN_COL,
  applyGravity,
  areAdjacent,
  cloneGrid,
  clearPlan,
  isBulb,
  type BulbLine,
  emptyGrid,
  fallInterval,
  findTile,
  inside,
  landingRow,
  NO_BURST,
  addDropClick,
  burstStillValid,
  type DropBurst,
  levelFor,
  stackHeight,
  createFestiveTileBag,
  usefulSwap,
  type Grid,
  type Pos,
} from '../tretigis/tretigis';

interface Props {
  onHome(): void;
  /** El nom amb què surts a la classificació. */
  playerName: string;
  /** Obre la classificació del Tretigis. */
  onRanking(): void;
}

/** L'enllaç que obre directament el Tretigis (vegeu `takeSharedLink` a `App`). */
export function tretigisUrl(base = gameUrl()): string {
  return modeShareUrl(base, 'tretigis');
}

/** El text per compartir: amb punts, un repte; sense, una invitació. */
export function tretigisShareText(score: number, url = tretigisUrl()): string {
  const head =
    score > 0
      ? `He fet ${score.toLocaleString('ca')} punts al Tretigis 🧩 Em superes?`
      : 'Juga al Tretigis 🧩: fes trios i escales amb les fitxes del Remigi que cauen.';
  return `${head}\n${url}`;
}

/**
 * Compartir el Tretigis: el menú de compartir del mòbil (WhatsApp, Telegram…)
 * o, a l'ordinador, WhatsApp. Amb punts, «Em superes?».
 */
function TretigisShare({ score, label = 'Comparteix' }: { score: number; label?: string }) {
  const [note, setNote] = useState<string | null>(null);
  const share = async () => {
    const text = tretigisShareText(score);
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ text, title: 'Tretigis · Remigi' });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    try {
      window.open(whatsappUrl(text), '_blank', 'noopener,noreferrer');
    } catch {
      setNote('No s’ha pogut obrir WhatsApp.');
    }
  };
  return (
    <>
      <button type="button" className="secondary tretigis-comparteix" aria-label={label} onClick={() => void share()}>
        <ShareIcon />
        <span>{label}</span>
      </button>
      {note && (
        <p className="small" role="status">
          {note}
        </p>
      )}
    </>
  );
}

/** Quant es veuen les fitxes que desapareixen abans de treure-les. */
const CLEAR_MS = 280;
const BULB_CLEAR_MS = 850;

type Phase = 'ready' | 'tutorial' | 'falling' | 'resolving' | 'paused' | 'over';

interface Falling {
  tile: Tile;
  row: number;
  col: number;
}

interface State {
  grid: Grid;
  falling: Falling | null;
  next: Tile;
  score: number;
  cleared: number;
  /** Fitxes col·locades (que han tocat a baix). */
  placed: number;
  phase: Phase;
  /** Fase on es tornarà en treure la pausa. */
  resumeTo: Phase;
  /** Les fitxes que estan a punt de desaparèixer (s'il·luminen). */
  clearing: Set<string>;
  lines: BulbLine[];
  swept: Pos[];
  bulbPoints: number;
  /** La fitxa triada per moure, pel seu identificador: la segueix encara que caigui. */
  selected: string | null;
  /** L'última cadena: «×2», «×3»... es mostra un moment. */
  chain: number;
  /** Línies de quatre del pas que s'està esborrant (bonificació). */
  bonus: number;
  /** La partida s'ha reprès de l'aparell (es diu a la pausa). */
  restored: boolean;
}

/** La partida desada, si n'hi ha, en pausa per reprendre-la; si no, una de nova. */
function initialState(draw: () => Tile): State {
  const saved = loadGame();
  if (!saved) return freshState(draw);
  return {
    ...freshState(draw),
    ...saved,
    phase: 'paused',
    // En reprendre es miren les combinacions; després, la fitxa que queia o una de nova.
    resumeTo: 'resolving',
    restored: true,
  };
}

function freshState(draw: () => Tile): State {
  return {
    grid: emptyGrid(),
    falling: null,
    next: draw(),
    score: 0,
    cleared: 0,
    placed: 0,
    phase: 'ready',
    resumeTo: 'falling',
    clearing: new Set(),
    lines: [],
    swept: [],
    bulbPoints: 0,
    selected: null,
    chain: 0,
    bonus: 0,
    restored: false,
  };
}

/** Una fitxa del Remigi dins d'una casella, amb el mateix aspecte que a la partida. */
function TretigisTile({ tile, className }: { tile: Tile; className?: string }) {
  const extra = className ? ` ${className}` : '';
  if (isBulb(tile)) {
    return <span className={`tile rc-fitxa rc-esp-bombeta rc-${tile.color} tretigis-fitxa tretigis-bombeta${extra}`}><Bulb /></span>;
  }
  if (tile.kind === 'joker') {
    return <span className={`tile tile-joker tretigis-fitxa${extra}`}>★</span>;
  }
  return (
    <span className={`tile tile-${tile.color} tretigis-fitxa${extra}`}>
      {tile.value}
      <ColorShape color={tile.color} />
    </span>
  );
}

/** Mateix raig i fragments del RemiCrack, adaptats a una graella de 6 × 10. */
function TretigisRays({ grid, lines, swept }: { grid: Grid; lines: BulbLine[]; swept: Pos[] }) {
  const fx = useMemo(() => {
    const pieces: CrackGrid = grid.map(row => row.map(t => t?.kind === 'number'
      ? { kind: 'tile', id: t.id, color: t.color, value: t.value }
      : null));
    const clearing = new Map(swept.map(({ row, col }) => [`${row},${col}`, 0]));
    return { pieces, clearing, impacts: new Map<string, number>(), cells: [], blasts: [] };
  }, [grid, swept]);
  return <>
    <Espurnes size={COLS} rows={ROWS} speed={1} grid={fx.pieces} cells={fx.cells}
      impacts={fx.impacts} clearing={fx.clearing} blasts={fx.blasts} />
    {lines.map(({ axis, index, origin }) => {
      const row = axis === 'row';
      const length = row ? COLS : ROWS;
      return <span key={axis + index} aria-hidden="true" className={`rc-raig rc-raig-${row ? 'fila' : 'columna'}`}
        style={{
          '--llarg': length, '--origen': `${(origin + 0.5) / length * 100}%`,
          top: row ? `calc(var(--rc-marge) + var(--rc-cel) * ${index})` : 'var(--rc-marge)',
          left: row ? 'var(--rc-marge)' : `calc(var(--rc-marge) + var(--rc-cel) * ${index})`,
        } as React.CSSProperties} />;
    })}
  </>;
}

/**
 * El fons (a l'ordinador i al mòbil): un mosaic de fitxes grans del Remigi,
 * difuminades perquè no es vegin nítides i no distreguin del tauler. Sempre el
 * mateix dibuix (no depèn de l'atzar) i quiet; al mòbil, amb fitxes més petites.
 */
const MOSAIC: readonly Tile[] = Array.from({ length: 96 }, (_, i) => {
  if (i % 23 === 11) return { id: `fons-${i}`, kind: 'joker' as const };
  const color = (['red', 'blue', 'black', 'orange'] as const)[(i * 3 + Math.floor(i / 12)) % 4]!;
  return { id: `fons-${i}`, kind: 'number' as const, color, value: 1 + ((i * 7 + Math.floor(i / 12) * 5) % 13) };
});

function TretigisFons() {
  return (
    <div className="tretigis-fons" aria-hidden="true">
      {MOSAIC.map((tile, i) => (
        <TretigisTile key={tile.id} tile={tile} className={i % 2 ? 'fons-gir-a' : 'fons-gir-b'} />
      ))}
    </div>
  );
}

/**
 * La graella després de moure la fitxa de `from` a `to`, o `null` si no es pot
 * o no canvia res. Tampoc es pot posar cap fitxa damunt de la que cau (la
 * travessaria en caure).
 */
function moveResult(current: State, from: Pos, to: Pos): Grid | null {
  if (!inside(current.grid, to)) return null;
  const falling = current.falling;
  if (falling && to.col === falling.col && to.row <= falling.row) return null;
  return usefulSwap(current.grid, from, to);
}

const COLOR_NAMES: Record<TileColor, string> = {
  red: 'vermell',
  blue: 'blau',
  black: 'negre',
  orange: 'groc',
};

/** El nom d'una fitxa per als lectors de pantalla: «5 vermell» o «Comodí». */
function tileName(tile: Tile): string {
  if (isBulb(tile)) return `Bola de Nadal: ${COLOR_NAMES[tile.color]}`;
  return tile.kind === 'joker' ? 'Comodí' : `${tile.value} ${COLOR_NAMES[tile.color]}`;
}

/**
 * Tretigis: les fitxes del Remigi cauen d'una en una i s'han de fer trios i
 * escales de tres, en horitzontal o en vertical. A l'ordinador la fitxa que
 * cau es mou amb les fletxes, i les ja posades es mouen clicant-ne una i
 * després la del costat. Al mòbil, tocant (o lliscant) una fitxa cap a la del
 * costat, i amb els botons de sota per a la que cau.
 */
export function TretigisScreen({ onHome, playerName, onRanking }: Props) {
  /* D'on surten les fitxes: un sac barrejat, en la proporció del Remigi (vegeu `createTileBag`). */
  const drawTile = useRef<() => Tile>(createFestiveTileBag());
  const state = useRef<State>(initialState(drawTile.current));
  const [, setVersion] = useState(0);
  const [record, setRecord] = useState(readRecord);
  /*
   * El rècord es desa a l'aparell tan bon punt se supera, no només en acabar:
   * si l'app es tanca a mitja partida, no es perd.
   */
  const savedRecord = useRef(record);
  const cloud = useCloudContext();
  const uid = cloud?.user?.uid ?? null;
  const alias = playerName || cloud?.user?.firstName || 'Jugador';
  /* Com ha anat la pujada del rècord a la classificació, per dir-ho en acabar. */
  const [synced, setSynced] = useState<'res' | 'pujant' | 'fet' | 'error'>('res');

  /*
   * Amb el compte: ajunta el rècord de l'aparell amb el de la classificació
   * (es queda el més alt) i hi puja el de l'aparell si és millor.
   */
  const sync = useCallback(
    (signedIn: string) => {
      setSynced('pujant');
      syncTretigis(signedIn, alias, readRecord())
        .then((best) => {
          saveRecord(best);
          setRecord((current) => Math.max(current, best));
          setSynced('fet');
        })
        .catch((error) => {
          console.warn('Tretigis:', error);
          setSynced('error');
        });
    },
    [alias],
  );
  useEffect(() => {
    if (uid) sync(uid);
  }, [uid, sync]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /**
   * El dit sobre la graella (`ui/useGridSwipe.ts`): lliscar una fitxa la mou
   * cap a aquell costat tan bon punt el dit avança; un toc la tria, o mou la
   * triada a la casella del costat. Les funcions es criden després de pintar.
   */
  const { handlers: swipeHandlers, cancel: cancelSwipe } = useGridSwipe({
    canStart: () => state.current.phase === 'falling',
    canSwipe: (pos) => Boolean(state.current.grid[pos.row]?.[pos.col]),
    onSwipe: (from, to) => {
      swap(from, to);
    },
    onTap: (pos) => tapCell(pos),
  });
  /* Els clics per deixar anar fitxes de cop: un per fitxa, en ordre (vegeu `addDropClick`). */
  const burst = useRef<DropBurst>(NO_BURST);
  const burstTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /* La fitxa que baixava quan es va prémer ↓: mantenir-la premuda no passa a la següent. */
  const softDropId = useRef<string | null>(null);
  /* La música i els efectes (el context d'àudio es crea en el primer gest). */
  const sound = useRef<TretigisSound | null>(null);
  sound.current ??= createTretigisSound();
  const [soundSettings, setSoundSettings] = useState<SoundSettings>(() => sound.current!.settings());
  const toggleSound = (key: keyof SoundSettings) => {
    const next = { ...soundSettings, [key]: !soundSettings[key] };
    sound.current?.setSettings(next);
    sound.current?.unlock();
    setSoundSettings(next);
  };

  const render = useCallback(() => setVersion((v) => v + 1), []);
  const s = state.current;
  const level = levelFor(s.cleared);

  const finish = useCallback(() => {
    const current = state.current;
    current.phase = 'over';
    current.falling = null;
    current.selected = null;
    clearGame();
    if (current.score > record) {
      saveRecord(current.score);
      savedRecord.current = Math.max(savedRecord.current, current.score);
      setRecord(current.score);
      if (uid) sync(uid);
    }
  }, [uid, sync, record]);

  /** Desa la partida a l'aparell (vegeu `tretigis/partida.ts`). */
  const persist = useCallback(() => {
    const current = state.current;
    if (current.phase === 'ready' || current.phase === 'tutorial' || current.phase === 'over') return;
    saveGame({
      grid: current.grid,
      falling: current.falling,
      next: current.next,
      score: current.score,
      cleared: current.cleared,
      placed: current.placed,
    });
  }, []);

  /** Treu una fitxa nova per dalt; si la casella ja és plena, s'ha acabat. */
  /* Es crida des de `spawn`, que es defineix abans que `drop`. */
  const dropFromBurstRef = useRef<() => void>(() => {});

  const spawn = useCallback(() => {
    const current = state.current;
    if (current.grid[0]![SPAWN_COL]) {
      finish();
      return;
    }
    current.falling = { tile: current.next, row: 0, col: SPAWN_COL };
    current.next = drawTile.current();
    current.phase = 'falling';
    // Clics pendents d'un doble o triple clic: aquesta també cau de cop, un moment després de sortir.
    if (burstStillValid(burst.current, Date.now())) {
      if (burstTimer.current) clearTimeout(burstTimer.current);
      burstTimer.current = setTimeout(() => dropFromBurstRef.current(), 120);
    } else {
      burst.current = NO_BURST;
    }
  }, [finish]);

  /**
   * Treu els trios i les escales, un pas de la cadena cada vegada (perquè es
   * vegi què desapareix), i després continua: amb la fitxa que queia, si n'hi
   * havia, o amb una de nova.
   */
  const resolve = useCallback(
    (chain = 1) => {
      const current = state.current;
      const plan = clearPlan(current.grid, chain);
      const matches = plan.removed;
      if (matches.length === 0) {
        if (current.falling) current.phase = 'falling';
        else spawn();
        // Si la fitxa triada ha desaparegut, ja no n'hi ha cap de triada.
        if (current.selected && !findTile(current.grid, current.selected)) current.selected = null;
        render();
        return;
      }
      current.phase = 'resolving';
      current.chain = chain;
      current.bonus = plan.bonus;
      current.lines = plan.lines;
      current.swept = plan.swept;
      current.bulbPoints = plan.bulbPoints;
      if (plan.lines.length) sound.current?.rays(plan.lines.map(l => l.axis));
      else sound.current?.clear(chain, current.bonus > 0);
      current.clearing = new Set(matches.map(({ row, col }) => current.grid[row]![col]!.id));
      render();
      timer.current = setTimeout(() => {
        const next = cloneGrid(current.grid);
        for (const { row, col } of matches) next[row]![col] = null;
        current.grid = applyGravity(next);
        current.score += plan.points;
        current.cleared += matches.length;
        current.clearing = new Set();
        current.lines = [];
        current.swept = [];
        current.bulbPoints = 0;
        resolve(chain + 1);
        persist();
      }, plan.lines.length ? BULB_CLEAR_MS : CLEAR_MS);
    },
    [render, spawn, persist],
  );

  /** La fitxa que cau toca a baix: es queda a la graella i es miren les combinacions. */
  const land = useCallback(() => {
    const current = state.current;
    const falling = current.falling;
    if (!falling) return;
    current.grid = cloneGrid(current.grid);
    current.grid[falling.row]![falling.col] = falling.tile;
    current.falling = null;
    current.placed += 1;
    resolve();
    persist();
  }, [resolve, persist]);

  const stepDown = useCallback(
    (manual: boolean) => {
      const current = state.current;
      const falling = current.falling;
      if (current.phase !== 'falling' || !falling) return;
      if (falling.row + 1 < ROWS && !current.grid[falling.row + 1]![falling.col]) {
        current.falling = { ...falling, row: falling.row + 1 };
        if (manual) current.score += 1;
        render();
      } else {
        land();
      }
    },
    [land, render],
  );

  const moveFalling = useCallback(
    (dx: number) => {
      const current = state.current;
      const falling = current.falling;
      if (current.phase !== 'falling' || !falling) return;
      const col = falling.col + dx;
      if (col < 0 || col >= COLS || current.grid[falling.row]![col]) return;
      current.falling = { ...falling, col };
      render();
    },
    [render],
  );

  const drop = useCallback(() => {
    const current = state.current;
    const falling = current.falling;
    if (current.phase !== 'falling' || !falling) return;
    const row = landingRow(current.grid, falling.col, falling.row);
    current.score += 2 * (row - falling.row);
    current.falling = { ...falling, row };
    sound.current?.hardDrop();
    land();
  }, [land]);

  /** Deixa anar la fitxa que cau si la ràfega de clics encara en té de pendents. */
  const dropFromBurst = useCallback(() => {
    const current = state.current;
    if (current.phase !== 'falling' || !current.falling || burst.current.pending <= 0) return;
    burst.current = { ...burst.current, pending: burst.current.pending - 1 };
    drop();
  }, [drop]);
  dropFromBurstRef.current = dropFromBurst;

  /** Un clic a ▼ (o espai, o ↑): una fitxa més a la ràfega, i cau la que toca. */
  const dropClick = useCallback(() => {
    burst.current = addDropClick(burst.current, Date.now());
    dropFromBurst();
  }, [dropFromBurst]);

  /** Mou la fitxa de `from` a la casella veïna `to` i la deixa triada per continuar movent-la. */
  const swap = useCallback(
    (from: Pos, to: Pos) => {
      const current = state.current;
      if (current.phase !== 'falling') return false;
      const tile = current.grid[from.row]?.[from.col];
      if (!tile) return false;
      const next = moveResult(current, from, to);
      if (!next) return false;
      current.grid = next;
      current.selected = tile.id;
      sound.current?.swap();
      resolve();
      return true;
    },
    [resolve],
  );

  // El callback és estable encara que es refresqui el rècord durant el tutorial.
  const spawnRef = useRef(spawn);
  spawnRef.current = spawn;
  const finishTutorial = useCallback(() => {
    const current = state.current;
    if (current.phase !== 'tutorial') return;
    if (document.hidden) {
      // No deixis caure la primera fitxa si s'ha canviat de pestanya.
      current.phase = 'paused';
      current.resumeTo = 'resolving';
    } else {
      spawnRef.current();
    }
    render();
  }, [render]);

  const start = useCallback(() => {
    if (state.current.phase === 'tutorial') return;
    // Dins del gest (clic o tecla): així el navegador deixa sonar l'àudio, també a l'iPhone.
    sound.current?.unlock();
    if (timer.current) clearTimeout(timer.current);
    // Cada partida comença amb un sac nou.
    drawTile.current = createFestiveTileBag();
    state.current = freshState(drawTile.current);
    clearGame();
    burst.current = NO_BURST;
    if (burstTimer.current) clearTimeout(burstTimer.current);
    cancelSwipe();
    softDropId.current = null;
    if (takeSwapTutorial()) state.current.phase = 'tutorial';
    else spawn();
    render();
  }, [render, spawn]);

  const togglePause = useCallback(() => {
    const current = state.current;
    if (current.phase === 'paused') {
      sound.current?.unlock();
      current.phase = current.resumeTo;
      current.restored = false;
      if (current.phase === 'resolving') resolve(current.chain || 1);
    } else if (current.phase === 'falling' || current.phase === 'resolving') {
      if (timer.current) clearTimeout(timer.current);
      current.resumeTo = current.phase;
      current.clearing = new Set();
      current.lines = [];
      current.swept = [];
      current.bulbPoints = 0;
      current.phase = 'paused';
    }
    render();
  }, [render, resolve]);

  /* La fitxa baixa sola, cada vegada més de pressa. */
  useEffect(() => {
    if (s.phase !== 'falling') return;
    /*
     * Cada pas calcula el seu interval (vegeu `fallInterval`): el ritme segueix
     * el progrés i l'alçada de la pila al moment, sense esperar a cap nivell.
     * Moure la fitxa no reinicia el compte, i així no es pot aturar la caiguda.
     */
    let id: ReturnType<typeof setTimeout>;
    const next = () => {
      const current = state.current;
      const ms = fallInterval(current.cleared, stackHeight(current.grid));
      sound.current?.setFallMs(ms);
      id = setTimeout(() => {
        stepDown(false);
        if (state.current.phase === 'falling') next();
      }, ms);
    };
    next();
    return () => clearTimeout(id);
  }, [s.phase, stepDown]);

  /* Si se supera el rècord a mitja partida, ja es desa a l'aparell. */
  useEffect(() => {
    if (s.score > savedRecord.current) {
      savedRecord.current = s.score;
      saveRecord(s.score);
    }
  });

  /*
   * Mentre hi ha una partida, i també a la pantalla final, una publicació nova
   * no recarrega la pàgina (la tancaria de cop i portaria a l'inici sense
   * veure el resultat): s'espera que se surti del Tretigis.
   */
  const inGame = s.phase === 'tutorial' || s.phase === 'falling' || s.phase === 'resolving' || s.phase === 'paused' || s.phase === 'over';
  useEffect(() => (inGame ? holdUpdates() : undefined), [inGame]);

  /* En amagar-se la pàgina o sortir, la partida es desa per reprendre-la. */
  useEffect(() => {
    const onHide = () => persist();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
      onHide();
    };
  }, [persist]);

  /* La música sona mentre es juga; en pausa o en acabar, s'atura. */
  const musicOn = (s.phase === 'falling' || s.phase === 'resolving') && soundSettings.music;
  useEffect(() => {
    if (musicOn) sound.current?.startMusic();
    else sound.current?.stopMusic();
  }, [musicOn]);

  /* Res no queda corrent (ni sonant) en sortir. */
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (burstTimer.current) clearTimeout(burstTimer.current);
      sound.current?.dispose();
      sound.current = null;
    },
    [],
  );

  /* Si es canvia de pestanya o d'app, es posa en pausa. */
  useEffect(() => {
    const onHidden = () => {
      const phase = state.current.phase;
      if (document.hidden && (phase === 'falling' || phase === 'resolving')) togglePause();
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, [togglePause]);

  /* Les tecles: fletxes per a la fitxa que cau, espai per deixar-la anar, P per a la pausa. */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const phase = state.current.phase;
      if (phase === 'tutorial') {
        if ([' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) event.preventDefault();
        return;
      }
      switch (event.key) {
        case 'ArrowLeft':
          moveFalling(-1);
          break;
        case 'ArrowRight':
          moveFalling(1);
          break;
        case 'ArrowDown': {
          // Mantenir ↓ premuda baixa la fitxa que cau, però no passa a la següent.
          const falling = state.current.falling;
          if (!event.repeat) softDropId.current = falling?.tile.id ?? null;
          if (falling && falling.tile.id === softDropId.current) stepDown(true);
          break;
        }
        case ' ':
        case 'ArrowUp':
          // Mantenir la tecla premuda no compta: cada pulsació és una fitxa.
          if (event.repeat) break;
          if (phase === 'ready' || phase === 'over') {
            if (event.key === ' ') start();
          } else {
            dropClick();
          }
          break;
        case 'p':
        case 'P':
          togglePause();
          break;
        case 'Escape':
          if (state.current.selected) {
            state.current.selected = null;
            render();
          } else return;
          break;
        default:
          return;
      }
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dropClick, moveFalling, render, start, stepDown, togglePause]);

  /* ---------- Clic i tacte sobre la graella ---------- */

  /** Un toc: tria la fitxa, o mou la triada a la casella del costat. */
  function tapCell(pos: Pos) {
    const current = state.current;
    if (current.phase !== 'falling') return;
    const tile = current.grid[pos.row]![pos.col];
    const selectedAt = current.selected ? findTile(current.grid, current.selected) : null;
    if (selectedAt && areAdjacent(selectedAt, pos)) {
      if (swap(selectedAt, pos)) return;
    }
    current.selected = tile && tile.id !== current.selected ? tile.id : null;
    render();
  }

  /* ---------- Pintat ---------- */

  const selectedAt = s.selected ? findTile(s.grid, s.selected) : null;
  const falling = s.falling;
  const ghostRow = falling ? landingRow(s.grid, falling.col, falling.row) : -1;
  const cells = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const tile = s.grid[row]![col];
      const isFalling = falling && falling.row === row && falling.col === col;
      const isGhost = falling && !isFalling && falling.col === col && ghostRow === row;
      const isTarget =
        selectedAt !== null && areAdjacent(selectedAt, { row, col }) && moveResult(s, selectedAt, { row, col }) !== null;
      const classes = ['tretigis-cel'];
      if (isTarget) classes.push('desti');
      if (s.swept.some(pos => pos.row === row && pos.col === col)) classes.push('tretigis-raig-cel');
      if (falling && falling.col === col && row <= ghostRow) classes.push('columna');
      let content = null;
      if (isFalling) {
        content = <TretigisTile tile={falling.tile} className="cau" />;
      } else if (tile) {
        const extra = [];
        if (tile.id === s.selected) extra.push('triada');
        if (s.clearing.has(tile.id)) extra.push('esborra');
        content = <TretigisTile tile={tile} className={extra.join(' ')} />;
      } else if (isGhost) {
        content = <span className="tretigis-fantasma" aria-hidden="true" />;
      }
      cells.push(
        <div
          key={`${row}-${col}`}
          className={classes.join(' ')}
          data-fila={row}
          data-col={col}
          role="gridcell"
          aria-selected={tile?.id === s.selected}
          aria-label={
            isFalling
              ? `Cau: ${tileName(falling.tile)}`
              : tile
                ? tileName(tile)
                : 'Buida'
          }
        >
          {content}
        </div>,
      );
    }
  }

  const playing = s.phase === 'falling' || s.phase === 'resolving';
  const christmas = isChristmas(new Date());

  return (
    <section className="tretigis" data-nadal={christmas || undefined} data-no-app-swipe>
      <TretigisFons />
      {christmas && <div className="tretigis-neu" aria-hidden="true" />}
      <div className="row mode-cap tretigis-cap">
        <h2>Tretigis</h2>
        <div className="tretigis-cap-botons">
          <button
            type="button"
            className="secondary tretigis-so"
            aria-pressed={soundSettings.music}
            aria-label={soundSettings.music ? 'Música activada' : 'Música desactivada'}
            title={soundSettings.music ? 'Apaga la música' : 'Engega la música'}
            onClick={() => toggleSound('music')}
          >
            <span aria-hidden="true">♫</span>
          </button>
          <button
            type="button"
            className="secondary tretigis-so"
            aria-pressed={soundSettings.effects}
            aria-label={soundSettings.effects ? 'Efectes de so activats' : 'Efectes de so desactivats'}
            title={soundSettings.effects ? 'Apaga els efectes' : 'Engega els efectes'}
            onClick={() => toggleSound('effects')}
          >
            <span aria-hidden="true">{soundSettings.effects ? '🔊' : '🔇'}</span>
          </button>
          <TretigisShare score={Math.max(record, s.score)} />
          <button type="button" className="secondary" onClick={onHome}>
            ← Inici
          </button>
        </div>
      </div>

      <div className="tretigis-joc">
        <div className="tretigis-marcador" aria-live="polite">
          <div className="tretigis-dada">
            <span>Punts</span>
            <strong>{s.score}</strong>
          </div>
          <div className="tretigis-dada">
            <span>Nivell</span>
            <strong>{level}</strong>
          </div>
          <div className="tretigis-dada">
            <span>Rècord</span>
            <strong>{Math.max(record, s.score)}</strong>
          </div>
          <div className="tretigis-dada tretigis-seguent">
            <span>Següent</span>
            <TretigisTile tile={s.next} />
          </div>
          <button
            type="button"
            className="secondary tretigis-pausa"
            onClick={togglePause}
            disabled={!playing && s.phase !== 'paused'}
          >
            {s.phase === 'paused' ? 'Continua' : 'Pausa'}
          </button>
        </div>

        <div className="tretigis-tauler-embolcall">
          <div
            className="tretigis-tauler"
            role="grid"
            aria-label="Graella del Tretigis"
            data-colocades={s.placed}
            style={{ gridTemplateColumns: `repeat(${COLS}, var(--cel))` }}
            {...swipeHandlers}
          >
            {christmas && <div className="tretigis-neu" aria-hidden="true" />}
            {cells}
            {s.lines.length > 0 && <TretigisRays grid={s.grid} lines={s.lines} swept={s.swept} />}
          </div>
          {s.phase === 'resolving' && (s.chain > 1 || s.bonus > 0 || s.lines.length > 0) && (
            <div className="tretigis-cadena">
              {s.lines.length > 0 && <span className="tretigis-quatre">+{s.bulbPoints} · Nadal!</span>}
              {s.bonus > 0 && <span className="tretigis-quatre">Quatre! +{50 * s.bonus * s.chain}</span>}
              {s.chain > 1 && <span>×{s.chain}</span>}
            </div>
          )}

          {s.phase === 'tutorial' && <TretigisGest onDone={finishTutorial} />}
          {s.phase === 'ready' && (
            <div className="tretigis-capa">
              <h3>Tretigis</h3>
              <p>
                Les fitxes cauen d’una en una. Fes <strong>trios</strong> (el mateix número en tres colors) o{' '}
                <strong>escales</strong> (tres números seguits del mateix color), en horitzontal o en vertical, i
                desapareixen.
              </p>
              <p className="tretigis-nomes-ordinador">
                Mou la fitxa que cau amb <kbd>←</kbd> <kbd>→</kbd>, baixa-la amb <kbd>↓</kbd> i deixa-la anar amb{' '}
                <kbd>espai</kbd> (dos o tres cops seguits, les següents també). Clica una fitxa posada i després la del
                costat per intercanviar-les.
              </p>
              <p className="tretigis-nomes-mobil">
                Mou la fitxa que cau amb els botons de sota; ▼ la deixa anar (dos o tres tocs seguits, les següents
                també). Per intercanviar dues fitxes posades, llisca’n una cap a la del costat o toca-les una rere
                l’altra.
              </p>
              <p className="small">
                Fitxes de l’1 al {MAX_NUMBER} en quatre colors i algun comodí (★), que fa de qualsevol fitxa. Una
                línia de quatre (els quatre colors o una escala de quatre) dona 50 punts més. Les boles de Nadal esborren tota la fila o columna quan completen un trio de tres colors diferents o una escala del seu color, fent del número que falta segons la seva posició; sumen els números eliminats.
              </p>
              <div className="row tretigis-capa-botons">
                <button type="button" onClick={start}>
                  Comença
                </button>
                <button type="button" className="secondary" onClick={onRanking}>
                  Classificació
                </button>
              </div>
            </div>
          )}
          {s.phase === 'paused' && (
            <div className="tretigis-capa">
              <h3>{s.restored ? 'Partida desada' : 'En pausa'}</h3>
              {s.restored && (
                <p>
                  Continua on eres: <strong>{s.score.toLocaleString('ca')}</strong> punts.
                </p>
              )}
              <div className="row tretigis-capa-botons">
                <button type="button" onClick={togglePause}>
                  Continua
                </button>
                {s.restored && (
                  <button type="button" className="secondary" onClick={start}>
                    Partida nova
                  </button>
                )}
              </div>
            </div>
          )}
          {s.phase === 'over' && (
            <div className="tretigis-capa tretigis-final" role="dialog" aria-label="Fi de la partida">
              {/* El resultat, gran i al centre de la pantalla. */}
              <ResultWindow
                section="tretigis"
                layout="centre"
                tone={s.score > 0 && s.score >= record ? 'guanya' : 'neutre'}
                icon={<FallingIcon />}
                kicker="Tretigis"
                title="Fi de la partida"
                figure={s.score.toLocaleString('ca')}
                unit="punts"
                figureClassName="tretigis-resultat"
                headline={s.score > 0 && s.score >= record ? '🏆 Nou rècord!' : 'S’ha omplert!'}
                stats={[
                  { label: 'Eliminades', value: s.cleared },
                  { label: 'Rècord', value: Math.max(record, s.score).toLocaleString('ca') },
                ]}
                actions={
                  <>
                    <button type="button" onClick={start}>
                      ↻ Torna a jugar
                    </button>
                    <button type="button" className="secondary" onClick={onHome}>
                      ← Inici
                    </button>
                    <button type="button" className="fr-enllac" onClick={onRanking}>
                      <RankingIcon /> Classificació
                    </button>
                  </>
                }
                share={
                  <ResultShare text={tretigisShareText(s.score)} title="Tretigis · Remigi" fallback="whatsapp">
                    Comparteix <span className="dia-compartir-repte">· Em superes?</span>
                  </ResultShare>
                }
              >
                <p className="tretigis-sync">
                  {!uid
                    ? 'Entra amb Google (a l’inici) per sortir a la classificació.'
                    : synced === 'pujant'
                      ? 'Desant el rècord a la classificació…'
                      : synced === 'error'
                        ? 'No s’ha pogut desar el rècord a la classificació; es tornarà a provar.'
                        : `El teu rècord a la classificació: ${record.toLocaleString('ca')} punts.`}
                </p>
              </ResultWindow>
            </div>
          )}
        </div>

        <div className="tretigis-controls" aria-label="Mou la fitxa que cau">
          <button
            type="button"
            className="tretigis-fletxa"
            onClick={() => moveFalling(-1)}
            disabled={s.phase !== 'falling'}
            aria-label="Mou la fitxa a l’esquerra"
          >
            ◀
          </button>
          <button
            type="button"
            className="tretigis-fletxa tretigis-baixa"
            onClick={dropClick}
            disabled={s.phase !== 'falling' && s.phase !== 'resolving'}
            aria-label="Deixa anar la fitxa"
          >
            ▼
          </button>
          <button
            type="button"
            className="tretigis-fletxa"
            onClick={() => moveFalling(1)}
            disabled={s.phase !== 'falling'}
            aria-label="Mou la fitxa a la dreta"
          >
            ▶
          </button>
        </div>
      </div>
    </section>
  );
}
