import { createSeries, LEVELS, type Effort } from '../series/progress';
import { MAX_TRIES, type RulesVersion } from './codi';
import { parsePlay, randomSpec, type GameSpec, type Play } from './desat';

/** La partida d’un nivell. `undos` compta els intents que passen de `STAR_TRIES`. */
export interface LevelPlay extends Effort {
  play: Play;
  /** Els intents gastats abans de tornar a començar. */
  spent: number;
}
const shaped = ({ play, spent }: Partial<LevelPlay>) => Number.isSafeInteger(spent) && spent! >= 0 && !!parsePlay(play);
export const series = createSeries<LevelPlay>('remicodi', shaped);

/** La tercera estrella demana encertar-lo en sis intents. */
export const STAR_TRIES = 6;
export const extraTries = (tries: number) => Math.max(0, tries - STAR_TRIES);

/** La meitat dels nivells són de 15 fitxes i l’altra meitat, a més, poden amagar una parella. */
export const levelRules = (index: number): RulesVersion => index < LEVELS / 2 ? 3 : 4;
export const RULES_LABEL: Record<RulesVersion, string> = { 2: '10 fitxes', 3: '15 fitxes', 4: 'Amb parelles' };

/** El faristol surt del número del nivell. És el mateix per a tothom. */
export const levelSpec = (index: number): GameSpec => randomSpec('2026-12-24', index + 1, levelRules(index));

/** La partida desada, si és d’aquest nivell. */
export function levelPlay(index: number, saved?: LevelPlay) {
  const spec = levelSpec(index);
  return saved?.play.spec.seed === spec.seed && saved.play.spec.rules === spec.rules && saved.play.guesses.length < MAX_TRIES ? saved : undefined;
}
