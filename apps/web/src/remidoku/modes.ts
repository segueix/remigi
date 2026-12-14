/**
 * Les modalitats del Remidoku: quin trencaclosques toca a cada una.
 *
 * - **Diari**: el mateix per a tothom, cada dia; la dificultat puja durant la
 *   setmana (dilluns, fàcil; dissabte i diumenge, expert).
 * - **Aventura**: nivells numerats, cadascun amb la seva forma; cada pocs
 *   nivells es puja de dificultat.
 * - **Relax**: tants com vulguis, de la dificultat que triïs, sense rellotge.
 * - **Mestre**: taulers grans amb moltes trampes, per reorganitzar.
 * - **Exprés**: taulers petits per fer en un a tres minuts, amb cronòmetre.
 */
import { LEVELS, hashSeed, type GenerateOptions, type LevelId } from './remidoku';

export type ModeId = 'diari' | 'aventura' | 'relax' | 'mestre' | 'expres';

export interface GameSpec {
  mode: ModeId;
  level: LevelId;
  seed: number;
  /** Com es diu aquesta partida a la capçalera. */
  label: string;
  options: GenerateOptions;
  /** Diari: el dia (AAAA-MM-DD). */
  day?: string;
  /** Aventura: el número de nivell (des d'1). */
  stage?: number;
  /** Exprés: el temps de referència, en segons. */
  par?: number;
}

export interface ModeInfo {
  id: ModeId;
  name: string;
  text: string;
}

export const MODES: readonly ModeInfo[] = [
  { id: 'diari', name: 'Remidoku diari', text: 'El mateix repte per a tothom. Un de nou cada dia.' },
  { id: 'aventura', name: 'Aventura', text: 'Nivell a nivell, taulers de formes diferents i cada cop més grans.' },
  { id: 'relax', name: 'Relax', text: 'Partides sense fi i sense rellotge, de la dificultat que triïs.' },
  { id: 'mestre', name: 'Mestre', text: 'Moltes fitxes fora de lloc: cal desfer combinacions bones per fer-ne d’altres.' },
  { id: 'expres', name: 'Exprés', text: 'Taulers petits per resoldre en un a tres minuts.' },
];

/** Dificultat del diari segons el dia de la setmana (0 = diumenge). */
const DAILY_LEVEL: readonly LevelId[] = ['expert', 'facil', 'normal', 'normal', 'dificil', 'dificil', 'expert'];

const DAY_NAMES = ['diumenge', 'dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres', 'dissabte'];

function weekday(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function dailySpec(day: string): GameSpec {
  const wd = weekday(day);
  const level = DAILY_LEVEL[wd];
  return {
    mode: 'diari',
    level,
    seed: hashSeed(`remidoku-diari-${day}`),
    label: `Diari · ${DAY_NAMES[wd]} · ${LEVELS[level].name}`,
    options: {},
    day,
  };
}

/** Quina dificultat té cada nivell de l'aventura. */
export function stageLevel(stage: number): LevelId {
  if (stage <= 3) return 'aprenent';
  if (stage <= 8) return 'facil';
  if (stage <= 15) return 'normal';
  if (stage <= 25) return 'dificil';
  if (stage <= 40) return 'expert';
  return 'mestre';
}

export function adventureSpec(stage: number): GameSpec {
  const level = stageLevel(stage);
  return {
    mode: 'aventura',
    level,
    seed: hashSeed(`remidoku-aventura-${stage}`),
    label: `Aventura · nivell ${stage} · ${LEVELS[level].name}`,
    options: {},
    stage,
  };
}

export function relaxSpec(level: LevelId, seed: number): GameSpec {
  return { mode: 'relax', level, seed, label: `Relax · ${LEVELS[level].name}`, options: {} };
}

export function masterSpec(seed: number): GameSpec {
  return { mode: 'mestre', level: 'expert', seed, label: 'Mestre', options: { traps: 6, mobiles: 4 } };
}

/** L'exprés alterna taulers fàcils i normals; el temps de referència va amb la mida. */
export function expressSpec(seed: number): GameSpec {
  const level: LevelId = seed % 2 === 0 ? 'facil' : 'normal';
  return {
    mode: 'expres',
    level,
    seed,
    label: `Exprés · ${LEVELS[level].name}`,
    options: {},
    par: level === 'facil' ? 60 : 150,
  };
}

/** Una llavor nova per a les modalitats sense fi. */
export function freshSeed(): number {
  return hashSeed(`${Date.now()}-${Math.random()}`);
}

/** «1:05», «12:40»… */
export function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
