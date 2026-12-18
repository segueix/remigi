import { queueDailyResult } from '../cloud/miniGameSync';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { GestureGuide, type GuideVisit } from '../components/GestureGuide';
import { createPortal } from 'react-dom';
import { usePianoMusic } from '../piano/usePianoMusic';
import { useMusicPrefs } from '../musica/useMusicPrefs';
import { SoundToggle } from '../components/SoundToggle';
import { BackIcon, DausIcon, HelpIcon, PencilIcon, RankingIcon, RemicodiIcon, StatsIcon, TrashIcon, UndoIcon } from '../components/icons';
import { ResultShare, ResultWindow } from '../components/ResultWindow';
import { dayKey, msUntilNextDay } from '../dia/daily';
import { holdUpdates } from '../pwa/updates';
import { modeShareUrl } from '../ui/shareUrl';
import { gameUrl } from '../ui/gameUrl';
import {
  CODE_LENGTH,
  MAX_TRIES,
  cycleMark,
  emptyRow,
  excessAt,
  dailyRulesVersion,
  feedback,
  formatDuration,
  gameStatus,
  placeTile,
  removeAt,
  sameRow,
  swapSlots,
  tileHints,
  type Row,
} from '../remicodi/codi';
import {
  THREE_KNOWN_TEXT,
  autoSlot,
  canOmit,
  changeIssue,
  cluesOf,
  greensRow,
  isLocked,
  issueText,
  knowledgeOf,
  removalIssue,
  requirementText,
  rowIssue,
  sanitizeRow,
  startRow,
  tileState,
  validationError,
  type RuleIssue,
} from '../remicodi/regles';
import {
  dailySpec,
  dailyStats,
  loadStore,
  newPlay,
  randomSpec,
  randomStats,
  recordResult,
  resultOf,
  rulesOf,
  saveStore,
  secretOf,
  shareDate,
  shareText,
  UNDO_SIZE,
  type GameSpec,
  type Play,
  type RemicodiStore,
  type Result,
} from '../remicodi/desat';
import { formatTime } from '../remidoku/diari';
import { createRemicodiSound, type RemicodiSound } from '../remicodi/so';
import { HowToPlay, StatsDialog } from './RemicodiAjuda';
import type { TileStyle } from '../state/useTileStyle';
import { CodeTile, Distribution, HINT_CLASS, HINT_LABEL, TileBack, feedbackLabel, tileLabel } from './RemicodiPeces';
import { useRemicodiPointer, type DragSource, type DropTarget } from './useRemicodiPointer';
import './Remicodi.css';

interface Props {
  onHome(): void;
  /** Obre la classificació del RemiCodi d'avui. */
  onRanking(): void;
  /** L'aspecte de les fitxes, el mateix de tota l'app (es canvia amb l'interruptor de la barra). */
  tileStyle: TileStyle;
  onTileStyle(style: TileStyle): void;
}

/** Temps entre el marc d'una fitxa i el de la següent quan apareixen (segons). */
const MARK_STEP = 0.18;

/**
 * El mode de prova de les regles de 15 fitxes: s'obre amb `?regles=15` (i es
 * tanca amb `?regles=10`) i dura tota la sessió del navegador. Les partides
 * del dau fan servir les regles noves; el repte del dia, la classificació i el
 * núvol no canvien.
 */
export const TRIAL_KEY = 'remigi:remicodi:prova';

function readTrial(): boolean {
  try {
    const param = new URLSearchParams(window.location.search).get('regles');
    if (param === '15') sessionStorage.setItem(TRIAL_KEY, '1');
    else if (param === '10') sessionStorage.removeItem(TRIAL_KEY);
    return sessionStorage.getItem(TRIAL_KEY) === '1';
  } catch {
    return false;
  }
}

/** Els senyals de l'estat automàtic de les fitxes del faristol (no depenen només del color). */
const STATE_SIGN: Record<'verda' | 'blava' | 'nova', string> = { verda: '✓', blava: '↔', nova: '•' };
const STATE_LABEL: Record<'verda' | 'blava' | 'vermella' | 'nova', string> = {
  verda: 'verda, ja saps on va',
  blava: 'blava, la té en un altre lloc',
  vermella: 'vermella, no la té',
  nova: 'nova, encara no l’has provada',
};

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * El RemiCodi: endevinar el faristol de l'oponent. Un repte al dia, igual per
 * a tothom, i després partides a l'atzar amb el dau. Tot es desa en aquest
 * aparell després de cada acció; amb sessió de Google, les victòries del dia
 * entren automàticament a la classificació.
 */
export function RemicodiScreen({ onHome, onRanking, tileStyle, onTileStyle }: Props) {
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

  /* Mode de prova: només té sentit mentre el repte del dia encara és de 10 fitxes. */
  const [trial] = useState(() => readTrial() && dailyRulesVersion(dayKey()) !== 3);
  const [store, setStore] = useState(() => {
    const s = loadStore(today);
    if (!trial || s.random.play?.spec.rules === 3) return s;
    const next = { ...s, random: { ...s.random, play: newPlay(randomSpec(today, undefined, 3)) } };
    saveStore(next);
    return next;
  });
  const storeRef = useRef(store);
  const update = useCallback((fn: (s: RemicodiStore) => RemicodiStore) => {
    const next = fn(storeRef.current);
    storeRef.current = next;
    saveStore(next);
    setStore(next);
  }, []);
  // Canvi de dia: el repte nou (la partida d'ahir a mitges es deixa).
  const [loadedDay, setLoadedDay] = useState(today);
  useEffect(() => {
    if (today === loadedDay) return;
    const fresh = loadStore(today);
    storeRef.current = fresh;
    setStore(fresh);
    setLoadedDay(today);
  }, [today, loadedDay]);

  const [kind, setKind] = useState<'diari' | 'atzar'>(trial ? 'atzar' : 'diari');
  /** La darrera partida a l'atzar acabada (el resultat es veu fins que se'n tira una altra). */
  const [randomDone, setRandomDone] = useState<Result | null>(null);
  const [help, setHelp] = useState(false);
  const [stats, setStats] = useState(false);

  const [sound] = useState(() => createRemicodiSound(store.sound));
  useEffect(() => {
    sound.setEnabled(store.sound);
  }, [sound, store.sound]);
  useEffect(() => () => sound.setEnabled(false), [sound]);
  useEffect(() => holdUpdates(), []);

  const roll = useCallback(() => {
    // Des del repte, recupera el dau a mitges. Des del mateix dau, torna a tirar.
    if (kind === 'atzar' || !storeRef.current.random.play) {
      update((s) => ({ ...s, random: { ...s.random, play: newPlay(randomSpec(dayKey(), undefined, trial ? 3 : undefined)) } }));
    }
    setRandomDone(null);
    setKind('atzar');
  }, [update, trial, kind]);

  const daily = loadedDay === today;
  const dailyDone = store.daily[today] ?? null;
  let spec: GameSpec;
  let initial: Play | null;
  let done: Result | null;
  if (kind === 'atzar' && (store.random.play || randomDone)) {
    initial = store.random.play;
    done = initial ? null : randomDone;
    spec = initial?.spec ?? randomDone!.spec;
  } else {
    done = dailyDone;
    initial = done ? null : store.play ?? newPlay(dailySpec(today));
    spec = initial?.spec ?? dailyDone!.spec;
  }
  const gameKey = spec.kind === 'diari' ? `diari-${spec.day}` : `atzar-${spec.seed}`;

  return (
    <section className={tileStyle === 'invers' ? 'cd cd-color' : 'cd'} data-no-app-swipe>
      <SoftBackground />
      {daily && (
        <CodeGame
          guideVisit={guideVisit}
          key={gameKey}
          spec={spec}
          initial={initial}
          done={done}
          store={store}
          update={update}
          today={today}
          sound={sound}
          dailyDone={!!dailyDone}
          onHome={onHome}
          onRanking={onRanking}
          onRoll={roll}
          onDaily={() => setKind('diari')}
          onRandomDone={setRandomDone}
          onHelp={() => setHelp(true)}
          onStats={() => setStats(true)}
          onStale={() => setToday(dayKey())}
          tileStyle={tileStyle}
          onTileStyle={onTileStyle}
        />
      )}
      {help && <HowToPlay rules={spec.rules} onClose={() => setHelp(false)} />}
      {stats && <StatsDialog store={store} today={today} onClose={() => setStats(false)} />}
    </section>
  );
}

/**
 * El fons: siluetes de fitxes, només el contorn i molt suaus, escampades en
 * diagonal sobre el blau petroli (sense números ni colors que distreguin).
 */
function SoftBackground() {
  return (
    <svg className="cd-fons" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern id="cd-silueta" width="150" height="120" patternUnits="userSpaceOnUse" patternTransform="rotate(-12)">
          <g fill="none" stroke="#d6f1ff" strokeWidth="1.5">
            <rect x="12" y="14" width="30" height="40" rx="7" />
            <rect x="88" y="44" width="24" height="32" rx="6" />
            <rect x="40" y="82" width="20" height="26" rx="5" />
          </g>
          <g fill="#d6f1ff">
            <circle cx="122" cy="16" r="2.5" />
            <circle cx="70" cy="30" r="1.6" />
            <circle cx="18" cy="96" r="2" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#cd-silueta)" />
    </svg>
  );
}

function Clock({ elapsed, running, fixed }: { elapsed(): number; running: boolean; fixed?: number }) {
  const [ticking, setSeconds] = useState(() => Math.floor(elapsed() / 1000));
  const seconds = fixed ?? ticking;
  useEffect(() => {
    const tick = () => setSeconds(Math.floor(elapsed() / 1000));
    tick();
    if (!running) return;
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [elapsed, running]);
  return (
    <time className="cd-rellotge" aria-label={`Temps de joc: ${formatDuration(seconds)}`}>
      {formatTime(seconds)}
    </time>
  );
}

interface GameProps {
  guideVisit: GuideVisit;
  spec: GameSpec;
  initial: Play | null;
  done: Result | null;
  store: RemicodiStore;
  update(fn: (s: RemicodiStore) => RemicodiStore): void;
  today: string;
  sound: RemicodiSound;
  dailyDone: boolean;
  onHome(): void;
  onRanking(): void;
  onRoll(): void;
  onDaily(): void;
  onRandomDone(result: Result): void;
  onHelp(): void;
  onStats(): void;
  onStale(): void;
  tileStyle: TileStyle;
  onTileStyle(style: TileStyle): void;
}

function CodeGame(props: GameProps) {
  usePianoMusic('remidoku');
  const [music, setMusic] = useMusicPrefs();
  const toggleMusic = () => setMusic({ ...music, on: !music.on, volume: music.volume > 0 ? music.volume : 60 });
  const { spec, initial, done, store, update, today, sound, dailyDone, onHome, onRanking, onRoll, onDaily, onRandomDone, onHelp, onStats, onStale, tileStyle, onTileStyle } = props;
  const secret = useMemo(() => secretOf(spec), [spec]);
  const rules = rulesOf(spec);
  const [play, setPlay] = useState<Play>(() => initial ?? { ...newPlay(spec), guesses: done!.guesses, started: true });
  const [final, setFinal] = useState<Result | null>(done);
  const [revealed, setRevealed] = useState(!!done);
  const [showResult, setShowResult] = useState(!!done);
  const [target, setTarget] = useState<number | null>(null);
  const [marking, setMarking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  const [shake, setShake] = useState(0);
  const [lifted, setLifted] = useState<DragSource | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  /* ---------- El rellotge: comença amb la primera acció i s'atura amb la pantalla amagada ---------- */
  const clock = useRef({ ms: initial?.elapsedMs ?? 0, since: null as number | null });
  const elapsed = useCallback(() => {
    const { ms, since } = clock.current;
    return Math.round(ms + (since === null ? 0 : performance.now() - since));
  }, []);
  const playing = !final;
  const latest = useRef(play);
  latest.current = play;
  const persist = useCallback(
    (p: Play) => {
      const saved: Play = { ...p, elapsedMs: elapsed() };
      update((s) => {
        if (saved.spec.kind === 'diari') return { ...s, play: saved };
        // La pausa en desmuntar la pantalla no ha de sobreescriure el dau nou.
        if (s.random.play?.spec.seed !== saved.spec.seed) return s;
        return { ...s, random: { ...s.random, play: saved } };
      });
    },
    [update, elapsed],
  );
  useEffect(() => {
    if (!playing) return;
    const resume = () => {
      if (document.hidden) {
        if (clock.current.since !== null) {
          clock.current = { ms: elapsed(), since: null };
          persist(latest.current);
        }
      } else if (latest.current.started && clock.current.since === null) clock.current.since = performance.now();
    };
    const pause = () => {
      if (clock.current.since === null) return;
      clock.current = { ms: elapsed(), since: null };
      persist(latest.current);
    };
    if (latest.current.started && !document.hidden) clock.current.since = performance.now();
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('pagehide', pause);
    window.addEventListener('pageshow', resume);
    return () => {
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('pagehide', pause);
      window.removeEventListener('pageshow', resume);
      pause();
    };
  }, [playing, elapsed, persist]);

  /** Aplica una acció: es desa a l'instant (amb les anotacions i el temps). */
  const act = (next: Play) => {
    if (spec.kind === 'diari' && dayKey() !== spec.day) {
      onStale();
      return false;
    }
    if (!next.started) {
      next = { ...next, started: true };
      if (!document.hidden) clock.current.since = performance.now();
    }
    setPlay(next);
    persist(next);
    return true;
  };

  /** El que se sap de les pistes visibles (mai del faristol amagat): decideix què es pot fer. */
  const knowledge = useMemo(() => knowledgeOf(cluesOf(secret, play.guesses), rules), [secret, play.guesses, rules]);

  /** Una acció no permesa: un missatge breu i res més (no gasta cap intent). */
  const refuse = (issue: RuleIssue) => {
    setMessage(issueText(knowledge, issue));
    sound.reject();
  };

  const changeRow = (row: Row, kind: 'place' | 'lift') => {
    if (final) return false;
    if (row.every((v, i) => v === play.row[i])) return false;
    const issue = changeIssue(knowledge, row);
    if (issue) {
      refuse(issue);
      return false;
    }
    if (!act({ ...play, row: [...row], undo: [...play.undo, play.row].slice(-UNDO_SIZE) })) return;
    sound.unlock();
    if (kind === 'place') sound.place();
    else sound.lift();
    setMessage(null);
    setFresh(null);
    return true;
  };

  /* ---------- Les accions del jugador ---------- */
  const tapRack = (id: number) => {
    if (final) return;
    sound.unlock();
    if (marking) return mark(id);
    const at = play.row.indexOf(id);
    if (!rules.pair && at >= 0 && target === null) {
      const issue = removalIssue(knowledge, id);
      if (issue) return refuse(issue);
      changeRow(removeAt(play.row, at), 'lift');
      return;
    }
    if (knowledge.active && knowledge.absent.includes(id)) return refuse({ kind: 'vermella', id });
    const slot = target ?? autoSlot(knowledge, play.row, id);
    if (slot < 0) {
      setMessage('La fila és plena. Toca una fitxa de la fila per treure-la o valida.');
      return;
    }
    changeRow(placeTile(play.row, id, slot, rules.pair), 'place');
    setTarget(null);
  };

  const tapSlot = (slot: number) => {
    if (final) return;
    sound.unlock();
    const id = play.row[slot];
    if (id !== null) {
      setTarget(null);
      const issue = removalIssue(knowledge, id, slot);
      if (issue) return refuse(issue);
      changeRow(removeAt(play.row, slot), 'lift');
      return;
    }
    setTarget((t) => (t === slot ? null : slot));
    setMessage(null);
  };

  const mark = (id: number) => {
    if (final) return;
    act({ ...play, marks: cycleMark(play.marks, id) });
  };

  const drop = (source: DragSource, to: DropTarget) => {
    setLifted(null);
    if (final) return;
    sound.unlock();
    if (to === 'rack') {
      if (source.from === 'slot') changeRow(removeAt(play.row, source.slot), 'lift');
      return;
    }
    if (source.from === 'slot') changeRow(swapSlots(play.row, source.slot, to), 'place');
    else changeRow(placeTile(play.row, source.id, to, rules.pair), 'place');
    setTarget(null);
  };

  const { bind, ghost } = useRemicodiPointer({ onDrop: drop, onLongPress: mark, onDragStart: setLifted });

  const slotKey = (slot: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    if (final || play.row[slot] === null) return;
    const to = e.key === 'ArrowLeft' ? slot - 1 : e.key === 'ArrowRight' ? slot + 1 : -1;
    if (to < 0 || to >= CODE_LENGTH) return;
    e.preventDefault();
    changeRow(swapSlots(play.row, slot, to), 'place');
    const next = e.currentTarget.parentElement?.children[to] as HTMLElement | undefined;
    next?.focus();
  };

  const undo = () => {
    if (final || !play.undo.length) return;
    // Les files de «Desfés» són de la fila activa d'aquest intent: ja complien les regles.
    const prev = sanitizeRow(knowledge, play.undo[play.undo.length - 1]);
    act({ ...play, row: prev, undo: play.undo.slice(0, -1) });
    sound.lift();
    setTarget(null);
    setMessage(null);
  };

  /**
   * Copia un intent anterior a la fila activa: les seves fitxes, en el mateix
   * ordre, per canviar-ne només les que calgui (es pot desfer).
   */
  const copyGuess = (r: number) => {
    if (final) return;
    sound.unlock();
    const guess = play.guesses[r];
    if (!guess) return;
    setTarget(null);
    // Només es copien les fitxes que encara poden anar a la seva casella (les vermelles i les blaves repetides es queden fora).
    const copy = sanitizeRow(knowledge, guess);
    const left = guess.filter((id, s) => copy[s] !== id).length;
    if (sameRow(copy, play.row)) {
      setMessage(`La fila ja és ${left ? 'el que es pot copiar de ' : ''}l’intent ${r + 1}. Canvia-hi alguna fitxa abans de validar.`);
      return;
    }
    if (!changeRow(copy, 'place')) return;
    setMessage(
      left
        ? `Has copiat l’intent ${r + 1} sense ${left === 1 ? 'la fitxa que no pot tornar' : `les ${left} fitxes que no poden tornar`} a la mateixa casella. Completa la fila i valida.`
        : `Has copiat l’intent ${r + 1}. Canvia les fitxes que vulguis i valida.`,
    );
  };

  /** Les fitxes que ja han tingut marc verd, a la seva casella (per al botó «Verdes»). */
  const greens = greensRow(knowledge);
  const hasGreens = greens.some((v) => v !== null);

  /**
   * Posa a la fila activa les fitxes que ja han tingut marc verd, cadascuna a
   * la seva casella, i deixa buides les altres (es pot desfer).
   */
  const placeGreens = () => {
    if (final) return;
    sound.unlock();
    setTarget(null);
    if (!changeRow(greens, 'place')) return;
    const n = greens.filter((v) => v !== null).length;
    setMessage(`Hi has posat ${n === 1 ? 'la fitxa que ja és' : `les ${n} fitxes que ja són`} al seu lloc. Omple la resta i valida.`);
  };

  /** Buida la fila: les verdes que no es poden deixar fora es queden al seu lloc. */
  const cleared = sanitizeRow(knowledge, emptyRow());
  const clearRow = () => {
    if (final || sameRow(play.row, cleared)) return;
    changeRow(cleared, 'lift');
    setTarget(null);
  };

  const error = final ? 'acabada' : validationError(rules, secret, play.guesses, play.row);
  const validate = () => {
    sound.unlock();
    if (error === 'regla') {
      const issue = rowIssue(knowledge, play.row);
      if (issue) setMessage(issueText(knowledge, issue));
      setShake((k) => k + 1);
      sound.reject();
      return;
    }
    if (error === 'repetida') {
      setMessage('Ja has provat aquesta combinació. Canvia alguna fitxa: no gastes cap intent.');
      setShake((k) => k + 1);
      sound.reject();
      return;
    }
    if (error) return;
    const guess = play.row as number[];
    const f = feedback(secret, guess);
    const nextKnowledge = knowledgeOf(cluesOf(secret, [...play.guesses, guess]), rules);
    // La fila següent ja porta les verdes al seu lloc (no es valida mai sola).
    const next: Play = { ...play, guesses: [...play.guesses, guess], row: startRow(nextKnowledge), undo: [], started: true };
    const threeNow = nextKnowledge.active && knowledge.discovered.length < 3 && nextKnowledge.discovered.length === 3 && canOmit(nextKnowledge);
    const status = gameStatus(secret, next.guesses);
    const quick = reducedMotion();
    const pegsTime = quick ? 0 : Math.round((CODE_LENGTH * MARK_STEP + 0.3) * 1000);
    setFresh(next.guesses.length - 1);
    setTarget(null);
    sound.validate();
    const hints = tileHints(secret, guess);
    sound.marks(hints, MARK_STEP);
    if (status === 'jugant') {
      if (!act(next)) return;
      if (rules.pair) {
        const extra = guess.findIndex((_, i) => excessAt(guess, hints, i));
        const explanation = extra >= 0
          ? `Només hi ha un ${tileLabel(guess[extra])}. Sobra la còpia amb marc vermell.`
          : nextKnowledge.double !== null && knowledge.double === null
            ? `Parella confirmada de ${tileLabel(nextKnowledge.double)}.`
            : threeNow ? 'Ja en saps tres. Pots apartar-ne una.' : feedbackLabel(f) + '.';
        setMessage(`${explanation} ${next.guesses.length === MAX_TRIES - 1 ? 'Últim intent!' : ''}`.trim());
        return;
      }
      setMessage(
        `Intent ${next.guesses.length}: ${feedbackLabel(f)}. ${
          next.guesses.length === MAX_TRIES - 1 ? 'Et queda l’últim intent!' : `Et queden ${MAX_TRIES - next.guesses.length} intents.`
        }${threeNow ? ` ${THREE_KNOWN_TEXT}` : ''}`,
      );
      return;
    }
    // Final: el rellotge s'atura, el resultat es desa i les fitxes de l'oponent es giren.
    if (spec.kind === 'diari' && dayKey() !== spec.day) {
      onStale();
      return;
    }
    const seconds = elapsed() / 1000;
    clock.current = { ms: elapsed(), since: null };
    const result = resultOf(next, seconds)!;
    setPlay(next);
    update((s) => recordResult(s, result));
    if (spec.kind === 'diari' && result.solved) queueDailyResult('remicodi', spec.day);
    setFinal(result);
    if (spec.kind === 'atzar') onRandomDone(result);
    setMessage(result.solved ? 'Has endevinat el faristol de l’oponent!' : 'No l’has endevinat. Mira què amagava l’oponent.');
    later(() => {
      setRevealed(true);
      if (result.solved) sound.win();
      else sound.lose();
    }, pegsTime);
    later(() => setShowResult(true), pegsTime + (quick ? 0 : 1300));
  };

  /* ---------- El que es mostra ---------- */
  const tries = play.guesses.length;
  const activeRow = final ? -1 : tries;
  const used = new Set(play.row.filter((v): v is number => v !== null));
  const solved = final?.solved ?? false;
  const stats = spec.kind === 'diari' ? dailyStats(store.daily, today, store.previous) : randomStats(store.random);
  const streak = spec.kind === 'diari' ? stats.current : 0;

  let status: string;
  if (message) status = message;
  else if (marking) status = 'Toca una fitxa del faristol: descartada, probable o sense marca.';
  else if (target !== null) status = `Tria la fitxa de la casella ${target + 1}.`;
  else if (!play.row.includes(null)) status = error === 'regla' ? `${issueText(knowledge, rowIssue(knowledge, play.row)!)}` : 'Fila completa. Valida-la quan vulguis.';
  else if (rules.pair && !tries) status = 'Hi pot haver una parella. Toca dos cops la mateixa fitxa del faristol.';
  else if (!tries && play.row.every((v) => v === null)) status = 'Toca les fitxes del teu faristol per posar-les a la fila.';
  else if (requirementText(knowledge)) status = `Intent ${tries + 1} de ${MAX_TRIES}. ${requirementText(knowledge)}`;
  else if (tries && play.row.every((v) => v === null))
    status = `Intent ${tries + 1} de ${MAX_TRIES}. Toca un intent anterior per copiar-lo${hasGreens ? ' o ✓ per posar-hi les verdes' : ''}.`;
  else status = `Intent ${tries + 1} de ${MAX_TRIES}.`;

  const trialGame = spec.kind === 'atzar' && spec.rules === 3 && dailyRulesVersion(today) !== 3;
  const modeName = spec.kind === 'diari' ? 'Repte del dia' : trialGame ? 'Prova de 15 fitxes' : 'Partida a l’atzar';
  const url = modeShareUrl(gameUrl(), 'remicodi');

  return (
    <>
      {playing && !play.started && (
        <GestureGuide game="remicodi" visit={props.guideVisit} gestures={(second) => {
          // Un exemple arbitrari. No depèn del codi amagat.
          const id = second ? 2 : 0;
          return [{
            from: `.cd-faristol-fitxa:nth-child(${id + 1}) .cd-fitxa`,
            to: `.cd-fila.activa [data-casella="${second ? 1 : 0}"]`,
            piece: <CodeTile id={id} />,
            color: tileStyle === 'invers',
          }];
        }} />
      )}
      <header className="cd-cap">
        <button type="button" className="cd-rodo" onClick={onHome} aria-label="Torna a l’inici" title="Inici">
          <BackIcon />
        </button>
        <div className="cd-marca">
          <h2 className="cd-titol" aria-label="RemiCodi">
            <RemicodiIcon />
            <span>
              Remi<b>Codi</b>
            </span>
          </h2>
          <p className="cd-subtitol">Endevina el faristol de l’oponent</p>
        </div>
        <div className="cd-cap-dreta">
          <button type="button" className="cd-rodo" onClick={onHelp} aria-label="Com es juga" title="Com es juga">
            <HelpIcon />
          </button>
          <button type="button" className="cd-rodo" onClick={onStats} aria-label="Estadístiques i historial" title="Estadístiques i historial">
            <StatsIcon />
          </button>
          <SoundToggle kind="music" on={music.on && music.volume > 0} onToggle={toggleMusic} className="cd-rodo" />
          <SoundToggle
            kind="effects"
            on={store.sound}
            label="So"
            className="cd-rodo"
            onToggle={() => {
              const on = !store.sound;
              sound.setEnabled(on);
              update((s) => ({ ...s, sound: on }));
              sound.unlock();
            }}
          />
        </div>
      </header>

      <div className="cd-barra">
        <span className="cd-mode">
          <strong>{modeName}</strong>
          <span>
            {spec.kind === 'diari' ? shareDate(spec.day) : trialGame ? 'Regles noves · sense classificació' : rules.pair ? 'Parella opcional' : 'Sense classificació'}
          </span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={tileStyle === 'invers'}
          className="cd-interruptor"
          onClick={() => onTileStyle(tileStyle === 'invers' ? 'classic' : 'invers')}
          aria-label="Fitxes de color amb el número blanc"
          title={tileStyle === 'invers' ? 'Fitxes de color: toca per passar-les a crema' : 'Fitxes de crema: toca per passar-les a color'}
        >
          <span className="cd-interruptor-text" aria-hidden="true">
            Color
          </span>
          <span className="cd-interruptor-pista" aria-hidden="true">
            <span className="cd-interruptor-bola">
              <CodeTile id={0} />
            </span>
          </span>
        </button>
        {spec.kind === 'atzar' && (
          <button type="button" className="cd-pindola" onClick={onDaily}>
            Repte del dia
          </button>
        )}
        {(dailyDone || spec.kind === 'atzar') && (
          <button type="button" className="cd-daus" onClick={onRoll} aria-label="Partida a l’atzar" title="Juga una partida a l’atzar">
            <span className="fr-daus-rodo">
              <DausIcon />
            </span>
          </button>
        )}
        <span className="cd-comptador" aria-label={`Intents: ${tries} de ${MAX_TRIES}`}>
          {tries}/{MAX_TRIES}
        </span>
        <Clock elapsed={elapsed} running={playing && play.started} fixed={final?.seconds} />
      </div>

      <div className="cd-oponent-zona">
        <div
          className={['cd-oponent', revealed && 'revelat', solved && 'obert'].filter(Boolean).join(' ')}
          role="group"
          aria-label={revealed ? `Faristol de l’oponent: ${secret.map(tileLabel).join(', ')}` : 'Faristol de l’oponent, amagat'}
        >
          {secret.map((id, i) => (
            <span key={i} className="cd-amagada" style={{ '--i': i } as CSSProperties}>
              <span className="cd-gir">
                <TileBack />
                {revealed && <CodeTile id={id} className="cd-cara" />}
              </span>
            </span>
          ))}
        </div>
      </div>

      <div className="cd-tauler-marc">
        <ol className="cd-tauler" aria-label="Intents">
          {Array.from({ length: MAX_TRIES }, (_, r) => {
            const guess = play.guesses[r];
            const active = r === activeRow;
            const classes = ['cd-fila', active && 'activa', guess && 'feta', fresh === r && 'nova', active && shake ? `sacseja-${shake % 2}` : ''];
            if (guess) {
              const hints = tileHints(secret, guess);
              const tiles = guess.map((id, s) => (
                <span key={s} className={`cd-casella cd-marc ${HINT_CLASS[hints[s]]}`} style={{ '--i': s } as CSSProperties} aria-hidden="true">
                  <CodeTile id={id} />
                </span>
              ));
              const label = `Intent ${r + 1}: ${guess.map((id, s) => `${tileLabel(id)}, ${excessAt(guess, hints, s) ? 'sobra aquesta còpia' : HINT_LABEL[hints[s]]}`).join('; ')}`;
              return (
                <li key={r} className={classes.filter(Boolean).join(' ')}>
                  <span className="cd-num" aria-hidden="true">
                    {r + 1}
                  </span>
                  {final ? (
                    <span className="cd-caselles" role="img" aria-label={label}>
                      {tiles}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="cd-caselles cd-copia"
                      onClick={() => copyGuess(r)}
                      aria-label={`${label}. Toca per copiar-lo a la fila.`}
                      title="Copia aquest intent a la fila per modificar-lo"
                    >
                      {tiles}
                    </button>
                  )}
                  <span className="cd-costat" aria-hidden="true" />
                </li>
              );
            }
            return (
              <li key={r} className={classes.filter(Boolean).join(' ')} aria-current={active ? 'step' : undefined}>
                <span className="cd-num" aria-hidden="true">
                  {r + 1}
                </span>
                <span className="cd-caselles" role={active ? 'group' : undefined} aria-label={active ? `Intent ${r + 1}` : undefined}>
                  {Array.from({ length: CODE_LENGTH }, (_, s) => {
                    if (!active) return <span key={s} className="cd-casella buida" aria-hidden="true" />;
                    const id = play.row[s];
                    const lift = lifted?.from === 'slot' && lifted.slot === s;
                    const green = id !== null && knowledge.active && knowledge.greenRow[s] === id;
                    const locked = id !== null && isLocked(knowledge, id, s);
                    return (
                      <button
                        key={s}
                        type="button"
                        className={['cd-casella', id === null ? 'buida' : 'plena', target === s && 'triada', lift && 'aixecada', green && 'verda', locked && 'fixa'].filter(Boolean).join(' ')}
                        data-casella={s}
                        aria-label={`Casella ${s + 1}: ${id === null ? 'buida' : `${tileLabel(id)}${locked ? ', verda, fixa' : green ? ', verda' : ''}`}`}
                        aria-pressed={id === null ? target === s : undefined}
                        aria-description={id === null ? undefined : locked ? 'Ja és al seu lloc' : 'Toca per treure-la; amb les fletxes, canvia-la de lloc'}
                        onKeyDown={slotKey(s)}
                        {...bind(id === null ? undefined : { from: 'slot', slot: s, id }, () => tapSlot(s))}
                      >
                        {id !== null && <CodeTile id={id} />}
                        {green && (
                          <span className="cd-senyal-casella" aria-hidden="true">
                            ✓
                          </span>
                        )}
                      </button>
                    );
                  })}
                </span>
                {active && hasGreens ? (
                  <button
                    type="button"
                    className="cd-costat cd-verdes marc-verd"
                    onClick={placeGreens}
                    disabled={sameRow(greens, play.row)}
                    aria-label="Verdes: posa a la fila les fitxes que ja són al seu lloc"
                    title="Posa a la fila les fitxes que ja són al seu lloc"
                  >
                    <span aria-hidden="true">✓</span>
                  </button>
                ) : (
                  <span className="cd-costat" aria-hidden="true" />
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <div className={['cd-missatge', final && (solved ? 'guanya' : 'perd')].filter(Boolean).join(' ')}>
        <span role="status">{status}</span>
      </div>

      <div className="cd-baix">
        <div
          className={['cd-faristol', marking && 'anotant', lifted?.from === 'slot' && 'rep'].filter(Boolean).join(' ')}
          data-files={rules.numbers}
          data-faristol
          role="group"
          aria-label="El teu faristol"
        >
          {Array.from({ length: rules.tiles }, (_, id) => {
            const markState = play.marks[id];
            const inRow = used.has(id);
            const twice = inRow && play.row.indexOf(id) !== play.row.lastIndexOf(id);
            // El signe + depèn només de la fila i de les pistes ja visibles.
            const repeat = rules.pair && !final && inRow && !twice && play.row.some((v, i) =>
              v === null && !changeIssue(knowledge, placeTile(play.row, id, i, true)),
            );
            // L'estat que donen les pistes (automàtic), separat de les anotacions del jugador.
            const state = knowledge.active && tries ? tileState(knowledge, id) : null;
            const red = state === 'vermella';
            return (
              <button
                key={id}
                type="button"
                className={[
                  'cd-faristol-fitxa',
                  inRow && !repeat && 'usada',
                  markState === 'no' && 'descartada',
                  markState === 'si' && 'probable',
                  state && `estat-${state}`,
                ]
                  .filter(Boolean)
                  .join(' ')}
                data-estat={state ?? undefined}
                aria-label={`${tileLabel(id)}${twice ? ', dues còpies a la fila' : repeat ? ', a la fila, toca per repetir' : inRow ? ', a la fila' : ''}${state ? `, ${STATE_LABEL[state]}` : ''}${markState === 'no' ? ', marcada com a descartada' : markState === 'si' ? ', marcada com a probable' : ''}`}
                aria-disabled={red || undefined}
                disabled={!!final}
                {...bind(final ? undefined : { from: 'rack', id }, () => tapRack(id), final ? undefined : id)}
              >
                <CodeTile id={id} />
                {(repeat || twice) && <span className="cd-copies" aria-hidden="true">{twice ? '×2' : '+'}</span>}
                {state && state !== 'vermella' && (
                  <span className={`cd-senyal cd-senyal-${state}`} aria-hidden="true">
                    {STATE_SIGN[state]}
                  </span>
                )}
                {markState && (
                  <span className="cd-marca-fitxa" aria-hidden="true">
                    {markState === 'no' ? '✕' : '★'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {final ? (
          <div className="cd-accions cd-accions-final">
            <button type="button" className="secondary" onClick={onHome}>
              <BackIcon /> <span>Inici</span>
            </button>
            {!showResult && (
              <button type="button" className="cd-valida" onClick={() => setShowResult(true)}>
                Resultat
              </button>
            )}
            <button type="button" className="secondary" onClick={onRoll}>
              <DausIcon /> <span>A l’atzar</span>
            </button>
          </div>
        ) : (
          <div className="cd-accions">
            <button type="button" className="secondary" onClick={undo} disabled={!play.undo.length} title="Desfés l’última acció">
              <UndoIcon /> <span>Desfés</span>
            </button>
            <button type="button" className="secondary" onClick={clearRow} disabled={sameRow(play.row, cleared)} title="Buida la fila">
              <TrashIcon /> <span>Buida</span>
            </button>
            <button
              type="button"
              className="secondary"
              aria-pressed={marking}
              onClick={() => {
                setMarking((m) => !m);
                setMessage(null);
                setTarget(null);
              }}
              title="Anota les fitxes: descartada o probable"
            >
              <PencilIcon /> <span>Anota</span>
            </button>
            <button type="button" className="cd-valida" onClick={validate} disabled={error === 'incompleta' || error === 'acabada'}>
              Valida
            </button>
          </div>
        )}
      </div>

      {createPortal(<div className={tileStyle === 'invers' ? 'cd-fantasma cd-color' : 'cd-fantasma'} ref={ghost} aria-hidden="true" />, document.body)}

      {final && showResult && (
        <div className="cd-capa cd-capa-resultat" onClick={(e) => e.target === e.currentTarget && setShowResult(false)}>
          <ResultWindow
            section="remicodi"
            tone={solved ? 'guanya' : 'neutre'}
            className="cd-final"
            dialog="Resultat del RemiCodi"
            icon={<RemicodiIcon />}
            kicker="RemiCodi"
            title={modeName}
            subtitle={spec.kind === 'diari' ? shareDate(spec.day) : 'Sense classificació'}
            figure={solved ? final.tries : 'X'}
            unit={`de ${MAX_TRIES}`}
            figureColor={solved ? 'blava' : 'negra'}
            headline={solved ? '🔓 Has endevinat el faristol!' : 'El faristol era aquest'}
            detail={
              solved
                ? `En ${final.tries} ${final.tries === 1 ? 'intent' : 'intents'} i ${formatDuration(final.seconds)}.`
                : spec.kind === 'diari'
                  ? 'Demà, un faristol nou.'
                  : 'Tira el dau i prova’n un altre.'
            }
            extra={
              spec.kind === 'diari' && streak > 0 ? (
                <span className="cd-final-ratxa">
                  <span aria-hidden="true">🔥</span> {streak} {streak === 1 ? 'dia' : 'dies seguits'}
                </span>
              ) : undefined
            }
            stats={[
              { label: 'Intents', value: `${solved ? final.tries : 'X'}/${MAX_TRIES}` },
              { label: 'Temps', value: formatTime(final.seconds) },
              ...(spec.kind === 'diari'
                ? [
                    { label: 'Ratxa', value: stats.current },
                    { label: 'Millor ratxa', value: stats.best },
                  ]
                : [{ label: 'Partides', value: stats.played }]),
              { label: 'Victòries', value: `${stats.winRate} %` },
            ]}
            statsClassName="cd-final-dades"
            actions={
              <>
                {spec.kind === 'diari' && (
                  <button type="button" className="fr-enllac" onClick={onRanking}>
                    <RankingIcon /> Classificació
                  </button>
                )}
                <button type="button" className="fr-daus" onClick={onRoll} aria-label="Partida a l’atzar" title="Juga una partida a l’atzar">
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
              <ResultShare text={shareText(final, streak, url)} title="RemiCodi · Remigi">
                Comparteix
              </ResultShare>
            }
          >
            <div className="cd-final-faristol" role="img" aria-label={`El faristol de l’oponent: ${final.secret.map(tileLabel).join(', ')}`}>
              {final.secret.map((id, i) => (
                <CodeTile key={i} id={id} />
              ))}
            </div>
            <Distribution dist={stats.dist} highlight={solved ? final.tries : null} />
            <button type="button" className="cd-mira" onClick={() => setShowResult(false)}>
              Mira el tauler
            </button>
          </ResultWindow>
        </div>
      )}
    </>
  );
}
