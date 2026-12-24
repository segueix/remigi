/**
 * Les partícules d'un esclat: què surt de cada casella, quan i cap on. Aquí
 * només hi ha els números (purs i reproduïbles); els pinta la pantalla
 * (`screens/RemiCrackEspurnes.tsx`) en un sol llenç.
 *
 * - `tros`: un bocí de la fitxa que s'ha trencat, del seu color, que gira i cau.
 * - `espurna`: un punt de llum amb estela (es pinta sumant llum).
 * - `anell`: l'ona de xoc de la casella (també suma llum).
 * - `pols`: neu, sorra i boira, que no brillen ni tenen cantells.
 *
 * El pressupost és fix, passi el que passi al tauler (`MAX_PARTICULES`), i cap
 * partícula no dura més que `VIDA_MAX`: la jugada no s'espera per elles.
 */
import { mix } from './fons';
import type { ObstacleKind } from './remicrack';
import { STAR_GROW_MS, STAR_SHRINK_MS, type State } from './partida';

export type EspurnaKind = 'tros' | 'espurna' | 'anell' | 'pols';

export interface Espurna {
  kind: EspurnaKind;
  /** On neix, en caselles. */
  x: number;
  y: number;
  /** Quan neix i quant dura, en mil·lisegons. */
  start: number;
  life: number;
  dx: number;
  dy: number;
  /** Fins on arriba, en caselles. */
  reach: number;
  angle: number;
  /** Voltes que fa sobre si mateix (només els trossos). */
  spin: number;
  size: number;
  tint: string;
  /** El cantell del tros, més fosc. */
  shade: string;
}

const PER_CASELLES = 96;
const PER_ESCLATS = 24;
const PER_GRAN = 32;
/** El màxim de partícules d'un pas. */
export const MAX_PARTICULES = PER_CASELLES + PER_ESCLATS + PER_GRAN;
/** El màxim que dura una partícula, a velocitat 1. */
export const VIDA_MAX = 494;

const COLORS: Record<ObstacleKind, string> & Record<string, string> = {
  red: '#ff5a4d', blue: '#3ba4ff', black: '#9d8cf5', orange: '#ffb81f', die: '#bc91ff',
  gel: '#85eeff', glac: '#8ae8ff', neu: '#f4fcff', ninot: '#e1faff', bassal: '#39caff',
  boira: '#c4c6e4', sorra: '#ffcb65', ou: '#ffe2ac', gerro: '#38d6d3',
  cofre: '#d88c42', clau: '#ffe16a', cadenat: '#e5b34a', estrella: '#ffcf45', llufa: '#fff3df',
  cadena: '#b5c5df', teranyina: '#e8e4ff', bloc: '#b2bfd2', caixa: '#df9551',
  molsa: '#86da46', fulles: '#ed832a', cor: '#ff5488', tortell: '#ff983e',
};
const CONFETI = ['#ff5488', '#4adfff', '#ffdb46', '#86efac'] as const;
// Els mateixos colors es repeteixen a tot el tauler. Barreja’ls una vegada.
const tonalitats = new Map<string, { clar: string; llum: string; ombra: string }>();
function tons(base: string) {
  let colors = tonalitats.get(base);
  if (!colors) {
    colors = { clar: mix(base, '#ffffff', 0.22), llum: mix(base, '#fffbe0', 0.45), ombra: mix(base, '#1b1236', 0.45) };
    tonalitats.set(base, colors);
  }
  return colors;
}

const POLS = ['neu', 'ninot', 'sorra', 'boira'];

type Pas = Pick<State, 'impacts' | 'grid' | 'cells' | 'clearing' | 'blasts' | 'burstKind' | 'burstAt' | 'burstMs'> & { size: number; speed: number };

/** `n` partícules d'un material que surten d'un punt. */
function esclat(x: number, y: number, start: number, material: string, n: number, radius: number, speed: number): Espurna[] {
  const out: Espurna[] = [];
  const pols = POLS.includes(material);
  const base = COLORS[material] ?? '#ffcf45';
  // La primera, l'anell; després, més trossos que espurnes: el que es trenca és una fitxa.
  const anell = !pols && n >= 4;
  for (let i = 0; i < n; i++) {
    const angle = (i * 2 * Math.PI) / n + x * 2.4 + y;
    const v = Math.sin(i * 7 + y) ** 2;
    const kind: EspurnaKind = anell && i === 0 ? 'anell' : pols ? 'pols' : i % 3 < 2 ? 'tros' : 'espurna';
    const tint = material === 'confeti' ? CONFETI[i % 4]! : kind === 'espurna' ? tons(base).llum : i % 2 ? tons(base).clar : base;
    out.push({
      kind, x, y, start, angle, tint,
      dx: Math.cos(angle),
      dy: Math.sin(angle),
      life: (kind === 'anell' ? 330 : 335 + (i % 4) * 53) * speed,
      reach: radius * (kind === 'anell' ? 0.95 : kind === 'espurna' ? 1.15 : 0.6 + 0.4 * v),
      spin: (i % 2 ? 1 : -1) * (1.1 + v),
      size: kind === 'tros' ? 0.12 + 0.07 * Math.cos(i * 3 + x) ** 2 : kind === 'pols' ? 0.085 : 0.06,
      shade: tons(tint).ombra,
    });
  }
  return out;
}

/** Totes les partícules d'un pas del motor, amb el pressupost repartit entre totes les caselles. */
export function espurnesDelPas({ grid, cells, impacts, clearing, blasts, burstKind, burstAt, burstMs, speed, size }: Pas): Espurna[] {
  const out: Espurna[] = [];
  const perCell = Math.floor(PER_CASELLES / Math.max(1, clearing.size + impacts.size));
  const perBlast = Math.floor(PER_ESCLATS / Math.max(1, blasts.length));
  for (const [k, delay] of [...clearing, ...impacts]) {
    const [r, c] = k.split(',').map(Number) as [number, number];
    const p = grid[r]?.[c];
    const material = cells[r]?.[c]?.kind === 'teranyina' ? 'teranyina'
      : p?.kind === 'tile' ? p.guard ?? p.color : p?.kind ?? '';
    const die = material === 'die';
    out.push(...esclat(c + 0.5, r + 0.5, delay + 115 * speed, material, Math.min(perCell, die ? 12 : 7), die ? 1.65 : 1, speed));
  }
  for (const b of blasts) out.push(...esclat(b.pos.col + 0.5, b.pos.row + 0.5, b.delay, b.kind ?? b.color, Math.min(perBlast, 12), 1.9, speed));
  if (burstKind) out.push(...esclat(size / 2, size / 2, (burstAt ?? 0) + (burstMs ?? 0) * STAR_GROW_MS / (STAR_GROW_MS + STAR_SHRINK_MS), burstKind, PER_GRAN, size * 0.63, speed));
  return out;
}

/** On és una partícula a `t` (de 0 a 1): surt de pressa, es frena, i els trossos cauen. */
export function posicio(s: Espurna, t: number): [number, number] {
  const d = s.reach * t * (2 - t);
  return [s.x + s.dx * d, s.y + s.dy * d + t * t * (s.kind === 'tros' ? 0.85 : s.kind === 'espurna' ? 0.2 : 0.48)];
}
