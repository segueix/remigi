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
 * - **Desactivat** fins que s'activi: `QUINZENA_ACTIVA`. Per provar-lo abans,
 *   `localStorage['remigi:remicrack:quinzena'] = 'on'`.
 */
import { CHAPTER_LENGTH } from './nivells';
import { STORY } from './capitols';
import { MES_INICI, mesDeLaData } from './rebost';

/** L'interruptor: mentre sigui `false`, el portal no surt al mapa. */
export const QUINZENA_ACTIVA = false;
export const QUINZENA_PROVA_KEY = 'remigi:remicrack:quinzena';
export const QUINZENA_FETS_KEY = 'remigi:remicrack:quinzena-fets';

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
