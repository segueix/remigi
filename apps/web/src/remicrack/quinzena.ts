/**
 * **El capítol de la quinzena**: el capítol de la història que s'estrena cada
 * quinzena, obert per a tothom des del mapa (un corriol surt del camí cap a un
 * portal amb el seu paisatge). Així qui comença a jugar també viu la història
 * nova de cada actualització, sense saltar-se els primers nivells.
 *
 * - **Quin capítol**: el mes `k` de la història (desembre del 2026 = 1), de
 *   l'1 al 15 el primer de la primera quinzena, `10·(k−1) + 1`, i del 16 a
 *   final de mes el de la segona, `10·(k−1) + 6`. Si encara no existeix, cap.
 * - **Com es juga**: 15 taulers, un rere l'altre, amb el paisatge i el fons del
 *   capítol, però a la mida del jugador (els taulers a l'atzar dels nivells
 *   que ja ha jugat, `randomBoardLevel`). No compten per al camí.
 * - **El premi**: en acabar els 15 taulers, una ajuda de cada (`HELP_IDS`) i
 *   les novetats del mes del capítol: les formes noves del tauler
 *   (`shapesOfMonth`) i les fitxes especials noves (`MONTHLY_ELEMENTS`), que
 *   des d'aleshores poden sortir a l'atzar als taulers a l'atzar i als del
 *   capítol de la quinzena (`ambNovetats`).
 * - **Desactivat** fins que s'activi: `QUINZENA_ACTIVA`. Per provar-lo abans,
 *   `localStorage['remigi:remicrack:quinzena'] = 'on'`.
 */
import { CHAPTER_LENGTH, shapesOfMonth, withFamily, type Family, type Layout } from './nivells';
import { STORY } from './capitols';
import { MES_INICI, mesDeLaData, mesDelCapitol } from './rebost';
import { MONTHLY_ELEMENTS, type ElementId } from './elements';
import { HELP_IDS, type HelpId } from './desat';

/** L'interruptor: mentre sigui `false`, el portal no surt al mapa. */
export const QUINZENA_ACTIVA = false;
export const QUINZENA_PROVA_KEY = 'remigi:remicrack:quinzena';
export const QUINZENA_FETS_KEY = 'remigi:remicrack:quinzena-fets';
export const QUINZENA_PREMIS_KEY = 'remigi:remicrack:quinzena-premis';

/** Si el capítol de la quinzena està actiu (o en prova en aquest navegador). */
export function quinzenaActiva(): boolean {
  if (QUINZENA_ACTIVA) return true;
  try {
    return localStorage.getItem(QUINZENA_PROVA_KEY) === 'on';
  } catch {
    return false;
  }
}

/** El capítol que s'estrena la quinzena d'una data, o `null` si la història encara no en té. */
export function capitolDeLaQuinzena(date: Date): number | null {
  const [a0, m0] = MES_INICI.split('-').map(Number) as [number, number];
  const [a, m] = mesDeLaData(date).split('-').map(Number) as [number, number];
  const k = (a - a0) * 12 + (m - m0) + 1;
  if (k < 1) return null;
  const chapter = 10 * (k - 1) + (date.getDate() <= 15 ? 1 : 6);
  return chapter <= STORY.length ? chapter : null;
}

function readFets(): Record<string, number> {
  try {
    const raw = JSON.parse(localStorage.getItem(QUINZENA_FETS_KEY) ?? 'null') as unknown;
    return raw && typeof raw === 'object' ? (raw as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/** Quants taulers del capítol de la quinzena s'han guanyat (de 0 a 15). */
export function quinzenaFets(chapter: number): number {
  const n = readFets()[chapter];
  return Number.isInteger(n) ? Math.min(CHAPTER_LENGTH, Math.max(0, n!)) : 0;
}

/** Un tauler més guanyat del capítol de la quinzena. */
export function recordQuinzenaWin(chapter: number): number {
  const n = Math.min(CHAPTER_LENGTH, quinzenaFets(chapter) + 1);
  try {
    localStorage.setItem(QUINZENA_FETS_KEY, JSON.stringify({ ...readFets(), [chapter]: n }));
  } catch {
    // Sense espai.
  }
  return n;
}

/** Si cal mostrar el portal: actiu, amb capítol, que el jugador encara no hagi arribat al capítol pel camí i que no l'hagi acabat. */
export function quinzenaPortal(date: Date, current: number): number | null {
  if (!quinzenaActiva()) return null;
  const chapter = capitolDeLaQuinzena(date);
  if (!chapter) return null;
  if (current > (chapter - 1) * CHAPTER_LENGTH) return null;
  if (quinzenaFets(chapter) >= CHAPTER_LENGTH) return null;
  return chapter;
}

/* ---------- El premi: ajudes i les novetats del mes ---------- */

export interface QuinzenaPremi {
  helps: HelpId[];
  shapes: Family[];
  elements: ElementId[];
}

/** El que regala acabar un capítol de la quinzena: una ajuda de cada i les formes i fitxes especials del seu mes. */
export function premiDelCapitol(chapter: number): QuinzenaPremi {
  const mes = mesDelCapitol(chapter);
  return { helps: [...HELP_IDS], shapes: shapesOfMonth(mes), elements: MONTHLY_ELEMENTS.filter((m) => m.month === mes).map((m) => m.id) };
}

function readPremis(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(QUINZENA_PREMIS_KEY) ?? 'null') as unknown;
    return Array.isArray(raw) ? raw.filter((m): m is string => typeof m === 'string') : [];
  } catch {
    return [];
  }
}

/** Desa que s'ha acabat el capítol: les seves novetats queden desbloquejades. Torna el premi. */
export function claimQuinzena(chapter: number): QuinzenaPremi {
  const mes = mesDelCapitol(chapter);
  const known = readPremis();
  if (!known.includes(mes)) {
    try {
      localStorage.setItem(QUINZENA_PREMIS_KEY, JSON.stringify([...known, mes]));
    } catch {
      // Sense espai.
    }
  }
  return premiDelCapitol(chapter);
}

/** Les formes i les fitxes especials desbloquejades (de tots els capítols de la quinzena acabats). */
export function desbloquejats(): { shapes: Family[]; elements: ElementId[] } {
  const mesos = readPremis();
  const shapes = [...new Set(mesos.flatMap(shapesOfMonth))];
  const elements = [...new Set(MONTHLY_ELEMENTS.filter((m) => mesos.includes(m.month)).map((m) => m.id))];
  return { shapes, elements };
}

/** Amb quina freqüència surten les novetats desbloquejades en un tauler a l'atzar (la forma i, a part, la fitxa especial). */
export const NOVETATS_P = 0.5;

/**
 * Un tauler a l'atzar amb les novetats desbloquejades: de tant en tant, una de
 * les formes noves i, de tant en tant, una de les fitxes especials noves.
 * `R` dona nombres entre 0 i 1 (reproduïble a partir de la llavor).
 */
export function ambNovetats(layout: Layout, R: () => number, unlocked = desbloquejats()): Layout {
  let out = layout;
  if (unlocked.shapes.length && R() < NOVETATS_P) out = withFamily(out, unlocked.shapes[Math.floor(R() * unlocked.shapes.length)]!);
  const fresh = unlocked.elements.filter((id) => !out.elements.includes(id));
  if (fresh.length && R() < NOVETATS_P) out = { ...out, elements: [...out.elements, fresh[Math.floor(R() * fresh.length)]!] };
  return out;
}
