import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackIcon,
  FlameIcon,
  HelpIcon,
  LeafIcon,
  ResetIcon,
  SpeakerIcon,
  MusicIcon,
} from '../components/icons';
import { holdUpdates } from '../pwa/updates';
import {
  facesOf,
  POINTS,
  activeRuns,
  canHammer,
  canSwap,
  freeSwap,
  freeSwapTargets,
  hammer,
  isActive,
  isBulb,
  linked,
  moveKind,
  playMove,
  renewTiles,
  scoringMoves,
  starsFor,
  STAR_FACTORS,
  RULES_VERSION,
  classifyMoves,
  generatorStats,
  starThresholds,
  swapped,
  type Cells,
  type Grid,
  type MoveClasses,
  type MoveResult,
  type Piece,
  type Pos,
} from '../remicrack/remicrack';
import { ELEMENTS, isChristmasDate, type ElementId } from '../remicrack/elements';
import { firstVisit, rememberVisit, Guide, VideoLesson, VideoLink } from './RemiCrackApren';
import { CAROL, pauseForVideo, musicOn, musicVolume, setMusicOn, setMusicVolume, startSong, stopSong } from '../remicrack/nadala';
import { chapterPianoStart, chapterSong } from '../remicrack/melodies';
import { pianoEngine } from '../piano/motor';
import { usePianoMusic } from '../piano/usePianoMusic';
import { chapterOfLevel } from '../remicrack/capitols';
import { FESTA, type FestaId } from '../remicrack/festes';
import { afterLevel, type Progress } from '../remicrack/dificultat';
import { OPENING_VALUE, moveProgress, objectiveText } from '../remicrack/objectius';
import { ObjectiveBar, ObjectiveCard } from './RemiCrackObjectiu';
import { placeFromRack, placementOk, rackPlacement, rackTargets, toRack, type Placement } from '../remicrack/faristol';
import { Faristol } from './RemiCrackFaristol';
import {
  CHAIN_HELP_MOVES,
  EXTRA_MOVES,
  HELP_IDS,
  clearGame,
  dailyGift,
  gainHelp,
  markSeen,
  openLevels,
  readHelps,
  levelPrize,
  gainHelps,
  readMarks,
  recordStreak,
  addPlayTime,
  readOpenedChests,
  markChestOpened,
  readProgress,
  readSeen,
  readStars,
  recordStars,
  rememberWin,
  resetAll,
  countRackGame,
  readRackGames,
  RACK_RULES_GAMES,
  saveGame,
  saveProgress,
  spendHelp,
  type GameStats,
  type HelpId,
  type PrizeId,
  readRandomDay,
  recordRandomWin,
  type RandomDay,
} from '../remicrack/desat';
import { dayKey, readAlbum, readAvatar, saveAlbum } from '../remicrack/desat';
import { CHEST_PIXELS, LEVEL_PIXELS, fragments, updateAlbum } from '../remicrack/selfies';
import { PixelPrize, type Picture } from './RemiCrackSelfie';
import { RemiCrackFinal } from './RemiCrackFinal';
import { impulsText, recordAttempt, takeChainGift } from '../remicrack/impuls';
import { RemiCrackMapa } from './RemiCrackMapa';
import { RemiCrackGraphics } from '../components/RemiCrackGraphics';
import { applyTier, isLight, probeFrames, useLight } from '../remicrack/rendiment';
import { RemiCrackCofre } from './RemiCrackCofre';
import type { Chest } from '../remicrack/cofres';
import { RemiCrackEntrada } from './RemiCrackEntrada';
import { RemiCrackNivell } from './RemiCrackNivell';
import { ElementCard, ElementList, ElementSample, PieceView, RollingDie, TortellArt, CorArt, ConfetiArt, LlufaArt, FestaArt, FestaBanner, label } from './RemiCrackPeces';
import {
  GENERATOR_VERSION,
  chapterName,
  generatorVersionAt,
  levelLayout,
  isSupercrack,
  SUPERCRACK,
  RANDOM_BOARD,
  randomBoardLevel,
  maskSize,
} from '../remicrack/nivells';
import { sceneFor, THEMES, themeOf } from '../remicrack/fons';
import { RemiCrackFons } from './RemiCrackFons';
import { Espurnes } from './RemiCrackEspurnes';
import { ELEMENT_SFX, playClear, setSoundOn, sfx, sfxMore, soundOn, stopAll } from '../remicrack/so';
import { HELP_INFO, RemiCrackHelpIcon, SupercrackIcon } from './RemiCrackAjudes';
import { useCloudContext } from '../cloud/useCloud';
import { useRemiCrackSync } from '../cloud/useRemiCrackSync';
import { useGridSwipe } from '../ui/useGridSwipe';
import {
  abandonRecord,
  cell2,
  clearHistory,
  exportHistory,
  flushHistory,
  hasRecord,
  historySize,
  localStamp,
  maskRows,
  newRecordId,
  packCells,
  packGrid,
  recordAction,
  starInfo,
  startRecord,
  updateRecord,
  type ActionRecord,
} from '../remicrack/historial';

import {
  type State,
  starsOf,
  specialTiles,
  SWAP_MS,
  MOTIU_MS,
  MOTIU_CHAIN_MS,
  BLINK_MS,
  STAR_GROW_MS,
  STAR_SHRINK_MS,
  LLUFA_FLY_MS,
  FALL_MS,
  TICK_MS,
  key,
  fmt,
  fmtMult,
  newGame,
  initialState,
  clearTimeline,
  spawnOf,
  afterAction,
  objectiveOf,
  pointsOf,
} from '../remicrack/partida';
import { Silueta, Capitol, Safata, Regles, CompteNuvol, STAR_POINTS } from './RemiCrackPanells';
import { claimQuinzena, quinzenaFets, recordQuinzenaWin, type QuinzenaPremi } from '../remicrack/quinzena';
import { CHAPTER_LENGTH, shapeName } from '../remicrack/nivells';
import './RemiCrack.css';

/** Una partida del capítol de la quinzena: un tauler a l'atzar a la mida del jugador, amb el paisatge del capítol. */
function quinzenaGame(p: ReturnType<typeof readProgress>, chapter: number): State {
  const g = newGame(p, randomBoardLevel(p.level), false, true);
  return { ...g, quinzena: chapter, layout: { ...g.layout, chapter } };
}

/** El nivell que es mostra (el fons i l'escena): al capítol de la quinzena, el del tauler que toca dins del capítol. */
const shownLevel = (s: State) => (s.quinzena ? (s.quinzena - 1) * CHAPTER_LENGTH + 1 + Math.min(CHAPTER_LENGTH - 1, quinzenaFets(s.quinzena)) : s.layout.level);

interface Props {
  /** Tornar a l'inici del Remigi (sense, a l'app RemiCrack instal·lada). */
  onHome?(): void;
  /** El nom amb què surts a la classificació del RemiCrack (el teu nom a Remigi). */
  playerName?: string;
}

/**
 * RemiCrack: intercanvia dues peces veïnes; un trio o una escala esborra tota
 * la fila o la columna, i els daus que hi ha esclaten la perpendicular. Cada
 * nivell té la seva forma. Cal arribar a l'objectiu de punts amb els moviments
 * que hi ha. Regles: `docs/REMICRACK.md`.
 */
// Només el ritme visual. La resposta al gest conserva la durada original.
const FX_TIME = 1.3;
const chainRate = (chain: number) => chain > 2 ? 0.8 : 1;
/** Un respir entre l'intercanvi i el parpelleig, i entre la caiguda d'un pas i el següent de la cadena. */
const SETTLE_MS = 120;
const STEP_REST_MS = 160;

export function RemiCrackScreen({ onHome, playerName = '' }: Props) {
  const [progress, setProgress] = useState<Progress>(readProgress);
  // Inicialització mandrosa: un render d'una peça o d'una animació no ha de
  // llegir la partida desada ni generar un tauler nou que després es descarta.
  const [state] = useState(() => ({ current: initialState(progress) }));
  const [, setVersion] = useState(0);
  const [sound, setSound] = useState(soundOn);
  /** Les partides començades amb faristol: a partir de la tercera, el faristol va sense normes. */
  const [rackGames, setRackGames] = useState(readRackGames);
  /** La nadala de fons (tot el desembre). */
  const [music, setMusic] = useState(musicOn);
  const [volume, setVolume] = useState(musicVolume);
  const christmas = isChristmasDate(new Date());
  const [lesson, setLesson] = useState(false);
  const [welcome, setWelcome] = useState(false);
  const [guide, setGuide] = useState(3);
  const advanceGuide = useCallback(() => setGuide(n => Math.min(3, n + 1)), []);
  useEffect(() => {
    if (!lesson) return;
    pauseForVideo(true);
    pianoEngine().hold('remicrack-video', true);
    return () => {
      pauseForVideo(false);
      pianoEngine().hold('remicrack-video', false);
    };
  }, [lesson]);
  const video = lesson && <VideoLesson close={() => setLesson(false)} />;
  const [help, setHelp] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  /** S'obre pel camí dels nivells; el joc, en triar-ne un. */
  const [view, setView] = useState<'mapa' | 'joc'>('mapa');
  // Als mòbils de gama baixa (mode lleuger, `remicrack/rendiment.ts`), sense les portes de l'entrada.
  const [portada, setPortada] = useState(() => typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !isLight());
  /** Mode lleuger: menys efectes i menys memòria (només als mòbils que ho necessiten). */
  const light = useLight();
  useEffect(() => applyTier(), [light]);
  const [preview, setPreview] = useState<State | null>(null);
  const startAfterIntro = useRef(false);
  const previewDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = previewDialog.current;
    if (preview && view === 'mapa' && dialog && !dialog.open) dialog.showModal();
  }, [preview, view]);
  const [levelStars, setLevelStars] = useState<Record<number, number>>(readStars);
  const [celebrate, setCelebrate] = useState<{ level: number; stars: number } | null>(null);
  /** Les ajudes que té el jugador, i el regal del dia (si n'hi ha avui). */
  const [helps, setHelps] = useState(readHelps);
  const [gift, setGift] = useState<HelpId | null>(null);
  /** Els cofres del camí ja oberts i el que s'està obrint ara. */
  const [book, setBook] = useState(readAlbum);
  const [reward, setReward] = useState<Picture | null>(null);
  const [openedChests, setOpenedChests] = useState(readOpenedChests);
  /** El temps jugat i la ratxa (als costats del camí, a la tauleta i l'ordinador). */
  const [marks, setMarks] = useState(readMarks);
  const [chest, setChest] = useState<Chest | null>(null);
  /** Els elements que ja s'han presentat, i la presentació oberta (en tocar un element). */
  const [seen, setSeen] = useState(readSeen);
  const [opened, setCard] = useState<ElementId | { festa: FestaId } | null>(null);
  const card = typeof opened === 'string' ? opened : null;
  const festaCard = opened && typeof opened === 'object' ? opened.festa : null;
  /** Les ajudes guanyades en acabar el nivell (tantes com estrelles). */
  const [won, setWon] = useState<PrizeId[]>([]);
  // El premi del capítol de la quinzena acabat (per a la pantalla final).
  const [quinzenaPremi, setQuinzenaPremi] = useState<QuinzenaPremi | null>(null);
  // Els taulers a l'atzar d'avui (per al final d'un tauler a l'atzar).
  const [randomDay, setRandomDay] = useState<RandomDay | null>(null);
  const render = useCallback(() => setVersion((v) => v + 1), []);
  /*
   * Amb el compte de Google, el progrés (nivell, ajudes, estrelles i cofres)
   * es desa també al compte i es recupera en un altre aparell (`remicrack/nuvol.ts`).
   */
  const cloud = useCloudContext();
  // Estable: RemiCrack es pinta molt sovint (animacions) i només compten aquests canvis.
  const cloudChanges = useMemo(() => [progress, helps, levelStars, openedChests, book], [progress, helps, levelStars, openedChests, book]);
  const cloudReady = useRemiCrackSync(cloud?.user?.uid ?? null, cloud?.checking ?? false, cloudChanges, () => {
    setProgress(readProgress());
    setHelps(readHelps());
    setLevelStars(readStars());
    setOpenedChests(readOpenedChests());
    setMarks(readMarks());
    setBook(readAlbum());
  }, playerName);
  useEffect(() => {
    if (!cloudReady) return;
    const updated = updateAlbum(book, progress.level, openedChests, readAvatar(), dayKey(new Date()));
    if (JSON.stringify(updated) !== JSON.stringify(book)) {
      saveAlbum(updated);
      setBook(updated);
    }
  }, [cloudReady, progress.level, openedChests, book]);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  /**
   * El dit sobre el tauler (`ui/useGridSwipe.ts`): tocar una fitxa i la veïna,
   * o lliscar-la cap a la veïna. Amb una eina triada (martell, intercanvi), tot
   * és un toc. Les funcions es criden després de pintar, quan ja existeixen.
   */
  const [pressed, setPressed] = useState<Pos | null>(null);
  // Un toc ràpid no ha de repintar totes les fitxes ni activar els filtres.
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const releaseFocus = () => {
    if (hold.current !== null) clearTimeout(hold.current);
    hold.current = null;
    setPressed(null);
  };
  const { handlers: swipeHandlers, cancel: cancelSwipe, pressing } = useGridSwipe({
    canStart: () => state.current.phase === 'playing',
    canSwipe: () => !state.current.tool,
    threshold: 12,
    onPress: (down, pos) => {
      releaseFocus();
      if (down && !state.current.tool && state.current.rackPick === null) {
        hold.current = setTimeout(() => setPressed(pos), 140);
      }
    },
    onSwipe: (a, b) => {
      releaseFocus();
      play(a, b);
    },
    onTap: (pos) => tapCell(pos),
  });
  /** Hi ha alguna cosa damunt del tauler (l'ajuda, una explicació): el temps de decisió no corre. */
  const blocking = useRef(false);
  /** Les jugades del tauler, classificades: es calculen una vegada per tauler, quan el joc està quiet. */
  const classesCache = useRef<{ grid: Grid; cells: Cells; classes: MoveClasses } | null>(null);
  const classesOf = useCallback((c: State): MoveClasses => {
    const hit = classesCache.current;
    if (hit && hit.grid === c.grid && hit.cells === c.cells) return hit.classes;
    const classes = classifyMoves(c.grid, c.layout.mask, c.cells);
    classesCache.current = { grid: c.grid, cells: c.cells, classes };
    return classes;
  }, []);
  const available = useCallback(
    (c: State) => {
      const k = classesOf(c);
      return { totes: k.all.length, senzilles: k.simple.length, especials: k.special.length, dobles: k.doubles.length };
    },
    [classesOf],
  );
  /** El que es desa de cada acció: quan s'ha decidit i què hi havia a la vista. */
  const decision = useCallback(
    (c: State): Pick<ActionRecord, 'decisioMs' | 'pistaAuto' | 'pistaManual'> => ({
      decisioMs: Math.round(c.activeMs),
      pistaManual: c.hint !== null,
    }),
    [],
  );
  /** Com quedarà la partida quan acabi l'animació: és el que es desa si es tanca l'app a mig moure. */
  const pending = useRef<{ grid: Grid; cells: Cells; score: number; movesLeft: number; stats: GameStats; objectiveDone: number } | null>(null);
  const s = state.current;
  const animating = s.phase === 'animating';
  useEffect(() => {
    if (!light && !lesson && !help && (view === 'mapa' || animating)) return probeFrames(view);
  }, [view, animating, light, lesson, help]);
  // Pels daus del camí, el faristol ja és el definitiu des de la primera partida.
  const compactRack = (s.free && !s.quinzena) || rackGames > RACK_RULES_GAMES;
  /** Les pistes que es poden demanar: les del nivell i les guardades (guanyades als nivells i als cofres). */
  const hintsTotal = s.hintsLeft + helps.pista;

  const later = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  }, []);

  /** Els fotogrames demanats (`afterPaint`) i una generació que canvia en aturar-ho tot. */
  const frames = useRef(new Set<number>());
  const generation = useRef(0);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
    frames.current.forEach(cancelAnimationFrame);
    frames.current.clear();
    generation.current += 1;
  }, []);

  /** Després que el navegador hagi pintat el fotograma que ve (el primer del lliscament, per exemple). */
  const afterPaint = useCallback((fn: () => void) => {
    const id = requestAnimationFrame(() => {
      frames.current.delete(id);
      later(fn, 0);
    });
    frames.current.add(id);
  }, [later]);

  /**
   * Quan les dues peces de l'intercanvi han acabat de lliscar de debò, i no abans de `minMs`.
   * A les tauletes el càlcul de la jugada pot aturar el navegador i el lliscament es pinta tard:
   * si només comptéssim el temps, les peces canviarien de casella i començaria el parpelleig a mig camí.
   */
  const afterSlide = useCallback((fn: () => void, minMs: number) => {
    const gen = generation.current;
    let done = false;
    const go = () => {
      if (done || gen !== generation.current) return;
      done = true;
      fn();
    };
    const wait = new Promise<void>((resolve) => later(resolve, Math.max(0, minMs)));
    afterPaint(() => {
      const cells = document.querySelectorAll('.remicrack-tauler .remicrack-cel.mou, .remicrack-tauler .remicrack-cel.xoca');
      const slides = [...cells]
        .flatMap((el) => el.getAnimations?.({ subtree: true }) ?? [])
        // Els reflexos que no s'acaben mai no compten.
        .filter((a) => Number.isFinite(Number(a.effect?.getComputedTiming().endTime)));
      void Promise.all([wait, ...slides.map((a) => a.finished.catch(() => undefined))]).then(go, go);
    });
    // Si el navegador no diu res, no ens quedem aturats.
    later(go, Math.max(0, minMs) + 700);
  }, [later, afterPaint]);

  const persist = useCallback(() => {
    const c = state.current;
    if (c.phase === 'ready' || c.phase === 'won' || c.phase === 'lost') return;
    const end = c.phase === 'animating' ? pending.current : null;
    saveGame({
      grid: end?.grid ?? c.grid,
      cells: end?.cells ?? c.cells,
      rng: c.rng,
      score: end?.score ?? c.score,
      movesLeft: end?.movesLeft ?? c.movesLeft,
      target: c.target,
      moves: c.moves,
      help: c.help,
      hintsLeft: c.hintsLeft,
      stats: end?.stats ?? c.stats,
      mask: c.layout.mask,
      numbers: c.layout.numbers,
      level: c.level,
      family: c.layout.family,
      name: c.layout.name,
      version: c.layout.version,
      ...(c.layout.festa ? { festa: c.layout.festa } : {}),
      ...(c.historyId ? { historyId: c.historyId } : {}),
      ...(c.objective ? { objective: c.objective, objectiveDone: end?.objectiveDone ?? c.objectiveDone } : {}),
      ...(c.rack ? { rack: c.rack } : {}),
      ...(c.chainCharge > 0 ? { chainCharge: c.chainCharge } : {}),
      ...(c.free ? { free: true } : {}),
      ...(c.quinzena ? { quinzena: c.quinzena } : {}),
    });
  }, []);

  /**
   * La partida entra a l'historial local: el tauler i l'atzar de l'inici, les
   * versions i els paràmetres. Una partida desada d'abans de l'historial hi
   * entra en reprendre-la, des d'aquell moment (`represa`).
   */
  const startHistory = useCallback((c: State, represa = false) => {
    const now = new Date();
    const p = readProgress();
    const id = newRecordId(now, c.seed ?? c.rng.s);
    startRecord({
      id,
      inici: localStamp(now),
      ...(represa ? { represa: true } : {}),
      ...(c.free ? { atzar: true } : {}),
      nivell: c.level,
      forma: c.layout.family ?? 'antiga',
      nom: c.layout.name,
      elements: [...c.layout.elements],
      grau: c.difficultyStep ?? p.step,
      fallades: c.level < p.level ? 0 : p.fails,
      ritme: c.rhythm,
      parametres: { objectiu: c.target, moviments: c.moves, ajuda: c.help, pistes: c.levelHints },
      estrelles: starInfo(starThresholds(c.target)),
      ...(c.objective ? { objectiu: { tipus: c.objective.kind, quantitat: c.objective.amount, ...(c.objective.color ? { color: c.objective.color } : {}) } } : {}),
      ...(c.rack ? { faristol: { fitxes: c.rack.tiles.map((t) => ({ color: t.color, valor: t.value })) } } : {}),
      ...(c.impuls ? { impuls: { cadenes: c.impuls.chains, comodins: c.impuls.jokers } } : {}),
      assistencia: false,
      tauler: {
        grid: packGrid(c.grid),
        ...(packCells(c.cells) ? { cells: packCells(c.cells) } : {}),
        rng: { ...c.rng },
        ...(c.seed !== undefined && !represa ? { llavor: c.seed } : {}),
        mask: maskRows(c.layout.mask),
        numbers: c.layout.numbers,
      },
      ...(c.gen && !represa ? { generador: { ...c.gen, recarregues: 0, recarreguesCurtes: 0 } } : {}),
      versio: { generador: c.layout.version ?? GENERATOR_VERSION, regles: RULES_VERSION },
    });
    c.historyId = id;
    c.refillBase = { refills: generatorStats.refills, refillsShort: generatorStats.refillsShort };
  }, []);

  /** S'ha acabat el nivell: guanyat (punts per moviments que sobren) o perdut. */
  const finish = useCallback((reached: boolean) => {
    const c = state.current;
    // Sense cap estrella (sense arribar a l'objectiu) no es passa mai de nivell.
    const won = reached && starsOf(c) >= 1;
    c.bonus = won ? c.movesLeft * POINTS.spareMove : 0;
    c.score += c.bonus;
    c.phase = won ? 'won' : 'lost';
    c.selected = null;
    c.hint = null;
    updateRecord(c.historyId ?? null, (g) => {
      g.estat = won ? 'guanyada' : 'perduda';
      g.final = localStamp(new Date());
      g.resultat = {
        punts: c.score,
        estrelles: won ? starsOf(c) : 0,
        movimentsUsats: g.accions.filter((a) => a.tipus === 'jugada').length,
        movimentsSobrants: c.movesLeft,
        bonus: c.bonus,
        ...(c.objective ? { objectiuFet: c.objectiveDone } : {}),
      };
      if (c.refillBase) {
        g.generador = {
          taulers: g.generador?.taulers ?? 0,
          taulersCurts: g.generador?.taulersCurts ?? 0,
          recarregues: generatorStats.refills - c.refillBase.refills,
          recarreguesCurtes: generatorStats.refillsShort - c.refillBase.refillsShort,
        };
      }
    });
    if (won) {
      sfx.bonus(c.movesLeft);
      sfx.win(starsOf(c));
    } else sfx.lose();
    clearGame();
    setReward(null);
    // Un tauler a l'atzar no compta per al camí: no dona estrelles ni toca la ratxa o l'impuls.
    // Cada 3 de guanyats el mateix dia (fins a 2 al dia), una ajuda.
    // El capítol de la quinzena: compta els taulers guanyats d'aquell capítol, sense premis del dia.
    // En acabar els 15 taulers: una ajuda de cada i les formes i fitxes especials noves del mes, desbloquejades.
    if (c.quinzena) {
      const before = quinzenaFets(c.quinzena);
      const after = won ? recordQuinzenaWin(c.quinzena) : before;
      if (won && after >= CHAPTER_LENGTH && before < CHAPTER_LENGTH) {
        const premi = claimQuinzena(c.quinzena);
        setHelps(gainHelps(premi.helps));
        setWon(premi.helps);
        setQuinzenaPremi(premi);
      } else {
        setWon([]);
        setQuinzenaPremi(null);
      }
      return;
    }
    if (c.free) {
      const day = won ? recordRandomWin(new Date()) : { ...readRandomDay(new Date()), prize: null };
      setRandomDay(day);
      if (day.prize) setHelps(gainHelps([day.prize]));
      setWon(day.prize ? [day.prize] : []);
      return;
    }
    // Cada nivell superat dona tantes ajudes com estrelles (repetint-lo, només per les estrelles noves).
    if (won) {
      const earned = starsOf(c);
      const prize = levelPrize(c.level, earned, readStars()[c.level] ?? 0, readHelps());
      rememberWin(c.level, c.target, c.difficultyStep ?? readProgress().step);
      setLevelStars(recordStars(c.level, earned));
      if (prize.length) setHelps(gainHelps(prize));
      setWon(prize);
    } else setWon([]);
    // L'impuls del proper intent: com de lluny ha quedat de ★★★ (amb ★★★, s'oblida).
    recordAttempt(c.level, won ? starsOf(c) : 0, c.score, starThresholds(c.target)[2]);
    const before = readProgress();
    // La ratxa només compta els nivells nous (repetir-ne un de fet no la toca).
    if (c.level >= before.level) setMarks(recordStreak(won));
    const next = afterLevel(before, won, c.score, c.level, starsOf(c));
    if (next.level > before.level) {
      const chapter = chapterOfLevel(c.level);
      const color = readAvatar();
      const opened = readOpenedChests();
      const updated = updateAlbum(readAlbum(), next.level, opened, color, dayKey(new Date()), chapter);
      saveAlbum(updated);
      setBook(updated);
      setReward({ chapter, color, gain: LEVEL_PIXELS, pixels: fragments(chapter, next.level, opened, updated).pixels });
    }
    saveProgress(next);
    setProgress(next);
  }, []);

  /** Una jugada que no val: les dues peces tremolen. */
  const refuse = useCallback(
    (a: Pos, b: Pos) => {
      const c = state.current;
      c.selected = null;
      c.refused = new Set([key(a), key(b)]);
      sfx.refuse();
      render();
      later(() => {
        c.refused = new Set();
        render();
      }, 230);
    },
    [render, later, state],
  );

  type Swap = { a: Pos; b: Pos; kind: string; pa: Piece; pb: Piece };
  const startSwap = useCallback(({ a, b, kind, pa, pb }: Swap) => {
    const c = state.current;
    // 1. L'intercanvi: les fitxes llisquen; el dau roda i canvia de cara; dos daus xoquen.
    const dx = b.col - a.col;
    const dy = b.row - a.row;
    // En l'intercanvi lliure el dau no roda: llisca.
    const next = (p: Piece) => (p.kind === 'die' && kind !== 'lliure' ? { from: p.face, to: (p.face % facesOf(p)) + 1 } : undefined);
    c.moving =
      kind === 'dice'
        ? new Map([
            [key(a), { dx, dy, clash: true }],
            [key(b), { dx: -dx, dy: -dy, clash: true }],
          ])
        : new Map([
            [key(a), { dx, dy, roll: next(pa) }],
            [key(b), { dx: -dx, dy: -dy, roll: next(pb) }],
          ]);
    if (kind === 'dice') sfx.clash();
    else if (pa.kind === 'die' || pb.kind === 'die') sfx.roll();
    else sfx.swap();
    // Un intercanvi entre els dos portals (no són veïnes).
    if (Math.abs(dx) + Math.abs(dy) !== 1) ELEMENT_SFX.portal(0);
    render();
  }, [render, state]);

  /**
   * Anima el resultat d'una jugada (o d'una ajuda) a poc a poc: l'intercanvi
   * (el dau roda), el motiu de cada pas parpellejant, el raig que recorre cada
   * línia que s'esborra (i després el perpendicular de cada dau), les peces
   * que esclaten una rere l'altra i les noves que cauen. Cada cosa amb el seu so.
   */
  const animate = useCallback(
    (
      result: MoveResult,
      swap: (Swap & { grid: Grid; started?: number }) | null,
      /** Una baixada del faristol: el tauler amb la fitxa posada i, si és la sortida, el que suma. */
      place?: { grid: Grid; opening: number | null },
    ) => {
      const c = state.current;
      const mask = c.layout.mask;
      c.tool = null;
      c.selected = null;
      c.rackPick = null;
      if (place) c.grid = place.grid;
      c.hint = null;
      // Una jugada (o una ajuda sobre el tauler): el temps de decisió torna a començar.
      c.activeMs = 0;
      c.phase = 'animating';
      c.stats = { ...c.stats, bestMove: Math.max(c.stats.bestMove, result.points) };
      // Quant avança l'objectiu en cada pas (sortida: només el primer pas d'una jugada, no d'una ajuda).
      const progressBy = c.objective ? moveProgress(c.objective, result.steps, c.grid, c.cells, place !== undefined || (swap !== null && swap.kind !== 'lliure')) : [];
      const objectiveEnd = c.objectiveDone + progressBy.reduce((a, b) => a + b, 0);
      pending.current = {
        grid: result.grid,
        cells: result.cells ?? c.cells,
        movesLeft: Math.max(0, c.movesLeft + result.moves),
        score: c.score + result.points,
        stats: result.steps.reduce(
          (st, step) => ({
            ...st,
            lines: st.lines + step.lines.length,
            dice: st.dice + step.dice,
            maxChain: Math.max(st.maxChain, step.chain),
            pieces: st.pieces + step.removed.length,
          }),
          c.stats,
        ),
        objectiveDone: objectiveEnd,
      };
      persist();

      const slow = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const pace = slow ? FX_TIME : 0.3;

      // 2–4. Els passos, quan les peces ja són al seu lloc.
      const steps = (start: number) => {
        let at = start;
        for (const [stepIndex, step] of result.steps.entries()) {
          // 2. El motiu: primer, les peces que han fet la jugada parpellegen (més estona en les reaccions en cadena).
          const motiuMs = step.matched.length ? (step.chain > 1 ? MOTIU_CHAIN_MS : MOTIU_MS) * pace : 0;
          if (motiuMs > 0) {
            later(() => {
              // Una fitxa acabada de caure ja pot formar part de la combinació següent.
              c.fresh.clear();
              c.motiu = new Set(step.matched.map(key));
              c.chain = step.chain;
              c.banner =
                step.chain > 1
                  ? `Cadena ${step.chain} · punts ×${fmtMult(step.multiplier)}`
                  : stepIndex === 0 && place?.opening != null
                    ? `Has obert el faristol! · ${place.opening}`
                    : null;
              if (step.chain > 1) sfx.chain(step.chain, 0);
              for (let t = 0; t < motiuMs - 50; t += BLINK_MS * pace) sfx.blink(step.chain, t / 1000);
              render();
            }, at);
            at += motiuMs;
          }

          // 3. Després, el raig de la línia i, quan s'ha netejat, el raig perpendicular de cada dau.
          const timeline = clearTimeline(step, mask);
          // Les cadenes llargues, una mica més àgils.
          const speed = pace * chainRate(step.chain);
          later(() => {
            // També hi ha passos sense motiu. La caiguda no ha de tapar l'esclat.
            c.fresh.clear();
            c.motiu = new Set();
            c.chain = step.chain;
            c.impacts = new Map([...timeline.impacts].map(([k, d]) => [k, d * speed]));
            c.clearing = new Map([...timeline.clearing].map(([k, d]) => [k, d * speed]));
            c.lines = timeline.rays.map((l) => ({ ...l, delay: l.delay * speed }));
            c.blasts = timeline.blasts.map((b) => ({ ...b, delay: b.delay * speed }));
            const extra = [
              step.moves && step.moves > 0 && `+${step.moves} moviments`,
              step.label,
            ].filter(Boolean);
            c.banner = step.star
              ? `★ +${fmt(step.points)} · ${step.starKind === 'tortell' ? 'Tortell de Reis' : step.starKind === 'cor' ? 'Cor de Sant Valentí' : 'Estrella de Nadal'}`
              : step.points > 0
                ? `+${fmt(step.points)}${step.multiplier > 1 ? ` · ×${fmtMult(step.multiplier)}` : ''}${
                    step.dice > 0 ? ` · ${step.dice === 1 ? '1 dau' : `${step.dice} daus`}` : ''
                  }${step.construction ? ' · creu!' : ''}${extra.length ? ` · ${extra.join(' · ')}` : ''}`
                : extra.length
                  ? extra.join(' · ')
                  : null;
            c.burst = Boolean(step.star);
            c.burstAt = (timeline.starAt ?? 0) * speed;
            c.burstPos = step.star ?? undefined;
            c.burstKind = step.star ? (step.starKind ?? 'estrella') : undefined;
            c.burstMs = (STAR_GROW_MS + STAR_SHRINK_MS) * speed;
            playClear(c, step, STAR_GROW_MS * speed);
            render();
          }, at);
          at += timeline.total * speed + 60;

          // 4. Les peces cauen i els punts se sumen.
          later(() => {
            const before = new Set(c.grid.flatMap((row) => row.flatMap((p) => (p ? [p.id] : []))));
            const starsBefore = starsOf(c);
            const objectiveBefore = c.objectiveDone;
            c.impacts = new Map();
            c.clearing = new Map();
            c.lines = [];
            c.blasts = [];
            c.burst = false;
            c.grid = step.grid;
            if (step.cells) c.cells = step.cells;
            if (step.moves) c.movesLeft = Math.max(0, c.movesLeft + step.moves);
            c.fresh = new Set(step.grid.flatMap((row) => row.flatMap((p) => (p && !before.has(p.id) ? [p.id] : []))));
            c.score += step.points;
            c.objectiveDone += progressBy[stepIndex] ?? 0;
            // L'objectiu del Remigi complert: el rètol ho diu (★), però el nivell continua fins als moviments o les 3 estrelles.
            if (c.objective && objectiveBefore < c.objective.amount && c.objectiveDone >= c.objective.amount) c.banner = '★ Objectiu complert!';
            c.stats = {
              ...c.stats,
              lines: c.stats.lines + step.lines.length,
              dice: c.stats.dice + step.dice,
              maxChain: Math.max(c.stats.maxChain, step.chain),
              pieces: c.stats.pieces + step.removed.length,
            };
            sfx.land((FALL_MS * pace * 0.8) / 1000);
            sfx.score(0);
            const starsNow = starsOf(c);
            if (starsNow > starsBefore) sfx.star(starsNow, 0.15);
            render();
          }, at);
          at += FALL_MS * pace + 80 + (stepIndex < result.steps.length - 1 ? STEP_REST_MS * pace : 0);
        }

        later(() => {
          c.grid = result.grid;
          c.cells = pending.current?.cells ?? c.cells;
          c.movesLeft = pending.current?.movesLeft ?? c.movesLeft;
          c.score = pending.current?.score ?? c.score;
          c.stats = pending.current?.stats ?? c.stats;
          c.objectiveDone = pending.current?.objectiveDone ?? c.objectiveDone;
          pending.current = null;
          c.fresh = new Set();
          c.motiu = new Set();
          c.banner = null;
          c.chain = 0;
          c.phase = 'playing';
          if (c.movesLeft <= 0) finish(starsOf(c) >= 1);
          // Amb les 3 estrelles ja no hi ha res més a guanyar: s'acaba sol i els moviments que queden sumen.
          else if (starsOf(c) === 3) finish(true);
          else {
            if (c.movesLeft <= 3) sfxMore.alerta(c.movesLeft);
            persist();
          }
          render();
        }, at);
      };

      // 1. L'intercanvi: fins que les peces no han acabat de lliscar no canvien de casella ni comença res més.
      if (swap) {
        if (swap.started === undefined) startSwap(swap);
        else render();
        const elapsed = swap.started === undefined ? 0 : performance.now() - swap.started;
        afterSlide(() => {
          c.moving = new Map();
          c.grid = swap.grid;
          render();
          steps(SETTLE_MS * pace);
        }, SWAP_MS * (slow ? 1 : 0.3) - elapsed);
      } else steps(0);
    },
    [render, finish, persist, later, afterSlide, state, startSwap],
  );

  /** Fa una jugada: l'intercanvi de dues peces veïnes i tot el que en surt. */
  const play = useCallback(
    (a: Pos, b: Pos) => {
      const c = state.current;
      if (c.phase !== 'playing') return;
      const mask = c.layout.mask;
      const kind = moveKind(c.grid, a, b, mask, c.cells);
      if (kind === 'invalid') {
        if (isActive(mask, b) && c.grid[b.row]?.[b.col]) {
          recordAction(c.historyId ?? null, { tipus: 'invalida', a: cell2(a), b: cell2(b), ...decision(c) });
          refuse(a, b);
        } else {
          c.selected = null;
          render();
        }
        return;
      }
      const seen = decision(c);
      const swap = { a, b, kind, pa: c.grid[a.row]![a.col]!, pb: c.grid[b.row]![b.col]! };
      // Bloquem el segon gest i cedim el primer fotograma al moviment.
      // Fins a resoldre la jugada, el desat conserva el tauler anterior intacte.
      c.phase = 'animating';
      c.selected = null;
      c.hint = null;
      c.refused = new Set();
      startSwap(swap);
      const started = performance.now();
      // El càlcul de la jugada pot trigar (sobretot a les tauletes): primer es pinta l'inici del lliscament.
      afterPaint(() => {
        if (state.current !== c || c.phase !== 'animating') return;
        // Ajuda discreta: a mitja partida, si vas per sota del ritme, les peces noves encaixen una mica més.
        const used = c.moves - c.movesLeft;
        const helpBefore = c.help;
        if (used >= c.moves / 2 && c.score < ((c.target * used) / c.moves) * 0.8) c.help = Math.min(0.45, c.help + 0.05);
        const disponibles = available(c);
        const result = playMove(c.grid, a, b, c.rng, spawnOf(c));
        advanceGuide();
        c.movesLeft -= 1;
        if (c.chainCharge > 0) c.chainCharge -= 1;
        c.rackPick = null;
        recordAction(c.historyId ?? null, {
          tipus: 'jugada',
          a: cell2(a),
          b: cell2(b),
          ...seen,
          disponibles,
          punts: pointsOf(result),
          ...(result.moves ? { movimentsDelta: result.moves } : {}),
          ...(c.help !== helpBefore ? { ajuda: { abans: helpBefore, despres: c.help } } : {}),
          ...objectiveOf(c, result, true),
          ...afterAction(c, result.grid, result.cells, c.score + result.points, Math.max(0, c.movesLeft + result.moves)),
        });
        animate(result, { ...swap, started, grid: kind === 'dice' ? c.grid : swapped(c.grid, a, b) });
      });
    },
    [render, refuse, animate, decision, available, afterPaint, startSwap, state, advanceGuide],
  );

  /** Prepara un nivell (per defecte, el que toca): la seva forma, amb una distribució nova de peces. */
  const prepare = useCallback(
    (level?: number, free = false) => {
      setGuide(3);
      clearTimers();
      pending.current = null;
      cancelSwipe();
      clearGame();
      setHelp(false);
      // La que es deixa a mitges queda abandonada a l'historial (una d'acabada no canvia).
      abandonRecord(state.current.historyId ?? null);
      const p = readProgress();
      // Un tauler a l'atzar: el mateix nivell (torna a començar) o un d'escollit a l'atzar.
      const q = free && level === undefined ? state.current.quinzena : undefined;
      state.current = q ? quinzenaGame(p, q) : free ? newGame(p, level ?? randomBoardLevel(p.level), false, true) : newGame(p, level ?? p.level);
      render();
    },
    [render, clearTimers, state],
  );

  /** Començar de zero: s'esborra tot i es torna al nivell 1. */
  const startOver = useCallback(() => {
    resetAll();
    setSound(soundOn());
    setRackGames(0);
    setConfirmReset(false);
    setProgress(readProgress());
    setLevelStars({});
    setBook({});
    setReward(null);
    setCelebrate(null);
    setHelps(readHelps());
    setSeen(readSeen());
    setOpenedChests(readOpenedChests());
    setMarks(readMarks());
    prepare(1);
    setView('mapa');
  }, [prepare]);

  /** Mostra la partida real, sense substituir ni esborrar la que ja es tenia.
   * Només es crea un tauler si es tria un altre nivell; el mateix es reutilitza
   * en prémer Juga, fins i tot si el generador ha necessitat una forma de reserva. */
  const openLevel = (level: number) => {
    const p = readProgress();
    if (level > p.level || level > openLevels(p.level, new Date())) {
      sfx.refuse();
      return;
    }
    const c = state.current;
    setCard(null);
    const offer = level === 1 && p.level === 1 && !readRackGames() && c.phase !== 'paused' && firstVisit();
    setWelcome(offer);
    if (offer) rememberVisit();
    setPreview(!c.free && c.level === level && (c.phase === 'paused' || c.phase === 'ready') ? c : newGame(p, level));
    sfx.select();
  };

  /** El capítol de la quinzena: el tauler següent, amb el paisatge del capítol i a la mida del jugador. */
  const openQuinzena = (chapter: number) => {
    const c = state.current;
    setCard(null);
    setPreview(c.quinzena === chapter && (c.phase === 'paused' || c.phase === 'ready') ? c : quinzenaGame(readProgress(), chapter));
    sfx.select();
  };

  /** Els dos daus del camí: un tauler a l'atzar, només quan ja s'han fet tots els nivells oberts. */
  const openRandom = () => {
    const p = readProgress();
    if (p.level <= openLevels(p.level, new Date())) {
      sfx.refuse();
      return;
    }
    const c = state.current;
    setCard(null);
    // Un tauler a l'atzar a mitges es reprèn; si no, se'n fa un de nou.
    setPreview(c.free && (c.phase === 'paused' || c.phase === 'ready') ? c : newGame(p, randomBoardLevel(p.level), false, true));
    sfx.select();
  };

  const closePreview = () => {
    setWelcome(false);
    previewDialog.current?.close();
    setCard(null);
    setPreview(null);
  };

  /** Tornar al camí: la partida es desa i queda en pausa. */
  const toMap = useCallback(() => {
    setGuide(3);
    const c = state.current;
    if (c.phase === 'playing' || c.phase === 'animating') {
      persist();
      if (!pending.current) c.moving = new Map();
      c.phase = 'paused';
      c.restored = true;
      c.selected = null;
    }
    startAfterIntro.current = false;
    setHelp(false);
    setView('mapa');
  }, [persist]);

  /** Després de superar un nivell: al camí, amb les estrelles noves i el personatge que avança. */
  const continueOnMap = useCallback(() => {
    const c = state.current;
    setCelebrate(c.level === progress.level - 1 ? { level: c.level, stars: starsOf(c) } : null);
    prepare(progress.level);
    setView('mapa');
  }, [prepare, progress.level]);

  const start = useCallback(() => {
    const c = state.current;
    if (c.phase !== 'ready') return;
    c.phase = 'playing';
    c.activeMs = 0;
    if (c.rack) setRackGames(countRackGame());
    // El 1r intent nou sense ★★★: una «Cadenes potenciades» de regal (un sol cop per nivell).
    if (c.impuls?.chains && takeChainGift(c.level)) {
      setHelps(gainHelps(['cadenes']));
      c.banner = 'Regal: Cadenes potenciades';
      later(() => {
        if (c.banner === 'Regal: Cadenes potenciades') c.banner = null;
        render();
      }, 1800);
    }
    startHistory(c);
    sfx.start();
    if (c.layout.intro) sfxMore.novetat();
    else if (c.layout.slot === 0 && c.layout.level > 1) sfxMore.tema();
    persist();
    render();
  }, [render, persist, startHistory, later]);

  const resume = useCallback(() => {
    const c = state.current;
    c.phase = 'playing';
    c.restored = false;
    c.activeMs = 0;
    if (!hasRecord(c.historyId ?? null)) {
      startHistory(c, true);
      persist();
    }
    sfx.start();
    render();
  }, [render, persist, startHistory]);

  const playPreview = () => {
    if (!preview) return;
    const p = readProgress();
    if (preview.level > p.level || preview.level > openLevels(p.level, new Date())) {
      closePreview();
      sfx.refuse();
      return;
    }
    if (preview !== state.current) {
      clearTimers();
      pending.current = null;
      cancelSwipe();
      clearGame();
      abandonRecord(state.current.historyId ?? null);
      state.current = preview;
    }
    setCelebrate(null);
    setHelp(false);
    closePreview();
    setView('joc');
    startAfterIntro.current = false;
    if (preview.phase === 'paused') resume();
    else if (preview.layout.elements.every(id => seen.has(id))) start();
    // Si hi ha elements nous, les explicacions segueixen abans de la partida.
    // En tancar l'última, es comença automàticament (sense una segona entrada).
    else {
      startAfterIntro.current = true;
      render();
    }
  };

  /** Una pista, només si es demana i en queden: primer les del nivell i després les guardades. */
  const askHint = () => {
    const c = state.current;
    if (c.phase !== 'playing' || c.hint || c.hintsLeft + readHelps().pista <= 0) return;
    const moves = scoringMoves(c.grid, c.layout.mask, c.cells);
    if (!moves.length) return;
    const hint = moves[Math.floor(Math.random() * moves.length)]!;
    recordAction(c.historyId ?? null, { tipus: 'pista', a: cell2(hint[0]), b: cell2(hint[1]), ...decision(c) });
    c.hint = hint;
    if (c.hintsLeft > 0) c.hintsLeft -= 1;
    else setHelps(spendHelp('pista'));
    sfx.hint();
    persist();
    render();
  };

  /** Tria una ajuda: el martell i l'intercanvi esperen que toquis el tauler; +3 moviments i fitxes noves, al moment. */
  const pickHelp = (id: HelpId) => {
    const c = state.current;
    if (c.phase !== 'playing') return;
    c.rackPick = null;
    if ((id === 'martell' || id === 'canvi') && c.tool === id) {
      c.tool = null;
      c.selected = null;
      render();
      return;
    }
    if (helps[id] <= 0) {
      sfx.refuse();
      return;
    }
    if (id === 'cadenes') {
      // Ja n'hi ha una d'activa: no se'n gasta una altra.
      if (c.chainCharge > 0) {
        sfx.refuse();
        return;
      }
      setHelps(spendHelp(id));
      c.chainCharge = CHAIN_HELP_MOVES;
      recordAction(c.historyId ?? null, { tipus: 'cadenes', ...decision(c) });
      const text = `Cadenes ×2 · ${CHAIN_HELP_MOVES} jugades`;
      c.banner = text;
      sfxMore.ajuda();
      persist();
      render();
      later(() => {
        if (c.banner === text) c.banner = null;
        render();
      }, 1400);
      return;
    }
    if (id === 'moviments') {
      setHelps(spendHelp(id));
      c.movesLeft += EXTRA_MOVES;
      recordAction(c.historyId ?? null, { tipus: 'moviments', ...decision(c), movimentsDelta: EXTRA_MOVES, moviments_queden: c.movesLeft });
      c.banner = `+${EXTRA_MOVES} moviments`;
      sfxMore.ajuda();
      persist();
      render();
      later(() => {
        if (c.banner === `+${EXTRA_MOVES} moviments`) c.banner = null;
        render();
      }, 1400);
      return;
    }
    if (id === 'noves') {
      // Les fitxes normals que es poden moure es tornen a sortejar; la resta (gel, neu, fixes, especials) es queda.
      const next = renewTiles(c.grid, c.rng, spawnOf(c));
      if (!next) {
        sfx.refuse();
        return;
      }
      setHelps(spendHelp(id));
      recordAction(c.historyId ?? null, { tipus: 'noves', ...decision(c), ...afterAction(c, next, c.cells, c.score, c.movesLeft) });
      c.grid = next;
      c.hint = null;
      // Un tauler nou: el temps de decisió torna a començar.
      c.activeMs = 0;
      c.selected = null;
      c.tool = null;
      c.banner = 'Fitxes noves';
      sfxMore.ajuda();
      persist();
      render();
      later(() => {
        if (c.banner === 'Fitxes noves') c.banner = null;
        render();
      }, 1400);
      return;
    }
    c.tool = id;
    c.selected = null;
    c.hint = null;
    sfx.select();
    render();
  };

  /** El martell o l'intercanvi lliure sobre el tauler. */
  const applyTool = (pos: Pos) => {
    const c = state.current;
    if (c.tool === 'martell') {
      if (!canHammer(c.grid[pos.row]?.[pos.col])) {
        sfx.refuse();
        return;
      }
      setHelps(spendHelp('martell'));
      sfxMore.ajuda();
      const seen = decision(c);
      const result = hammer(c.grid, pos, c.rng, spawnOf(c));
      recordAction(c.historyId ?? null, {
        tipus: 'martell',
        a: cell2(pos),
        ...seen,
        punts: pointsOf(result),
        ...objectiveOf(c, result, false),
        ...afterAction(c, result.grid, result.cells, c.score + result.points, Math.max(0, c.movesLeft + result.moves)),
      });
      animate(result, null);
      return;
    }
    const sel = c.selected;
    if (sel && sel.row === pos.row && sel.col === pos.col) {
      c.selected = null;
      render();
      return;
    }
    // Només es canvia amb una de les fitxes marcades en blanc; tocar-ne una altra que es pugui moure la tria.
    const targets = sel ? freeSwapTargets(c.grid, sel, c.layout.mask, c.cells) : [];
    if (!sel || !targets.some((t) => t.row === pos.row && t.col === pos.col)) {
      if (!canSwap(c.grid[pos.row]?.[pos.col], c.cells[pos.row]?.[pos.col])) {
        sfx.refuse();
        return;
      }
      c.selected = pos;
      sfx.select();
      render();
      return;
    }
    const result = freeSwap(c.grid, sel, pos, c.rng, spawnOf(c));
    if (!result.used) {
      refuse(sel, pos);
      return;
    }
    const pa = c.grid[sel.row]![sel.col]!;
    const pb = c.grid[pos.row]![pos.col]!;
    const grid = c.grid.map((row) => [...row]);
    grid[sel.row]![sel.col] = pb;
    grid[pos.row]![pos.col] = pa;
    setHelps(spendHelp('canvi'));
    sfxMore.ajuda();
    recordAction(c.historyId ?? null, {
      tipus: 'canvi',
      a: cell2(sel),
      b: cell2(pos),
      ...decision(c),
      ...objectiveOf(c, result, false),
      ...afterAction(c, result.grid, result.cells, c.score + result.points, Math.max(0, c.movesLeft + result.moves)),
    });
    animate(result, { a: sel, b: pos, kind: 'lliure', pa, pb, grid });
  };

  /** Tria (o deixa) una fitxa del faristol per baixar-la. */
  const pickRack = (slot: number) => {
    const c = state.current;
    if (c.phase !== 'playing' || !c.rack) return;
    c.rackPick = c.rackPick === slot ? null : slot;
    c.selected = null;
    c.tool = null;
    if (c.rackPick !== null) sfx.select();
    render();
  };

  /**
   * Baixa la fitxa triada del faristol a una casella: ha de fer trio o escala
   * i, si encara no s'ha sortit, sumar 30 o més d'entrada. La del tauler va al
   * faristol. Gasta un moviment (es pot fer tantes vegades com es vulgui).
   */
  const placeRack = (pos: Pos) => {
    const c = state.current;
    const rack = c.rack;
    const slot = c.rackPick;
    if (!rack || slot === null) return;
    const tile = rack.tiles[slot]!;
    const placement: Placement | null = rackPlacement(c.grid, pos, tile, c.layout.mask, c.cells);
    if (!placementOk(placement, rack.opened)) {
      // No s'hi val: la casella tremola i el rètol diu per què (no gasta res).
      c.refused = new Set([key(pos)]);
      c.banner = !placement
        ? 'Aquesta peça no es pot canviar'
        : !placement.combines
          ? 'Aquí no fa trio ni escala'
          : `Per sortir cal ${OPENING_VALUE} (fas ${placement.value})`;
      sfx.refuse();
      render();
      later(() => {
        c.refused = new Set();
        if (c.phase === 'playing') c.banner = null;
        render();
      }, 1600);
      return;
    }
    const seen = decision(c);
    const result = placeFromRack(c.grid, pos, tile, c.rng, spawnOf(c), rack.opened);
    advanceGuide();
    const opening = rack.opened ? null : placement!.value;
    const n = c.moves - c.movesLeft;
    c.rack = {
      tiles: rack.tiles.map((t, i) => (i === slot && result.replaced ? toRack(result.replaced, slot, n) : t)),
      opened: true,
    };
    c.movesLeft -= 1;
    if (c.chainCharge > 0) c.chainCharge -= 1;
    recordAction(c.historyId ?? null, {
      tipus: 'faristol',
      a: cell2(pos),
      ...seen,
      faristol: {
        fitxa: { color: tile.color, valor: tile.value, ...(tile.special === 'comodi' ? { comodi: true } : {}) },
        suma: placement!.value,
        sortida: opening !== null,
        ranura: slot,
      },
      punts: pointsOf(result),
      ...(result.moves ? { movimentsDelta: result.moves } : {}),
      ...objectiveOf(c, result, true, result.placed),
      ...afterAction(c, result.grid, result.cells, c.score + result.points, Math.max(0, c.movesLeft + result.moves)),
    });
    sfx.swap();
    animate(result, null, { grid: result.placed, opening });
  };

  // La música (es pot silenciar): per Nadal, la nadala al camí; a les partides (i al camí la resta de l'any), el piano de cua
  // (piano/motor.ts) que comença amb la melodia del títol del capítol i la desenvolupa sense fi, per a l'edat de la configuració.
  const musicChapter = chapterOfLevel(view === 'mapa' ? progress.level : state.current.level);
  const tune = view === 'mapa' && christmas ? CAROL : chapterSong(musicChapter);
  const pianoStart = useMemo(() => chapterPianoStart(musicChapter), [musicChapter]);
  usePianoMusic('remicrack', { on: music && tune !== CAROL, volume, inici: pianoStart, variant: tune.id });
  useEffect(() => {
    if (music && tune === CAROL) startSong(CAROL);
    else stopSong();
  }, [music, tune]);
  useEffect(() => () => stopSong(), []);
  useEffect(() => {
    if (!music) stopSong();
  }, [music]);
  const toggleMusic = () => {
    setMusicOn(!music);
    setMusic(!music);
  };

  const toggleSound = () => {
    setSoundOn(!sound);
    setSound(!sound);
    if (!sound) sfx.select();
  };

  /* El regal del dia: la primera vegada que s'obre el camí cada dia, una ajuda. */
  // Amb el compte, després d'ajuntar-hi el progrés: el regal es dona sobre les ajudes bones.
  useEffect(() => {
    if (view !== 'mapa' || !cloudReady) return;
    const id = dailyGift(new Date());
    if (id) {
      setGift(id);
      setHelps(readHelps());
      sfxMore.regal();
    }
  }, [view, cloudReady]);

  /*
   * El temps jugat: només mentre es juga un nivell i l'app es veu. Es va
   * sumant cada 10 s (un salt més llarg vol dir que el mòbil s'ha adormit).
   */
  const playing = !lesson && view === 'joc' && (s.phase === 'playing' || s.phase === 'animating');
  useEffect(() => {
    if (!playing) return;
    let last = Date.now();
    const add = () => {
      const now = Date.now();
      const gap = now - last;
      last = now;
      if (document.visibilityState === 'visible' && gap > 0 && gap < 30_000) addPlayTime(gap);
    };
    const tick = setInterval(add, 10_000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') add();
      else last = Date.now();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisibility);
      add();
      setMarks(readMarks());
    };
  }, [playing]);

  /*
   * El temps de decisió: només corre amb el tauler quiet i a punt per jugar
   * (sense animacions, sense eina triada, sense res obert al damunt, amb
   * l'app visible i sense el dit sobre el tauler), per a l'historial.
   */
  useEffect(() => {
    if (view !== 'joc') return;
    let last = performance.now();
    const tick = setInterval(() => {
      const now = performance.now();
      const dt = Math.min(1000, now - last);
      last = now;
      const c = state.current;
      if (c.phase !== 'playing' || c.tool || blocking.current || document.visibilityState !== 'visible' || pressing()) return;
      c.activeMs += dt;
      // Amb el joc quiet, les jugades del tauler es classifiquen d'avançada (per a l'historial).
      classesOf(c);
    }, TICK_MS);
    return () => clearInterval(tick);
  }, [view, render, pressing, classesOf, state]);

  const [historyCount, setHistoryCount] = useState<number | null>(null);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  /** Descarrega l'historial de partides (un JSON; no s'envia enlloc). */
  const downloadHistory = () => {
    flushHistory();
    const blob = new Blob([exportHistory()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `remicrack-historial-${localStamp(new Date()).slice(0, 10).replace(/-/g, '')}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  /* Mentre es juga, i a la pantalla final, una publicació nova no recarrega la pàgina. */
  const inGame = view === 'joc' && s.phase !== 'ready';
  useEffect(() => (inGame ? holdUpdates() : undefined), [inGame]);

  /* En amagar la pàgina o sortir, es desa la partida; res no queda corrent ni sonant. */
  useEffect(() => {
    const onHide = () => {
      persist();
      flushHistory();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
      clearTimers();
      onHide();
      pending.current = null;
      cancelSwipe();
      stopAll();
    };
  }, [persist, clearTimers]);

  /* Un toc: tria la fitxa, o juga la triada amb la veïna; amb una eina, l'aplica. Els buits no responen. */
  const tapCell = (pos: Pos) => {
    const c = state.current;
    if (c.phase !== 'playing') return;
    if (c.tool) {
      applyTool(pos);
      return;
    }
    if (c.rackPick !== null) {
      placeRack(pos);
      return;
    }
    const sel = c.selected;
    if (sel && linked(sel, pos, c.cells)) {
      play(sel, pos);
    } else {
      c.selected = sel && sel.row === pos.row && sel.col === pos.col ? null : pos;
      if (c.selected) sfx.select();
      render();
    }
  };

  const specials = specialTiles(s);
  const festaId = specials.festa;
  const mask = s.layout.mask;
  /** La mida de la vista: 8×8 (9×9 només per a les partides d'abans). Les peces sempre fan la mateixa mida dins d'un tauler. */
  const size = maskSize(mask);
  // Només valors visibles. No es consulta el motor de jugades ni es marca cap destí.
  const source = pressed && !s.tool && s.rackPick === null && s.phase === 'playing'
    ? s.grid[pressed.row]?.[pressed.col] : null;
  const focus = source?.kind === 'tile' && !source.hidden && source.special !== 'comodi' && !isBulb(source)
    ? source : null;
  const hintKeys = new Set(s.hint ? s.hint.map(key) : []);
  /** Amb l'intercanvi lliure i una fitxa triada: les fitxes amb què es pot canviar (marc blanc). */
  const swapKeys = new Set(s.tool === 'canvi' && s.selected ? freeSwapTargets(s.grid, s.selected, mask, s.cells).map(key) : []);
  /**
   * Fins que no s'ha sortit del faristol, amb una fitxa del faristol triada: on es pot posar i el que sumaria la
   * jugada d'entrada. Les que arriben a 30 són daurades, i la que més suma, encara més brillant; les altres, grises
   * (no s'hi val). Un cop s'ha sortit, ja no es marca res.
   */
  const rackTile = s.rack && !s.rack.opened && s.rackPick !== null && s.phase === 'playing' ? s.rack.tiles[s.rackPick] : undefined;
  const rackAt = useMemo(
    () => new Map(rackTile ? rackTargets(s.grid, rackTile, mask, s.cells).map(({ pos, placement }) => [key(pos), placement.value] as const) : []),
    [rackTile, s.grid, s.cells, mask],
  );
  const rackBest = Math.max(0, ...rackAt.values());
  const maxScore = starThresholds(s.target)[2];
  const progressPct = Math.min(100, (s.score / Math.max(1, maxScore)) * 100);
  const stars = starsOf(s);
  const pointsStars = starsFor(s.score, s.target);
  const milestones = STAR_FACTORS.map((factor, i) => {
    const goal = i === 0 && s.objective;
    const label = goal ? `${Math.min(s.objectiveDone, goal.amount)}/${goal.amount}` : fmt(starThresholds(s.target)[i]!);
    const left = goal ? '28%' : `${(factor / STAR_FACTORS[2]) * 100}%`;
    const title = `${'★'.repeat(i + 1)} ${goal ? objectiveText(goal) + ' · ' : ''}${label}`;
    return { label, left, title, earned: stars > i };
  });
  const title = `${s.quinzena ? `Capítol de la quinzena · ${Math.min(CHAPTER_LENGTH, quinzenaFets(s.quinzena) + (s.phase === 'won' ? 0 : 1))}/${CHAPTER_LENGTH}` : s.free ? RANDOM_BOARD : `Nivell ${s.level}`} · ${s.layout.name}`;
  const ended = s.phase === 'won' || s.phase === 'lost';
  /* El nivell que ve després d'una victòria (el que toca jugar ara) i la seva forma. */
  const nextLevel = progress.level;
  const nextLayout = s.phase === 'won' ? levelLayout(nextLevel, generatorVersionAt(new Date())) : null;
  const scene = sceneFor(shownLevel(s));
  /** La presentació que toca: el primer element del nivell que encara no s'ha presentat. */
  const introId = s.phase === 'ready' ? (s.layout.elements.find((id) => !seen.has(id)) ?? null) : null;
  const introLeft = s.phase === 'ready' ? s.layout.elements.filter((id) => !seen.has(id)).length : 0;
  // Amb l'ajuda, una explicació o el camí al davant, el temps de decisió no corre.
  blocking.current = lesson || view !== 'joc' || help || opened !== null || introId !== null || preview !== null;
  const closeIntro = () => {
    if (!introId) return;
    markSeen([introId]);
    const updated = readSeen();
    setSeen(updated);
    sfx.select();
    if (startAfterIntro.current && s.layout.elements.every(id => updated.has(id))) {
      startAfterIntro.current = false;
      start();
    }
  };

  if (view === 'mapa') {
    return (
      <section className="remicrack rc-vista-mapa" data-no-app-swipe>
        <RemiCrackMapa
          light={light}
          current={progress.level}
          open={openLevels(progress.level, new Date())}
          stars={levelStars}
          record={progress.best}
          marks={marks}
          celebrate={celebrate}
          helps={helps}
          gift={gift ? HELP_INFO[gift].name : null}
          onGiftSeen={() => setGift(null)}
          sound={sound}
          onToggleSound={toggleSound}
          music={music}
          musicTitle={tune === CAROL ? 'la nadala' : `la melodia de «${chapterName(chapterOfLevel(progress.level))}»`}
          onToggleMusic={toggleMusic}
          onElement={(id) => {
            setCard(id);
            sfx.select();
          }}
          onLearn={() => setLesson(true)}
          onPlay={openLevel}
          onRandom={openRandom}
          onQuinzena={openQuinzena}
          onHome={onHome}
          onLocked={() => sfx.refuse()}
          chestOpen={!!chest}
          book={book}
          openedChests={openedChests}
          onChest={(c) => {
            // Un cofre només s'obre una vegada: queda marcat en obrir-lo.
            const opened = readOpenedChests();
            if (opened.has(c.block) || c.after >= progress.level) return;
            const chapter = chapterOfLevel(c.after);
            const color = readAvatar();
            const before = fragments(chapter, progress.level, opened, book).pixels;
            const after = markChestOpened(c.block);
            const updated = updateAlbum(book, progress.level, after, color, dayKey(new Date()));
            saveAlbum(updated);
            setBook(updated);
            const pixels = fragments(chapter, progress.level, after, updated).pixels;
            setReward(pixels > before ? { chapter, color, gain: CHEST_PIXELS, pixels } : null);
            setOpenedChests(after);
            setChest(c);
          }}
        />
        {chest && <RemiCrackCofre pixels={reward && <PixelPrize {...reward} />} chest={chest} onPrize={(id) => setHelps(gainHelp(id))} onClose={() => setChest(null)} />}
        {card && !preview && (
          <div className="remicrack-capa rc-capa-presentacio" role="dialog" aria-label={ELEMENTS[card].name} onClick={() => setCard(null)}>
            <div className="rc-targeta rc-targeta-presentacio" onClick={(e) => e.stopPropagation()}>
              <ElementCard id={card} />
              <button type="button" className="rc-boto-gran" onClick={() => setCard(null)}>
                Tanca
              </button>
            </div>
          </div>
        )}
        {preview && (
          <dialog ref={previewDialog} className="rc-dialog-nivell rcn-dialog"
            data-nivell-tema={themeOf(preview.layout.chapter)}
            style={{ '--rc-nivell-accent': THEMES[themeOf(preview.layout.chapter)].accent } as React.CSSProperties}
            aria-label={card ? ELEMENTS[card].name : `${preview.quinzena ? 'Capítol de la quinzena' : preview.free ? RANDOM_BOARD : `Nivell ${preview.level}`} · ${preview.layout.name}`}
            onCancel={e => { e.preventDefault(); if (card) setCard(null); else closePreview(); }}>
            {card ? (
              <div className="rc-nivell-interior rc-nivell-element">
                <ElementCard id={card} />
                <button type="button" className="rc-nivell-juga" onClick={() => setCard(null)}>Tanca</button>
              </div>
            ) : (
              <RemiCrackNivell
                welcome={welcome && (
                  <div className="rc-apren-choices">
                    <VideoLink open={() => setLesson(true)} />
                    <button className="rc-apren-practica" type="button" onClick={() => {setGuide(0); playPreview();}}>Juga amb guia · 3 jugades</button>
                  </div>
                )}
                info={{
                  level: preview.level,
                  layout: preview.layout,
                  target: preview.target,
                  objective: preview.objective,
                  // Els daus no repeteixen mai les normes del faristol.
                  rack: !(preview.free && !preview.quinzena) && rackGames < RACK_RULES_GAMES ? preview.rack : undefined,
                  objectiveDone: preview.objectiveDone,
                  movesLeft: preview.movesLeft,
                  score: preview.score,
                  paused: preview.phase === 'paused',
                  rhythm: preview.rhythm,
                  showRhythm: preview.level >= progress.level,
                  hintsLeft: preview.hintsLeft,
                  done: preview.level < progress.level,
                  bestStars: preview.free ? 0 : (levelStars[preview.level] ?? 0),
                  impuls: preview.impuls,
                  free: preview.free,
                  ...(preview.quinzena ? { quinzena: { done: quinzenaFets(preview.quinzena) } } : {}),
                }}
                helps={helps}
                onClose={closePreview}
                onPlay={playPreview}
                onRestart={() => {
                  const p = readProgress();
                  setPreview(preview.quinzena ? quinzenaGame(p, preview.quinzena) : preview.free ? newGame(p, randomBoardLevel(p.level), false, true) : newGame(p, preview.level));
                }}
                onElement={setCard}
              />
            )}
          </dialog>
        )}
        {video}
        {portada && <RemiCrackEntrada onDone={() => setPortada(false)} />}
      </section>
    );
  }

  return (
    <section
      className="remicrack"
      data-no-app-swipe
      data-tema={scene.theme}
      data-repte={s.objective ? '' : undefined}
      data-faristol={s.rack ? (compactRack ? 'net' : '') : undefined}
      style={{ '--rc-n': size, ...scene.vars } as React.CSSProperties}
    >
      {/* El fons: un tema per capítol i una escena diferent a cada nivell. */}
      <RemiCrackFons level={shownLevel(s)} light={light} />

      {video}
      <div className="rc-columna">
        {guide < 3 && s.phase === 'playing' && !s.tool && !help && !opened && !lesson && !s.hint &&
          <Guide game={s} step={guide} stop={() => setGuide(3)} />}
        {(specials.ids.length > 0 || festaId) && (
          <div className="rc-especials" role="group" aria-label="Fitxes especials">
            {specials.ids.map((id) => (
              <button key={id} type="button" className="rc-especials-boto" aria-label={`${ELEMENTS[id].name}: com funciona`} title={ELEMENTS[id].name} onClick={() => setCard(id)}>
                <ElementSample id={id} />
              </button>
            ))}
            {festaId && (
              <button type="button" className="rc-especials-boto" aria-label={`${FESTA[festaId].piece}: com funciona`} title={FESTA[festaId].piece} onClick={() => setCard({ festa: festaId })}>
                <span className="rc-mostra"><FestaArt id={festaId} /></span>
              </button>
            )}
          </div>
        )}
        <header className="rc-cap">
          <button type="button" className="rc-boto-rodo" aria-label="Camí" onClick={toMap}>
            <BackIcon />
          </button>
          <div className="rc-titol">
            <h2>{title}</h2>
            <span className="rc-subtitol">
              <Capitol level={s.level} />
              <span>{s.layout.festa ? FESTA[s.layout.festa].name : chapterName(s.layout.chapter)}</span>
            </span>
          </div>
          <button
            type="button"
            className="rc-boto-rodo"
            aria-label="Com es juga"
            aria-pressed={help}
            onClick={() => setHelp((h) => !h)}
          >
            <HelpIcon />
          </button>
          <button type="button" className="rc-boto-rodo rc-so" aria-label="Música" title={`Música: la melodia de «${chapterName(s.layout.chapter)}»`} aria-pressed={music} onClick={toggleMusic}>
            <MusicIcon off={!music} />
          </button>
          <button type="button" className="rc-boto-rodo rc-so" aria-label="Efectes sonors" aria-pressed={sound} onClick={toggleSound}>
            <SpeakerIcon off={!sound} />
          </button>
        </header>

        <div className="rc-hud" aria-live="polite">
          <div className="rc-moviments" data-pocs={s.movesLeft <= 3 ? '' : undefined}>
            <strong data-moviments={s.movesLeft}>{s.movesLeft}</strong>
            <span>{s.movesLeft === 1 ? 'moviment' : 'moviments'}</span>
          </div>
          <div className="rc-marcador">
            <div className="rc-punts-linia">
              <strong data-punts={s.score}>{fmt(s.score)}</strong>
              <span className="rc-objectiu">
                {s.objective ? (
                  // Amb objectiu del Remigi, els punts només porten a ★★ i ★★★.
                  pointsStars >= 3 ? (
                    <>{stars === 3 ? '★★★' : 'Falta completar la missió'}</>
                  ) : (
                    <>
                      {pointsStars >= 2 ? '★★★' : '★★'} a <b>{fmt(starThresholds(s.target)[pointsStars >= 2 ? 2 : 1]!)}</b>
                    </>
                  )
                ) : s.score >= s.target ? (
                  <>Objectiu assolit: continua</>
                ) : (
                  <>
                    objectiu <b>{fmt(s.target)}</b>
                  </>
                )}
              </span>
            </div>
            {/* Una sola barra fins a les 3 estrelles (`STAR_FACTORS`), amb cada estrella al seu llindar real. */}
            <div
              className="remicrack-barra"
              role="meter"
              aria-label="Punts"
              aria-valuemin={0}
              aria-valuemax={maxScore}
              aria-valuenow={Math.min(s.score, maxScore)}
            >
              <span className="rc-barra-ple" style={{ width: `${progressPct}%` }} />
              {milestones.map(({ left, title, earned }, i) => (
                <span key={i} className={earned ? 'rc-fita assolit' : 'rc-fita'} style={{ left }} title={title}>★</span>
              ))}
            </div>
            <span className="rc-llindars">
              {milestones.map(({ left, label, title, earned }, i) => (
                <span key={i} className={earned ? 'assolit' : undefined} style={{ left }}>
                  <span className="rc-amagat">{title}</span>
                  <span aria-hidden="true">{label}</span>
                </span>
              ))}
            </span>
          </div>
        </div>
        {s.objective && <ObjectiveBar objective={s.objective} done={s.objectiveDone} />}

        <div
          className="remicrack-embolcall"
          data-cadena={s.chain > 1 ? Math.min(s.chain, 6) : undefined}
          data-estrella={s.burst ? '' : undefined}
          data-eina={s.tool ?? undefined}
          style={
            s.burst
              ? ({ '--rc-estrella-retard': `${s.burstAt ?? 0}ms`, '--rc-estrella-dura': `${s.burstMs ?? 0}ms` } as React.CSSProperties)
              : undefined
          }
        >
          <Safata mask={mask} size={size} />
          <div
            className="remicrack-tauler"
            role="grid"
            data-massiu={s.clearing.size + s.impacts.size > 18 ? '' : undefined}
            style={{ '--rc-swap': SWAP_MS + 'ms', '--rc-temps': FX_TIME, '--rc-ona': FX_TIME * chainRate(s.chain) } as React.CSSProperties}
            aria-label={`Tauler: ${s.layout.name}`}
            aria-busy={s.phase === 'animating'}
            {...swipeHandlers}
          >
            {s.grid.slice(0, size).map((row, r) =>
              row.slice(0, size).map((piece, c) => {
                const k = `${r},${c}`;
                // Els buits permanents: no admeten peces ni tocs.
                if (!mask[r]![c]) return <div key={`buit-${k}`} className="remicrack-buit" aria-hidden="true" />;
                const sel = s.selected?.row === r && s.selected.col === c;
                const delay = s.clearing.get(k) ?? s.impacts.get(k);
                const motion = s.moving.get(k);
                const numbered = piece?.kind === 'tile' && !piece.hidden && piece.special !== 'comodi' && !isBulb(piece);
                const related = focus && numbered && (piece.value === focus.value ||
                  (piece.color === focus.color && Math.abs(piece.value - focus.value) === 1));
                const cls = [
                  'remicrack-cel',
                  focus && piece?.kind === 'tile' && piece !== focus && (related ? 'rc-afi' : 'rc-atenuada'),
                  sel && 'triada',
                  s.clearing.has(k) && 'esclata',
                  s.impacts.has(k) && 'impacte',
                  hintKeys.has(k) && 'pista',
                  swapKeys.has(k) && 'canviable',
                  rackAt.has(k) && (rackAt.get(k)! >= OPENING_VALUE ? 'faristol-lloc' : 'faristol-curt'),
                  rackAt.has(k) && rackAt.get(k)! >= OPENING_VALUE && rackAt.get(k) === rackBest && 'faristol-millor',
                  piece && s.fresh.has(piece.id) && 'nova',
                  s.motiu.has(k) && 'motiu',
                  s.refused.has(k) && 'nega',
                  motion && (motion.clash ? 'xoca' : 'mou'),
                ]
                  .filter(Boolean)
                  .join(' ');
                const style = {
                  '--i': r + c,
                  ...(delay !== undefined ? { '--retard': `${delay}ms` } : {}),
                  ...(motion ? { '--dx': motion.dx, '--dy': motion.dy } : {}),
                } as unknown as React.CSSProperties;
                return (
                  <div
                    key={piece?.id ?? k}
                    className={cls}
                    style={style}
                    data-fila={r}
                    data-col={c}
                    role="gridcell"
                    aria-label={label(piece, s.cells[r]![c])}
                    aria-selected={sel}
                    data-suma={rackAt.has(k) ? rackAt.get(k) : undefined}
                  >
                    {/* El dau que roda en 3D; en mode lleuger, només llisca. */}
                    {piece &&
                      (motion?.roll && !light ? (
                        <RollingDie from={motion.roll.from} to={motion.roll.to} dx={motion.dx} dy={motion.dy} />
                      ) : (
                        <PieceView piece={piece} />
                      ))}
                  </div>
                );
              }),
            )}
            {/* Les caselles especials, damunt de les peces (no reben tocs). */}
            {s.cells.slice(0, size).flatMap((row, r) =>
              row.slice(0, size).flatMap((cell, c) =>
                cell && mask[r]![c]
                  ? [
                      <span
                        key={`casella-${r},${c}`}
                        className={`rc-casella rc-casella-${cell.kind}`}
                        data-n={cell.kind === 'font' ? 4 - (cell.n ?? 0) : undefined}
                        style={
                          {
                            top: `calc(var(--rc-marge) + var(--rc-cel) * ${r})`,
                            left: `calc(var(--rc-marge) + var(--rc-cel) * ${c})`,
                          } as React.CSSProperties
                        }
                        aria-hidden="true"
                      />,
                    ]
                  : [],
              ),
            )}
            {!light && (s.impacts.size > 0 || s.clearing.size > 0 || s.burst || s.blasts.length > 0) && (
              <Espurnes speed={FX_TIME * chainRate(s.chain)} size={size} impacts={s.impacts} grid={s.grid} cells={s.cells} clearing={s.clearing} blasts={s.blasts}
                burstAt={s.burstAt} burstKind={s.burstKind} burstMs={s.burstMs} />
            )}
            {/* Els raigs, només damunt dels trams actius de cada línia (un buit no s'il·lumina). */}
            {s.lines.flatMap(({ id, delay, origin, byDie }) => {
              const index = Number(id.slice(1));
              const row = id[0] === 'r';
              return activeRuns(mask, id).map(({ from, to }) => {
                const length = to - from + 1;
                const pivot = Math.min(100, Math.max(0, ((origin - from + 0.5) / length) * 100));
                return (
                  <span
                    key={`${id}-${from}`}
                    className={`rc-raig ${row ? 'rc-raig-fila' : 'rc-raig-columna'}${byDie ? ' rc-raig-dau' : ''}`}
                    style={
                      {
                        '--retard': `${delay}ms`,
                        '--llarg': length,
                        '--origen': `${pivot}%`,
                        [row ? 'top' : 'left']: `calc(var(--rc-marge) + var(--rc-cel) * ${index})`,
                        [row ? 'left' : 'top']: `calc(var(--rc-marge) + var(--rc-cel) * ${from})`,
                      } as unknown as React.CSSProperties
                    }
                    aria-hidden="true"
                  />
                );
              });
            })}
            {/* L'estrella de Nadal (o el tortell de Reis): surt de la seva casella, creix fins als costats del tauler i s'encongeix mentre es dissol. */}
            {s.burst && s.burstPos && (
              <span
                className={s.burstKind === 'tortell' ? 'rc-estrella-gran rc-tortell-gran' : s.burstKind === 'cor' ? 'rc-estrella-gran rc-cor-gran' : 'rc-estrella-gran'}
                style={
                  {
                    '--dx': s.burstPos.col + 0.5 - size / 2,
                    '--dy': s.burstPos.row + 0.5 - size / 2,
                  } as unknown as React.CSSProperties
                }
                aria-hidden="true"
              >
                {s.burstKind === 'tortell' ? (
                  <svg viewBox="0 0 24 24">
                    <TortellArt />
                  </svg>
                ) : s.burstKind === 'cor' ? (
                  <CorArt />
                ) : (
                  <svg viewBox="-50 -50 100 100">
                    <defs>
                      <radialGradient id="rc-or" cx="44%" cy="35%" r="62%">
                        <stop stopColor="#fffef0" />
                        <stop offset=".42" stopColor="#ffe569" />
                        <stop offset=".79" stopColor="#ffa219" />
                        <stop offset="1" stopColor="#fa6516" />
                      </radialGradient>
                    </defs>
                    <polygon points={STAR_POINTS} style={{ fill: 'url(#rc-or)' }} />
                    <polygon points={STAR_POINTS} transform="scale(.68)" style={{ fill: 'none', strokeWidth: 1, opacity: .7 }} />
                  </svg>
                )}
              </span>
            )}
            {/* L'esclat de cada bombeta: una ona de llum del seu color que cobreix les veïnes. */}
            {s.blasts.map((b) => (
              <span
                key={`esclat-${b.id}`}
                className={`rc-esclat-bombeta rc-esclat-${b.color}${b.kind === 'llufa' ? ' rc-esclat-llufa' : ''}`}
                style={
                  {
                    '--retard': `${b.delay}ms`,
                    top: `calc(var(--rc-marge) + var(--rc-cel) * ${b.pos.row - 1})`,
                    left: `calc(var(--rc-marge) + var(--rc-cel) * ${b.pos.col - 1})`,
                  } as unknown as React.CSSProperties
                }
                aria-hidden="true"
              />
            ))}
            {/* Les llufes que volen: de la llufa que s'esborra cap a cada fitxa del seu color que penja. */}
            {s.blasts.flatMap((b) =>
              (b.hooks ?? []).map((h) => (
                <span
                  key={`llufa-${b.id}-${key(h)}`}
                  className={`rc-llufa-vol rc-${b.color}`}
                  style={
                    {
                      '--retard': `${b.delay}ms`,
                      '--vol': `${Math.round(LLUFA_FLY_MS * FX_TIME * chainRate(s.chain) * (0.45 + 0.1 * (Math.abs(h.row - b.pos.row) + Math.abs(h.col - b.pos.col))))}ms`,
                      '--dx': h.col - b.pos.col,
                      '--dy': h.row - b.pos.row,
                      top: `calc(var(--rc-marge) + var(--rc-cel) * ${b.pos.row})`,
                      left: `calc(var(--rc-marge) + var(--rc-cel) * ${b.pos.col})`,
                    } as unknown as React.CSSProperties
                  }
                  aria-hidden="true"
                >
                  {b.kind === 'confeti' ? <ConfetiArt className="rc-llufa-vol-svg" /> : <LlufaArt className="rc-llufa-vol-svg" />}
                </span>
              )),
            )}
          </div>
          {s.banner && (
            <div
              className={s.banner.startsWith('★') ? 'remicrack-punts rc-estrella-punts' : s.chain > 1 ? 'remicrack-punts rc-cadena' : 'remicrack-punts'}
              key={s.banner + s.score}
            >
              {s.banner}
            </div>
          )}

          {introId && !help && (
            <div className="remicrack-capa rc-capa-presentacio" role="dialog" aria-label={`Element nou: ${ELEMENTS[introId].name}`}>
              <div className="rc-targeta rc-targeta-presentacio">
                <ElementCard id={introId} isNew />
                <button type="button" className="rc-boto-gran" onClick={closeIntro}>
                  {introLeft > 1 ? `Entesos · en queden ${introLeft - 1}` : 'Entesos'}
                </button>
              </div>
            </div>
          )}
          {(card || festaCard) && !help && !introId && (
            <div className="remicrack-capa rc-capa-presentacio" role="dialog" aria-label={card ? ELEMENTS[card].name : festaCard ? FESTA[festaCard].piece : undefined} onClick={() => setCard(null)}>
              <div className="rc-targeta rc-targeta-presentacio" onClick={(e) => e.stopPropagation()}>
                {card ? <ElementCard id={card} /> : festaCard && <FestaBanner id={festaCard} />}
                <button type="button" className="rc-boto-gran" onClick={() => setCard(null)}>
                  Tanca
                </button>
              </div>
            </div>
          )}
          {s.phase === 'ready' && !help && !introId && !opened && (
            <div className="remicrack-capa rc-capa-entrada">
              <div className={s.layout.elements.length ? 'rc-targeta rc-amb-elements' : 'rc-targeta'}>
                <p className="rc-capitol-nom">
                  Capítol {s.layout.chapter} · {chapterName(s.layout.chapter)}
                </p>
                <h3>{title}</h3>
                {s.layout.festa && <FestaBanner id={s.layout.festa} />}
                {isSupercrack(s.level) && s.layout.numbers > 3 ? (
                  <p className="rc-ritme rc-ritme-dificil rc-ritme-molt">
                    <SupercrackIcon />
                    <span className="rc-molt-text">
                      <span>Nivell {SUPERCRACK}</span> <span>· fitxes de l’1 al {s.layout.numbers}</span>
                    </span>
                  </p>
                ) : s.rhythm !== 'normal' && s.level >= progress.level && (
                  <p className={`rc-ritme rc-ritme-${s.rhythm}`}>
                    {s.rhythm === 'dificil' ? <FlameIcon /> : <LeafIcon />}
                    {s.rhythm === 'dificil' ? 'Nivell difícil' : 'Nivell de descans'}
                  </p>
                )}
                {s.impuls && (
                  <p className="rc-impuls">
                    <strong>Impuls per a les ★★★:</strong> {impulsText(s.impuls)}
                  </p>
                )}
                {!s.layout.elements.length && <Capitol level={s.level} />}
                <Silueta mask={mask} />
                <ElementList ids={s.layout.elements} intro={s.layout.intro} onOpen={setCard} />
                {s.objective ? (
                  <>
                    <ObjectiveCard objective={s.objective} />
                    <p className="rc-entrada-objectiu">
                      En <strong>{s.moves} moviments</strong> · ★★ a {fmt(starThresholds(s.target)[1]!)} punts
                    </p>
                  </>
                ) : (
                  <p className="rc-entrada-objectiu">
                    Fes <strong>{fmt(s.target)} punts</strong> en <strong>{s.moves} moviments</strong>
                  </p>
                )}
                {/* Les normes del faristol, només a les dues primeres partides amb faristol (després ja se saben). */}
                {s.rack && !compactRack && rackGames < RACK_RULES_GAMES && (
                  <p className="rc-entrada-faristol">
                    <strong>Faristol:</strong> dues maneres de començar. Intercanvia dues fitxes veïnes del tauler, com
                    sempre, o baixa una fitxa del teu faristol sobre una del tauler: la primera vegada, la jugada ha de sumar{' '}
                    {OPENING_VALUE} o més (com per obrir al Remigi). Pots baixar-ne tantes com vulguis: cada una gasta un moviment.
                  </p>
                )}
                <p className="small">
                  Fitxes de l’1 al {s.layout.numbers} ·{' '}
                  {s.levelHints > 0 ? (s.levelHints === 1 ? '1 pista' : `${s.levelHints} pistes`) : 'sense pistes'}
                  {helps.pista > 0 ? ` (+${helps.pista} ${helps.pista === 1 ? 'guardada' : 'guardades'})` : ''}
                  {s.level < progress.level ? ' · nivell ja superat' : ''}
                </p>
                <button type="button" className="rc-boto-gran" onClick={start}>
                  Comença
                </button>
              </div>
            </div>
          )}
          {s.phase === 'paused' && !help && (
            <div className="remicrack-capa">
              <div className="rc-targeta">
                <h3>Partida desada</h3>
                <p>
                  {title}: {s.objective ? `${objectiveText(s.objective)} (${Math.min(s.objectiveDone, s.objective.amount)} fets), ${fmt(s.score)} punts` : `${fmt(s.score)} de ${fmt(s.target)} punts`}, {s.movesLeft}{' '}
                  moviments.
                </p>
                <div className="row remicrack-capa-botons">
                  <button type="button" className="rc-boto-gran" onClick={resume}>
                    Continua
                  </button>
                  <button type="button" className="secondary" onClick={() => prepare(s.quinzena ? undefined : s.level, s.free)}>
                    Torna a començar
                  </button>
                </div>
              </div>
            </div>
          )}
          {ended && !help && (
            <RemiCrackFinal
              phase={s.phase === 'won' ? 'won' : 'lost'}
              stars={stars}
              free={!!s.free}
              objective={s.objective}
              objectiveDone={s.objectiveDone}
              score={s.score}
              target={s.target}
              won={won}
              pixels={reward && <PixelPrize {...reward} />}
              random={s.free ? randomDay : null}
              quinzena={
                s.quinzena
                  ? {
                      name: chapterName(s.quinzena),
                      done: quinzenaFets(s.quinzena),
                      ...(quinzenaPremi ? { shapes: quinzenaPremi.shapes.map(shapeName), elements: quinzenaPremi.elements.map((id) => ELEMENTS[id].name) } : {}),
                    }
                  : null
              }
              next={nextLayout ? { level: nextLevel, mask: nextLayout.mask } : null}
              onContinue={continueOnMap}
              onMap={toMap}
              onReplay={() => prepare(s.level)}
              onAnother={() => prepare(undefined, true)}
            />
          )}
          {help && (
            <div className="remicrack-capa rc-capa-ajuda" role="dialog" aria-label="Com es juga">
              <div className="rc-targeta rc-ajuda">
                <h3>Com es juga</h3>
                {s.phase === 'animating' ? <p>Espera que acabi la jugada per veure el vídeo.</p> :
                  <div className="rc-apren-choices">
                    <VideoLink open={() => setLesson(true)} />
                    {s.phase === 'playing' && <button type="button" className="rc-apren-practica" onClick={() => {setGuide(guide < 3 ? 3 : 0); setHelp(false);}}>
                      {guide < 3 ? 'Surt de la guia' : 'Juga amb guia · 3 jugades'}
                    </button>}
                  </div>}

                <label className="rc-volum rc-grafics">
                  Gràfics
                  <RemiCrackGraphics label="Gràfics" />
                </label>
                <label className="rc-volum">
                  <MusicIcon off={!music || volume === 0} />
                  <span>Volum de la música</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={volume}
                    aria-label="Volum de la música"
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setVolume(v);
                      setMusicVolume(v);
                      if (v > 0 && !music) {
                        setMusicOn(true);
                        setMusic(true);
                      }
                    }}
                  />
                  <output>{volume}</output>
                </label>
                <Regles target={s.target} moves={s.moves} numbers={s.layout.numbers} objective={s.objective} />
                <h4>Ajudes</h4>
                <ul className="rc-ajudes-llista">
                  <li>
                    <RemiCrackHelpIcon id="martell" />
                    <span>
                      <strong>Fitxa fora</strong> treu la peça que toquis (la fitxa sencera, encara que tingui gel o cadena). No gasta moviment.
                    </span>
                  </li>
                  <li>
                    <RemiCrackHelpIcon id="canvi" />
                    <span>
                      <strong>Intercanvi lliure</strong>: canvia dues peces veïnes encara que no combinin. No gasta moviment.
                    </span>
                  </li>
                  <li>
                    <RemiCrackHelpIcon id="moviments" />
                    <span>
                      <strong>+{EXTRA_MOVES} moviments</strong> per a aquest nivell.
                    </span>
                  </li>
                  <li>
                    <RemiCrackHelpIcon id="noves" />
                    <span>
                      <strong>Fitxes noves</strong>: les fitxes normals que es poden moure es tornen a repartir. Les especials, els daus, el gel, la
                      neu i les que no es poden moure es queden on són. No gasta moviment.
                    </span>
                  </li>
                  <li>
                    <RemiCrackHelpIcon id="cadenes" />
                    <span>
                      <strong>Cadenes potenciades</strong>: a les {CHAIN_HELP_MOVES} jugades següents, cada pas de la reacció en cadena
                      val el doble (la jugada que fas, no). Fes-la servir quan el tauler estigui a punt per encadenar. Si acabes un
                      nivell sense ★★★, el primer intent nou te’n regala una.
                    </span>
                  </li>
                  <li>
                    <RemiCrackHelpIcon id="pista" />
                    <span>
                      <strong>Pista</strong> marca una jugada que fa punts. Cada nivell en porta algunes (menys com més difícil); quan
                      s’acaben, es gasten les guardades.
                    </span>
                  </li>
                </ul>
                <p className="small">
                  En comences amb dues de cada. Cada dia, en obrir el camí, te’n regalen una. Cada nivell superat en dona
                  tantes com estrelles (★ una, ★★ dues, ★★★ tres), i poden ser pistes; repetint-lo, només per les estrelles
                  noves. També en surten dels cofres del camí. Pistes guardades, en comences sense cap.
                </p>
                {s.layout.elements.length > 0 && (
                  <>
                    <h4>En aquest nivell</h4>
                    {s.layout.elements.map((id) => (
                      <ElementCard key={id} id={id} />
                    ))}
                  </>
                )}
                {[...seen].some((id) => id in ELEMENTS && !s.layout.elements.includes(id as ElementId)) && (
                  <>
                    <h4>Altres elements que ja coneixes</h4>
                    <ElementList
                      ids={(Object.keys(ELEMENTS) as ElementId[]).filter((id) => seen.has(id) && !s.layout.elements.includes(id))}
                      intro={null}
                      onOpen={(id) => {
                        setHelp(false);
                        setCard(id);
                      }}
                    />
                  </>
                )}
                <h4>Configuració</h4>
                <details
                  className="rc-diagnostic"
                  onToggle={(e) => {
                    if (e.currentTarget.open) setHistoryCount(historySize());
                    else setConfirmClearHistory(false);
                  }}
                >
                  <summary>Diagnòstic</summary>
                  <p className="small">
                    Les darreres 50 partides es guarden només en aquest aparell, sense dades personals, i no s’envien enlloc:
                    serveixen per estudiar com es juga i millorar el joc.
                    {historyCount !== null && ` Ara n’hi ha ${historyCount === 1 ? '1' : historyCount}.`}
                  </p>
                  <div className="row rc-diagnostic-botons">
                    <button type="button" className="rc-zero-boto" onClick={downloadHistory} disabled={historyCount === 0}>
                      Descarrega historial de partides
                    </button>
                    {confirmClearHistory ? (
                      <>
                        <button
                          type="button"
                          className="rc-boto-perill"
                          onClick={() => {
                            clearHistory();
                            setHistoryCount(0);
                            setConfirmClearHistory(false);
                          }}
                        >
                          Sí, esborra’l
                        </button>
                        <button type="button" className="secondary" onClick={() => setConfirmClearHistory(false)}>
                          No
                        </button>
                      </>
                    ) : (
                      <button type="button" className="rc-zero-boto" onClick={() => setConfirmClearHistory(true)} disabled={historyCount === 0}>
                        Esborra l’historial
                      </button>
                    )}
                  </div>
                </details>
                {cloud && <CompteNuvol cloud={cloud} />}
                <button type="button" className="rc-boto-gran" onClick={() => setHelp(false)}>
                  Entesos
                </button>
                {confirmReset ? (
                  <div className="rc-zero" role="group" aria-label="Començar de zero">
                    <p>S’esborrarà tot: el nivell, la dificultat, el rècord, les ajudes i la partida. Segur?</p>
                    <div className="row remicrack-capa-botons">
                      <button type="button" className="rc-boto-perill" onClick={startOver}>
                        Sí, esborra-ho tot
                      </button>
                      <button type="button" className="secondary" onClick={() => setConfirmReset(false)}>
                        No
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="rc-zero-boto" onClick={() => setConfirmReset(true)}>
                    <ResetIcon />
                    Començar de zero
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {s.rack && (
          <Faristol
            rack={s.rack}
            pick={s.rackPick}
            fresh={s.movesLeft === s.moves && !s.rack.opened}
            compact={!!compactRack}
            onPick={pickRack}
          />
        )}
        {s.tool && (
          // L'ajuda s'aplica directament al tauler: l'explicació només la llegeixen els lectors de pantalla.
          <p className="rc-amagat" role="status">
            {HELP_INFO[s.tool].text}
          </p>
        )}
        <div className="rc-ajudes" role="group" aria-label="Ajudes">
          {HELP_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className={s.tool === id || (id === 'cadenes' && s.chainCharge > 0) ? 'rc-ajuda-boto activa' : 'rc-ajuda-boto'}
              data-ajuda={id}
              aria-label={
                id === 'cadenes' && s.chainCharge > 0
                  ? `${HELP_INFO[id].name}: activa, ${s.chainCharge === 1 ? 'queda 1 jugada' : `queden ${s.chainCharge} jugades`}`
                  : `${HELP_INFO[id].name} (${helps[id] === 1 ? 'en queda 1' : `en queden ${helps[id]}`})`
              }
              aria-pressed={id === 'moviments' || id === 'noves' ? undefined : id === 'cadenes' ? s.chainCharge > 0 : s.tool === id}
              disabled={s.phase !== 'playing' || (helps[id] <= 0 && s.tool !== id && !(id === 'cadenes' && s.chainCharge > 0))}
              onClick={() => pickHelp(id)}
            >
              <span className="rc-ajuda-emblema"><RemiCrackHelpIcon id={id} /></span>
              <span className="rc-ajuda-nom">{id === 'cadenes' && s.chainCharge > 0 ? `×2 · ${s.chainCharge}` : HELP_INFO[id].short}</span>
              <span className="rc-ajuda-quantes">{helps[id]}</span>
            </button>
          ))}
          <button
            type="button"
            className="rc-ajuda-boto rc-pista"
            data-ajuda="pista"
            onClick={askHint}
            aria-label={
              hintsTotal > 0
                ? `Pista (${hintsTotal === 1 ? 'en queda 1' : `en queden ${hintsTotal}`})`
                : s.levelHints === 0
                  ? 'Sense pistes'
                  : 'No queden pistes'
            }
            disabled={s.phase !== 'playing' || hintsTotal <= 0 || s.hint !== null}
          >
            <span className="rc-ajuda-emblema"><RemiCrackHelpIcon id="pista" /></span>
            <span className="rc-ajuda-nom">Pista</span>
            <span className="rc-ajuda-quantes">{hintsTotal}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
