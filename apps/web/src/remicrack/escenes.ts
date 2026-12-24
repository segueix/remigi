/**
 * Les escenes dels capítols de la història, **dibuixades a mà**: cada capítol té
 * una composició pròpia (el relleu, el lloc que li dona nom i com s'hi relaciona
 * el camí), no només una terra amb objectes escampats a l'atzar. L'escena es
 * pinta damunt del terra de la seva terra (`cami.ts`, `ART`) i els objectes a
 * l'atzar, menys, només omplen el que queda.
 *
 * Com es dibuixa una escena (`SceneFn`):
 * - Les alçades van en fraccions del capítol: `c.y(0)` és a baix (el primer
 *   nivell) i `c.y(1)` a dalt (el darrer). L'amplada del món és 1000; al mòbil
 *   només es veu la franja del mig (310–690), on serpenteja el camí.
 * - `c.pathX(y)` diu per on passa el camí a una alçada i `c.beside(y, d)` dona
 *   una x a `d` del camí, cap al costat amb més lloc (dins de la franja del mig):
 *   els llocs grans van allà, perquè es vegin també al mòbil.
 * - `ground`: el que va per sota de tot i pot passar per sota del camí (rius,
 *   estanys, colades de lava, cables, relleu). `landmarks`: els llocs, lluny
 *   dels nivells. `keep`: on no hi han d'anar objectes a l'atzar (`solid`: un
 *   lloc que no pot tapar cap nivell; la prova ho comprova). `props`: quants
 *   objectes a l'atzar hi ha (fracció dels de sempre).
 * - Els llums (`k.glow`) s'encenen de nit. Res de `Math.random`: tot surt de
 *   `c.R` o de números fixos, perquè el mateix capítol es dibuixi sempre igual.
 *
 * Per a un mes nou: una escena per capítol nou, pensada per al conte del
 * capítol, amb la paleta de la seva terra (vegeu `docs/REMICRACK-MES.md`).
 */
import type { SceneKit } from './cami';
import { PYLON_H, blob } from './decorat';

export interface SceneCtx {
  top: number;
  bottom: number;
  R: () => number;
  christmas: boolean;
  /** El mes que es veu ('2027-01'): el d'avui al joc i el del capítol a la galeria. Una escena canviada no es veu abans del seu mes. */
  mes: string;
  /** L'alçada d'una fracció del capítol (0, a baix; 1, a dalt). */
  y(f: number): number;
  /** Per on passa el camí a una alçada. */
  pathX(y: number): number;
  /** Una x a `d` del camí, cap al mig (el costat amb més lloc). */
  beside(y: number, d: number): number;
  k: SceneKit;
  /**
   * Cap peça no en trepitja cap altra. `put`: una peça principal de l'escena
   * (es mesura i els objectes a l'atzar l'eviten). `maybe`: una peça de
   * decoració, que només hi va si no toca cap altra peça ni el camí (si no, torna '').
   * Les principals, primer.
   */
  put(svg: string): string;
  maybe(svg: string): string;
  /**
   * Una peça del rebost (`rebost.ts`) en un lloc triat, com a peça principal: l'atzar no la torna a posar al capítol.
   * Abans del mes que l'estrena, torna '' (cap mapa no porta peces d'un mes que encara no ha començat).
   */
  rebost(id: string, x: number, y: number, s?: number): string;
}

export interface Keep {
  x: number;
  y: number;
  r: number;
  /** Un lloc dibuixat: no pot tapar cap nivell. */
  solid?: boolean;
}

export interface Scene {
  ground: string;
  landmarks: string;
  keep: Keep[];
  /** La fracció d'objectes a l'atzar (1: els de sempre). */
  props: number;
}

export type SceneFn = (c: SceneCtx) => Scene;

const r1 = (n: number) => Math.round(n * 10) / 10;
const TAU = Math.PI * 2;

/** Una línia suau que passa per uns punts (rius, colades, senders). */
function smooth(pts: readonly (readonly [number, number])[]): string {
  let d = `M${r1(pts[0]![0])} ${r1(pts[0]![1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i]!;
    const [nx, ny] = pts[i + 1]!;
    d += ` Q${r1(x)} ${r1(y)} ${r1((x + nx) / 2)} ${r1((y + ny) / 2)}`;
  }
  const last = pts[pts.length - 1]!;
  return `${d} L${r1(last[0])} ${r1(last[1])}`;
}

/** Un massís de muntanya vist des de dalt: la cara del sol, la de l'obaga, la carena i les roques del cim. */
function massif(cx: number, cy: number, w: number, h: number, seed: number): string {
  const peak = [cx + w * 0.05, cy - h * 0.12] as const;
  const left = blob(cx, cy, w / 2, h / 2, seed, 0.12, 12);
  let o = `<path d="${left}" fill="rgba(40,60,100,.28)" transform="translate(12 14)"/><path d="${left}" fill="#ffffff" stroke="#a9bdd6" stroke-width="2.5"/>`;
  // L'obaga: la meitat de llevant, en ombra blava.
  o += `<path d="M${r1(peak[0])} ${r1(peak[1])} L${r1(cx + w * 0.48)} ${r1(cy - h * 0.1)} Q${r1(cx + w * 0.42)} ${r1(cy + h * 0.4)} ${r1(cx + w * 0.1)} ${r1(cy + h * 0.48)} Z" fill="#b3c7e2"/>`;
  // Les carenes que baixen del cim.
  for (const [dx, dy] of [
    [-0.46, 0.05],
    [-0.2, 0.46],
    [0.12, 0.47],
    [0.46, -0.12],
    [-0.1, -0.46],
  ] as const)
    o += `<path d="M${r1(peak[0])} ${r1(peak[1])} Q${r1(cx + w * dx * 0.5 + 8)} ${r1(cy + h * dy * 0.5)} ${r1(cx + w * dx)} ${r1(cy + h * dy)}" stroke="#8ea6c6" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
  // Les roques del cim i les tarteres.
  o += `<path d="${blob(peak[0], peak[1], w * 0.09, h * 0.07, seed + 2, 0.3, 9)}" fill="#7d8796"/><path d="${blob(peak[0] - w * 0.03, peak[1] - h * 0.02, w * 0.05, h * 0.035, seed + 3, 0.3, 8)}" fill="#a3acb8"/>`;
  for (let i = 0; i < 5; i++) {
    const a = seed + i * 1.3;
    o += `<circle cx="${r1(cx + Math.cos(a) * w * 0.3)}" cy="${r1(cy + Math.sin(a) * h * 0.3)}" r="${r1(3 + (i % 3))}" fill="#8f9aa8"/>`;
  }
  return o;
}

/** Brases i estels: un punt encès amb la seva llum. */
const ember = (k: SceneKit, x: number, y: number, s: number) =>
  `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(3.2 * s)}" fill="#ff7a1a"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(1.5 * s)}" fill="#ffe08a"/>${k.glow(x, y, r1(12 * s))}`;

/** Illots amb cantell de roca, llum a ponent i vegetació agrupada. */
function terrace(x: number, y: number, rx: number, ry: number, seed: number, face: string, side: string) {
  const d = blob(x, y, rx, ry, seed, 0.13, 16);
  // Un faldó del mateix color baixa fins al terra: l'illot neix del paisatge i no hi sura a sobre.
  const skirt = blob(x, y + 6, rx + 18, ry + 14, seed, 0.13, 16);
  return `<path d="${skirt}" fill="${side}" opacity=".2"/>
    <path d="${d}" fill="#372543" opacity=".15" transform="translate(6 13)"/>
    <path d="${d}" fill="${side}" stroke="#493044" stroke-opacity=".44" stroke-width="2" transform="translate(0 10)"/>
    <path d="${d}" fill="${face}" stroke="${side}" stroke-width="2"/>
    <path d="${d}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="3" transform="translate(0 2)"/>`;
}

/**
 * Aigua que es fon amb aigua: rius (traços) i basses (formes) es pinten capa a
 * capa, totes les peces de cada capa juntes, de manera que la riba, la sorra i
 * l'aigua d'un riu continuen sense tall dins de la bassa on desemboca.
 */
interface Pool { x: number; y: number; rx: number; ry: number; seed: number }
function waters(rivers: readonly string[], pools: readonly Pool[], layers: readonly { color: string; width: number; grow: number; dy?: number; opacity?: number }[]): string {
  let o = '';
  for (const l of layers) {
    let g = '';
    for (const r of rivers) if (l.width > 0) g += `<path d="${r}" fill="none" stroke="${l.color}" stroke-width="${l.width}" stroke-linecap="round"/>`;
    for (const p of pools) g += `<path d="${blob(p.x, p.y + (l.dy ?? 0), p.rx + l.grow, p.ry + l.grow * 0.8, p.seed, 0.13, 16)}" fill="${l.color}"/>`;
    // La transparència va al grup: on el riu entra a la bassa no es veu cap encavalcament.
    o += l.opacity === undefined ? g : `<g opacity="${l.opacity}">${g}</g>`;
  }
  return o;
}

/** Una bassa enfonsada al terra (l'oasi): la riba, la paret de dins, l'aigua i la lluïssor. */
function basin(x: number, y: number, rx: number, ry: number, seed: number, shore: string, water: string) {
  const p = [{ x, y, rx, ry, seed }];
  return waters([], p, [
    { color: '#2b2340', width: 0, grow: 7, opacity: 0.55 },
    { color: shore, width: 0, grow: 5.5 },
    { color: '#267d97', width: 0, grow: 0 },
    { color: water, width: 0, grow: -2, dy: ry * 0.16 },
  ]) + `<path d="${blob(x - rx * 0.25, y + ry * 0.25, rx * 0.4, ry * 0.18, seed + 4, 0.2, 10)}" fill="#fff" opacity=".22"/>`;
}

function opening(c: SceneCtx, chapter: number): Scene {
  const { D, E, big, glow } = c.k;
  const snow = c.christmas;
  const keep: Keep[] = [];
  let ground = '';
  let landmarks = '';
  const grove = (x: number, y: number) => {
    const pine = snow ? E.snowPine : D.pine;
    return pine(x - 25, y, 1.5) + pine(x + 10, y - 10, 2.1) + pine(x + 30, y + 13, 1.25) + D.bush(x - 9, y + 18, 1.3);
  };
  // Tres punts de lectura en corbes successives. Busquem espai a la banda interior.
  const pools: [number, number][] = [];
  const gorgs: Pool[] = [];
  let ripples = '';
  const stops = [chapter === 1 ? 0.29 : 0.2, 0.5, 0.8];
  stops.forEach((f, i) => {
    let y = c.y(f);
    for (let k = -6; k <= 6; k++) {
      const t = c.y(f) + k * 12;
      if (Math.abs(c.pathX(t) - 500) > Math.abs(c.pathX(y) - 500)) y = t;
    }
    const x = r1(c.beside(y, 173));
    const dx = x < 500 ? -1 : 1;
    const seed = chapter * 5 + i;
    const bank = (color: string, edge: string, w = 102, h = 74) => {
      ground += terrace(x, y, w, h, seed, snow && chapter !== 6 ? '#f5fbff' : color, snow && chapter !== 6 ? '#95b8cf' : edge);
    };
    const hero = (svg: string, size = 1) => {
      landmarks += c.put(big(svg, x, y, size));
      keep.push({ x, y, r: 86, solid: true });
    };
    const ones = `<path class="rc-ones" d="M${x - 37} ${y + 22}q8 -4 16 0t16 0m18 -5q8 -4 16 0" fill="none" stroke="#eeffff" stroke-width="3" stroke-linecap="round"/>`;
    const water = (w: number, h: number) => {
      // Els gorgs de la riera es pinten amb el riu (al final); l'oasi és una bassa enfonsada a la sorra.
      if (chapter === 2) {
        gorgs.push({ x, y, rx: w, ry: h, seed: seed + 3 });
        ripples += ones;
      } else ground += basin(x, y, w, h, seed + 3, snow ? '#f5fbff' : '#f0c47c', snow ? '#9cdef4' : '#32b5c7') + ones;
    };
    const festoon = () => E.garland(x - 69, x + 69, y - 58, 18, ['#eb5260', '#ffc64a', '#2c89c6']);
    switch (chapter) {
      case 1:
        bank('#ade174', '#558847');
        if (i === 0) hero(D.box(x, y, -13) + D.tile(x - 13, y + 23, 12, '#d83941', 1) + D.tile(x + 10, y + 26, -8, '#225ace', 2), 1.85);
        if (i === 1) hero(grove(x, y - 14) + D.run(x, y + 30, c.R), 1.4);
        if (i === 2) hero(D.masia(x, y, 8) + E.planter(x - 25, y + 22, c.R) + D.tile(x + 27, y + 20, 12, '#df4744', 3), 1.6);
        break;
      case 2:
        pools.push([x, y]);
        water(92, 54);
        if (i === 1) hero(D.jokerStone(x - 43, y + 8) + D.jokerStone(x, y - 3) + D.jokerStone(x + 43, y - 13), 1.22);
        else hero((i ? D.boat(x, y, -22) : D.lilyPad(x, y, c.R) + D.fish(x + 25, y, 22)) + E.reeds(x - 44, y + 10, c.R), 1.55);
        break;
      case 3:
        bank('#719f43', '#355b3e');
        hero(grove(x, y - 10) + D.ladder(x - 15, y + 8, 24) + D.tile(x + 17, y + 30, -10, '#cf382c', i + 1), 1.45);
        break;
      case 4:
        bank('#f1c992', '#a16d52');
        hero(D.house(x, y - 24, 0, '#d74d36') + D.house(x - 37, y + 10, -9, '#2566ac') + D.house(x + 35, y + 12, 9, '#e99f21') + D.trio(x, y + 40, c.R) + E.planter(x + 48, y + 39, c.R), 1.23);
        break;
      case 5:
        bank('#ffdb8d', '#c18342', 121, 72);
        if (i === 1) {
          water(78, 46);
          hero(D.palm(x - 35, y, 1.25) + D.palm(x + 24, y - 9, 1.55) + D.die(x + 37, y + 21, 15, 5), 1.5);
        } else hero(i ? D.diceTower(x, y, c.R) : D.diceCaravan(x, y, c.R), 1.7);
        break;
      case 6:
        bank('#f9dc95', '#188ba4', 86, 62);
        hero(i === 1 ? E.lighthouse(x, y, c.R, false) + E.mooring(x + 8, y + 31, c.R) : D.palm(x - 22, y, 1.25) + D.raft(x + 24, y + 26, c.R), 1.54);
        break;
      case 7:
        ground += massif(x, y, 248, 200, seed);
        hero(E.refuge(x, y - 12, i * 7) + D.rack(x, y + 26, c.R) + E.pennant(x + 32, y - 3, c.R), 1.56);
        break;
      case 8:
        bank('#f2cfa0', '#b7764f');
        hero(festoon() + D.stall(x - 23, y, ['#c72f53','#267ab0','#198463'][i]!) + D.llufa(x + 30, y, 14, '#fff0ca') + D.lantern(x + 45, y + 18), 1.25);
        break;
      case 9:
        bank('#486681', '#30364f');
        hero((i === 1 ? D.telescope(x, y) : D.shootingStar(x, y)) + D.lantern(x + 30, y + 20), 1.7);
        for (let j = 0; j < 5; j++) {
          const sx = x - 65 + j * 31, sy = y - 51 - 15 * Math.sin(seed + j * 2);
          landmarks += `<path class="rc-estel" d="M${sx} ${sy - 8}l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z" fill="#ffef9c"/>` + glow(sx, sy, 19);
        }
        break;
      case 10:
        bank('#247962', '#77472e', 110, 82);
        hero((i === 2 ? D.crown(x, y, -12) : i ? D.tortell(x, y) : D.rack(x, y, c.R)) + D.confetti(x, y, c.R), 1.85);
        break;
    }
    // Als laterals, el paisatge continua fins a la vora de l'escriptori.
    const side = 500 - dx * 331;
    if ([1, 3, 7, 9].includes(chapter)) landmarks += c.put(grove(side, y + 42));
    if (chapter === 6) landmarks += c.put(E.sailboat(side, y, 12, '#fff6db'));
    if (chapter === 5) ground += terrace(side, y - 84, 121, 55, seed, snow ? '#f0f8ff' : '#f8cb7c', '#d9974a');
    if (chapter === 7) ground += massif(side, y - 84, 220, 135, seed);
  });
  if (pools.length) {
    // Els tres gorgs formen una sola riera. Els marges queden lliures de decorat.
    const [a, b, d] = [pools[0]!, pools[1]!, pools[2]!];
    const bend = ([x, y]: [number, number], [u, v]: [number, number]) =>
      ` C${x} ${y - 175} ${u} ${v + 175} ${u} ${v}`;
    const river = `M-20 ${a[1] + 85} Q${a[0]} ${a[1] + 140} ${a[0]} ${a[1]}` +
      bend(a, b) + bend(b, d) + ` Q${d[0]} ${d[1] - 156} 1020 ${d[1] - 95}`;
    // La riba, la sorra, el fons i l'aigua passen del riu als gorgs sense cap tall.
    const wet = snow ? '#9cdef4' : '#32b5c7';
    ground = waters([river], gorgs, [
      { color: '#518679', width: 72, grow: 20, opacity: 0.18 },
      { color: '#518679', width: 58, grow: 13 },
      { color: '#f6edc2', width: 52, grow: 10 },
      { color: '#267d97', width: 44, grow: 6 },
      { color: wet, width: 38, grow: 3, dy: 3 },
    ]) + gorgs.map(g => `<path d="${blob(g.x - g.rx * 0.2, g.y + g.ry * 0.22, g.rx * 0.45, g.ry * 0.22, g.seed + 4, 0.2, 10)}" fill="#fff" opacity=".2"/>`).join('') +
      `<path class="rc-corrent" d="${river}" fill="none" stroke="#fff" opacity=".65" stroke-width="2.5" stroke-dasharray="3 9 12 16" stroke-linecap="round"/>` + ripples + ground;
  }
  return { ground, landmarks, keep, props: 0.33 };
}

/** La versió del desembre del 2026 de les illetes de la costa: només es veu abans del gener. Es pot treure a partir de llavors. */
function illetesDesembre(c: SceneCtx): Scene {
  const { k } = c;
  let ground = '';
  // L'aigua clara dels fons de sorra.
  for (const [x, f, rx, ry, s] of [
    [190, 0.45, 260, 220, 1], [830, 0.75, 220, 170, 2], [600, 0.15, 200, 120, 3],
  ] as const)
    ground += `<path d="${blob(x, c.y(f), rx, ry, s, 0.18)}" fill="#3aa6c9" opacity=".55"/>`;
  // La ruta dels rais: una línia de boies que va d'illeta en illeta.
  const route = [0.04, 0.24, 0.44, 0.64, 0.84, 1].map((f) => [c.beside(c.y(f), 140), c.y(f)] as const);
  ground += `<path d="${smooth(route)}" stroke="#ffffff" stroke-width="2.4" fill="none" stroke-dasharray="3 12" stroke-linecap="round" opacity=".8"/>`;
  // La illa gran: platja, roca, pins i una caseta de pescadors.
  const ix = 175;
  const iy = c.y(0.45);
  let landmarks = `<path d="${blob(ix, iy, 160, 150, 4, 0.14)}" fill="rgba(255,255,255,.6)"/><path d="${blob(ix, iy, 150, 140, 4, 0.14)}" fill="#f1dca7"/><path d="${blob(ix - 10, iy - 6, 120, 112, 5, 0.18)}" fill="#a49a8c"/><path d="${blob(ix - 14, iy - 10, 100, 92, 6, 0.2)}" fill="#6f9a4a"/>`;
  // (La illa és el terra d'aquestes peces: no es mesura; les peces de sobre, sí.)
  landmarks += c.put(k.D.house(ix + 60, r1(iy + 70), 10, '#e8e2d0')) + c.maybe(k.D.boat(ix + 128, r1(iy + 104), -20));
  for (const [dx, dy, s] of [[-50, -40, 1.2], [10, -60, 1], [40, 10, 1.3], [-30, 40, 1.1], [-70, 5, 0.9]] as const) landmarks += c.maybe(k.D.pine(ix + dx, r1(iy + dy), s));
  // Una illa a dalt a la dreta, i illetes amb rais al costat del camí.
  landmarks += c.put(k.E.islet(830, r1(c.y(0.76)), c.R, 3.2) + k.D.pine(820, r1(c.y(0.76) - 10), 1.1)) + c.maybe(k.E.gulls(860, r1(c.y(0.76) - 80)));
  const keep: Keep[] = [{ x: ix, y: iy, r: 160 }, { x: 830, y: c.y(0.76), r: 90 }];
  for (const [x, y] of route.slice(1, 5)) {
    // El rai i la boia, a la banda de l'illeta que no dona al camí (perquè hi càpiguen).
    const fora = x > c.pathX(y) ? 1 : -1;
    landmarks += c.put(k.E.islet(r1(x), r1(y), c.R, 1.4)) + c.maybe(k.D.raft(r1(x + fora * 62), r1(y + 12), c.R)) + c.maybe(k.D.buoy(r1(x + fora * 26), r1(y - 44)));
    keep.push({ x, y, r: 48, solid: true });
  }
  landmarks += c.maybe(k.E.sailboat(640, r1(c.y(0.92)), -20, '#e11d48')) + c.maybe(k.E.dolphin(360, r1(c.y(0.08)), 10));
  return { ground, landmarks, keep, props: 0.2 };
}

export const SCENES: Readonly<Record<number, SceneFn>> = {
  1: c => opening(c, 1),
  2: c => opening(c, 2),
  3: c => opening(c, 3),
  4: c => opening(c, 4),
  5: c => opening(c, 5),
  6: c => opening(c, 6),
  7: c => opening(c, 7),
  8: c => opening(c, 8),
  9: c => opening(c, 9),
  10: c => opening(c, 10),

  /** 11. L'hivern del Pirineu: la ventada ha dut les fitxes a dalt; el Remi hi puja amb el telefèric i en baixa en trineu. */
  11(c) {
    const { k } = c;
    let ground = massif(150, c.y(0.8), 300, 250, 1) + massif(860, c.y(0.6), 290, 240, 2) + massif(120, c.y(0.22), 220, 170, 3) + massif(900, c.y(0.95), 230, 150, 4);
    // Dos cims més a prop del camí (a la franja que es veu al mòbil).
    const near: Keep[] = [];
    for (const [f, seed] of [[0.3, 5], [0.7, 6]] as const) {
      const y = c.y(f);
      const x = c.beside(y, 265);
      ground += massif(x, y, 200, 150, seed);
      near.push({ x, y, r: 95, solid: true });
    }
    // El telefèric: un cable de banda a banda, amb les cabines dels quatre colors.
    const a = [-20, c.y(0.12)] as const;
    const b = [1020, c.y(0.6)] as const;
    const at = (t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as const;
    ground += `<path d="M${a[0]} ${r1(a[1])} L${b[0]} ${r1(b[1])}" stroke="rgba(40,50,70,.25)" stroke-width="3" transform="translate(6 10)"/><path d="M${a[0]} ${r1(a[1])} L${b[0]} ${r1(b[1])}" stroke="#3a4250" stroke-width="2"/>`;
    // Les torres: a les vores i una al mig, on el camí és més lluny.
    let best = 0.5;
    for (let t = 0.36; t <= 0.64; t += 0.01) if (Math.abs(at(t)[0] - c.pathX(at(t)[1])) > Math.abs(at(best)[0] - c.pathX(at(best)[1]))) best = t;
    const keep: Keep[] = [...near];
    let landmarks = '';
    for (const t of [0.08, best, 0.92]) {
      const [x, y] = at(t);
      const by = y + PYLON_H * 1.9;
      landmarks += c.put(k.big(k.E.pylon(x, by), x, by, 1.9));
      keep.push({ x, y: by - 10, r: 26, solid: true });
    }
    [0.22, 0.4, 0.7, 0.84].forEach((t, i) => {
      const [x, y] = at(t);
      landmarks += c.maybe(k.big(k.E.cabin(x, y + PYLON_H * 1.6, k.TILE_COLORS[i]!), x, y + PYLON_H * 1.6, 1.6));
    });
    // La pista de trineus: baixa fent esses pel costat lliure.
    const run = [0.98, 0.88, 0.78, 0.68].map((f, i) => [c.beside(c.y(f), 150 + (i % 2) * 60), c.y(f)] as const);
    ground += `<path d="${smooth(run)}" stroke="#d3e0f0" stroke-width="22" fill="none" stroke-linecap="round"/><path d="${smooth(run)}" stroke="#ffffff" stroke-width="12" fill="none" stroke-linecap="round"/>`;
    // El refugi gran, amb la llenya i els trineus al costat.
    const ry = c.y(0.42);
    const rx = c.beside(ry, 175);
    landmarks += c.put(`<g transform="translate(${r1(rx)} ${r1(ry)}) scale(1.8) translate(${r1(-rx)} ${r1(-ry)})">${k.E.refuge(r1(rx), r1(ry), -4)}</g>`);
    landmarks += c.maybe(k.E.snowPine(rx - 62, ry - 36, 1.2)) + c.maybe(k.E.snowPine(rx + 62, ry - 28, 1)) + c.maybe(k.E.snowPine(rx + 56, ry + 44, 1.1)) + c.maybe(k.E.sled(r1(rx - 36), r1(ry + 50), 10, '#f59e0b'));
    landmarks += c.maybe(k.E.sled(r1(run[1]![0]), r1(run[1]![1]), -30, '#e11d48')) + c.maybe(k.E.sled(r1(run[2]![0] + 6), r1(run[2]![1]), 20, '#2563eb'));
    keep.push({ x: rx, y: ry, r: 70, solid: true });
    return { ground, landmarks, keep, props: 0.2 };
  },

  /** 12. Els estanys glaçats: tres estanys encadenats per un rierol glaçat, i el Remi hi patina. */
  12(c) {
    const { k } = c;
    const lakes = [
      { x: 230, y: c.y(0.2), rx: 170, ry: 105, s: 1 },
      { x: 500, y: c.y(0.55), rx: 235, ry: 150, s: 2 },
      { x: 790, y: c.y(0.86), rx: 170, ry: 115, s: 3 },
    ];
    const stream = smooth([[120, c.y(-0.02)], [lakes[0]!.x, lakes[0]!.y], [380, c.y(0.36)], [lakes[1]!.x, lakes[1]!.y], [680, c.y(0.72)], [lakes[2]!.x, lakes[2]!.y], [900, c.y(1.02)]]);
    // El rierol i els estanys, capa a capa: la riba blanca i el gel continuen sense tall d'un a l'altre.
    const pools = lakes.map(l => ({ x: l.x, y: l.y, rx: l.rx, ry: l.ry, seed: l.s }));
    let ground = waters([stream], pools, [
      { color: '#9fb7cc', width: 52, grow: 30, opacity: 0.25 },
      { color: '#2b2340', width: 35, grow: 16, opacity: 0.7 },
      { color: '#ffffff', width: 30, grow: 14 },
      { color: '#8fb6cf', width: 21, grow: 0 },
      { color: '#bfe3f7', width: 18, grow: -6, dy: 8 },
    ]);
    for (const l of lakes) {
      ground += `<path d="${blob(l.x - l.rx * 0.2, l.y - l.ry * 0.1, l.rx * 0.5, l.ry * 0.3, l.s + 5, 0.2)}" fill="#e3f4fd" opacity=".85"/>`;
      // Les esquerdes del gel i els dibuixos dels patins (vuits i espirals).
      ground += `<path d="M${r1(l.x - l.rx * 0.6)} ${r1(l.y + 10)} l18 -8 l12 10 l20 -12 l16 6" stroke="#8cc4e3" stroke-width="1.2" fill="none"/>`;
      for (let i = 0; i < 3; i++) {
        const sx = l.x + (i - 1) * l.rx * 0.45;
        const sy = l.y + ((i % 2) - 0.5) * l.ry * 0.5;
        ground += `<path d="M${r1(sx - 24)} ${r1(sy)} c12 -22 36 -22 24 0 s-36 22 -24 0 c-10 -14 30 -26 48 -6" stroke="#ffffff" stroke-width="1.3" fill="none" opacity=".9"/>`;
      }
    }
    // La caseta dels patins, a la riba de l'estany gran, amb els patins penjats i un fanal.
    const hy = c.y(0.34);
    const hx = c.beside(hy, 190);
    let landmarks = c.put(k.big(k.E.refuge(r1(hx), r1(hy), 3), hx, hy, 2));
    landmarks += c.maybe(k.E.skate(r1(hx - 48), r1(hy + 10), 20, '#e11d48')) + c.maybe(k.E.skate(r1(hx - 50), r1(hy + 30), -10, '#2563eb')) + c.maybe(k.D.lantern(r1(hx + 46), r1(hy + 16)));
    // El pantalà de fusta de l'estany petit i el ninot de neu amb botons de fitxa.
    const l0 = lakes[0]!;
    landmarks += c.put(k.E.pier(l0.x + l0.rx - 80, l0.x + l0.rx + 4, l0.y - 6, 20));
    landmarks += c.maybe(k.E.tileSnowman(r1(lakes[2]!.x - 150), r1(lakes[2]!.y + 70), c.R));
    return { ground, landmarks, keep: [{ x: hx, y: hy, r: 55, solid: true }, { x: l0.x, y: l0.y, r: 150 }, { x: lakes[2]!.x, y: lakes[2]!.y, r: 150 }, { x: lakes[1]!.x, y: lakes[1]!.y, r: 200 }], props: 0.2 };
  },

  /** 13. La fageda nevada: els faigs de coure sota la neu, un corriol de petjades i la talaia de les escales. */
  13(c) {
    const { k } = c;
    let ground = '';
    // La neu sobre el sòl volcànic de la fageda.
    for (let i = 0; i < 26; i++) ground += `<path d="${blob(((i * 397) % 1000) + 0, c.y(((i * 0.137) % 1) * 1.02), 70 + (i % 4) * 18, 34 + (i % 3) * 10, i, 0.2, 10)}" fill="#f4f8ff" opacity=".8"/>`;
    // Les petjades del Remi: un corriol de punts que travessa la fageda.
    const trail = [0.02, 0.2, 0.38, 0.56, 0.74, 0.92].map((f, i) => [i % 2 ? 260 : 760, c.y(f)] as const);
    ground += `<path d="${smooth(trail)}" stroke="#dfe7f2" stroke-width="16" fill="none" stroke-linecap="round"/><path d="${smooth(trail)}" stroke="#a9b8cc" stroke-width="3" fill="none" stroke-dasharray="2 9" stroke-linecap="round"/>`;
    // Els faigs: dues bandes atapeïdes i bosquets dins de la franja del mig, lluny del camí.
    let landmarks = '';
    const keep: Keep[] = [];
    const trees: [number, number, number][] = [];
    for (let j = 0; j < 22; j++) {
      const y = c.y(j / 21);
      trees.push([40 + ((j * 53) % 90), y, 1.2], [140 + ((j * 71) % 110), y + 30, 1.1], [960 - ((j * 61) % 90), y + 12, 1.2], [860 - ((j * 37) % 110), y - 26, 1.05]);
      trees.push([c.beside(y, 130 + (j % 2) * 50), y, 1.1], [c.beside(y + 40, 200), y + 40, 0.95]);
    }
    // La talaia (primer: és la peça principal): una torre de fusta amb les escales, per veure el camí de lluny.
    const ty = c.y(0.6);
    const tx = c.beside(ty, 170);
    landmarks += c.put(k.big(k.E.watchtower(tx, ty), tx, ty, 1.3)) + c.maybe(k.D.ladder(r1(tx + 40), r1(ty + 8), 28));
    // Els faigs, sense trepitjar-se: els que tocarien un altre faig, la talaia o el camí no hi van.
    for (const [x, y, s] of trees.sort((p, q) => p[1] - q[1])) landmarks += c.maybe(k.E.beech(x, y, s, x * 0.01 + y * 0.001, true));
    keep.push({ x: tx, y: ty, r: 60, solid: true });
    return { ground, landmarks, keep, props: 0.15 };
  },

  /** 14. La terra dels volcans: el Croscat amb la seva secció, un volcà que fumeja i la colada de lava que baixa fins al camí. */
  14(c) {
    const { k } = c;
    // La colada: del volcà de dalt a la dreta fins a baix a l'esquerra, travessant el camí.
    const flow = [[820, c.y(0.74)], [700, c.y(0.6)], [c.pathX(c.y(0.5)), c.y(0.5)], [420, c.y(0.36)], [300, c.y(0.24)], [150, c.y(0.06)], [60, c.y(-0.04)]] as const;
    let ground = `<path d="${smooth(flow)}" stroke="#2a1d18" stroke-width="54" fill="none" stroke-linecap="round"/><path d="${smooth(flow)}" stroke="#ff5a1a" stroke-width="30" fill="none" stroke-linecap="round"/><path d="${smooth(flow)}" stroke="#ffc24a" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="40 26"/>`;
    for (const [x, y] of flow) ground += k.glow(x, y, 34);
    let landmarks = '';
    const keep: Keep[] = [];
    // Cap objecte a l'atzar damunt de la lava: la colada, guardada a trossos.
    for (let i = 0; i + 1 < flow.length; i++) {
      const [ax, ay] = flow[i]!;
      const [bx, by] = flow[i + 1]!;
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 30);
      for (let t = 0; t < n; t++) keep.push({ x: ax + ((bx - ax) * t) / n, y: ay + ((by - ay) * t) / n, r: 30 });
    }
    // El Croscat: un con verd gegant, amb la secció de la gredera (capes vermelles i negres).
    const cx = 175;
    const cy = c.y(0.4);
    let croscat = k.E.crater(cx, r1(cy), 3.4, true, false);
    croscat += `<path d="M${cx + 60} ${r1(cy - 40)} L${cx + 118} ${r1(cy - 20)} L${cx + 110} ${r1(cy + 50)} L${cx + 50} ${r1(cy + 40)} Z" fill="#8a2f1f"/>`;
    for (let i = 0; i < 5; i++) croscat += `<path d="M${cx + 56 + i * 2} ${r1(cy - 30 + i * 16)} L${cx + 114 - i} ${r1(cy - 16 + i * 14)}" stroke="${i % 2 ? '#3a1a14' : '#c2552e'}" stroke-width="5"/>`;
    landmarks += c.put(croscat);
    keep.push({ x: cx, y: cy, r: 130 });
    // El volcà de dalt, encès i fumejant, d'on surt la colada.
    landmarks += c.put(k.E.crater(840, r1(c.y(0.8)), 2.6, false, true));
    keep.push({ x: 840, y: c.y(0.8), r: 100 });
    // Un volcanet al mig, i columnes de basalt a les vores de la colada.
    const vy = c.y(0.2);
    const vx = c.beside(vy, 175);
    landmarks += c.put(k.E.crater(r1(vx), r1(vy), 1.3, true, false));
    keep.push({ x: vx, y: vy, r: 50, solid: true });
    for (const f of [0.3, 0.42, 0.62]) {
      const y = c.y(f);
      landmarks += c.maybe(k.E.basalt(r1(c.beside(y, 120)), r1(y), c.R)) + c.maybe(k.E.fumarole(r1(c.beside(y + 60, 210)), r1(y + 60)));
    }
    return { ground, landmarks, keep, props: 0.2 };
  },

  /** 15. El cràter de les brases: un cràter immens on les brases dibuixen constel·lacions, i la fitxa daurada. */
  15(c) {
    const { k } = c;
    const cx = 500;
    const cy = c.y(0.5);
    let ground = `<ellipse cx="${cx}" cy="${r1(cy)}" rx="490" ry="600" fill="#5a4236"/><ellipse cx="${cx}" cy="${r1(cy)}" rx="455" ry="565" fill="none" stroke="#7a5a48" stroke-width="22"/><ellipse cx="${cx}" cy="${r1(cy)}" rx="430" ry="540" fill="#2a1f1b"/>`;
    // Les roques de la vora.
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      ground += `<path d="${blob(cx + Math.cos(a) * 458, cy + Math.sin(a) * 568, 12 + (i % 3) * 5, 8 + (i % 2) * 4, i, 0.25, 8)}" fill="${i % 2 ? '#8a6a56' : '#6e5242'}"/>`;
    }
    // Les brases fan constel·lacions: el Carro (l'Ossa Major) i la W de Cassiopea, amb les línies que les uneixen.
    const carro = [
      [200, 0.78], [260, 0.8], [318, 0.76], [372, 0.79], [392, 0.7], [470, 0.69], [460, 0.6],
    ].map(([x, f]) => [x!, c.y(f!)] as const);
    const w = [
      [600, 0.3], [650, 0.22], [700, 0.28], [750, 0.2], [800, 0.27],
    ].map(([x, f]) => [x!, c.y(f!)] as const);
    for (const set of [carro, w]) {
      ground += `<path d="M${set.map(([x, y]) => `${r1(x)} ${r1(y)}`).join(' L')}" stroke="#ff9a4a" stroke-width="1.4" fill="none" stroke-dasharray="4 6" opacity=".45"/>`;
      for (const [x, y] of set) ground += ember(k, x, y, 1.3);
    }
    for (let i = 0; i < 30; i++) ground += ember(k, 120 + ((i * 277) % 760), c.y(0.1 + ((i * 0.31) % 0.8)), 0.6);
    // La fitxa daurada, damunt d'una pedra de basalt, que brilla.
    const gy = c.y(0.55);
    const gx = c.beside(gy, 165);
    let landmarks = c.put(`${k.E.basalt(r1(gx - 16), r1(gy + 4), c.R)}${k.D.tile(r1(gx), r1(gy - 10), -8, '#f4b400', '★')}`);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      landmarks += `<path d="M${r1(gx + Math.cos(a) * 18)} ${r1(gy - 10 + Math.sin(a) * 18)} L${r1(gx + Math.cos(a) * 28)} ${r1(gy - 10 + Math.sin(a) * 28)}" stroke="#ffe08a" stroke-width="2" stroke-linecap="round"/>`;
    }
    landmarks += k.glow(gx, gy - 10, 34);
    for (const f of [0.25, 0.8]) landmarks += c.maybe(k.E.fumarole(r1(c.beside(c.y(f), 150)), r1(c.y(f))));
    return { ground, landmarks, keep: [{ x: gx, y: gy, r: 50, solid: true }], props: 0.12 };
  },

  /**
   * 16. Les illetes de la costa: una illa amb la platja i les casetes dels pescadors, i un arc de roca per on
   * passa la ruta dels rais. L'aigua, de fonda a clara en capes, amb els bancs de sorra i les praderies de sota.
   */
  16(c) {
    if (c.mes < '2027-01') return illetesDesembre(c);
    const { k } = c;
    const ix = 84;
    const iy = c.y(0.45);
    const ay = c.y(0.485);
    const ax = c.beside(ay, 262);
    const rx = c.beside(c.y(0.235), 180);
    const ry = c.y(0.228);
    let ground = '';
    // El fons del mar, en capes com una maqueta: de l'aigua fonda a la clara, al voltant de l'illa i de l'arc.
    const capes = [['#1a7fb6', 1], ['#2b98c6', 0.8], ['#4bb6d3', 0.61]] as const;
    for (const [color, f] of capes) {
      ground += `<path d="${blob(230, c.y(0.48), 430 * f, 345 * f, 11, 0.1)}" fill="${color}"/>`;
      ground += `<path d="${blob(860, c.y(0.755), 250 * f, 190 * f, 23, 0.18)}" fill="${color}"/>`;
      ground += `<path d="${blob(840, c.y(0.2), 210 * f, 150 * f, 31, 0.18)}" fill="${color}"/>`;
    }
    // Els bancs de sorra i les praderies de posidònia que es veuen a través de l'aigua.
    for (const [x, f, a, b, s] of [[330, 0.36, 120, 44, 3], [840, 0.19, 118, 62, 5], [800, 0.7, 120, 40, 8]] as const)
      ground += `<path d="${blob(x, c.y(f), a, b, s, 0.2)}" fill="#e9d9a0" opacity=".5"/><path d="M${r1(x - a * 0.55)} ${r1(c.y(f) - 8)}q14 -7 28 0t28 0t28 0M${r1(x - a * 0.35)} ${r1(c.y(f) + 10)}q14 -7 28 0t28 0" stroke="#fff6d2" stroke-width="2.4" fill="none" opacity=".6" stroke-linecap="round"/>`;
    for (const [x, f, a, b, s] of [[90, 0.65, 92, 40, 4], [470, 0.62, 74, 30, 6], [930, 0.83, 70, 34, 9], [760, 0.13, 66, 26, 12]] as const) {
      ground += `<path d="${blob(x, c.y(f), a, b, s, 0.26)}" fill="#1c6f86" opacity=".6"/>`;
      let d = '';
      for (let i = 0; i < 9; i++) d += `M${r1(x + ((i * 47) % 100 - 50) * a * 0.013)} ${r1(c.y(f) + 8 + ((i * 31) % 30 - 15) * b * 0.03)}q-5 -8 1 -15q5 -7 1 -13`;
      ground += `<path d="${d}" stroke="#2f9a86" stroke-width="3" fill="none" stroke-linecap="round" opacity=".75"/>`;
    }
    // La ruta dels rais: surt del rai del Remi, passa per sota de l'arc i arriba a la cala de dalt.
    const ruta = [[rx, ry - 10], [(rx + ax) / 2 + 40, c.y(0.36)], [ax + 8, c.y(0.45)], [ax + 6, c.y(0.6)], [610, c.y(0.71)], [770, c.y(0.735)]] as const;
    ground += `<path d="${smooth(ruta)}" stroke="#fff" stroke-width="4" fill="none" stroke-dasharray="2 14" stroke-linecap="round" opacity=".9"/>`;

    // L'illa gran, en tres esglaons: la platja, la roca i el prat amb els pins.
    const pis = (dx: number, dy: number, a: number, b: number, s: number, h: number, dalt: string, canto: string) =>
      `<path d="${blob(ix + dx, iy + dy + h, a, b, s, 0.12)}" fill="${canto}" stroke="#2b2340" stroke-width="3"/><path d="${blob(ix + dx, iy + dy, a, b, s, 0.12)}" fill="${dalt}" stroke="#2b2340" stroke-width="2"/>`;
    let landmarks = `<path class="rc-ones" d="${blob(ix, iy + 6, 176, 164, 4, 0.12)}" fill="#fff" opacity=".6"/>`;
    landmarks += pis(0, 0, 160, 146, 4, 7, '#f3dfa8', '#c9a865') + pis(-22, -34, 118, 92, 5, 18, '#b9826a', '#7d4f42') + pis(-26, -44, 106, 78, 6, 7, '#7fae52', '#4f7a34');
    landmarks += `<path d="M${r1(ix - 90)} ${r1(iy - 66)}q24 -18 52 -16M${r1(ix - 60)} ${r1(iy - 40)}q20 -10 40 -4" stroke="#a9d07a" stroke-width="5" fill="none" stroke-linecap="round"/>`;
    // Els objectes de l'illa van d'enrere endavant; els mesura l'escena perquè l'atzar no s'hi posi a sobre.
    const posa = (draw: (x: number, y: number) => string, x: number, y: number, s: number) => k.big(draw(r1(x), r1(y)), r1(x), r1(y), s);
    landmarks += c.put(
      posa((x, y) => k.D.pine(x, y, 1.1), ix - 96, iy - 58, 1.6) + posa((x, y) => k.D.pine(x, y, 1.2), ix - 14, iy - 84, 1.7) + posa((x, y) => k.D.pine(x, y, 1), ix - 58, iy - 34, 1.6),
    );
    landmarks += c.put(posa((x, y) => k.D.house(x, y, -6, '#d9623f'), ix + 44, iy + 74, 1.7) + posa((x, y) => k.D.house(x, y, 5, '#2f8fb8'), ix - 26, iy + 88, 1.6));
    landmarks += c.maybe(posa((x, y) => k.D.boat(x, y, -18), ix + 112, iy + 48, 1.5));
    // L'arc de roca, l'escena gran de la franja del mòbil; i el rai del Remi, amb una fitxa per vela.
    landmarks += c.put(posa((x, y) => k.E.seaArch(x, y), ax, ay, 1.7));
    landmarks += c.put(posa((x, y) => k.E.tileRaft(x, y), rx, ry, 1.5));
    // La cala de dalt: una illa menuda amb el moll dels rais.
    const cx = 868;
    const cy = c.y(0.765);
    landmarks += c.put(posa((x, y) => k.E.islet(x, y, c.R, 2.4), cx, cy, 1.5) + posa((x, y) => k.D.pine(x, y, 1.2), cx - 22, cy - 8, 1.5) + posa((x, y) => k.D.pine(x, y, 1), cx + 22, cy - 2, 1.5));
    landmarks += c.maybe(posa((x, y) => k.D.raft(x, y, c.R), cx - 128, cy + 34, 1.5)) + c.maybe(posa((x, y) => k.E.gulls(x, y), cx - 10, cy - 118, 1.6));
    // Les fitxes que han baixat fins al mar, mig enfonsades als bancs de sorra.
    for (const [x, f, rot, color, n] of [[812, 0.215, -14, '#2f6fe4', 9], [888, 0.175, 16, '#f28c1b', 4], [330, 0.375, 10, '#2b2b33', 11]] as const) {
      const y = c.y(f);
      landmarks += c.maybe(`<ellipse class="rc-ones" cx="${x}" cy="${r1(y + 14)}" rx="34" ry="12" fill="#fff" opacity=".55"/>` + posa((a, b) => k.D.tile(a, b, rot, color, n), x, y, 1.9));
    }
    for (const [x, f] of [[(rx + ax) / 2 + 96, 0.385], [ax - 60, 0.625], [664, 0.66]] as const) landmarks += c.maybe(posa((a, b) => k.D.buoy(a, b), x, c.y(f), 1.5));
    landmarks += c.maybe(posa((x, y) => k.E.sailboat(x, y, -12, '#e11d48'), c.beside(c.y(0.92), 170), c.y(0.92), 1.7)) + c.maybe(posa((x, y) => k.E.dolphin(x, y, 10), c.beside(c.y(0.11), 170), c.y(0.11), 1.7));
    const keep: Keep[] = [{ x: ix, y: iy, r: 176 }, { x: ax, y: ay - 40, r: 130, solid: true }, { x: rx, y: ry - 40, r: 100, solid: true }, { x: cx, y: cy, r: 110 }];
    return { ground, landmarks, keep, props: 0.1 };
  },

  /** 17. El far del cap: un cap de roca que entra al mar amb el far a la punta, que de nit escombra el mar. */
  17(c) {
    const { k } = c;
    // On el camí passa més a l'esquerra, hi entra el cap per la dreta.
    let f0 = 0.4;
    for (let f = 0.4; f <= 0.7; f += 0.01) if (c.pathX(c.y(f)) < c.pathX(c.y(f0))) f0 = f;
    const ty = c.y(f0);
    const tx = c.pathX(ty) + 110;
    const cape = `M1040 ${r1(ty - 260)} C880 ${r1(ty - 200)} 820 ${r1(ty - 110)} ${r1(tx + 70)} ${r1(ty - 46)} Q${r1(tx)} ${r1(ty - 30)} ${r1(tx)} ${r1(ty)} Q${r1(tx)} ${r1(ty + 34)} ${r1(tx + 70)} ${r1(ty + 50)} C820 ${r1(ty + 120)} 880 ${r1(ty + 210)} 1040 ${r1(ty + 280)} Z`;
    let ground = `<path d="${cape}" fill="rgba(255,255,255,.65)" transform="translate(-8 0) scale(1.0)"/><path d="${cape}" fill="#b9a88c" transform="translate(4 4)"/><path d="${cape}" fill="#c9b896"/>`;
    // La màquia del cap i els penya-segats.
    for (let i = 0; i < 9; i++) ground += `<path d="${blob(800 + (i % 3) * 70, ty - 120 + Math.floor(i / 3) * 110, 40, 26, i, 0.3, 9)}" fill="#7f9a4a" opacity=".9"/>`;
    ground += `<path d="${cape}" fill="none" stroke="#8a7a62" stroke-width="5" stroke-dasharray="14 8"/>`;
    // La costa de l'esquerra, a baix, amb la platja i el port.
    const coast = `M-40 ${r1(c.y(-0.02))} L180 ${r1(c.y(-0.02))} C230 ${r1(c.y(0.08))} 150 ${r1(c.y(0.18))} 120 ${r1(c.y(0.3))} C90 ${r1(c.y(0.4))} 30 ${r1(c.y(0.42))} -40 ${r1(c.y(0.44))} Z`;
    ground += `<path d="${coast}" fill="rgba(255,255,255,.6)" transform="translate(8 0)"/><path d="${coast}" fill="#f1dca7"/><path d="${blob(40, c.y(0.2), 70, 110, 9, 0.2)}" fill="#7f9a4a"/>`;
    // El far: una torre blanca amb franges vermelles, la casa del faroner i el raig de llum cap al mar.
    let landmarks = `<path d="M${r1(tx + 20)} ${r1(ty)} L${r1(tx - 330)} ${r1(ty - 120)} L${r1(tx - 330)} ${r1(ty + 40)} Z" fill="#fff6c2" opacity=".16"/>`;
    landmarks += c.put(k.big(k.E.lighthouse(tx + 20, ty + 10, c.R, false), tx + 20, ty + 10, 2)) + c.put(k.big(k.D.house(r1(tx + 98), r1(ty + 4), -6, '#c2410c'), tx + 98, ty + 4, 1.2)) + `${k.glow(tx + 20, ty - 60, 60)}${k.glow(tx - 120, ty - 40, 40)}`;
    landmarks += c.put(k.E.pier(26, 104, c.y(0.05), 16)) + c.maybe(k.D.boat(112, r1(c.y(0.05) + 22), 10)) + c.put(k.D.house(60, r1(c.y(0.14)), 0, '#e8e2d0')) + c.put(k.D.house(30, r1(c.y(0.24)), 8, '#c2410c'));
    landmarks += c.maybe(k.E.sailboat(r1(c.beside(c.y(0.2), 170)), r1(c.y(0.2)), 25, '#2563eb')) + c.maybe(k.E.sailboat(r1(c.beside(c.y(0.85), 160)), r1(c.y(0.85)), -15, '#f59e0b')) + c.maybe(k.E.gulls(r1(tx - 40), r1(ty - 90)));
    return { ground, landmarks, keep: [{ x: tx + 30, y: ty, r: 40, solid: true }, { x: 870, y: ty, r: 200 }, { x: 60, y: c.y(0.18), r: 140 }], props: 0.2 };
  },

  /** 18. Els arrossars del delta: la bassa dels flamencs, el riu que arriba al mar i la casa de bombes. */
  18(c) {
    const { k } = c;
    // El riu, ample, a dalt de tot, amb la seva barra de sorra.
    const ry = c.y(0.93);
    let ground = `<path d="M-20 ${r1(ry + 40)} C300 ${r1(ry + 10)} 600 ${r1(ry + 70)} 1020 ${r1(ry + 30)} L1020 ${r1(ry - 60)} C600 ${r1(ry - 20)} 300 ${r1(ry - 80)} -20 ${r1(ry - 50)} Z" fill="#4a90b8"/><path d="M-20 ${r1(ry + 40)} C300 ${r1(ry + 10)} 600 ${r1(ry + 70)} 1020 ${r1(ry + 30)}" stroke="#e2cf9e" stroke-width="8" fill="none"/>`;
    for (let i = 0; i < 8; i++) ground += `<path d="M${60 + i * 120} ${r1(ry - 10 + (i % 2) * 12)} q10 -5 20 0 t20 0" stroke="rgba(255,255,255,.5)" stroke-width="1.6" fill="none"/>`;
    // La bassa dels flamencs, a l'esquerra, voltada de canyís.
    const bx = 200;
    const by = c.y(0.62);
    ground += `<path d="${blob(bx, by, 175, 140, 3, 0.16)}" fill="#c9b07a"/><path d="${blob(bx, by, 160, 126, 3, 0.16)}" fill="#7cc4d8"/><path d="${blob(bx + 20, by - 20, 90, 60, 4, 0.2)}" fill="#a6dbe8" opacity=".7"/>`;
    let landmarks = '';
    // La casa de bombes (primer: és la peça principal), al costat del canal.
    const hy = c.y(0.32);
    const hx = c.beside(hy, 170);
    ground += `<path d="M${r1(hx + 16)} ${r1(hy + 10)} h70" stroke="#4aa3c8" stroke-width="10"/>`;
    landmarks += c.put(k.big(k.E.pumpHouse(hx, hy), hx, hy + 8, 1.6));
    // Els flamencs i el canyís de la bassa, i martinets als arrossars, sense trepitjar-se.
    // Vuit flamencs repartits en dues rodones (la de dins i la de fora), perquè cap no en trepitgi cap altre.
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8 + 0.3;
      const f = i % 2 ? 1 : 0.5;
      landmarks += c.maybe(k.E.flamingo(r1(bx + Math.cos(a) * 100 * f), r1(by + Math.sin(a) * 78 * f), i % 2 === 0));
    }
    for (let i = 0; i < 9; i++) landmarks += c.maybe(k.E.reeds(r1(bx + Math.cos(i * 0.7) * 168), r1(by + Math.sin(i * 0.7) * 132), c.R));
    for (const f of [0.12, 0.48, 0.78]) landmarks += c.maybe(k.E.heron(r1(c.beside(c.y(f), 150)), r1(c.y(f))));
    return { ground, landmarks, keep: [{ x: bx, y: by, r: 180 }, { x: hx, y: hy, r: 50, solid: true }, { x: 500, y: ry, r: 120 }], props: 0.25 };
  },

  /** 19. La barraca del comodí: aiguamolls i canyissars, una passera de fusta i la barraca més vella, amb el comodí. */
  19(c) {
    const { k } = c;
    let ground = '';
    // Dos canals d'aigua que serpentegen entre el canyís.
    for (const [x0, s] of [[180, 1], [820, -1]] as const) {
      const ch = [-0.04, 0.2, 0.42, 0.64, 0.86, 1.04].map((f, i) => [x0 + s * (i % 2 ? 60 : -30), c.y(f)] as const);
      ground += `<path d="${smooth(ch)}" stroke="#5aa7c4" stroke-width="40" fill="none" stroke-linecap="round"/><path d="${smooth(ch)}" stroke="#7cc4d8" stroke-width="24" fill="none" stroke-linecap="round"/>`;
    }
    // Els canyissars: taques de canyís amb les tiges (en 3D, a la capa dels objectes).
    const reeds: [number, number][] = [];
    for (let i = 0; i < 18; i++) {
      const x = i % 2 ? 60 + ((i * 83) % 220) : 720 + ((i * 59) % 240);
      const y = c.y((i * 0.071) % 1);
      ground += `<path d="${blob(x, y, 60, 40, i, 0.25, 10)}" fill="#8aa05a"/>`;
      reeds.push([x - 20, y + 4], [x + 18, y + 12]);
    }
    // Canyissars també al costat del camí, a la franja del mig.
    for (let i = 0; i < 10; i++) {
      const y = c.y(i / 9);
      const x = c.beside(y, 150 + (i % 2) * 50);
      ground += `<path d="${blob(x, y, 48, 30, i + 20, 0.25, 10)}" fill="#8aa05a"/>`;
      reeds.push([x - 12, y + 2], [x + 14, y + 10]);
    }
    // La barraca, gran, amb la bandera del comodí, i la passera que hi porta des del camí.
    const by = c.y(0.55);
    const bx = c.beside(by, 185);
    const from = c.pathX(by) + (bx > c.pathX(by) ? 55 : -55);
    let landmarks = '';
    const step = bx > from ? 1 : -1;
    // La barraca amb la bandera i la passera, primer (les peces principals); després, el canyís i la resta, sense trepitjar-les.
    landmarks += c.put(`<g transform="translate(${r1(bx)} ${r1(by)}) scale(2.3) translate(${r1(-bx)} ${r1(-by)})">${k.E.barraca(r1(bx), r1(by), -6)}</g><path d="M${r1(bx + 10)} ${r1(by - 30)} v-46" stroke="#5a3a1a" stroke-width="3"/>${k.D.jokerStone(r1(bx + 26), r1(by - 70))}`) + k.glow(bx + 26, by - 70, 26);
    landmarks += c.put(k.E.pier(from, bx - step * 52, by, 28));
    landmarks += c.maybe(k.D.boat(r1(bx - step * 10), r1(by + 80), 30)) + c.maybe(k.E.heron(r1(bx + 80 * step), r1(by + 66)));
    for (const [x, y] of reeds.sort((p, q) => p[1] - q[1])) landmarks += c.maybe(k.E.reeds(r1(x), r1(y), c.R));
    return { ground, landmarks, keep: [{ x: bx, y: by, r: 75, solid: true }, { x: (from + bx) / 2, y: by, r: 45 }], props: 0.15 };
  },

  /** 20. El Carnestoltes de les fitxes: el carrer de la rua, amb garlandes de banda a banda, la plaça i la carrossa del Remi. */
  20(c) {
    const { k } = c;
    // La plaça, empedrada, on el camí fa la rua.
    const py = c.y(0.5);
    const px = c.pathX(py);
    let ground = `<ellipse cx="${r1(px)}" cy="${r1(py)}" rx="250" ry="170" fill="#d9cbb0"/><ellipse cx="${r1(px)}" cy="${r1(py)}" rx="250" ry="170" fill="none" stroke="#b8a888" stroke-width="5"/>`;
    for (let i = 0; i < 6; i++) ground += `<ellipse cx="${r1(px)}" cy="${r1(py)}" rx="${40 + i * 36}" ry="${28 + i * 24}" fill="none" stroke="#c9b998" stroke-width="1.4"/>`;
    // Les cases a banda i banda del carrer, i les garlandes que el travessen.
    let landmarks = '';
    const keep: Keep[] = [];
    const roofs = ['#c2410c', '#e8e2d0', '#a16207', '#9a3412', '#d97706'];
    for (let j = 0; j < 14; j++) {
      const y = c.y(j / 13);
      if (Math.abs(y - py) < 190) continue;
      const x = c.pathX(y);
      for (const s of [-1, 1]) {
        const hx = x + s * 120;
        landmarks += c.put(`<g transform="translate(${r1(hx)} ${r1(y)}) scale(1.4) translate(${r1(-hx)} ${r1(-y)})">${k.D.house(r1(hx), r1(y), s * 4, roofs[(j + (s > 0 ? 2 : 0)) % 5]!)}</g>`);
        keep.push({ x: hx, y, r: 38, solid: true });
      }
      // La garlanda va de casa a casa per sobre del carrer (penjada, com el cable del telefèric):
      // no porta banderetes damunt del camí, perquè no tapin cap nivell.
      if (j % 2 === 0) landmarks += k.E.garland(x - 100, x + 100, y - 8, 17, k.TILE_COLORS, 44);
    }
    // La carrossa: una fitxa gegant amb la cara del comodí, sobre rodes, i el Rei Carnestoltes.
    const cy = py - 40;
    const cx = c.beside(cy, 160);
    landmarks += c.put(k.E.float(cx, cy));
    landmarks += c.maybe(k.E.mask(r1(cx + 58), r1(cy - 44), -12, '#e11d48')) + c.maybe(k.E.streamers(r1(cx), r1(cy + 64), c.R)) + k.glow(cx, cy, 40);
    keep.push({ x: cx, y: cy, r: 60, solid: true });
    // Confeti per la plaça.
    for (let i = 0; i < 60; i++) {
      const a = i * 2.39;
      const rr = 40 + ((i * 37) % 200);
      ground += `<rect x="${r1(px + Math.cos(a) * rr)}" y="${r1(py + Math.sin(a) * rr * 0.65)}" width="4" height="4" fill="${['#e63946', '#ffd23f', '#1fb6e8', '#2a9d4f', '#ff5c8a'][i % 5]}" transform="rotate(${(i * 47) % 360} ${r1(px + Math.cos(a) * rr)} ${r1(py + Math.sin(a) * rr * 0.65)})"/>`;
    }
    return { ground, landmarks, keep, props: 0.12 };
  },

  /**
   * 21. Els ametllers en flor: les feixes de pedra seca pugen esglaonades de banda a banda (venen del poble i
   * continuen amunt), el rec neix de la font de dalt i baixa fins a la bassa, i al mig hi ha l'ametller vell.
   */
  21(c) {
    const { k } = c;
    const keep: Keep[] = [];
    // El rec: de la font (a dalt, a l'esquerra) a la bassa, i de la bassa avall, per sota del camí, fins a la dreta.
    const fy = c.y(0.79);
    const fx = c.beside(fy, 172);
    const by = c.y(0.33);
    const bx = c.beside(by, 186);
    const rec = [[fx, fy + 22], [fx - 34, c.y(0.735)], [250, c.y(0.66)], [214, c.y(0.55)], [262, c.y(0.44)], [bx - 20, c.y(0.385)], [bx, by]] as const;
    const avall = [[bx, by], [bx + 26, c.y(0.265)], [c.pathX(c.y(0.2)), c.y(0.2)], [660, c.y(0.13)], [800, c.y(0.08)], [1030, c.y(0.02)]] as const;

    // Les feixes: cada marge és una corba de banda a banda; la terra de sobre, més clara com més amunt.
    const marges = [0.055, 0.215, 0.415, 0.655, 0.895];
    const alt = (i: number, x: number) => c.y(marges[i]!) + Math.sin(x / 210 + i * 1.9) * 20 + Math.sin(x / 90 + i) * 5 - (x - 500) * (i % 2 ? 0.05 : -0.045);
    const corba = (i: number, dy = 0) => {
      const p: [number, number][] = [];
      for (let x = -30; x <= 1030; x += 53) p.push([x, alt(i, x) + dy]);
      return smooth(p);
    };
    let ground = '';
    // Per Nadal, una enfarinada: el verd hi treu el nas entre els solcs.
    const terres = ['#9ccf74', '#8dc566', '#a5cf78', '#92c96b', '#aad381'].map((t) => (c.christmas ? k.mix(t, '#f4f8ff', 0.78) : t));
    marges.forEach((_, i) => {
      const dalt = i < marges.length - 1 ? alt(i + 1, 1030) : c.y(1);
      if (i < marges.length - 1) {
        let d = corba(i);
        for (let x = 1030; x >= -30; x -= 53) d += ` L${x} ${r1(alt(i + 1, x))}`;
        ground += `<path d="${d}Z" fill="${terres[i]}"/>`;
      }
      // Els solcs del sembrat, paral·lels al marge: tots en un sol camí.
      let solcs = '';
      const alçada = Math.abs(alt(i, 1030) - dalt);
      for (let j = 1; j * 25 < Math.min(alçada, 330) - 16; j++) solcs += corba(i, -j * 25);
      ground += `<path d="${solcs}" stroke="${k.dark(terres[i]!, 0.1)}" stroke-width="3" fill="none" stroke-dasharray="26 9 40 7" opacity=".7"/>`;
    });
    // Els murs de pedra seca: l'ombra al peu, la cara fosca, les pedres (un traç discontinu per filada) i la llum de dalt.
    marges.forEach((_, i) => {
      const d = corba(i);
      ground += `<path d="${corba(i, 13)}" stroke="#2f4a22" stroke-width="20" fill="none" opacity=".26"/><path d="${corba(i, 2)}" stroke="#2b2340" stroke-width="22" fill="none"/><path d="${corba(i, 2)}" stroke="#6f6553" stroke-width="18" fill="none"/>`;
      ground += `<path d="${corba(i, 7)}" stroke="#a3967f" stroke-width="6.4" fill="none" stroke-dasharray="15 2 11 2 19 2"/><path d="${corba(i, 0.6)}" stroke="#bfb29a" stroke-width="6" fill="none" stroke-dasharray="11 2 18 2 13 2" stroke-dashoffset="9"/><path d="${corba(i, -5.4)}" stroke="#ddd2bd" stroke-width="5.6" fill="none" stroke-dasharray="21 2 14 2 17 2" stroke-dashoffset="4"/><path d="${d}" stroke="#fff" stroke-width="1.4" fill="none" opacity=".55" transform="translate(0 -7.4)"/>`;
      // El portell: on el camí travessa el marge, la terra trepitjada en fa la rampa.
      let py = c.y(marges[i]!);
      for (let n = 0; n < 6; n++) py = alt(i, c.pathX(py));
      ground += `<path d="${blob(c.pathX(py), py + 4, 50, 30, i + 3, 0.12, 12)}" fill="#d9c08f"/><path d="${blob(c.pathX(py), py, 40, 21, i + 5, 0.12, 12)}" fill="#e6d2ac"/>`;
    });
    // El rec i la bassa, amb la riba de pedra i els pètals que hi suren.
    ground += waters([smooth(rec), smooth(avall)], [{ x: bx, y: by, rx: 84, ry: 50, seed: 4 }], [
      { color: c.christmas ? '#9db8c9' : '#4f8f45', width: 27, grow: 15, dy: 4, opacity: 0.55 },
      { color: '#cfc3ad', width: 21, grow: 9 },
      { color: '#2f8fb5', width: 14, grow: 1 },
      { color: '#62c3e2', width: 8, grow: -5, dy: 4 },
    ]);
    // El corrent es dibuixa de baix a dalt: l'animació (`rc-corrent`) el fa baixar.
    for (const riu of [rec, avall]) ground += `<path class="rc-corrent" d="${smooth([...riu].reverse())}" stroke="#e6f9ff" stroke-width="2.2" fill="none" stroke-dasharray="12 28" stroke-linecap="round" opacity=".85"/>`;
    // On el rec salta un marge fa un petit saltant, amb l'escuma al peu.
    for (const [i, x] of [[3, 246], [2, 285]] as const) {
      const sy = alt(i, x);
      ground += `<path d="${blob(x, sy + 17, 17, 6.5, i, 0.16, 10)}" fill="#f2fdff" opacity=".9"/><path class="rc-corrent" d="M${x - 4} ${r1(sy + 14)}V${r1(sy - 9)}M${x + 1} ${r1(sy + 16)}V${r1(sy - 9)}M${x + 5} ${r1(sy + 14)}V${r1(sy - 9)}" stroke="#fff" stroke-width="2" fill="none" stroke-dasharray="7 3" stroke-linecap="round"/>`;
    }
    ground += `<path class="rc-ones" d="M${r1(bx - 44)} ${r1(by + 14)}q8 -4 16 0t16 0 M${r1(bx + 14)} ${r1(by - 14)}q8 -4 16 0t16 0" stroke="#f2fdff" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    ground += k.E.petalPatch(bx - 6, by + 4, 60, 30, 34, 7) + k.E.petalPatch(250, c.y(0.6), 40, 90, 14, 5);

    // Les peces grans, repartides entre les dues bandes: el carretó de la rua, l'ametller vell, la font i la barraca.
    const ay = c.y(0.515);
    const ax = c.beside(c.y(0.555), 197);
    let landmarks = c.put(k.E.oldAlmond(ax, ay));
    keep.push({ x: ax, y: ay - 80, r: 104, solid: true });
    const cy = c.y(0.118);
    const cx = c.beside(cy, 168);
    landmarks += c.put(k.big(k.E.disguiseCart(cx, cy), cx, cy, 1.45));
    keep.push({ x: cx, y: cy, r: 66, solid: true });
    landmarks += c.put(k.big(k.E.spring(fx, fy), fx, fy + 16, 1.5));
    keep.push({ x: fx, y: fy, r: 50, solid: true });
    const hy = c.y(0.725);
    const hx = 742;
    landmarks += c.put(k.big(k.E.stoneHut(hx, hy), hx, hy + 14, 1.6));
    keep.push({ x: hx, y: hy, r: 62, solid: true });
    keep.push({ x: bx, y: by, r: 92 });

    // Les peces noves del rebost, cadascuna on toca: el senyal a l'entrada, les disfresses esteses a tocar de la barraca,
    // el carretó i el cabàs al voltant de l'ametller, l'espantaocells al sembrat, la regadora
    // a tocar de la bassa i l'estel, a dalt, on bufa el vent.
    landmarks += c.rebost('senyal', c.pathX(c.y(0.075)) - 84, c.y(0.075), 1.6) + c.rebost('estenedor', 866, c.y(0.703), 1.7);
    landmarks += c.rebost('cabas-ametlles', ax + 46, ay + 78, 1.4) + c.rebost('carreto', 392, c.y(0.452), 1.5);
    landmarks += c.rebost('espantaocells', 800, c.y(0.352), 1.6) + c.rebost('estel-de-paper', c.beside(c.y(0.945), 150), c.y(0.945), 1.6);
    landmarks += c.rebost('regadora', bx - 118, c.y(0.3), 1.5) + c.rebost('menjadora', 322, c.y(0.587), 1.5);
    // L'escala del Remi, al peu de l'ametller; els rengles de fruiters, uns quants a cada feixa.
    landmarks += c.maybe(k.big(k.D.ladder(ax - 78, ay + 30, -14), ax - 78, ay + 30, 1.3));
    const rengle: readonly (readonly [number, number, number])[] = [
      [0.03, 640, 1.5], [0.015, 800, 1.7], [0.02, 250, 1.6], [0.13, 210, 1.8], [0.15, 60, 1.5], [0.16, 905, 1.7], [0.285, 760, 1.9], [0.27, 930, 1.6], [0.3, 180, 1.7], [0.35, 60, 1.6], [0.375, 880, 1.7],
      [0.47, 800, 1.6], [0.5, 940, 1.8], [0.5, 90, 1.8], [0.6, 60, 1.6], [0.58, 860, 1.7], [0.73, 110, 1.9], [0.7, 920, 1.6], [0.8, 880, 1.8], [0.83, 250, 1.6], [0.84, 70, 1.7], [0.935, 720, 1.8], [0.95, 220, 1.8], [0.94, 900, 1.7], [0.97, 60, 1.6],
    ];
    rengle.forEach(([f, x, s], i) => {
      landmarks += c.maybe(k.E.almond(x, c.y(f), s, i * 3 + 2, i % 3 === 1 ? k.FLOR_BLANCA : k.FLOR_ROSA));
    });
    // El confeti de la rua, a baix, que a poc a poc es torna pètals; i els pètals que encara cauen de l'ametller.
    const colors = ['#e63946', '#ffd23f', '#1fb6e8', '#2a9d4f'];
    colors.forEach((color, j) => {
      let d = '';
      for (let i = 0; i < 17; i++) {
        const y = c.y(((i * 0.0127 + j * 0.004) * 1.03) % 0.2);
        d += `M${r1(c.pathX(y) + (((i * 97 + j * 53) % 260) - 130) * 1.1)} ${r1(y)}l4 1.6 -1.8 3.6 -4 -1.6z`;
      }
      ground += `<path d="${d}" fill="${color}"/>`;
    });
    ground += k.E.petalPatch(c.pathX(c.y(0.27)), c.y(0.27), 210, 120, 46, 3) + k.E.petalPatch(500, c.y(0.68), 330, 170, 60, 9) + k.E.petalPatch(500, c.y(0.93), 380, 120, 46, 13);
    landmarks += k.E.fallingPetals(ax, ay - 66, 90);
    // Per Nadal, una mica menys: els guarniments ja omplen, i així no es repeteixen.
    return { ground, landmarks, keep, props: c.christmas ? 0.09 : 0.12 };
  },
};
