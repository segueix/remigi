/**
 * El camí dels nivells de RemiCrack: un mapa vist des de dalt, infinit, que
 * puja nivell a nivell. Tot és pur i reproduïble (el mateix nivell fa sempre
 * el mateix tros de mapa) i es dibuixa en SVG, per trams de 15 nivells (un
 * capítol).
 *
 * - **Capítols**: un cada 15 nivells, amb el seu títol (`capitols.ts`): el
 *   terra (prat, taula de joc, arxipèlag, bosc, poble, desert, cims,
 *   vinyes, Pirineu nevat, volcans, mar amb illetes, delta o ametllers en flor), els objectes
 *   d'una o dues terres i, als de la història del Remi,
 *   la seva decoració (`KITS`: la capsa, els comodins, les escales…). Quan
 *   canvia el terra, el capítol comença amb una franja del d'abans: el canvi és
 *   progressiu.
 * - **Els objectes**, en 3D d'estil joguina (`decorat.ts`): menys, més grans i
 *   més separats. Surten de les peces de les terres i del rebost
 *   (`rebost.ts`, que creix cada mes), en bosses sense repeticions i, de tant
 *   en tant, en parelles; cap no en trepitja cap altre (`silueta.ts`).
 * - **Nadal**: tot el desembre, el mapa és nevat i hi surten avets guarnits,
 *   regals, bastons de caramel i ninots de neu, sense deixar de canviar de
 *   terra.
 * - **El camí de fitxes**: el camí és de fitxes del Remigi a l'atzar (fixat),
 *   amb el fons del color de la fitxa i el número en blanc. Els trams que
 *   encara no s'han jugat, en gris.
 * - **La llum**: segons l'hora del rellotge del jugador (`lightAt`). De nit
 *   s'encenen fanals, finestres, fogueres i llums de Nadal.
 *
 * Coordenades del món: 1000 d'ample (el camí, pel mig) i, cap amunt, `SPACING`
 * per nivell: el nivell L és a y = −L·SPACING; la sortida (nivell 0), a y = 0.
 */
import { CHAPTER_LENGTH } from './nivells';
import { isLight } from './rendiment';
import { titleOf, type KitId } from './capitols';
import { SCENES } from './escenes';
import { D, E, FLOR_BLANCA, FLOR_ROSA, bigger, glow, moure, TILE_COLORS } from './decorat';
import { mesDelCapitol, pecaDelRebost, pecesDelCapitol } from './rebost';
import { bands, boxDist, boxesTouch, nearBox, svgBox, type Box as Caixa } from './silueta';

export const SPACING = 96;
export const WORLD_W = 1000;
export const MID = WORLD_W / 2;
/** Sota el nivell 1 hi ha la sortida. */
export const START_PAD = SPACING * 2.9;
/** On neix el camí de fitxes: la línia de sortida, a la base de l'arc de triomf. */
export const START_Y = SPACING * 0.6;

type Rand = () => number;

function rand(seed: number): Rand {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export function mix(a: string, b: string, t: number): string {
  const x = hex(a);
  const y = hex(b);
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
const dark = (c: string, t: number) => mix(c, '#000000', t);
const light = (c: string, t: number) => mix(c, '#ffffff', t);

/* ---------- On és cada nivell ---------- */

/** La posició d'un nivell al món (el 0 és la sortida). */
export function nodePos(level: number): { x: number; y: number } {
  // La sortida: el camí de fitxes neix a la línia de sortida, a dins de l'arc de triomf.
  if (level <= 0) return { x: MID, y: START_Y };
  const jitter = (rand(level * 7919 + 3)() - 0.5) * 22;
  return { x: r1(MID + 118 * Math.sin(level * 0.95 + 0.3) + jitter), y: -level * SPACING };
}

export const chapterOf = (level: number) => Math.max(1, Math.ceil(level / CHAPTER_LENGTH));

/** Dalt i baix del tram d'un capítol (en coordenades del món). */
export function chapterBounds(chapter: number): { top: number; bottom: number } {
  const top = -(chapter * CHAPTER_LENGTH + 0.5) * SPACING;
  const bottom = chapter === 1 ? START_PAD : -((chapter - 1) * CHAPTER_LENGTH + 0.5) * SPACING;
  return { top, bottom };
}

/** La línia del camí entre dos nivells (Catmull-Rom): punts amb el nivell i la fracció (`at`). */
function centerline(from: number, to: number, per = 14): { x: number; y: number; at: number }[] {
  const out: { x: number; y: number; at: number }[] = [];
  const p = (l: number) => (l < 0 ? { x: MID, y: START_Y + SPACING } : nodePos(l));
  for (let l = from; l < to; l++) {
    const [a, b, c, d] = [p(l - 1), p(l), p(l + 1), p(l + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (A: number, B: number, C: number, D: number) => 0.5 * (2 * B + (-A + C) * t + (2 * A - 5 * B + 4 * C - D) * t2 + (-A + 3 * B - 3 * C + D) * t3);
      out.push({ x: f(a.x, b.x, c.x, d.x), y: f(a.y, b.y, c.y, d.y), at: l + t });
    }
  }
  out.push({ ...p(to), at: to });
  return out;
}

/* ---------- Les terres ---------- */

export type LandId = 'prat' | 'taula' | 'illes' | 'bosc' | 'poble' | 'desert' | 'cims' | 'vinya' | 'pirineu' | 'volca' | 'mar' | 'delta' | 'ametllers';
/** Totes les terres (els terres del camí). */
export const LAND_ORDER: readonly LandId[] = ['prat', 'taula', 'illes', 'bosc', 'poble', 'desert', 'cims', 'vinya', 'pirineu', 'volca', 'mar', 'delta', 'ametllers'];

export interface Land {
  /** La terra del terra. */
  ground: LandId;
  /** D'on surten els objectes del costat del camí (una o dues terres). */
  props: LandId[];
  name: string;
  /** La decoració pròpia del capítol (la de la història). */
  kit?: KitId;
  /** La frase de la història del capítol. */
  tale?: string;
}

/** La terra d'un capítol: la del seu títol (`capitols.ts`). */
export function landOf(chapter: number): Land {
  const title = titleOf(chapter);
  return { ground: title.ground, props: title.props, name: title.name, ...(title.kit ? { kit: title.kit } : {}), ...(title.tale ? { tale: title.tale } : {}) };
}

/** Nadal: tot el desembre. */
export const isChristmas = (date: Date) => date.getMonth() === 11;

/* ---------- Les peces del decorat: en 3D d'estil joguina (`decorat.ts`) ---------- */

/** Les eines de dibuix que reben les escenes fetes a mà (`escenes.ts`). */
const SCENE_KIT = { D, E, glow, mix, dark, light, TILE_COLORS, FLOR_BLANCA, FLOR_ROSA, big: bigger };
export type SceneKit = typeof SCENE_KIT;

/** Per on passa el camí a una alçada (entre dos nivells, en línia recta). */
export function pathXAt(y: number): number {
  const l = Math.max(0, -y / SPACING);
  const a = Math.floor(l);
  const t = l - a;
  return nodePos(a).x + (nodePos(a + 1).x - nodePos(a).x) * t;
}

type Prop = (x: number, y: number, R: Rand, variant: number) => string;

interface LandArt {
  /** El color base del terra de cada variant (els 3 capítols de la terra). */
  bases: [string, string, string];
  patches: [string, string];
  /** El terra (sense objectes). */
  ground(R: Rand, box: Box, base: string, variant: number, ownRiver?: boolean): string;
  props: Prop[];
  /** Sota cada nivell (les illes de l'arxipèlag). */
  under?(x: number, y: number, R: Rand, level: number): string;
  /** Sota el camí (l'empedrat del poble). */
  pave?: string;
}

interface Box {
  top: number;
  bottom: number;
}

/** El mateix traç molts cops (brins d'herba, onades), escampat a l'atzar: tots en un sol camí, que és un sol node. */
function sembrats(R: Rand, box: { top: number; bottom: number }, n: number, tros: string, estil: string): string {
  let d = '';
  for (let i = 0; i < n * area(box); i++) d += `M${r1(R() * WORLD_W)} ${r1(box.top + R() * (box.bottom - box.top))}${tros}`;
  return `<path d="${d}" ${estil} fill="none"/>`;
}

const patches = (R: Rand, box: Box, colors: readonly string[], n: number, size = 40) => {
  let o = '';
  for (let i = 0; i < n; i++)
    o += `<ellipse cx="${r1(R() * WORLD_W)}" cy="${r1(box.top + R() * (box.bottom - box.top))}" rx="${r1(size * 0.5 + R() * size)}" ry="${r1(size * 0.25 + R() * size * 0.5)}" fill="${colors[Math.floor(R() * colors.length)]}" opacity=".32"/>`;
  return o;
};
const fill = (box: Box, c: string) => `<rect x="0" y="${r1(box.top)}" width="${WORLD_W}" height="${r1(box.bottom - box.top)}" fill="${c}"/>`;
/** La mida d'un tros de mapa, per a la densitat de la decoració: en mode lleuger, la meitat (menys formes a la memòria). */
const area = (box: Box) => ((WORLD_W * (box.bottom - box.top)) / 100000) * (isLight() ? 0.5 : 1);

const ART: Record<LandId, LandArt> = {
  prat: {
    bases: ['#7cc95a', '#86c95a', '#9cc46a'],
    patches: ['#6bbb4c', '#8fd66a'],
    ground(R, box, base, _variant, ownRiver) {
      let o = fill(box, base) + patches(R, box, this.patches, Math.round(45 * area(box)));
      // La riera, de banda a banda.
      const y = box.top + (0.3 + R() * 0.4) * (box.bottom - box.top);
      const d = `M-20 ${r1(y)} C250 ${r1(y - 60)} 400 ${r1(y + 60)} 600 ${r1(y)} S850 ${r1(y - 40)} 1020 ${r1(y + 10)}`;
      if (!ownRiver) o += `<path d="${d}" stroke="#4aa3d8" stroke-width="34" fill="none"/><path d="${d}" stroke="#7cc8f0" stroke-width="20" fill="none"/><path d="${d}" stroke="#fff" stroke-width="2" fill="none" opacity=".55" stroke-dasharray="10 16"/>`;
      o += sembrats(R, box, 160, 'l2 -5l2 5', 'stroke="#4f9a3a" stroke-width="1.2"');
      return o;
    },
    props: [
      (x, y, R) => D.tree(x, y, 0.9 + R() * 0.5),
      (x, y) => D.sheep(x, y),
      (x, y) => D.bush(x, y, 1),
      (x, y, R) => D.flowers(x, y, R) + D.rock(x + 14, y + 6, 0.7),
      (x, y, R, v) => (v === 2 ? D.tree(x, y, 1, '#d9a43a') : D.umbrella(x, y, '#ff5c8a')),
    ],
  },
  taula: {
    bases: ['#b9773f', '#1f7a4a', '#7a4a2a'],
    patches: ['#c4834a', '#b36f38'],
    ground(R, box, base, v) {
      let o = fill(box, base);
      if (v === 1) {
        o += patches(R, box, ['#25864f', '#1c6e42'], Math.round(30 * area(box)), 30);
        return o;
      }
      const plank = v === 2 ? ['#83502c', '#6f4223'] : ['#c4834a', '#b36f38'];
      for (let i = 0; i < 25; i++)
        o += `<rect x="${i * 42 - 6}" y="${r1(box.top)}" width="42" height="${r1(box.bottom - box.top)}" fill="${plank[i % 2]}"/><path d="M${i * 42 - 6} ${r1(box.top)} V${r1(box.bottom)}" stroke="${dark(base, 0.35)}" stroke-width="1.5"/>`;
      for (let i = 0; i < 90 * area(box); i++) {
        const x = R() * WORLD_W;
        const y = box.top + R() * (box.bottom - box.top);
        o += `<path d="M${r1(x)} ${r1(y)} q3 ${r1(10 + R() * 20)} 0 ${r1(30 + R() * 40)}" stroke="${dark(base, 0.25)}" stroke-width="1" fill="none" opacity=".5"/>`;
      }
      return o;
    },
    props: [
      (x, y, R) => D.tileBack(x, y, R() * 60 - 30),
      (x, y, R) => D.die(x, y, R() * 60, 1 + Math.floor(R() * 6)),
      (x, y, R) => D.card(x, y, R() * 40 - 20, ['♥', '♣', '♦', '♠'][Math.floor(R() * 4)]!),
      (x, y, R) => [D.cup(x, y), D.pencil(x, y, R() * 60 - 30), D.note(x, y, R() * 30 - 15)][Math.floor(R() * 3)]!,
      (x, y, R) => D.chip(x, y, ['#e63946', '#2f6fe4', '#ffd23f'][Math.floor(R() * 3)]!) + D.chip(x + 8, y - 6, '#2a9d4f'),
    ],
  },
  illes: {
    bases: ['#1e9fd0', '#178fc0', '#2a86b8'],
    patches: ['#2aa8d8', '#1a8fbf'],
    ground(R, box, base) {
      let o = fill(box, base) + patches(R, box, this.patches, Math.round(20 * area(box)), 60);
      o += sembrats(R, box, 120, 'q5 -3 10 0t10 0', 'stroke="rgba(255,255,255,.35)" stroke-width="1.4"');
      return o;
    },
    under(x, y, R, level) {
      const rr = 34 + ((level * 7) % 9);
      return `<ellipse cx="${x}" cy="${y + 4}" rx="${rr + 10}" ry="${rr - 6}" fill="rgba(255,255,255,.25)"/><ellipse cx="${x}" cy="${y + 4}" rx="${rr + 4}" ry="${rr - 10}" fill="#f3d79b"/><ellipse cx="${x + 3}" cy="${y}" rx="${rr - 6}" ry="${rr - 18}" fill="#6fbf4f"/>${D.palm(x + (R() < 0.5 ? 28 : -28), y - 6, 0.7)}`;
    },
    props: [
      (x, y, R) => D.boat(x, y, R() * 80 - 40),
      (x, y, R) => D.buoy(x, y) + D.fish(x + 20, y + 10, R() * 360),
      (x, y, R) => D.fish(x, y, R() * 360) + D.fish(x + 10, y + 6, R() * 360),
      (x, y, R) => `<ellipse cx="${x}" cy="${y}" rx="${r1(16 + R() * 10)}" ry="${r1(9 + R() * 5)}" fill="#f3d79b"/>` + D.palm(x, y - 2, 0.6),
    ],
  },
  bosc: {
    bases: ['#3f6b2f', '#4a6b2a', '#5a5a2a'],
    patches: ['#4b7a36', '#355c28'],
    ground(R, box, base) {
      return fill(box, base) + patches(R, box, [...this.patches, '#5a4a2a'], Math.round(55 * area(box)), 34);
    },
    props: [
      (x, y, R, v) => D.tree(x, y, 1.1 + R() * 0.5, v === 2 ? '#a86a2a' : ['#2f6a3a', '#3f7f3a'][Math.floor(R() * 2)]),
      (x, y) => D.pine(x, y, 1.1),
      (x, y) => D.mushroom(x, y) + D.mushroom(x + 9, y + 5, '#f77f00'),
      (x, y) => D.lantern(x, y),
      (x, y) => D.firefly(x, y) + D.firefly(x + 14, y - 8) + D.bush(x + 6, y + 10, 0.8, '#3f8f3a'),
    ],
  },
  poble: {
    bases: ['#9cc46a', '#a9c46a', '#b5b06a'],
    patches: ['#8fb85c', '#b58a5a'],
    ground(R, box, base) {
      let o = fill(box, base);
      for (let i = 0; i < 22 * area(box); i++) {
        const x = R() * WORLD_W;
        const y = box.top + R() * (box.bottom - box.top);
        o += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(30 + R() * 40)}" height="${r1(24 + R() * 30)}" fill="${['#8fb85c', '#a9cf78', '#b58a5a'][Math.floor(R() * 3)]}" transform="rotate(${r1(R() * 20 - 10)} ${r1(x)} ${r1(y)})" opacity=".48"/>`;
      }
      return o;
    },
    pave: '#d9c7a3',
    props: [
      (x, y, R) => D.house(x, y, R() * 30 - 15, ['#c2410c', '#b91c1c', '#9a3412'][Math.floor(R() * 3)]!),
      (x, y, R) => D.stall(x, y, ['#e63946', '#2f6fe4', '#2a9d4f'][Math.floor(R() * 3)]!),
      (x, y) => D.tree(x, y, 0.8, '#4f8f3a'),
      (x, y) => D.lantern(x, y),
    ],
  },
  desert: {
    bases: ['#f0c27a', '#e8b46a', '#f3cf8f'],
    patches: ['#e3ad62', '#f6d596'],
    ground(R, box, base) {
      let o = fill(box, base) + patches(R, box, this.patches, Math.round(30 * area(box)), 70);
      for (let i = 0; i < 70 * area(box); i++) {
        const x = R() * WORLD_W;
        const y = box.top + R() * (box.bottom - box.top);
        o += `<path d="M${r1(x)} ${r1(y)} q12 -5 24 0 t24 0" stroke="${dark(base, 0.12)}" stroke-width="1.4" fill="none" opacity=".6"/>`;
      }
      return o;
    },
    props: [
      (x, y, R) => D.cactus(x, y, 0.9 + R() * 0.4),
      (x, y) => D.rock(x, y, 1, '#c98a45'),
      (x, y) => D.oasis(x, y),
      (x, y) => D.amphora(x, y) + D.amphora(x + 12, y + 4),
      (x, y) => D.tent(x, y, '#e63946') + D.fire(x + 26, y + 8),
    ],
  },
  cims: {
    bases: ['#8193a8', '#7a8ca0', '#90a0b2'],
    patches: ['#6f8196', '#a3b2c3'],
    ground(R, box, base) {
      let o = fill(box, base) + patches(R, box, this.patches, Math.round(40 * area(box)), 44);
      for (let i = 0; i < 26 * area(box); i++) o += `<ellipse cx="${r1(R() * WORLD_W)}" cy="${r1(box.top + R() * (box.bottom - box.top))}" rx="${r1(14 + R() * 30)}" ry="${r1(7 + R() * 12)}" fill="#f4f8fc" opacity=".9"/>`;
      return o;
    },
    props: [
      (x, y, R) => D.pine(x, y, 1 + R() * 0.3, '#2f5a3a'),
      (x, y) => D.rock(x, y, 1.2),
      (x, y, R) => D.lake(x, y, R),
      (x, y, R) => D.flag(x, y, ['#e63946', '#ffd23f', '#1fb6e8'][Math.floor(R() * 3)]!),
      (x, y) => D.tent(x, y, '#f77f00'),
    ],
  },
  vinya: {
    bases: ['#b58a55', '#a97f4a', '#bf9560'],
    patches: ['#a37443', '#c79c66'],
    ground(R, box, base, v) {
      let o = fill(box, base) + patches(R, box, this.patches, Math.round(30 * area(box)), 50);
      // Els solcs de les vinyes, una mica inclinats per feixes.
      const autumn = v === 2;
      for (let y = box.top + 12; y < box.bottom; y += 22) {
        const tilt = R() * 10 - 5;
        o += `<path d="M0 ${r1(y)} L${WORLD_W} ${r1(y + tilt)}" stroke="${dark(base, 0.18)}" stroke-width="3" opacity=".55"/>`;
        for (let x = 10 + R() * 20; x < WORLD_W; x += 26 + R() * 6)
          o += `<circle cx="${r1(x)}" cy="${r1(y + (tilt * x) / WORLD_W - 4)}" r="${r1(4 + R() * 2)}" fill="${autumn ? ['#c2741f', '#a8501c'][Math.floor(R() * 2)] : ['#5a9a3a', '#4a8a30'][Math.floor(R() * 2)]}" opacity=".85"/>`;
      }
      return o;
    },
    props: [
      (x, y, R, v) => D.vineRow(x, y, R, v === 2),
      (x, y, R, v) => D.vine(x, y, R, v === 2) + D.vine(x + 16, y + 4, R, v === 2),
      (x, y) => D.barrel(x, y) + D.barrel(x + 18, y + 6),
      (x, y, R) => D.masia(x, y, R() * 30 - 15),
      (x, y, R) => D.tree(x, y, 0.8, '#7d8f4a') + (R() < 0.5 ? D.rock(x + 16, y + 6, 0.6) : ''),
    ],
  },
  pirineu: {
    bases: ['#eef3f9', '#e9f0f8', '#f3f6fb'],
    patches: ['#dfe8f3', '#ffffff'],
    ground(R, box, base) {
      let o = fill(box, base) + patches(R, box, this.patches, Math.round(40 * area(box)), 60);
      // Les carenes: ombres blaves, com les corbes de nivell d'un mapa de muntanya.
      for (let i = 0; i < 9 * area(box); i++) {
        const x = R() * WORLD_W;
        const y = box.top + R() * (box.bottom - box.top);
        const w = 80 + R() * 160;
        o += `<path d="M${r1(x - w / 2)} ${r1(y)} q${r1(w / 4)} -${r1(18 + R() * 20)} ${r1(w / 2)} 0 t${r1(w / 2)} 0" stroke="#c3d3e8" stroke-width="${r1(5 + R() * 6)}" fill="none" stroke-linecap="round" opacity=".8"/><path d="M${r1(x - w / 2)} ${r1(y + 6)} q${r1(w / 4)} -${r1(12 + R() * 14)} ${r1(w / 2)} 0 t${r1(w / 2)} 0" stroke="#d7e3f2" stroke-width="2" fill="none" opacity=".9"/>`;
      }
      // Roques que treuen el cap de la neu.
      for (let i = 0; i < 18 * area(box); i++) o += D.rock(r1(R() * WORLD_W), r1(box.top + R() * (box.bottom - box.top)), 0.6 + R() * 0.6, '#8f9aa8') + `<circle cx="${r1(R() * WORLD_W)}" cy="${r1(box.top + R() * (box.bottom - box.top))}" r="1.2" fill="#ffffff"/>`;
      return o;
    },
    pave: '#dfe7f2',
    props: [
      (x, y, R) => E.snowPine(x, y, 1 + R() * 0.4),
      (x, y, R) => E.snowPine(x, y, 0.9) + E.snowPine(x + 18, y + 10, 0.7 + R() * 0.2),
      (x, y, R) => E.refuge(x, y, R() * 20 - 10),
      (x, y, R) => E.frozenPond(x, y, R),
      (x, y, R) => E.skiTracks(x, y, R),
      (x, y, R) => E.sled(x, y, R() * 60 - 30, TILE_COLORS[Math.floor(R() * 4)]!),
    ],
  },
  volca: {
    bases: ['#3b302c', '#433530', '#4a3f36'],
    patches: ['#5a4236', '#2e2522'],
    ground(R, box, base, v) {
      let o = fill(box, base) + patches(R, box, this.patches, Math.round(40 * area(box)), 50);
      // Al costat dels volcans de la Garrotxa, la fageda: taques de verd.
      if (v !== 1) o += patches(R, box, ['#4f6b33', '#5e7a3a'], Math.round(22 * area(box)), 70);
      // Una colada de lava que travessa el tros de mapa: vora fosca, cor encès i llums que brillen de nit.
      const y = box.top + (0.25 + R() * 0.5) * (box.bottom - box.top);
      const d = `M-20 ${r1(y)} C180 ${r1(y + 70)} 330 ${r1(y - 80)} 520 ${r1(y + 10)} S820 ${r1(y + 70)} 1020 ${r1(y - 20)}`;
      o += `<path d="${d}" stroke="#241a17" stroke-width="44" fill="none"/><path d="${d}" stroke="#c2410c" stroke-width="26" fill="none"/><path d="${d}" stroke="#ff7a1a" stroke-width="14" fill="none"/><path d="${d}" stroke="#ffd166" stroke-width="4" fill="none" stroke-dasharray="18 22" opacity=".9"/>`;
      for (let x = 30; x < WORLD_W; x += 90) {
        const t = x / WORLD_W;
        o += glow(x, y + Math.sin(t * Math.PI * 3) * 40, 30);
      }
      // Esquerdes de lava refredada.
      for (let i = 0; i < 40 * area(box); i++) {
        const x = R() * WORLD_W;
        const yy = box.top + R() * (box.bottom - box.top);
        o += `<path d="M${r1(x)} ${r1(yy)} l${r1(6 + R() * 8)} ${r1(R() * 8 - 4)} l${r1(5 + R() * 6)} ${r1(R() * 8 - 4)}" stroke="${R() < 0.2 ? '#e8590c' : '#221a17'}" stroke-width="1.4" fill="none" opacity=".48"/>`;
      }
      return o;
    },
    props: [
      (x, y, R, v) => E.crater(x, y, 0.8 + R() * 0.5, v !== 1 && R() < 0.6, R() < 0.5),
      (x, y, R) => E.basalt(x, y, R),
      (x, y) => E.fumarole(x, y),
      (x, y, R) => D.tree(x, y, 1 + R() * 0.4, '#4f7a2f') + D.tree(x + 20, y + 8, 0.9, '#6b8f3a'),
      (x, y) => D.rock(x, y, 1.1, '#2e2a2a') + D.rock(x + 16, y + 6, 0.7, '#3a3434'),
    ],
  },
  mar: {
    bases: ['#0f6fa8', '#0e78b0', '#126a9c'],
    patches: ['#1580ba', '#0b5f8f'],
    ground(R, box, base, _v, propi) {
      let o = fill(box, base) + patches(R, box, this.patches, Math.round(18 * area(box)), 90);
      // Les ones, més llargues que les de l'arxipèlag: mar obert.
      o += sembrats(R, box, 90, 'q8 -4 16 0t16 0', 'stroke="rgba(255,255,255,.3)" stroke-width="1.6"');
      // Illetes de roca escampades (si l'escena pinta el seu fons marí, les hi posa ella).
      if (propi) return o;
      for (let i = 0; i < 7 * area(box); i++) o += E.islet(r1(R() * WORLD_W), r1(box.top + R() * (box.bottom - box.top)), R, 0.6 + R() * 0.9);
      return o;
    },
    under(x, y, R, level) {
      // Cada nivell, damunt d'una roca envoltada d'escuma (els escollits de la costa).
      const s = 1.35 + ((level * 5) % 4) * 0.08;
      return E.islet(x, y + 4, R, s);
    },
    props: [
      (x, y, R) => E.sailboat(x, y, R() * 80 - 40, ['#e63946', '#ffd23f', '#ffffff', '#2f6fe4'][Math.floor(R() * 4)]!),
      (x, y, R) => E.islet(x, y, R, 1 + R() * 0.4) + E.gulls(x + 10, y - 22),
      (x, y, R) => E.dolphin(x, y, R() * 60 - 30) + E.dolphin(x + 22, y + 10, R() * 60 - 30),
      (x, y, R) => E.lighthouse(x, y, R),
      (x, y, R) => D.buoy(x, y) + D.fish(x + 14, y + 8, R() * 360) + D.fish(x - 10, y + 12, R() * 360),
    ],
  },
  delta: {
    bases: ['#7fbf5a', '#8cc65e', '#6fb2a8'],
    patches: ['#76b84e', '#9bd06a'],
    ground(R, box, base, v) {
      let o = fill(box, base);
      // Els arrossars: feixes rectangulars d'aigua i d'arròs, amb els marges de terra.
      const rows = Math.ceil((box.bottom - box.top) / 64);
      for (let j = 0; j < rows; j++) {
        let x = -20 + R() * 20;
        const y = box.top + j * 64;
        while (x < WORLD_W) {
          const w = 90 + R() * 110;
          const water = v === 2 ? R() < 0.7 : R() < 0.4;
          const c = water ? ['#7cc4d8', '#8fd0e0', '#6ab6cf'][Math.floor(R() * 3)]! : ['#8cc65e', '#9cd36a', '#7cb84e', '#b9cf5a'][Math.floor(R() * 4)]!;
          o += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="64" fill="${c}" stroke="#c9b07a" stroke-width="5"/>`;
          if (water) o += `<path d="M${r1(x + 12)} ${r1(y + 20)} h${r1(w * 0.3)} M${r1(x + w * 0.4)} ${r1(y + 42)} h${r1(w * 0.35)}" stroke="#ffffff" stroke-width="1.4" opacity=".55"/>`;
          else for (let k = 0; k < w / 10; k++) o += `<path d="M${r1(x + 5 + k * 10)} ${r1(y + 10)} v44" stroke="${dark(c, 0.12)}" stroke-width="1.6" stroke-dasharray="3 5" opacity=".7"/>`;
          x += w;
        }
      }
      // Un canal que travessa els arrossars.
      const cx = 140 + R() * 720;
      o += `<path d="M${r1(cx)} ${r1(box.top)} C${r1(cx + 60)} ${r1(box.top + 300)} ${r1(cx - 60)} ${r1(box.bottom - 300)} ${r1(cx + 20)} ${r1(box.bottom)}" stroke="#4aa3c8" stroke-width="18" fill="none"/>`;
      return o;
    },
    pave: '#e2cf9e',
    props: [
      (x, y, R) => E.flamingo(x, y, R() < 0.5) + E.flamingo(x + 18, y + 8, R() < 0.5),
      (x, y, R) => E.barraca(x, y, R() * 20 - 10),
      (x, y, R) => E.reeds(x, y, R),
      (x, y) => E.heron(x, y),
      (x, y, R) => D.boat(x, y, R() * 80 - 40) + E.reeds(x + 20, y + 6, R),
    ],
  },
  // Els ametllers en flor (capítol 21): verd de sembrat de febrer, i els pètals que hi ha deixat el vent.
  ametllers: {
    bases: ['#8fca66', '#98cc6a', '#a3cc70'],
    patches: ['#82bf5b', '#a6d67c'],
    ground(R, box, base) {
      let o = fill(box, base) + patches(R, box, this.patches, Math.round(34 * area(box)), 62);
      // L'herba i els pètals van en un sol camí per color (centenars de brins, dos o tres nodes).
      o += sembrats(R, box, 90, 'l2 -5l2 5', `stroke="${dark(base, 0.24)}" stroke-width="1.2"`);
      for (const c of ['#fbd0de', '#ffffff']) {
        let d = '';
        for (let i = 0; i < 26 * area(box); i++) d += `M${r1(R() * WORLD_W)} ${r1(box.top + R() * (box.bottom - box.top))}q${r1(1 + R())} ${r1(-2 - R())} ${r1(3 + R() * 2)} ${r1(R() - 0.5)}q-1 2 -4 .4z`;
        o += `<path d="${d}" fill="${c}" opacity=".9"/>`;
      }
      return o;
    },
    pave: '#e6d2ac',
    props: [
      (x, y, R) => E.almond(x, y, 1.05 + R() * 0.25, 1 + Math.floor(R() * 40), FLOR_ROSA),
      (x, y, R) => E.almond(x, y, 1 + R() * 0.25, 1 + Math.floor(R() * 40), FLOR_BLANCA),
      (x, y, R) => E.wildflowers(x, y, R),
      (x, y, R) => E.dryWall(x, y, R),
      (x, y, R) => E.corkHive(x, y, R),
      (x, y, R) => E.petalDrift(x, y, R) + D.rock(x + 4, y + 1, 0.6, '#c9bda8'),
    ],
  },
};

/** Un dels quatre colors de les fitxes, a l'atzar. */
const fitxaColor = (R: Rand) => TILE_COLORS[Math.floor(R() * 4)]!;

/** Les decoracions de la història del Remi (`capitols.ts`), una per capítol. */
const KITS: Record<KitId, Prop[]> = {
  // Les peces escampades pel prat, intercalades amb matolls.
  capsa: [
    (x, y, R) => D.box(x, y, R() * 40 - 20),
    (x, y, R) => D.tile(x, y, R() * 80 - 40, TILE_COLORS[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4)) + D.tileBack(x + 16, y + 8, R() * 60),
    (x, y, R) => D.bush(x - 6, y - 4, 1) + D.tile(x + 12, y + 6, R() * 360, TILE_COLORS[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4)),
    (x, y, R) => D.bush(x + 10, y - 6, 0.9) + D.die(x - 6, y + 2, R() * 60, 1 + Math.floor(R() * 6)),
    (x, y, R) => D.bush(x, y, 1.1) + D.tileBack(x - 16, y + 8, R() * 60) + D.tile(x + 16, y + 10, R() * 60 - 30, TILE_COLORS[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4)),
    (x, y, R) => D.bush(x - 10, y, 0.9) + D.bush(x + 10, y + 3, 1),
  ],
  comodins: [
    (x, y) => D.jokerStone(x, y),
    (x, y, R) => E.reeds(x, y, R) + D.rock(x + 13, y + 9, 0.8),
    (x, y, R) => D.tile(x, y, R() * 40 - 20, '#7c3aed', '✦'),
  ],
  escales: [
    (x, y, R) => D.tree(x, y, 1.1) + D.ladder(x + 18, y + 8, R() * 30 - 15),
    (x, y, R) => D.run(x, y, R),
    (x, y, R) => D.pine(x, y, 1.1) + D.tile(x + 16, y + 10, 15, TILE_COLORS[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4)),
  ],
  trios: [
    (x, y, R) => D.houses3(x, y, R),
    (x, y, R) => D.trio(x, y, R),
    (x, y) => D.bunting(x, y),
  ],
  daus: [
    (x, y, R) => D.diceCaravan(x, y, R),
    (x, y, R) => D.diceTower(x, y, R),
    (x, y, R) => D.die(x, y, R() * 90, 1 + Math.floor(R() * 6)) + D.cactus(x + 22, y + 6, 0.8),
  ],
  fitxes: [
    (x, y, R) => D.raft(x, y, R),
    (x, y, R) => D.raft(x, y, R) + D.fish(x + 26, y + 12, R() * 360),
    (x, y, R) => D.tile(x, y, R() * 90 - 45, TILE_COLORS[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4)) + D.buoy(x + 20, y + 8),
  ],
  faristols: [
    (x, y, R) => D.rack(x, y, R),
    (x, y, R) => D.house(x, y, R() * 20 - 10, '#7c2d12') + D.rack(x + 8, y + 26, R),
    (x, y) => D.pine(x, y, 1.1, '#2f5a3a'),
  ],
  llufes: [
    (x, y, R) => D.llufa(x, y, R() * 40 - 20, TILE_COLORS[Math.floor(R() * 4)]!),
    (x, y, R) => D.llufa(x - 10, y, -15, TILE_COLORS[Math.floor(R() * 4)]!) + D.llufa(x + 10, y + 4, 12, TILE_COLORS[Math.floor(R() * 4)]!),
    (x, y) => D.bunting(x, y),
    (x, y, R) => D.stall(x, y, TILE_COLORS[Math.floor(R() * 4)]!),
  ],
  estels: [
    (x, y) => D.shootingStar(x, y),
    (x, y) => D.telescope(x, y),
    (x, y) => D.firefly(x, y) + D.firefly(x + 14, y - 8) + D.lantern(x + 8, y + 12),
  ],
  festa: [
    (x, y) => D.tortell(x, y),
    (x, y, R) => D.crown(x, y, R() * 40 - 20),
    (x, y, R) => D.confetti(x, y, R),
    (x, y, R) => D.trio(x, y, R),
    (x, y, R) => D.gift(x, y, R() * 40 - 20, TILE_COLORS[Math.floor(R() * 4)]!),
  ],
  trineus: [
    (x, y, R) => E.sled(x, y, R() * 60 - 30, TILE_COLORS[Math.floor(R() * 4)]!) + D.tile(x + 2, y - 1, R() * 20 - 10, TILE_COLORS[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4)),
    (x, y, R) => E.skiTracks(x, y, R),
    (x, y, R) => E.tileSnowman(x, y, R),
  ],
  patins: [
    (x, y, R) => E.frozenPond(x, y, R, true) + E.skate(x + 6, y - 2, R() * 60 - 30, TILE_COLORS[Math.floor(R() * 4)]!),
    (x, y, R) => E.frozenPond(x, y, R, true) + D.tile(x - 8, y, R() * 60 - 30, TILE_COLORS[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4)) + D.tile(x + 10, y + 3, R() * 60 - 30, TILE_COLORS[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4)),
    (x, y, R) => E.skate(x, y, R() * 360, '#e63946') + E.skate(x + 10, y + 4, R() * 360, '#2f6fe4'),
  ],
  lava: [
    (x, y, R) => E.lavaStones(x, y, R),
    (x, y) => E.fumarole(x, y),
    (x, y, R) => E.basalt(x, y, R) + D.tile(x + 10, y - 10, R() * 40 - 20, TILE_COLORS[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4)),
  ],
  fars: [
    (x, y, R) => E.lighthouse(x, y, R),
    (x, y, R) => E.sailboat(x, y, R() * 80 - 40, TILE_COLORS[Math.floor(R() * 4)]!),
    (x, y, R) => D.raft(x, y, R),
  ],
  flamencs: [
    (x, y, R) => E.flamingo(x, y, false) + E.flamingo(x + 16, y + 6, true) + E.flamingo(x + 6, y + 16, R() < 0.5),
    (x, y, R) => E.barraca(x, y, R() * 20 - 10) + D.tile(x + 22, y + 12, R() * 40 - 20, TILE_COLORS[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4)),
    (x, y) => E.heron(x, y) + E.heron(x + 14, y + 8),
  ],
  carnaval: [
    (x, y, R) => E.mask(x, y, R() * 40 - 20, TILE_COLORS[Math.floor(R() * 4)]!),
    (x, y, R) => E.streamers(x, y, R) + D.confetti(x + 10, y + 6, R),
    (x, y, R) => D.llufa(x, y, R() * 40 - 20, TILE_COLORS[Math.floor(R() * 4)]!) + E.mask(x + 22, y + 6, 15, '#9b3fd1'),
    (x, y) => D.bunting(x, y),
  ],
  // Les fitxes entre els pètals, i el que ha quedat del Carnestoltes.
  petals: [
    (x, y, R) => E.petalDrift(x, y + 3, R, 24) + D.tile(x, y, R() * 60 - 30, fitxaColor(R), 1 + Math.floor(R() * 9)) + E.petalDrift(x + 3, y + 1, R, 11),
    (x, y, R) => E.almond(x, y, 1.05, 3 + Math.floor(R() * 20), FLOR_BLANCA) + D.ladder(x + 19, y + 9, 12) + E.petalDrift(x + 20, y + 14, R, 9),
    (x, y, R) => D.basket(x, y) + D.tile(x + 18, y + 6, R() * 50 - 25, fitxaColor(R), 1 + Math.floor(R() * 9)) + E.petalDrift(x + 2, y + 12, R, 16),
    (x, y, R) => E.petalDrift(x, y + 4, R, 20) + D.confetti(x, y, R) + E.streamers(x + 8, y + 4, R),
    (x, y, R) => D.bush(x, y, 1, '#5fa04a') + E.mask(x + 1, y - 9, R() * 30 - 15, fitxaColor(R)) + E.petalDrift(x, y + 9, R, 18),
    (x, y, R) => E.dryWall(x, y, R) + D.tileBack(x + 3, y - 9, R() * 40 - 20),
  ],
};

const color = (R: Rand) => TILE_COLORS[Math.floor(R() * 4)]!;
const fitxeta = (x: number, y: number, R: Rand, obre = 50) => D.tile(x, y, R() * obre - obre / 2, color(R), 1 + Math.floor(R() * 9));

/** Les peces que completen els kits fins a sis (gener del 2027). Com les del rebost, no surten abans del seu mes. */
const KITS_GENER: Partial<Record<KitId, Prop[]>> = {
  comodins: [
    (x, y, R) => D.bush(x - 8, y, 1.1) + D.tile(x + 11, y + 6, R() * 40 - 20, '#7c3aed', '✦'),
    (x, y, R) => D.lilyPad(x, y, R) + E.heron(x + 15, y - 1),
    (x, y, R) => D.mushroom(x - 9, y + 2, '#9b3fd1') + D.mushroom(x + 4, y + 7, '#7c3aed') + fitxeta(x + 22, y + 5, R),
  ],
  escales: [
    (x, y, R) => D.bush(x - 10, y + 2, 1.1) + D.ladder(x + 9, y + 2, R() * 24 - 12),
    (x, y, R) => D.run(x, y, R) + D.mushroom(x + 34, y + 8),
    (x, y, R) => D.rock(x - 8, y + 4, 1.1) + D.ladder(x + 11, y + 2, 14) + fitxeta(x + 27, y + 9, R),
  ],
  trios: [
    (x, y, R) => E.planter(x, y, R) + fitxeta(x + 27, y + 6, R),
    (x, y, R) => D.trio(x, y, R) + D.lantern(x + 36, y + 6),
    (x, y, R) => D.stall(x, y, color(R)) + fitxeta(x + 28, y + 9, R),
  ],
  daus: [
    (x, y, R) => D.amphora(x - 9, y) + D.die(x + 12, y + 7, R() * 60, 1 + Math.floor(R() * 6)),
    (x, y, R) => D.rock(x - 8, y + 2, 1.1, '#c98a45') + D.die(x + 13, y + 7, R() * 60, 1 + Math.floor(R() * 6)) + fitxeta(x + 32, y + 9, R),
    (x, y, R) => D.tent(x, y, color(R)) + D.die(x + 30, y + 9, R() * 60, 1 + Math.floor(R() * 6)),
  ],
  fitxes: [
    (x, y, R) => D.boat(x, y, R() * 30 - 15) + fitxeta(x + 1, y - 5, R),
    (x, y, R) => fitxeta(x - 9, y, R) + fitxeta(x + 13, y + 7, R) + D.fish(x + 34, y + 6, 0),
    (x, y, R) => D.barrel(x, y) + fitxeta(x + 21, y + 7, R),
  ],
  faristols: [
    (x, y, R) => D.rack(x, y, R) + D.flag(x + 37, y + 9, color(R)),
    (x, y, R) => D.rock(x - 13, y - 2, 1.2, '#8f9aa8') + fitxeta(x + 10, y + 6, R),
    (x, y, R) => D.pine(x - 13, y, 1.1, '#2f5a3a') + fitxeta(x + 6, y + 9, R) + fitxeta(x + 25, y + 6, R),
  ],
  llufes: [
    (x, y, R) => D.lantern(x - 9, y + 2) + D.llufa(x + 14, y + 4, R() * 30 - 15, color(R)),
    (x, y, R) => D.basket(x - 5, y) + D.llufa(x + 18, y + 6, 14, color(R)),
  ],
  estels: [
    (x, y, R) => D.fire(x, y) + fitxeta(x + 25, y + 7, R),
    (x, y, R) => D.telescope(x, y) + fitxeta(x + 27, y + 10, R),
    (x, y) => D.tent(x, y, '#5b4bd6') + D.firefly(x + 28, y - 10) + D.firefly(x + 34, y + 4),
  ],
  trineus: [
    (x, y, R) => E.snowPine(x - 11, y, 1.1) + E.sled(x + 17, y + 8, 12, color(R)),
    (x, y, R) => D.flag(x - 7, y, color(R)) + D.flag(x + 17, y + 8, color(R)),
    (x, y, R) => D.rock(x - 7, y, 1.1, '#aab6c6') + fitxeta(x + 16, y + 7, R),
  ],
  patins: [
    (x, y, R) => E.snowPine(x - 10, y, 1.1) + E.skate(x + 14, y + 8, R() * 40 - 20, color(R)),
    (x, y, R) => D.lantern(x - 7, y) + E.skate(x + 14, y + 6, R() * 40 - 20, color(R)),
    (x, y, R) => E.frozenPond(x, y, R) + D.flag(x + 3, y + 1, color(R)),
  ],
  lava: [
    (x, y, R) => E.fumarole(x - 9, y) + fitxeta(x + 17, y + 8, R),
    (x, y, R) => D.rock(x - 9, y, 1.2, '#5b4a48') + D.rock(x + 9, y + 6, 0.9, '#6d5a55') + fitxeta(x + 28, y + 8, R),
    (x, y, R) => D.bush(x - 11, y, 1.1, '#5f8f3a') + E.basalt(x + 13, y + 5, R),
  ],
  fars: [
    (x, y, R) => D.buoy(x - 9, y) + E.sailboat(x + 18, y + 5, R() * 30 - 15, color(R)),
    (x, y, R) => E.islet(x, y, R, 1.1) + D.lantern(x, y),
    (x, y, R) => D.boat(x, y, R() * 40 - 20) + D.buoy(x + 25, y + 6),
  ],
  flamencs: [
    (x, y, R) => E.flamingo(x - 7, y, R() < 0.5) + E.reeds(x + 13, y + 6, R),
    (x, y, R) => D.boat(x, y, R() * 30 - 15) + E.reeds(x + 28, y + 6, R),
    (x, y, R) => E.flamingo(x - 7, y, false) + fitxeta(x + 14, y + 9, R),
  ],
  carnaval: [
    (x, y, R) => D.stall(x, y, color(R)) + E.mask(x + 30, y + 8, -12, color(R)),
    (x, y, R) => D.lantern(x - 9, y) + E.streamers(x + 11, y + 6, R),
  ],
};

/** Les peces d'un kit que ja es poden veure el mes `mes`. */
const pecesDelKit = (id: KitId, mes: string): Prop[] => (mes < '2027-01' ? KITS[id] : [...KITS[id], ...(KITS_GENER[id] ?? [])]);

const XMAS_PROPS: Prop[] = [
  (x, y, R) => D.xmasTree(x, y, 1 + R() * 0.4),
  (x, y, R) => D.gift(x, y, R() * 40 - 20, ['#e63946', '#2a9d4f', '#2f6fe4'][Math.floor(R() * 3)]!) + D.gift(x + 14, y + 6, R() * 40, '#9b3fd1'),
  (x, y, R) => D.candyCane(x, y, R() * 60 - 30),
  (x, y) => D.snowman(x, y),
  (x, y, R) => D.xmasLights(x, y, R),
];

/* ---------- El camí de fitxes ---------- */

const ROPE_PAIRS: readonly [string, string][] = [
  ['#e63946', '#ffd23f'],
  ['#2f6fe4', '#ffffff'],
  ['#9b3fd1', '#ff5c8a'],
  ['#2a9d4f', '#ffd23f'],
  ['#f77f00', '#1aa3d6'],
  ['#d63fa8', '#ffffff'],
  ['#0f9b9b', '#ffb703'],
  ['#5b4bd6', '#8ac926'],
];
const XMAS_PAIRS: readonly [string, string][] = [
  ['#e63946', '#ffffff'],
  ['#d62828', '#2a9d4f'],
  ['#ffd23f', '#1f6b3a'],
  ['#ffffff', '#1aa3d6'],
];

export function ropeColors(chapter: number, christmas: boolean): [string, string] {
  const list = christmas ? XMAS_PAIRS : ROPE_PAIRS;
  return list[(chapter - 1) % list.length]!;
}

/** Una fitxa del camí: el color i el número surten d'un atzar fix per pas i posició
 * (la mateixa fitxa als dos costats d'un tall de capítol). */
function pathTile(l: number, i: number): { color: string; n: number } {
  const R = rand(l * 7919 + i * 104729 + 17);
  return { color: TILE_COLORS[Math.floor(R() * 4)]!, n: 1 + Math.floor(R() * 13) };
}

/** El camí és de fitxes del Remigi: fons del color de la fitxa i el número en blanc.
 * El tram que encara no s'ha jugat, amb les mateixes fitxes apagades.
 * Cada interval es dibuixa complet als dos costats d'un tall de capítol. */
function remigiPath(from: number, to: number, current: number, christmas: boolean): string {
  const line = centerline(from, to, 12);
  const d = line.map((p, i) => `${i ? 'L' : 'M'}${r1(p.x)} ${r1(p.y)}`).join('');
  let out = `<path d="${d}" fill="none" stroke="#382441" opacity=".2" stroke-width="25" stroke-linecap="round" transform="translate(2 4)"/>`;
  for (let l = from; l < to; l++) {
    const done = l < current;
    const pair = ropeColors(chapterOf(l + 1), christmas);
    const start = (l - from) * 12;
    const a = line[start]!;
    const b = line[start + 12]!;
    const count = Math.hypot(b.x - a.x, b.y - a.y) > 123 ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const j = start + i * (12 / count);
      const u = line[j]!;
      const v = line[j + 12 / count]!;
      const x = r1((u.x + v.x) / 2);
      const y = r1((u.y + v.y) / 2);
      const angle = r1(Math.atan2(v.x - u.x, u.y - v.y) * 180 / Math.PI);
      const h = Math.round(Math.hypot(v.x - u.x, v.y - u.y)) - 4;
      const t = pathTile(l, i);
      // Les fitxes negres, una mica més clares perquè es llegeixin sobre la terra fosca.
      const face = done ? (t.color === '#27272a' ? '#3f3f46' : t.color) : '#a3a8ba';
      const edge = done ? dark(face, 0.38) : '#7d8195';
      const line2 = done ? dark(pair[i % 2]!, 0.45) : '#666a7d';
      const rect = `x="-10.5" y="${-h / 2}" width="21" height="${h}" rx="4.5"`;
      const size = h > 26 ? 15 : 13;
      out += `<g data-pas="${l}" transform="translate(${x} ${y})"><g transform="translate(1 3.4) rotate(${angle})"><rect ${rect} fill="${edge}" stroke="#2b2340" stroke-width="1.5"/></g>
        <g transform="rotate(${angle})"><rect ${rect} fill="${face}" stroke="${line2}" stroke-width="1.5"/>
        <rect x="-7.5" y="${3 - h / 2}" width="15" height="${h - 6}" rx="3" fill="none" stroke="#fff" stroke-opacity="${done ? 0.28 : 0.35}" stroke-width="1.2"/>
        <text y="${r1(size * 0.36)}" text-anchor="middle" font-size="${size}" font-weight="900" font-family="system-ui,sans-serif" fill="#fff" stroke="${edge}" stroke-width="2.4" paint-order="stroke"${done ? '' : ' fill-opacity=".9"'}>${t.n}</text></g></g>`;
    }
  }
  return out;
}

/* ---------- Un tros de mapa (un capítol) ---------- */

export interface ChapterMap {
  chapter: number;
  top: number;
  bottom: number;
  /** El terra i els objectes (sota la llum de l'hora). */
  ground: string;
  /** Els llums (a sobre; només brillen de nit). */
  lights: string;
  land: Land;
  variant: number;
  /** És el primer capítol d'una terra nova. */
  newLand: boolean;
  /** La caixa de cada objecte (els de l'escena, els de l'atzar i la sortida): cap no en toca cap altre. */
  boxes: readonly Caixa[];
  /** Quines peces s'han posat a l'atzar (`terra:i`, `kit:…`, `nadal:i`, `rebost:id`), per mirar que no es repeteixin. */
  pieces: readonly string[];
  /** Les decoracions de l'escena (`c.maybe`) que s'han provat i les que no hi han cabut enlloc. */
  sceneTried: number;
  sceneLost: number;
}

/** La sortida: als costats de l'arc de triomf, un pícnic o, per Nadal, l'avet gros amb regals. */
function startArt(christmas: boolean): string {
  const { x, y } = { x: MID, y: SPACING * 0.62 };
  if (christmas) {
    return `${D.xmasTree(x - 135, y + 6, 2.3)}${D.gift(x - 104, y + 30, -10, '#e63946')}${D.gift(x - 165, y + 34, 12, '#2f6fe4')}${D.gift(x - 140, y + 42, 4, '#2a9d4f')}${D.snowman(x + 135, y + 18)}${D.candyCane(x + 110, y + 34, 18)}`;
  }
  const o = E.picnicCloth(x - 152, y + 17, -6);
  return `${o}${D.basket(x - 110, y + 30)}${D.tree(x + 140, y + 12, 1.3)}${D.sheep(x + 115, y + 44)}`;
}

/** Els objectes a l'atzar, en 3D: més grans que les peces de les escenes, menys i més separats. */
const PROP_SCALE = 1.45;
const PROP_DENSITY = 0.45;
const PROP_GAP = 62;
const PROP_PATH_GAP = 60;
/** Cap objecte no en trepitja cap altre: el marge mínim entre les caixes de dos objectes. */
const PROP_CLEAR = 6;
/** Ni el camí ni els nivells: la distància mínima de la caixa d'un objecte a la línia del camí. */
const PATH_CLEAR = 32;
/** De tant en tant, dues peces juntes (una de gran i una de petita al costat): més combinacions. */
const GROUP_P = 0.3;
const GROUP_SCALE = 0.72;
/** Quina part dels objectes surt de la decoració de la història, per cada peça que té (fins al 45 %). */
const KIT_SHARE_PER_PIECE = 0.07;
/** Si una decoració de l'escena (`c.maybe`) toca alguna cosa, es prova de moure-la una mica abans de deixar-la. */
const NUDGES: readonly [number, number][] = [
  [0, 0], [14, 0], [-14, 0], [0, 10], [0, -10], [14, 10], [-14, 10], [14, -10], [-14, -10], [26, 0], [-26, 0], [0, 20], [0, -20],
];

/** Una peça amb el seu nom (per comptar les repeticions). */
interface Font {
  id: string;
  draw: Prop;
}
const fonts = (pre: string, list: readonly Prop[]): Font[] => list.map((draw, i) => ({ id: `${pre}:${i}`, draw }));

/**
 * Una bossa de peces: surten barrejades i cap no es repeteix fins que han
 * sortit totes (una que no cap es torna a provar més tard, fins a tres cops).
 */
function bossa(R: Rand, list: readonly Font[]) {
  let b: { f: Font; fails: number }[] = [];
  const omple = () => {
    b = list.map((f) => ({ f, fails: 0 }));
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(R() * (i + 1));
      [b[i], b[j]] = [b[j]!, b[i]!];
    }
  };
  return {
    seguent(): Font {
      if (!b.length) omple();
      return b[0]!.f;
    },
    fet(ok: boolean) {
      const e = b.shift();
      if (e && !ok && ++e.fails < 3) b.push(e);
    },
  };
}
const moveBox = (b: Caixa, dx: number, dy: number): Caixa => ({ x0: b.x0 + dx, y0: b.y0 + dy, x1: b.x1 + dx, y1: b.y1 + dy });

const cache = new Map<string, ChapterMap>();
/** Quina part dels objectes de cada capítol són peces del rebost estrenades el mes d'avui. */
export const NEW_SHARE = 0.25;

/** El tros de mapa d'un capítol: terra, objectes i llums (sense el camí de fitxes, que depèn del progrés). */
/**
 * `mes` (`AAAA-MM`, el d'avui): el mapa del joc el passa perquè tots els
 * capítols portin les peces del rebost fins al mes d'avui, i sobretot les
 * novetats del mes (`NEW_SHARE`). Sense, les del mes del capítol.
 */
export function chapterMap(chapter: number, christmas: boolean, mes?: string): ChapterMap {
  const key = `${chapter}:${christmas ? 'n' : ''}${isLight() ? ':l' : ''}${mes ? `:${mes}` : ''}`;
  const known = cache.get(key);
  if (known) return known;
  // En mode lleuger (mòbils de gama baixa), se'n guarden menys: cada capítol és un SVG gran.
  if (cache.size > (isLight() ? 6 : 40)) cache.clear();
  const { top, bottom } = chapterBounds(chapter);
  const land = landOf(chapter);
  const variant = (chapter - 1) % 3;
  const newLand = chapter > 1;
  const R = rand(chapter * 2654435761 + (christmas ? 17 : 0));
  const art = ART[land.ground];
  const box = { top, bottom };
  // El capítol dels comodins dibuixa la seva pròpia riera; les illetes de la costa, el seu fons marí.
  const propi = chapter === 2 || (chapter === 16 && (mes ?? mesDelCapitol(chapter)) >= '2027-01');
  let o = art.ground(R, box, art.bases[variant]!, variant, propi);

  // El canvi de terra és progressiu: a baix del primer capítol, encara la terra d'abans, amb una vora ondulada.
  const before = chapter > 1 ? landOf(chapter - 1).ground : null;
  if (before && before !== land.ground) {
    const prev = ART[before];
    const prevVariant = (chapter - 2) % 3;
    const edge = bottom - SPACING * 1.4;
    let d = `M0 ${r1(bottom)} V${r1(edge)}`;
    for (let x = 0; x <= WORLD_W; x += 50) d += ` Q${x + 25} ${r1(edge + (R() - 0.5) * 50)} ${x + 50} ${r1(edge + (R() - 0.5) * 20)}`;
    d += ` V${r1(bottom)}Z`;
    o += `<clipPath id="CLIP"><path d="${d}"/></clipPath><g clip-path="url(#CLIP)">${prev.ground(R, { top: edge - 40, bottom }, prev.bases[prevVariant]!, prevVariant)}</g>`;
  }

  // L'escena del capítol, feta a mà (`escenes.ts`): el relleu, per sota de tot; els llocs, abans dels objectes.
  // Cada peça de l'escena es mesura: les principals (`put`) es posen sempre; les de decoració (`maybe`),
  // només si no toquen cap altra peça ni el camí.
  const first = Math.max(0, (chapter - 1) * CHAPTER_LENGTH);
  const last = chapter * CHAPTER_LENGTH + 1;
  const line = centerline(first, last);
  const boxes: Caixa[] = [];
  const put = (svg: string) => {
    const b = svgBox(svg);
    if (b) boxes.push(b);
    return svg;
  };
  let sceneTried = 0;
  let sceneLost = 0;
  const maybe = (svg: string) => {
    sceneTried++;
    const b = svgBox(svg);
    // Si toca alguna cosa, es prova de moure una mica; només es deixa si no cap enlloc (i es compta).
    if (b)
      for (const [dx, dy] of NUDGES) {
        const q = moveBox(b, dx, dy);
        if (boxes.some((p) => boxesTouch(p, q, PROP_CLEAR)) || nearBox(q, line, PATH_CLEAR)) continue;
        boxes.push(q);
        return moure(svg, dx, dy);
      }
    sceneLost++;
    return '';
  };
  // Les peces del rebost que l'escena ha posat a mà: compten com les altres, i l'atzar no les repeteix.
  const triades: string[] = [];
  const sceneFn = SCENES[chapter];
  const scene = sceneFn
    ? sceneFn({
        top,
        bottom,
        R,
        christmas,
        mes: mes ?? mesDelCapitol(chapter),
        y: (f) => bottom - f * (bottom - top),
        pathX: pathXAt,
        beside: (y, d) => {
          const px = pathXAt(y);
          return px > MID ? px - d : px + d;
        },
        k: SCENE_KIT,
        put,
        maybe,
        rebost: (id, x, y, s = PROP_SCALE) => {
          const p = pecaDelRebost(id);
          if (p.des > (mes ?? mesDelCapitol(chapter))) return '';
          const svg = put(bigger(p.draw(r1(x), r1(y), R, variant), r1(x), r1(y), s));
          triades.push(`rebost:${id}`);
          return svg;
        },
      })
    : null;


  // Nadal: neu per tot (l'aigua es glaça a trossos).
  if (christmas) {
    if (land.ground === 'illes' || land.ground === 'mar') {
      for (let i = 0; i < 26 * area(box); i++) {
        const x = R() * WORLD_W;
        const y = top + R() * (bottom - top);
        o += `<path d="M${r1(x - 14)} ${r1(y)} l6 -9 l14 -2 l9 7 l-4 9 l-17 2z" fill="#f4fbff" stroke="#bfe3f5" stroke-width="1.5"/>`;
      }
    } else {
      o += `<rect x="0" y="${r1(top)}" width="${WORLD_W}" height="${r1(bottom - top)}" fill="#f4f8ff" opacity=".67"/>`;
      o += patches(R, box, ['#ffffff', '#eef4fb'], Math.round(60 * area(box)), 50);
    }
  }

  // Un gra fi, independent de l'atzar del decorat i de la posició dels nivells.
  if (!isLight()) {
    const id = 'gra-' + chapter;
    o += `<defs><pattern id="${id}" width="67" height="53" patternUnits="userSpaceOnUse">
      <path d="M3 8l6 -2m23 24l4 1m19 15l6 -2M46 9l2 -1" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".29"/>
      <path d="M14 37l4 1M51 18l3 -1M28 12h1" stroke="#362443" stroke-width="2" stroke-linecap="round" opacity=".12"/>
      </pattern></defs><rect y="${top}" width="1000" height="${bottom - top}" fill="url(#${id})"/>`;
  }
  if (scene) o += scene.ground;

  // Sota els nivells (illes) i sota el camí (empedrat).
  if (art.pave) {
    const d = line.map((p, i) => `${i ? 'L' : 'M'}${r1(p.x)} ${r1(p.y)}`).join('');
    o += `<path d="${d}" stroke="${christmas ? '#eef2f7' : art.pave}" stroke-width="46" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${dark(art.pave, 0.12)}" stroke-width="46" fill="none" stroke-dasharray="3 9" stroke-linecap="round" opacity=".7"/>`;
  }
  if (art.under) for (let l = Math.max(1, first); l <= last; l++) o += art.under(nodePos(l).x, nodePos(l).y, R, l);

  // Els objectes: lluny del camí i dels nivells, més atapeïts a prop del camí.
  const near = (x: number, y: number) => {
    let best = Infinity;
    for (const p of line) best = Math.min(best, Math.hypot(p.x - x, p.y - y));
    return best;
  };
  if (scene) o += scene.landmarks;
  const props: { x: number; y: number; draw: string }[] = [];
  // En 3D (`decorat.ts`): menys objectes, més grans (`PROP_SCALE`), més separats i més lluny del camí,
  // també a mitja alçada (creixen cap amunt).
  const target = Math.round(70 * area(box) * (scene ? scene.props : 1) * PROP_DENSITY);
  // Cap objecte no en trepitja cap altre: es mesura cada dibuix (la caixa que ocupa, `silueta.ts`) i
  // només es posa si no toca cap altre objecte, ni el camí ni els nivells, ni els llocs de l'escena,
  // i si cap sencer dins del capítol (així tampoc no toca els del capítol del costat).
  const start = chapter === 1 ? startArt(christmas) : '';
  const startBox = start ? svgBox(start) : null;
  // Ni damunt dels rius, les rieres, les colades o els canals del terra (i de l'escena).
  const river = bands(o);
  if (startBox) boxes.push(startBox);
  // Les peces, en bosses (cap no es repeteix fins que han sortit totes): les de les terres del capítol i
  // les del rebost (`rebost.ts`, que creix cada mes), les de la història i les de Nadal.
  const pieces: string[] = [...triades];
  // Els peixos i les barques de la riera només van dins dels gorgs de l’escena.
  const soils = chapter === 2 ? land.props.filter(id => id !== 'illes') : land.props;
  const rebost = pecesDelCapitol(chapter, soils, mes).filter((p) => !triades.includes(`rebost:${p.id}`));
  const landList = [...soils.flatMap((id) => fonts(id, ART[id].props)), ...rebost.map((p) => ({ id: `rebost:${p.id}`, draw: p.draw }))];
  const landBag = bossa(R, landList);
  // Les peces que estrena el mes d'avui surten més sovint: així es veu que el mapa està al dia.
  const fresh = mes ? rebost.filter((p) => p.des === mes).map((p) => ({ id: `rebost:${p.id}`, draw: p.draw })) : [];
  const freshBag = fresh.length ? bossa(R, fresh) : null;
  const pairBag = bossa(R, landList);
  const kit = land.kit ? pecesDelKit(land.kit, mes ?? mesDelCapitol(chapter)) : [];
  const kitBag = kit.length ? bossa(R, fonts(`kit:${land.kit}`, kit)) : null;
  const xmasBag = bossa(R, fonts('nadal', XMAS_PROPS));
  const kitShare = Math.min(0.45, KIT_SHARE_PER_PIECE * kit.length);
  for (let tries = 0; props.length < target && tries < target * 8; tries++) {
    // La meitat, a la franja del mig (la que es veu al mòbil).
    const x = tries % 2 ? MID - 190 + R() * 380 : 20 + R() * (WORLD_W - 40);
    const y = top + 20 + R() * (bottom - top - 40);
    const dist = near(x, y);
    if (dist < PROP_PATH_GAP || dist > 420) continue;
    if (chapter === 1 && y > -SPACING * 0.4) continue;
    if (props.some((p) => Math.hypot(p.x - x, p.y - y) < PROP_GAP)) continue;
    if (scene?.keep.some((q) => Math.hypot(q.x - x, q.y - y) < q.r)) continue;
    // Abans de dibuixar-lo, una caixa mínima (la que ocupa qualsevol objecte): si ja toca alguna cosa, ni el dibuixa.
    const min = { x0: x - 16, y0: y - 22, x1: x + 16, y1: y + 8 };
    if (boxes.some((q) => boxesTouch(q, min, PROP_CLEAR)) || nearBox(min, river) || nearBox(min, line, PATH_CLEAR)) continue;
    const xmas = christmas && R() < 0.42;
    // La decoració de la història, fins a gairebé la meitat dels objectes (menys si té poques peces, perquè no es repeteixin).
    const bag = xmas ? xmasBag : kitBag && R() < kitShare ? kitBag : freshBag && R() < NEW_SHARE ? freshBag : landBag;
    const f = bag.seguent();
    const ids = [f.id];
    const X = r1(x);
    const Y = r1(y);
    let one = f.draw(X, Y, R, variant);
    // De tant en tant, una parella: una altra peça de la terra, més petita, al costat (sense tocar-se).
    if (bag === landBag && R() < GROUP_P) {
      const g = pairBag.seguent();
      const mb = g.id !== f.id ? svgBox(one) : null;
      const comp = mb ? bigger(g.draw(X, Y, R, variant), X, Y, GROUP_SCALE) : '';
      const cb = comp ? svgBox(comp) : null;
      if (mb && cb) {
        const dx = R() < 0.5 ? mb.x1 - cb.x0 + 4 : mb.x0 - cb.x1 - 4;
        one += moure(comp, dx, mb.y1 - cb.y1 + 3);
        ids.push(g.id);
      }
      pairBag.fet(ids.length > 1);
    }
    const draw = bigger(one, X, Y, PROP_SCALE);
    const b = svgBox(draw);
    const ok =
      !!b &&
      b.y0 >= top + 4 &&
      b.y1 <= bottom - 4 &&
      !boxes.some((q) => boxesTouch(q, b, PROP_CLEAR)) &&
      !nearBox(b, line, PATH_CLEAR) &&
      !(scene && nearBox(b, scene.keep)) &&
      !nearBox(b, river);
    bag.fet(ok);
    if (!ok) continue;
    props.push({ x, y, draw });
    pieces.push(...ids);
    boxes.push(b!);
  }
  for (const p of props.sort((a, b) => a.y - b.y)) o += p.draw;
  o += start;

  // Els llums, a part.
  const lights = (o.match(/<circle class="llum"[^>]*\/>/g) ?? []).join('');
  o = o.replace(/<circle class="llum"[^>]*\/>/g, '');
  const id = `rc-cami-${chapter}`;
  const result: ChapterMap = {
    chapter,
    top,
    bottom,
    ground: o.replace(/CLIP/g, `${id}-clip`),
    lights: lights.replace(/GLOW/g, `${id}-glow`),
    land,
    variant,
    newLand,
    boxes,
    pieces,
    sceneTried,
    sceneLost,
  };
  cache.set(key, result);
  return result;
}

/** El camí de fitxes d'un capítol, segons fins on s'ha arribat (`current`, el nivell que toca). */
export function chapterRope(chapter: number, current: number, christmas: boolean): string {
  const first = Math.max(0, (chapter - 1) * CHAPTER_LENGTH);
  return remigiPath(first, chapter * CHAPTER_LENGTH + 1, current, christmas);
}

/** El degradat dels llums (cada tros de mapa té el seu, amb un id propi). */
export const glowDefs = (chapter: number) =>
  `<radialGradient id="rc-cami-${chapter}-glow"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".95"/><stop offset=".45" stop-color="#ffcf6a" stop-opacity=".45"/><stop offset="1" stop-color="#ffcf6a" stop-opacity="0"/></radialGradient>`;

/* ---------- La llum segons l'hora ---------- */

export interface Light {
  /** El color que tenyeix el mapa (es multiplica) i quant. */
  tint: string;
  amount: number;
  /** Com de fosc és (0, dia; 1, nit): els llums brillen tant com això. */
  night: number;
  name: string;
}

const KEYS: [number, string, number, number, string][] = [
  [0, '#1f2a66', 0.6, 1, 'nit'],
  [6, '#1f2a66', 0.55, 1, 'nit'],
  [7.5, '#ffb3a0', 0.24, 0.3, 'alba'],
  [9.5, '#fff2c4', 0.1, 0, 'matí'],
  [13, '#ffffff', 0, 0, 'migdia'],
  [16.5, '#ffc77a', 0.18, 0, 'tarda'],
  [18.3, '#ff8a5c', 0.34, 0.45, 'posta'],
  [20, '#2c2f78', 0.52, 0.9, 'vespre'],
  [21.5, '#1f2a66', 0.6, 1, 'nit'],
  [24, '#1f2a66', 0.6, 1, 'nit'],
];

/** La llum d'una hora del dia (de 0 a 24), fosa entre les hores de referència. */
export function lightAt(hours: number): Light {
  const h = ((hours % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1]![0] <= h) i++;
  const [h0, c0, a0, n0, name0] = KEYS[i]!;
  const [h1, c1, a1, n1, name1] = KEYS[i + 1]!;
  const t = (h - h0) / (h1 - h0 || 1);
  return { tint: mix(c0, c1, t), amount: a0 + (a1 - a0) * t, night: n0 + (n1 - n0) * t, name: t < 0.5 ? name0 : name1 };
}
