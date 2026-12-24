/**
 * El generador de fons de RemiCrack: un **tema** per capítol de 15 nivells
 * (paisatges, mar, bosc, desert, neu, ciutat, espai, sota l'aigua, volcans,
 * aurora i ametllers en flor), el del títol del capítol (`capitols.ts`), i, dins del capítol, una **escena diferent a cada nivell**: cada un
 * dels 10 nivells té un moment del dia diferent (alba, matí, migdia, tarda,
 * posta, capvespre, nit, boira, tempesta, hora daurada), en un ordre remenat
 * per capítol, i el dibuix (serralades, arbres, edificis, estrelles…) es
 * genera a l'atzar a partir del número de nivell.
 *
 * - El tema surt del títol del capítol (15 nivells): «El bosc de les
 *   escales», el bosc; «La nit dels estels», l'espai; «El delta de l'Ebre»,
 *   el mar. Els moments del dia van per voltes de 10 nivells.
 * - Tot és pur i reproduïble: el mateix nivell fa sempre la mateixa escena.
 * - L'escena es dibuixa en un SVG de 200×200 ancorat a baix
 *   (`xMidYMax slice`): el que importa és a la franja central (x 50–150) i a
 *   la meitat de baix (y 90–200), que es veu tant al mòbil com a l'escriptori.
 */
import { createRng, nextRandom, type Rng } from './remicrack';
import { isLight } from './rendiment';
import { chapterOfLevel, chapterTheme, titleOf } from './capitols';

/** Cada 10 nivells, els 10 moments del dia (el capítol, de 15 nivells, és a `capitols.ts`). */
export const CHAPTER_LEVELS = 10;

export type ThemeId = 'paisatge' | 'mar' | 'bosc' | 'desert' | 'neu' | 'ciutat' | 'espai' | 'submari' | 'volcans' | 'aurora' | 'flors';

interface Theme {
  name: string;
  /** Les capes llunyanes i les de prop: color de dalt i de baix. */
  far: [string, string];
  near: [string, string];
  accent: string;
  /** Un cel propi (l'espai, sota l'aigua, l'aurora): el moment només el matisa. */
  sky?: [string, string, string, string];
}

export const THEMES: Record<ThemeId, Theme> = {
  paisatge: { name: 'Valls i muntanyes', far: ['#9fb0cc', '#7186a8'], near: ['#6fae5c', '#2f6a33'], accent: '#7c3aed' },
  mar: { name: 'Mar i illes', far: ['#3f9a8a', '#1f6b60'], near: ['#1aa3c2', '#0b5e7a'], accent: '#0891b2' },
  bosc: { name: 'El bosc', far: ['#5f8f6a', '#3c6b4a'], near: ['#2f6a3a', '#173d22'], accent: '#16a34a' },
  desert: { name: 'Les dunes', far: ['#d9a066', '#b9773f'], near: ['#f0c27a', '#c98a45'], accent: '#c2410c' },
  neu: { name: 'Cims nevats', far: ['#b8c6dd', '#8193b5'], near: ['#eef3fa', '#bfcde3'], accent: '#2563eb' },
  ciutat: { name: 'La ciutat', far: ['#6b7a99', '#4b5878'], near: ['#3a4460', '#1f2740'], accent: '#db2777' },
  espai: {
    name: 'L’espai',
    far: ['#7c5cc4', '#3b2a78'],
    near: ['#40306e', '#1b1236'],
    accent: '#8b5cf6',
    sky: ['#05061a', '#120f3a', '#2a1d5e', '#4b2a7a'],
  },
  submari: {
    name: 'Sota l’aigua',
    far: ['#2a8f8f', '#126a6e'],
    near: ['#e8d3a2', '#b69a64'],
    accent: '#0d9488',
    sky: ['#022c43', '#05506b', '#0d7f99', '#37b3c4'],
  },
  volcans: { name: 'Terra de volcans', far: ['#6a4040', '#3a2222'], near: ['#3a2a2a', '#1d1414'], accent: '#dc2626' },
  aurora: {
    name: 'Aurora boreal',
    far: ['#cfe3f2', '#8fb2cf'],
    near: ['#e9f3fb', '#a9c3da'],
    accent: '#14b8a6',
    sky: ['#04101f', '#0a2340', '#123a5c', '#1f4f6e'],
  },
  flors: { name: 'Ametllers en flor', far: ['#aab4d8', '#8a8fbd'], near: ['#86c264', '#3f7a3a'], accent: '#db2777' },
};

/** L'ordre dels temes dels 10 primers capítols. */
export const THEME_ORDER: readonly ThemeId[] = ['paisatge', 'mar', 'bosc', 'desert', 'neu', 'ciutat', 'espai', 'submari', 'volcans', 'aurora'];

export type MomentId = 'alba' | 'mati' | 'migdia' | 'tarda' | 'posta' | 'capvespre' | 'nit' | 'boira' | 'tempesta' | 'daurada';

interface Moment {
  name: string;
  sky: [string, string, string, string];
  /** El sol (o la lluna): centre i vora; sense, no n'hi ha. */
  sun?: [string, string];
  /** L'alçada del sol a l'SVG (més avall, més a prop de l'horitzó). */
  sunY: number;
  /** La llum que tenyeix les capes i quant. */
  tint: string;
  tintAmount: number;
  /** Quant s'enfosqueixen les capes (0–1). */
  dark: number;
  /** Estrelles al cel. */
  stars: number;
  /** Boira sobre les capes llunyanes (0–1). */
  haze: number;
}

export const MOMENTS: Record<MomentId, Moment> = {
  alba: { name: 'alba', sky: ['#2b3a67', '#8e6fa8', '#f4a6a0', '#fbd5a5'], sun: ['#fff3d6', '#ffb07a'], sunY: 150, tint: '#f4a6a0', tintAmount: 0.25, dark: 0.15, stars: 8, haze: 0.2 },
  mati: { name: 'matí', sky: ['#4f8fd6', '#8fc1ec', '#d8ecf7', '#f6f0d8'], sun: ['#ffffff', '#fff1a8'], sunY: 112, tint: '#cfe6ff', tintAmount: 0.1, dark: 0, stars: 0, haze: 0.15 },
  migdia: { name: 'migdia', sky: ['#2f7fd1', '#62a8e8', '#a9d4f5', '#e3f2fb'], sun: ['#ffffff', '#fff6c2'], sunY: 96, tint: '#ffffff', tintAmount: 0, dark: 0, stars: 0, haze: 0.05 },
  tarda: { name: 'tarda', sky: ['#5f9fd8', '#a3cbea', '#f4d7a6', '#efb27a'], sun: ['#fff7d6', '#ffd36b'], sunY: 118, tint: '#f4d7a6', tintAmount: 0.12, dark: 0.05, stars: 0, haze: 0.1 },
  posta: { name: 'posta', sky: ['#3b2c6b', '#8d4f8f', '#f08a6c', '#fcc47c'], sun: ['#fff1c9', '#ff9f6b'], sunY: 142, tint: '#f08a6c', tintAmount: 0.3, dark: 0.25, stars: 4, haze: 0.2 },
  capvespre: { name: 'capvespre', sky: ['#141b45', '#34407e', '#7b6fb0', '#c79ac0'], sun: ['#ffe9f2', '#e6a3c9'], sunY: 150, tint: '#5a5b9e', tintAmount: 0.35, dark: 0.4, stars: 24, haze: 0.15 },
  nit: { name: 'nit', sky: ['#060a24', '#121a4a', '#26306e', '#3e3f86'], sun: ['#ffffff', '#c7d2fe'], sunY: 104, tint: '#26306e', tintAmount: 0.45, dark: 0.6, stars: 60, haze: 0 },
  boira: { name: 'boira', sky: ['#8a97a8', '#aab5c2', '#cfd6de', '#e6e9ec'], sun: ['#ffffff', '#e9eef3'], sunY: 116, tint: '#cfd6de', tintAmount: 0.45, dark: 0.1, stars: 0, haze: 0.6 },
  tempesta: { name: 'tempesta', sky: ['#2d3440', '#4a5363', '#6f7889', '#9aa2ae'], sunY: 0, tint: '#4a5363', tintAmount: 0.35, dark: 0.35, stars: 0, haze: 0.3 },
  daurada: { name: 'hora daurada', sky: ['#c0603a', '#e89a4f', '#f7c873', '#fbe6b0'], sun: ['#fff4d6', '#ffb347'], sunY: 132, tint: '#f3c77d', tintAmount: 0.25, dark: 0.1, stars: 0, haze: 0.2 },
};

export const MOMENT_ORDER: readonly MomentId[] = ['alba', 'mati', 'migdia', 'tarda', 'posta', 'capvespre', 'nit', 'boira', 'tempesta', 'daurada'];

/* ---------- Colors ---------- */

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as [number, number, number];
const toHex = (rgb: readonly number[]) => `#${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;

/** Barreja dos colors (`t` = 0, el primer; 1, el segon). */
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [hex(a), hex(b)];
  return toHex(x.map((v, i) => v + (y[i]! - v) * t));
}

export const darken = (c: string, t: number) => mix(c, '#000000', t);

/** Lluminositat relativa (0, negre; 1, blanc). */
export function luminance(c: string): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hex(c);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/* ---------- Quin tema i quin moment ---------- */

function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(rng) * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** El tema d'un capítol (1, 2, 3…): el del seu títol (`capitols.ts`), lligat al paisatge del camí. */
export const themeOf = (chapter: number): ThemeId => chapterTheme(chapter);

function rawMoments(chapter: number): MomentId[] {
  const order = shuffled(MOMENT_ORDER, createRng(0x50f + chapter * 104729));
  // El primer nivell del joc, sempre de matí: la primera impressió, lluminosa.
  if (chapter === 1) {
    const i = order.indexOf('mati');
    [order[0], order[i]] = [order[i]!, order[0]!];
  }
  return order;
}

/** El moment del dia de cada nivell: dins d'un capítol, els 10 són diferents. */
export function momentOf(level: number): MomentId {
  const chapter = Math.ceil(level / CHAPTER_LEVELS);
  const slot = (level - 1) % CHAPTER_LEVELS;
  const order = rawMoments(chapter);
  // Un títol dura diversos capítols amb el mateix tema: el primer nivell d'un capítol no repeteix el moment de l'últim d'abans.
  if (chapter > 1 && order[0] === rawMoments(chapter - 1)[CHAPTER_LEVELS - 1]) [order[0], order[1]] = [order[1]!, order[0]!];
  return order[slot]!;
}

/* ---------- Les formes ---------- */

export interface Shape {
  tag: 'path' | 'circle' | 'ellipse' | 'rect';
  attrs: Record<string, string | number>;
}

export interface Layer {
  /** Difuminat (0, nítid): les capes llunyanes, més. */
  blur: number;
  opacity?: number;
  shapes: Shape[];
}

export interface Scene {
  level: number;
  theme: ThemeId;
  moment: MomentId;
  name: string;
  /** El degradat del cel, de dalt a baix. */
  sky: [string, string, string, string];
  layers: Layer[];
  /** Les variables CSS de la safata i l'accent, a joc amb el fons. */
  vars: Record<string, string>;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Una serralada: pics a l'atzar entre `x` −10 i 210, tancada per baix. */
function ridge(rng: Rng, base: number, amp: number, peaks: number, jag = 0.5): string {
  const pts: string[] = [`M-10 200`, `L-10 ${r1(base)}`];
  const step = 220 / (peaks * 2);
  for (let i = 0; i <= peaks * 2; i++) {
    const x = -10 + i * step;
    const up = i % 2 === 1;
    const y = up ? base - amp * (0.5 + nextRandom(rng) * 0.6) : base - amp * nextRandom(rng) * jag * 0.4;
    pts.push(`L${r1(x)} ${r1(y)}`);
  }
  pts.push('L210 200Z');
  return pts.join(' ');
}

/** Turons suaus (o dunes): corbes, tancades per baix. */
function hills(rng: Rng, base: number, amp: number, count: number): string {
  const w = 220 / count;
  let d = `M-10 200 L-10 ${r1(base)}`;
  for (let i = 0; i < count; i++) {
    const x0 = -10 + i * w;
    const h = amp * (0.4 + nextRandom(rng) * 0.8);
    const skew = (nextRandom(rng) - 0.5) * w * 0.5;
    d += ` Q${r1(x0 + w / 2 + skew)} ${r1(base - h * 2)} ${r1(x0 + w)} ${r1(base)}`;
  }
  return `${d} L210 200Z`;
}

/** Onades: una línia ondulada tancada per baix. */
function waves(base: number, amp: number, count: number, phase: number): string {
  const w = 220 / count;
  let d = `M-10 200 L-10 ${r1(base)}`;
  for (let i = 0; i < count; i++) {
    const x0 = -10 + i * w;
    d += ` Q${r1(x0 + w / 4 + phase)} ${r1(base - amp)} ${r1(x0 + w / 2)} ${r1(base)} T${r1(x0 + w)} ${r1(base)}`;
  }
  return `${d} L210 200Z`;
}

/** Pins (triangles amb tronc) sobre una línia. */
function pines(rng: Rng, base: number, count: number, h: number): string {
  let d = '';
  for (let i = 0; i < count; i++) {
    const x = -5 + nextRandom(rng) * 210;
    const hh = h * (0.6 + nextRandom(rng) * 0.6);
    const w = hh * 0.36;
    const y = base + nextRandom(rng) * 6;
    d += `M${r1(x)} ${r1(y - hh)} L${r1(x + w)} ${r1(y)} L${r1(x - w)} ${r1(y)}Z `;
  }
  return d.trim();
}

/** Edificis: rectangles d'alçades diferents, tancats per baix. */
function buildings(rng: Rng, base: number, hMin: number, hMax: number, wMin: number, wMax: number): { d: string; windows: Shape[] } {
  let d = 'M-10 200';
  const windows: Shape[] = [];
  let x = -10;
  while (x < 210) {
    const w = wMin + nextRandom(rng) * (wMax - wMin);
    const h = hMin + nextRandom(rng) * (hMax - hMin);
    const top = base - h;
    d += ` L${r1(x)} ${r1(top)} L${r1(x + w)} ${r1(top)}`;
    for (let wy = top + 3; wy < base - 2; wy += 5)
      for (let wx = x + 2; wx < x + w - 2; wx += 4)
        if (nextRandom(rng) < 0.35) windows.push({ tag: 'rect', attrs: { x: r1(wx), y: r1(wy), width: 1.6, height: 2.2 } });
    x += w;
  }
  return { d: `${d} L210 ${r1(base)} L210 200Z`, windows: windows.slice(0, 120) };
}

function starsShapes(rng: Rng, count: number, maxY: number, color = '#ffffff'): Shape[] {
  const out: Shape[] = [];
  for (let i = 0; i < count; i++)
    out.push({
      tag: 'circle',
      attrs: { cx: r1(nextRandom(rng) * 200), cy: r1(nextRandom(rng) * maxY), r: r1(0.25 + nextRandom(rng) * 0.6), fill: color, opacity: r1(0.4 + nextRandom(rng) * 0.6) },
    });
  return out;
}

function cloudShapes(rng: Rng, count: number, color: string, yMin: number, yMax: number): Shape[] {
  const out: Shape[] = [];
  for (let i = 0; i < count; i++) {
    const cx = 40 + nextRandom(rng) * 120;
    const cy = yMin + nextRandom(rng) * (yMax - yMin);
    const w = 12 + nextRandom(rng) * 18;
    out.push({ tag: 'ellipse', attrs: { cx: r1(cx), cy: r1(cy), rx: r1(w), ry: r1(w * 0.28), fill: color } });
    out.push({ tag: 'ellipse', attrs: { cx: r1(cx - w * 0.3), cy: r1(cy - w * 0.15), rx: r1(w * 0.45), ry: r1(w * 0.3), fill: color } });
    out.push({ tag: 'ellipse', attrs: { cx: r1(cx + w * 0.25), cy: r1(cy - w * 0.2), rx: r1(w * 0.38), ry: r1(w * 0.28), fill: color } });
  }
  return out;
}

/** Un rengle d'ametllers florits: els troncs i les copes d'ombra en un sol camí; la flor, en dos tons. */
function blossoms(rng: Rng, base: number, count: number, h: number, colors: readonly [string, string, string, string]): Shape[] {
  let troncs = '';
  let ombra = '';
  let flor = '';
  let clara = '';
  const bola = (x: number, y: number, r: number) => `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.2 + nextRandom(rng) * 0.6) / count) * 214 - 7;
    const k = h * (0.75 + nextRandom(rng) * 0.45);
    const y = base + nextRandom(rng) * 4;
    const t = (nextRandom(rng) - 0.5) * k * 0.2;
    troncs += `M${r1(x - k * 0.05)} ${r1(y)}L${r1(x + t - k * 0.03)} ${r1(y - k * 0.5)}L${r1(x + t + k * 0.03)} ${r1(y - k * 0.5)}L${r1(x + k * 0.05)} ${r1(y)}Z`;
    for (const [dx, dy, r] of [[-0.22, 0.52, 0.19], [0.22, 0.54, 0.18], [0, 0.6, 0.22], [-0.12, 0.76, 0.18], [0.13, 0.78, 0.16]] as const) {
      const [cx, cy, cr] = [x + t + dx * k, y - dy * k, r * k];
      ombra += bola(cx, cy, cr);
      flor += bola(cx - cr * 0.12, cy - cr * 0.12, cr * 0.86);
      clara += bola(cx - cr * 0.32, cy - cr * 0.36, cr * 0.42);
    }
  }
  return [path(troncs, colors[0]), path(ombra, colors[1]), path(flor, colors[2]), path(clara, colors[3], { opacity: 0.75 })];
}

const path = (d: string, fill: string, extra: Record<string, string | number> = {}): Shape => ({ tag: 'path', attrs: { d, fill, ...extra } });

/* ---------- L'escena ---------- */

const cache = new Map<number, Scene>();

/** L'escena del fons d'un nivell (se'n desen les darreres, perquè la pantalla la demana a cada render). */
export function sceneFor(level: number): Scene {
  const lv = Math.max(1, Math.floor(level));
  const known = cache.get(lv);
  if (known) return known;
  if (cache.size > (isLight() ? 4 : 16)) cache.clear();
  const scene = buildScene(lv);
  cache.set(lv, scene);
  return scene;
}

function buildScene(lv: number): Scene {
  const chapter = chapterOfLevel(lv);
  const themeId = themeOf(chapter);
  const momentId = momentOf(lv);
  const theme = THEMES[themeId];
  const m = MOMENTS[momentId];
  const rng = createRng(0x5ce0 + lv * 2654435761);
  const sky: Scene['sky'] = theme.sky
    ? (theme.sky.map((c, i) => mix(c, m.sky[i]!, 0.28)) as Scene['sky'])
    : m.sky;
  const lit = (c: string, extraDark = 0) => darken(mix(c, m.tint, m.tintAmount), Math.min(0.85, m.dark + extraDark));
  const far = lit(theme.far[0]);
  const farDeep = lit(theme.far[1]);
  const near = lit(theme.near[0]);
  const nearDeep = lit(theme.near[1]);
  const hazeColor = mix(sky[3], '#ffffff', 0.2);
  const layers: Layer[] = [];

  // El cel: estrelles, sol o lluna i núvols.
  const skyShapes: Shape[] = [];
  const darkSky = luminance(sky[0]) < 0.05;
  const starCount = theme.sky && darkSky ? Math.max(m.stars, 40) : m.stars;
  if (starCount) skyShapes.push(...starsShapes(rng, starCount, 150));
  layers.push({ blur: 0, shapes: skyShapes });
  if (m.sun) {
    const sx = 60 + nextRandom(rng) * 80;
    const size = momentId === 'nit' ? 7 : 11 + nextRandom(rng) * 4;
    layers.push({
      blur: 1.2,
      shapes: [
        { tag: 'circle', attrs: { cx: r1(sx), cy: m.sunY, r: r1(size * 1.9), fill: m.sun[1], opacity: 0.35 } },
        { tag: 'circle', attrs: { cx: r1(sx), cy: m.sunY, r: r1(size), fill: m.sun[0] } },
      ],
    });
  }
  const cloudColor = mix(sky[2], '#ffffff', momentId === 'tempesta' ? 0.05 : 0.55);
  const clouds = momentId === 'tempesta' ? 7 : momentId === 'nit' || themeId === 'espai' || themeId === 'submari' ? 0 : 1 + Math.floor(nextRandom(rng) * 3);
  if (clouds) layers.push({ blur: 1.5, opacity: momentId === 'tempesta' ? 0.9 : 0.75, shapes: cloudShapes(rng, clouds, momentId === 'tempesta' ? darken(cloudColor, 0.35) : cloudColor, 92, 135) });

  // El tema.
  switch (themeId) {
    case 'paisatge': {
      layers.push({ blur: 2.5, opacity: 0.85, shapes: [path(ridge(rng, 150, 42, 3 + Math.floor(nextRandom(rng) * 3)), farDeep)] });
      layers.push({ blur: 1.5, opacity: 0.9, shapes: [path(ridge(rng, 160, 28, 4 + Math.floor(nextRandom(rng) * 3)), far)] });
      layers.push({ blur: 0.8, shapes: [path(hills(rng, 178, 12, 2 + Math.floor(nextRandom(rng) * 2)), near)] });
      layers.push({ blur: 0.4, shapes: [path(hills(rng, 192, 8, 3), nearDeep)] });
      break;
    }
    case 'mar': {
      const horizon = 150 + nextRandom(rng) * 8;
      const islands: Shape[] = [];
      for (let i = 0; i < 1 + Math.floor(nextRandom(rng) * 3); i++) {
        const x = 20 + nextRandom(rng) * 160;
        const w = 10 + nextRandom(rng) * 24;
        const h = 4 + nextRandom(rng) * 12;
        islands.push(path(`M${r1(x - w)} ${r1(horizon)} Q${r1(x)} ${r1(horizon - h * 2)} ${r1(x + w)} ${r1(horizon)}Z`, far));
      }
      layers.push({ blur: 1.5, shapes: islands });
      const phase = nextRandom(rng) * 10;
      layers.push({ blur: 1, shapes: [path(waves(horizon, 1.5, 8, phase), mix(near, sky[3], 0.35))] });
      layers.push({ blur: 0.8, shapes: [path(waves(horizon + 18, 3, 6, phase + 3), near)] });
      layers.push({ blur: 0.5, shapes: [path(waves(horizon + 34, 4, 5, phase + 6), nearDeep)] });
      break;
    }
    case 'bosc': {
      layers.push({ blur: 2.5, opacity: 0.8, shapes: [path(hills(rng, 150, 14, 3), farDeep)] });
      layers.push({ blur: 1.8, opacity: 0.85, shapes: [path(pines(rng, 156, 26, 22), far)] });
      layers.push({ blur: 1, shapes: [path(pines(rng, 172, 18, 30), near), path('M-10 200 L-10 172 L210 172 L210 200Z', near)] });
      layers.push({ blur: 0.4, shapes: [path(pines(rng, 194, 8, 44), nearDeep), path('M-10 200 L-10 192 L210 192 L210 200Z', nearDeep)] });
      break;
    }
    case 'desert': {
      const mesas: Shape[] = [];
      for (let i = 0; i < 1 + Math.floor(nextRandom(rng) * 2); i++) {
        const x = 20 + nextRandom(rng) * 150;
        const w = 14 + nextRandom(rng) * 20;
        const h = 14 + nextRandom(rng) * 18;
        mesas.push(path(`M${r1(x - w)} 160 L${r1(x - w * 0.7)} ${r1(160 - h)} L${r1(x + w * 0.7)} ${r1(160 - h)} L${r1(x + w)} 160Z`, farDeep));
      }
      layers.push({ blur: 2, opacity: 0.85, shapes: mesas });
      layers.push({ blur: 1.5, shapes: [path(hills(rng, 162, 8, 3), far)] });
      layers.push({ blur: 0.8, shapes: [path(hills(rng, 180, 10, 2 + Math.floor(nextRandom(rng) * 2)), near)] });
      layers.push({ blur: 0.4, shapes: [path(hills(rng, 196, 7, 3), nearDeep)] });
      break;
    }
    case 'neu': {
      const peaks = ridge(rng, 152, 50, 2 + Math.floor(nextRandom(rng) * 3), 0.3);
      layers.push({ blur: 2.2, opacity: 0.9, shapes: [path(peaks, farDeep)] });
      // Neu als cims: la mateixa serralada, retallada a dalt.
      layers.push({ blur: 2.2, opacity: 0.9, shapes: [path(peaks, mix(far, '#ffffff', 0.7), { 'clip-path': 'url(#rc-cims)' })] });
      layers.push({ blur: 1, shapes: [path(hills(rng, 178, 10, 3), near)] });
      layers.push({ blur: 0.4, shapes: [path(hills(rng, 194, 6, 4), nearDeep)] });
      layers.push({ blur: 0, opacity: 0.8, shapes: starsShapes(rng, 30, 200, '#ffffff') });
      break;
    }
    case 'ciutat': {
      const back = buildings(rng, 162, 18, 48, 8, 16);
      const front = buildings(rng, 186, 10, 34, 10, 20);
      const glow = momentId === 'nit' || momentId === 'capvespre' || momentId === 'posta' || momentId === 'tempesta';
      layers.push({ blur: 1.8, opacity: 0.85, shapes: [path(back.d, farDeep)] });
      if (glow) layers.push({ blur: 0.3, opacity: 0.8, shapes: back.windows.map((w) => ({ ...w, attrs: { ...w.attrs, fill: '#ffd98a' } })) });
      layers.push({ blur: 0.6, shapes: [path(front.d, nearDeep)] });
      if (glow) layers.push({ blur: 0, opacity: 0.9, shapes: front.windows.map((w) => ({ ...w, attrs: { ...w.attrs, fill: '#ffe7a8' } })) });
      break;
    }
    case 'espai': {
      const planets: Shape[] = [];
      for (let i = 0; i < 1 + Math.floor(nextRandom(rng) * 2); i++) {
        const cx = 50 + nextRandom(rng) * 100;
        const cy = 95 + nextRandom(rng) * 40;
        const rr = 6 + nextRandom(rng) * 12;
        const color = mix(far, ['#f59e0b', '#22d3ee', '#f472b6', '#a3e635'][Math.floor(nextRandom(rng) * 4)]!, 0.45);
        planets.push({ tag: 'circle', attrs: { cx: r1(cx), cy: r1(cy), r: r1(rr), fill: color } });
        if (nextRandom(rng) < 0.6)
          planets.push({ tag: 'ellipse', attrs: { cx: r1(cx), cy: r1(cy), rx: r1(rr * 1.9), ry: r1(rr * 0.35), fill: 'none', stroke: mix(color, '#ffffff', 0.4), 'stroke-width': 1.2, transform: `rotate(${r1(-20 + nextRandom(rng) * 40)} ${r1(cx)} ${r1(cy)})` } });
      }
      layers.push({ blur: 3, opacity: 0.35, shapes: [{ tag: 'ellipse', attrs: { cx: r1(40 + nextRandom(rng) * 120), cy: 120, rx: 70, ry: 26, fill: theme.accent } }] });
      layers.push({ blur: 0.8, shapes: planets });
      layers.push({ blur: 0.6, shapes: [path(hills(rng, 186, 6, 5), near)] });
      const craters: Shape[] = [];
      for (let i = 0; i < 6; i++) craters.push({ tag: 'ellipse', attrs: { cx: r1(nextRandom(rng) * 200), cy: r1(188 + nextRandom(rng) * 10), rx: r1(3 + nextRandom(rng) * 5), ry: 1.4, fill: nearDeep } });
      layers.push({ blur: 0.3, shapes: craters });
      break;
    }
    case 'submari': {
      const rays: Shape[] = [];
      for (let i = 0; i < 4; i++) {
        const x = 30 + nextRandom(rng) * 140;
        rays.push(path(`M${r1(x - 4)} 0 L${r1(x + 4)} 0 L${r1(x + 22)} 200 L${r1(x - 6)} 200Z`, '#ffffff', { opacity: 0.06 }));
      }
      layers.push({ blur: 2, shapes: rays });
      layers.push({ blur: 2, opacity: 0.8, shapes: [path(ridge(rng, 168, 24, 3, 0.8), farDeep)] });
      const weeds: Shape[] = [];
      for (let i = 0; i < 10; i++) {
        const x = nextRandom(rng) * 200;
        const h = 16 + nextRandom(rng) * 26;
        const sway = (nextRandom(rng) - 0.5) * 14;
        weeds.push(path(`M${r1(x)} 196 Q${r1(x + sway)} ${r1(196 - h / 2)} ${r1(x - sway / 2)} ${r1(196 - h)}`, 'none', { stroke: far, 'stroke-width': 2.2, 'stroke-linecap': 'round' }));
      }
      layers.push({ blur: 0.6, shapes: weeds });
      layers.push({ blur: 0.4, shapes: [path(hills(rng, 192, 5, 4), near)] });
      const bubbles: Shape[] = [];
      for (let i = 0; i < 14; i++)
        bubbles.push({ tag: 'circle', attrs: { cx: r1(nextRandom(rng) * 200), cy: r1(90 + nextRandom(rng) * 100), r: r1(0.6 + nextRandom(rng) * 1.6), fill: 'none', stroke: '#e0fbff', 'stroke-width': 0.4, opacity: 0.6 } });
      layers.push({ blur: 0, shapes: bubbles });
      break;
    }
    case 'volcans': {
      const glow = '#ff6a2a';
      const cones: Shape[] = [];
      const glows: Shape[] = [];
      for (let i = 0; i < 2 + Math.floor(nextRandom(rng) * 2); i++) {
        const x = 20 + nextRandom(rng) * 160;
        const w = 26 + nextRandom(rng) * 22;
        const h = 28 + nextRandom(rng) * 26;
        cones.push(path(`M${r1(x - w)} 168 L${r1(x - 4)} ${r1(168 - h)} L${r1(x + 4)} ${r1(168 - h)} L${r1(x + w)} 168Z`, farDeep));
        glows.push({ tag: 'ellipse', attrs: { cx: r1(x), cy: r1(168 - h - 4), rx: 10, ry: 8, fill: glow, opacity: 0.55 } });
      }
      layers.push({ blur: 4, shapes: glows });
      layers.push({ blur: 1.4, shapes: cones });
      layers.push({ blur: 0.8, shapes: [path(hills(rng, 182, 8, 3), near)] });
      const lava: Shape[] = [];
      for (let i = 0; i < 3; i++) {
        const x = nextRandom(rng) * 200;
        lava.push(path(`M${r1(x)} 200 Q${r1(x + 6)} 192 ${r1(x + 2)} 184`, 'none', { stroke: glow, 'stroke-width': 1.4, opacity: 0.8 }));
      }
      layers.push({ blur: 0.6, shapes: lava });
      layers.push({ blur: 0.3, shapes: [path(hills(rng, 196, 5, 4), nearDeep)] });
      break;
    }
    case 'flors': {
      // Les feixes d'ametllers: la serralada, els turons plens de flor i, a prop, els arbres amb els pètals que cauen.
      const rosa = (c: string, extra = 0) => lit(c, extra);
      layers.push({ blur: 2.2, opacity: 0.8, shapes: [path(ridge(rng, 150, 34, 3, 0.7), far)] });
      layers.push({ blur: 1.4, opacity: 0.95, shapes: [path(hills(rng, 164, 13, 3), farDeep)] });
      layers.push({ blur: 0.9, shapes: blossoms(rng, 164, 13, 16, [rosa('#6b4a3a'), rosa('#d98aa8'), rosa('#f3b3c8'), rosa('#fbdbe6')]) });
      layers.push({ blur: 0.6, shapes: [path(hills(rng, 178, 9, 3), near), path(hills(rng, 190, 7, 4), nearDeep, { opacity: 0.55 })] });
      layers.push({ blur: 0.3, shapes: blossoms(rng, 186, 6, 40, [rosa('#4d3228', 0.1), rosa('#cf6f94'), rosa('#f6a9c4'), rosa('#ffe3ec')]) });
      let cauen = '';
      for (let i = 0; i < 26; i++) {
        const x = 20 + nextRandom(rng) * 160;
        const y = 96 + nextRandom(rng) * 96;
        const g = nextRandom(rng) * 2 - 1;
        cauen += `M${r1(x)} ${r1(y)}q${r1(1.2 + g * 0.3)} ${r1(-1.3)} 2.6 ${r1(g)}q-1 1.3 -2.6 ${r1(-g)}Z`;
      }
      layers.push({ blur: 0, shapes: [path(cauen, rosa('#ffe3ec'), { opacity: 0.9 })] });
      break;
    }
    case 'aurora': {
      const bands: Shape[] = [];
      const colors = ['#34d399', '#22d3ee', '#a78bfa', '#f0abfc'];
      for (let i = 0; i < 2 + Math.floor(nextRandom(rng) * 2); i++) {
        const y = 100 + i * 12 + nextRandom(rng) * 10;
        const a = 8 + nextRandom(rng) * 10;
        bands.push(
          path(`M-10 ${r1(y)} C40 ${r1(y - a)} 80 ${r1(y + a)} 110 ${r1(y)} S180 ${r1(y - a)} 210 ${r1(y)} L210 ${r1(y + 14)} C160 ${r1(y + 14 - a)} 120 ${r1(y + 14 + a)} 90 ${r1(y + 14)} S20 ${r1(y + 14 + a)} -10 ${r1(y + 14)}Z`, colors[(i + Math.floor(nextRandom(rng) * 4)) % 4]!, {
            opacity: 0.4,
          }),
        );
      }
      layers.push({ blur: 4, shapes: bands });
      layers.push({ blur: 1.8, opacity: 0.9, shapes: [path(ridge(rng, 162, 26, 3, 0.4), farDeep)] });
      layers.push({ blur: 0.8, shapes: [path(hills(rng, 182, 9, 3), near)] });
      layers.push({ blur: 0.4, shapes: [path(pines(rng, 196, 7, 26), darken(nearDeep, 0.5))] });
      break;
    }
  }

  // La boira, a sobre de les capes llunyanes.
  if (m.haze > 0) layers.push({ blur: 4, opacity: m.haze, shapes: [{ tag: 'rect', attrs: { x: -10, y: 140, width: 220, height: 40, fill: hazeColor } }] });

  // La safata, a joc: el color de prop, ben fosc perquè les fitxes destaquin.
  let tray = mix(theme.near[1], '#0b1020', 0.55);
  while (luminance(tray) > 0.035) tray = darken(tray, 0.15);
  const vars = {
    '--rc-safata': tray,
    '--rc-safata-clar': mix(tray, '#ffffff', 0.1),
    '--rc-safata-vora': mix(sky[3], '#ffffff', 0.65),
    '--rc-accent': theme.accent,
  };
  return { level: lv, theme: themeId, moment: momentId, name: theme.name, sky, layers, vars };
}

/** El nom del capítol: el títol (`capitols.ts`), el mateix al camí i a la partida. */
export const themeName = (chapter: number) => titleOf(chapter).name;
