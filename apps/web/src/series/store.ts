import { saveLocal } from '../storage/progress';
import { isDayKey } from '../dia/daily';

/** Els nivells del circuit de cada joc. */
export const LEVELS = 140;

interface Circuit {
  name: string;
  /** El nom del desat, que és el que ja feia servir cada joc. */
  key: string;
  /** Puja quan canvien els taulers, perquè cap partida a mitges no hi quadraria. */
  version: string;
  /** El desat d’abans. D’allà només en ve fins a quin nivell s’havia arribat, i el so (`olderSound` és d’un altre d’encara més antic). */
  previous?: { version: string; levels: number; olderSound?: string };
}
const v1 = { version: 'v1', levels: 120 };

/**
 * Els jocs amb mapa. L’identificador és el que porta el progrés al compte:
 * no es pot canviar. Un joc nou s’afegeix aquí i a `decor.tsx`.
 */
export const circuits = {
  remiplec: { name: 'RemiPlec', key: 'remiplec', version: 'v1' },
  remihort: { name: 'RemiHort', key: 'remihort', version: 'v1' },
  remimoll: { name: 'RemiMoll', key: 'remimoll', version: 'v1' },
  remieruga: { name: 'RemiEruga', key: 'remieruga', version: 'v1' },
  remitruita: { name: 'RemiTruita', key: 'remitruita', version: 'v1' },
  remisardana: { name: 'RemiSardana', key: 'remisardana', version: 'v1' },
  remipinya: { name: 'RemiPinya', key: 'remipinya', version: 'v2', previous: v1 },
  remivent: { name: 'RemiVent', key: 'remivent', version: 'v2', previous: v1 },
  remicrackdia: { name: 'RemiCrack del dia', key: 'remicrack-dia:nivells', version: 'v2', previous: v1 },
  remicodi: { name: 'RemiCodi', key: 'remicodi:nivells', version: 'v2', previous: v1 },
  remisospita: { name: 'RemiSospita', key: 'remisospita:nivells', version: 'v2', previous: v1 },
  remisalts: { name: 'RemiSalts', key: 'remisalts', version: 'v2', previous: v1 },
  remiponts: { name: 'RemiPonts', key: 'remiponts:nivells', version: 'v2', previous: v1 },
  remipiles: { name: 'RemiPiles', key: 'remipiles', version: 'v2', previous: v1 },
  remigraons: { name: 'RemiGraons', key: 'remigraons', version: 'v2', previous: { version: 'v1', levels: 60 } },
  togans: { name: 'Togans', key: 'togans', version: 'v4', previous: { version: 'v3', levels: 176, olderSound: 'remigi:togans:v2' } },
} as const satisfies Record<string, Circuit>;
export type CircuitId = keyof typeof circuits;
export const circuitIds = Object.keys(circuits) as CircuitId[];

export interface Finish {
  day: string;
  level: number;
  seconds: number;
  hints: number;
  tiles: number;
}

export interface Progress {
  best: Record<number, Finish>;
  days: string[];
  recent: Finish[];
  /** Els nivells fets del circuit. També és l’índex del següent. */
  reached: number;
  current: number;
  started: boolean;
}

const count = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
/** El nivell assolit, sigui del dispositiu o del compte. */
export const reachedFrom = (n: unknown) => count(n) ? Math.min(n, LEVELS) : 0;

/** El so que es va triar al primer desat que hi hagi, o engegat si no n’hi ha cap. */
export function soundOf(...keys: string[]) {
  try {
    const saved = keys.map(key => localStorage.getItem(key)).find(data => data !== null);
    return { sound: JSON.parse(saved ?? 'null')?.sound !== false };
  } catch { return { sound: true }; }
}

interface ProgressStore {
  STORE_KEY: string;
  readProgress(): Progress;
  saveProgress(progress: Progress): void;
  /** El so d’abans, mentre no hi hagi cap desat nou. */
  previousSound(): { sound: boolean };
}

export function createProgressStore(key: string, levels: number, version = 'v1', previous?: Circuit['previous']): ProgressStore {
  const STORE_KEY = 'remigi:' + key + ':' + version;
  const progressKey = 'remigi:' + key + ':progres:' + version;
  const before = previous && createProgressStore(key, previous.levels, previous.version);
  const levelId = (n: unknown): n is number => count(n) && n < levels;
  function result(r: Partial<Finish> | null): r is Finish {
    return !!r && isDayKey(r.day) && levelId(r.level) && count(r.seconds) && count(r.hints)
      && count(r.tiles) && r.tiles > 0 && r.tiles <= 42;
  }

  // La portada i el perfil no han de carregar els taulers ni els passos desfets.
  function readProgress(): Progress {
    const progress: Progress = { best: {}, days: [], recent: [], reached: 0, current: 0, started: false };
    try {
      const saved = localStorage.getItem(progressKey);
      // Qui ja hi jugava continua pel nivell que li tocava, amb els taulers nous.
      const old = saved === null ? before?.readProgress() : undefined;
      const reached = old ? Math.min(levels, Math.max(old.reached, Object.keys(old.best).length)) : 0;
      const data = old ? { ...old, reached, current: Math.min(reached, levels - 1), started: false } : JSON.parse(saved ?? 'null');
      progress.reached = reachedFrom(data?.reached);
      if (levelId(data?.current)) progress.current = data.current;
      progress.started = data?.started === true;
      if (Array.isArray(data?.days)) progress.days = data.days.filter(isDayKey);
      if (Array.isArray(data?.recent)) progress.recent = data.recent.filter(result).slice(0, 60);
      for (const r of Object.values<Finish>(data?.best ?? {})) {
        if (result(r)) progress.best[r.level] = r;
      }
    } catch { /* Si el desat és inaccessible, la partida continua en memòria. */ }
    return progress;
  }

  function saveProgress(progress: Progress) {
    try { saveLocal(progressKey, progress); }
    catch { /* Sense emmagatzematge persistent. */ }
  }

  return { STORE_KEY, readProgress, saveProgress, previousSound: () => soundOf(...[before?.STORE_KEY, previous?.olderSound].filter(k => k !== undefined)) };
}

export const circuitStore = (id: CircuitId) => {
  const { key, version, previous }: Circuit = circuits[id];
  return createProgressStore(key, LEVELS, version, previous);
};

export function recordFinish(progress: Progress, finish: Finish) {
  const previous = progress.best[finish.level];
  if (!previous || finish.hints < previous.hints ||
      (finish.hints === previous.hints && finish.seconds < previous.seconds)) {
    progress.best[finish.level] = finish;
  }
  if (!progress.days.includes(finish.day)) progress.days.push(finish.day);
  progress.recent = [finish, ...progress.recent.slice(0, 59)];
}

const listeners = new Set<(id: CircuitId) => void>();
/** Avisa quan un joc avança: el núvol per pujar-ho i la pantalla oberta per repintar el mapa. */
export function onAdvance(listener: (id: CircuitId) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const announce = (id: CircuitId) => listeners.forEach(listener => listener(id));

/** Fins on s’ha arribat a cada joc on s’ha fet algun nivell. */
export const readReached = () => Object.fromEntries(circuitIds.flatMap(id => {
  const { reached } = circuitStore(id).readProgress();
  return reached ? [[id, reached]] : [];
})) as Partial<Record<CircuitId, number>>;

/** Avança un joc fins al nivell fet en un altre dispositiu. Mai no recula. */
export function raiseReached(id: CircuitId, value: unknown) {
  const { readProgress, saveProgress } = circuitStore(id);
  const progress = readProgress(), reached = reachedFrom(value);
  if (reached <= progress.reached) return false;
  saveProgress({ ...progress, reached, current: Math.min(reached, LEVELS - 1), started: false });
  announce(id);
  return true;
}
