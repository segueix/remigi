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
  `<radialGradient id="G3D-ombra"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".6" stop-color="#000" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>`;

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

/** Els objectes del prat en 3D, per estil (el mateix ordre que els de sempre: arbre, ovella, matoll, roca amb flors, para-sol). */
export const PRAT_3D: Record<Estil3D, Prop[]> = { suau: SUAU, facetat: FACETAT, joguina: JOGUINA };

/** Els degradats que fa servir l'estil (`G3D-` es canvia per un prefix del capítol). */
export const defs3D = (estil: Estil3D) => (estil === 'suau' ? DEFS_SUAU : '');
