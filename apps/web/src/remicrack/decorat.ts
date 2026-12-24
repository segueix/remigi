/**
 * Les peces del decorat del camí, **en 3D d'estil joguina** (des del desembre
 * del 2026): les primitives `D` i `E` que fan servir les terres (`ART`), les
 * decoracions de la història (`KITS`), el Nadal i les escenes fetes a mà.
 *
 * L'estil, el mateix per a tot (vegeu `docs/REMICRACK-MES.md`, «L'estil 3D del
 * mapa»):
 *
 * - **Vista una mica de cara**: el terra s'aixafa (`K`) i les alçades s'escurcen
 *   (`KZ`), de manera que es veuen la cara de dalt i les dels costats que miren
 *   cap a nosaltres. Les coses dretes (arbres, cases, fars) creixen cap amunt
 *   des d'on toquen a terra, una mica per sota del punt (x, y) que reben (així
 *   ocupen al mapa més o menys el mateix lloc que els dibuixos plans d'abans).
 * - **Joguina**: un contorn fosc (`O`) que uneix totes les formes d'una peça, la
 *   cara a l'ombra més fosca, la clara una mica desplaçada i una lluentor.
 * - **La llum ve de dalt a l'esquerra**: les cares de l'esquerra i de dalt, més
 *   clares; l'ombra a terra, cap a baix a la dreta (`om`).
 * - **Fitxes i daus**: les fitxes tenen el canto d'un sol color i el número
 *   només a la cara de dalt; els daus són cubs amb els punts a les tres cares
 *   que es veuen (les oposades sumen 7).
 * - Les coses que són planes de debò (rastres, confeti, peixos sota l'aigua,
 *   estanys) es queden planes.
 *
 * Els llums (`glow`, `class="llum"`) es mouen a la capa de sobre i només brillen
 * de nit. Res de `Math.random`: tot surt dels paràmetres o de `R`.
 */

export type Rand = () => number;

const r1 = (n: number) => Math.round(n * 10) / 10;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const TAU = Math.PI * 2;
const RAD = Math.PI / 180;

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
function mix(a: string, b: string, t: number): string {
  const x = hex(a);
  const y = hex(b);
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
const dark = (c: string, t: number) => mix(c, '#000000', t);
const light = (c: string, t: number) => mix(c, '#ffffff', t);

/** Els llums porten `class="llum"`: van a la capa de sobre i només brillen de nit. */
export const glow = (x: number, y: number, r: number) => `<circle class="llum" cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="url(#GLOW)"/>`;

/** Els quatre colors de les fitxes del Remigi. */
export const TILE_COLORS = ['#e11d48', '#2563eb', '#f59e0b', '#27272a'] as const;

/** El contorn de les peces de joguina. */
export const O = '#2b2340';
const OW = 3;

/** L'alçada (en pantalla) de les torres i el cable del telefèric. */
export const PYLON_H = 24;

/** Com d'aixafat es veu el terra i com d'escurçades les alçades (la mateixa inclinació). */
const K = 0.62;
const KZ = Math.sqrt(1 - K * K);

/* ---------- Les eines ---------- */

/** Una peça de joguina: primer el contorn de totes les formes juntes (un traç gruixut per sota), després els colors. */
function toy(formes: string, colors: string, ow = OW): string {
  return `<g fill="${O}" stroke="${O}" stroke-width="${ow}" stroke-linejoin="round" stroke-linecap="round">${formes}</g>${colors}`;
}
/** L'ombra a terra, cap a baix a la dreta. */
const om = (x: number, y: number, rx: number, ry: number, c = 'rgba(0,0,0,.22)') =>
  `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${c}"/>`;
const cir = (x: number, y: number, r: number) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}"/>`;
const ell = (x: number, y: number, rx: number, ry: number) => `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}"/>`;
const pts = (p: [number, number][]) => p.map(([a, b]) => `${r1(a)},${r1(b)}`).join(' ');

/** Els colors d'una bola: la cara fosca, la clara desplaçada amunt a l'esquerra i la lluentor. */
function bolaP(x: number, y: number, r: number, c: string, ombra = dark(c, 0.28)): string {
  let o = `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${ombra}"/><circle cx="${r1(x - r * 0.12)}" cy="${r1(y - r * 0.12)}" r="${r1(r * 0.85)}" fill="${c}"/>`;
  if (r >= 2.5) {
    const hx = x - r * 0.38;
    const hy = y - r * 0.42;
    o += `<ellipse cx="${r1(hx)}" cy="${r1(hy)}" rx="${r1(r * 0.28)}" ry="${r1(r * 0.17)}" fill="#fff" opacity=".7" transform="rotate(-35 ${r1(hx)} ${r1(hy)})"/>`;
  }
  return o;
}
/** Un grup de boles amb un sol contorn (copes d'arbre, matolls, ninots). Cada bola pot portar el seu color. */
function boles(list: readonly (readonly [number, number, number, string?])[], c: string, ombra?: string): string {
  return toy(
    list.map(([x, y, r]) => cir(x, y, r)).join(''),
    list.map(([x, y, r, cc]) => bolaP(x, y, r, cc ?? c, cc ? undefined : ombra)).join(''),
  );
}
/** Un ou o una bola aixafada. */
function ou(x: number, y: number, rx: number, ry: number, c: string): string {
  return toy(
    ell(x, y, rx, ry),
    `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${dark(c, 0.28)}"/><ellipse cx="${r1(x - rx * 0.12)}" cy="${r1(y - ry * 0.12)}" rx="${r1(rx * 0.85)}" ry="${r1(ry * 0.85)}" fill="${c}"/><ellipse cx="${r1(x - rx * 0.4)}" cy="${r1(y - ry * 0.45)}" rx="${r1(rx * 0.25)}" ry="${r1(ry * 0.16)}" fill="#fff" opacity=".65"/>`,
  );
}

/** Un cilindre dret: la base a (x, y), `h` d'alt (en píxels de pantalla). `dalt`, dibuixat a la tapa. */
function cil(x: number, y: number, r: number, h: number, c: string, dalt = '', ry = r * 0.42): string {
  const body = `M${r1(x - r)} ${r1(y - h)} V${r1(y)} A${r1(r)} ${r1(ry)} 0 0 0 ${r1(x + r)} ${r1(y)} V${r1(y - h)} A${r1(r)} ${r1(ry)} 0 0 0 ${r1(x - r)} ${r1(y - h)}Z`;
  const lit = `M${r1(x - r)} ${r1(y - h)} V${r1(y)} A${r1(r * 0.72)} ${r1(ry)} 0 0 0 ${r1(x + r * 0.44)} ${r1(y)} V${r1(y - h)}Z`;
  return toy(
    `<path d="${body}"/>${ell(x, y - h, r, ry)}`,
    `<path d="${body}" fill="${dark(c, 0.3)}"/><path d="${lit}" fill="${c}"/>${h > 4 ? `<rect x="${r1(x - r * 0.72)}" y="${r1(y - h + ry)}" width="${r1(Math.max(0.8, r * 0.16))}" height="${r1(Math.max(0, h - ry * 1.4))}" fill="#fff" opacity=".35"/>` : ''}<ellipse cx="${r1(x)}" cy="${r1(y - h)}" rx="${r1(r)}" ry="${r1(ry)}" fill="${light(c, 0.14)}" stroke="${O}" stroke-width=".9"/>${dalt}`,
  );
}
/** Un con dret (avets, cims): la base a (x, y). */
function con(x: number, y: number, r: number, h: number, c: string, ry = r * 0.38): string {
  const body = `M${r1(x - r)} ${r1(y)} A${r1(r)} ${r1(ry)} 0 0 0 ${r1(x + r)} ${r1(y)} L${r1(x)} ${r1(y - h)}Z`;
  const lit = `M${r1(x - r)} ${r1(y)} A${r1(r)} ${r1(ry)} 0 0 0 ${r1(x - r * 0.08)} ${r1(y + ry * 0.997)} L${r1(x)} ${r1(y - h)}Z`;
  return toy(`<path d="${body}"/>`, `<path d="${body}" fill="${dark(c, 0.3)}"/><path d="${lit}" fill="${c}"/><path d="M${r1(x - r * 0.15)} ${r1(y - h * 0.82)} L${r1(x - r * 0.55)} ${r1(y - h * 0.18)}" stroke="#fff" stroke-width="${r1(Math.max(0.8, r * 0.12))}" stroke-linecap="round" opacity=".4"/>`);
}
/** Una cúpula (barret de bolet, la del far): la base a (x, y). */
function cupula(x: number, y: number, r: number, h: number, c: string, extra = ''): string {
  const d = `M${r1(x - r)} ${r1(y)} A${r1(r)} ${r1(h)} 0 0 1 ${r1(x + r)} ${r1(y)} Q${r1(x)} ${r1(y + h * 0.35)} ${r1(x - r)} ${r1(y)}Z`;
  const lit = `M${r1(x - r * 0.92)} ${r1(y - h * 0.05)} A${r1(r * 0.8)} ${r1(h * 0.9)} 0 0 1 ${r1(x + r * 0.55)} ${r1(y - h * 0.15)} Q${r1(x)} ${r1(y + h * 0.1)} ${r1(x - r * 0.92)} ${r1(y - h * 0.05)}Z`;
  return toy(`<path d="${d}"/>`, `<path d="${d}" fill="${dark(c, 0.28)}"/><path d="${lit}" fill="${c}"/>${extra}<ellipse cx="${r1(x - r * 0.4)}" cy="${r1(y - h * 0.62)}" rx="${r1(r * 0.22)}" ry="${r1(h * 0.14)}" fill="#fff" opacity=".65"/>`);
}

/** La matriu que posa el pla de terra local (u, v), girat `rot` (radiants), a l'alçada `z`. */
function pla(x: number, y: number, rot: number, z: number): string {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return `matrix(${r3(c)} ${r3(K * s)} ${r3(-s)} ${r3(K * c)} ${r1(x)} ${r1(y - z * KZ)})`;
}
/** Un punt del pla de terra local a la pantalla. */
function aP(x: number, y: number, rot: number, u: number, v: number, z: number): [number, number] {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return [x + c * u - s * v, y + K * (s * u + c * v) - z * KZ];
}

/**
 * Una forma plana amb gruix (fitxa, tapa, barca, illeta): el canto d'un sol
 * color, fet de capes, i la cara de dalt. `forma` és un element SVG sense
 * tancar (`<rect …`, `<path …`) en coordenades del pla; `damunt` va dibuixat
 * a la cara de dalt.
 */
function extr(x: number, y: number, rot: number, h: number, forma: string, dalt: string, canto: string, damunt = '', z0 = 0, ombra = true): string {
  const capes: number[] = [];
  for (let z = 0; z < h; z += 1.1) capes.push(z0 + z);
  let o = ombra && z0 === 0 ? `${forma} transform="${pla(x + h * 0.6 + 1.2, y + 1.2, rot, 0)}" fill="rgba(0,0,0,.24)"/>` : '';
  o += [...capes, z0 + h].map((z) => `${forma} transform="${pla(x, y, rot, z)}" fill="${O}" stroke="${O}" stroke-width="${OW}" stroke-linejoin="round"/>`).join('');
  o += capes.map((z, i) => `${forma} transform="${pla(x, y, rot, z)}" fill="${i === 0 ? dark(canto, 0.18) : canto}"/>`).join('');
  return `${o}<g transform="${pla(x, y, rot, z0 + h)}">${forma} fill="${dalt}" stroke="${O}" stroke-width="1"/>${damunt}</g>`;
}
/** Una llosa rectangular amb les cantonades arrodonides. */
function llosa(x: number, y: number, rot: number, w: number, d: number, h: number, dalt: string, canto: string, damunt = '', z0 = 0, rx = Math.min(w, d) * 0.16): string {
  return extr(x, y, rot, h, `<rect x="${r1(-w / 2)}" y="${r1(-d / 2)}" width="${r1(w)}" height="${r1(d)}" rx="${r1(rx)}"`, dalt, canto, damunt, z0);
}

/**
 * Un bloc (dau, capsa, parets): les cares dels costats que miren cap a nosaltres,
 * cada una amb la seva llum, i la de dalt. `costat(i, ample)` es dibuixa a cada
 * cara d'un costat, en coordenades amb l'origen a dalt a l'esquerra (x cap a la
 * dreta, y cap avall, `ample` × `h`); `dalt`, a la de dalt (el centre és 0, 0).
 */
function bloc(
  x: number,
  y: number,
  rot: number,
  w: number,
  d: number,
  h: number,
  c: string,
  fosca: string,
  dalt = '',
  costat: (i: number, ample: number) => string = () => '',
  cDalt = c,
  z0 = 0,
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
  const cares: { p: [number, number][]; col: string; m: string; i: number; ample: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const [nu, nv] = normals[i]!;
    const gx = cs * nu - sn * nv;
    const gv = sn * nu + cs * nv;
    if (gv <= 0.02) continue;
    const p = cant[i]!;
    const q = cant[(i + 1) % 4]!;
    let A = aP(x, y, rot, p[0], p[1], z0);
    let B = aP(x, y, rot, q[0], q[1], z0);
    const ample = i % 2 ? d : w;
    // La llum ve de dalt a l'esquerra (nord-oest del terra).
    const t = (-gx - gv) / Math.SQRT2;
    const col = mix(c, fosca, Math.min(0.7, Math.max(0.15, 0.5 - 0.45 * t)));
    const face: [number, number][] = [A, B, [B[0], B[1] - h * KZ], [A[0], A[1] - h * KZ]];
    // El dibuix de la cara, sempre d'esquerra a dreta (que els números no surtin girats).
    if (B[0] < A[0]) [A, B] = [B, A];
    cares.push({
      p: face,
      col,
      m: `matrix(${r3((B[0] - A[0]) / ample)} ${r3((B[1] - A[1]) / ample)} 0 ${r3(KZ)} ${r1(A[0])} ${r1(A[1] - h * KZ)})`,
      i,
      ample,
    });
  }
  const top = cant.map((p) => aP(x, y, rot, p[0], p[1], z0 + h));
  let o = `<g fill="${O}" stroke="${O}" stroke-width="${OW + 1}" stroke-linejoin="round">${cares.map((f) => `<polygon points="${pts(f.p)}"/>`).join('')}<polygon points="${pts(top)}"/></g>`;
  for (const f of cares) o += `<polygon points="${pts(f.p)}" fill="${f.col}" stroke="${O}" stroke-width="1" stroke-linejoin="round"/><g transform="${f.m}">${costat(f.i, f.ample)}</g>`;
  o += `<polygon points="${pts(top)}" fill="${cDalt}" stroke="${O}" stroke-width="1" stroke-linejoin="round"/>`;
  return o + `<g transform="${pla(x, y, rot, z0 + h)}">${dalt}</g>`;
}

/**
 * Una casa: les parets (un bloc, amb la porta i la finestra a la façana) i la
 * teulada de dues aigües. `h` i `rh` (l'alçada de la teulada) en unitats del
 * món. Torna també on és la finestra, per encendre-la de nit.
 */
function casa(
  x: number,
  y: number,
  rot: number,
  w: number,
  d: number,
  h: number,
  paret: string,
  teulada: string,
  rh: number,
  opts: { xemeneia?: boolean; finestra?: string; porta?: string; ratlles?: boolean } = {},
): { svg: string; llum: [number, number] } {
  const finestra = opts.finestra ?? '#ffe08a';
  const porta = opts.porta ?? '#7a4a2a';
  const facana = (i: number, ample: number) =>
    i === 2
      ? `<rect x="${r1(ample * 0.18)}" y="${r1(h * 0.38)}" width="${r1(ample * 0.2)}" height="${r1(h * 0.62)}" rx="1" fill="${porta}" stroke="${O}" stroke-width=".9"/><rect x="${r1(ample * 0.55)}" y="${r1(h * 0.25)}" width="${r1(ample * 0.24)}" height="${r1(h * 0.34)}" rx=".8" fill="${finestra}" stroke="${O}" stroke-width=".9"/><path d="M${r1(ample * 0.67)} ${r1(h * 0.25)} v${r1(h * 0.34)}" stroke="${O}" stroke-width=".6"/>`
      : `<rect x="${r1(ample * 0.38)}" y="${r1(h * 0.28)}" width="${r1(ample * 0.24)}" height="${r1(h * 0.32)}" rx=".8" fill="${finestra}" stroke="${O}" stroke-width=".9"/>`;
  let o = bloc(x, y, rot, w, d, h, paret, dark(paret, 0.32), '', facana);
  const e = 2.2;
  const W = w / 2 + e;
  const D = d / 2 + e;
  const P = (u: number, v: number, z: number) => aP(x, y, rot, u, v, z);
  const nord: [number, number][] = [P(-W, -D, h), P(W, -D, h), P(W, 0, h + rh), P(-W, 0, h + rh)];
  const sud: [number, number][] = [P(-W, D, h), P(W, D, h), P(W, 0, h + rh), P(-W, 0, h + rh)];
  const gables: [number, number][][] = [];
  if (Math.sin(rot) > 0.02) gables.push([P(w / 2, -d / 2, h), P(w / 2, d / 2, h), P(w / 2, 0, h + rh)]);
  if (Math.sin(rot) < -0.02) gables.push([P(-w / 2, -d / 2, h), P(-w / 2, d / 2, h), P(-w / 2, 0, h + rh)]);
  const formes = [...gables, nord, sud].map((p) => `<polygon points="${pts(p)}"/>`).join('');
  let colors = gables.map((p) => `<polygon points="${pts(p)}" fill="${dark(paret, 0.25)}" stroke="${O}" stroke-width="1" stroke-linejoin="round"/>`).join('');
  colors += `<polygon points="${pts(nord)}" fill="${light(teulada, 0.12)}" stroke="${O}" stroke-width="1" stroke-linejoin="round"/><polygon points="${pts(sud)}" fill="${teulada}" stroke="${O}" stroke-width="1" stroke-linejoin="round"/>`;
  if (opts.ratlles !== false)
    for (let i = 1; i < 6; i++) {
      const u = -W + (2 * W * i) / 6;
      const [ax, ay] = P(u, D, h);
      const [bx, by] = P(u, 0.6, h + rh * 0.97);
      colors += `<path d="M${r1(ax)} ${r1(ay)} L${r1(bx)} ${r1(by)}" stroke="${dark(teulada, 0.25)}" stroke-width=".8" opacity=".8"/>`;
    }
  const [rx0, ry0] = P(-W, D, h);
  const [rx1, ry1] = P(W, D, h);
  colors += `<path d="M${r1(rx0)} ${r1(ry0)} L${r1(rx1)} ${r1(ry1)}" stroke="${light(teulada, 0.3)}" stroke-width="1.2" opacity=".7"/>`;
  o += toy(formes, colors, OW + 1);
  if (opts.xemeneia) {
    const [cx, cy] = P(w * 0.22, -d * 0.12, 0);
    o += bloc(cx, cy, rot, 4.5, 4.5, 7, '#9a8a7a', '#4a3f36', '', () => '', '#5a4e44', h + rh * 0.55);
  }
  return { svg: o, llum: P(w * 0.12, d / 2, h * 0.45) };
}

/** Un para-sol: llesques de colors al voltant del pal, les de darrere primer i cada una amb la seva llum. */
function parasol(x: number, y: number, s: number, c1: string, c2: string): string {
  const ay = y - 31 * s;
  const cy = y - 20 * s;
  const rx = 17 * s;
  const ry = 5 * s;
  const n = 8;
  const L = Math.atan2(-1, -1);
  const ll = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
    const b = ((i + 1) / n) * TAU;
    const m = (a + b) / 2;
    const t = (Math.cos(m - L) + 1) / 2;
    const base = i % 2 ? c1 : c2;
    const col = t > 0.5 ? light(base, (t - 0.5) * 0.5) : dark(base, (0.5 - t) * 0.45);
    const d = `M${r1(x)} ${r1(ay)} L${r1(x + Math.cos(a) * rx)} ${r1(cy + Math.sin(a) * ry)} Q${r1(x + Math.cos(m) * rx * 1.05)} ${r1(cy + Math.sin(m) * ry * 1.05 + 2.5 * s)} ${r1(x + Math.cos(b) * rx)} ${r1(cy + Math.sin(b) * ry)}Z`;
    return { z: Math.sin(m), d, col };
  }).sort((p, q) => p.z - q.z);
  return (
    om(x + 12 * s, y, 18 * s, 5.5 * s) +
    toy(
      `<rect x="${r1(x - 1.1 * s)}" y="${r1(y - 26 * s)}" width="${r1(2.2 * s)}" height="${r1(26 * s)}" rx="1"/>${ll.map((l) => `<path d="${l.d}"/>`).join('')}`,
      `<rect x="${r1(x - 1.1 * s)}" y="${r1(y - 26 * s)}" width="${r1(2.2 * s)}" height="${r1(26 * s)}" rx="1" fill="#e2ded6"/>${ll.map((l) => `<path d="${l.d}" fill="${l.col}" stroke="${O}" stroke-width=".9" stroke-linejoin="round"/>`).join('')}${bolaP(x, ay - 1.2 * s, 1.8 * s, c1)}`,
    )
  );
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
  return P[valor]!.map(([a, b]) => `<circle cx="${r1(cx + a! * m * 0.27)}" cy="${r1(cy + b! * m * 0.27)}" r="${r1(m * 0.1)}" fill="#2a1d4a"/>`).join('');
}

/** Un dau: un cub amb els punts a les tres cares que es veuen (les oposades sumen 7). */
function dau(x: number, y: number, rot: number, valor: number, m = 14, z0 = 0): string {
  const altres = [1, 2, 3, 4, 5, 6].filter((v) => v !== valor && v !== 7 - valor);
  const nord = altres[0]!;
  const est = altres.find((v) => v !== nord && v !== 7 - nord)!;
  const cares = [nord, est, 7 - nord, 7 - est];
  return (
    (z0 === 0 ? om(x + m * 0.45, y + m * 0.3, m * 0.95, m * 0.38) : '') +
    bloc(x, y, rot, m, m, m, '#ffffff', '#8f86b0', punts(valor, 0, 0, m), (i, ample) => punts(cares[i]!, ample / 2, m / 2, m), '#ffffff', z0)
  );
}

/** La fitxa del joc (de cara amunt): el canto d'un sol color i el número només a dalt, amb la ratlla de sota. */
function fitxa(x: number, y: number, rot: number, c: string, label: string | number, z0 = 0): string {
  const dalt = c === '#27272a' ? '#3f3f46' : c;
  const w = 16;
  const d = 21;
  const txt = `<text x="0" y="${r1(d * 0.17)}" text-anchor="middle" font-size="12.5" font-weight="900" font-family="system-ui,sans-serif" fill="#fff" stroke="${O}" stroke-width=".8" paint-order="stroke">${label}</text><path d="M-4 ${r1(d * 0.34)} h8" stroke="${dark(dalt, 0.4)}" stroke-width="1.6" stroke-linecap="round"/>`;
  return llosa(x, y, rot, w, d, 4, dalt, dark(dalt, 0.32), txt, z0);
}
/** Una fitxa dreta (al faristol): el número a la cara del davant. */
function fitxaDreta(x: number, y: number, rot: number, c: string, n: number, z0: number): string {
  const dalt = c === '#27272a' ? '#3f3f46' : c;
  return bloc(x, y, rot, 14, 3.5, 19, dalt, dark(dalt, 0.6), '', (i, ample) => (i === 2 ? `<text x="${r1(ample / 2)}" y="13" text-anchor="middle" font-size="11" font-weight="900" font-family="system-ui,sans-serif" fill="#fff" stroke="${O}" stroke-width=".7" paint-order="stroke">${n}</text>` : ''), dalt, z0);
}

/** Una corona daurada, dreta (base a x, y). */
function corona(x: number, y: number, s: number): string {
  const P = (a: number, b: number): [number, number] => [x + a * s, y + b * s];
  const darrere: [number, number][] = [P(-11, -2), P(-12, -13), P(-6, -8), P(0, -16), P(6, -8), P(12, -13), P(11, -2)];
  const davant = `M${pts([P(-12, 0), P(-13, -11), P(-6, -5), P(0, -14), P(6, -5), P(13, -11), P(12, 0)]).split(' ').join(' L')} Q${r1(x)} ${r1(y + 4 * s)} ${r1(x - 12 * s)} ${r1(y)}Z`;
  return toy(
    `<polygon points="${pts(darrere)}"/><path d="${davant}"/>`,
    `<polygon points="${pts(darrere)}" fill="#b98a10"/><path d="${davant}" fill="#facc15" stroke="${O}" stroke-width=".9" stroke-linejoin="round"/><path d="M${r1(x - 11 * s)} ${r1(y - 2.5 * s)} Q${r1(x)} ${r1(y + 1.2 * s)} ${r1(x + 11 * s)} ${r1(y - 2.5 * s)}" stroke="#a16207" stroke-width="${r1(1.4 * s)}" fill="none"/>${bolaP(x, y - 4 * s, 2.2 * s, '#e11d48')}${bolaP(x - 7 * s, y - 3 * s, 1.5 * s, '#2563eb')}${bolaP(x + 7 * s, y - 3 * s, 1.5 * s, '#16a34a')}<path d="M${r1(x - 9 * s)} ${r1(y - 9 * s)} l2 4" stroke="#fff" stroke-width="1" opacity=".7"/>`,
  );
}

/** Un ninot de neu (base a x, y), amb botons i un nas de pastanaga. */
function ninot(x: number, y: number, botons: readonly string[] = ['#2a2a2a', '#2a2a2a']): string {
  const by = y + 6;
  const blau = '#a9bfdc';
  let o = om(x + 8, by, 13, 4.5, 'rgba(60,80,120,.25)');
  o += boles([[x, by - 7, 8], [x, by - 16.5, 6], [x, by - 24.5, 4.6]], '#ffffff', blau);
  o += `<path d="M${x - 5.5} ${r1(by - 21)} q5.5 2.5 11 0 l.6 2.4 q-6 2.6 -12.2 0z" fill="#e63946" stroke="${O}" stroke-width=".9"/><path d="M${x + 3.5} ${r1(by - 20)} l1.5 6 l2.5 -.6 l-1.3 -5.6z" fill="#e63946" stroke="${O}" stroke-width=".9"/>`;
  o += `<path d="M${x + 1} ${r1(by - 24.5)} l6 1 l-6 1.4z" fill="#f77f00" stroke="${O}" stroke-width=".7" stroke-linejoin="round"/><circle cx="${x - 1.6}" cy="${r1(by - 26)}" r=".8" fill="${O}"/><circle cx="${x + 1.4}" cy="${r1(by - 26.2)}" r=".8" fill="${O}"/>`;
  botons.forEach((c, i) => (o += `<circle cx="${r1(x - 0.5)}" cy="${r1(by - 15 + i * 4)}" r="1.3" fill="${c}" stroke="${O}" stroke-width=".6"/>`));
  return o;
}

/** Les pinzellades d'un traç gruixut amb contorn (potes, colls, troncs prims). */
const traç = (d: string, w: number, c: string) =>
  `<path d="${d}" fill="none" stroke="${O}" stroke-width="${r1(w + OW)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${r1(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** Una illeta de roca amb gruix: l'escuma, la roca i una mica de verd a dalt. */
function illeta(x: number, y: number, R: Rand, s: number): string {
  const k = Math.floor(R() * 7);
  const forma = (kk: number, rr: number) =>
    `M${Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * TAU;
      const v = rr * (0.75 + ((i * 37 + kk) % 7) / 20);
      return `${r1(Math.cos(a) * v * 1.3 * s)} ${r1((Math.sin(a) * v * s) / K)}`;
    }).join(' L')}Z`;
  const escuma = `<g transform="${pla(x, y, 0, 0)}"><path d="${forma(k, 22)}" fill="rgba(255,255,255,.55)"/></g>`;
  return escuma + extr(x, y, 0, 5 * s, `<path d="${forma(k, 17)}"`, '#bdb3a3', '#8f8576', `<path d="${forma(k + 5, 8)}" fill="#6f9a4a" stroke="${O}" stroke-width=".8"/>`);
}

/* ---------- El decorat de sempre (capítols 1–10 i el mode automàtic) ---------- */

/** Una forma tancada i suau (estanys, illes, boscos): un cercle deformat de manera fixa. */
export function blob(cx: number, cy: number, rx: number, ry: number, seed: number, wob = 0.16, n = 14): string {
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * (Math.PI * 2);
    const w = 1 + wob * Math.sin(seed * 3.1 + i * 2.3) + wob * 0.6 * Math.cos(seed * 1.7 + i * 4.1);
    return [cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w] as const;
  });
  const mid = (a: readonly [number, number], b: readonly [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = pts[i]!;
    const m = mid(p, pts[(i + 1) % n]!);
    if (i === 0) d += `M${r1(mid(pts[n - 1]!, p)[0])} ${r1(mid(pts[n - 1]!, p)[1])}`;
    d += ` Q${r1(p[0])} ${r1(p[1])} ${r1(m[0])} ${r1(m[1])}`;
  }
  return `${d}Z`;
}

/**
 * Una conca d'aigua (o de gel) enfonsada al terra: la riba amb el contorn, la
 * paret de dins que es veu a la banda de dalt i l'aigua, més avall.
 */
function conca(x: number, y: number, rx: number, ry: number, riba: string, paret: string, aigua: string, lluu: string, seed: number): string {
  // Mai rodona: la mateixa forma irregular (amb la mateixa llavor) per a la riba, la paret i l'aigua.
  // Una aurèola humida al voltant fon la riba amb el terra: l'estany no sembla enganxat a sobre.
  return (
    `<path d="${blob(x, y + 2, rx + 13, ry + 9, seed, 0.13, 11)}" fill="${paret}" opacity=".16"/>` +
    `<path d="${blob(x, y + 1, rx + 8.5, ry + 6.5, seed, 0.13, 11)}" fill="${riba}" opacity=".55"/>` +
    `<path d="${blob(x, y, rx + 5, ry + 4, seed, 0.13, 11)}" fill="${riba}" stroke="${O}" stroke-opacity=".7" stroke-width="1.8"/>` +
    `<path d="${blob(x, y, rx, ry, seed, 0.13, 11)}" fill="${paret}" stroke="${O}" stroke-width="1"/>` +
    `<path d="${blob(x, y + ry * 0.2, rx * 0.96, ry * 0.8, seed, 0.13, 11)}" fill="${aigua}"/>` +
    `<ellipse cx="${r1(x - rx * 0.25)}" cy="${r1(y + ry * 0.35)}" rx="${r1(rx * 0.4)}" ry="${r1(ry * 0.18)}" fill="${lluu}" opacity=".7"/>`
  );
}

/**
 * Un pantalà o una passera de fusta, de `xa` a `xb` (en horitzontal), amb els
 * pals a sota i els taulons amb gruix. `d`: l'amplada (en unitats del terra).
 */
function pantala(xa: number, xb: number, y: number, d = 18, z = 8): string {
  const [a, b] = xa < xb ? [xa, xb] : [xb, xa];
  const n = Math.max(2, Math.round((b - a) / 10));
  const pas = (b - a) / n;
  let o = `<rect x="${r1(a + 4)}" y="${r1(y - d * K * 0.5 + 3)}" width="${r1(b - a)}" height="${r1(d * K)}" rx="3" fill="rgba(0,0,0,.2)"/>`;
  for (const v of [-d / 2 + 2, d / 2 - 2])
    for (let px = a + 3; px <= b - 2; px += 22) {
      const [cx, cy] = aP(px, y, 0, 0, v, 0);
      o += cil(cx, cy, 2.3, z * KZ + 1, '#6b4423');
    }
  for (let i = 0; i < n; i++) o += llosa(a + pas * (i + 0.5), y, 0, pas - 1.2, d, 1.6, i % 2 ? '#c98a45' : '#b77d3e', '#7a4a2a', '', z, 0.8);
  return o;
}

/** Els tons de la flor de l'ametller: tres per a la capçada i el del cor de la flor. */
export const FLOR_ROSA = ['#f9bfd3', '#fcdbe6', '#f3a3bf', '#d6336c'] as const;
export const FLOR_BLANCA = ['#fdeef3', '#ffffff', '#f8d3df', '#e0557f'] as const;

/** Pètals escampats en una el·lipse, tots en un sol camí (un node): cada un, una fulleta girada. */
function petals(x: number, y: number, rx: number, ry: number, n: number, seed: number, s = 1): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = seed * 1.31 + i * 2.39996;
    const r = Math.sqrt((i + 0.5) / n);
    const px = x + Math.cos(a) * rx * r;
    const py = y + Math.sin(a) * ry * r;
    const g = Math.sin(seed + i * 5.3) * Math.PI;
    const [ux, uy] = [Math.cos(g) * 2.5 * s, Math.sin(g) * 1.7 * s];
    const [vx, vy] = [-Math.sin(g) * 1.7 * s, Math.cos(g) * 1.2 * s];
    d += `M${r1(px - ux)} ${r1(py - uy)}Q${r1(px + vx * 1.6)} ${r1(py + vy * 1.6)} ${r1(px + ux)} ${r1(py + uy)}Q${r1(px - vx * 1.6)} ${r1(py - vy * 1.6)} ${r1(px - ux)} ${r1(py - uy)}Z`;
  }
  return d;
}

/** Flors obertes de cinc pètals, vistes de cara (tres nodes per a totes): els pètals, el cor i els estams. */
function flowers(at: readonly (readonly [number, number])[], s: number, cor: string): string {
  let fulles = '';
  let cors = '';
  at.forEach(([x, y], i) => {
    for (let k = 0; k < 5; k++) {
      const a = i * 0.9 + (k * TAU) / 5;
      const [cx, cy] = [x + Math.cos(a) * s, y + Math.sin(a) * s];
      const r = s * 0.82;
      fulles += `M${r1(cx - r)} ${r1(cy)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0`;
    }
    const r = s * 0.55;
    cors += `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0`;
  });
  return `<path d="${fulles}" fill="#fff" stroke="${cor}" stroke-opacity=".55" stroke-width="${r1(Math.max(0.5, s * 0.3))}"/><path d="${fulles}" fill="#fff"/><path d="${cors}" fill="${cor}"/>`;
}

/** Una capçada de flor: boles amb un sol contorn i l'ombra rosada (la grisa de `boles` embrutaria el blanc). */
function bloom(list: readonly (readonly [number, number, number, string])[], ow = OW): string {
  return toy(list.map(([x, y, r]) => cir(x, y, r)).join(''), list.map(([x, y, r, c]) => bolaP(x, y, r, c, mix(c, '#b8386f', 0.36))).join(''), ow);
}

/** Una abella, de perfil. */
function bee(x: number, y: number): string {
  return `<ellipse cx="${r1(x + 0.4)}" cy="${r1(y - 1.7)}" rx="1.7" ry="1.2" fill="#e8f6ff" stroke="${O}" stroke-width=".5"/><ellipse cx="${r1(x)}" cy="${r1(y)}" rx="2.3" ry="1.6" fill="#ffd23f" stroke="${O}" stroke-width=".7"/><path d="M${r1(x - 0.6)} ${r1(y - 1.4)} v2.8 M${r1(x + 0.8)} ${r1(y - 1.3)} v2.6" stroke="${O}" stroke-width=".7"/>`;
}

export const D = {
  tree(x: number, y: number, s: number, c = '#3f8f3a') {
    const by = y + 9 * s;
    const tr = `M${r1(x - 2.6 * s)} ${r1(by)} L${r1(x - 1.7 * s)} ${r1(by - 15 * s)} L${r1(x + 1.7 * s)} ${r1(by - 15 * s)} L${r1(x + 2.6 * s)} ${r1(by)}Z`;
    return (
      om(x + 9 * s, by, 16 * s, 5 * s) +
      toy(`<path d="${tr}"/>`, `<path d="${tr}" fill="#8a5a33"/><path d="M${x} ${r1(by)} L${x} ${r1(by - 15 * s)} L${r1(x + 1.7 * s)} ${r1(by - 15 * s)} L${r1(x + 2.6 * s)} ${r1(by)}Z" fill="#5f3c20"/>`) +
      boles(
        [
          [x, by - 27 * s, 10 * s],
          [x - 8.5 * s, by - 18 * s, 8.5 * s],
          [x + 8 * s, by - 19 * s, 8 * s],
          [x + 1 * s, by - 14 * s, 6.5 * s],
        ],
        c,
      )
    );
  },
  pine(x: number, y: number, s: number, c = '#2f6a3a') {
    const by = y + 8 * s;
    return (
      om(x + 8 * s, by, 13 * s, 4.5 * s) +
      toy(`<rect x="${r1(x - 1.6 * s)}" y="${r1(by - 4 * s)}" width="${r1(3.2 * s)}" height="${r1(4 * s)}"/>`, `<rect x="${r1(x - 1.6 * s)}" y="${r1(by - 4 * s)}" width="${r1(3.2 * s)}" height="${r1(4 * s)}" fill="#6b4423"/>`) +
      con(x, by - 3 * s, 11 * s, 15 * s, c) +
      con(x, by - 10 * s, 8.5 * s, 13 * s, light(c, 0.06)) +
      con(x, by - 17 * s, 6 * s, 11 * s, light(c, 0.12))
    );
  },
  bush(x: number, y: number, s: number, c = '#4ea24a') {
    const by = y + 5 * s;
    return (
      om(x + 6 * s, by, 12 * s, 4 * s) +
      boles(
        [
          [x - 5 * s, by - 5.5 * s, 5.5 * s],
          [x + 4.5 * s, by - 6 * s, 6.5 * s],
          [x, by - 10 * s, 5.5 * s],
        ],
        c,
      ) +
      `<circle cx="${r1(x + 4.5 * s)}" cy="${r1(by - 9 * s)}" r="1.5" fill="#ff5c8a" stroke="${O}" stroke-width=".7"/><circle cx="${r1(x - 5 * s)}" cy="${r1(by - 6 * s)}" r="1.5" fill="#ffd23f" stroke="${O}" stroke-width=".7"/><circle cx="${r1(x - 1 * s)}" cy="${r1(by - 12 * s)}" r="1.3" fill="#ff5c8a" stroke="${O}" stroke-width=".7"/>`
    );
  },
  rock(x: number, y: number, s: number, c = '#9aa1ab') {
    const by = y + 4 * s;
    const P = (a: number, b: number) => `${r1(x + a * s)} ${r1(by + b * s)}`;
    const d = `M${P(-9, 0)} Q${P(-10, -9)} ${P(-2, -11)} Q${P(8, -12)} ${P(9, -4)} Q${P(10, 1)} ${P(4, 1)}Z`;
    const lit = `M${P(-8.5, -1)} Q${P(-9.5, -9)} ${P(-2, -10.5)} Q${P(7, -11.5)} ${P(7.5, -5)} Q${P(3, -2)} ${P(-8.5, -1)}Z`;
    return om(x + 4 * s, by + 0.5, 11 * s, 3.5 * s) + toy(`<path d="${d}"/>`, `<path d="${d}" fill="${dark(c, 0.3)}"/><path d="${lit}" fill="${c}"/><ellipse cx="${r1(x - 4 * s)}" cy="${r1(by - 7.5 * s)}" rx="${r1(2.6 * s)}" ry="${r1(1.2 * s)}" fill="#fff" opacity=".55" transform="rotate(-18 ${r1(x - 4 * s)} ${r1(by - 7.5 * s)})"/>`);
  },
  flowers(x: number, y: number, R: Rand) {
    const fl = Array.from({ length: 5 }, () => ({ fx: x + (R() - 0.5) * 22, fy: y + (R() - 0.5) * 14 + 3, c: ['#ff5c8a', '#ffd23f', '#ffffff', '#9b7bff'][Math.floor(R() * 4)]! }));
    return fl
      .sort((a, b) => a.fy - b.fy)
      .map(({ fx, fy, c }) => `<path d="M${r1(fx)} ${r1(fy)} q-.6 -3.5 0 -7" stroke="#3f7f2f" stroke-width="1.3" fill="none"/><circle cx="${r1(fx)}" cy="${r1(fy - 7.5)}" r="2.3" fill="${c}" stroke="${O}" stroke-width=".9"/><circle cx="${r1(fx)}" cy="${r1(fy - 7.5)}" r=".8" fill="#f77f00"/>`)
      .join('');
  },
  sheep(x: number, y: number) {
    const f = (Math.round(x * 7 + y * 3) & 1) === 0 ? -1 : 1;
    const potes = [[-12, 0], [-5, 1], [6, 0], [12, 1]] as const;
    const llana = [[-11, -25, 6.5], [-2, -28, 7], [8, -26, 6.5]] as const;
    const formes =
      potes.map(([dx, h]) => `<rect x="${dx - 1.8}" y="${-10 - h}" width="3.6" height="${10 + h}" rx="1.4"/>`).join('') +
      `<ellipse cx="0" cy="-17" rx="20" ry="12.5"/>${llana.map(([dx, dy, r]) => cir(dx, dy, r)).join('')}<ellipse cx="20" cy="-20" rx="6.8" ry="8.2"/>`;
    let colors = potes.map(([dx, h]) => `<rect x="${dx - 1.8}" y="${-10 - h}" width="3.6" height="${10 + h}" rx="1.4" fill="#3a3230"/>`).join('');
    colors += `<ellipse cx="0" cy="-17" rx="20" ry="12.5" fill="#d2cec6"/><ellipse cx="-2" cy="-19" rx="17" ry="10" fill="#f4f1ea"/>`;
    for (const [dx, dy, r] of llana) colors += bolaP(dx, dy, r, '#f4f1ea');
    colors += `<ellipse cx="20" cy="-20" rx="6.8" ry="8.2" fill="#3a3230"/><ellipse cx="18.5" cy="-23" rx="2.2" ry="1.4" fill="#fff" opacity=".45"/><circle cx="22.5" cy="-21" r="1.6" fill="#fff"/><circle cx="22.9" cy="-21" r=".8" fill="${O}"/>`;
    return om(x + 6, y + 5, 15, 4.5) + `<g transform="translate(${r1(x)} ${r1(y + 5)}) scale(${f * 0.55} .55)">${toy(formes, colors, 5.5)}</g>`;
  },
  palm(x: number, y: number, s: number) {
    const by = y + 8 * s;
    const tx = x + 3 * s;
    const ty = by - 20 * s;
    const tronc = `M${r1(x)} ${r1(by)} Q${r1(x - 1 * s)} ${r1(by - 11 * s)} ${r1(tx)} ${r1(ty)}`;
    const fulles = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * TAU + 0.4;
      const ex = tx + Math.cos(a) * 14 * s;
      const ey = ty + Math.sin(a) * 6 * s + 5 * s;
      return { z: Math.sin(a), d: `M${r1(tx)} ${r1(ty)} Q${r1(tx + Math.cos(a) * 9 * s)} ${r1(ty + Math.sin(a) * 4 * s - 6 * s)} ${r1(ex)} ${r1(ey)}` };
    }).sort((p, q) => p.z - q.z);
    const fw = 4.2 * s;
    let o = om(x + 12 * s, by, 14 * s, 4 * s);
    o += traç(tronc, 3.6 * s, '#9a6a3a') + `<path d="${tronc}" fill="none" stroke="#6b4423" stroke-width="${r1(3.6 * s)}" stroke-dasharray="1 2.6" opacity=".6"/>`;
    o += fulles.map((l) => `<path d="${l.d}" fill="none" stroke="${O}" stroke-width="${r1(fw + OW)}" stroke-linecap="round"/>`).join('');
    o += fulles.map((l) => `<path d="${l.d}" fill="none" stroke="${l.z > 0 ? '#3f9a3a' : '#2f7a2f'}" stroke-width="${r1(fw)}" stroke-linecap="round"/><path d="${l.d}" fill="none" stroke="#7cc95a" stroke-width="${r1(fw * 0.25)}" stroke-linecap="round" opacity=".8"/>`).join('');
    return o + boles([[tx - 1.5 * s, ty + 2 * s, 1.9 * s], [tx + 1.6 * s, ty + 2.4 * s, 1.9 * s]], '#7a4a2a');
  },
  umbrella(x: number, y: number, c1 = '#ff5c8a', c2 = '#fff') {
    return parasol(x, y + 6, 1, c1, c2);
  },
  die(x: number, y: number, rot: number, face: number) {
    return dau(x, y + 5, rot * RAD, face);
  },
  tileBack(x: number, y: number, rot: number) {
    return llosa(x, y + 3, rot * RAD, 16, 21, 4, '#f2e8cf', '#c9b383', `<rect x="-4.6" y="-7" width="9.2" height="14" rx="1.8" fill="none" stroke="#d9c7a3" stroke-width="1.1"/><circle cx="0" cy="0" r="1.8" fill="#d9c7a3"/>`);
  },
  card(x: number, y: number, rot: number, suit: string) {
    const red = suit === '♥' || suit === '♦';
    return llosa(x, y + 3, rot * RAD, 19, 26, 1.4, '#ffffff', '#d8d8e0', `<text x="0" y="5" text-anchor="middle" font-size="14" fill="${red ? '#e63946' : '#222'}">${suit}</text><text x="-6" y="-7" text-anchor="middle" font-size="5.5" fill="${red ? '#e63946' : '#222'}">${suit}</text>`, 0, 2.5);
  },
  cup(x: number, y: number) {
    const by = y + 6;
    const nansa = `M${x + 8} ${by - 7} q6 0 6 3.4 q0 3.4 -6 3.4`;
    return (
      om(x + 6, by + 1, 15, 5.5) +
      toy(ell(x, by, 14, 5.4), `<ellipse cx="${x}" cy="${by}" rx="14" ry="5.4" fill="#e4dccb"/><ellipse cx="${x - 1}" cy="${by - 0.6}" rx="11" ry="3.8" fill="#fff"/>`) +
      traç(nansa, 2.2, '#ffffff') +
      cil(x, by - 1, 9, 8, '#ffffff', `<ellipse cx="${x}" cy="${by - 9}" rx="7" ry="2.8" fill="#6b3a1a"/><ellipse cx="${x - 2}" cy="${by - 9.6}" rx="2.2" ry=".8" fill="#a0683a"/>`)
    );
  },
  chip(x: number, y: number, c: string) {
    return om(x + 3, y + 3, 7.5, 3) + cil(x, y + 2, 6.5, 2.6, c, `<ellipse cx="${x}" cy="${r1(y - 0.6)}" rx="4.4" ry="1.8" fill="none" stroke="#fff" stroke-width="1.2" stroke-dasharray="1.6 1.6"/>`);
  },
  pencil(x: number, y: number, rot: number) {
    const r = rot * RAD;
    const [ex, ey] = aP(x, y + 2, r, -16.5, 0, 0);
    const punta = `<path d="M14 -2.5 L21 0 L14 2.5Z" fill="#f2d2a0" stroke="${O}" stroke-width=".9" stroke-linejoin="round"/><path d="M19 -.7 L21 0 L19 .7Z" fill="#333"/>`;
    return bloc(ex, ey, r, 4, 5, 5, '#ff8fa3', '#b04a5e') + bloc(x, y + 2, r, 28, 5, 5, '#ffd23f', '#9a6a00', '<path d="M-14 0 h28" stroke="#e0a800" stroke-width="1"/>') + `<g transform="${pla(x, y + 2, r, 2.5)}">${punta}</g>`;
  },
  note(x: number, y: number, rot: number) {
    return llosa(x, y + 3, rot * RAD, 30, 36, 1.2, '#fffbe6', '#e0d8b8', [0, 1, 2, 3, 4].map((i) => `<path d="M-11 ${-10 + i * 6} h22" stroke="#9fc5e8" stroke-width=".8"/>`).join(''), 0, 1);
  },
  lantern(x: number, y: number) {
    const by = y + 8;
    const h = 19;
    return (
      om(x + 6, by, 8, 2.6) +
      cil(x, by, 1.4, h, '#3a2a1a') +
      bloc(x, by, 0.2, 7, 7, 7, '#ffd27a', '#c08a2a', '', (i, a) => `<path d="M${r1(a / 2)} 0 v7" stroke="${O}" stroke-width=".7"/>`, '#3a2a1a', h / KZ) +
      con(x, by - h - 7 * KZ, 5, 3.5, '#3a2a1a') +
      glow(x, by - h - 3, 22)
    );
  },
  mushroom(x: number, y: number, c = '#e63946') {
    const by = y + 4;
    return om(x + 4, by, 7.5, 2.6) + cil(x, by, 2.4, 6, '#f4ecdc') + cupula(x, by - 5.5, 7, 6.5, c, `<circle cx="${x - 3}" cy="${by - 9}" r="1.3" fill="#fff"/><circle cx="${x + 2.5}" cy="${by - 10.5}" r="1.1" fill="#fff"/><circle cx="${x + 4.5}" cy="${by - 7}" r=".9" fill="#fff"/>`);
  },
  /** La cistella del pícnic, amb la nansa. */
  basket(x: number, y: number) {
    const by = y + 5;
    return om(x + 6, by, 11, 3.5) + cil(x, by, 9, 7, '#c98a45', `<ellipse cx="${x}" cy="${by - 7}" rx="6.5" ry="2.4" fill="#7a4a2a"/>`, 3.6) + traç(`M${x - 8} ${by - 7} q8 -14 16 0`, 1.6, '#a0683a') + `<path d="M${x - 9} ${by - 3} A9 3.6 0 0 0 ${x + 9} ${by - 3}" stroke="#7a4a2a" stroke-width="1" fill="none"/>`;
  },
  firefly(x: number, y: number) {
    return `${glow(x, y, 8)}<circle cx="${x}" cy="${y}" r="1.6" fill="#fff8b0" stroke="${O}" stroke-width=".5"/>`;
  },
  house(x: number, y: number, rot: number, roof: string) {
    const c = casa(x, y + 8, Math.max(-0.4, Math.min(0.4, rot * RAD)), 30, 18, 16, '#f3e6d0', roof, 12, { xemeneia: true });
    return c.svg + glow(c.llum[0], c.llum[1], 12);
  },
  stall(x: number, y: number, c: string) {
    const by = y + 6;
    let toldo = '';
    let formes = '';
    for (let i = 0; i < 6; i++) {
      const p: [number, number][] = [
        [x - 15 + i * 5, by - 25],
        [x - 10 + i * 5, by - 25],
        [x - 10 + i * 5, by - 19],
        [x - 15 + i * 5, by - 19],
      ];
      formes += `<polygon points="${pts(p)}"/><path d="M${x - 15 + i * 5} ${by - 19} a2.5 2.5 0 0 0 5 0"/>`;
      toldo += `<polygon points="${pts(p)}" fill="${i % 2 ? c : '#fff'}"/><path d="M${x - 15 + i * 5} ${by - 19} a2.5 2.5 0 0 0 5 0" fill="${i % 2 ? dark(c, 0.15) : '#e9e4dc'}"/>`;
    }
    const fruita = [['#e63946', -7], ['#ffd23f', -2], ['#2a9d4f', 3], ['#f77f00', 8]] as const;
    return (
      om(x + 8, by, 18, 5) +
      traç(`M${x - 12} ${by - 2} V${by - 24} M${x + 12} ${by - 2} V${by - 24}`, 1.6, '#8a5a33') +
      bloc(x, by, 0, 26, 10, 9, '#c98a45', '#6b4423', '', () => '', '#d9a05a') +
      fruita.map(([fc, dx]) => bolaP(x + dx, by - 9.5, 2.2, fc)).join('') +
      toy(formes, toldo)
    );
  },
  boat(x: number, y: number, rot: number) {
    const lent = (k: number) => `<path d="M${-12 * k} 0 Q0 ${-10 * k} ${12 * k} 0 Q0 ${10 * k} ${-12 * k} 0Z"`;
    return extr(x, y + 2, rot * RAD, 4.5, lent(1), '#c98a45', '#7a4a2a', `${lent(0.78)} fill="#8a5a32"/><rect x="-1.4" y="-5.5" width="2.8" height="11" fill="#c98a45" stroke="${O}" stroke-width=".6"/><path d="M4 -2.5 L10 0 L4 2.5z" fill="#fff" stroke="${O}" stroke-width=".6"/>`);
  },
  buoy(x: number, y: number) {
    return (
      `<ellipse cx="${x}" cy="${y + 3}" rx="8" ry="3" fill="rgba(255,255,255,.5)"/>` +
      toy(`${cir(x, y, 5)}<rect x="${x - 0.8}" y="${y - 10}" width="1.6" height="6"/>`, `${bolaP(x, y, 5, '#e63946')}<path d="M${x - 4.9} ${y - 0.6} q4.9 2.6 9.8 0 v2 q-4.9 2.6 -9.8 0z" fill="#fff"/><rect x="${x - 0.8}" y="${y - 10}" width="1.6" height="6" fill="#3a3a3a"/><circle cx="${x}" cy="${y - 10.5}" r="1.4" fill="#ffd23f"/>`) +
      glow(x, y - 10, 10)
    );
  },
  /** Un peix que salta: l'arc del cos fora de l'aigua, la cua i el cercle d'aigua a sota. */
  fish(x: number, y: number, rot: number) {
    const f = Math.cos(rot * RAD) >= 0 ? 1 : -1;
    const c = ['#f97316', '#1fb6e8', '#ffd23f'][Math.floor(Math.abs(rot)) % 3]!;
    const forma = `<ellipse cx="0" cy="0" rx="7" ry="3.4"/><path d="M5.5 0 l5.5 -4.2 v8.4z"/><path d="M-1 -3 l3 -3 l2.4 3z"/>`;
    const colors = `<path d="M5.5 0 l5.5 -4.2 v8.4z" fill="${dark(c, 0.2)}"/><path d="M-1 -3 l3 -3 l2.4 3z" fill="${dark(c, 0.2)}"/><ellipse cx="0" cy="0" rx="7" ry="3.4" fill="${c}"/><ellipse cx="-1" cy="-1.2" rx="4.2" ry="1.4" fill="${light(c, 0.4)}"/><circle cx="-4.2" cy="-.6" r="1" fill="${O}"/>`;
    return (
      `<ellipse cx="${r1(x)}" cy="${r1(y + 3)}" rx="10" ry="3.4" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.4"/><circle cx="${r1(x - 7 * f)}" cy="${r1(y)}" r="1.2" fill="#fff"/><circle cx="${r1(x + 8 * f)}" cy="${r1(y + 1)}" r="1" fill="#fff"/>` +
      `<g transform="translate(${r1(x)} ${r1(y - 7)}) scale(${f} 1) rotate(-28)">${toy(forma, colors, OW - 0.5)}</g>`
    );
  },
  cactus(x: number, y: number, s: number) {
    const by = y + 7 * s;
    const cos = `M${r1(x)} ${r1(by - 2 * s)} V${r1(by - 20 * s)}`;
    const bE = `M${r1(x - 2 * s)} ${r1(by - 9 * s)} h${r1(-5 * s)} v${r1(-7 * s)}`;
    const bD = `M${r1(x + 2 * s)} ${r1(by - 13 * s)} h${r1(4.5 * s)} v${r1(-5 * s)}`;
    const w = 6.4 * s;
    const aw = 3.8 * s;
    const outline = `<path d="${cos}" stroke-width="${r1(w + OW)}"/><path d="${bE}" stroke-width="${r1(aw + OW)}" fill="none"/><path d="${bD}" stroke-width="${r1(aw + OW)}" fill="none"/>`;
    const verd = '#3f9a5a';
    const colors =
      [bE, bD].map((d) => `<path d="${d}" stroke="${verd}" stroke-width="${r1(aw)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join('') +
      `<path d="${cos}" stroke="${verd}" stroke-width="${r1(w)}" stroke-linecap="round"/><path d="M${r1(x - 1.4 * s)} ${r1(by - 3 * s)} V${r1(by - 19 * s)}" stroke="#62c27a" stroke-width="${r1(2.2 * s)}" stroke-linecap="round"/><path d="M${r1(x + 1.2 * s)} ${r1(by - 3 * s)} V${r1(by - 19 * s)}" stroke="#2f7a45" stroke-width=".8"/>` +
      `<circle cx="${r1(x)}" cy="${r1(by - 21.5 * s)}" r="${r1(1.7 * s)}" fill="#ff5c8a" stroke="${O}" stroke-width=".7"/>`;
    return om(x + 7 * s, by, 11 * s, 3.5 * s) + `<g fill="none" stroke="${O}" stroke-linecap="round" stroke-linejoin="round">${outline}</g>${colors}`;
  },
  oasis(x: number, y: number) {
    return conca(x, y, 21, 11, '#6fbf4f', '#4f8a3a', '#2fb3d9', '#bfeaf7', x * 0.37 + y * 0.11) + `<path d="M${x - 10} ${y + 2} q6 -3 12 0" stroke="#fff" stroke-width="1.4" fill="none" opacity=".7"/>${D.palm(x + 20, y - 10, 0.7)}`;
  },
  amphora(x: number, y: number) {
    const by = y + 6;
    const c = '#c2410c';
    return (
      om(x + 5, by, 8, 2.8) +
      traç(`M${x - 3} ${by - 14} q-4 1 -3.5 5 M${x + 3} ${by - 14} q4 1 3.5 5`, 1.2, '#a8380a') +
      ou(x, by - 7, 6, 7.2, c) +
      cil(x, by - 12.5, 2.6, 4, c) +
      `<ellipse cx="${x}" cy="${by - 16.5}" rx="1.6" ry=".7" fill="#4a1a04"/><path d="M${x - 5.5} ${by - 8} q5.5 2.4 11 0" stroke="#f4b36a" stroke-width="1" fill="none" stroke-dasharray="2 1.6"/>`
    );
  },
  tent(x: number, y: number, c = '#e9a800') {
    const by = y + 11;
    const f: [number, number][] = [[x - 16, by], [x + 16, by], [x, by - 21]];
    const esq: [number, number][] = [[x - 16, by], [x - 16, by - 9], [x, by - 30], [x, by - 21]];
    const dre: [number, number][] = [[x + 16, by], [x + 16, by - 9], [x, by - 30], [x, by - 21]];
    const porta: [number, number][] = [[x - 5, by], [x + 5, by], [x, by - 12]];
    return (
      om(x + 9, by - 2, 22, 7) +
      toy(
        `<polygon points="${pts(esq)}"/><polygon points="${pts(dre)}"/><polygon points="${pts(f)}"/>`,
        `<polygon points="${pts(esq)}" fill="${light(c, 0.12)}" stroke="${O}" stroke-width=".9" stroke-linejoin="round"/><polygon points="${pts(dre)}" fill="${dark(c, 0.25)}" stroke="${O}" stroke-width=".9" stroke-linejoin="round"/><polygon points="${pts(f)}" fill="${c}" stroke="${O}" stroke-width=".9" stroke-linejoin="round"/><polygon points="${pts(porta)}" fill="${dark(c, 0.55)}"/><path d="M${x} ${by - 21} L${x} ${by - 12}" stroke="${O}" stroke-width=".7"/>`,
      )
    );
  },
  fire(x: number, y: number) {
    const by = y + 3;
    const logs = [-25, 25, 90].map((a) => {
      const dx = Math.cos(a * RAD) * 11;
      const dy = Math.sin(a * RAD) * 11 * K;
      return `M${r1(x - dx)} ${r1(by - dy)} L${r1(x + dx)} ${r1(by + dy)}`;
    });
    const flama = `M${x} ${by - 20} q8 8 6 14 q-2 4 -6 4 q-4 0 -6 -4 q-2 -6 6 -14z`;
    const dins = `M${x} ${by - 13} q4 5 3 8 q-1 2 -3 2 q-2 0 -3 -2 q-1 -3 3 -8z`;
    return (
      glow(x, by - 8, 40) +
      logs.map((d) => traç(d, 3.6, '#6b3a1a')).join('') +
      toy(`<path d="${flama}"/>`, `<path d="${flama}" fill="#ff7b00"/><path d="${dins}" fill="#ffd23f"/>`)
    );
  },
  lake(x: number, y: number, R: Rand) {
    const w = 30 + R() * 26;
    return conca(x, y, w, w * 0.5, '#c9d6e2', '#6f8a9e', '#5ab0d8', '#bfe6f7', R() * 50) + `<path d="M${r1(x - w * 0.5)} ${r1(y + w * 0.14)} q${r1(w * 0.3)} -3 ${r1(w * 0.6)} 0" stroke="#fff" stroke-width="1.5" fill="none" opacity=".6"/>`;
  },
  /* La història del Remi. */
  /** Una fitxa del Remigi de cara: el color i el número (o el ✦ del comodí), amb el canto d'un sol color. */
  tile(x: number, y: number, rot: number, c: string, label: string | number) {
    return fitxa(x, y + 3, rot * RAD, c, label);
  },
  /** La capsa del joc, oberta i plena de fitxes, amb la tapa (la R del Remi) al darrere. */
  box(x: number, y: number, rot: number) {
    const r = rot * RAD;
    const w = 36;
    const d = 26;
    const h = 10;
    const by = y + 6;
    let dins = `<rect x="${-w / 2 + 3}" y="${-d / 2 + 3}" width="${w - 6}" height="${d - 6}" rx="1.5" fill="#2e1065"/>`;
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 2; j++)
        dins += `<rect x="${r1(-w / 2 + 4.6 + i * 5.6)}" y="${r1(-d / 2 + 4.6 + j * 8.6)}" width="4.4" height="7.4" rx="1" fill="${TILE_COLORS[(i + j * 2) % 4] === '#27272a' ? '#3f3f46' : TILE_COLORS[(i + j * 2) % 4]}"/>`;
    const [tx, ty] = aP(x, by, r, w / 2 - 4, -d / 2 - 16, 0);
    const tapa = llosa(tx, ty, r + 0.3, 19, 25, 3.5, '#8b5cf6', '#5b21b6', `<text x="0" y="4" text-anchor="middle" font-size="12" font-weight="900" font-family="system-ui,sans-serif" fill="#fde68a" stroke="${O}" stroke-width=".7" paint-order="stroke">R</text>`);
    return tapa + om(x + 9, by + 4, 26, 9) + bloc(x, by, r, w, d, h, '#7c3aed', '#3b0f80', dins, () => '', '#7c3aed');
  },
  /** Un comodí de pedra a la riera: un bloc amb els quatre colors i l'estrella blanca a dalt. */
  jokerStone(x: number, y: number) {
    const dalt = `<rect x="-8" y="-8" width="8" height="8" fill="#e11d48"/><rect x="0" y="-8" width="8" height="8" fill="#2563eb"/><rect x="-8" y="0" width="8" height="8" fill="#f59e0b"/><rect x="0" y="0" width="8" height="8" fill="#3f3f46"/><rect x="-8" y="-8" width="16" height="16" rx="2" fill="none" stroke="#fff" stroke-width="1.6"/><text x="0" y="4.5" text-anchor="middle" font-size="12" fill="#fff" font-weight="900" stroke="${O}" stroke-width=".6" paint-order="stroke">✦</text>`;
    return om(x + 6, y + 6, 14, 5) + bloc(x, y + 4, Math.PI / 4, 18, 18, 6, '#9ca3af', '#4b5160', dalt, () => '', '#9ca3af');
  },
  lilyPad(x: number, y: number, R: Rand) {
    const rot = R() * Math.PI * 2;
    const flor = R() < 0.4;
    return extr(x, y, rot, 1.6, `<path d="M0 0 L9 -4 A10 10 0 1 0 9 4Z"`, '#5aa844', '#2f6a25', '<path d="M0 0 L-6 -3 M0 0 L-7 2 M0 0 L-2 7" stroke="#3f8530" stroke-width=".8"/>') + (flor ? boles([[x - 2, y - 3, 2.8]], '#ff8fb3') + `<circle cx="${r1(x - 2)}" cy="${r1(y - 3)}" r=".9" fill="#ffd23f"/>` : '');
  },
  /** Una escala de fusta dreta, recolzada. */
  ladder(x: number, y: number, rot: number) {
    const lean = rot * 0.25;
    const by = y + 18;
    const top = y - 22;
    let d = `M${r1(x - 6)} ${by} L${r1(x - 5 + lean)} ${top} M${r1(x + 6)} ${by} L${r1(x + 5 + lean)} ${top}`;
    for (let k = 0; k < 6; k++) {
      const t = (k + 0.5) / 6;
      const yy = by + (top - by) * t;
      d += ` M${r1(x - 6 + (1 + lean) * t)} ${r1(yy)} H${r1(x + 6 - (1 - lean) * t)}`;
    }
    return `<path d="M${x - 5} ${by} l18 -6 M${x + 7} ${by} l18 -6" stroke="rgba(0,0,0,.2)" stroke-width="3"/>` + `<path d="${d}" fill="none" stroke="${O}" stroke-width="${2.8 + OW}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#8a5a2b" stroke-width="2.8" stroke-linecap="round"/><path d="M${r1(x - 6.8)} ${by} L${r1(x - 5.8 + lean)} ${top}" stroke="#b07a40" stroke-width="1" stroke-linecap="round"/>`;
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
  /** Una garlanda de banderetes dels quatre colors, entre dos pals. */
  bunting(x: number, y: number) {
    const by = y + 12;
    const ty = by - 24;
    let formes = '';
    let colors = '';
    for (let i = 0; i < 7; i++) {
      const bx = x - 34 + i * 11.3;
      const t = (bx - (x - 40)) / 80;
      const sy = ty + 4 * t * (1 - t) * 12;
      const p: [number, number][] = [[bx - 4, sy], [bx + 4, sy], [bx, sy + 8]];
      formes += `<polygon points="${pts(p)}"/>`;
      colors += `<polygon points="${pts(p)}" fill="${TILE_COLORS[i % 4] === '#27272a' ? '#3f3f46' : TILE_COLORS[i % 4]}" stroke="${O}" stroke-width=".8" stroke-linejoin="round"/>`;
    }
    return (
      om(x - 36, by, 4, 1.6) +
      om(x + 44, by, 4, 1.6) +
      traç(`M${x - 40} ${by} V${ty - 2} M${x + 40} ${by} V${ty - 2}`, 1.8, '#8a5a33') +
      `<path d="M${x - 40} ${ty} Q${x} ${ty + 24} ${x + 40} ${ty}" stroke="#5a3a1a" stroke-width="1.1" fill="none"/>` +
      toy(formes, colors, 2.4)
    );
  },
  /** Una caravana de daus que travessa les dunes. */
  diceCaravan(x: number, y: number, R: Rand) {
    let o = '';
    for (let i = 0; i < 3; i++) o += D.die(x - 22 + i * 22, y + (i % 2) * 6, R() * 40 - 20, 1 + Math.floor(R() * 6));
    return o;
  },
  /** Una torre de tres daus, un damunt de l'altre. */
  diceTower(x: number, y: number, R: Rand) {
    return dau(x, y + 5, 0.15, 1 + Math.floor(R() * 6)) + dau(x + 1, y + 5, -0.25, 1 + Math.floor(R() * 6), 14, 14) + dau(x, y + 5, 0.45, 1 + Math.floor(R() * 6), 14, 28);
  },
  /** Un rai de troncs amb una fitxa perduda a sobre. */
  raft(x: number, y: number, R: Rand) {
    const rot = (R() * 60 - 30) * RAD;
    let o = '';
    for (let i = 0; i < 5; i++) {
      const [px, py] = aP(x, y, rot, -13.6 + i * 6.8, 0, 0);
      o += llosa(px, py, rot, 6.2, 26, 3, i % 2 ? '#c98a45' : '#b07a40', '#6b4423', '', 0, 2.5);
    }
    return o + fitxa(x, y, rot, TILE_COLORS[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4), 3);
  },
  /** Un faristol de fusta amb tres fitxes dretes. */
  rack(x: number, y: number, R: Rand) {
    const rot = (R() * 30 - 15) * RAD;
    const by = y + 6;
    const [bx, bby] = aP(x, by, rot, 0, -4, 0);
    let o = om(x + 10, by + 3, 34, 6) + bloc(bx, bby, rot, 60, 4, 12, '#b77b1a', '#6a4208', '', () => '', '#ca8a04');
    o += [-18, 0, 18].map((dx, i) => {
      const [tx, ty] = aP(x, by, rot, dx, -0.5, 0);
      return fitxaDreta(tx, ty, rot, TILE_COLORS[(i + Math.floor(R() * 4)) % 4]!, 1 + Math.floor(R() * 4), 3);
    }).join('');
    const [fx, fy] = aP(x, by, rot, 0, 4, 0);
    return o + bloc(fx, fy, rot, 60, 6, 5, '#a16207', '#5a3a08', '<path d="M-29 -1 h58" stroke="#ca8a04" stroke-width="1.2"/>', () => '', '#c48a1a');
  },
  /** Una llufa de paper retallat (els Innocents), a terra. */
  llufa(x: number, y: number, rot: number, c: string) {
    const f = `<path d="M0 -16 a4 4 0 1 1 0.1 0 M-3 -7 L-10 -3 L-9 -1 L-3 -4 L-4 6 L-7 13 L-4 14 L0 7 L4 14 L7 13 L4 6 L3 -4 L9 -1 L10 -3 L3 -7Z"`;
    return extr(x, y + 2, rot * RAD, 1.4, f, c, dark(c, 0.35), `<path d="M-1 -18 l1 -5 l1 5" stroke="#9ca3af" stroke-width="1"/>`);
  },
  /** Un telescopi amb el trípode. */
  telescope(x: number, y: number) {
    const by = y + 10;
    const potes = `M${x} ${by - 14} L${x - 8} ${by} M${x} ${by - 14} L${x + 8} ${by} M${x} ${by - 14} L${x + 1} ${by + 2}`;
    const tub = `<rect x="-14" y="-4" width="28" height="8" rx="3.5" transform="translate(${x} ${by - 17}) rotate(-32)"`;
    return (
      om(x + 6, by + 1, 11, 3.2) +
      traç(potes, 1.8, '#3f3f46') +
      toy(`${tub}/>`, `${tub} fill="#1e40af"/><rect x="-14" y="-4" width="28" height="4" rx="2" fill="#3b82f6" transform="translate(${x} ${by - 17}) rotate(-32)"/><rect x="11" y="-5" width="5" height="10" rx="2" fill="#fbbf24" stroke="${O}" stroke-width=".8" transform="translate(${x} ${by - 17}) rotate(-32)"/>`)
    );
  },
  /** Un estel fugaç, que de nit brilla. */
  shootingStar(x: number, y: number) {
    return `${glow(x, y, 18)}<path d="M${x - 30} ${y + 14} L${x} ${y}" stroke="#fde68a" stroke-width="3" stroke-linecap="round" opacity=".55"/><path d="M${x} ${y - 8} l2.4 5.6 6 .6 -4.6 4 1.5 5.8 -5.3 -3.2 -5.3 3.2 1.5 -5.8 -4.6 -4 6 -.6z" fill="#fde047" stroke="${O}" stroke-width="1.4" stroke-linejoin="round"/><path d="M${x - 1.5} ${y - 3} l1 -2" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>`;
  },
  /** Una corona daurada de Reis, dreta. */
  crown(x: number, y: number, rot: number) {
    return om(x + 5, y + 7, 13, 3.5) + `<g transform="rotate(${r1(rot * 0.3)} ${x} ${y + 6})">${corona(x, y + 6, 1)}</g>`;
  },
  confetti(x: number, y: number, R: Rand) {
    let o = '';
    for (let i = 0; i < 9; i++) o += `<rect x="${r1(x + R() * 40 - 20)}" y="${r1(y + R() * 30 - 15)}" width="4" height="2.4" fill="${[...TILE_COLORS, '#a855f7', '#22c55e'][i % 6]}" stroke="${O}" stroke-width=".4" transform="rotate(${r1(R() * 180)} ${r1(x)} ${r1(y)})"/>`;
    return o;
  },
  /** El tortell de Reis, amb la fruita confitada i la corona al mig. */
  tortell(x: number, y: number) {
    const anell = `<path fill-rule="evenodd" d="M-14 0 A14 14 0 1 0 14 0 A14 14 0 1 0 -14 0Z M-6 0 A6 6 0 1 1 6 0 A6 6 0 1 1 -6 0Z"`;
    const fruita = ([[0, '#e11d48'], [90, '#22c55e'], [180, '#f97316'], [270, '#e11d48'], [45, '#ffd23f'], [225, '#22c55e']] as const)
      .map(([a, c]) => `<ellipse cx="${r1(10 * Math.cos(a * RAD))}" cy="${r1(10 * Math.sin(a * RAD))}" rx="2.4" ry="1.7" fill="${c}" stroke="${O}" stroke-width=".5"/>`)
      .join('');
    return extr(x, y + 3, 0, 5, anell, '#d08a3c', '#9a5a20', `<circle cx="0" cy="0" r="10" fill="none" stroke="#fde9c4" stroke-width="1.4" stroke-dasharray="1.2 2.6"/>${fruita}`) + corona(x, y + 2 - 5 * KZ, 0.6);
  },
  /** Un cep: la soca, les fulles i, de vegades, un raïm. */
  vine(x: number, y: number, R: Rand, autumn = false) {
    const leaf = autumn ? ['#c2741f', '#a8501c', '#d99a2b'] : ['#4f9a3a', '#3f8530', '#62ad45'];
    const by = y + 5;
    const fulles: [number, number, number, string][] = [];
    for (let i = 0; i < 4; i++) fulles.push([x - 6 + i * 4 + R() * 2, by - 12 + R() * 4 - (i % 2) * 3, 3.6 + R() * 1.4, leaf[i % 3]!]);
    const grape = R() < 0.5 ? '#5b2a6e' : '#9fb83a';
    const raim = ([[0, -6], [-1.8, -4], [1.8, -4], [0, -2]] as const).map(([dx, dy]) => [x + 2 + dx, by + dy, 1.7] as const);
    return om(x + 6, by, 10, 3) + traç(`M${x} ${by} q-2 -5 1 -9`, 2.2, '#6b4423') + boles(fulles, leaf[0]!) + boles(raim, grape);
  },
  /** Un rengle de ceps al llarg d'un fil, amb els pals. */
  vineRow(x: number, y: number, R: Rand, autumn = false) {
    return cil(x - 30, y + 5, 1.2, 13, '#8a6a4a') + `<path d="M${x - 30} ${y - 6} H${x + 30}" stroke="#8a6a4a" stroke-width="1"/>` + cil(x + 30, y + 5, 1.2, 13, '#8a6a4a') + D.vine(x - 20, y, R, autumn) + D.vine(x, y, R, autumn) + D.vine(x + 20, y, R, autumn);
  },
  /** Una bóta de vi, dreta. */
  barrel(x: number, y: number) {
    const by = y + 7;
    const c = '#9a5a2a';
    const cercles = [3, 10].map((t) => `<path d="M${x - 8.6} ${by - t} A8.6 3.6 0 0 0 ${x + 8.6} ${by - t}" stroke="#3f3f46" stroke-width="1.6" fill="none"/>`).join('');
    return om(x + 7, by, 11, 3.5) + cil(x, by, 8.6, 13, c, `<ellipse cx="${x}" cy="${by - 13}" rx="6" ry="2.4" fill="none" stroke="#3f3f46" stroke-width="1.2"/><circle cx="${x}" cy="${by - 13}" r="1.3" fill="#6b3a1a"/>`, 3.6) + cercles;
  },
  /** Una masia: parets de pedra i teulada de dues aigües. */
  masia(x: number, y: number, rot: number) {
    const c = casa(x, y + 10, Math.max(-0.4, Math.min(0.4, rot * RAD)), 42, 28, 16, '#eadcc2', '#c2410c', 11, { xemeneia: true });
    return c.svg + glow(c.llum[0], c.llum[1], 12);
  },
  flag(x: number, y: number, c: string) {
    const by = y + 4;
    const b = `M${x + 1} ${by - 30} q8 -3 16 0 l-4 5 l4 5 q-8 -3 -16 0z`;
    return om(x + 4, by, 5, 1.8) + cil(x, by, 1.3, 31, '#5a3a1a') + toy(`<path d="${b}"/>`, `<path d="${b}" fill="${c}"/><path d="M${x + 1} ${by - 25} q8 -3 16 0 l4 5 q-8 -3 -16 0z" fill="${dark(c, 0.2)}" opacity=".6"/>`) + bolaP(x, by - 32, 1.8, '#ffd23f');
  },
  /* Nadal. */
  xmasTree(x: number, y: number, s: number) {
    const by = y + 8 * s;
    let o = D.pine(x, y, s, '#1f6b3a');
    const balls = ['#e63946', '#ffd23f', '#1fb6e8', '#ffffff', '#f77f00'];
    const llocs: [number, number][] = [[-7, -5], [5, -7], [-4, -13], [6, -15], [-3, -21], [3, -26], [8, -4]];
    llocs.forEach(([dx, dy], i) => {
      const bx = x + dx * s;
      const yy = by + dy * s;
      o += `<circle cx="${r1(bx)}" cy="${r1(yy)}" r="${r1(1.8 * s)}" fill="${balls[i % balls.length]}" stroke="${O}" stroke-width=".7"/>${i % 2 ? glow(bx, yy, 7) : ''}`;
    });
    const sy = by - 28 * s;
    return `${o}<polygon points="${[...Array(10)]
      .map((_, i) => {
        const a = (i / 10) * TAU - Math.PI / 2;
        const rr = (i % 2 ? 2 : 4.6) * s;
        return `${r1(x + Math.cos(a) * rr)},${r1(sy + Math.sin(a) * rr)}`;
      })
      .join(' ')}" fill="#ffd23f" stroke="${O}" stroke-width="1" stroke-linejoin="round"/>${glow(x, sy, 14 * s)}`;
  },
  gift(x: number, y: number, rot: number, c: string) {
    const by = y + 5;
    const r = rot * RAD;
    const m = 13;
    const h = 11;
    const dalt = `<rect x="-1.4" y="${-m / 2}" width="2.8" height="${m}" fill="#ffd23f"/><rect x="${-m / 2}" y="-1.4" width="${m}" height="2.8" fill="#ffd23f"/>`;
    const [tx, ty] = aP(x, by, r, 0, 0, h);
    const llacs = `<ellipse cx="${r1(tx - 3)}" cy="${r1(ty - 2)}" rx="3.2" ry="2.2" transform="rotate(-25 ${r1(tx - 3)} ${r1(ty - 2)})"/><ellipse cx="${r1(tx + 3)}" cy="${r1(ty - 2)}" rx="3.2" ry="2.2" transform="rotate(25 ${r1(tx + 3)} ${r1(ty - 2)})"/>`;
    return (
      om(x + 7, by + 2, 12, 4) +
      bloc(x, by, r, m, m, h, c, dark(c, 0.55), dalt, (_, a) => `<rect x="${r1(a / 2 - 1.4)}" y="0" width="2.8" height="${h}" fill="#ffd23f"/>`) +
      toy(llacs, llacs.replace(/\/>/g, ' fill="#ffd23f" stroke="#c99a00" stroke-width=".6"/>'), 2.4)
    );
  },
  candyCane(x: number, y: number, rot: number) {
    const by = y + 12;
    const d = `M${x} ${by} V${by - 18} a5 5 0 0 1 10 0`;
    return om(x + 4, by, 5, 1.8) + `<g transform="rotate(${r1(rot * 0.25)} ${x} ${by})"><path d="${d}" fill="none" stroke="${O}" stroke-width="${4.5 + OW}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#e63946" stroke-width="4.5" stroke-dasharray="2.5 2.5"/><path d="M${x - 1} ${by - 1} V${by - 17}" stroke="#fff" stroke-width="1" opacity=".7"/></g>`;
  },
  snowman(x: number, y: number) {
    return ninot(x, y);
  },
  xmasLights(x: number, y: number, R: Rand) {
    const w = 46 + R() * 30;
    const by = y + 8;
    const ty = by - 14;
    let o = cil(x - w / 2, by, 1, 15, '#2a3a2a') + cil(x + w / 2, by, 1, 15, '#2a3a2a');
    o += `<path d="M${r1(x - w / 2)} ${ty} q${r1(w / 4)} 10 ${r1(w / 2)} 0 t${r1(w / 2)} 0" stroke="#2a3a2a" stroke-width="1" fill="none"/>`;
    const colors = ['#e63946', '#ffd23f', '#1fb6e8', '#2a9d4f'];
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      const bx = x - w / 2 + w * t;
      const yy = ty + Math.sin(t * Math.PI * 2) * 5;
      o += `<ellipse cx="${r1(bx)}" cy="${r1(yy + 2.6)}" rx="1.7" ry="2.3" fill="${colors[i % 4]}" stroke="${O}" stroke-width=".7"/>${glow(bx, yy + 2.6, 6)}`;
    }
    return o;
  },
};

/* ---------- Les terres del segon mes (capítols 11–20): Pirineu, volcans, mar amb illetes i delta ---------- */

export const E = {
  /** Tres complements modulars per a les escenes del camí. */
  planter(x: number, y: number, R: Rand) {
    const color = ['#d76539', '#227673', '#9273cc'][Math.floor(R() * 3)]!;
    return om(x + 4, y, 15, 5) + bloc(x, y, -0.1, 26, 13, 9, color, dark(color, .35), '', () => '', '#603e2d')
      + D.flowers(x, y - 10, R);
  },
  mooring(x: number, y: number, R: Rand) {
    const color = ['#ff7055', '#ffcc41', '#29b0b3'][Math.floor(R() * 3)]!;
    let o = om(x + 4, y + 3, 21, 7);
    for (let j = -1; j <= 1; j++) o += bloc(x, y + j * 5, 0, 40, 8, 3, '#d69352', '#7b472d');
    for (const dx of [-17, 17]) o += cil(x + dx, y + 7, 3.8, 13, color);
    return o;
  },
  pennant(x: number, y: number, R: Rand) {
    const color = ['#e34352', '#296dc3', '#f59a28'][Math.floor(R() * 3)]!;
    return om(x + 5, y, 10, 4) + cil(x, y, 6, 5, '#817068') + cil(x, y - 4, 1.8, 30, '#bf8843')
      + `<path d="M${x} ${y - 34}q8 -5 19 1l-6 5 5 5q-9 -4 -18 0z" fill="${color}" stroke="${O}" stroke-width="1.8"/>`
      + `<path d="M${x + 3} ${y - 32}q5 -2 9 -1" fill="none" stroke="#fff" stroke-width="2"/>`;
  },
  /** Un avet nevat: el de sempre amb les puntes blanques. */
  snowPine(x: number, y: number, s: number) {
    const by = y + 8 * s;
    const c = '#2b5a46';
    return (
      om(x + 8 * s, by, 13 * s, 4.5 * s, 'rgba(40,60,100,.22)') +
      toy(`<rect x="${r1(x - 1.6 * s)}" y="${r1(by - 4 * s)}" width="${r1(3.2 * s)}" height="${r1(4 * s)}"/>`, `<rect x="${r1(x - 1.6 * s)}" y="${r1(by - 4 * s)}" width="${r1(3.2 * s)}" height="${r1(4 * s)}" fill="#6b4423"/>`) +
      con(x, by - 3 * s, 11 * s, 15 * s, c) +
      con(x, by - 11 * s, 5.5 * s, 7 * s, '#f4f9ff') +
      con(x, by - 10 * s, 8.5 * s, 13 * s, light(c, 0.06)) +
      con(x, by - 16.5 * s, 4.2 * s, 6.5 * s, '#f4f9ff') +
      con(x, by - 17 * s, 6 * s, 11 * s, light(c, 0.12)) +
      con(x, by - 23 * s, 3.4 * s, 5 * s, '#ffffff')
    );
  },
  /** Un refugi de muntanya: parets de fusta, teulada nevada, fum a la xemeneia i la finestra encesa. */
  refuge(x: number, y: number, rot: number) {
    const c = casa(x, y + 8, Math.max(-0.4, Math.min(0.4, rot * RAD)), 28, 22, 11, '#9a6b45', '#f4f8fd', 9, { xemeneia: true, ratlles: false });
    const fum = [[4, -32, 3], [7, -38, 4], [11, -46, 5]] as const;
    return c.svg + fum.map(([dx, dy, r], i) => `<circle cx="${x + dx}" cy="${y + dy}" r="${r}" fill="#eef2f7" stroke="${O}" stroke-width=".8" opacity="${0.9 - i * 0.2}"/>`).join('') + glow(c.llum[0], c.llum[1], 12);
  },
  /** Un trineu de fusta amb una bufanda de colors. */
  sled(x: number, y: number, rot: number, c: string) {
    const r = rot * RAD;
    const patins = `<path d="M-11 -4.5 h18 q5 0 5 -4 M-11 4.5 h18 q5 0 5 4" fill="none" stroke-linecap="round"/>`;
    const seient = [-6, -1, 4].map((u) => `<path d="M${u} -4.5 v9" stroke="#8a5a32" stroke-width=".9"/>`).join('');
    const [bx, by] = aP(x, y + 2, r, -9, 0, 3);
    return (
      `<g transform="${pla(x + 2, y + 3.5, r, 0)}"><rect x="-10" y="-5" width="22" height="10" rx="2" fill="rgba(40,60,100,.2)"/></g>` +
      `<g transform="${pla(x, y + 2, r, 0)}">${patins.replace('fill="none"', `fill="none" stroke="${O}" stroke-width="4.4"`)}${patins.replace('fill="none"', 'fill="none" stroke="#7a4a2a" stroke-width="1.8"')}</g>` +
      llosa(x, y + 2, r, 18, 9, 2.5, '#c98a45', '#7a4a2a', seient, 3, 1.5) +
      traç(`M${r1(bx)} ${r1(by)} q-6 2 -8 8`, 2.4, c)
    );
  },
  /** Unes traces d'esquí que baixen fent esses, i els esquís clavats a la neu al final. */
  skiTracks(x: number, y: number, R: Rand) {
    const w = 18 + R() * 10;
    const d = `M${r1(x - w)} ${y - 26} q${r1(w)} 8 0 18 t0 18 t${r1(w)} 16`;
    const by = y + 34;
    const esquis = `<rect x="-1.4" y="-24" width="2.8" height="24" rx="1.2" transform="translate(${r1(x - 2)} ${by}) rotate(-10)"/><rect x="-1.4" y="-24" width="2.8" height="24" rx="1.2" transform="translate(${r1(x + 3)} ${by}) rotate(9)"/>`;
    return (
      `<path d="${d}" stroke="#b9cbe2" stroke-width="1.4" fill="none"/><path d="${d}" stroke="#b9cbe2" stroke-width="1.4" fill="none" transform="translate(4 0)"/>` +
      om(x + 6, by, 7, 2) +
      toy(esquis, esquis.replace(/\/>/g, ' fill="#e63946"/>')) +
      traç(`M${r1(x - 7)} ${by} l-3 -18 M${r1(x + 9)} ${by} l3 -18`, 1, '#4a4a4a')
    );
  },
  /** Un estany glaçat: blau clar, amb esquerdes i els dibuixos dels patins. */
  frozenPond(x: number, y: number, R: Rand, skates = false) {
    const rx = 28 + R() * 14;
    const ry = 15 + R() * 6;
    let o = conca(x, y, rx, ry, '#ffffff', '#8fb6cf', '#bfe3f7', '#eef9ff', R() * 50);
    o += `<path d="M${r1(x - rx * 0.6)} ${r1(y + 2)} l7 -3 l5 4 l8 -5" stroke="#8cc4e3" stroke-width=".9" fill="none"/>`;
    if (skates) o += `<path d="M${r1(x - rx * 0.7)} ${y} c${r1(rx * 0.4)} -${r1(ry)} ${r1(rx * 0.8)} ${r1(ry)} ${r1(rx * 1.3)} 0 c${r1(-rx * 0.3)} -${r1(ry * 0.8)} ${r1(-rx * 0.7)} ${r1(ry * 0.6)} ${r1(-rx * 0.9)} -${r1(ry * 0.3)}" stroke="#ffffff" stroke-width="1.2" fill="none" opacity=".9"/>`;
    return o;
  },
  /** Un patí de gel, vist de costat: la bota i la fulla. */
  skate(x: number, y: number, rot: number, c: string) {
    const bota = `M-7 1 q0 -11 6 -11 h3 q2 0 2 3 v5 q4 0 5 3z`;
    const f = Math.cos(rot * RAD) < 0 ? -1 : 1;
    return `<g transform="translate(${x} ${y + 4}) scale(${f} 1)">${om(3, 4, 10, 2.4)}${traç('M-9 3.6 h18', 1.4, '#c3ccd6')}${toy(`<path d="${bota}"/>`, `<path d="${bota}" fill="${c}"/><path d="M-6 0 q0 -9 5 -9" stroke="#fff" stroke-width="1" fill="none" opacity=".5"/><path d="M-1 -8 l3 1 M-1 -5 l3 1" stroke="#fff" stroke-width=".8"/>`)}<path d="M-5 1 v2.6 M5 1 v2.6" stroke="${O}" stroke-width="1"/></g>`;
  },
  /** Un ninot de neu amb botons de fitxes. */
  tileSnowman(x: number, y: number, R: Rand) {
    return ninot(x, y, [TILE_COLORS[Math.floor(R() * 4)]!, TILE_COLORS[Math.floor(R() * 4)]!, TILE_COLORS[Math.floor(R() * 4)]!]);
  },
  /** Un volcà: el con verd o de cendra, el cràter i, de vegades, la lava i el fum. */
  crater(x: number, y: number, s: number, green: boolean, smoke: boolean) {
    const c = green ? '#5f8f3a' : '#6b4a3a';
    const by = y + 14 * s;
    const ty = by - 24 * s;
    const R0 = 34 * s;
    const Ry = 11 * s;
    const r = 13 * s;
    const ry = 4.6 * s;
    const body = `M${r1(x - R0)} ${r1(by)} A${r1(R0)} ${r1(Ry)} 0 0 0 ${r1(x + R0)} ${r1(by)} L${r1(x + r)} ${r1(ty)} A${r1(r)} ${r1(ry)} 0 0 1 ${r1(x - r)} ${r1(ty)}Z`;
    const lit = `M${r1(x - R0)} ${r1(by)} A${r1(R0)} ${r1(Ry)} 0 0 0 ${r1(x - 4 * s)} ${r1(by + Ry * 0.993)} L${r1(x - 1 * s)} ${r1(ty + ry)} A${r1(r)} ${r1(ry)} 0 0 1 ${r1(x - r)} ${r1(ty)}Z`;
    let o = om(x + 12 * s, by + 2 * s, R0 * 1.05, Ry * 1.05);
    let ratlles = '';
    for (let i = 1; i < 8; i++) {
      const a = Math.PI * (i / 8);
      ratlles += `<path d="M${r1(x - Math.cos(a) * r)} ${r1(ty + Math.sin(a) * ry)} L${r1(x - Math.cos(a) * R0 * 0.92)} ${r1(by + Math.sin(a) * Ry * 0.92)}" stroke="${dark(c, 0.25)}" stroke-width="${r1(1.1 * s)}" opacity=".5"/>`;
    }
    let boca = `<ellipse cx="${x}" cy="${r1(ty)}" rx="${r1(r)}" ry="${r1(ry)}" fill="${dark(c, 0.55)}" stroke="${O}" stroke-width="1"/>`;
    if (!green) boca += `<ellipse cx="${x}" cy="${r1(ty + 0.6 * s)}" rx="${r1(8.5 * s)}" ry="${r1(2.8 * s)}" fill="#ff6a1a"/><ellipse cx="${x}" cy="${r1(ty + 0.6 * s)}" rx="${r1(4 * s)}" ry="${r1(1.3 * s)}" fill="#ffd166"/>${glow(x, ty, 26 * s)}`;
    o += toy(`<path d="${body}"/>${ell(x, ty, r, ry)}`, `<path d="${body}" fill="${dark(c, 0.3)}"/><path d="${lit}" fill="${c}"/>${ratlles}${boca}`, OW + 0.5);
    if (smoke) for (let i = 0; i < 3; i++) o += `<circle cx="${r1(x + (5 + i * 7) * s)}" cy="${r1(ty - (7 + i * 9) * s)}" r="${r1((4.5 + i * 2.4) * s)}" fill="#e2ddd6" stroke="${O}" stroke-width=".9" opacity="${r1(0.92 - i * 0.2)}"/>`;
    return o;
  },
  /** Columnes de basalt: hexàgons de diferents alçades. */
  basalt(x: number, y: number, R: Rand) {
    const hexa = `<polygon points="${[0, 1, 2, 3, 4, 5].map((k) => `${r1(Math.cos((k * Math.PI) / 3) * 6)},${r1((Math.sin((k * Math.PI) / 3) * 6) / K)}`).join(' ')}"`;
    const cols = Array.from({ length: 6 }, (_, i) => ({ cx: x + (i % 3) * 11 + (i > 2 ? 5.5 : 0), cy: y + (i > 2 ? 9.5 : 0), h: 3 + R() * 9, c: ['#4a4a52', '#55555e', '#3f3f47'][Math.floor(R() * 3)]! }));
    return cols
      .sort((a, b) => a.cy - b.cy)
      .map((q) => extr(q.cx, q.cy, 0, q.h, hexa, light(q.c, 0.12), q.c))
      .join('');
  },
  /** Una fumarola: fum blanc que surt d'una esquerda encesa. */
  fumarole(x: number, y: number) {
    return `${traç(`M${x - 8} ${y + 4} l5 -2 l4 3 l6 -2`, 2, '#ff7a2a')}${glow(x, y + 3, 9)}${[[2, -6, 5], [6, -14, 7], [12, -24, 9]].map(([dx, dy, r], i) => `<circle cx="${x + dx!}" cy="${y + dy!}" r="${r}" fill="#ece8e2" stroke="${O}" stroke-width=".8" opacity="${r1(0.85 - i * 0.22)}"/>`).join('')}`;
  },
  /** Fitxes que fan de pas per sobre de la lava. */
  lavaStones(x: number, y: number, R: Rand) {
    let o = `<path d="M${x - 36} ${y + 2} q18 -10 36 0 t36 0" stroke="#ff5a1a" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M${x - 36} ${y + 2} q18 -10 36 0 t36 0" stroke="#ffc24a" stroke-width="3" fill="none" stroke-linecap="round"/>${glow(x, y, 22)}`;
    for (let i = 0; i < 3; i++) o += D.tile(x - 22 + i * 22, y + (i === 1 ? -3 : 1), R() * 30 - 15, TILE_COLORS[Math.floor(R() * 4)]!, 1 + Math.floor(R() * 4));
    return o;
  },
  /** Una illeta de roca: escuma, la roca amb gruix i una mica de verd. */
  islet(x: number, y: number, R: Rand, s = 1) {
    return illeta(x, y, R, s);
  },
  /** Un far a la punta d'una illeta: torre blanca amb anells vermells, la llanterna i la cúpula. */
  lighthouse(x: number, y: number, R: Rand, onIslet = true) {
    const by = y + 1;
    const h = 30;
    const r = 5.5;
    const anells = [7, 17].map((t) => `<path d="M${r1(x - r)} ${r1(by - t)} A${r} ${r1(r * 0.42)} 0 0 0 ${r1(x + r)} ${r1(by - t)} V${r1(by - t - 4.5)} A${r} ${r1(r * 0.42)} 0 0 1 ${r1(x - r)} ${r1(by - t - 4.5)}Z" fill="#e63946" opacity=".9"/>`).join('');
    const lt = by - h;
    return (
      (onIslet ? illeta(x, y + 4, R, 1.1) : om(x + 10, by + 1, 13, 4)) +
      cil(x, by, r, h, '#ffffff') +
      anells +
      `<ellipse cx="${x}" cy="${lt}" rx="7.5" ry="2.6" fill="#3a3a3a" stroke="${O}" stroke-width="1"/>` +
      cil(x, lt, 4, 6, '#ffe9a0', '', 1.7) +
      `<path d="M${x - 1.5} ${lt} v-6 M${x + 2} ${lt} v-6" stroke="${O}" stroke-width=".7"/>` +
      cupula(x, lt - 6, 4.6, 4.4, '#e63946') +
      `<path d="M${x} ${lt - 3} L${x + 70} ${lt - 29} L${x + 70} ${lt - 9}z" fill="#fff6c2" opacity=".18" data-llum="1"/>` +
      glow(x, lt - 3, 24)
    );
  },
  /** Un veler: el buc, el pal, la vela i l'estela. */
  sailboat(x: number, y: number, rot: number, c: string) {
    const r = rot * RAD;
    const dx = Math.cos(r);
    const dy = Math.sin(r) * K;
    const estela = `<g transform="${pla(x, y + 2, r, 0)}"><path d="M-30 0 q8 -2 16 0 M-30 4 q8 2 16 0" stroke="rgba(255,255,255,.6)" stroke-width="1.2" fill="none"/></g>`;
    const buc = extr(x, y + 2, r, 4, `<path d="M-14 0 Q0 -9 14 0 Q0 9 -14 0Z"`, '#ffffff', '#9aa6b2', `<path d="M-9 0 Q0 -5.5 9 0 Q0 5.5 -9 0Z" fill="#d9c7a3"/>`);
    const [mx, my] = aP(x, y + 2, r, -2, 0, 4);
    const top = my - 26;
    const vela: [number, number][] = [[mx, top], [mx, my - 3], [mx + 14 * dx, my - 3 + 14 * dy]];
    const fosca: [number, number][] = [[mx, top], [mx + 7 * dx, my - 3 + 7 * dy - 2], [mx + 14 * dx, my - 3 + 14 * dy]];
    return (
      estela +
      buc +
      traç(`M${r1(mx)} ${r1(my)} V${r1(top - 2)}`, 1.4, '#5a5a5a') +
      toy(`<polygon points="${pts(vela)}"/>`, `<polygon points="${pts(vela)}" fill="${c}" stroke="${O}" stroke-width=".8" stroke-linejoin="round"/><polygon points="${pts(fosca)}" fill="${dark(c, 0.18)}" opacity=".6"/>`) +
      `<path d="M${r1(mx)} ${r1(top - 2)} l5 1.5 l-5 1.5z" fill="#e63946" stroke="${O}" stroke-width=".6"/>`
    );
  },
  /** Gavines (dues uves). */
  gulls(x: number, y: number) {
    const d = `M${x - 6} ${y} q3 -3 6 0 q3 -3 6 0 M${x + 8} ${y - 8} q2.5 -2.5 5 0 q2.5 -2.5 5 0`;
    return `<path d="${d}" stroke="${O}" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" stroke="#ffffff" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  },
  /** Un dofí que salta (l'arc i les esquitxades). */
  dolphin(x: number, y: number, rot: number) {
    const cos = `M-12 2 q12 -14 24 0 q-12 -7 -24 0z`;
    const aleta = `M-1 -5 l3 -4 l2 4z`;
    const cua = `M12 2 l4 -3 v6z`;
    return `<g transform="translate(${x} ${y}) rotate(${r1(rot * 0.5)})"><ellipse cx="0" cy="3" rx="14" ry="3" fill="rgba(255,255,255,.45)"/>${toy(`<path d="${cos}"/><path d="${aleta}"/><path d="${cua}"/>`, `<path d="${cos}" fill="#4f6f89"/><path d="M-10 0.6 q10 -11 20 -.6 q-10 -5 -20 .6z" fill="#7aa0bd"/><path d="${aleta}" fill="#4a6a84"/><path d="${cua}" fill="#5f7f99"/><circle cx="-6.5" cy="-1.2" r=".8" fill="${O}"/>`, 2.6)}<circle cx="-15" cy="1" r="1.4" fill="#fff" opacity=".8"/><circle cx="16" cy="0" r="1.2" fill="#fff" opacity=".8"/></g>`;
  },
  /** Un flamenc del Delta, dret dins de l'aigua: les potes, el cos rosa, el coll en essa i el bec negre. */
  flamingo(x: number, y: number, flip: boolean) {
    const f = flip ? -1 : 1;
    const potes = `M-1 8 V-4 M2 8 L1.5 2 L-2.5 0`;
    const coll = `M5 -9 q6 -2 4 -9 q-2 -6 4 -7`;
    return `<g transform="translate(${x} ${y}) scale(${f} 1)"><ellipse cx="1" cy="8.5" rx="9" ry="2.6" fill="rgba(255,255,255,.4)"/>${traç(potes, 1.1, '#e5708f')}${toy(`<ellipse cx="0" cy="-8" rx="8" ry="5"/><path d="${coll}" fill="none" stroke-width="${2.4 + OW}"/>${cir(13, -25, 2.6)}`, `<ellipse cx="0" cy="-8" rx="8" ry="5" fill="#e5708f"/><ellipse cx="-.8" cy="-9" rx="6.6" ry="3.8" fill="#f497b0"/><path d="M-2 -10 q-2 -4 3 -2" fill="#e5708f"/><path d="${coll}" fill="none" stroke="#f497b0" stroke-width="2.4" stroke-linecap="round"/><circle cx="13" cy="-25" r="2.6" fill="#f497b0"/><circle cx="13.6" cy="-25.6" r=".6" fill="${O}"/>`)}<path d="M15 -24 l3 2.4" stroke="#2a2a2a" stroke-width="2" stroke-linecap="round"/></g>`;
  },
  /** Una barraca del Delta: parets blanques, la teulada de canyís molt dreta i la creu a dalt. */
  barraca(x: number, y: number, rot: number) {
    const r = Math.max(-0.4, Math.min(0.4, rot * RAD));
    const c = casa(x, y + 8, r, 26, 18, 9, '#f5f0e1', '#c9a45c', 16, { finestra: '#ffe08a', porta: '#5a7a9a' });
    const [cx, cy] = aP(x, y + 8, r, 13, 0, 9 + 16);
    return c.svg + traç(`M${r1(cx)} ${r1(cy)} v-6 M${r1(cx - 2.4)} ${r1(cy - 4)} h4.8`, 1.2, '#ffffff') + glow(c.llum[0], c.llum[1], 10);
  },
  /** Canyís i boga a la vora de l'aigua. */
  reeds(x: number, y: number, R: Rand) {
    const tiges = Array.from({ length: 7 }, () => ({ rx: x + (R() - 0.5) * 22, ry: y + (R() - 0.5) * 10 + 4, l: R() * 4 - 2 })).sort((a, b) => a.ry - b.ry);
    return tiges
      .map(({ rx, ry, l }) => `${traç(`M${r1(rx)} ${r1(ry)} l${r1(l)} -14`, 1.2, '#6b8f3a')}<ellipse cx="${r1(rx + l * 0.92)}" cy="${r1(ry - 13)}" rx="1.6" ry="3.4" fill="#7a4a2a" stroke="${O}" stroke-width=".8"/>`)
      .join('');
  },
  /** Un martinet blanc, dret dins l'aigua de l'arrossar. */
  heron(x: number, y: number) {
    return `<ellipse cx="${x}" cy="${y + 8}" rx="8" ry="2.4" fill="rgba(255,255,255,.4)"/>${traç(`M${x - 1} ${y + 8} V${y - 2} M${x + 2} ${y + 8} V${y - 2}`, 1, '#e9a800')}${toy(`${ell(x, y - 5, 6.5, 4)}<path d="M${x + 4} ${y - 6} q5 -6 3 -11" fill="none" stroke-width="${2 + OW}"/>${cir(x + 7, y - 17, 2.2)}`, `<ellipse cx="${x}" cy="${y - 5}" rx="6.5" ry="4" fill="#dfe6ee"/><ellipse cx="${x - 0.6}" cy="${y - 5.8}" rx="5.4" ry="3" fill="#ffffff"/><path d="M${x + 4} ${y - 6} q5 -6 3 -11" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/><circle cx="${x + 7}" cy="${y - 17}" r="2.2" fill="#ffffff"/><circle cx="${x + 7.6}" cy="${y - 17.4}" r=".5" fill="${O}"/>`)}<path d="M${x + 8.5} ${y - 17} l5 1" stroke="#e9a800" stroke-width="1.4" stroke-linecap="round"/>`;
  },
  /** Una màscara de Carnestoltes amb plomes. */
  mask(x: number, y: number, rot: number, c: string) {
    const f = `<path d="M-12 -2 q12 -8 24 0 q-2 8 -8 8 q-4 0 -4 -4 q0 4 -4 4 q-6 0 -8 -8z"`;
    const forats = `<ellipse cx="-5" cy="0" rx="3" ry="2" fill="#1a1a2a"/><ellipse cx="5" cy="0" rx="3" ry="2" fill="#1a1a2a"/><path d="M-12 -2 q12 -8 24 0" stroke="#ffd23f" stroke-width="1.2" fill="none"/>`;
    const [px, py] = aP(x, y + 2, rot * RAD, 10, -3, 2);
    return extr(x, y + 2, rot * RAD, 2.2, f, c, dark(c, 0.35), forats) + traç(`M${r1(px)} ${r1(py)} q4 -10 1 -17 M${r1(px + 2)} ${r1(py)} q8 -8 7 -15`, 2, '#9b3fd1');
  },
  /** Una torre del telefèric: d'acer, amb les creus i el braç que aguanta el cable (a `PYLON_H` d'alt). */
  pylon(x: number, y: number) {
    const creu = (_: number, a: number) => `<path d="M0 0 L${r1(a)} ${r1(PYLON_H / KZ)} M${r1(a)} 0 L0 ${r1(PYLON_H / KZ)}" stroke="#2f3540" stroke-width="1"/>`;
    return om(x + 9, y + 3, 10, 3.5, 'rgba(40,50,70,.25)') + bloc(x, y + 3, 0.3, 7, 7, PYLON_H / KZ, '#7a8496', '#2f3540', '', creu) + traç(`M${x - 9} ${r1(y - PYLON_H + 2)} h18`, 2, '#5b6576');
  },
  /** Una cabina del telefèric, penjada del cable (que passa a `PYLON_H` per sobre de (x, y)). */
  cabin(x: number, y: number, c: string) {
    const finestres = (_: number, a: number) => `<rect x="${r1(a * 0.15)}" y="1.6" width="${r1(a * 0.7)}" height="3.6" rx="1" fill="#dbeafe" stroke="${O}" stroke-width=".6"/>`;
    return om(x + 6, y + 8, 8, 3, 'rgba(40,50,70,.22)') + traç(`M${x} ${r1(y - PYLON_H)} V${r1(y - 14)}`, 1, '#3a4250') + bloc(x, y - 6, 0.25, 12, 9, 10, c, dark(c, 0.5), '', finestres, light(c, 0.1)) + glow(x, y - 10, 9);
  },
  /** Un faig: el tronc gris, la copa de tons de tardor i, a l'hivern, neu a dalt. */
  beech(x: number, y: number, s: number, seed: number, snow: boolean) {
    const tones = ['#b5651d', '#c27a36', '#a4561c', '#cf8a45'];
    const by = y + 10 * s;
    const bl: [number, number, number, string][] = [];
    for (let i = 0; i < 5; i++) {
      const a = seed + i * 1.25;
      bl.push([x + Math.cos(a) * 7 * s, by - 20 * s + Math.sin(a) * 4 * s, (6.5 + (i % 2) * 2) * s, tones[Math.abs(i + Math.floor(seed)) % 4]!]);
    }
    bl.sort((p, q) => p[1] - q[1]);
    let o = om(x + 9 * s, by, 15 * s, 5 * s) + traç(`M${r1(x)} ${r1(by)} V${r1(by - 12 * s)}`, 3 * s, '#8d8f93') + boles(bl, tones[0]!);
    if (snow) o += boles([[x - 4 * s, by - 28 * s, 4 * s], [x + 3 * s, by - 29 * s, 4.4 * s]], '#ffffff', '#a9bfdc');
    return o;
  },
  /** Una talaia de fusta: quatre potes, la plataforma amb la barana i una teulada. */
  watchtower(x: number, y: number) {
    const H = 30;
    const P = (u: number, v: number, z: number) => aP(x, y, 0, u, v, z);
    const pota = (u: number, v: number) => {
      const [ax, ay] = P(u, v, 0);
      const [bx, by] = P(u * 0.8, v * 0.8, H);
      return `M${r1(ax)} ${r1(ay)} L${r1(bx)} ${r1(by)}`;
    };
    const darrere = traç(`${pota(-13, -13)} ${pota(13, -13)}`, 2.4, '#7a4a22');
    const davant = traç(`${pota(-13, 13)} ${pota(13, 13)}`, 2.6, '#9a6a3a');
    const [cx1, cy1] = P(-12, 12, 6);
    const [cx2, cy2] = P(12, 12, H - 6);
    const tirant = traç(`M${r1(cx1)} ${r1(cy1)} L${r1(cx2)} ${r1(cy2)}`, 1.4, '#7a4a22');
    const posts = [[-10, -10], [10, -10], [-10, 10], [10, 10]].map(([u, v]) => {
      const [ax, ay] = P(u!, v!, H + 3);
      const [bx, by] = P(u!, v!, H + 16);
      return `M${r1(ax)} ${r1(ay)} L${r1(bx)} ${r1(by)}`;
    });
    const plataforma = llosa(x, y, 0, 26, 26, 3, '#b07a40', '#5e3b1c', [-6, 0, 6].map((v) => `<path d="M-13 ${v} h26" stroke="#7a4a22" stroke-width=".7"/>`).join(''), H, 2);
    const [rx, ry] = P(0, 0, H + 16);
    return om(x + 14, y + 3, 22, 7) + darrere + davant + tirant + plataforma + traç(posts.join(' '), 1.6, '#8a5a2b') + con(rx, ry + 2, 19, 13, '#7a4a2a') + con(rx, ry - 6, 9, 6, '#f4f8ff');
  },
  /** La casa de bombes del Delta, amb la xemeneia alta de maó. */
  pumpHouse(x: number, y: number) {
    const c = casa(x, y + 8, 0, 30, 22, 14, '#d9c7a0', '#b5651d', 9);
    const [tx, ty] = aP(x, y + 8, 0, -8, -6, 0);
    return bloc(tx, ty, 0, 7, 7, 42, '#b5651d', '#5a2a0a', '', (_, a) => `<path d="M0 6 h${r1(a)} M0 16 h${r1(a)}" stroke="#7a4420" stroke-width=".7"/>`, '#3a1a0a') + c.svg + glow(c.llum[0], c.llum[1], 12);
  },
  /** La carrossa del Carnestoltes: una fitxa gegant amb la R, sobre rodes. */
  float(x: number, y: number) {
    const dalt = `<rect x="-22" y="-16" width="44" height="32" rx="5" fill="#fff" stroke="#ffd23f" stroke-width="2.4"/><text x="0" y="9" text-anchor="middle" font-size="26" font-weight="900" font-family="system-ui,sans-serif" fill="#e11d48" stroke="${O}" stroke-width=".9" paint-order="stroke">R</text>`;
    const rodes = (i: number, a: number) =>
      i === 2 ? [12, a - 12].map((s) => `<circle cx="${r1(s)}" cy="14" r="7" fill="#3a3a3a" stroke="${O}" stroke-width="1"/><circle cx="${r1(s)}" cy="14" r="2.6" fill="#ffd23f"/>`).join('') + `<path d="M0 2 h${r1(a)}" stroke="#ffd23f" stroke-width="2"/>` : '';
    return om(x + 14, y + 12, 46, 12) + bloc(x, y + 8, 0, 76, 48, 16, '#7c3aed', '#3b0f80', dalt, rodes, '#8b5cf6');
  },
  /** Unes estovalles de pícnic de quadres, amb gruix i les puntes caigudes. */
  picnicCloth(x: number, y: number, rot: number) {
    let q = '';
    for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) q += `<rect x="${r1(-28 + i * 8)}" y="${r1(-19 + j * 7.6)}" width="8" height="7.6" fill="#e63946"/>`;
    return llosa(x, y, rot * RAD, 56, 38, 1.4, '#ffffff', '#c93a46', q, 0, 3);
  },
  /** Un pantalà o una passera de fusta, de `xa` a `xb`, amb els pals i els taulons. */
  pier(xa: number, xb: number, y: number, d = 18) {
    return pantala(xa, xb, y, d);
  },
  /** Una garlanda de banderetes penjada d'una banda a l'altra del carrer. */
  garland(x0: number, x1: number, y: number, sag: number, colors: readonly string[], gapMid = 0) {
    const d = `M${r1(x0)} ${r1(y)} Q${r1((x0 + x1) / 2)} ${r1(y + sag * 2)} ${r1(x1)} ${r1(y)}`;
    let o = `<path d="${d}" stroke="${O}" stroke-width="2.4" fill="none"/><path d="${d}" stroke="#f4e9d0" stroke-width="1" fill="none"/>`;
    for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9;
      const bx = x0 + (x1 - x0) * t;
      const by = y + sag * 2 * 2 * t * (1 - t);
      if (Math.abs(bx - (x0 + x1) / 2) < gapMid) continue;
      const c = colors[i % colors.length]!;
      o += `<path d="M${r1(bx - 4.5)} ${r1(by)} h9 l-4.5 9z" fill="${c}" stroke="${O}" stroke-width="1.3" stroke-linejoin="round"/><path d="M${r1(bx - 3)} ${r1(by + 1)} h3.5 l-1.7 3.4z" fill="${light(c, 0.35)}"/>`;
    }
    return o;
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

  /* ---- Els ametllers en flor (capítol 21) ---- */

  /** Un ametller florit: el tronc tort que s'obre en branques, la capçada de flor i els pètals que ja han caigut. */
  almond(x: number, y: number, s: number, seed: number, flor: readonly string[] = FLOR_ROSA) {
    const by = y + 10 * s;
    const P = (dx: number, dy: number): [number, number] => [x + dx * s, by - dy * s];
    const to = (dx: number, dy: number) => `${r1(P(dx, dy)[0])} ${r1(P(dx, dy)[1])}`;
    // El balanç del tronc: cap a una banda o cap a l'altra, segons la llavor.
    const t = Math.sin(seed * 2.1) > 0 ? 1 : -1;
    let o = om(x + 9 * s, by, 18 * s, 5.4 * s);
    o += `<path d="${petals(x + 2 * s, by + 1.5 * s, 17 * s, 4.6 * s, 9, seed, 0.62 * s + 0.35)}" fill="${flor[1]}" stroke="${dark(flor[1]!, 0.18)}" stroke-width=".5"/>`;
    const tronc = `M${to(-4, -0.6)} Q${to(0.4 * t - 1.6, 4)} ${to(-1.2 * t - 1.7, 10)} L${to(-1.2 * t + 1.7, 11)} Q${to(0.4 * t + 2.2, 5)} ${to(4.4, -0.4)} Q${to(0, -2)} ${to(-4, -0.6)}Z`;
    o += traç(`M${to(-1.2 * t, 10)} Q${to(-4 * t, 14)} ${to(-8 * t, 18)}`, 2.8 * s, '#6b4a3a') + traç(`M${to(-1.2 * t, 10)} Q${to(3 * t, 13)} ${to(7 * t, 19)}`, 2.4 * s, '#7d5745');
    o += toy(`<path d="${tronc}"/>`, `<path d="${tronc}" fill="#6b4a3a"/><path d="M${to(-2.4, 1)} Q${to(0.4 * t - 0.6, 5)} ${to(-1.2 * t - 0.8, 10)}" stroke="#9a7360" stroke-width="${r1(1.3 * s)}" fill="none" stroke-linecap="round"/>`);
    const llocs: [number, number, number][] = [[-9 * t, 21, 8], [9 * t, 22, 7.6], [-12.5 * t, 27, 5.6], [0, 24, 7.4], [12 * t, 28, 5.2], [-5 * t, 31, 7.6], [5.5 * t, 32, 6.8]];
    o += bloom(llocs.map(([dx, dy, r], i) => [...P(dx + Math.sin(seed + i * 1.7) * 1.2, dy + Math.cos(seed * 1.3 + i * 2.2)), (r + Math.sin(seed * 1.9 + i) * 0.7) * s, flor[i % 3]!] as const));
    return o + flowers(llocs.slice(0, 7).map(([dx, dy], i) => [...P(dx + Math.cos(seed + i * 2.6) * 3.4, dy - 1 + Math.sin(seed + i * 2.6) * 2.6)] as const), 1.7 * s, flor[3]!);
  },
  /**
   * L'ametller vell (el lloc principal del capítol 21): uns 210 × 175. El tronc
   * gruixut i foradat, on s'amaga una fitxa; les branques que surten entre la
   * flor, els fanalets de paper que han quedat del Carnestoltes, un gronxador
   * que es mou a poc a poc (`rc-gronxa`) i fitxes enganxades a la capçada.
   */
  oldAlmond(x: number, y: number) {
    const to = (dx: number, dy: number) => `${r1(x + dx)} ${r1(y - dy)}`;
    let o = `<ellipse cx="${r1(x + 16)}" cy="${r1(y + 1)}" rx="92" ry="22" fill="rgba(60,30,50,.2)"/>`;
    o += [FLOR_ROSA[0], FLOR_ROSA[1], '#ffffff'].map((c, i) => `<path d="${petals(x + 2, y + 6, 96 - i * 8, 23 - i * 2, 40, i * 17 + 5, 1.25)}" fill="${c}" stroke="#d98aa8" stroke-width=".5"/>`).join('');
    // Les branques de darrere i la capçada fonda.
    o += traç(`M${to(-6, 42)} Q${to(-34, 58)} ${to(-66, 70)}`, 9, '#5d3f33') + traç(`M${to(4, 44)} Q${to(30, 66)} ${to(70, 68)}`, 8, '#5d3f33') + traç(`M${to(0, 44)} Q${to(-6, 74)} ${to(6, 100)}`, 10, '#6b4a3a');
    const fons: [number, number, number, string][] = [[-74, 84, 25, '#ef96b6'], [-44, 104, 29, '#f3a3bf'], [0, 118, 32, '#ef96b6'], [44, 108, 29, '#f3a3bf'], [76, 86, 24, '#ef96b6'], [-20, 86, 22, '#e98aac'], [24, 88, 23, '#e98aac']];
    const davant: [number, number, number, string][] = [
      [-88, 74, 17, FLOR_ROSA[1]], [-62, 78, 20, FLOR_ROSA[0]], [-78, 100, 19, FLOR_ROSA[1]], [-50, 122, 22, FLOR_ROSA[1]], [-20, 138, 22, FLOR_ROSA[0]], [12, 146, 21, '#ffffff'],
      [40, 134, 22, FLOR_ROSA[1]], [66, 114, 20, FLOR_ROSA[0]], [88, 94, 17, FLOR_ROSA[1]], [90, 74, 14, '#ffffff'], [62, 78, 18, FLOR_ROSA[0]], [30, 104, 20, FLOR_ROSA[1]], [-30, 106, 20, '#ffffff'], [0, 112, 18, FLOR_ROSA[0]],
    ];
    const at = (l: readonly (readonly [number, number, number, string])[]) => l.map(([dx, dy, r, c]) => [x + dx, y - dy, r, c] as const);
    o += toy([...at(fons), ...at(davant)].map(([cx, cy, r]) => cir(cx, cy, r)).join(''), '', 5);
    o += at(fons).map(([cx, cy, r, c]) => bolaP(cx, cy, r, c, mix(c, '#8e2a5c', 0.3))).join('');
    // Les branques que es veuen entre la flor.
    o += traç(`M${to(-4, 52)} Q${to(-22, 78)} ${to(-46, 92)} M${to(-30, 82)} Q${to(-34, 96)} ${to(-30, 104)}`, 4.6, '#6b4a3a') + traç(`M${to(4, 54)} Q${to(20, 82)} ${to(52, 96)} M${to(28, 86)} Q${to(30, 98)} ${to(22, 112)}`, 4.2, '#6b4a3a');
    o += at(davant).map(([cx, cy, r, c]) => bolaP(cx, cy, r, c, mix(c, '#b8386f', 0.34))).join('');
    // El tronc, amb les arrels i el forat; un ram de flor en tapa l'entroncament.
    const tronc = `M${to(-30, -5)} Q${to(-15, 4)} ${to(-15, 20)} Q${to(-17, 34)} ${to(-26, 50)} L${to(-12, 56)} Q${to(-2, 48)} ${to(2, 58)} L${to(16, 54)} Q${to(11, 40)} ${to(14, 22)} Q${to(16, 6)} ${to(32, -4)} Q${to(18, -6)} ${to(12, 0)} Q${to(4, -9)} ${to(-6, -2)} Q${to(-16, -9)} ${to(-30, -5)}Z`;
    o += toy(`<path d="${tronc}"/>`, `<path d="${tronc}" fill="#6b4a3a"/><path d="M${to(-12, 4)} Q${to(-12, 24)} ${to(-20, 48)} M${to(-6, 6)} Q${to(-8, 24)} ${to(-12, 40)}" stroke="#9a7360" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M${to(12, 3)} Q${to(6, 24)} ${to(9, 50)}" stroke="#452c23" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>`, 4);
    o += bloom([[x - 9, y - 60, 11, FLOR_ROSA[0]], [x + 8, y - 63, 12, FLOR_ROSA[1]]]);
    o += `<ellipse cx="${r1(x - 1)}" cy="${r1(y - 27)}" rx="8.6" ry="11" fill="#2f1c18" stroke="${O}" stroke-width="1.6"/><path d="M${to(-9, 30)} Q${to(-8, 39)} ${to(0, 38.6)}" stroke="#a88370" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    o += `<g transform="translate(${r1(x - 1)} ${r1(y - 22)}) rotate(-9)"><rect x="-5" y="-7" width="10" height="13" rx="2" fill="#f59e0b" stroke="${O}" stroke-width="1.2"/><text x="0" y="3" text-anchor="middle" font-size="9" font-weight="900" font-family="system-ui,sans-serif" fill="#fff" stroke="${O}" stroke-width=".7" paint-order="stroke">8</text></g>` + glow(x - 1, y - 24, 20);
    // Les flors obertes, en rams, i les fitxes enganxades.
    o += flowers(([[-84, 78], [-66, 72], [-72, 104], [-52, 128], [-40, 116], [-14, 144], [-26, 104], [8, 152], [22, 138], [46, 140], [36, 100], [64, 118], [80, 104], [90, 80], [58, 74], [4, 108], [-6, 126], [-9, 60], [9, 64]] as const).map(([dx, dy]) => [x + dx, y - dy] as const), 2.7, FLOR_ROSA[3]);
    const cau = (dx: number, dy: number, gir: number, c: string, n: number) =>
      `<g transform="translate(${r1(x + dx)} ${r1(y - dy)}) rotate(${gir})"><rect x="-8" y="-9.4" width="16" height="21" rx="3" fill="${dark(c, 0.32)}" stroke="${O}" stroke-width="2.4"/><rect x="-8" y="-11.4" width="16" height="20" rx="3" fill="${c}" stroke="${O}" stroke-width="1"/><text x="0" y="2.6" text-anchor="middle" font-size="12.5" font-weight="900" font-family="system-ui,sans-serif" fill="#fff" stroke="${O}" stroke-width=".8" paint-order="stroke">${n}</text><path d="M-4 5.6 h8" stroke="#fff" stroke-width="1.2" opacity=".7"/></g>`;
    o += cau(-52, 98, -16, '#e11d48', 5) + cau(14, 126, 12, '#2563eb', 6) + cau(68, 94, 20, '#3f3f46', 7);
    // Els fanalets i el gronxador, penjats sota la capçada.
    o += E.paperLantern(x - 82, y - 60, '#e11d48', 6) + E.paperLantern(x - 52, y - 60, '#2563eb', 13) + E.paperLantern(x + 86, y - 62, '#f59e0b', 9);
    const gx = x + 50;
    const gy = y - 62;
    o += `<g class="rc-gronxa"><path d="M${r1(gx - 9)} ${r1(gy)} V${r1(gy + 42)} M${r1(gx + 9)} ${r1(gy)} V${r1(gy + 42)}" stroke="${O}" stroke-width="3"/><path d="M${r1(gx - 9)} ${r1(gy)} V${r1(gy + 42)} M${r1(gx + 9)} ${r1(gy)} V${r1(gy + 42)}" stroke="#e9d3a4" stroke-width="1.3"/>${llosa(gx, gy + 46, 0, 27, 10, 2.4, '#c98a45', '#7a4a2a', '', 0.01)}${fitxaDreta(gx, gy + 45, 0, '#e11d48', 4, 3)}</g>`;
    return o;
  },
  /** Un arc de roca que surt del mar (uns 130 × 95), amb pins a dalt i l'escuma al peu. */
  seaArch(x: number, y: number) {
    const P = (dx: number, dy: number) => `${r1(x + dx)} ${r1(y + dy)}`;
    const roca = `M${P(-64, 8)} Q${P(-72, -26)} ${P(-54, -48)} Q${P(-44, -72)} ${P(-16, -72)} Q${P(8, -84)} ${P(32, -68)} Q${P(58, -58)} ${P(60, -28)} Q${P(70, -8)} ${P(64, 8)} Q${P(46, 18)} ${P(27, 9)} Q${P(32, -30)} ${P(4, -38)} Q${P(-24, -34)} ${P(-20, 9)} Q${P(-42, 18)} ${P(-64, 8)}Z`;
    let o = `<ellipse cx="${r1(x + 6)}" cy="${r1(y + 10)}" rx="74" ry="18" fill="rgba(8,50,90,.32)"/>`;
    for (const [dx, rx] of [[-43, 34], [46, 30]] as const) o += `<ellipse class="rc-ones" cx="${r1(x + dx)}" cy="${r1(y + 10)}" rx="${rx}" ry="8.5" fill="#fff" opacity=".8"/>`;
    o += toy(`<path d="${roca}"/>`, `<path d="${roca}" fill="#b9826a"/>`, 4.4);
    // L'obaga de la dreta, la cara de dins de l'arc, les esquerdes i la llum de ponent.
    o += `<path d="M${P(32, -68)} Q${P(58, -58)} ${P(60, -28)} Q${P(70, -8)} ${P(64, 8)} Q${P(54, 14)} ${P(44, 14)} Q${P(50, -30)} ${P(16, -76)} Q${P(26, -74)} ${P(32, -68)}Z" fill="#8c5b4c"/><path d="M${P(-20, 9)} Q${P(-24, -34)} ${P(4, -38)} Q${P(-10, -28)} ${P(-10, 6)} Q${P(-14, 10)} ${P(-20, 9)}Z" fill="#6f4539"/>`;
    o += `<path d="M${P(-52, -40)} Q${P(-34, -46)} ${P(-24, -58)} M${P(-60, -18)} Q${P(-44, -20)} ${P(-34, -32)} M${P(-56, 0)} Q${P(-44, -4)} ${P(-32, -2)} M${P(36, -40)} l10 -8 M${P(40, -14)} l12 -6" stroke="#6f4539" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M${P(-62, -10)} Q${P(-64, -30)} ${P(-48, -48)} Q${P(-40, -64)} ${P(-18, -67)}" stroke="#eac0a4" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    const herba = `M${P(-46, -58)} Q${P(-34, -76)} ${P(-14, -76)} Q${P(8, -90)} ${P(34, -72)} Q${P(46, -66)} ${P(50, -54)} Q${P(34, -58)} ${P(24, -62)} Q${P(4, -72)} ${P(-10, -62)} Q${P(-28, -66)} ${P(-46, -58)}Z`;
    o += toy(`<path d="${herba}"/>`, `<path d="${herba}" fill="#6f9a4a"/><path d="M${P(-40, -63)} Q${P(-30, -73)} ${P(-14, -73)} Q${P(4, -84)} ${P(24, -75)}" stroke="#a4cc74" stroke-width="2.4" fill="none" stroke-linecap="round"/>`, 2.4);
    return o + D.pine(x + 8, y - 80, 0.95) + D.pine(x - 18, y - 76, 1.25) + D.bush(x + 32, y - 68, 0.8);
  },
  /** El rai gran del Remi (uns 90 × 110): troncs lligats, el pal i una fitxa per vela, amb la caixa de fitxes a bord. */
  tileRaft(x: number, y: number, c = '#e11d48', n = 7) {
    let o = `<ellipse class="rc-ones" cx="${r1(x)}" cy="${r1(y + 12)}" rx="56" ry="15" fill="#fff" opacity=".55"/><ellipse cx="${r1(x + 6)}" cy="${r1(y + 13)}" rx="50" ry="12" fill="rgba(8,50,90,.34)"/>`;
    let formes = '';
    let colors = '';
    for (let i = 0; i < 5; i++) {
      const ty = y - 8 + i * 6;
      const w = 44 - Math.abs(i - 2) * 1.5;
      const tronc = `<rect x="${r1(x - w)}" y="${r1(ty)}" width="${r1(2 * w)}" height="8.4" rx="4.2"`;
      formes += `${tronc}/>`;
      colors += `${tronc} fill="${i % 2 ? '#b77d3e' : '#c98a45'}" stroke="${O}" stroke-width="1"/><path d="M${r1(x - w + 6)} ${r1(ty + 2.4)} H${r1(x + w - 12)}" stroke="#ecc487" stroke-width="1.6" stroke-linecap="round" opacity=".8"/><ellipse cx="${r1(x + w - 3.4)}" cy="${r1(ty + 4.2)}" rx="2.6" ry="3.2" fill="#ecc487" stroke="${O}" stroke-width=".8"/>`;
    }
    o += toy(formes, colors, 4) + `<path d="M${r1(x - 30)} ${r1(y - 8)} v33 M${r1(x + 28)} ${r1(y - 8)} v33" stroke="#f3e3b8" stroke-width="3" stroke-dasharray="3.4 2.4"/>`;
    o += traç(`M${r1(x - 6)} ${r1(y + 4)} V${r1(y - 92)}`, 4, '#8a5a34');
    // La vela, inflada pel vent.
    const vela = `M${r1(x - 1)} ${r1(y - 84)} Q${r1(x + 30)} ${r1(y - 92)} ${r1(x + 44)} ${r1(y - 78)} Q${r1(x + 50)} ${r1(y - 46)} ${r1(x + 42)} ${r1(y - 18)} Q${r1(x + 26)} ${r1(y - 28)} ${r1(x - 1)} ${r1(y - 20)} Q${r1(x + 8)} ${r1(y - 52)} ${r1(x - 1)} ${r1(y - 84)}Z`;
    o += toy(`<path d="${vela}"/>`, `<path d="${vela}" fill="${c}"/><path d="M${r1(x + 34)} ${r1(y - 85)} Q${r1(x + 44)} ${r1(y - 82)} ${r1(x + 44)} ${r1(y - 78)} Q${r1(x + 50)} ${r1(y - 46)} ${r1(x + 42)} ${r1(y - 18)} L${r1(x + 32)} ${r1(y - 23)} Q${r1(x + 42)} ${r1(y - 52)} ${r1(x + 34)} ${r1(y - 85)}Z" fill="${dark(c, 0.26)}"/><path d="M${r1(x + 5)} ${r1(y - 80)} Q${r1(x + 22)} ${r1(y - 86)} ${r1(x + 32)} ${r1(y - 81)}" stroke="#fff" stroke-width="2.6" fill="none" opacity=".55" stroke-linecap="round"/><text x="${r1(x + 24)}" y="${r1(y - 39)}" text-anchor="middle" font-size="34" font-weight="900" font-family="system-ui,sans-serif" fill="#fff" stroke="${O}" stroke-width="1.6" paint-order="stroke">${n}</text><path d="M${r1(x + 14)} ${r1(y - 31)} q10 -2.6 20 1" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".8"/>`, 4);
    o += `<path d="M${r1(x - 6)} ${r1(y - 92)} l-15 4 15 5z" fill="#ffd23f" stroke="${O}" stroke-width="1.2" stroke-linejoin="round"/>`;
    return o + D.box(x - 26, y - 2, 0) + bolaP(x + 12, y - 5, 3.4, '#ffe9a0') + glow(x + 12, y - 5, 26);
  },
  /** Una barraca de pedra seca: les filades de pedra, la volta que es tanca, la porta i el llum de dins. */
  stoneHut(x: number, y: number) {
    const by = y + 14;
    const perfil = `M${r1(x - 24)} ${r1(by)} V${r1(by - 17)} Q${r1(x - 22)} ${r1(by - 34)} ${r1(x - 7)} ${r1(by - 41)} Q${r1(x)} ${r1(by - 44)} ${r1(x + 7)} ${r1(by - 41)} Q${r1(x + 22)} ${r1(by - 34)} ${r1(x + 24)} ${r1(by - 17)} V${r1(by)} Q${r1(x)} ${r1(by + 9)} ${r1(x - 24)} ${r1(by)}Z`;
    let o = om(x + 14, by + 1, 30, 8) + toy(`<path d="${perfil}"/>`, `<path d="${perfil}" fill="#cfc3ad"/><path d="M${r1(x + 9)} ${r1(by + 4)} Q${r1(x + 15)} ${r1(by - 26)} ${r1(x + 4)} ${r1(by - 42)} Q${r1(x + 21)} ${r1(by - 35)} ${r1(x + 24)} ${r1(by - 17)} V${r1(by)} Q${r1(x + 17)} ${r1(by + 4)} ${r1(x + 9)} ${r1(by + 4)}Z" fill="#a3967f"/>`, 3.4);
    // Les filades, seguint la volta, i els junts escalonats.
    let files = '';
    let junts = '';
    for (let i = 1; i < 7; i++) {
      const h = i * 5.8;
      const w = h < 17 ? 24 : 24 * Math.sqrt(Math.max(0.05, 1 - ((h - 17) / 27) ** 2));
      const sag = 9 * (1 - h / 48);
      files += `M${r1(x - w)} ${r1(by - h)} Q${r1(x)} ${r1(by - h + sag)} ${r1(x + w)} ${r1(by - h)}`;
      for (let k = 0; k < 5; k++) {
        const t = (k + (i % 2 ? 0.5 : 0.95)) / 5.4;
        const jx = x - w + 2 * w * t;
        junts += `M${r1(jx)} ${r1(by - h + sag * 2 * t * (1 - t))} v5`;
      }
    }
    o += `<path d="${files}${junts}" stroke="#7d725f" stroke-width="1.1" fill="none" opacity=".85"/><path d="M${r1(x - 21)} ${r1(by - 15)} Q${r1(x - 19)} ${r1(by - 31)} ${r1(x - 7)} ${r1(by - 38)}" stroke="#f3ecdc" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    o += `<path d="M${r1(x - 7)} ${r1(by + 3.4)} V${r1(by - 14)} h14 V${r1(by + 3.4)}Z" fill="#3a2a24" stroke="${O}" stroke-width="1.6"/><path d="M${r1(x - 4.6)} ${r1(by + 3)} V${r1(by - 11)} h9 V${r1(by + 3)}Z" fill="#ffca62" opacity=".85"/><rect x="${r1(x - 10)}" y="${r1(by - 18)}" width="20" height="4.4" rx="1.6" fill="#ddd2bd" stroke="${O}" stroke-width="1.4"/>`;
    return o + glow(x, by - 5, 34);
  },
  /** La font del bancal: el mur, el broc i la pica, d'on surt el rec. */
  spring(x: number, y: number) {
    const by = y + 10;
    const pedra = (_i: number, ample: number) => `<path d="M0 8 h${r1(ample)} M0 16 h${r1(ample)} M${r1(ample * 0.3)} 0 v8 M${r1(ample * 0.7)} 0 v8 M${r1(ample * 0.16)} 8 v8 M${r1(ample * 0.84)} 8 v8" stroke="#7d725f" stroke-width="1"/>`;
    let o = om(x + 12, by + 8, 30, 8) + bloc(x, y, 0, 44, 11, 30, '#cfc3ad', '#8f8370', '', pedra, '#ddd2bd');
    o += `<path d="M${r1(x - 11)} ${r1(y + 3)} v-12 q0 -9 11 -9 t11 9 v12z" fill="#8f8370" stroke="${O}" stroke-width="1.4"/>`;
    o += llosa(x, by + 6, 0, 38, 20, 7, '#4fb3d6', '#a3967f', `<rect x="-19" y="-10" width="38" height="20" rx="3" fill="none" stroke="#ddd2bd" stroke-width="4"/><path d="M-9 1 q4 -3 9 0 t9 0" stroke="#fff" stroke-width="1.6" fill="none" opacity=".8"/>`);
    o += `<path class="rc-corrent" d="M${r1(x)} ${r1(by + 1)} V${r1(y - 5)}" stroke="#bfeaff" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="7 3"/>` + toy(`<rect x="${r1(x - 3)}" y="${r1(y - 9)}" width="6" height="5" rx="1.6"/>`, `<rect x="${r1(x - 3)}" y="${r1(y - 9)}" width="6" height="5" rx="1.6" fill="#d99a3a"/>`, 2);
    return o;
  },
  /** El carretó que torna de la rua, ple de disfresses, amb serpentines que hi pengen. */
  disguiseCart(x: number, y: number) {
    const roda = (rx: number, ry: number) =>
      toy(cir(rx, ry, 9), `<circle cx="${r1(rx)}" cy="${r1(ry)}" r="9" fill="#8a5a34"/><circle cx="${r1(rx)}" cy="${r1(ry)}" r="6.2" fill="#e8d6b0"/><path d="M${r1(rx - 7)} ${r1(ry)} h14 M${r1(rx)} ${r1(ry - 7)} v14 M${r1(rx - 5)} ${r1(ry - 5)} l10 10 M${r1(rx + 5)} ${r1(ry - 5)} l-10 10" stroke="#8a5a34" stroke-width="1.6"/><circle cx="${r1(rx)}" cy="${r1(ry)}" r="2.2" fill="#ffd23f" stroke="${O}" stroke-width=".8"/>`);
    let o = om(x + 8, y + 18, 40, 8) + traç(`M${r1(x + 24)} ${r1(y + 4)} L${r1(x + 48)} ${r1(y + 15)}`, 3, '#a9713c');
    o += bloc(x, y + 9, 0, 54, 24, 15, '#c98a45', '#6e4327', '', () => '', '#4a2f1f');
    // El que hi va carregat: robes, un barret de bruixot, una màscara i una fitxa; el tauler del davant en tapa els peus.
    o += boles([[x - 18, y - 7, 9, '#9b3fd1'], [x - 3, y - 11, 10, '#e11d48'], [x + 10, y - 8, 9, '#1fb6e8'], [x + 21, y - 5, 6, '#ffd23f']], '#9b3fd1');
    o += con(x - 15, y - 13, 8, 17, '#4c3a9e') + `<circle cx="${r1(x - 16)}" cy="${r1(y - 19)}" r="1.5" fill="#ffd23f"/>` + E.mask(x + 2, y - 11, -10, '#f59e0b') + fitxaDreta(x + 17, y - 1, 0.12, '#2563eb', 7, 0);
    const [fy, fh] = [y + 9 + 12 * K - 15 * KZ, 15 * KZ];
    const tauler = `<rect x="${r1(x - 27)}" y="${r1(fy)}" width="54" height="${r1(fh)}"`;
    o += `${tauler} fill="#b67a3c" stroke="${O}" stroke-width="1.6"/><path d="M${r1(x - 26)} ${r1(fy + fh * 0.5)} h52" stroke="#7a4a2a" stroke-width="1.2"/><path d="M${r1(x - 26)} ${r1(fy + 1.4)} ${'q3.25 6 6.5 0 '.repeat(8)}" stroke="#ffd23f" stroke-width="2.2" fill="none"/>`;
    o += roda(x - 16, y + 16) + roda(x + 16, y + 16);
    return o + `<path d="M${r1(x + 26)} ${r1(y - 4)} q7 4 3 9 t4 9 t2 6" stroke="#ff5c8a" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M${r1(x - 27)} ${r1(y - 3)} q-6 5 -2 9 t-3 9" stroke="#1fb6e8" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  },
  /** Pètals que ha deixat el vent: una estesa plana, sense vores. */
  petalDrift(x: number, y: number, R: Rand, rx = 20) {
    const seed = Math.floor(R() * 900);
    return FLOR_ROSA.slice(0, 3).map((c, i) => `<path d="${petals(x, y, rx, rx * 0.42, 7, seed + i * 31, 1.15)}" fill="${c}" stroke="#d98aa8" stroke-width=".5"/>`).join('');
  },
  /** Molts pètals en una zona gran, amb dos nodes (el terra de les escenes). */
  petalPatch(x: number, y: number, rx: number, ry: number, n: number, seed: number) {
    return `<path d="${petals(x, y, rx, ry, Math.ceil(n * 0.6), seed, 1.3)}" fill="#f9bfd3"/><path d="${petals(x, y, rx, ry, Math.floor(n * 0.4), seed + 40, 1.3)}" fill="#ffffff"/>`;
  },
  /** Pètals que cauen (`rc-petals`: tres grups que baixen a poc a poc; sense moviment, es queden suspesos). */
  fallingPetals(x: number, y: number, rx: number) {
    return [0, 1, 2].map((i) => `<path class="rc-petals rc-petals-${i}" d="${petals(x, y + i * 14, rx, 38, 7, 60 + i * 23, 1.5)}" fill="${i === 1 ? '#ffffff' : '#fbd0de'}" stroke="#d98aa8" stroke-width=".6"/>`).join('');
  },
  /** Ravenisses, les flors grogues i blanques que surten sota els ametllers al febrer. */
  wildflowers(x: number, y: number, R: Rand) {
    let o = '';
    const n = 4 + Math.floor(R() * 3);
    const c = R() < 0.5 ? '#ffe066' : '#ffffff';
    for (let i = 0; i < n; i++) {
      const fx = x + (R() - 0.5) * 30;
      const fy = y + (R() - 0.5) * 12 + 5;
      const h = 7 + R() * 5;
      o += traç(`M${r1(fx)} ${r1(fy)} q1 ${r1(-h / 2)} 0 ${r1(-h)}`, 1, '#4f9a3a') + toy([0, 1, 2, 3].map((k) => cir(fx + Math.cos(k * 1.57) * 1.7, fy - h + Math.sin(k * 1.57) * 1.5, 1.6)).join(''), [0, 1, 2, 3].map((k) => `<circle cx="${r1(fx + Math.cos(k * 1.57) * 1.7)}" cy="${r1(fy - h + Math.sin(k * 1.57) * 1.5)}" r="1.6" fill="${c}"/>`).join('') + `<circle cx="${r1(fx)}" cy="${r1(fy - h)}" r="1" fill="#e8890c"/>`, 1.8);
    }
    return o;
  },
  /** Un tram solt de marge de pedra seca. */
  dryWall(x: number, y: number, R: Rand) {
    const w = 34 + R() * 10;
    const by = y + 8;
    let formes = '';
    let colors = '';
    const tons = ['#cfc3ad', '#b9ab93', '#ddd2bd', '#a99c86'];
    for (let fila = 0; fila < 3; fila++) {
      let px = x - w / 2 + fila * 2.4;
      const fi = x + w / 2 - fila * 3.2;
      while (px < fi - 3) {
        const pw = Math.min(fi - px, 6 + R() * 6);
        const ph = 5.6 - fila * 0.5;
        const r = `<rect x="${r1(px)}" y="${r1(by - (fila + 1) * 5.2)}" width="${r1(pw)}" height="${r1(ph)}" rx="1.9"`;
        const c = tons[Math.floor(R() * 4)]!;
        formes += `${r}/>`;
        colors += `${r} fill="${c}" stroke="${O}" stroke-width=".8"/><path d="M${r1(px + 1.6)} ${r1(by - (fila + 1) * 5.2 + 1.3)} h${r1(Math.max(0.5, pw - 4))}" stroke="${light(c, 0.55)}" stroke-width="1" stroke-linecap="round"/>`;
        px += pw + 0.4;
      }
    }
    return om(x + 7, by, w / 2 + 6, 4) + toy(formes, colors);
  },
  /** Un fanalet de paper que penja d'un fil: de nit, encès. */
  paperLantern(x: number, y: number, c: string, fil = 12) {
    const cy = y + fil + 7;
    return (
      `<path d="M${r1(x)} ${r1(y)} v${r1(fil)}" stroke="${O}" stroke-width="1.6"/>` +
      ou(x, cy, 6.4, 7.2, c) +
      `<path d="M${r1(x - 3)} ${r1(cy - 6)} Q${r1(x - 5.4)} ${r1(cy)} ${r1(x - 3)} ${r1(cy + 6)} M${r1(x)} ${r1(cy - 7)} v14 M${r1(x + 3)} ${r1(cy - 6)} Q${r1(x + 5.4)} ${r1(cy)} ${r1(x + 3)} ${r1(cy + 6)}" stroke="${dark(c, 0.3)}" stroke-width=".8" fill="none"/>` +
      `<rect x="${r1(x - 3)}" y="${r1(cy - 8.6)}" width="6" height="2.4" rx=".8" fill="#ffd23f" stroke="${O}" stroke-width=".8"/><rect x="${r1(x - 2.4)}" y="${r1(cy + 6.2)}" width="4.8" height="2.2" rx=".8" fill="#ffd23f" stroke="${O}" stroke-width=".8"/>` +
      glow(x, cy, 26)
    );
  },
  /** Una arna de suro amb les abelles que hi volten. */
  corkHive(x: number, y: number, R: Rand) {
    const by = y + 8;
    const c = ['#a9713c', '#8f5b30', '#c08a50'][Math.floor(R() * 3)]!;
    const h = 15 + R() * 4;
    let o = om(x + 8, by, 13, 4) + llosa(x, by, 0, 20, 17, 2, '#cfc3ad', '#8f8370') + cil(x, by - 2, 7, h, c, `<ellipse cx="${r1(x)}" cy="${r1(by - 2 - h)}" rx="4.6" ry="1.7" fill="${dark(c, 0.25)}"/>`);
    o += `<path d="M${r1(x - 6)} ${r1(by - 5)} v${r1(-h + 6)} M${r1(x + 4)} ${r1(by - 4)} v${r1(-h + 5)}" stroke="${dark(c, 0.35)}" stroke-width=".9" stroke-dasharray="3 2"/><ellipse cx="${r1(x - 1)}" cy="${r1(by - 4.4)}" rx="2.4" ry="1.7" fill="${O}"/>`;
    o += llosa(x, by - 2, 0.1, 19, 16, 2.2, '#b9ab93', '#7d725f', '', h + 1);
    for (let i = 0; i < 3; i++) o += bee(x + (i - 1) * 9 + R() * 5, by - h - 9 - R() * 9);
    return o;
  },
};

/** Un dibuix més gran al voltant d'on toca a terra; els seus llums, a part (van a la capa de sobre) i també més grans. */
export function bigger(draw: string, x: number, y: number, s: number): string {
  const lights = (draw.match(/<circle class="llum"[^>]*\/>/g) ?? []).map((l) =>
    l.replace(/cx="([-\d.]+)" cy="([-\d.]+)" r="([-\d.]+)"/, (_, cx: string, cy: string, r: string) => `cx="${r1(x + (Number(cx) - x) * s)}" cy="${r1(y + (Number(cy) - y) * s)}" r="${r1(Number(r) * s)}"`),
  );
  const rest = draw.replace(/<circle class="llum"[^>]*\/>/g, '');
  return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${s}) translate(${r1(-x)} ${r1(-y)})">${rest}</g>${lights.join('')}`;
}

/** Mou un dibuix (`dx`, `dy`), amb els llums (que van a la capa de sobre i no poden anar dins d'un `<g>` mogut). */
export function moure(draw: string, dx: number, dy: number): string {
  if (!dx && !dy) return draw;
  const lights = (draw.match(/<circle class="llum"[^>]*\/>/g) ?? []).map((l) =>
    l.replace(/cx="([-\d.]+)" cy="([-\d.]+)"/, (_, cx: string, cy: string) => `cx="${r1(Number(cx) + dx)}" cy="${r1(Number(cy) + dy)}"`),
  );
  const rest = draw.replace(/<circle class="llum"[^>]*\/>/g, '');
  return `<g transform="translate(${r1(dx)} ${r1(dy)})">${rest}</g>${lights.join('')}`;
}

/**
 * Les eines del 3D de joguina, per dibuixar les peces noves del rebost
 * (`rebost.ts`) amb el mateix estil que totes les altres.
 */
export const EINES = { toy, om, cir, ell, pts, bolaP, boles, ou, cil, con, cupula, pla, aP, extr, llosa, bloc, casa, parasol, dau, fitxa, traç, illeta, conca, blob, petals, flowers, bee, glow, mix, dark, light, r1, O, OW, K, KZ, TAU } as const;
