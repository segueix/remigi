/**
 * La música del Tretigis: el tempo segons el ritme de caiguda i l'arpegi
 * d'eliminar un grup.
 *
 * La música de fons és la de tots els jocs (piano de cua, `piano/motor.ts`,
 * estil «Tretigis» de `piano/perfils.ts`): el compositor propi d'abans (baix en
 * corxeres i melodia en menor harmònica, compàs a compàs) l'ha substituït.
 */

/**
 * El tempo de la música segons el ritme de caiguda: com més de pressa cauen
 * les fitxes, més de pressa sona (de 112 a 168 negres per minut).
 */
export function tempoFor(fallMs: number): number {
  const t = Math.min(1, Math.max(0, (1000 - fallMs) / 700));
  return Math.round(112 + t * 56);
}

/** Les notes de l'arpegi quan s'elimina un grup: més amunt com més llarga és la cadena. */
export function clearArpeggio(chain: number, bonus: boolean): number[] {
  const base = 69 + Math.min(4, Math.max(0, chain - 1)) * 2; // La4, i un to més per pas de cadena
  const notes = [0, 3, 7, 12].map((interval) => base + interval);
  if (bonus) notes.push(base + 15, base + 19);
  return notes;
}
