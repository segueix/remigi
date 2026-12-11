/**
 * **Prova**: els objectes del prat en 3D, més grans i menys atapeïts.
 *
 * Tres estils per comparar, amb els mateixos cinc objectes de sempre (l'arbre,
 * l'ovella, el matoll, les flors amb la roca i el para-sol; a la tercera
 * variant del prat, l'arbre de tardor):
 *
 * - `suau`: volum amb degradats, com una maqueta de plastilina.
 * - `facetat`: cares planes de tres tons (low-poly).
 * - `joguina`: dibuix animat amb contorn, ombra i una lluentor.
 *
 * També hi ha la decoració de la capsa del Remi en 3D (`CAPSA_3D`): les fitxes
 * amb el canto d'un sol color i el número només a dalt, els daus amb les tres
 * cares que es veuen i la capsa oberta amb la tapa. Les altres decoracions de
 * la història, de moment, no hi surten.
 *
 * Tots tenen la llum a dalt a l'esquerra (com les ombres del mapa de sempre) i
 * es veuen una mica de cara, perquè es vegi el volum: `(x, y)` és on toquen a
 * terra i creixen cap amunt.
 *
 * Només s'activa a mà, desant `suau`, `facetat` o `joguina` a
 * `remigi:remicrack:objectes3d` (o obrint l'app amb `?objectes3d=suau`, que el
 * desa; `?objectes3d=no` el treu). Sense això, el mapa és el de sempre.
 */

export type Estil3D = 'suau' | 'facetat' | 'joguina';
export const ESTILS_3D: readonly Estil3D[] = ['suau', 'facetat', 'joguina'];
export const OBJECTES3D_KEY = 'remigi:remicrack:objectes3d';

/** Quants objectes hi ha (fracció dels de sempre): menys, perquè són més grans. */
export const DENSITAT_3D = 0.42;
/** La distància mínima entre dos objectes (abans, 34). */
export const SEPARACIO_3D = 80;
/** La distància mínima al camí, a terra i a mitja alçada de l'objecte (abans, 48). */
export const DIST_CAMI_3D = 80;

/** L'estil triat (o cap: el mapa de sempre). */
export function estil3D(): Estil3D | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    if (typeof location !== 'undefined') {
      const p = new URLSearchParams(location.search).get('objectes3d');
      if (p === 'no') localStorage.removeItem(OBJECTES3D_KEY);
      else if (p && (ESTILS_3D as readonly string[]).includes(p)) localStorage.setItem(OBJECTES3D_KEY, p);
    }
    const v = localStorage.getItem(OBJECTES3D_KEY);
    return v && (ESTILS_3D as readonly string[]).includes(v) ? (v as Estil3D) : null;
  } catch {
    return null;
  }
}

type Rand = () => number;
type Prop = (x: number, y: number, R: Rand, variant: number) => string;

const r1 = (n: number) => Math.round(n * 10) / 10;
const TAU = Math.PI * 2;
/** D'on ve la llum: a dalt a l'esquerra. */
const LLUM = Math.atan2(-1, -1);

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
function mix(a: string, b: string, t: number): string {
  const x = hex(a);
  const y = hex(b);
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
const fosc = (c: string, t: number) => mix(c, '#000000', t);
const clar = (c: string, t: number) => mix(c, '#ffffff', t);

/** Els colors del prat. */
const C = {
  fulla: '#4f9e3c',
  mata: '#3f8f45',
  tardor: '#e3922f',
  tronc: '#8a5a33',
  llana: '#f4f1ea',
  cap: '#3a3230',
  roca: '#a3a9b1',
  tija: '#3f7f2f',
  flors: ['#ff5c8a', '#ffd23f', '#ffffff', '#9b7bff'],
  parasol: ['#ff5c8a', '#fff6ea'],
} as const;

/* ---------- Comú ---------- */

/** L'ombra a terra, cap a baix a la dreta (la llum ve de dalt a l'esquerra). */
function ombraPla(x: number, y: number, rx: number, ry: number, op = 0.22): string {
  return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="rgba(0,0,0,${op})"/>`;
}

/** Les flors: tija i cap rodó, de darrere cap endavant. */
function flors(x: number, y: number, R: Rand, cap: (fx: number, fy: number, c: string) => string): string {
  const fl = Array.from({ length: 6 }, () => ({ fx: x - 40 + R() * 34, fy: y - 6 + R() * 16, c: C.flors[Math.floor(R() * 4)]! }));
  return fl
    .sort((a, b) => a.fy - b.fy)
    .map(({ fx, fy, c }) => `<path d="M${r1(fx)} ${r1(fy)} q-1 -6 0 -11" stroke="${C.tija}" stroke-width="1.6" fill="none"/>${cap(fx, fy - 12, c)}`)
    .join('');
}

/** El para-sol: llesques de colors al voltant del pal, les de darrere primer i cada una amb la seva llum. */
function parasol(x: number, y: number, slice: (d: string, c: string) => string, corba: boolean): string {
  const ax = x;
  const ay = y - 62;
  const rx = 34;
  const ry = 10;
  const cy = y - 40;
  const n = 8;
  const llesques = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
    const b = ((i + 1) / n) * TAU;
    const m = (a + b) / 2;
    const p = [ax + Math.cos(a) * rx, cy + Math.sin(a) * ry];
    const q = [ax + Math.cos(b) * rx, cy + Math.sin(b) * ry];
    const t = (Math.cos(m - LLUM) + 1) / 2;
    const base = C.parasol[i % 2]!;
    const c = t > 0.5 ? clar(base, (t - 0.5) * 0.5) : fosc(base, (0.5 - t) * 0.45);
    const vora = corba
      ? `Q${r1(ax + Math.cos(m) * rx * 1.05)} ${r1(cy + Math.sin(m) * ry * 1.05 + 5)} ${r1(q[0]!)} ${r1(q[1]!)}`
      : `L${r1(q[0]!)} ${r1(q[1]!)}`;
    return { z: Math.sin(m), d: `M${ax} ${ay} L${r1(p[0]!)} ${r1(p[1]!)} ${vora}Z`, c };
  });
  return llesques
    .sort((a, b) => a.z - b.z)
    .map((s) => slice(s.d, s.c))
    .join('');
}

/* ---------- Suau: degradats ---------- */

const esfera = (id: string, c: string) =>
  `<radialGradient id="G3D-${id}" cx=".4" cy=".35" r=".72" fx=".3" fy=".24"><stop offset="0" stop-color="${clar(c, 0.38)}"/><stop offset=".5" stop-color="${c}"/><stop offset="1" stop-color="${fosc(c, 0.42)}"/></radialGradient>`;

const DEFS_SUAU =
  esfera('fulla', C.fulla) +
  esfera('mata', C.mata) +
  esfera('tardor', C.tardor) +
  esfera('llana', C.llana) +
  esfera('cap', '#5a4e48') +
  esfera('roca', C.roca) +
  `<linearGradient id="G3D-tronc" x1="0" x2="1"><stop offset="0" stop-color="${clar(C.tronc, 0.2)}"/><stop offset="1" stop-color="${fosc(C.tronc, 0.45)}"/></linearGradient>` +
  `<radialGradient id="G3D-ombra"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".6" stop-color="#000" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>` +
  `<linearGradient id="G3D-brill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>`;

const ombraSuau = (x: number, y: number, rx: number, ry: number) =>
  `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="url(#G3D-ombra)"/>`;
const bolaSuau = (x: number, y: number, r: number, g: string) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#G3D-${g})"/>`;

const COPA: [number, number, number][] = [
  [0, -50, 21],
  [-14, -33, 17],
  [13, -35, 16],
  [1, -27, 13],
];

function arbreSuau(x: number, y: number, s: number, g: string): string {
  let o = ombraSuau(x + 20 * s, y + 1, 40 * s, 13 * s);
  o += `<path d="M${r1(x - 5.5 * s)} ${y} L${r1(x - 3.5 * s)} ${r1(y - 28 * s)} L${r1(x + 3.5 * s)} ${r1(y - 28 * s)} L${r1(x + 5.5 * s)} ${y}Z" fill="url(#G3D-tronc)"/>`;
  for (const [dx, dy, r] of COPA) o += bolaSuau(x + dx * s, y + dy * s, r * s, g);
  return o;
}

function ovellaSuau(x: number, y: number, R: Rand): string {
  const f = R() < 0.5 ? -1 : 1;
  let o = ombraSuau(x + 10, y + 1, 28, 8);
  let g = '';
  for (const [dx, h] of [[-12, 0], [-5, 1], [6, 0], [12, 1]] as const) g += `<rect x="${dx - 1.8}" y="${-10 - h}" width="3.6" height="${10 + h}" rx="1.4" fill="${fosc(C.cap, h * 0.2)}"/>`;
  g += `<ellipse cx="0" cy="-17" rx="20" ry="12.5" fill="url(#G3D-llana)"/>`;
  for (const [dx, dy, r] of [[-11, -25, 6.5], [-2, -28, 7], [8, -26, 6.5]] as const) g += bolaSuau(dx, dy, r, 'llana');
  g += `<ellipse cx="20" cy="-20" rx="6.8" ry="8.2" fill="url(#G3D-cap)"/><ellipse cx="15.5" cy="-25" rx="4" ry="2.2" fill="${C.cap}"/><circle cx="22.5" cy="-22" r="1.2" fill="#fff"/>`;
  return o + `<g transform="translate(${x} ${y}) scale(${f} 1)">${g}</g>`;
}

function matollSuau(x: number, y: number, R: Rand): string {
  let o = ombraSuau(x + 12, y + 1, 30, 9);
  for (const [dx, dy, r] of [[0, -21, 13], [-11, -12, 11.5], [10, -13, 12.5]] as const) o += bolaSuau(x + dx, y + dy, r, 'mata');
  for (let i = 0; i < 5; i++) {
    const bx = x - 14 + R() * 26;
    const by = y - 26 + R() * 18;
    o += `<circle cx="${r1(bx)}" cy="${r1(by)}" r="2.6" fill="${i % 2 ? '#ff5c8a' : '#ffd23f'}"/><circle cx="${r1(bx - 0.8)}" cy="${r1(by - 0.8)}" r=".9" fill="#fff" opacity=".8"/>`;
  }
  return o;
}

function rocaSuau(x: number, y: number, R: Rand): string {
  let o = ombraSuau(x + 10, y + 1, 26, 8);
  o += `<path d="M${x - 18} ${y} Q${x - 21} ${y - 17} ${x - 5} ${y - 22} Q${x + 13} ${y - 25} ${x + 18} ${y - 9} Q${x + 21} ${y} ${x + 9} ${y + 1}Z" fill="url(#G3D-roca)"/>`;
  return o + flors(x, y, R, (fx, fy, c) => `<circle cx="${r1(fx)}" cy="${r1(fy)}" r="3.6" fill="${c}"/><circle cx="${r1(fx - 1)}" cy="${r1(fy - 1)}" r="1.2" fill="#fff" opacity=".85"/><circle cx="${r1(fx)}" cy="${r1(fy)}" r="1.1" fill="#f77f00"/>`);
}

function parasolSuau(x: number, y: number): string {
  let o = ombraSuau(x + 26, y + 1, 40, 12);
  o += `<path d="M${x} ${y} V${y - 52}" stroke="#d8d4cc" stroke-width="3.2" stroke-linecap="round"/><path d="M${x + 1} ${y} V${y - 52}" stroke="#a9a49a" stroke-width="1.2"/>`;
  o += parasol(x, y, (d, c) => `<path d="${d}" fill="${c}"/>`, true);
  return `${o}<circle cx="${x}" cy="${y - 63}" r="3" fill="url(#G3D-cap)"/>`;
}

const SUAU: Prop[] = [
  (x, y, R) => arbreSuau(x, y, 0.95 + R() * 0.3, 'fulla'),
  (x, y, R) => ovellaSuau(x, y, R),
  (x, y, R) => matollSuau(x, y, R),
  (x, y, R) => rocaSuau(x, y, R),
  (x, y, R, v) => (v === 2 ? arbreSuau(x, y, 1 + R() * 0.2, 'tardor') : parasolSuau(x, y)),
];

/* ---------- Facetat: cares planes ---------- */

/** Una gemma: un polígon partit en triangles des d'un punt de dalt a l'esquerra, cada cara amb la seva llum. */
function gemma(cx: number, cy: number, rx: number, ry: number, c: string, n = 7, rot = 0.3): string {
  const top = [cx - rx * 0.2, cy - ry * 0.28];
  const pts = Array.from({ length: n }, (_, i) => {
    const a = rot + (i / n) * TAU;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });
  let o = '';
  for (let i = 0; i < n; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % n]!;
    const m = rot + ((i + 0.5) / n) * TAU;
    const t = (Math.cos(m - LLUM) + 1) / 2;
    const col = t > 0.5 ? clar(c, (t - 0.5) * 0.6) : fosc(c, (0.5 - t) * 0.6);
    o += `<polygon points="${r1(top[0]!)},${r1(top[1]!)} ${r1(p[0]!)},${r1(p[1]!)} ${r1(q[0]!)},${r1(q[1]!)}" fill="${col}" stroke="${col}" stroke-width=".6" stroke-linejoin="round"/>`;
  }
  return o;
}

function ombraFacetada(x: number, y: number, rx: number, ry: number): string {
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * TAU + 0.5;
    return `${r1(x + Math.cos(a) * rx)},${r1(y + Math.sin(a) * ry)}`;
  });
  return `<polygon points="${pts.join(' ')}" fill="rgba(0,0,0,.14)"/>`;
}

function arbreFacetat(x: number, y: number, s: number, c: string): string {
  let o = ombraFacetada(x + 18 * s, y + 1, 32 * s, 9 * s);
  o += `<polygon points="${r1(x - 5 * s)},${y} ${r1(x - 3 * s)},${r1(y - 28 * s)} ${x},${r1(y - 30 * s)} ${x},${y + 1}" fill="${clar(C.tronc, 0.1)}"/><polygon points="${x},${y + 1} ${x},${r1(y - 30 * s)} ${r1(x + 3 * s)},${r1(y - 28 * s)} ${r1(x + 5 * s)},${y}" fill="${fosc(C.tronc, 0.35)}"/>`;
  o += gemma(x, y - 50 * s, 21 * s, 20 * s, c, 7, 0.2);
  o += gemma(x - 14 * s, y - 33 * s, 16 * s, 15 * s, c, 6, 0.6);
  o += gemma(x + 13 * s, y - 34 * s, 16 * s, 15 * s, fosc(c, 0.05), 6, 0.1);
  return o;
}

function ovellaFacetada(x: number, y: number, R: Rand): string {
  const f = R() < 0.5 ? -1 : 1;
  let g = '';
  for (const [dx, h] of [[-12, 0], [-5, 1], [6, 0], [12, 1]] as const) g += `<polygon points="${dx - 2},${-10 - h} ${dx + 2},${-10 - h} ${dx + 1.5},0 ${dx - 1.5},0" fill="${fosc(C.cap, h * 0.2)}"/>`;
  g += gemma(0, -17, 20, 12.5, C.llana, 8, 0.2);
  g += gemma(-8, -25, 8, 6, C.llana, 5, 0.4) + gemma(5, -26, 8, 6, C.llana, 5, 0.1);
  g += gemma(20, -20, 7, 8.5, '#4a403b', 5, 0.3) + `<circle cx="22.5" cy="-22" r="1.2" fill="#fff"/>`;
  return ombraFacetada(x + 10, y + 1, 27, 8) + `<g transform="translate(${x} ${y}) scale(${f} 1)">${g}</g>`;
}

function matollFacetat(x: number, y: number, R: Rand): string {
  let o = ombraFacetada(x + 12, y + 1, 30, 9);
  o += gemma(x, y - 21, 13, 12, C.mata, 6, 0.2) + gemma(x - 11, y - 12, 11.5, 10.5, C.mata, 6, 0.5) + gemma(x + 10, y - 13, 12.5, 11, C.mata, 6, 0.1);
  for (let i = 0; i < 5; i++) {
    const bx = x - 14 + R() * 26;
    const by = y - 26 + R() * 18;
    o += gemma(bx, by, 2.8, 2.8, i % 2 ? '#ff5c8a' : '#ffd23f', 4, 0.8);
  }
  return o;
}

function rocaFacetada(x: number, y: number, R: Rand): string {
  let o = ombraFacetada(x + 10, y + 1, 25, 8);
  o += gemma(x, y - 10, 19, 12, C.roca, 6, 0.4);
  return o + flors(x, y, R, (fx, fy, c) => gemma(fx, fy, 3.8, 3.8, c, 4, 0.785));
}

function parasolFacetat(x: number, y: number): string {
  let o = ombraFacetada(x + 26, y + 1, 40, 12);
  o += `<polygon points="${x - 1.6},${y} ${x - 1.6},${y - 52} ${x},${y - 52} ${x},${y}" fill="#e2ded6"/><polygon points="${x},${y} ${x},${y - 52} ${x + 1.6},${y - 52} ${x + 1.6},${y}" fill="#a9a49a"/>`;
  return o + parasol(x, y, (d, c) => `<path d="${d}" fill="${c}" stroke="${c}" stroke-width=".6" stroke-linejoin="round"/>`, false);
}

const FACETAT: Prop[] = [
  (x, y, R) => arbreFacetat(x, y, 0.95 + R() * 0.3, C.fulla),
  (x, y, R) => ovellaFacetada(x, y, R),
  (x, y, R) => matollFacetat(x, y, R),
  (x, y, R) => rocaFacetada(x, y, R),
  (x, y, R, v) => (v === 2 ? arbreFacetat(x, y, 1 + R() * 0.2, C.tardor) : parasolFacetat(x, y)),
];

/* ---------- Joguina: contorn, ombra pròpia i lluentor ---------- */

const CONTORN = '#2b2340';

/**
 * Un objecte de joguina: primer el contorn de totes les formes juntes (un traç
 * gruixut per sota, que les uneix), després els colors.
 */
const joguina = (formes: string, colors: string) =>
  `<g fill="${CONTORN}" stroke="${CONTORN}" stroke-width="5" stroke-linejoin="round">${formes}</g>${colors}`;

/** Una bola de joguina: la cara fosca, la clara a sobre una mica desplaçada i la lluentor. */
function bolaJoguina(x: number, y: number, r: number, c: string): string {
  return `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${fosc(c, 0.28)}"/><circle cx="${r1(x - r * 0.12)}" cy="${r1(y - r * 0.12)}" r="${r1(r * 0.85)}" fill="${c}"/><ellipse cx="${r1(x - r * 0.38)}" cy="${r1(y - r * 0.42)}" rx="${r1(r * 0.28)}" ry="${r1(r * 0.18)}" fill="#fff" opacity=".7" transform="rotate(-35 ${r1(x - r * 0.38)} ${r1(y - r * 0.42)})"/>`;
}
const cercle = (x: number, y: number, r: number) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}"/>`;

function arbreJoguina(x: number, y: number, s: number, c: string): string {
  const tronc = `<path d="M${r1(x - 5.5 * s)} ${y} L${r1(x - 3.5 * s)} ${r1(y - 28 * s)} L${r1(x + 3.5 * s)} ${r1(y - 28 * s)} L${r1(x + 5.5 * s)} ${y}Z"/>`;
  const formes = tronc + COPA.map(([dx, dy, r]) => cercle(x + dx * s, y + dy * s, r * s)).join('');
  let colors = `<path d="M${r1(x - 5.5 * s)} ${y} L${r1(x - 3.5 * s)} ${r1(y - 28 * s)} L${r1(x + 3.5 * s)} ${r1(y - 28 * s)} L${r1(x + 5.5 * s)} ${y}Z" fill="${C.tronc}"/><path d="M${x + 1} ${y} L${r1(x + 1)} ${r1(y - 28 * s)} L${r1(x + 3.5 * s)} ${r1(y - 28 * s)} L${r1(x + 5.5 * s)} ${y}Z" fill="${fosc(C.tronc, 0.3)}"/>`;
  for (const [dx, dy, r] of COPA) colors += bolaJoguina(x + dx * s, y + dy * s, r * s, c);
  return ombraPla(x + 20 * s, y + 1, 38 * s, 12 * s) + joguina(formes, colors);
}

function ovellaJoguina(x: number, y: number, R: Rand): string {
  const f = R() < 0.5 ? -1 : 1;
  const potes = [[-12, 0], [-5, 1], [6, 0], [12, 1]] as const;
  const llana = [[-11, -25, 6.5], [-2, -28, 7], [8, -26, 6.5]] as const;
  const formes =
    potes.map(([dx, h]) => `<rect x="${dx - 1.8}" y="${-10 - h}" width="3.6" height="${10 + h}" rx="1.4"/>`).join('') +
    `<ellipse cx="0" cy="-17" rx="20" ry="12.5"/>${llana.map(([dx, dy, r]) => cercle(dx, dy, r)).join('')}<ellipse cx="20" cy="-20" rx="6.8" ry="8.2"/>`;
  let colors = potes.map(([dx, h]) => `<rect x="${dx - 1.8}" y="${-10 - h}" width="3.6" height="${10 + h}" rx="1.4" fill="${C.cap}"/>`).join('');
  colors += `<ellipse cx="0" cy="-17" rx="20" ry="12.5" fill="${fosc(C.llana, 0.18)}"/><ellipse cx="-2" cy="-19" rx="17" ry="10" fill="${C.llana}"/>`;
  for (const [dx, dy, r] of llana) colors += bolaJoguina(dx, dy, r, C.llana);
  colors += `<ellipse cx="20" cy="-20" rx="6.8" ry="8.2" fill="${C.cap}"/><ellipse cx="18.5" cy="-23" rx="2.2" ry="1.4" fill="#fff" opacity=".45"/><circle cx="22.5" cy="-21" r="1.6" fill="#fff"/><circle cx="22.9" cy="-21" r=".8" fill="${CONTORN}"/>`;
  return ombraPla(x + 10, y + 1, 27, 8) + `<g transform="translate(${x} ${y}) scale(${f} 1)">${joguina(formes, colors)}</g>`;
}

function matollJoguina(x: number, y: number, R: Rand): string {
  const boles = [[0, -21, 13], [-11, -12, 11.5], [10, -13, 12.5]] as const;
  let colors = boles.map(([dx, dy, r]) => bolaJoguina(x + dx, y + dy, r, C.mata)).join('');
  for (let i = 0; i < 5; i++) {
    const bx = x - 14 + R() * 26;
    const by = y - 26 + R() * 18;
    colors += `<circle cx="${r1(bx)}" cy="${r1(by)}" r="3" fill="${i % 2 ? '#ff5c8a' : '#ffd23f'}" stroke="${CONTORN}" stroke-width="1.4"/>`;
  }
  return ombraPla(x + 12, y + 1, 30, 9) + joguina(boles.map(([dx, dy, r]) => cercle(x + dx, y + dy, r)).join(''), colors);
}

function rocaJoguina(x: number, y: number, R: Rand): string {
  const d = `M${x - 18} ${y} Q${x - 21} ${y - 17} ${x - 5} ${y - 22} Q${x + 13} ${y - 25} ${x + 18} ${y - 9} Q${x + 21} ${y} ${x + 9} ${y + 1}Z`;
  const colors = `<path d="${d}" fill="${fosc(C.roca, 0.25)}"/><path d="M${x - 17} ${y - 2} Q${x - 19} ${y - 17} ${x - 5} ${y - 21} Q${x + 10} ${y - 23} ${x + 14} ${y - 10} Q${x + 8} ${y - 4} ${x - 17} ${y - 2}Z" fill="${C.roca}"/><ellipse cx="${x - 8}" cy="${y - 16}" rx="5" ry="2.4" fill="#fff" opacity=".6" transform="rotate(-20 ${x - 8} ${y - 16})"/>`;
  return (
    ombraPla(x + 10, y + 1, 25, 8) +
    joguina(`<path d="${d}"/>`, colors) +
    flors(x, y, R, (fx, fy, c) => `<circle cx="${r1(fx)}" cy="${r1(fy)}" r="3.8" fill="${c}" stroke="${CONTORN}" stroke-width="1.5"/><circle cx="${r1(fx)}" cy="${r1(fy)}" r="1.2" fill="#f77f00"/>`)
  );
}

function parasolJoguina(x: number, y: number): string {
  const pal = `<rect x="${x - 1.8}" y="${y - 52}" width="3.6" height="52" rx="1.5"/>`;
  const vora = parasol(x, y, (d) => `<path d="${d}"/>`, true);
  const colors = `<rect x="${x - 1.8}" y="${y - 52}" width="3.6" height="52" rx="1.5" fill="#e2ded6"/>` + parasol(x, y, (d, c) => `<path d="${d}" fill="${c}" stroke="${CONTORN}" stroke-width="1.3" stroke-linejoin="round"/>`, true);
  return ombraPla(x + 26, y + 1, 40, 12) + joguina(pal + vora, colors) + bolaJoguina(x, y - 63, 3.2, '#ff5c8a');
}

const JOGUINA: Prop[] = [
  (x, y, R) => arbreJoguina(x, y, 0.95 + R() * 0.3, C.fulla),
  (x, y, R) => ovellaJoguina(x, y, R),
  (x, y, R) => matollJoguina(x, y, R),
  (x, y, R) => rocaJoguina(x, y, R),
  (x, y, R, v) => (v === 2 ? arbreJoguina(x, y, 1 + R() * 0.2, C.tardor) : parasolJoguina(x, y)),
];

/* ---------- Les peces de joc en 3D (la capsa del Remi) ---------- */

/** Com d'aixafat es veu el terra (la mateixa vista una mica de cara que els arbres). */
const K = 0.62;
/** I com d'escurçades es veuen les alçades, amb la mateixa inclinació. */
const KZ = Math.sqrt(1 - K * K);
const r3 = (n: number) => Math.round(n * 1000) / 1000;
/** Els quatre colors de les fitxes (el negre, una mica més clar a dalt perquè es vegi el canto). */
const FITXES = ['#e11d48', '#2563eb', '#f59e0b', '#3f3f46'] as const;
const PUNTS = '#2a1d4a';

/** La matriu que posa el pla de terra local (u, v), girat `rot`, a l'alçada `z`. */
function pla(x: number, y: number, rot: number, z: number): string {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return `matrix(${r3(c)} ${r3(K * s)} ${r3(-s)} ${r3(K * c)} ${r1(x)} ${r1(y - z * KZ)})`;
}
/** Un punt del pla de terra local a la pantalla. */
function aPantalla(x: number, y: number, rot: number, u: number, v: number, z: number): [number, number] {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return [x + c * u - s * v, y + K * (s * u + c * v) - z * KZ];
}

/** L'ombra a terra de cada estil. */
function ombra(estil: Estil3D, x: number, y: number, rx: number, ry: number): string {
  if (estil === 'suau') return ombraSuau(x, y, rx * 1.15, ry * 1.2);
  if (estil === 'facetat') return ombraFacetada(x, y, rx, ry);
  return ombraPla(x, y, rx, ry);
}

/**
 * Una llosa (fitxa, tapa): la cara de dalt amb el que hi ha marcat i, per sota,
 * el canto d'un sol color, fet de capes. `damunt` va dibuixat damunt de la cara
 * de dalt, en coordenades de la peça (el centre és 0, 0).
 */
function llosa(estil: Estil3D, x: number, y: number, rot: number, w: number, d: number, h: number, dalt: string, canto: string, damunt = ''): string {
  const rx = estil === 'facetat' ? 1.2 : Math.min(w, d) * 0.16;
  const rect = `<rect x="${r1(-w / 2)}" y="${r1(-d / 2)}" width="${w}" height="${d}" rx="${r1(rx)}"`;
  const capes: number[] = [];
  for (let z = 0; z < h; z += 1.1) capes.push(z);
  let o = `<g transform="${pla(x + h * 0.7, y + 2, rot, 0)}">${rect} fill="rgba(0,0,0,${estil === 'suau' ? 0.16 : 0.24})"/></g>`;
  if (estil === 'joguina') o += [...capes, h].map((z) => `<g transform="${pla(x, y, rot, z)}">${rect} fill="${CONTORN}" stroke="${CONTORN}" stroke-width="4"/></g>`).join('');
  o += capes.map((z, i) => `<g transform="${pla(x, y, rot, z)}">${rect} fill="${i === 0 ? fosc(canto, 0.18) : canto}"/></g>`).join('');
  const vora = estil === 'joguina' ? ` stroke="${CONTORN}" stroke-width="1.4"` : estil === 'facetat' ? ` stroke="${clar(dalt, 0.25)}" stroke-width=".8"` : '';
  o += `<g transform="${pla(x, y, rot, h)}">${rect} fill="${dalt}"${vora}/>${estil === 'suau' ? `${rect} fill="url(#G3D-brill)"/>` : ''}${damunt}</g>`;
  return o;
}

/** Una fitxa de color amb el número a dalt (i la ratlla de sota, com les del joc). */
function fitxa3D(estil: Estil3D, x: number, y: number, rot: number, c: string, n: number): string {
  const w = 24;
  const d = 31;
  const num = `<text x="0" y="${r1(d * 0.17)}" text-anchor="middle" font-size="19" font-weight="900" font-family="system-ui,sans-serif" fill="#fff"${estil === 'joguina' ? ` stroke="${CONTORN}" stroke-width="1" paint-order="stroke"` : ''}>${n}</text><path d="M-6 ${r1(d * 0.33)} h12" stroke="${fosc(c, 0.35)}" stroke-width="2.2" stroke-linecap="round"/>`;
  return llosa(estil, x, y, rot, w, d, 6, c, fosc(c, 0.32), num);
}

/** Una fitxa de cara avall: el revers de color crema, amb el dibuix del joc. */
function revers3D(estil: Estil3D, x: number, y: number, rot: number): string {
  const dib = `<rect x="-7" y="-10" width="14" height="20" rx="2.5" fill="none" stroke="#d9c7a3" stroke-width="1.4"/><circle cx="0" cy="0" r="2.6" fill="#d9c7a3"/>`;
  return llosa(estil, x, y, rot, 24, 31, 6, '#f2e8cf', '#c9b383', dib);
}

/** Els punts d'una cara de dau, en una cara de mida `m` amb el centre a (cx, cy). */
function punts(valor: number, cx: number, cy: number, m: number): string {
  const P: Record<number, number[][]> = {
    1: [[0, 0]],
    2: [[-1, -1], [1, 1]],
    3: [[-1, -1], [0, 0], [1, 1]],
    4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
    6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  };
  return P[valor]!.map(([a, b]) => `<circle cx="${r1(cx + a! * m * 0.27)}" cy="${r1(cy + b! * m * 0.27)}" r="${r1(m * 0.095)}" fill="${PUNTS}"/>`).join('');
}

/**
 * Un bloc (dau, capsa): les cares dels costats que miren cap a nosaltres, cada
 * una amb la seva llum, i la de dalt. `costat(i)` i `dalt` es dibuixen damunt
 * de cada cara: la d'un costat en coordenades (s, t) amb s al llarg del canto
 * i t cap amunt; la de dalt, en coordenades de la peça.
 */
function bloc(
  estil: Estil3D,
  x: number,
  y: number,
  rot: number,
  w: number,
  d: number,
  h: number,
  c: string,
  fosca: string,
  dalt: string,
  costat: (i: number, ample: number) => string = () => '',
  cDalt = c,
): string {
  const a = w / 2;
  const b = d / 2;
  const cant: [number, number][] = [
    [-a, -b],
    [a, -b],
    [a, b],
    [-a, b],
  ];
  const normals: [number, number][] = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  const cares: { pts: [number, number][]; col: string; m: string; i: number; ample: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const [nu, nv] = normals[i]!;
    const gx = cs * nu - sn * nv;
    const gv = sn * nu + cs * nv;
    if (gv <= 0.02) continue;
    const p = cant[i]!;
    const q = cant[(i + 1) % 4]!;
    const A = aPantalla(x, y, rot, p[0], p[1], 0);
    const B = aPantalla(x, y, rot, q[0], q[1], 0);
    const ample = i % 2 ? d : w;
    // La llum ve de dalt a l'esquerra (nord-oest del terra).
    const t = (-gx - gv) / Math.SQRT2;
    const col = mix(c, fosca, Math.min(0.85, Math.max(0.15, 0.5 - 0.45 * t)));
    cares.push({
      pts: [A, B, [B[0], B[1] - h * KZ], [A[0], A[1] - h * KZ]],
      col,
      m: `matrix(${r3((B[0] - A[0]) / ample)} ${r3((B[1] - A[1]) / ample)} 0 ${r3(-KZ)} ${r1(A[0])} ${r1(A[1])})`,
      i,
      ample,
    });
  }
  const poli = (pts: [number, number][]) => pts.map((p) => `${r1(p[0])},${r1(p[1])}`).join(' ');
  const topPts = cant.map((p) => aPantalla(x, y, rot, p[0], p[1], h));
  let o = '';
  if (estil === 'joguina')
    o += `<g fill="${CONTORN}" stroke="${CONTORN}" stroke-width="5" stroke-linejoin="round">${cares.map((f) => `<polygon points="${poli(f.pts)}"/>`).join('')}<polygon points="${poli(topPts)}"/></g>`;
  const traç = (col: string) =>
    estil === 'joguina' ? ` stroke="${CONTORN}" stroke-width="1.2" stroke-linejoin="round"` : estil === 'suau' ? ` stroke="${col}" stroke-width="2.4" stroke-linejoin="round"` : ` stroke="${col}" stroke-width=".6"`;
  for (const f of cares) o += `<polygon points="${poli(f.pts)}" fill="${f.col}"${traç(f.col)}/><g transform="${f.m}">${costat(f.i, f.ample)}</g>`;
  o += `<polygon points="${poli(topPts)}" fill="${cDalt}"${traç(cDalt)}/>`;
  if (estil === 'suau') o += `<g transform="${pla(x, y, rot, h)}"><rect x="${-a}" y="${-b}" width="${w}" height="${d}" fill="url(#G3D-brill)"/></g>`;
  if (estil === 'facetat') o += `<polyline points="${poli([topPts[3]!, topPts[0]!, topPts[1]!])}" fill="none" stroke="${clar(cDalt, 0.5)}" stroke-width="1"/>`;
  return o + `<g transform="${pla(x, y, rot, h)}">${dalt}</g>`;
}

/** Un dau: un cub amb els punts a les tres cares que es veuen (les oposades sumen 7). */
function dau3D(estil: Estil3D, x: number, y: number, rot: number, valor: number): string {
  const m = 24;
  const altres = [1, 2, 3, 4, 5, 6].filter((v) => v !== valor && v !== 7 - valor);
  const nord = altres[0]!;
  const est = altres.find((v) => v !== nord && v !== 7 - nord)!;
  const cares = [nord, est, 7 - nord, 7 - est];
  return (
    ombra(estil, x + 10, y + 6, 22, 9) +
    bloc(estil, x, y, rot, m, m, m, '#ffffff', '#8f86b0', punts(valor, 0, 0, m), (i, ample) => punts(cares[i]!, ample / 2, m / 2, m))
  );
}

/** La capsa del joc, oberta i plena de fitxes, amb la tapa (la R del Remi) al costat. */
function capsa3D(estil: Estil3D, x: number, y: number, rot: number): string {
  const w = 58;
  const d = 40;
  const h = 15;
  let dins = `<rect x="${-w / 2 + 4}" y="${-d / 2 + 4}" width="${w - 8}" height="${d - 8}" rx="2" fill="#2e1065"/>`;
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 2; j++)
      dins += `<rect x="${-w / 2 + 7 + i * 9.6}" y="${-d / 2 + 7 + j * 13.5}" width="7.4" height="11.5" rx="1.6" fill="${FITXES[(i + j * 2) % 4]}"/><rect x="${-w / 2 + 7 + i * 9.6}" y="${-d / 2 + 16 + j * 13.5}" width="7.4" height="2.5" fill="rgba(0,0,0,.3)"/>`;
  // La tapa, darrere de la capsa i una mica girada (així ocupa poc d'ample).
  const [tx, ty] = aPantalla(x, y, rot, w / 2 - 6, -d / 2 - 26, 0);
  const tapa = llosa(estil, tx, ty, rot + 0.3, 30, 40, 5, '#8b5cf6', '#5b21b6', `<text x="0" y="6" text-anchor="middle" font-size="18" font-weight="900" font-family="system-ui,sans-serif" fill="#fde68a">R</text>`);
  const caixa = ombra(estil, x + 14, y + 8, 42, 14) + bloc(estil, x, y, rot, w, d, h, '#7c3aed', '#3b0f80', dins, () => '', '#8b5cf6');
  return tapa + caixa;
}

const capsaEstil = (estil: Estil3D): Prop[] => [
  (x, y, R) => capsa3D(estil, x, y, R() * 0.7 - 0.35),
  (x, y, R) => {
    const a = fitxa3D(estil, x, y, R() * 1.4 - 0.7, FITXES[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4));
    const b = revers3D(estil, x + 26, y + 14, R() * 1.2);
    return a + b;
  },
  (x, y, R) => {
    // Dues fitxes, una mig damunt de l'altra.
    const c1 = FITXES[Math.floor(R() * 4)]!;
    const c2 = FITXES[Math.floor(R() * 4)]!;
    return fitxa3D(estil, x - 12, y - 8, R() * 6.28, c1, 1 + Math.floor(R() * 4)) + fitxa3D(estil, x + 10, y + 6, R() * 6.28, c2, 1 + Math.floor(R() * 4));
  },
  (x, y, R) => dau3D(estil, x, y, R() * 1.5, 1 + Math.floor(R() * 6)),
];

/** La decoració de la capsa del Remi en 3D, per estil (el mateix ordre que la de sempre). */
export const CAPSA_3D: Record<Estil3D, Prop[]> = { suau: capsaEstil('suau'), facetat: capsaEstil('facetat'), joguina: capsaEstil('joguina') };

/** Els objectes del prat en 3D, per estil (el mateix ordre que els de sempre: arbre, ovella, matoll, roca amb flors, para-sol). */
export const PRAT_3D: Record<Estil3D, Prop[]> = { suau: SUAU, facetat: FACETAT, joguina: JOGUINA };

/** Els degradats que fa servir l'estil (`G3D-` es canvia per un prefix del capítol). */
export const defs3D = (estil: Estil3D) => (estil === 'suau' ? DEFS_SUAU : '');
