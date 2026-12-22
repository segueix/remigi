import { tileHints, tileName, validCopies, type Rules } from './codi';
import type { Clue, Knowledge } from './regles';

// La pista del RemiCodi fa servir només els marcs que ja es veuen, mai el
// faristol amagat. Per això al repte del dia no canvia el resultat.

/** Els faristols que quadren amb tots els marcs. */
export function possible(clues: readonly Clue[], { tiles, pair }: Pick<Rules, 'tiles' | 'pair'>): number[][] {
  const out: number[][] = [];
  const code = [0, 0, 0, 0];
  for (code[0] = 0; code[0] < tiles; code[0]++)
    for (code[1] = 0; code[1] < tiles; code[1]++)
      for (code[2] = 0; code[2] < tiles; code[2]++)
        for (code[3] = 0; code[3] < tiles; code[3]++)
          if (validCopies(code, pair) && clues.every(({ guess, hints }) =>
            tileHints(code, guess).every((h, i) => h === hints[i]))) out.push([...code]);
  return out;
}

/** Una deducció que encara no es veu als marcs. Si no n’hi ha cap, diu quants faristols queden. */
export function deduce(clues: readonly Clue[], rules: Pick<Rules, 'tiles' | 'pair'>, k: Knowledge): string {
  if (!clues.length) return 'Comença amb quatre fitxes diferents. Els marcs del primer intent ja en descartaran moltes.';
  const codes = possible(clues, rules);
  if (codes.length === 1) return 'Només queda un faristol possible. Els marcs ja diuen on va cada fitxa.';
  const count = `Queden ${codes.length} faristols possibles.`;
  const ids = Array.from({ length: rules.tiles }, (_, id) => id);
  for (let slot = 0; slot < 4; slot++) {
    const id = codes[0][slot];
    if (k.greenRow[slot] === null && codes.every(code => code[slot] === id)) return `${count} A la casella ${slot + 1} només hi pot anar el ${tileName(id)}.`;
  }
  const sure = ids.find(id => !k.discovered.includes(id) && codes.every(code => code.includes(id)));
  if (sure !== undefined) return `${count} El ${tileName(sure)} hi és segur, encara que no l’hagis provat.`;
  const out = ids.find(id => !k.absent.includes(id) && !codes.some(code => code.includes(id)));
  if (out !== undefined) return `${count} El ${tileName(out)} ja no hi pot ser.`;
  for (const id of k.discovered) {
    if (k.greenSlot[id] !== undefined) continue;
    const slots = [0, 1, 2, 3].filter(slot => codes.some(code => code[slot] === id));
    if (slots.length === 2) return `${count} El ${tileName(id)} va a la casella ${slots[0] + 1} o a la ${slots[1] + 1}.`;
  }
  return `${count} Prova una fitxa nova o canvia una blava de casella.`;
}
