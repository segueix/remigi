/**
 * El camí dels nivells de RemiCrack: un mapa vist des de dalt, infinit, que
 * puja nivell a nivell. Tot és pur i reproduïble (el mateix nivell fa sempre
 * el mateix tros de mapa) i es dibuixa en SVG, per trams de 10 nivells (un
 * capítol).
 *
 * - **Capítols**: un cada 15 nivells, amb el seu títol (`capitols.ts`): el
 *   terra (prat, taula de joc, arxipèlag, bosc, poble, desert, cims,
 *   vinyes, Pirineu nevat, volcans, mar amb illetes o delta), els objectes
 *   d'una o dues terres i, als de la història del Remi,
 *   la seva decoració (`KITS`: la capsa, els comodins, les escales…). Quan
 *   canvia el terra, el capítol comença amb una franja del d'abans: el canvi és
 *   progressiu.
 * - **Nadal**: tot el desembre, el mapa és nevat i hi surten avets guarnits,
 *   regals, bastons de caramel i ninots de neu, sense deixar de canviar de
 *   terra.
 * - **La trena**: el camí és una trena de dos fils de colors que canvien a
 *   cada capítol. Els trams que encara no s'han jugat, apagats.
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
import { CAPSA_3D, DENSITAT_3D, DIST_CAMI_3D, PRAT_3D, SEPARACIO_3D, defs3D, estil3D, type Estil3D } from './objectes3d';

export const SPACING = 96;
export const WORLD_W = 1000;
export const MID = WORLD_W / 2;
/** Sota el nivell 1 hi ha la sortida. */
export const START_PAD = SPACING * 2.9;
/** On neix la trena: la línia de sortida, a la base de l'arc de triomf. */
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
  // La sortida: la trena neix a la línia de sortida, a dins de l'arc de triomf.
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

export type LandId = 'prat' | 'taula' | 'illes' | 'bosc' | 'poble' | 'desert' | 'cims' | 'vinya' | 'pirineu' | 'volca' | 'mar' | 'delta';
/** Totes les terres (els terres del camí). */
export const LAND_ORDER: readonly LandId[] = ['prat', 'taula', 'illes', 'bosc', 'poble', 'desert', 'cims', 'vinya', 'pirineu', 'volca', 'mar', 'delta'];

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

/* ---------- Les peces del decorat (des de dalt) ---------- */

/** Els llums porten `class="llum"`: van a la capa de sobre i només brillen de nit. */
const glow = (x: number, y: number, r: number) => `<circle class="llum" cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="url(#GLOW)"/>`;

/** Els quatre colors de les fitxes del Remigi. */
const TILE_COLORS = ['#e11d48', '#2563eb', '#f59e0b', '#27272a'] as const;

const D = {
  tree(x: number, y: number, s: number, c = '#3f8f3a') {
    return `<ellipse cx="${r1(x + 5 * s)}" cy="${r1(y + 7 * s)}" rx="${r1(17 * s)}" ry="${r1(13 * s)}" fill="rgba(0,0,0,.22)"/>${[
      [0, 0, 14],
      [-8, 4, 10],
      [8, 5, 10],
      [2, -7, 9],
    ]
      .map(([dx, dy, r]) => `<circle cx="${r1(x + dx! * s)}" cy="${r1(y + dy! * s)}" r="${r1(r! * s)}" fill="${c}"/>`)
      .join('')}<circle cx="${r1(x - 4 * s)}" cy="${r1(y - 4 * s)}" r="${r1(6 * s)}" fill="${light(c, 0.25)}"/>`;
  },
  pine(x: number, y: number, s: number, c = '#2f6a3a') {
    let o = `<ellipse cx="${r1(x + 5 * s)}" cy="${r1(y + 6 * s)}" rx="${r1(14 * s)}" ry="${r1(11 * s)}" fill="rgba(0,0,0,.25)"/>`;
    for (let k = 3; k > 0; k--)
      o += `<polygon points="${[0, 1, 2, 3, 4, 5, 6, 7]
        .map((i) => {
          const a = (i / 8) * Math.PI * 2;
          const rr = (i % 2 ? 0.6 : 1) * k * 4.5 * s;
          return `${r1(x + Math.cos(a) * rr)},${r1(y + Math.sin(a) * rr)}`;
        })
        .join(' ')}" fill="${light(c, (3 - k) * 0.12)}"/>`;
    return o;
  },
  bush(x: number, y: number, s: number, c = '#4ea24a') {
    return `<ellipse cx="${x + 3}" cy="${y + 4}" rx="${r1(11 * s)}" ry="${r1(7 * s)}" fill="rgba(0,0,0,.2)"/><circle cx="${r1(x - 5 * s)}" cy="${y}" r="${r1(6 * s)}" fill="${c}"/><circle cx="${r1(x + 4 * s)}" cy="${y - 1}" r="${r1(7 * s)}" fill="${c}"/><circle cx="${r1(x + 5 * s)}" cy="${r1(y - 3 * s)}" r="1.6" fill="#ff5c8a"/><circle cx="${r1(x - 5 * s)}" cy="${y + 1}" r="1.6" fill="#ffd23f"/>`;
  },
  rock(x: number, y: number, s: number, c = '#9aa1ab') {
    return `<ellipse cx="${x + 2}" cy="${y + 3}" rx="${r1(9 * s)}" ry="${r1(6 * s)}" fill="rgba(0,0,0,.22)"/><path d="M${r1(x - 8 * s)} ${y + 2} q${r1(2 * s)} ${r1(-9 * s)} ${r1(9 * s)} ${r1(-8 * s)} q${r1(8 * s)} 0 ${r1(8 * s)} ${r1(7 * s)} q${r1(-2 * s)} ${r1(5 * s)} ${r1(-9 * s)} ${r1(5 * s)} q${r1(-6 * s)} 0 ${r1(-8 * s)} ${r1(-4 * s)}z" fill="${c}"/><path d="M${r1(x - 4 * s)} ${y - 3} q4 -3 8 -1" stroke="${light(c, 0.35)}" stroke-width="2" fill="none"/>`;
  },
  flowers(x: number, y: number, R: Rand) {
    let o = '';
    for (let i = 0; i < 5; i++) {
      const fx = x + (R() - 0.5) * 22;
      const fy = y + (R() - 0.5) * 14;
      const c = ['#ff5c8a', '#ffd23f', '#ffffff', '#9b7bff'][Math.floor(R() * 4)];
      o += `<circle cx="${r1(fx)}" cy="${r1(fy)}" r="2.4" fill="${c}"/><circle cx="${r1(fx)}" cy="${r1(fy)}" r=".9" fill="#f77f00"/>`;
    }
    return o;
  },
  sheep(x: number, y: number) {
    return `<ellipse cx="${x + 2}" cy="${y + 3}" rx="9" ry="6" fill="rgba(0,0,0,.2)"/><ellipse cx="${x}" cy="${y}" rx="9" ry="6.5" fill="#fff"/><circle cx="${x - 4}" cy="${y - 2}" r="3" fill="#f2f2f2"/><ellipse cx="${x + 9}" cy="${y}" rx="3.5" ry="3" fill="#2a2a2a"/>`;
  },
  palm(x: number, y: number, s: number) {
    let o = `<ellipse cx="${x + 6}" cy="${y + 6}" rx="${r1(16 * s)}" ry="${r1(10 * s)}" fill="rgba(0,0,0,.22)"/>`;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      o += `<path d="M${x} ${y} q${r1(Math.cos(a + 0.4) * 10 * s)} ${r1(Math.sin(a + 0.4) * 10 * s)} ${r1(Math.cos(a) * 17 * s)} ${r1(Math.sin(a) * 17 * s)}" stroke="#3f9a3a" stroke-width="${r1(5 * s)}" stroke-linecap="round" fill="none"/>`;
    }
    return `${o}<circle cx="${x}" cy="${y}" r="${r1(3.5 * s)}" fill="#7a4a2a"/>`;
  },
  umbrella(x: number, y: number, c1 = '#ff5c8a', c2 = '#fff') {
    let o = `<ellipse cx="${x + 5}" cy="${y + 5}" rx="13" ry="10" fill="rgba(0,0,0,.2)"/>`;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const b = ((i + 1) / 8) * Math.PI * 2;
      o += `<path d="M${x} ${y} L${r1(x + Math.cos(a) * 13)} ${r1(y + Math.sin(a) * 13)} L${r1(x + Math.cos(b) * 13)} ${r1(y + Math.sin(b) * 13)}Z" fill="${i % 2 ? c1 : c2}"/>`;
    }
    return o;
  },
  die(x: number, y: number, rot: number, face: number) {
    const pips: Record<number, number[][]> = {
      1: [[0, 0]],
      2: [[-1, -1], [1, 1]],
      3: [[-1, -1], [0, 0], [1, 1]],
      4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
      5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
      6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
    };
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><rect x="-9" y="-7" width="18" height="18" rx="4" fill="rgba(0,0,0,.25)"/><rect x="-9" y="-9" width="18" height="18" rx="4" fill="#fff" stroke="#d6d0e6"/>${pips[face]!
      .map(([a, b]) => `<circle cx="${a! * 4.5}" cy="${b! * 4.5}" r="1.8" fill="#2a1d4a"/>`)
      .join('')}</g>`;
  },
  tileBack(x: number, y: number, rot: number) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><rect x="-10" y="-11" width="20" height="26" rx="4" fill="rgba(0,0,0,.25)"/><rect x="-11" y="-14" width="20" height="26" rx="4" fill="#f2e8cf" stroke="#cbb88a"/><rect x="-7" y="-10" width="12" height="18" rx="2" fill="none" stroke="#d9c7a3" stroke-width="1.2"/><circle cx="-1" cy="-1" r="2.2" fill="#d9c7a3"/></g>`;
  },
  card(x: number, y: number, rot: number, suit: string) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><rect x="-10" y="-13" width="22" height="30" rx="3" fill="rgba(0,0,0,.22)"/><rect x="-11" y="-15" width="22" height="30" rx="3" fill="#fff" stroke="#ddd"/><text x="0" y="5" text-anchor="middle" font-size="14" fill="${suit === '♥' || suit === '♦' ? '#e63946' : '#222'}">${suit}</text></g>`;
  },
  cup(x: number, y: number) {
    return `<ellipse cx="${x + 3}" cy="${y + 4}" rx="16" ry="14" fill="rgba(0,0,0,.2)"/><circle cx="${x}" cy="${y}" r="15" fill="#fff" stroke="#e4dccb"/><circle cx="${x}" cy="${y}" r="9" fill="#6b3a1a"/><circle cx="${x - 3}" cy="${y - 3}" r="2" fill="#a0683a"/><path d="M${x + 9} ${y - 3} q8 0 8 3 q0 3 -8 3" fill="none" stroke="#fff" stroke-width="3"/>`;
  },
  chip(x: number, y: number, c: string) {
    return `<circle cx="${x + 1}" cy="${y + 2}" r="7" fill="rgba(0,0,0,.25)"/><circle cx="${x}" cy="${y}" r="7" fill="${c}"/><circle cx="${x}" cy="${y}" r="4.5" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="2 2"/>`;
  },
  pencil(x: number, y: number, rot: number) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><rect x="-22" y="-2" width="40" height="6" fill="rgba(0,0,0,.2)"/><rect x="-22" y="-3" width="36" height="6" fill="#ffd23f"/><path d="M14 -3 l8 3 l-8 3z" fill="#f2d2a0"/><rect x="-26" y="-3" width="4" height="6" fill="#ff8fa3"/></g>`;
  },
  note(x: number, y: number, rot: number) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><rect x="-16" y="-18" width="34" height="40" fill="rgba(0,0,0,.18)"/><rect x="-18" y="-20" width="34" height="40" fill="#fffbe6"/>${[0, 1, 2, 3, 4]
      .map((i) => `<path d="M-14 ${-12 + i * 7} h26" stroke="#9fc5e8" stroke-width=".8"/>`)
      .join('')}</g>`;
  },
  lantern(x: number, y: number) {
    return `${glow(x, y, 22)}<rect x="${x - 1.2}" y="${y}" width="2.4" height="12" fill="#3a2a1a"/><rect x="${x - 4}" y="${y - 6}" width="8" height="8" rx="2" fill="#ffd27a" stroke="#3a2a1a" stroke-width="1.2"/>`;
  },
  mushroom(x: number, y: number, c = '#e63946') {
    return `<ellipse cx="${x + 2}" cy="${y + 3}" rx="7" ry="5" fill="rgba(0,0,0,.2)"/><circle cx="${x}" cy="${y}" r="6" fill="${c}"/><circle cx="${x - 2}" cy="${y - 2}" r="1.4" fill="#fff"/><circle cx="${x + 2.5}" cy="${y + 1}" r="1.2" fill="#fff"/>`;
  },
  firefly(x: number, y: number) {
    return `${glow(x, y, 8)}<circle cx="${x}" cy="${y}" r="1.3" fill="#fff8b0"/>`;
  },
  house(x: number, y: number, rot: number, roof: string) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><rect x="-13" y="-8" width="32" height="24" fill="rgba(0,0,0,.28)"/><rect x="-16" y="-12" width="32" height="24" rx="1.5" fill="${light(roof, 0.12)}"/><rect x="-16" y="0" width="32" height="12" rx="1.5" fill="${dark(roof, 0.2)}"/>${[-12, -6, 0, 6, 12]
      .map((dx) => `<path d="M${dx} -12 v24" stroke="${dark(roof, 0.3)}" stroke-width=".7" opacity=".6"/>`)
      .join('')}<path d="M-16 0 h32" stroke="${dark(roof, 0.45)}" stroke-width="1.6"/><rect x="8" y="-9" width="5" height="6" fill="#7a7a7a"/></g>${glow(x - 18, y + 4, 12)}`;
  },
  stall(x: number, y: number, c: string) {
    let o = `<rect x="${x - 12}" y="${y - 6}" width="26" height="16" fill="rgba(0,0,0,.22)"/>`;
    for (let i = 0; i < 6; i++) o += `<rect x="${r1(x - 13 + i * 4.3)}" y="${y - 9}" width="4.3" height="16" fill="${i % 2 ? c : '#fff'}"/>`;
    return o;
  },
  boat(x: number, y: number, rot: number) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><path d="M-12 0 q12 -10 24 0 q-12 10 -24 0z" fill="rgba(0,0,0,.2)" transform="translate(2 3)"/><path d="M-12 0 q12 -10 24 0 q-12 10 -24 0z" fill="#c98a45" stroke="#7a4a2a" stroke-width="1.2"/><path d="M0 -3 L9 0 L0 3z" fill="#fff"/></g>`;
  },
  buoy(x: number, y: number) {
    return `<circle cx="${x}" cy="${y}" r="5" fill="#fff"/><path d="M${x - 5} ${y} a5 5 0 0 1 10 0z" fill="#e63946"/><circle cx="${x}" cy="${y}" r="7" fill="none" stroke="rgba(255,255,255,.6)"/>${glow(x, y, 10)}`;
  },
  fish(x: number, y: number, rot: number) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})" opacity=".35"><ellipse cx="0" cy="0" rx="6" ry="2.6" fill="#08324a"/><path d="M5 0 l5 -3 v6z" fill="#08324a"/></g>`;
  },
  cactus(x: number, y: number, s: number) {
    let o = `<ellipse cx="${x + 4}" cy="${y + 5}" rx="${r1(11 * s)}" ry="${r1(8 * s)}" fill="rgba(0,0,0,.22)"/>`;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      o += `<ellipse cx="${r1(x + Math.cos(a) * 5 * s)}" cy="${r1(y + Math.sin(a) * 5 * s)}" rx="${r1(5 * s)}" ry="${r1(3 * s)}" transform="rotate(${r1((a * 180) / Math.PI)} ${r1(x + Math.cos(a) * 5 * s)} ${r1(y + Math.sin(a) * 5 * s)})" fill="#3f9a5a"/>`;
    }
    return `${o}<circle cx="${x}" cy="${y}" r="${r1(4 * s)}" fill="#57b46f"/><circle cx="${x}" cy="${y}" r="1.6" fill="#ff5c8a"/>`;
  },
  oasis(x: number, y: number) {
    return `<ellipse cx="${x}" cy="${y}" rx="26" ry="15" fill="#6fbf4f"/><ellipse cx="${x}" cy="${y}" rx="19" ry="10" fill="#2fb3d9"/><path d="M${x - 10} ${y - 2} q6 -3 12 0" stroke="#fff" stroke-width="1.4" fill="none" opacity=".7"/>${D.palm(x + 20, y - 10, 0.7)}`;
  },
  amphora(x: number, y: number) {
    return `<ellipse cx="${x + 2}" cy="${y + 3}" rx="7" ry="6" fill="rgba(0,0,0,.2)"/><circle cx="${x}" cy="${y}" r="6.5" fill="#c2410c"/><circle cx="${x}" cy="${y}" r="3" fill="#7a2a08"/><circle cx="${x}" cy="${y}" r="6.5" fill="none" stroke="#f4b36a" stroke-width="1" stroke-dasharray="3 2"/>`;
  },
  tent(x: number, y: number, c = '#e9a800') {
    return `<path d="M${x - 18} ${y + 12} L${x} ${y - 14} L${x + 18} ${y + 12}Z" fill="rgba(0,0,0,.25)" transform="translate(3 3)"/><path d="M${x - 18} ${y + 12} L${x} ${y - 14} L${x + 18} ${y + 12}Z" fill="${c}"/><path d="M${x} ${y - 14} L${x + 18} ${y + 12} L${x} ${y + 12}Z" fill="${dark(c, 0.18)}"/>`;
  },
  fire(x: number, y: number) {
    return `${glow(x, y, 40)}${[0, 1, 2, 3, 4, 5]
      .map((i) => `<rect x="${x - 12}" y="${y - 2}" width="24" height="4" rx="2" fill="#6b3a1a" transform="rotate(${i * 60} ${x} ${y})"/>`)
      .join('')}<circle cx="${x}" cy="${y}" r="7" fill="#ff7b00"/><circle cx="${x}" cy="${y}" r="4" fill="#ffd23f"/>`;
  },
  lake(x: number, y: number, R: Rand) {
    const w = 30 + R() * 26;
    return `<ellipse cx="${x}" cy="${y}" rx="${r1(w + 4)}" ry="${r1(w * 0.5 + 4)}" fill="#c9d6e2"/><ellipse cx="${x}" cy="${y}" rx="${r1(w)}" ry="${r1(w * 0.5)}" fill="#5ab0d8"/><path d="M${r1(x - w * 0.5)} ${y} q${r1(w * 0.3)} -3 ${r1(w * 0.6)} 0" stroke="#fff" stroke-width="1.5" fill="none" opacity=".6"/>`;
  },
  /* La història del Remi. */
  /** Una fitxa del Remigi de cara: el color i el número (o el ✦ del comodí). */
  tile(x: number, y: number, rot: number, c: string, label: string | number) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><rect x="-8" y="-9" width="18" height="23" rx="3.5" fill="rgba(0,0,0,.25)"/><rect x="-9" y="-12" width="18" height="23" rx="3.5" fill="${c}" stroke="${dark(c, 0.35)}" stroke-width="1.2"/><path d="M-6 9 h12" stroke="${dark(c, 0.35)}" stroke-width="2"/><text x="0" y="4" text-anchor="middle" font-size="13" font-weight="900" font-family="system-ui,sans-serif" fill="#fff">${label}</text></g>`;
  },
  /** La capsa del joc, oberta, amb la tapa al costat. */
  box(x: number, y: number, rot: number) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><rect x="-17" y="-11" width="38" height="28" rx="3" fill="rgba(0,0,0,.25)"/><rect x="-20" y="-14" width="38" height="28" rx="3" fill="#7c3aed" stroke="#4c1d95" stroke-width="1.5"/><rect x="-16" y="-10" width="30" height="20" rx="2" fill="#2e1065"/>${[0, 1, 2, 3]
      .map((i) => `<rect x="${-14 + i * 7}" y="-8" width="5.5" height="7.5" rx="1" fill="${TILE_COLORS[i]}"/><rect x="${-14 + i * 7}" y="1" width="5.5" height="7.5" rx="1" fill="${TILE_COLORS[(i + 2) % 4]}"/>`)
      .join('')}<rect x="22" y="-16" width="24" height="18" rx="3" fill="#8b5cf6" stroke="#4c1d95" stroke-width="1.2" transform="rotate(18 34 -7)"/><text x="34" y="-3" text-anchor="middle" font-size="10" font-weight="900" fill="#fde68a" transform="rotate(18 34 -7)">R</text></g>`;
  },
  /** Un comodí de pedra a la riera: els quatre colors i l'estrella blanca. */
  jokerStone(x: number, y: number) {
    return `<ellipse cx="${x + 2}" cy="${y + 3}" rx="13" ry="11" fill="rgba(0,0,0,.2)"/><g transform="translate(${x} ${y}) rotate(45)"><rect x="-10" y="-10" width="10" height="10" fill="#e11d48"/><rect x="0" y="-10" width="10" height="10" fill="#2563eb"/><rect x="-10" y="0" width="10" height="10" fill="#f59e0b"/><rect x="0" y="0" width="10" height="10" fill="#27272a"/><rect x="-10" y="-10" width="20" height="20" rx="3" fill="none" stroke="#fff" stroke-width="2"/></g><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" fill="#fff" font-weight="900">✦</text>`;
  },
  lilyPad(x: number, y: number, R: Rand) {
    return `<path d="M${x} ${y} L${x + 9} ${y - 4} A10 10 0 1 0 ${x + 9} ${y + 4}Z" fill="#4f9a3a" stroke="#2f6a23"/>${R() < 0.4 ? `<circle cx="${x - 3}" cy="${y - 1}" r="2.6" fill="#ff8fb3"/>` : ''}`;
  },
  /** Una escala de fusta recolzada en un arbre, amb una escala de fitxes (1, 2, 3) al costat. */
  ladder(x: number, y: number, rot: number) {
    let o = `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><path d="M-6 -20 V20 M6 -20 V20" stroke="rgba(0,0,0,.25)" stroke-width="3" transform="translate(2 2)"/><path d="M-6 -20 V20 M6 -20 V20" stroke="#8a5a2b" stroke-width="3" stroke-linecap="round"/>`;
    for (let k = -15; k <= 15; k += 7.5) o += `<path d="M-6 ${k} H6" stroke="#b07a40" stroke-width="2.2"/>`;
    return `${o}</g>`;
  },
  run(x: number, y: number, R: Rand) {
    const c = TILE_COLORS[Math.floor(R() * 4)]!;
    const n = 1 + Math.floor(R() * 2);
    const rot = R() * 30 - 15;
    return D.tile(x - 20, y + 4, rot, c, n) + D.tile(x, y, rot, c, n + 1) + D.tile(x + 20, y - 4, rot, c, n + 2);
  },
  trio(x: number, y: number, R: Rand) {
    const n = 1 + Math.floor(R() * 4);
    const skip = Math.floor(R() * 4);
    const cs = TILE_COLORS.filter((_, i) => i !== skip);
    return D.tile(x - 20, y, -10, cs[0]!, n) + D.tile(x, y - 3, 0, cs[1]!, n) + D.tile(x + 20, y, 10, cs[2]!, n);
  },
  /** Tres cases seguides, de tres colors: el poble dels trios. */
  houses3(x: number, y: number, R: Rand) {
    const skip = Math.floor(R() * 4);
    const cs = TILE_COLORS.filter((_, i) => i !== skip);
    return D.house(x - 36, y, 0, cs[0]!) + D.house(x, y, 0, cs[1]!) + D.house(x + 36, y, 0, cs[2]!);
  },
  /** Una garlanda de banderetes dels quatre colors. */
  bunting(x: number, y: number) {
    let o = `<path d="M${x - 40} ${y} Q${x} ${y + 14} ${x + 40} ${y}" stroke="#5a3a1a" stroke-width="1.2" fill="none"/>`;
    for (let i = 0; i < 7; i++) {
      const bx = x - 34 + i * 11.3;
      const by = y + 14 * (1 - ((bx - x) / 40) ** 2) * 0.95;
      o += `<path d="M${r1(bx - 4)} ${r1(by)} h8 l-4 8z" fill="${TILE_COLORS[i % 4]}"/>`;
    }
    return o;
  },
  /** Una caravana de daus que travessa les dunes. */
  diceCaravan(x: number, y: number, R: Rand) {
    let o = '';
    for (let i = 0; i < 3; i++) o += D.die(x - 22 + i * 22, y + (i % 2) * 6, R() * 40 - 20, 1 + Math.floor(R() * 6));
    return o;
  },
  diceTower(x: number, y: number, R: Rand) {
    return D.die(x, y + 8, 10, 1 + Math.floor(R() * 6)) + D.die(x + 3, y - 2, -12, 1 + Math.floor(R() * 6)) + D.die(x + 1, y - 12, 25, 1 + Math.floor(R() * 6));
  },
  /** Un rai amb una fitxa perduda a sobre. */
  raft(x: number, y: number, R: Rand) {
    const rot = R() * 60 - 30;
    let o = `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><rect x="-15" y="-11" width="34" height="26" rx="3" fill="rgba(0,0,0,.2)"/>`;
    for (let i = 0; i < 5; i++) o += `<rect x="${-17 + i * 6.8}" y="-14" width="6.4" height="26" rx="2" fill="${i % 2 ? '#c98a45' : '#b07a40'}"/>`;
    o += `<path d="M-17 -6 h34 M-17 6 h34" stroke="#6b4423" stroke-width="1.4"/></g>`;
    return o + D.tile(x, y - 2, rot, TILE_COLORS[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4));
  },
  /** Un faristol de fusta amb tres fitxes. */
  rack(x: number, y: number, R: Rand) {
    const rot = R() * 30 - 15;
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><rect x="-27" y="4" width="58" height="12" rx="3" fill="rgba(0,0,0,.25)"/><rect x="-30" y="0" width="60" height="13" rx="3" fill="#a16207" stroke="#713f12" stroke-width="1.4"/><path d="M-28 4 h56" stroke="#ca8a04" stroke-width="1.5"/></g>${[-18, 0, 18]
      .map((dx, i) => D.tile(x + dx, y - 7, rot, TILE_COLORS[(i + Math.floor(R() * 4)) % 4]!, 1 + Math.floor(R() * 4)))
      .join('')}`;
  },
  /** Una llufa de paper retallat (els Innocents). */
  llufa(x: number, y: number, rot: number, c: string) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><path d="M0 -13 a4 4 0 1 1 0.1 0 M-3 -6 L-9 -2 L-8 0 L-3 -3 L-4 6 L-7 13 L-4 14 L0 7 L4 14 L7 13 L4 6 L3 -3 L8 0 L9 -2 L3 -6Z" fill="rgba(0,0,0,.22)" transform="translate(2 2)"/><circle cx="0" cy="-12" r="4" fill="${c}" stroke="${dark(c, 0.35)}"/><path d="M-3 -7 L-10 -3 L-9 -1 L-3 -4 L-4 6 L-7 13 L-4 14 L0 7 L4 14 L7 13 L4 6 L3 -4 L9 -1 L10 -3 L3 -7Z" fill="${c}" stroke="${dark(c, 0.35)}" stroke-linejoin="round"/><path d="M-1 -16 l1 -5 l1 5" stroke="#9ca3af" stroke-width="1"/></g>`;
  },
  /** Un telescopi amb el trípode. */
  telescope(x: number, y: number) {
    return `<path d="M${x} ${y} l-8 14 M${x} ${y} l8 14 M${x} ${y} v15" stroke="#3f3f46" stroke-width="2"/><g transform="rotate(-35 ${x} ${y})"><rect x="${x - 14}" y="${y - 4}" width="28" height="8" rx="3" fill="#2563eb" stroke="#1e3a8a"/><rect x="${x + 12}" y="${y - 5}" width="5" height="10" rx="2" fill="#fbbf24"/></g>`;
  },
  /** Un estel fugaç, que de nit brilla. */
  shootingStar(x: number, y: number) {
    return `${glow(x, y, 18)}<path d="M${x - 30} ${y + 14} L${x} ${y}" stroke="#fde68a" stroke-width="3" stroke-linecap="round" opacity=".55"/><path d="M${x} ${y - 7} l2 5 5 .5 -4 3.5 1.3 5 -4.3 -2.8 -4.3 2.8 1.3 -5 -4 -3.5 5 -.5z" fill="#fde047" stroke="#b45309" stroke-width=".8"/>`;
  },
  /** Una corona daurada de Reis. */
  crown(x: number, y: number, rot: number) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><path d="M-12 7 L-13 -6 L-6 0 L0 -9 L6 0 L13 -6 L12 7Z" fill="rgba(0,0,0,.22)" transform="translate(2 2)"/><path d="M-12 7 L-13 -6 L-6 0 L0 -9 L6 0 L13 -6 L12 7Z" fill="#facc15" stroke="#a16207" stroke-width="1.2" stroke-linejoin="round"/><circle cx="0" cy="3" r="2" fill="#e11d48"/><circle cx="-7" cy="4" r="1.4" fill="#2563eb"/><circle cx="7" cy="4" r="1.4" fill="#16a34a"/></g>`;
  },
  confetti(x: number, y: number, R: Rand) {
    let o = '';
    for (let i = 0; i < 9; i++) o += `<rect x="${r1(x + R() * 40 - 20)}" y="${r1(y + R() * 30 - 15)}" width="4" height="2.4" fill="${[...TILE_COLORS, '#a855f7', '#22c55e'][i % 6]}" transform="rotate(${r1(R() * 180)} ${r1(x)} ${r1(y)})"/>`;
    return o;
  },
  /** El tortell de Reis, amb la fruita confitada i la corona. */
  tortell(x: number, y: number) {
    return `<ellipse cx="${x + 2}" cy="${y + 3}" rx="17" ry="15" fill="rgba(0,0,0,.22)"/><circle cx="${x}" cy="${y}" r="11" fill="none" stroke="#c97a2c" stroke-width="10"/><circle cx="${x}" cy="${y}" r="11" fill="none" stroke="#fde9c4" stroke-width="1.2" stroke-dasharray="1.5 3"/>${[
      [0, '#e11d48'],
      [90, '#22c55e'],
      [180, '#f97316'],
      [270, '#e11d48'],
    ]
      .map(([a, c]) => `<ellipse cx="${r1(x + 11 * Math.cos((Number(a) * Math.PI) / 180))}" cy="${r1(y + 11 * Math.sin((Number(a) * Math.PI) / 180))}" rx="2.6" ry="1.7" fill="${c}"/>`)
      .join('')}${D.crown(x, y - 2, 0)}`;
  },
  /** Un cep (des de dalt): la soca, fulles i, a la tardor, raïm. */
  vine(x: number, y: number, R: Rand, autumn = false) {
    const leaf = autumn ? ['#c2741f', '#a8501c', '#d99a2b'] : ['#4f9a3a', '#3f8530', '#62ad45'];
    let o = `<ellipse cx="${x + 3}" cy="${y + 4}" rx="11" ry="8" fill="rgba(0,0,0,.2)"/><path d="M${x - 9} ${y + 1} q9 -5 18 0" stroke="#6b4423" stroke-width="2.4" fill="none"/>`;
    for (let i = 0; i < 4; i++) o += `<circle cx="${r1(x - 7 + i * 4.6 + R() * 2)}" cy="${r1(y - 3 + R() * 5)}" r="${r1(4 + R() * 1.6)}" fill="${leaf[i % 3]}"/>`;
    const grape = R() < 0.5 ? '#5b2a6e' : '#9fb83a';
    for (const [dx, dy] of [[0, 3], [-2, 6], [2, 6], [0, 9]] as const) o += `<circle cx="${x + 1 + dx}" cy="${y + dy}" r="1.9" fill="${grape}"/>`;
    return o;
  },
  /** Un rengle de ceps al llarg d'un fil. */
  vineRow(x: number, y: number, R: Rand, autumn = false) {
    return `<path d="M${x - 30} ${y} H${x + 30}" stroke="#8a6a4a" stroke-width="1.2" opacity=".7"/>${D.vine(x - 20, y, R, autumn)}${D.vine(x, y, R, autumn)}${D.vine(x + 20, y, R, autumn)}`;
  },
  /** Una bóta de vi (des de dalt). */
  barrel(x: number, y: number) {
    return `<ellipse cx="${x + 3}" cy="${y + 4}" rx="11" ry="9" fill="rgba(0,0,0,.22)"/><circle cx="${x}" cy="${y}" r="10" fill="#9a5a2a"/><circle cx="${x}" cy="${y}" r="10" fill="none" stroke="#3f3f46" stroke-width="2"/><circle cx="${x}" cy="${y}" r="6.5" fill="none" stroke="#3f3f46" stroke-width="1.4"/><circle cx="${x}" cy="${y}" r="2" fill="#6b3a1a"/>`;
  },
  /** Una masia: teulada de dues aigües vista de dalt. */
  masia(x: number, y: number, rot: number) {
    return `<g transform="rotate(${r1(rot)} ${x} ${y})"><rect x="${x - 20}" y="${y - 13}" width="44" height="30" fill="rgba(0,0,0,.25)"/><rect x="${x - 22}" y="${y - 15}" width="44" height="30" fill="#c2410c"/><rect x="${x - 22}" y="${y}" width="44" height="15" fill="#9a3412"/><path d="M${x - 22} ${y} H${x + 22}" stroke="#7c2d12" stroke-width="1.6"/><rect x="${x + 8}" y="${y - 12}" width="6" height="6" fill="#d6d3d1"/></g>`;
  },
  flag(x: number, y: number, c: string) {
    return `<rect x="${x - 1}" y="${y - 24}" width="2.4" height="28" fill="#5a3a1a"/><path d="M${x + 1} ${y - 24} h16 l-4 5 l4 5 h-16z" fill="${c}"/>`;
  },
  /* Nadal. */
  xmasTree(x: number, y: number, s: number) {
    let o = D.pine(x, y, s, '#1f6b3a');
    const balls = ['#e63946', '#ffd23f', '#1fb6e8', '#ffffff', '#f77f00'];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const rr = (i % 2 ? 6 : 10) * s;
      const bx = x + Math.cos(a) * rr;
      const by = y + Math.sin(a) * rr;
      o += `<circle cx="${r1(bx)}" cy="${r1(by)}" r="${r1(1.9 * s)}" fill="${balls[i % balls.length]}"/>${i % 2 ? glow(bx, by, 7) : ''}`;
    }
    return `${o}<polygon points="${[...Array(10)]
      .map((_, i) => {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const rr = (i % 2 ? 2 : 4.6) * s;
        return `${r1(x + Math.cos(a) * rr)},${r1(y + Math.sin(a) * rr)}`;
      })
      .join(' ')}" fill="#ffd23f" stroke="#b7791f" stroke-width=".6"/>${glow(x, y, 14 * s)}`;
  },
  gift(x: number, y: number, rot: number, c: string) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><rect x="-7" y="-5" width="16" height="16" rx="2" fill="rgba(0,0,0,.25)"/><rect x="-8" y="-8" width="16" height="16" rx="2" fill="${c}"/><rect x="-1.5" y="-8" width="3" height="16" fill="#ffd23f"/><rect x="-8" y="-1.5" width="16" height="3" fill="#ffd23f"/><circle cx="-2.5" cy="-1" r="2.4" fill="none" stroke="#ffd23f" stroke-width="1.4"/><circle cx="2.5" cy="-1" r="2.4" fill="none" stroke="#ffd23f" stroke-width="1.4"/></g>`;
  },
  candyCane(x: number, y: number, rot: number) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><path d="M0 14 V-6 a5 5 0 0 1 10 0" fill="none" stroke="rgba(0,0,0,.2)" stroke-width="5" transform="translate(2 2)" stroke-linecap="round"/><path d="M0 14 V-6 a5 5 0 0 1 10 0" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/><path d="M0 14 V-6 a5 5 0 0 1 10 0" fill="none" stroke="#e63946" stroke-width="4.5" stroke-dasharray="2.5 2.5" stroke-linecap="butt"/></g>`;
  },
  snowman(x: number, y: number) {
    return `<circle cx="${x + 2}" cy="${y + 3}" r="10" fill="rgba(60,80,120,.25)"/><circle cx="${x}" cy="${y}" r="9" fill="#fff"/><circle cx="${x}" cy="${y - 2}" r="5.5" fill="#fff" stroke="#dbe9f6"/><path d="M${x} ${y - 2} l6 1 l-6 1z" fill="#f77f00"/><path d="M${x - 8} ${y + 2} h16" stroke="#e63946" stroke-width="2.4"/>`;
  },
  xmasLights(x: number, y: number, R: Rand) {
    const w = 46 + R() * 30;
    let o = `<path d="M${r1(x - w / 2)} ${y} q${r1(w / 4)} 10 ${r1(w / 2)} 0 t${r1(w / 2)} 0" stroke="#2a3a2a" stroke-width="1" fill="none"/>`;
    const colors = ['#e63946', '#ffd23f', '#1fb6e8', '#2a9d4f'];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const bx = x - w / 2 + w * t;
      const by = y + Math.sin(t * Math.PI * 2) * 5;
      o += `<circle cx="${r1(bx)}" cy="${r1(by + 2)}" r="2" fill="${colors[i % 4]}"/>${glow(bx, by + 2, 6)}`;
    }
    return o;
  },
};

/* ---------- Les terres del segon mes (capítols 11–20): Pirineu, volcans, mar amb illetes i delta ---------- */

const E = {
  /** Un avet nevat: el de sempre amb les puntes blanques. */
  snowPine(x: number, y: number, s: number) {
    let o = D.pine(x, y, s, '#2b5a46');
    for (let i = 0; i < 8; i += 2) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      o += `<circle cx="${r1(x + Math.cos(a) * 9 * s)}" cy="${r1(y + Math.sin(a) * 9 * s)}" r="${r1(2.6 * s)}" fill="#fff" opacity=".95"/>`;
    }
    return `${o}<circle cx="${x}" cy="${y}" r="${r1(3.4 * s)}" fill="#fff"/>`;
  },
  /** Un refugi de muntanya: teulada nevada, fum a la xemeneia i la finestra encesa. */
  refuge(x: number, y: number, rot: number) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><rect x="-13" y="-9" width="30" height="24" fill="rgba(40,60,100,.25)"/><rect x="-16" y="-12" width="30" height="24" rx="1.5" fill="#f7fbff" stroke="#c9d8ea"/><path d="M-16 0 h30" stroke="#9fb3cc" stroke-width="1.6"/><rect x="6" y="-10" width="5" height="6" fill="#6b4a32"/><circle cx="9" cy="-15" r="3" fill="#e9eef5" opacity=".8"/><circle cx="12" cy="-20" r="4" fill="#e9eef5" opacity=".55"/></g>${glow(x - 18, y + 6, 12)}`;
  },
  /** Un trineu de fusta amb una bufanda de colors. */
  sled(x: number, y: number, rot: number, c: string) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><rect x="-9" y="-5" width="20" height="12" rx="2" fill="rgba(40,60,100,.22)"/><path d="M-12 -6 h22 q4 0 4 4 M-12 6 h22 q4 0 4 -4" stroke="#7a4a2a" stroke-width="1.8" fill="none"/><rect x="-10" y="-4.5" width="18" height="9" rx="1.5" fill="#c98a45"/><path d="M-6 -4.5 v9 M-1 -4.5 v9 M4 -4.5 v9" stroke="#8a5a32" stroke-width="1"/><path d="M-10 0 q-6 2 -9 7" stroke="${c}" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>`;
  },
  /** Unes traces d'esquí que baixen fent esses, amb els esquís al final. */
  skiTracks(x: number, y: number, R: Rand) {
    const w = 18 + R() * 10;
    const d = `M${r1(x - w)} ${y - 26} q${r1(w)} 8 0 18 t0 18 t${r1(w)} 16`;
    return `<path d="${d}" stroke="#b9cbe2" stroke-width="1.4" fill="none"/><path d="${d}" stroke="#b9cbe2" stroke-width="1.4" fill="none" transform="translate(4 0)"/><g transform="translate(${r1(x)} ${y + 30}) rotate(-20)"><rect x="-1" y="-11" width="2.4" height="22" rx="1" fill="#e63946"/><rect x="4" y="-11" width="2.4" height="22" rx="1" fill="#e63946"/><path d="M-3 -6 l12 12 M9 -6 l-12 12" stroke="#4a4a4a" stroke-width=".9"/></g>`;
  },
  /** Un estany glaçat: blau clar, amb esquerdes i els dibuixos dels patins. */
  frozenPond(x: number, y: number, R: Rand, skates = false) {
    const rx = 28 + R() * 14;
    const ry = 15 + R() * 6;
    let o = `<ellipse cx="${x}" cy="${y}" rx="${r1(rx + 4)}" ry="${r1(ry + 3)}" fill="#ffffff"/><ellipse cx="${x}" cy="${y}" rx="${r1(rx)}" ry="${r1(ry)}" fill="#bfe3f7"/><ellipse cx="${r1(x - rx * 0.3)}" cy="${r1(y - ry * 0.3)}" rx="${r1(rx * 0.45)}" ry="${r1(ry * 0.3)}" fill="#e3f4fd" opacity=".8"/>`;
    o += `<path d="M${r1(x - rx * 0.6)} ${r1(y + 2)} l7 -3 l5 4 l8 -5" stroke="#8cc4e3" stroke-width=".9" fill="none"/>`;
    if (skates) o += `<path d="M${r1(x - rx * 0.7)} ${y} c${r1(rx * 0.4)} -${r1(ry)} ${r1(rx * 0.8)} ${r1(ry)} ${r1(rx * 1.3)} 0 c${r1(-rx * 0.3)} -${r1(ry * 0.8)} ${r1(-rx * 0.7)} ${r1(ry * 0.6)} ${r1(-rx * 0.9)} -${r1(ry * 0.3)}" stroke="#ffffff" stroke-width="1.2" fill="none" opacity=".9"/>`;
    return o;
  },
  /** Un patí de gel, vist des de dalt. */
  skate(x: number, y: number, rot: number, c: string) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><path d="M-9 3 h18" stroke="#9aa6b2" stroke-width="1.4" stroke-linecap="round"/><path d="M-7 1 q0 -9 6 -9 h3 q2 0 2 3 v4 q3 0 4 2z" fill="${c}"/><path d="M-3 -6 l3 1 M-3 -3 l3 1" stroke="#fff" stroke-width=".8"/></g>`;
  },
  /** Un ninot de neu amb botons de fitxes. */
  tileSnowman(x: number, y: number, R: Rand) {
    return `${D.snowman(x, y)}<circle cx="${x - 3}" cy="${y + 4}" r="1.4" fill="${TILE_COLORS[Math.floor(R() * 4)]}"/><circle cx="${x + 3}" cy="${y + 5}" r="1.4" fill="${TILE_COLORS[Math.floor(R() * 4)]}"/>`;
  },
  /** Un volcà vist des de dalt: el con verd o de cendra, el cràter i, de vegades, el fum. */
  crater(x: number, y: number, s: number, green: boolean, smoke: boolean) {
    const c = green ? '#5f8f3a' : '#6b4a3a';
    let o = `<ellipse cx="${r1(x + 6 * s)}" cy="${r1(y + 8 * s)}" rx="${r1(34 * s)}" ry="${r1(26 * s)}" fill="rgba(0,0,0,.25)"/>`;
    o += `<ellipse cx="${x}" cy="${y}" rx="${r1(34 * s)}" ry="${r1(27 * s)}" fill="${c}"/><ellipse cx="${r1(x - 3 * s)}" cy="${r1(y - 3 * s)}" rx="${r1(26 * s)}" ry="${r1(20 * s)}" fill="${light(c, 0.15)}"/>`;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      o += `<path d="M${r1(x + Math.cos(a) * 13 * s)} ${r1(y + Math.sin(a) * 10 * s)} L${r1(x + Math.cos(a) * 30 * s)} ${r1(y + Math.sin(a) * 23 * s)}" stroke="${dark(c, 0.2)}" stroke-width="${r1(1.4 * s)}" opacity=".5"/>`;
    }
    o += `<ellipse cx="${x}" cy="${y}" rx="${r1(13 * s)}" ry="${r1(10 * s)}" fill="${dark(c, 0.55)}"/>`;
    if (!green) o += `<ellipse cx="${x}" cy="${r1(y + 1 * s)}" rx="${r1(8 * s)}" ry="${r1(5.5 * s)}" fill="#ff6a1a"/><ellipse cx="${x}" cy="${r1(y + 1 * s)}" rx="${r1(4 * s)}" ry="${r1(2.6 * s)}" fill="#ffd166"/>${glow(x, y, 26 * s)}`;
    if (smoke) for (let i = 0; i < 3; i++) o += `<circle cx="${r1(x + (6 + i * 8) * s)}" cy="${r1(y - (8 + i * 10) * s)}" r="${r1((5 + i * 2.5) * s)}" fill="#d7d2cc" opacity="${r1(0.75 - i * 0.18)}"/>`;
    return o;
  },
  /** Pedres de basalt (les columnes vistes des de dalt: hexàgons). */
  basalt(x: number, y: number, R: Rand) {
    let o = '';
    for (let i = 0; i < 6; i++) {
      const cx = x + (i % 3) * 11 + (i > 2 ? 5.5 : 0);
      const cy = y + (i > 2 ? 9.5 : 0);
      const pts = [0, 1, 2, 3, 4, 5].map((k) => `${r1(cx + Math.cos((k * Math.PI) / 3) * 6)},${r1(cy + Math.sin((k * Math.PI) / 3) * 6)}`).join(' ');
      o += `<polygon points="${pts}" fill="${['#4a4a52', '#55555e', '#3f3f47'][Math.floor(R() * 3)]}" stroke="#2a2a30" stroke-width=".8"/>`;
    }
    return o;
  },
  /** Una fumarola: fum blanc que surt d'una esquerda. */
  fumarole(x: number, y: number) {
    return `<path d="M${x - 8} ${y + 4} l5 -2 l4 3 l6 -2" stroke="#ff7a2a" stroke-width="2" fill="none"/>${glow(x, y + 3, 9)}<circle cx="${x + 2}" cy="${y - 6}" r="5" fill="#e8e4df" opacity=".7"/><circle cx="${x + 6}" cy="${y - 14}" r="7" fill="#e8e4df" opacity=".5"/><circle cx="${x + 12}" cy="${y - 24}" r="9" fill="#e8e4df" opacity=".3"/>`;
  },
  /** Fitxes que fan de pas per sobre de la lava. */
  lavaStones(x: number, y: number, R: Rand) {
    let o = `<path d="M${x - 36} ${y + 2} q18 -10 36 0 t36 0" stroke="#ff5a1a" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M${x - 36} ${y + 2} q18 -10 36 0 t36 0" stroke="#ffc24a" stroke-width="3" fill="none" stroke-linecap="round"/>${glow(x, y, 22)}`;
    for (let i = 0; i < 3; i++) o += D.tile(x - 22 + i * 22, y + (i === 1 ? -3 : 1), R() * 30 - 15, TILE_COLORS[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4));
    return o;
  },
  /** Una illeta de roca: escuma, roca grisa i una mica de verd. */
  islet(x: number, y: number, R: Rand, s = 1) {
    const pts = (k: number, rr: number) =>
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2;
        const v = rr * (0.75 + ((i * 37 + k) % 7) / 20);
        return `${r1(x + Math.cos(a) * v * 1.3 * s)},${r1(y + Math.sin(a) * v * s)}`;
      }).join(' ');
    const k = Math.floor(R() * 7);
    return `<polygon points="${pts(k, 22)}" fill="rgba(255,255,255,.55)"/><polygon points="${pts(k, 18)}" fill="#a49a8c"/><polygon points="${pts(k + 3, 13)}" fill="#bdb3a3"/><polygon points="${pts(k + 5, 8)}" fill="#6f9a4a"/>`;
  },
  /** Un far a la punta d'una illeta: torre blanca amb anells vermells i la llum. */
  lighthouse(x: number, y: number, R: Rand) {
    return `${E.islet(x, y + 4, R, 1.1)}<circle cx="${x + 3}" cy="${y + 3}" r="9" fill="rgba(0,0,0,.25)"/><circle cx="${x}" cy="${y}" r="9" fill="#ffffff" stroke="#d9d9d9"/><circle cx="${x}" cy="${y}" r="6.5" fill="none" stroke="#e63946" stroke-width="2.4"/><circle cx="${x}" cy="${y}" r="3" fill="#ffd23f"/><path d="M${x} ${y} L${x + 70} ${y - 26} L${x + 70} ${y - 6}z" fill="#fff6c2" opacity=".18"/>${glow(x, y, 24)}`;
  },
  /** Un veler, vist des de dalt: el buc, la vela i l'estela. */
  sailboat(x: number, y: number, rot: number, c: string) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><path d="M-30 0 q8 -2 16 0 M-30 4 q8 2 16 0" stroke="rgba(255,255,255,.6)" stroke-width="1.2" fill="none"/><path d="M-14 0 q14 -9 28 0 q-14 9 -28 0z" fill="rgba(0,0,0,.2)" transform="translate(2 3)"/><path d="M-14 0 q14 -9 28 0 q-14 9 -28 0z" fill="#ffffff" stroke="#9aa6b2"/><path d="M-4 0 Q4 -14 10 -1z" fill="${c}"/><path d="M-4 0 h14" stroke="#5a5a5a" stroke-width="1"/></g>`;
  },
  /** Gavines (dues uves). */
  gulls(x: number, y: number) {
    return `<path d="M${x - 6} ${y} q3 -3 6 0 q3 -3 6 0 M${x + 8} ${y - 8} q2.5 -2.5 5 0 q2.5 -2.5 5 0" stroke="#ffffff" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
  },
  /** Un dofí que salta (l'arc i les esquitxades). */
  dolphin(x: number, y: number, rot: number) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><ellipse cx="0" cy="3" rx="14" ry="3" fill="rgba(255,255,255,.4)"/><path d="M-12 2 q12 -14 24 0 q-12 -7 -24 0z" fill="#5f7f99"/><path d="M-1 -5 l3 -4 l2 4z" fill="#4a6a84"/><path d="M12 2 l4 -3 v6z" fill="#5f7f99"/></g>`;
  },
  /** Un flamenc del Delta: cos rosa, coll en essa i el bec negre. */
  flamingo(x: number, y: number, flip: boolean) {
    const f = flip ? -1 : 1;
    return `<g transform="translate(${x} ${y}) scale(${f} 1)"><ellipse cx="2" cy="4" rx="9" ry="4" fill="rgba(0,0,0,.15)"/><ellipse cx="0" cy="0" rx="8" ry="5" fill="#f497b0"/><path d="M-2 -2 q-2 -5 3 -2" fill="#e5708f"/><path d="M6 -1 q6 -2 4 -8 q-2 -5 4 -6" stroke="#f497b0" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M14 -15 l3 2" stroke="#2a2a2a" stroke-width="2" stroke-linecap="round"/></g>`;
  },
  /** Una barraca del Delta: parets blanques, teulada de canyís i la creu a dalt. */
  barraca(x: number, y: number, rot: number) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><rect x="-11" y="-8" width="26" height="22" fill="rgba(0,0,0,.25)"/><rect x="-14" y="-11" width="26" height="22" rx="2" fill="#f5f0e1"/><path d="M-14 -11 L-1 0 L-14 11z" fill="#c9a45c"/><path d="M12 -11 L-1 0 L12 11z" fill="#b8913f"/><path d="M-14 -11 L12 -11 L-1 0z" fill="#d8b46a"/><path d="M-14 11 L12 11 L-1 0z" fill="#a98035"/><path d="M-1 -4 v8 M-4 -1 h6" stroke="#fff" stroke-width="1.2"/></g>${glow(x + 14, y + 6, 10)}`;
  },
  /** Canyís i boga a la vora de l'aigua. */
  reeds(x: number, y: number, R: Rand) {
    let o = '';
    for (let i = 0; i < 7; i++) {
      const rx = x + (R() - 0.5) * 22;
      const ry = y + (R() - 0.5) * 10;
      o += `<path d="M${r1(rx)} ${r1(ry)} l${r1(R() * 4 - 2)} -12" stroke="#6b8f3a" stroke-width="1.3"/><ellipse cx="${r1(rx)}" cy="${r1(ry - 11)}" rx="1.4" ry="3" fill="#7a4a2a"/>`;
    }
    return o;
  },
  /** Un martinet blanc, a l'aigua de l'arrossar. */
  heron(x: number, y: number) {
    return `<ellipse cx="${x}" cy="${y + 4}" rx="8" ry="2.4" fill="rgba(255,255,255,.4)"/><ellipse cx="${x}" cy="${y}" rx="6" ry="3.6" fill="#ffffff"/><path d="M${x + 4} ${y - 1} q5 -6 3 -10" stroke="#ffffff" stroke-width="2" fill="none"/><path d="M${x + 7} ${y - 11} l5 1" stroke="#e9a800" stroke-width="1.4"/>`;
  },
  /** Una màscara de Carnestoltes amb plomes. */
  mask(x: number, y: number, rot: number, c: string) {
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot)})"><path d="M-12 -2 q12 -8 24 0 q-2 8 -8 8 q-4 0 -4 -4 q0 4 -4 4 q-6 0 -8 -8z" fill="rgba(0,0,0,.2)" transform="translate(2 2)"/><path d="M-12 -2 q12 -8 24 0 q-2 8 -8 8 q-4 0 -4 -4 q0 4 -4 4 q-6 0 -8 -8z" fill="${c}" stroke="#ffd23f" stroke-width="1.2"/><ellipse cx="-5" cy="0" rx="3" ry="2" fill="#1a1a2a"/><ellipse cx="5" cy="0" rx="3" ry="2" fill="#1a1a2a"/><path d="M10 -4 q6 -10 2 -16 M12 -4 q9 -7 8 -14" stroke="#9b3fd1" stroke-width="2" fill="none" stroke-linecap="round"/></g>`;
  },
  /** Serpentines de colors. */
  streamers(x: number, y: number, R: Rand) {
    let o = '';
    for (let i = 0; i < 4; i++) {
      const sx = x + (R() - 0.5) * 30;
      const sy = y + (R() - 0.5) * 20;
      o += `<path d="M${r1(sx)} ${r1(sy)} q4 -6 8 0 t8 0 t8 0" stroke="${['#e63946', '#ffd23f', '#1fb6e8', '#2a9d4f', '#ff5c8a'][i % 5]}" stroke-width="1.8" fill="none" stroke-linecap="round" transform="rotate(${r1(R() * 360)} ${r1(sx)} ${r1(sy)})"/>`;
    }
    return o;
  },
};

/** Les eines de dibuix que reben les escenes fetes a mà (`escenes.ts`). */
const SCENE_KIT = { D, E, glow, mix, dark, light, TILE_COLORS };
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
  ground(R: Rand, box: Box, base: string, variant: number): string;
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

const patches = (R: Rand, box: Box, colors: readonly string[], n: number, size = 40) => {
  let o = '';
  for (let i = 0; i < n; i++)
    o += `<ellipse cx="${r1(R() * WORLD_W)}" cy="${r1(box.top + R() * (box.bottom - box.top))}" rx="${r1(size * 0.5 + R() * size)}" ry="${r1(size * 0.25 + R() * size * 0.5)}" fill="${colors[Math.floor(R() * colors.length)]}" opacity=".7"/>`;
  return o;
};
const fill = (box: Box, c: string) => `<rect x="0" y="${r1(box.top)}" width="${WORLD_W}" height="${r1(box.bottom - box.top)}" fill="${c}"/>`;
/** La mida d'un tros de mapa, per a la densitat de la decoració: en mode lleuger, la meitat (menys formes a la memòria). */
const area = (box: Box) => ((WORLD_W * (box.bottom - box.top)) / 100000) * (isLight() ? 0.5 : 1);

const ART: Record<LandId, LandArt> = {
  prat: {
    bases: ['#7cc95a', '#86c95a', '#9cc46a'],
    patches: ['#6bbb4c', '#8fd66a'],
    ground(R, box, base) {
      let o = fill(box, base) + patches(R, box, this.patches, Math.round(45 * area(box)));
      // La riera, de banda a banda.
      const y = box.top + (0.3 + R() * 0.4) * (box.bottom - box.top);
      const d = `M-20 ${r1(y)} C250 ${r1(y - 60)} 400 ${r1(y + 60)} 600 ${r1(y)} S850 ${r1(y - 40)} 1020 ${r1(y + 10)}`;
      o += `<path d="${d}" stroke="#4aa3d8" stroke-width="34" fill="none"/><path d="${d}" stroke="#7cc8f0" stroke-width="20" fill="none"/><path d="${d}" stroke="#fff" stroke-width="2" fill="none" opacity=".55" stroke-dasharray="10 16"/>`;
      for (let i = 0; i < 160 * area(box); i++) o += `<path d="M${r1(R() * WORLD_W)} ${r1(box.top + R() * (box.bottom - box.top))} l2 -5 l2 5" stroke="#4f9a3a" stroke-width="1.2" fill="none"/>`;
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
      for (let i = 0; i < 120 * area(box); i++) o += `<path d="M${r1(R() * WORLD_W)} ${r1(box.top + R() * (box.bottom - box.top))} q5 -3 10 0 t10 0" stroke="rgba(255,255,255,.35)" stroke-width="1.4" fill="none"/>`;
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
        o += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(30 + R() * 40)}" height="${r1(24 + R() * 30)}" fill="${['#8fb85c', '#a9cf78', '#b58a5a'][Math.floor(R() * 3)]}" transform="rotate(${r1(R() * 20 - 10)} ${r1(x)} ${r1(y)})" opacity=".8"/>`;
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
        o += `<path d="M${r1(x)} ${r1(yy)} l${r1(6 + R() * 8)} ${r1(R() * 8 - 4)} l${r1(5 + R() * 6)} ${r1(R() * 8 - 4)}" stroke="${R() < 0.2 ? '#e8590c' : '#221a17'}" stroke-width="1.4" fill="none" opacity=".8"/>`;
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
    ground(R, box, base) {
      let o = fill(box, base) + patches(R, box, this.patches, Math.round(18 * area(box)), 90);
      // Les ones, més llargues que les de l'arxipèlag: mar obert.
      for (let i = 0; i < 90 * area(box); i++) o += `<path d="M${r1(R() * WORLD_W)} ${r1(box.top + R() * (box.bottom - box.top))} q8 -4 16 0 t16 0" stroke="rgba(255,255,255,.3)" stroke-width="1.6" fill="none"/>`;
      // Illetes de roca escampades.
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
};

/** Les decoracions de la història del Remi (`capitols.ts`), una per capítol. */
const KITS: Record<KitId, Prop[]> = {
  capsa: [
    (x, y, R) => D.box(x, y, R() * 40 - 20),
    (x, y, R) => D.tile(x, y, R() * 80 - 40, TILE_COLORS[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4)) + D.tileBack(x + 16, y + 8, R() * 60),
    (x, y, R) => D.tile(x, y, R() * 360, TILE_COLORS[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4)),
    (x, y, R) => D.die(x, y, R() * 60, 1 + Math.floor(R() * 6)),
  ],
  comodins: [
    (x, y) => D.jokerStone(x, y),
    (x, y, R) => D.lilyPad(x, y, R) + D.lilyPad(x + 16, y + 9, R),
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
};

const XMAS_PROPS: Prop[] = [
  (x, y, R) => D.xmasTree(x, y, 1 + R() * 0.4),
  (x, y, R) => D.gift(x, y, R() * 40 - 20, ['#e63946', '#2a9d4f', '#2f6fe4'][Math.floor(R() * 3)]!) + D.gift(x + 14, y + 6, R() * 40, '#9b3fd1'),
  (x, y, R) => D.candyCane(x, y, R() * 60 - 30),
  (x, y) => D.snowman(x, y),
  (x, y, R) => D.xmasLights(x, y, R),
];

/* ---------- La trena ---------- */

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

/**
 * La trena entre dos nivells: dues cordes que s'entrellacen (una per sobre i
 * l'altra per sota, alternant). La fase depèn del nivell i no del tros de
 * mapa: es pot dibuixar per trams i encaixa.
 */
function braid(from: number, to: number, current: number, christmas: boolean): string {
  const line = centerline(from, to);
  const width = 6;
  const twists = 3.2;
  const under: [string, string][] = [];
  const over: [string, string][] = [];
  const colorAt = (at: number): [string, string] => {
    const l = Math.floor(at);
    const ch = chapterOf(l + 1);
    let pair = ropeColors(ch, christmas);
    // Entre el darrer nivell d'un capítol i el primer del següent, els colors es fonen.
    if ((l % CHAPTER_LENGTH) === 0 && l > 0) {
      const prev = ropeColors(chapterOf(l), christmas);
      const t = at - l;
      pair = [mix(prev[0], pair[0], t), mix(prev[1], pair[1], t)];
    }
    // Encara no jugat: apagat.
    if (at >= current) pair = [mix(pair[0], '#a7a9b4', 0.7), mix(pair[1], '#c9cad2', 0.7)];
    return pair;
  };
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L;
    const ny = dx / L;
    const ph = (p: { at: number }) => p.at * twists * Math.PI * 2;
    const off = (p: { at: number }, sign: number) => sign * width * Math.sin(ph(p));
    const seg = (sign: number) =>
      `M${r1(a.x + nx * off(a, sign))} ${r1(a.y + ny * off(a, sign))}L${r1(b.x + nx * off(b, sign))} ${r1(b.y + ny * off(b, sign))}`;
    const [c1, c2] = colorAt(b.at);
    const aOver = Math.cos(ph(b)) > 0;
    (aOver ? over : under).push([seg(1), c1]);
    (aOver ? under : over).push([seg(-1), c2]);
  }
  const draw = (list: [string, string][]) =>
    list.map(([d, c]) => `<path d="${d}" stroke="${dark(c, 0.45)}" stroke-width="8"/>`).join('') +
    list.map(([d, c]) => `<path d="${d}" stroke="${c}" stroke-width="5.4"/>`).join('') +
    list.map(([d]) => `<path d="${d}" stroke="rgba(255,255,255,.35)" stroke-width="1.4"/>`).join('');
  const shadow = line.map((p, i) => `${i ? 'L' : 'M'}${r1(p.x)} ${r1(p.y)}`).join('');
  return `<path d="${shadow}" stroke="rgba(0,0,0,.2)" stroke-width="24" fill="none" transform="translate(0 3)"/><g fill="none" stroke-linecap="round">${draw(under)}${draw(over)}</g>`;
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
}

/** La sortida: als costats de l'arc de triomf, un pícnic o, per Nadal, l'avet gros amb regals. */
function startArt(christmas: boolean, estil: Estil3D | null = null): string {
  const { x, y } = { x: MID, y: SPACING * 0.62 };
  if (christmas) {
    return `${D.xmasTree(x - 135, y + 6, 2.3)}${D.gift(x - 104, y + 30, -10, '#e63946')}${D.gift(x - 165, y + 34, 12, '#2f6fe4')}${D.gift(x - 140, y + 42, 4, '#2a9d4f')}${D.snowman(x + 135, y + 18)}${D.candyCane(x + 110, y + 34, 18)}`;
  }
  let o = `<g transform="translate(${x - 180} ${y - 2}) rotate(-6)"><rect width="56" height="38" rx="3" fill="rgba(0,0,0,.2)" transform="translate(3 4)"/>`;
  for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) o += `<rect x="${i * 8}" y="${r1(j * 7.6)}" width="8" height="7.6" fill="${(i + j) % 2 ? '#e63946' : '#fff'}"/>`;
  const basket = `<circle cx="${x - 110}" cy="${y + 34}" r="9" fill="#c98a45" stroke="#7a4a2a" stroke-width="2"/>`;
  if (estil) {
    const R = rand(7);
    return `${o}</g>${basket}${PRAT_3D[estil][0]!(x + 150, y + 30, R, 0)}${PRAT_3D[estil][1]!(x + 112, y + 58, R, 0)}`;
  }
  return `${o}</g>${basket}${D.tree(x + 140, y + 12, 1.3)}${D.sheep(x + 115, y + 44)}`;
}

const cache = new Map<string, ChapterMap>();

/** El tros de mapa d'un capítol: terra, objectes i llums (sense la trena, que depèn del progrés). */
export function chapterMap(chapter: number, christmas: boolean): ChapterMap {
  // Prova: els objectes del prat en 3D (`objectes3d.ts`), només si s'han triat a mà.
  const estil = landOf(chapter).ground === 'prat' ? estil3D() : null;
  const key = `${chapter}:${christmas ? 'n' : ''}${isLight() ? ':l' : ''}${estil ? `:${estil}` : ''}`;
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
  let o = art.ground(R, box, art.bases[variant]!, variant);
  if (estil) o += `<defs>${defs3D(estil)}</defs>`;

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
  const sceneFn = SCENES[chapter];
  const scene = sceneFn
    ? sceneFn({
        top,
        bottom,
        R,
        christmas,
        y: (f) => bottom - f * (bottom - top),
        pathX: pathXAt,
        beside: (y, d) => {
          const px = pathXAt(y);
          return px > MID ? px - d : px + d;
        },
        k: SCENE_KIT,
      })
    : null;
  if (scene) o += scene.ground;

  // Nadal: neu per tot (l'aigua es glaça a trossos).
  if (christmas) {
    if (land.ground === 'illes' || land.ground === 'mar') {
      for (let i = 0; i < 26 * area(box); i++) {
        const x = R() * WORLD_W;
        const y = top + R() * (bottom - top);
        o += `<path d="M${r1(x - 14)} ${r1(y)} l6 -9 l14 -2 l9 7 l-4 9 l-17 2z" fill="#f4fbff" stroke="#bfe3f5" stroke-width="1.5"/>`;
      }
    } else {
      o += `<rect x="0" y="${r1(top)}" width="${WORLD_W}" height="${r1(bottom - top)}" fill="#f4f8ff" opacity=".45"/>`;
      o += patches(R, box, ['#ffffff', '#eef4fb'], Math.round(60 * area(box)), 50);
    }
  }

  // Sota els nivells (illes) i sota el camí (empedrat).
  const first = Math.max(0, (chapter - 1) * CHAPTER_LENGTH);
  const last = chapter * CHAPTER_LENGTH + 1;
  const line = centerline(first, last);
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
  const target = Math.round(70 * area(box) * (scene ? scene.props : 1) * (estil ? DENSITAT_3D : 1));
  // En 3D, més grans: més lluny del camí (també a mitja alçada, que creixen cap amunt) i més separats.
  const minPath = estil ? DIST_CAMI_3D : 48;
  const gap = estil ? SEPARACIO_3D : 34;
  for (let tries = 0; props.length < target && tries < target * 6; tries++) {
    // La meitat, a la franja del mig (la que es veu al mòbil).
    const x = tries % 2 ? MID - 190 + R() * 380 : 20 + R() * (WORLD_W - 40);
    const y = top + 20 + R() * (bottom - top - 40);
    const dist = near(x, y);
    if (dist < minPath || dist > 420) continue;
    if (estil && near(x, y - 32) < minPath) continue;
    if (chapter === 1 && y > -SPACING * 0.4) continue;
    if (props.some((p) => Math.hypot(p.x - x, p.y - y) < gap)) continue;
    if (scene?.keep.some((q) => Math.hypot(q.x - x, q.y - y) < q.r)) continue;
    const sources = land.props.map((id) => ART[id].props);
    const xmas = christmas && R() < 0.42;
    // La decoració de la història, gairebé la meitat dels objectes.
    const kit = !xmas && land.kit && R() < 0.45;
    const list = estil ? (kit && land.kit === 'capsa' ? CAPSA_3D[estil] : PRAT_3D[estil]) : xmas ? XMAS_PROPS : kit ? KITS[land.kit!] : sources[Math.floor(R() * sources.length)]!;
    const draw = list[Math.floor(R() * list.length)]!(r1(x), r1(y), R, variant);
    props.push({ x, y, draw });
  }
  for (const p of props.sort((a, b) => a.y - b.y)) o += p.draw;
  if (chapter === 1) o += startArt(christmas, estil);

  // Els llums, a part.
  const lights = (o.match(/<circle class="llum"[^>]*\/>/g) ?? []).join('');
  o = o.replace(/<circle class="llum"[^>]*\/>/g, '');
  const id = `rc-cami-${chapter}`;
  const result: ChapterMap = {
    chapter,
    top,
    bottom,
    ground: o.replace(/CLIP/g, `${id}-clip`).replace(/G3D-/g, `${id}-3d-`),
    lights: lights.replace(/GLOW/g, `${id}-glow`),
    land,
    variant,
    newLand,
  };
  cache.set(key, result);
  return result;
}

/** La trena d'un capítol, segons fins on s'ha arribat (`current`, el nivell que toca). */
export function chapterRope(chapter: number, current: number, christmas: boolean): string {
  const first = Math.max(0, (chapter - 1) * CHAPTER_LENGTH);
  return braid(first, chapter * CHAPTER_LENGTH + 1, current, christmas);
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
