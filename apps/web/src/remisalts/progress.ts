import { createProgressStore, type Progress } from '../remigraons/progress';

export { recordFinish } from '../remigraons/progress';
export const LEVELS = 120;
export const PER_SERIES = 10;
export const { STORE_KEY, readProgress, saveProgress } = createProgressStore('remisalts', LEVELS);

/** Sempre hi ha tres reptes pendents oberts, per si un s’encalla. */
export const OPEN_AHEAD = 3;
export function isOpen({ best }: Pick<Progress, 'best'>, level: number) {
  if (best[level]) return true;
  let pending = 0;
  for (let i = 0; i < level; i++) if (!best[i]) pending++;
  return level < LEVELS && pending < OPEN_AHEAD;
}

/** El següent repte pendent, primer cap endavant. És -1 quan estan tots resolts. */
export function nextLevel({ best }: Pick<Progress, 'best'>, from: number) {
  for (let i = 1; i <= LEVELS; i++) {
    const level = (from + i) % LEVELS;
    if (!best[level] && isOpen({ best }, level)) return level;
  }
  return -1;
}

export interface Play {
  route: number[];
  hints: number;
  undos: number;
  elapsed: number;
}

/** Una estrella per resoldre’l, una altra sense pistes i una altra sense fer cap pas enrere. */
export const starsFor = ({ hints, undos }: Pick<Play, 'hints' | 'undos'>) => 1 + Number(!hints) + Number(!undos);

export interface Store {
  sound: boolean;
  plays: Record<number, Play>;
  stars: Record<number, number>;
}

const record = <T,>(value: Record<string, T> | undefined) =>
  value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const count = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;

export function loadStore(): Store {
  const store: Store = { sound: true, plays: {}, stars: {} };
  try {
    const data = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null');
    store.sound = data?.sound !== false;
    for (const [level, n] of Object.entries(record<unknown>(data?.stars))) {
      if (n === 1 || n === 2 || n === 3) store.stars[Number(level)] = n;
    }
    for (const [level, play] of Object.entries(record<Partial<Play> | null>(data?.plays))) {
      if (Array.isArray(play?.route) && [play.hints, play.undos, play.elapsed].every(count)) {
        store.plays[Number(level)] = play as Play;
      }
    }
  } catch { /* Desat inaccessible o malmès. */ }
  return store;
}

export function saveStore(store: Store) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); }
  catch { /* La partida continua en memòria. */ }
}
