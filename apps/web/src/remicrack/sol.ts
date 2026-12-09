/**
 * El sol i la lluna del camí de RemiCrack: a quina hora surt i es pon el sol
 * cada dia de l'any (aproximat per a Catalunya, en hora local) i on és a la
 * corba de dalt del mapa. La llum del camí (`cami.ts`, `lightAt`) segueix el
 * sol: l'alba quan surt, la posta quan es pon i la nit (amb els llums encesos)
 * mentre hi ha la lluna.
 */

/** El dia de l'any (0–365). */
function dayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 1);
  return Math.floor((date.getTime() - start.getTime()) / 86_400_000);
}

/**
 * La sortida i la posta del sol (hores locals, amb decimals): pels volts de
 * Nadal, 8:15 i 17:25; per Sant Joan, 6:20 i 21:30.
 */
export function sunTimes(date: Date): { rise: number; set: number } {
  const k = Math.cos((2 * Math.PI * (dayOfYear(date) + 10)) / 365);
  return { rise: 7.25 + 1.0 * k, set: 19.45 - 2.05 * k };
}

const hoursOf = (date: Date) => date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;

/** On és l'astre: el sol de dia, la lluna de nit, i quina part del seu camí ha fet (0, surt; 1, es pon). */
export function skyAt(date: Date): { body: 'sol' | 'lluna'; progress: number; rise: number; set: number } {
  const { rise, set } = sunTimes(date);
  const h = hoursOf(date);
  if (h >= rise && h <= set) return { body: 'sol', progress: (h - rise) / (set - rise), rise, set };
  const night = 24 - (set - rise);
  return { body: 'lluna', progress: ((h - set + 24) % 24) / night, rise, set };
}

/**
 * L'hora «de llum»: l'hora del rellotge passada a la jornada de referència de
 * `lightAt` (el sol surt a les 7:30 i es pon a les 18:48), perquè la llum del
 * camí segueixi el sol de cada dia de l'any.
 */
export function lightHours(date: Date): number {
  const { body, progress } = skyAt(date);
  const [RISE, SET] = [7.5, 18.8];
  return body === 'sol' ? RISE + progress * (SET - RISE) : (SET + progress * (24 - (SET - RISE))) % 24;
}

/** L'hora en text (8:15). */
export const clockText = (hours: number) => {
  const m = Math.round(hours * 60);
  return `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`;
};
