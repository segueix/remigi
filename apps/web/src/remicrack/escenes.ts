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

export interface SceneCtx {
  top: number;
  bottom: number;
  R: () => number;
  christmas: boolean;
  /** L'alçada d'una fracció del capítol (0, a baix; 1, a dalt). */
  y(f: number): number;
  /** Per on passa el camí a una alçada. */
  pathX(y: number): number;
  /** Una x a `d` del camí, cap al mig (el costat amb més lloc). */
  beside(y: number, d: number): number;
  k: SceneKit;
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

/** Una forma tancada i suau (estanys, illes, boscos): un cercle deformat de manera fixa. */
function blob(cx: number, cy: number, rx: number, ry: number, seed: number, wob = 0.16, n = 14): string {
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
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

/** Un faig d'hivern: el tronc gris i les fulles seques de color de coure, amb neu a sobre. */
function beech(x: number, y: number, s: number, seed: number, snow: boolean): string {
  const tones = ['#b5651d', '#c27a36', '#a4561c', '#cf8a45'];
  let o = `<ellipse cx="${r1(x + 5 * s)}" cy="${r1(y + 8 * s)}" rx="${r1(16 * s)}" ry="${r1(11 * s)}" fill="rgba(0,0,0,.22)"/><path d="M${r1(x)} ${r1(y + 10 * s)} v${r1(-8 * s)}" stroke="#8d8f93" stroke-width="${r1(3 * s)}"/>`;
  for (let i = 0; i < 5; i++) {
    const a = seed + i * 1.25;
    o += `<circle cx="${r1(x + Math.cos(a) * 7 * s)}" cy="${r1(y - 2 * s + Math.sin(a) * 5 * s)}" r="${r1((7 + (i % 2) * 2) * s)}" fill="${tones[Math.abs(i + Math.floor(seed)) % 4]}"/>`;
  }
  if (snow) o += `<path d="M${r1(x - 9 * s)} ${r1(y - 8 * s)} q${r1(9 * s)} ${r1(-6 * s)} ${r1(18 * s)} 0" stroke="#ffffff" stroke-width="${r1(3.2 * s)}" fill="none" stroke-linecap="round" opacity=".95"/>`;
  return o;
}

/** Brases i estels: un punt encès amb la seva llum. */
const ember = (k: SceneKit, x: number, y: number, s: number) =>
  `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(3.2 * s)}" fill="#ff7a1a"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(1.5 * s)}" fill="#ffe08a"/>${k.glow(x, y, r1(12 * s))}`;

/* ---------- Els capítols 11–20: el viatge d'hivern del Remi ---------- */

export const SCENES: Readonly<Record<number, SceneFn>> = {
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
      landmarks += `<rect x="${r1(x - 6)}" y="${r1(y - 6)}" width="12" height="12" fill="rgba(40,50,70,.25)" transform="translate(5 7)"/><rect x="${r1(x - 6)}" y="${r1(y - 6)}" width="12" height="12" fill="#5b6576" stroke="#2f3540"/><path d="M${r1(x - 6)} ${r1(y - 6)} l12 12 M${r1(x + 6)} ${r1(y - 6)} l-12 12" stroke="#2f3540" stroke-width="1"/>`;
      keep.push({ x, y, r: 22, solid: true });
    }
    [0.22, 0.4, 0.7, 0.84].forEach((t, i) => {
      const [x, y] = at(t);
      landmarks += `<rect x="${r1(x - 7)}" y="${r1(y - 5)}" width="14" height="11" rx="2.5" fill="rgba(40,50,70,.25)" transform="translate(5 9)"/><rect x="${r1(x - 7)}" y="${r1(y - 5)}" width="14" height="11" rx="2.5" fill="${k.TILE_COLORS[i]}" stroke="${k.dark(k.TILE_COLORS[i]!, 0.35)}"/><rect x="${r1(x - 4.5)}" y="${r1(y - 3)}" width="9" height="4" rx="1" fill="#dbeafe"/>${k.glow(x, y, 9)}`;
    });
    // La pista de trineus: baixa fent esses pel costat lliure.
    const run = [0.98, 0.88, 0.78, 0.68].map((f, i) => [c.beside(c.y(f), 150 + (i % 2) * 60), c.y(f)] as const);
    ground += `<path d="${smooth(run)}" stroke="#d3e0f0" stroke-width="22" fill="none" stroke-linecap="round"/><path d="${smooth(run)}" stroke="#ffffff" stroke-width="12" fill="none" stroke-linecap="round"/>`;
    landmarks += k.E.sled(r1(run[1]![0]), r1(run[1]![1]), -30, '#e11d48') + k.E.sled(r1(run[2]![0] + 6), r1(run[2]![1]), 20, '#2563eb');
    // El refugi gran, amb la llenya i els trineus al costat.
    const ry = c.y(0.42);
    const rx = c.beside(ry, 175);
    landmarks += `<g transform="translate(${r1(rx)} ${r1(ry)}) scale(1.8) translate(${r1(-rx)} ${r1(-ry)})">${k.E.refuge(r1(rx), r1(ry), -4)}</g>`;
    landmarks += k.E.snowPine(rx - 52, ry - 36, 1.2) + k.E.snowPine(rx + 50, ry - 28, 1) + k.E.snowPine(rx + 40, ry + 40, 1.1) + k.E.sled(r1(rx - 30), r1(ry + 42), 10, '#f59e0b');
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
    let ground = `<path d="${smooth([[120, c.y(-0.02)], [lakes[0]!.x, lakes[0]!.y], [380, c.y(0.36)], [lakes[1]!.x, lakes[1]!.y], [680, c.y(0.72)], [lakes[2]!.x, lakes[2]!.y], [900, c.y(1.02)]])}" stroke="#ffffff" stroke-width="30" fill="none" stroke-linecap="round"/><path d="${smooth([[120, c.y(-0.02)], [lakes[0]!.x, lakes[0]!.y], [380, c.y(0.36)], [lakes[1]!.x, lakes[1]!.y], [680, c.y(0.72)], [lakes[2]!.x, lakes[2]!.y], [900, c.y(1.02)]])}" stroke="#bfe3f7" stroke-width="18" fill="none" stroke-linecap="round"/>`;
    for (const l of lakes) {
      ground += `<path d="${blob(l.x, l.y, l.rx + 14, l.ry + 12, l.s, 0.14)}" fill="#ffffff"/><path d="${blob(l.x, l.y, l.rx, l.ry, l.s, 0.14)}" fill="#bfe3f7"/><path d="${blob(l.x - l.rx * 0.2, l.y - l.ry * 0.25, l.rx * 0.5, l.ry * 0.3, l.s + 5, 0.2)}" fill="#e3f4fd" opacity=".85"/>`;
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
    const hx = c.beside(hy, 165);
    let landmarks = `<g transform="translate(${r1(hx)} ${r1(hy)})"><rect x="-22" y="-14" width="46" height="32" fill="rgba(40,60,100,.25)" transform="translate(5 6)"/><rect x="-24" y="-16" width="46" height="32" rx="2" fill="#a0522d" stroke="#6b3a1f"/><path d="M-24 0 h46" stroke="#f7fbff" stroke-width="7"/><path d="M-24 -16 h46" stroke="#f7fbff" stroke-width="4"/><rect x="-6" y="4" width="10" height="12" fill="#ffd38a"/></g>${k.glow(hx - 1, hy + 10, 16)}`;
    landmarks += k.E.skate(r1(hx - 36), r1(hy + 6), 20, '#e11d48') + k.E.skate(r1(hx - 30), r1(hy + 18), -10, '#2563eb') + k.D.lantern(r1(hx + 34), r1(hy + 14));
    // El pantalà de fusta de l'estany petit i el ninot de neu amb botons de fitxa.
    const l0 = lakes[0]!;
    landmarks += `<path d="M${r1(l0.x + l0.rx - 10)} ${r1(l0.y - 10)} h-70" stroke="#8a5a2b" stroke-width="12"/>`;
    for (let i = 0; i < 7; i++) landmarks += `<path d="M${r1(l0.x + l0.rx - 14 - i * 10)} ${r1(l0.y - 16)} v12" stroke="#6b4423" stroke-width="1.2"/>`;
    landmarks += k.E.tileSnowman(r1(lakes[2]!.x - 150), r1(lakes[2]!.y + 70), c.R);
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
    for (const [x, y, s] of trees.sort((p, q) => p[1] - q[1])) landmarks += beech(x, y, s, x * 0.01 + y * 0.001, true);
    // La talaia: una torre de fusta amb les escales, per veure el camí de lluny.
    const ty = c.y(0.6);
    const tx = c.beside(ty, 170);
    landmarks += `<g transform="translate(${r1(tx)} ${r1(ty)})"><rect x="-16" y="-16" width="34" height="34" fill="rgba(0,0,0,.25)" transform="translate(6 8)"/><rect x="-18" y="-18" width="36" height="36" fill="#9a6a3a" stroke="#5e3b1c" stroke-width="2"/><path d="M-18 -18 L18 18 M18 -18 L-18 18" stroke="#5e3b1c" stroke-width="2"/><rect x="-12" y="-12" width="24" height="24" fill="#f4f8ff" stroke="#c9d8ea"/><path d="M-12 -12 L0 0 L12 -12" fill="none" stroke="#c9d8ea"/></g>${k.D.ladder(r1(tx + 30), r1(ty + 8), 28)}${k.glow(tx, ty, 18)}`;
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
    // El Croscat: un con verd gegant, amb la secció de la gredera (capes vermelles i negres).
    const cx = 175;
    const cy = c.y(0.4);
    landmarks += k.E.crater(cx, r1(cy), 3.4, true, false);
    landmarks += `<path d="M${cx + 60} ${r1(cy - 40)} L${cx + 118} ${r1(cy - 20)} L${cx + 110} ${r1(cy + 50)} L${cx + 50} ${r1(cy + 40)} Z" fill="#8a2f1f"/>`;
    for (let i = 0; i < 5; i++) landmarks += `<path d="M${cx + 56 + i * 2} ${r1(cy - 30 + i * 16)} L${cx + 114 - i} ${r1(cy - 16 + i * 14)}" stroke="${i % 2 ? '#3a1a14' : '#c2552e'}" stroke-width="5"/>`;
    keep.push({ x: cx, y: cy, r: 130 });
    // El volcà de dalt, encès i fumejant, d'on surt la colada.
    landmarks += k.E.crater(840, r1(c.y(0.8)), 2.6, false, true);
    keep.push({ x: 840, y: c.y(0.8), r: 100 });
    // Un volcanet al mig, i columnes de basalt a les vores de la colada.
    const vy = c.y(0.2);
    const vx = c.beside(vy, 175);
    landmarks += k.E.crater(r1(vx), r1(vy), 1.3, true, false);
    keep.push({ x: vx, y: vy, r: 50, solid: true });
    for (const f of [0.3, 0.42, 0.62]) {
      const y = c.y(f);
      landmarks += k.E.basalt(r1(c.beside(y, 120)), r1(y), c.R) + k.E.fumarole(r1(c.beside(y + 60, 210)), r1(y + 60));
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
    let landmarks = `${k.E.basalt(r1(gx - 16), r1(gy + 4), c.R)}${k.D.tile(r1(gx), r1(gy - 10), -8, '#f4b400', '★')}`;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      landmarks += `<path d="M${r1(gx + Math.cos(a) * 18)} ${r1(gy - 10 + Math.sin(a) * 18)} L${r1(gx + Math.cos(a) * 28)} ${r1(gy - 10 + Math.sin(a) * 28)}" stroke="#ffe08a" stroke-width="2" stroke-linecap="round"/>`;
    }
    landmarks += k.glow(gx, gy - 10, 34);
    for (const f of [0.25, 0.8]) landmarks += k.E.fumarole(r1(c.beside(c.y(f), 150)), r1(c.y(f)));
    return { ground, landmarks, keep: [{ x: gx, y: gy, r: 50, solid: true }], props: 0.12 };
  },

  /** 16. Les illetes de la costa: una illa gran amb pins, illetes amb rais carregats de fitxes i la ruta que les uneix. */
  16(c) {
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
    for (const [dx, dy, s] of [[-50, -40, 1.2], [10, -60, 1], [40, 10, 1.3], [-30, 40, 1.1], [-70, 5, 0.9]] as const) landmarks += k.D.pine(ix + dx, r1(iy + dy), s);
    landmarks += k.D.house(ix + 60, r1(iy + 70), 10, '#e8e2d0') + k.D.boat(ix + 120, r1(iy + 98), -20);
    // Una illa a dalt a la dreta, i illetes amb rais al costat del camí.
    landmarks += k.E.islet(830, r1(c.y(0.76)), c.R, 3.2) + k.D.pine(820, r1(c.y(0.76) - 10), 1.1) + k.E.gulls(860, r1(c.y(0.76) - 70));
    const keep: Keep[] = [{ x: ix, y: iy, r: 160 }, { x: 830, y: c.y(0.76), r: 90 }];
    for (const [x, y] of route.slice(1, 5)) {
      landmarks += k.E.islet(r1(x), r1(y), c.R, 1.4) + k.D.raft(r1(x + 32), r1(y + 18), c.R) + k.D.buoy(r1(x - 30), r1(y - 20));
      keep.push({ x, y, r: 48, solid: true });
    }
    landmarks += k.E.sailboat(640, r1(c.y(0.92)), -20, '#e11d48') + k.E.dolphin(360, r1(c.y(0.08)), 10);
    return { ground, landmarks, keep, props: 0.2 };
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
    landmarks += `<rect x="${r1(tx + 34)}" y="${r1(ty - 16)}" width="34" height="30" rx="2" fill="rgba(0,0,0,.2)" transform="translate(4 5)"/><rect x="${r1(tx + 34)}" y="${r1(ty - 16)}" width="34" height="30" rx="2" fill="#f5f0e1"/><path d="M${r1(tx + 34)} ${r1(ty - 1)} h34" stroke="#c2410c" stroke-width="15" opacity=".85"/>`;
    landmarks += `<circle cx="${r1(tx + 24)}" cy="${r1(ty + 5)}" r="16" fill="rgba(0,0,0,.25)"/><circle cx="${r1(tx + 20)}" cy="${r1(ty)}" r="16" fill="#ffffff" stroke="#d9d9d9" stroke-width="1.5"/><circle cx="${r1(tx + 20)}" cy="${r1(ty)}" r="11.5" fill="none" stroke="#e63946" stroke-width="4"/><circle cx="${r1(tx + 20)}" cy="${r1(ty)}" r="5" fill="#ffd23f"/>${k.glow(tx + 20, ty, 60)}${k.glow(tx - 120, ty - 40, 40)}`;
    landmarks += `<path d="M30 ${r1(c.y(0.05))} h70" stroke="#8a5a2b" stroke-width="10"/>${k.D.boat(110, r1(c.y(0.05) + 14), 10)}${k.D.house(60, r1(c.y(0.14)), 0, '#e8e2d0')}${k.D.house(30, r1(c.y(0.24)), 8, '#c2410c')}`;
    landmarks += k.E.sailboat(r1(c.beside(c.y(0.2), 170)), r1(c.y(0.2)), 25, '#2563eb') + k.E.sailboat(r1(c.beside(c.y(0.85), 160)), r1(c.y(0.85)), -15, '#f59e0b') + k.E.gulls(r1(tx - 40), r1(ty - 70));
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
    for (let i = 0; i < 11; i++) {
      const a = i * 0.9;
      landmarks += k.E.flamingo(r1(bx + Math.cos(a) * (40 + (i % 3) * 30)), r1(by + Math.sin(a) * (30 + (i % 2) * 30)), i % 2 === 0);
    }
    for (let i = 0; i < 9; i++) landmarks += k.E.reeds(r1(bx + Math.cos(i * 0.7) * 168), r1(by + Math.sin(i * 0.7) * 132), c.R);
    // La casa de bombes, al costat del canal, i martinets als arrossars.
    const hy = c.y(0.32);
    const hx = c.beside(hy, 170);
    landmarks += `<g transform="translate(${r1(hx)} ${r1(hy)})"><rect x="-16" y="-12" width="32" height="26" fill="rgba(0,0,0,.25)" transform="translate(4 5)"/><rect x="-16" y="-12" width="32" height="26" fill="#d9c7a0" stroke="#8a7350"/><rect x="-6" y="-26" width="10" height="18" fill="#b5651d" stroke="#7a4420"/><path d="M-16 1 h32" stroke="#8a7350" stroke-width="1.4"/></g><path d="M${r1(hx + 16)} ${r1(hy + 4)} h60" stroke="#4aa3c8" stroke-width="10"/>${k.glow(hx - 18, hy + 4, 12)}`;
    for (const f of [0.12, 0.48, 0.78]) landmarks += k.E.heron(r1(c.beside(c.y(f), 150)), r1(c.y(f)));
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
    // Els canyissars: taques de canyís amb les tiges.
    for (let i = 0; i < 18; i++) {
      const x = i % 2 ? 60 + ((i * 83) % 220) : 720 + ((i * 59) % 240);
      const y = c.y((i * 0.071) % 1);
      ground += `<path d="${blob(x, y, 60, 40, i, 0.25, 10)}" fill="#8aa05a"/>`;
      for (let j = 0; j < 8; j++) ground += `<path d="M${r1(x - 40 + j * 11)} ${r1(y + 18)} l3 -26" stroke="#6b7f3a" stroke-width="1.4"/>`;
    }
    // Canyissars també al costat del camí, a la franja del mig.
    for (let i = 0; i < 10; i++) {
      const y = c.y(i / 9);
      const x = c.beside(y, 150 + (i % 2) * 50);
      ground += `<path d="${blob(x, y, 48, 30, i + 20, 0.25, 10)}" fill="#8aa05a"/>`;
      for (let j = 0; j < 6; j++) ground += `<path d="M${r1(x - 30 + j * 11)} ${r1(y + 14)} l3 -22" stroke="#6b7f3a" stroke-width="1.4"/><ellipse cx="${r1(x - 28 + j * 11)}" cy="${r1(y - 8)}" rx="1.4" ry="3" fill="#7a4a2a"/>`;
    }
    // La barraca, gran, amb la bandera del comodí, i la passera que hi porta des del camí.
    const by = c.y(0.55);
    const bx = c.beside(by, 185);
    const from = c.pathX(by) + (bx > c.pathX(by) ? 55 : -55);
    let landmarks = '';
    const step = bx > from ? 1 : -1;
    for (let x = from; step > 0 ? x < bx - 40 : x > bx + 40; x += step * 12) landmarks += `<rect x="${r1(x - 5)}" y="${r1(by - 9)}" width="10" height="18" fill="#a0703a" stroke="#6b4423" stroke-width="1"/>`;
    landmarks += `<g transform="translate(${r1(bx)} ${r1(by)}) scale(2.3) translate(${r1(-bx)} ${r1(-by)})">${k.E.barraca(r1(bx), r1(by), -6)}</g>`;
    landmarks += `<path d="M${r1(bx + 10)} ${r1(by - 30)} v-46" stroke="#5a3a1a" stroke-width="3"/>${k.D.jokerStone(r1(bx + 26), r1(by - 70))}${k.glow(bx + 26, by - 70, 26)}`;
    landmarks += k.D.boat(r1(bx - step * 10), r1(by + 70), 30) + k.E.heron(r1(bx + 70 * step), r1(by + 60));
    return { ground, landmarks, keep: [{ x: bx, y: by, r: 75, solid: true }], props: 0.15 };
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
        landmarks += `<g transform="translate(${r1(hx)} ${r1(y)}) scale(1.4) translate(${r1(-hx)} ${r1(-y)})">${k.D.house(r1(hx), r1(y), s * 4, roofs[(j + (s > 0 ? 2 : 0)) % 5]!)}</g>`;
        keep.push({ x: hx, y, r: 38, solid: true });
      }
      if (j % 2 === 0) {
        const d = `M${r1(x - 100)} ${r1(y - 8)} Q${r1(x)} ${r1(y + 26)} ${r1(x + 100)} ${r1(y - 8)}`;
        landmarks += `<path d="${d}" stroke="#5a3a1a" stroke-width="1.2" fill="none"/>`;
        for (let i = 0; i < 9; i++) {
          const t = (i + 0.5) / 9;
          const bx = x - 100 + 200 * t;
          const by = y - 8 + 34 * 2 * t * (1 - t);
          landmarks += `<path d="M${r1(bx - 4)} ${r1(by)} h8 l-4 8z" fill="${k.TILE_COLORS[i % 4]}"/>`;
        }
      }
    }
    // La carrossa: una fitxa gegant amb la cara del comodí, sobre rodes, i el Rei Carnestoltes.
    const cy = py - 40;
    const cx = c.beside(cy, 160);
    landmarks += `<g transform="translate(${r1(cx)} ${r1(cy)})"><rect x="-38" y="-26" width="80" height="56" rx="8" fill="rgba(0,0,0,.25)" transform="translate(5 6)"/>${[-28, 28].map((dx) => `<circle cx="${dx}" cy="30" r="8" fill="#3a3a3a"/><circle cx="${dx}" cy="-26" r="8" fill="#3a3a3a"/>`).join('')}<rect x="-40" y="-28" width="80" height="56" rx="8" fill="#7c3aed" stroke="#ffd23f" stroke-width="3"/><rect x="-22" y="-20" width="44" height="40" rx="5" fill="#fff"/><text x="0" y="9" text-anchor="middle" font-size="26" font-weight="900" font-family="system-ui,sans-serif" fill="#e11d48">R</text></g>`;
    landmarks += k.E.mask(r1(cx + 50), r1(cy - 40), -12, '#e11d48') + k.E.streamers(r1(cx), r1(cy + 60), c.R) + k.glow(cx, cy, 40);
    keep.push({ x: cx, y: cy, r: 60, solid: true });
    // Confeti per la plaça.
    for (let i = 0; i < 60; i++) {
      const a = i * 2.39;
      const rr = 40 + ((i * 37) % 200);
      ground += `<rect x="${r1(px + Math.cos(a) * rr)}" y="${r1(py + Math.sin(a) * rr * 0.65)}" width="4" height="4" fill="${['#e63946', '#ffd23f', '#1fb6e8', '#2a9d4f', '#ff5c8a'][i % 5]}" transform="rotate(${(i * 47) % 360} ${r1(px + Math.cos(a) * rr)} ${r1(py + Math.sin(a) * rr * 0.65)})"/>`;
    }
    return { ground, landmarks, keep, props: 0.12 };
  },
};
