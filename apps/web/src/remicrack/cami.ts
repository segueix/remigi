/**
 * El camí dels nivells de RemiCrack: un mapa vist des de dalt, infinit, que
 * puja nivell a nivell. Tot és pur i reproduïble (el mateix nivell fa sempre
 * el mateix tros de mapa) i es dibuixa en SVG, per trams de 10 nivells (un
 * capítol).
 *
 * - **Terres**: cada 30 nivells (3 capítols) el mapa canvia de terra: prat,
 *   taula de joc, arxipèlag, bosc de les lluernes, poble del Remigi, desert i
 *   cims. Les set primeres en aquest ordre; després es combinen (el terra d'una
 *   amb els objectes de dues), sense repetir mai la terra de la volta d'abans.
 *   Dins de la terra, cada capítol en fa una variant (`variant`), i el primer
 *   capítol d'una terra nova comença amb una franja de la d'abans: el canvi és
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

export const SPACING = 96;
export const WORLD_W = 1000;
export const MID = WORLD_W / 2;
/** Nivells de cada terra (3 capítols). */
export const LEVELS_PER_LAND = 30;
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

export type LandId = 'prat' | 'taula' | 'illes' | 'bosc' | 'poble' | 'desert' | 'cims';
export const LAND_ORDER: readonly LandId[] = ['prat', 'taula', 'illes', 'bosc', 'poble', 'desert', 'cims'];
export const LAND_NAMES: Record<LandId, string> = {
  prat: 'El prat de la riera',
  taula: 'La taula de joc',
  illes: 'L’arxipèlag',
  bosc: 'El bosc de les lluernes',
  poble: 'El poble del Remigi',
  desert: 'L’oasi',
  cims: 'Els cims',
};

export interface Land {
  /** La terra del terra. */
  ground: LandId;
  /** D'on surten els objectes del costat del camí (una o dues terres). */
  props: LandId[];
  name: string;
}

function landRound(round: number): LandId[] {
  return LAND_ORDER.map((_, i) => LAND_ORDER[(i * 3 + round * 2) % LAND_ORDER.length]!);
}

/** La terra de cada tros de 30 nivells (0, 1, 2…). */
export function landOf(index: number): Land {
  if (index < LAND_ORDER.length) {
    const id = LAND_ORDER[index]!;
    return { ground: id, props: [id], name: LAND_NAMES[id] };
  }
  // Després de les set, combinacions: el terra d'una i els objectes de dues, mai la mateixa terra dues vegades seguides.
  const R = rand(0xc0ffee + index * 104729);
  const previous = index - 1 < LAND_ORDER.length ? LAND_ORDER[index - 1]! : landOf(index - 1).ground;
  const options = landRound(index).filter((id) => id !== previous);
  const ground = options[Math.floor(R() * options.length)]!;
  const others = LAND_ORDER.filter((id) => id !== ground);
  const second = others[Math.floor(R() * others.length)]!;
  return { ground, props: [ground, second], name: `${LAND_NAMES[ground]} · ${LAND_NAMES[second].replace(/^(El|La|L’|Els) /, '').toLowerCase()}` };
}

export const landIndexOf = (chapter: number) => Math.floor((chapter - 1) / (LEVELS_PER_LAND / CHAPTER_LENGTH));

/** Nadal: tot el desembre. */
export const isChristmas = (date: Date) => date.getMonth() === 11;

/* ---------- Les peces del decorat (des de dalt) ---------- */

/** Els llums porten `class="llum"`: van a la capa de sobre i només brillen de nit. */
const glow = (x: number, y: number, r: number) => `<circle class="llum" cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="url(#GLOW)"/>`;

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
function startArt(christmas: boolean): string {
  const { x, y } = { x: MID, y: SPACING * 0.62 };
  if (christmas) {
    return `${D.xmasTree(x - 135, y + 6, 2.3)}${D.gift(x - 104, y + 30, -10, '#e63946')}${D.gift(x - 165, y + 34, 12, '#2f6fe4')}${D.gift(x - 140, y + 42, 4, '#2a9d4f')}${D.snowman(x + 135, y + 18)}${D.candyCane(x + 110, y + 34, 18)}`;
  }
  let o = `<g transform="translate(${x - 180} ${y - 2}) rotate(-6)"><rect width="56" height="38" rx="3" fill="rgba(0,0,0,.2)" transform="translate(3 4)"/>`;
  for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) o += `<rect x="${i * 8}" y="${r1(j * 7.6)}" width="8" height="7.6" fill="${(i + j) % 2 ? '#e63946' : '#fff'}"/>`;
  return `${o}</g><circle cx="${x - 110}" cy="${y + 34}" r="9" fill="#c98a45" stroke="#7a4a2a" stroke-width="2"/>${D.tree(x + 140, y + 12, 1.3)}${D.sheep(x + 115, y + 44)}`;
}

const cache = new Map<string, ChapterMap>();

/** El tros de mapa d'un capítol: terra, objectes i llums (sense la trena, que depèn del progrés). */
export function chapterMap(chapter: number, christmas: boolean): ChapterMap {
  const key = `${chapter}:${christmas ? 'n' : ''}${isLight() ? ':l' : ''}`;
  const known = cache.get(key);
  if (known) return known;
  // En mode lleuger (mòbils de gama baixa), se'n guarden menys: cada capítol és un SVG gran.
  if (cache.size > (isLight() ? 6 : 40)) cache.clear();
  const { top, bottom } = chapterBounds(chapter);
  const landIndex = landIndexOf(chapter);
  const land = landOf(landIndex);
  const variant = (chapter - 1) % (LEVELS_PER_LAND / CHAPTER_LENGTH);
  const newLand = variant === 0 && chapter > 1;
  const R = rand(chapter * 2654435761 + (christmas ? 17 : 0));
  const art = ART[land.ground];
  const box = { top, bottom };
  let o = art.ground(R, box, art.bases[variant]!, variant);

  // El canvi de terra és progressiu: a baix del primer capítol, encara la terra d'abans, amb una vora ondulada.
  if (newLand) {
    const prev = ART[landOf(landIndex - 1).ground];
    const edge = bottom - SPACING * 1.4;
    let d = `M0 ${r1(bottom)} V${r1(edge)}`;
    for (let x = 0; x <= WORLD_W; x += 50) d += ` Q${x + 25} ${r1(edge + (R() - 0.5) * 50)} ${x + 50} ${r1(edge + (R() - 0.5) * 20)}`;
    d += ` V${r1(bottom)}Z`;
    o += `<clipPath id="CLIP"><path d="${d}"/></clipPath><g clip-path="url(#CLIP)">${prev.ground(R, { top: edge - 40, bottom }, prev.bases[2]!, 2)}</g>`;
  }

  // Nadal: neu per tot (l'aigua es glaça a trossos).
  if (christmas) {
    if (land.ground === 'illes') {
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
  const props: { x: number; y: number; draw: string }[] = [];
  const target = Math.round(70 * area(box));
  for (let tries = 0; props.length < target && tries < target * 6; tries++) {
    // La meitat, a la franja del mig (la que es veu al mòbil).
    const x = tries % 2 ? MID - 190 + R() * 380 : 20 + R() * (WORLD_W - 40);
    const y = top + 20 + R() * (bottom - top - 40);
    const dist = near(x, y);
    if (dist < 48 || dist > 420) continue;
    if (chapter === 1 && y > -SPACING * 0.4) continue;
    if (props.some((p) => Math.hypot(p.x - x, p.y - y) < 34)) continue;
    const sources = land.props.map((id) => ART[id].props);
    const xmas = christmas && R() < 0.42;
    const list = xmas ? XMAS_PROPS : sources[Math.floor(R() * sources.length)]!;
    const draw = list[Math.floor(R() * list.length)]!(r1(x), r1(y), R, variant);
    props.push({ x, y, draw });
  }
  for (const p of props.sort((a, b) => a.y - b.y)) o += p.draw;
  if (chapter === 1) o += startArt(christmas);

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
