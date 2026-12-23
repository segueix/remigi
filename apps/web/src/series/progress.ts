import { saveLocal } from '../storage/progress';
import { circuits, circuitStore, createProgressStore, LEVELS, type CircuitId } from './store';

export { LEVELS, recordFinish, type Progress } from './store';
/** Cada deu nivells hi ha una fita, amb la vora daurada al mapa. */
export const MILESTONE = 10;

export interface Effort {
  hints: number;
  undos: number;
  elapsed: number;
}

/** Una estrella per resoldre’l, una altra sense pistes i una altra sense fer cap pas enrere. */
export const starsFor = ({ hints, undos }: Pick<Effort, 'hints' | 'undos'>) => 1 + Number(!hints) + Number(!undos);

export interface Store<P extends Effort> {
  sound: boolean;
  plays: Record<number, P>;
}

const record = <T,>(value: Record<string, T> | undefined) =>
  value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const count = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;

/** `shaped` comprova la part de la partida que és pròpia de cada joc. */
type Shaped<P> = (play: Partial<P>) => boolean;

function createStore<P extends Effort>(base: ReturnType<typeof createProgressStore>, levels: number, shaped: Shaped<P>, sound: () => boolean) {
  const { STORE_KEY, readProgress, saveProgress } = base;

  function loadStore(): Store<P> {
    const store: Store<P> = { sound: true, plays: {} };
    try {
      const data = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null');
      store.sound = data ? data.sound !== false : sound();
      for (const [level, play] of Object.entries(record<Partial<P> | null>(data?.plays))) {
        if (!play || !shaped(play)) continue;
        const { hints, undos, elapsed } = play;
        if ([hints, undos, elapsed].every(count)) store.plays[Number(level)] = play as P;
      }
    } catch { /* Desat inaccessible o malmès. */ }
    return store;
  }

  function saveStore(store: Store<P>) {
    try { saveLocal(STORE_KEY, store); }
    catch { /* La partida continua en memòria. */ }
  }

  return { STORE_KEY, levels, readProgress, saveProgress, loadStore, saveStore };
}

/** El circuit d’un joc: 140 nivells en ordre, de dificultat mitjana a mitjana-difícil. */
export function createSeries<P extends Effort>(id: CircuitId, shaped: Shaped<P>) {
  const base = circuitStore(id);
  return { id, name: circuits[id].name, previousSound: base.previousSound, ...createStore(base, LEVELS, shaped, () => base.previousSound().sound) };
}
export type Series<P extends Effort> = ReturnType<typeof createSeries<P>>;

/** Les partides a l’atzar dels reptes d’Avui. Els daus trien un dels taulers del banc. */
export type DiceGame = 'remidoku' | 'remiquatre' | 'remiglific' | 'remicolles';
/** Els taulers de cada banc, de dificultat mitjana-difícil. */
export const DICE_BOARDS = 140;
export const diceStore = (game: DiceGame) => createProgressStore(game + ':atzar', DICE_BOARDS);
export function createDice<P extends Effort>(game: DiceGame, shaped: Shaped<P>, sound = (): boolean => true) {
  return createStore(diceStore(game), DICE_BOARDS, shaped, sound);
}
export type Dice<P extends Effort> = ReturnType<typeof createDice<P>>;
