import { saveLocal } from '../storage/progress';
import { isDayKey } from '../dia/daily';
import type { Effort } from '../series/progress';
import type { Play } from './progress';

// El RemiColles del dia. El banc de taulers (`daily.ts`) només el carrega la pantalla del joc.
export const STORE_KEY = 'remigi:remicolles:diari:v1';
/** El dia que el RemiColles va rellevar el RemiPonts als reptes d’Avui. */
export const launchDay = '2026-12-23';
export const WEEKS = 52;
export const MAX_SECONDS = 86_399;
export const MAX_HINTS = 99;

// Un dilluns. Com que el banc té setmanes senceres, cada mida cau sempre el mateix dia.
const firstMonday = Date.parse('2026-12-21');
export function dailyId(day: string) {
  const count = WEEKS * 7;
  const offset = Math.round((Date.parse(day) - firstMonday) / 86_400_000);
  return ((offset % count) + count) % count;
}

export interface Result {
  hints: number;
  undos: number;
  seconds: number;
}
interface Store {
  daily: Record<string, Result>;
  play: (Play & { day: string }) | null;
}

const count = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const whole = (n: unknown): n is number => count(n) && Number.isInteger(n);

export function loadStore(today: string): Store {
  let data: Partial<Store> | null = null;
  try { data = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null'); } catch { /* Desat inaccessible o malmès. */ }
  const daily: Record<string, Result> = {};
  for (const [day, r] of Object.entries(data?.daily ?? {})) {
    if (isDayKey(day) && r && whole(r.hints) && whole(r.undos) && whole(r.seconds) && r.seconds > 0) {
      daily[day] = { hints: r.hints, undos: r.undos, seconds: r.seconds };
    }
  }
  const play = data?.play;
  const valid = play && play.day === today && !daily[today] && Array.isArray(play.colles) && play.colles.every(Array.isArray) &&
    whole(play.hints) && whole(play.undos) && count(play.elapsed);
  return { daily, play: valid ? play : null };
}

function save(store: Store) {
  try { saveLocal(STORE_KEY, store); }
  catch { /* La partida continua en memòria. */ }
}

export const secondsOf = ({ elapsed }: Pick<Effort, 'elapsed'>) => Math.min(MAX_SECONDS, Math.max(1, Math.ceil(elapsed / 1000)));

export function savePlay(day: string, play: Play) {
  const store = loadStore(day);
  if (!store.daily[day]) save({ ...store, play: { ...play, day } });
}

/** Desa el resultat. Només compta el primer de cada dia. */
export function recordResult(day: string, play: Play): Result {
  const { daily } = loadStore(day);
  const result = daily[day] ?? { hints: play.hints, undos: play.undos, seconds: secondsOf(play) };
  save({ daily: { ...daily, [day]: result }, play: null });
  return result;
}

/** Obrir el tauler fa córrer el temps, però el repte no és «a mitges» fins que s’hi toca alguna cosa. */
export const touched = (play: Play | null) => !!play && play.colles.length + play.hints + play.undos > 0;
