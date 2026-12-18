import { queueDailyResult } from '../cloud/miniGameSync';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { GestureGuide, type GuideVisit } from '../components/GestureGuide';
import { usePianoMusic } from '../piano/usePianoMusic';
import { useMusicPrefs } from '../musica/useMusicPrefs';
import { SoundToggle } from '../components/SoundToggle';
import { BackIcon, DausIcon, HelpIcon, RankingIcon, BurstIcon } from '../components/icons';
import { ResultShare, ResultWindow } from '../components/ResultWindow';
import { dayKey, msUntilNextDay } from '../dia/daily';
import { holdUpdates } from '../pwa/updates';
import { modeShareUrl } from '../ui/shareUrl';
import { gameUrl } from '../ui/gameUrl';
import { useGridSwipe, cellFromTarget, type GridPos } from '../ui/useGridSwipe';
import { areAdjacent, isActive } from '../remicrack/remicrack';
import {
  applyAction,
  boardMoves,
  rackDrops,
  findCombos,
  shapeMask,
  type Action,
  type Game,
  type Grid,
  type Outcome,
  type PlayResult,
  type Pos,
  type TilePiece,
} from '../remicrackdia/motor';
import { dailyGame, trainingGame } from '../remicrackdia/diari';
import { pieceName } from '../remicrackdia/noms';
import { dailyStart, exportHistory, loadStore, restore, resultOf, saveStore, shareDate, shareText, storeGame, type RcdStore, type Result } from '../remicrackdia/desat';
import { CHAIN_BOOST, HELPS, LAST_MOVES, TOTAL_MOVES, type HelpId } from '../remicrackdia/regles';
import { createRcdSound, type RcdSound } from '../remicrackdia/so';
import { Faristol } from './RemiCrackFaristol';
import { PieceView } from './RemiCrackPeces';
import { RemiCrackHelpIcon } from './RemiCrackAjudes';
import { HowToPlay } from './RemicrackDiaAjuda';
import './RemiCrack.css';
import './RemicrackDia.css';

interface Props {
  onHome(): void;
  /** Obre la classificació del RemiCrack del dia. */
  onRanking(): void;
}

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
const key = (p: Pos) => `${p.row}-${p.col}`;

/** Els temps de l'animació d'una eliminació (ms). */
const TIMES = { swap: 180, focus: 800, sweep: 460, fall: 540 };
const QUICK = { swap: 0, focus: 120, sweep: 80, fall: 0 };


/** Les icones de les ajudes del mapa que fan el mateix (només la icona). */
const HELP_ICON = { pista: 'pista', canvi: 'noves', lliure: 'canvi', cadenes: 'cadenes' } as const;
const HELP_NAME: Record<HelpId, string> = { pista: 'Pista', canvi: 'Canvia-les totes', lliure: 'Intercanvi lliure', cadenes: 'Cadenes ×2' };

/**
 * El RemiCrack del dia: un repte diari, igual per a tothom, independent del
 * camí del RemiCrack. 15 jugades per fer tants punts com es pugui, amb el
 * faristol compacte de tres fitxes obert des de la primera jugada. Es desa
 * després de cada acció i es reprèn exactament; un sol intent puntuable per
 * dia. Després, entrenaments a l'atzar sense classificació.
 */
export function RemicrackDiaScreen({ onHome, onRanking }: Props) {
  const guideVisit = useRef(false);
  const [today, setToday] = useState(() => dayKey());
  useEffect(() => {
    let timer: number;
    const refresh = () => {
      window.clearTimeout(timer);
      setToday(dayKey());
      timer = window.setTimeout(refresh, Math.min(60000, msUntilNextDay() + 50));
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);

  const [store, setStore] = useState(() => loadStore(today));
  const storeRef = useRef(store);
  const update = useCallback((fn: (s: RcdStore) => RcdStore) => {
    const next = fn(storeRef.current);
    storeRef.current = next;
    saveStore(next);
    setStore(next);
  }, []);
  const [loadedDay, setLoadedDay] = useState(today);
  useEffect(() => {
    if (today === loadedDay) return;
    const fresh = loadStore(today);
    storeRef.current = fresh;
    setStore(fresh);
    setLoadedDay(today);
    setKind('diari');
  }, [today, loadedDay]);

  const [kind, setKind] = useState<'diari' | 'entrenament'>('diari');
  const [help, setHelp] = useState(false);
  const [sound] = useState(() => createRcdSound(store.sound));
  useEffect(() => sound.setEnabled(store.sound), [sound, store.sound]);
  useEffect(() => () => sound.setEnabled(false), [sound]);
  useEffect(() => holdUpdates(), []);

  const dailyDone = store.daily[today] ?? null;
  /** L'entrenament en curs (el que hi havia a mitges o un de nou). */
  const [training, setTraining] = useState<Game | null>(null);
  const train = useCallback(() => {
    const play = storeRef.current.training.play;
    setTraining(play ? restore(play) : trainingGame(dayKey()));
    setKind('entrenament');
  }, []);

  // La partida del dia es reprodueix un cop per dia (després, l'estat és al joc).
  const daily = useMemo(() => {
    const s = storeRef.current;
    const done = s.daily[today];
    if (done) return restore({ start: dailyStart(today), version: done.version, actions: done.actions });
    return s.play ? restore(s.play) : dailyGame(today);
    // També en tornar de l'entrenament: el repte pot haver avançat o acabat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, kind]);
  const initial = kind === 'entrenament' && training ? training : daily;
  const gameKey = initial.kind === 'diari' ? `diari-${initial.day}` : `entrenament-${initial.seed}`;

  return (
    <section className="rcd" data-mode={initial.kind} data-no-app-swipe>
      <DiaGame
        guideVisit={guideVisit}
        key={gameKey}
        initial={initial}
        today={today}
        store={store}
        update={update}
        sound={sound}
        dailyDone={dailyDone}
        onHome={onHome}
        onRanking={onRanking}
        onHelp={() => setHelp(true)}
        onTrain={train}
        onDaily={() => setKind('diari')}
        onStale={() => setToday(dayKey())}
      />
      {help && <HowToPlay legacy={initial.version === 'rcd-3'} onClose={() => setHelp(false)} onExport={() => exportHistory(storeRef.current, today)} />}
    </section>
  );
}

interface GameProps {
  guideVisit: GuideVisit;
  initial: Game;
  today: string;
  store: RcdStore;
  update(fn: (s: RcdStore) => RcdStore): void;
  sound: RcdSound;
  dailyDone: Result | null;
  onHome(): void;
  onRanking(): void;
  onHelp(): void;
  onTrain(): void;
  onDaily(): void;
  onStale(): void;
}

type Sel = (({ kind: 'board'; pos: Pos } | { kind: 'rack'; slot: number }) & { target?: Pos }) | null;

interface View {
  grid: Grid;
  /** Classe de cada casella: `combo` (brilla), `barre` (s'escombra), `nou` (fitxa nova). */
  marks: Record<string, string>;
  /** Peces que es mouen: d'on venen (en caselles) i com (caure o lliscar). */
  moves: Record<string, { dr: number; dc: number; how: 'cau' | 'llisca' }>;
  label?: string;
  popup: { text: string; row: number; col: number; chain: boolean } | null;
}

function DiaGame({ guideVisit, initial, today, store, update, sound, dailyDone, onHome, onRanking, onHelp, onTrain, onDaily, onStale }: GameProps) {
  usePianoMusic('remicrack');
  const [music, setMusic] = useMusicPrefs();
  const toggleMusic = () => setMusic({ ...music, on: !music.on, volume: music.volume > 0 ? music.volume : 60 });
  const [game, setGame] = useState(initial);
  const gameRef = useRef(game);
  gameRef.current = game;
  const mask = useMemo(() => shapeMask(game.shape), [game.shape]);
  const [view, setView] = useState<View | null>(null);
  const [sel, setSel] = useState<Sel>(null);
  const [tool, setTool] = useState<'lliure' | null>(null);
  const [rackFresh, setRackFresh] = useState<number | null>(null);
  const [jokerFlash, setJokerFlash] = useState<string | null>(null);
  const [shake, setShake] = useState<string[]>([]);
  const [confirmBoost, setConfirmBoost] = useState(false);
  const [showResult, setShowResult] = useState(game.finished);
  const [note, setNote] = useState<string | null>(null);
  const busy = useRef(false);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);
  const times = reducedMotion() ? QUICK : TIMES;

  const daily = game.kind === 'diari';
  const result = useMemo(() => (game.finished ? (daily ? dailyDone ?? resultOf(game) : resultOf(game)) : null), [game, daily, dailyDone]);

  /** Desa la partida (després de cada acció). */
  const persist = (next: Game) => update((s) => storeGame(s, next));

  const flashError = (cells: Pos[]) => {
    sound.reject();
    setShake(cells.map(key));
    window.setTimeout(() => alive.current && setShake([]), 380);
  };

  /** Mostra una jugada (la cadena pas a pas) i, al final, la desa. */
  const animate = async (res: PlayResult, before: Game, action: Action) => {
    busy.current = true;
    const t = times;
    // La jugada feta: les dues fitxes intercanviades (llisquen) o la del faristol al tauler.
    const placedMoves: View['moves'] = {};
    if (action.t === 'swap' || action.t === 'lliure') {
      const a = res.placed[action.a.row]![action.a.col]!;
      const b = res.placed[action.b.row]![action.b.col]!;
      placedMoves[a.id] = { dr: action.b.row - action.a.row, dc: action.b.col - action.a.col, how: 'llisca' };
      placedMoves[b.id] = { dr: action.a.row - action.b.row, dc: action.a.col - action.b.col, how: 'llisca' };
    }
    const marks0: Record<string, string> = action.t === 'rack' ? { [key(action.at)]: 'nou' } : {};
    if (action.t === 'rack') setRackFresh(action.slot);
    // El motor ja sap si gasta jugada. Els punts arriben amb cada eliminació.
    setGame({ ...before, movesLeft: res.game.movesLeft, rack: res.game.rack });
    if (res.steps.length) {
      setView({ grid: res.placed, marks: marks0, moves: placedMoves, popup: null });
      await wait(t.swap);
      for (const step of res.steps) {
        if (!alive.current) return;
        const marks: Record<string, string> = {};
        const groups = findCombos(step.before, mask, step.lines.map(l => l.id));
        const kinds = new Set(groups.map(g => g.kind));
        const names = [];
        if (kinds.has('escala')) names.push('Escala');
        if (kinds.has('quartet')) names.push('Quartet');
        if (groups.some(g => g.kind === 'trio' && !groups.some(q => q.kind === 'quartet' &&
          q.line === g.line && g.cells.every(c => q.cells.some(p => key(c) === key(p)))))) names.push('Trio');
        for (const group of groups) {
          for (const cell of group.cells) {
            const id = key(cell);
            marks[id] = group.kind === 'escala' ? 'combo escala' : marks[id] ?? 'combo';
          }
        }
        const label = names.join(' + ');
        setView({ grid: step.before, marks, moves: {}, popup: null, label });
        sound.match(kinds.has('escala'), kinds.has('quartet'), step.index, t.focus);
        await wait(t.focus);
        if (!alive.current) return;
        const sweep = { ...marks };
        for (const p of step.cleared) sweep[key(p)] ??= 'barre';
        setGame(current => ({ ...current, score: current.score + step.points }));
        const center = step.combo.reduce((acc, p) => ({ row: acc.row + p.row / step.combo.length, col: acc.col + p.col / step.combo.length }), { row: 0, col: 0 });
        setView({
          grid: step.before,
          marks: sweep,
          label,
          moves: {},
          popup: { text: step.multiplier > 1 ? `×${String(step.multiplier).replace('.', ',')}  +${step.points}` : `+${step.points}`,
            row: center.row, col: Math.max(1.5, Math.min(5.5, center.col)), chain: step.index > 0 },
        });
        sound.clear(step.index, step.lines.length);
        await wait(t.sweep);
        if (!alive.current) return;
        // Cau tot alhora: les que eren a sobre i les noves, des de dalt de la columna.
        const from = new Map<string, Pos>();
        step.before.forEach((r, ri) => r.forEach((p, ci) => p && from.set(p.id, { row: ri, col: ci })));
        const moves: View['moves'] = {};
        step.after.forEach((r, ri) =>
          r.forEach((p, ci) => {
            if (!p) return;
            const entered = step.entered.find((e) => e.id === p.id);
            const old = from.get(p.id);
            if (entered) moves[p.id] = { dr: -(entered.drop + 0.6), dc: 0, how: 'cau' };
            else if (old && old.row !== ri) moves[p.id] = { dr: old.row - ri, dc: 0, how: 'cau' };
            void ci;
          }),
        );
        setView({ grid: step.after, marks: {}, moves, popup: null });
        await wait(t.fall);
      }
    } else if (action.t === 'lliure') {
      setView({ grid: res.placed, marks: {}, moves: placedMoves, popup: null });
      await wait(t.swap);
    }
    if (!alive.current) return;
    setView(null);
    setGame(res.game);
    setRackFresh(null);
    persist(res.game);
    if (res.game.finished && res.game.kind === 'diari') queueDailyResult('remicrackdia', res.game.day);
    if (res.joker) {
      setJokerFlash(key(res.joker));
      window.setTimeout(() => alive.current && setJokerFlash(null), 1400);
    }
    busy.current = false;
    if (res.game.finished) {
      sound.finish();
      window.setTimeout(() => alive.current && setShowResult(true), reducedMotion() ? 200 : 700);
    }
  };

  /** Fa una acció del jugador. Les que no valen no canvien res (ni gasten res). */
  const act = (action: Action): Outcome | null => {
    if (busy.current) return null;
    const current = gameRef.current;
    if (current.finished) return null;
    if (current.kind === 'diari' && dayKey() !== current.day) {
      onStale();
      return null;
    }
    sound.unlock();
    const out = applyAction(current, action);
    if (!out.ok) return out;
    setSel(null);
    if (action.t === 'lliure' || action.t === 'swap') setTool(null);
    if (out.result.steps.length || action.t === 'lliure' || action.t === 'rack') void animate(out.result, current, action);
    else {
      setGame(out.result.game);
      persist(out.result.game);
    }
    return out;
  };

  /** Un intercanvi entre dues veïnes (lliure, si l'ajuda està triada). */
  const trySwap = async (a: Pos, b: Pos) => {
    if (busy.current) return;
    const action: Action = tool === 'lliure' ? { t: 'lliure', a, b } : { t: 'swap', a, b };
    const out = act(action);
    if (!out || out.ok) return;
    // No combina: les dues fitxes van i tornen, i no es gasta res.
    busy.current = true;
    sound.reject();
    const g = gameRef.current;
    const grid = g.grid.map((r) => [...r]);
    const pa = grid[a.row]![a.col]!;
    const pb = grid[b.row]![b.col]!;
    grid[a.row]![a.col] = pb;
    grid[b.row]![b.col] = pa;
    if (areAdjacent(a, b) && pa && pb) {
      setView({
        grid,
        marks: { [key(a)]: 'error', [key(b)]: 'error' },
        moves: { [pa.id]: { dr: a.row - b.row, dc: a.col - b.col, how: 'llisca' }, [pb.id]: { dr: b.row - a.row, dc: b.col - a.col, how: 'llisca' } },
        popup: null,
      });
      await wait(times.swap + 120);
      if (!alive.current) return;
      setView({
        grid: g.grid,
        marks: {},
        moves: { [pa.id]: { dr: b.row - a.row, dc: b.col - a.col, how: 'llisca' }, [pb.id]: { dr: a.row - b.row, dc: a.col - b.col, how: 'llisca' } },
        popup: null,
      });
      await wait(times.swap);
    }
    if (!alive.current) return;
    setView(null);
    setSel(null);
    busy.current = false;
  };

  const tryRack = (slot: number, at: Pos) => {
    const out = act({ t: 'rack', slot, at });
    if (out && !out.ok) flashError([at]);
  };

  const live = !game.finished && !view;
  const swipe = useGridSwipe({
    canStart: (pos) => live && !busy.current && isActive(mask, pos),
    canSwipe: () => sel?.kind !== 'rack',
    onSwipe: (from, to) => {
      if (!isActive(mask, to)) return;
      void trySwap(from, to);
    },
    onTap: (pos) => tapCell(pos),
  });

  const tapCell = (pos: GridPos) => {
    if (!live || busy.current || !isActive(mask, pos)) return;
    sound.unlock();
    if (sel?.kind === 'rack') {
      tryRack(sel.slot, pos);
      return;
    }
    if (sel?.kind === 'board') {
      if (sel.pos.row === pos.row && sel.pos.col === pos.col) {
        setSel(null);
        return;
      }
      if (areAdjacent(sel.pos, pos)) {
        void trySwap(sel.pos, pos);
        return;
      }
    }
    sound.tap();
    setSel({ kind: 'board', pos });
  };

  const pickRack = (slot: number) => {
    if (!live || busy.current) return;
    sound.unlock();
    sound.tap();
    setTool(null);
    setSel((s) => (s?.kind === 'rack' && s.slot === slot ? null : { kind: 'rack', slot }));
  };

  /* ---------- Arrossegar una fitxa del faristol fins al tauler ---------- */
  const drag = useRef<{ slot: number; x: number; y: number; id: number; moved: boolean } | null>(null);
  const [ghost, setGhost] = useState<{ slot: number; x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const rackHandlers = {
    onPointerDown(e: React.PointerEvent) {
      if (!live || busy.current) return;
      const btn = (e.target as Element).closest('.rc-faristol-fitxa');
      if (!btn) return;
      const slot = [...btn.parentElement!.children].indexOf(btn);
      // Sense capturar encara el dit: un toc ha d'arribar al botó de la fitxa (triar-la).
      drag.current = { slot, x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
      dragged.current = false;
    },
    onPointerMove(e: React.PointerEvent) {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) return;
      if (!d.moved) {
        try {
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
        } catch {
          /* Sense captura, també es pot tocar i tocar. */
        }
      }
      d.moved = true;
      setGhost({ slot: d.slot, x: e.clientX, y: e.clientY });
    },
    onPointerUp(e: React.PointerEvent) {
      const d = drag.current;
      drag.current = null;
      if (!d || d.id !== e.pointerId || !d.moved) return;
      dragged.current = true;
      setGhost(null);
      const pos = cellFromTarget(document.elementFromPoint(e.clientX, e.clientY));
      if (pos && isActive(mask, pos)) tryRack(d.slot, pos);
    },
    onPointerCancel() {
      drag.current = null;
      setGhost(null);
    },
    onClickCapture(e: React.MouseEvent) {
      // Després d'arrossegar no es tria la fitxa (el clic que ve darrere).
      if (dragged.current) {
        e.stopPropagation();
        dragged.current = false;
      }
    },
  };

  /* ---------- Ajudes ---------- */
  const pickHelp = (id: HelpId) => {
    if (!live || busy.current) return;
    sound.unlock();
    if (id === 'pista') {
      const out = act({ t: 'pista' });
      const hint = out?.ok ? out.result.hint : undefined;
      if (hint) {
        setTool(null);
        setSel('slot' in hint ? { kind: 'rack', slot: hint.slot, target: hint.at } : { kind: 'board', pos: hint.a, target: hint.b });
        sound.tap();
      }
      return;
    }
    if (id === 'lliure') {
      setSel(null);
      setTool((t) => (t === 'lliure' ? null : 'lliure'));
      return;
    }
    if (id === 'cadenes' && game.movesLeft < CHAIN_BOOST.moves && !confirmBoost) {
      setConfirmBoost(true);
      return;
    }
    setConfirmBoost(false);
    const out = act(id === 'canvi' ? { t: 'canvi' } : { t: 'cadenes' });
    if (out?.ok && id === 'canvi') {
      setNote('Fitxes noves');
      window.setTimeout(() => alive.current && setNote(null), 1200);
    }
  };

  const grid = view?.grid ?? game.grid;
  const marks = view?.marks ?? {};
  const moves = view?.moves ?? {};
  const selKey = sel?.kind === 'board' ? key(sel.pos) : null;
  const last = game.movesLeft > 0 && game.movesLeft <= LAST_MOVES;
  const url = modeShareUrl(gameUrl(), 'remicrackdia');

  return (
    <>
      {live && !game.actions.length && (
        <GestureGuide game="remicrackdia" visit={guideVisit} gestures={(second) => {
          const cell = ({ row, col }: Pos) => `.rcd-casella[data-fila="${row}"][data-col="${col}"]`;
          const swaps = boardMoves(grid, mask).map(({ a, b }) => ({
            from: cell(a), to: cell(b),
            piece: <PieceView piece={grid[a.row]![a.col]!} />,
            swap: <PieceView piece={grid[b.row]![b.col]!} />,
          }));
          const drops = rackDrops(grid, mask, game.rack).map(({ slot, at }) => ({
            from: `.rcd-faristol .rc-faristol-fitxa:nth-child(${slot + 1})`,
            to: cell(at), piece: <PieceView piece={game.rack.tiles[slot]} />,
          }));
          return second ? [...drops, ...swaps] : [...swaps, ...drops];
        }} />
      )}
      <header className="rcd-cap">
        <button type="button" className="rcd-rodo" onClick={onHome} aria-label="Torna a l’inici" title="Inici">
          <BackIcon />
        </button>
        <div className="rcd-marca">
          <h2 className="rcd-titol">RemiCrack del dia</h2>
          <p className="rcd-subtitol">{daily ? shareDate(game.day) : 'Entrenament · sense classificació'}</p>
        </div>
        <div className="rcd-cap-dreta">
          <button type="button" className="rcd-rodo" onClick={onHelp} aria-label="Com es juga" title="Com es juga">
            <HelpIcon />
          </button>
          <button type="button" className="rcd-rodo" onClick={onRanking} aria-label="Classificació" title="Classificació">
            <RankingIcon />
          </button>
          <SoundToggle kind="music" on={music.on && music.volume > 0} onToggle={toggleMusic} className="rcd-rodo" />
          <SoundToggle kind="effects" on={store.sound} onToggle={() => update((s) => ({ ...s, sound: !s.sound }))} className="rcd-rodo" />
        </div>
      </header>

      <div className="rcd-marcador">
        <span className="rcd-xifra" aria-label={`Punts: ${game.score}`}>
          <strong key={game.score}>{game.score}</strong>
          <small>punts</small>
        </span>
        <span className="rcd-estat" role="status">
          {view?.label ?? (tool === 'lliure'
            ? 'Intercanvi lliure: dues fitxes veïnes'
            : sel?.target ? 'Toca la fitxa marcada en verd' : note ?? (game.finished ? 'Partida acabada' : last ? `Últimes ${LAST_MOVES} jugades` : game.boost > 0 ? `Cadenes ×2 · ${game.boost}` : ''))}
        </span>
        <span className={last ? 'rcd-xifra rcd-jugades darreres' : 'rcd-xifra rcd-jugades'} aria-label={`Jugades que queden: ${game.movesLeft} de ${TOTAL_MOVES}`}>
          <strong key={game.movesLeft}>{game.movesLeft}</strong>
          <span className="rcd-jugades-info">
            {game.movesLeft === 1 ? 'jugada' : 'jugades'}
            <span className="rcd-reserva" aria-hidden="true">
              <span style={{ width: `${100 * game.movesLeft / TOTAL_MOVES}%` }} />
            </span>
          </span>
        </span>
      </div>

      <div className="rcd-joc" style={{ '--rcd-n': 8 } as CSSProperties}>
        <div className="rcd-previsions" aria-label="Les fitxes que entraran">
          {game.previews.slice(0, 8).map((p, c) => (
            <span key={c} className="rcd-previsio" aria-label={p ? `Columna ${c + 1}: entrarà un ${pieceName(p)}` : undefined}>
              {p && <PieceView piece={p} />}
            </span>
          ))}
        </div>
        <div
          className={tool === 'lliure' ? 'rcd-tauler lliure' : sel?.kind === 'rack' ? 'rcd-tauler apunta' : 'rcd-tauler'}
          role="grid"
          aria-label={`Tauler (${game.shape})`}
          aria-busy={view ? true : undefined}
          {...swipe.handlers}
        >
          {Array.from({ length: 8 }, (_, r) => (
            <div key={r} className="rcd-fila" role="row">
              {Array.from({ length: 8 }, (_, c) => {
                const pos = { row: r, col: c };
                if (!isActive(mask, pos)) return <span key={c} className="rcd-buit" role="presentation" />;
                const piece = grid[r]![c] as TilePiece | null;
                const k = key(pos);
                const move = piece ? moves[piece.id] : undefined;
                const cls = [
                  'rcd-casella',
                  marks[k],
                  sel?.target && key(sel.target) === k && 'pista-desti',
                  selKey === k && 'triada',
                  jokerFlash === k && 'comodi-nou',
                  shake.includes(k) && 'error',
                ]
                  .filter(Boolean)
                  .join(' ');
                return (
                  <button
                    key={c}
                    type="button"
                    role="gridcell"
                    className={cls}
                    data-fila={r}
                    data-col={c}
                    aria-label={`Fila ${r + 1}, columna ${c + 1}: ${piece ? pieceName(piece) : 'buida'}`}
                    aria-selected={selKey === k}
                    onClick={(e) => e.detail === 0 && tapCell(pos)}
                  >
                    {piece && (
                      <span
                        key={move ? `${piece.id}-${move.how}-${move.dr}-${move.dc}` : piece.id}
                        className={move ? `rcd-peca ${move.how}` : 'rcd-peca'}
                        style={move ? ({ '--dr': move.dr, '--dc': move.dc } as CSSProperties) : undefined}
                      >
                        <PieceView piece={piece} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
          {view?.popup && (
            <span
              className={view.popup.chain ? 'rcd-punts cadena' : 'rcd-punts'}
              style={{ '--r': view.popup.row, '--c': view.popup.col } as CSSProperties}
              aria-hidden="true"
            >
              {view.popup.text}
            </span>
          )}
        </div>

        <div className="rcd-faristol" data-torna={rackFresh ?? undefined} {...rackHandlers}>
          <Faristol rack={game.rack} pick={sel?.kind === 'rack' ? sel.slot : null} fresh={false} compact onPick={pickRack} />
        </div>

        <div className="rc-ajudes rcd-ajudes" role="group" aria-label="Ajudes del dia">
          {(['pista', 'canvi', 'lliure', 'cadenes'] as const).map((id) => {
            const left = game.helps[id];
            const active = (id === 'lliure' && tool === 'lliure') || (id === 'cadenes' && game.boost > 0);
            return (
              <button
                key={id}
                type="button"
                className={active ? 'rc-ajuda-boto rcd-ajuda activa' : 'rc-ajuda-boto rcd-ajuda'}
                data-ajuda={HELP_ICON[id]}
                aria-pressed={id === 'canvi' || id === 'pista' ? undefined : active}
                aria-label={
                  id === 'cadenes' && game.boost > 0
                    ? `${HELP_NAME[id]}: activa, ${game.boost === 1 ? 'queda 1 jugada' : `queden ${game.boost} jugades`}`
                    : `${HELP_NAME[id]} (${left === 1 ? 'en queda 1' : `en queden ${left}`} de ${HELPS[id]})`
                }
                disabled={!live || (left <= 0 && !(id === 'lliure' && tool === 'lliure'))}
                onClick={() => pickHelp(id)}
              >
                <span className="rc-ajuda-emblema">
                  <RemiCrackHelpIcon id={HELP_ICON[id]} />
                </span>
                <span className="rc-ajuda-nom">{id === 'cadenes' && game.boost > 0 ? `×2 · ${game.boost}` : HELP_NAME[id]}</span>
                <span className="rc-ajuda-quantes">{left}</span>
              </button>
            );
          })}
        </div>

        {(!daily || (game.finished && !showResult)) && (
          <div className="rcd-peu">
            {!daily && (
              <button type="button" className="rcd-torna-repte" onClick={onDaily}>
                Repte del dia
              </button>
            )}
            {game.finished && !showResult && (
              <button type="button" className="rcd-torna-repte" onClick={() => setShowResult(true)}>
                Resultat
              </button>
            )}
          </div>
        )}
      </div>

      {ghost && (
        <span className="rcd-fantasma" style={{ left: ghost.x, top: ghost.y }} aria-hidden="true">
          <PieceView piece={game.rack.tiles[ghost.slot]!} />
        </span>
      )}

      {confirmBoost && (
        <div className="rcd-capa" onClick={(e) => e.target === e.currentTarget && setConfirmBoost(false)}>
          <div className="rcd-avis" role="dialog" aria-modal="true" aria-label="Cadenes ×2">
            <p>
              {game.movesLeft === 1 ? 'Només queda 1 jugada' : `Només queden ${game.movesLeft} jugades`}: «Cadenes ×2» no arribarà a les{' '}
              {CHAIN_BOOST.moves}.
            </p>
            <div className="rcd-avis-botons">
              <button type="button" onClick={() => pickHelp('cadenes')}>
                Activa-la
              </button>
              <button type="button" className="secondary" onClick={() => setConfirmBoost(false)}>
                Ara no
              </button>
            </div>
          </div>
        </div>
      )}

      {result && showResult && (
        <div className="rcd-capa" onClick={(e) => e.target === e.currentTarget && setShowResult(false)}>
          <ResultWindow
            section="remicrackdia"
            tone="guanya"
            className="rcd-final"
            dialog="Resultat del RemiCrack del dia"
            icon={<BurstIcon />}
            kicker="RemiCrack del dia"
            title={daily ? 'Repte del dia' : 'Entrenament'}
            subtitle={daily ? shareDate(result.day) : 'Sense classificació'}
            figure={result.score}
            unit="punts"
            figureColor="blava"
            headline={`${result.score} punts en ${TOTAL_MOVES} jugades`}
            detail={daily ? 'Demà, un tauler nou.' : 'Tira els daus per jugar-ne un altre.'}
            statsClassName="rcd-final-dades"
            stats={[
              { label: 'Millor jugada', value: result.best },
              { label: 'Quartets', value: result.quartets },
              { label: 'Dobles', value: result.doubles },
              { label: 'Cadena més llarga', value: result.longestChain },
            ]}
            actions={
              <>
                <button type="button" className="fr-enllac" onClick={onRanking}>
                  <RankingIcon /> Classificació
                </button>
                <button type="button" className="fr-daus" onClick={onTrain} aria-label="Partida a l’atzar" title="Juga un entrenament a l’atzar">
                  <span className="fr-daus-rodo">
                    <DausIcon />
                  </span>
                  <span>Partida a l’atzar</span>
                </button>
                <button type="button" className="fr-enllac" onClick={onHome}>
                  Inici
                </button>
              </>
            }
            share={
              <ResultShare text={shareText(result, url)} title="RemiCrack del dia · Remigi">
                Comparteix
              </ResultShare>
            }
          >
            <button type="button" className="rcd-mira" onClick={() => setShowResult(false)}>
              Mira el tauler
            </button>
          </ResultWindow>
        </div>
      )}
    </>
  );
}
