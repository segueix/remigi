/**
 * La caixa que ocupa un dibuix SVG (els que fa `decorat.ts`): per col·locar els
 * objectes del mapa sense que es trepitgin entre ells ni amb el camí.
 *
 * No és un motor SVG sencer: entén el que fan servir les peces del mapa
 * (`circle`, `ellipse`, `rect`, `polygon`, `polyline`, `line`, `path` amb totes
 * les ordres, `text`, i els `transform` amb `matrix`, `translate`, `scale` i
 * `rotate`, també dins de `<g>` aniuats). Els llums (`class="llum"`) i els
 * raigs de llum (`data-llum`) no compten: són una lluentor, no l'objecte.
 */

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

type M = [number, number, number, number, number, number];
const ID: M = [1, 0, 0, 1, 0, 0];

const mul = (m: M, n: M): M => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

const NUM = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
const nums = (s: string) => (s.match(NUM) ?? []).map(Number);

function transform(t: string): M {
  let m: M = ID;
  for (const [, fn, args] of t.matchAll(/(matrix|translate|scale|rotate)\s*\(([^)]*)\)/g)) {
    const a = nums(args!);
    let n: M = ID;
    if (fn === 'matrix') n = [a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!];
    else if (fn === 'translate') n = [1, 0, 0, 1, a[0]!, a[1] ?? 0];
    else if (fn === 'scale') n = [a[0]!, 0, 0, a[1] ?? a[0]!, 0, 0];
    else {
      const r = (a[0]! * Math.PI) / 180;
      const c = Math.cos(r);
      const s = Math.sin(r);
      const cx = a[1] ?? 0;
      const cy = a[2] ?? 0;
      n = [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy];
    }
    m = mul(m, n);
  }
  return m;
}

/** Els atributs d'una etiqueta, d'una sola passada. */
type Attrs = Record<string, string>;
function attrs(s: string): Attrs {
  const out: Attrs = {};
  for (const [, k, v] of s.matchAll(/([\w:-]+)="([^"]*)"/g)) out[k!] = v!;
  return out;
}
const num = (a: Attrs, name: string, d = 0) => {
  const v = a[name];
  return v === undefined ? d : Number(v);
};

/** Els punts d'un arc (de la forma `A` d'un camí), per mostreig. */
function arc(x1: number, y1: number, rx: number, ry: number, phi: number, large: number, sweep: number, x2: number, y2: number): [number, number][] {
  if (!rx || !ry) return [[x2, y2]];
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const p = (phi * Math.PI) / 180;
  const cp = Math.cos(p);
  const sp = Math.sin(p);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x = cp * dx + sp * dy;
  const y = -sp * dx + cp * dy;
  const l = (x * x) / (rx * rx) + (y * y) / (ry * ry);
  if (l > 1) {
    rx *= Math.sqrt(l);
    ry *= Math.sqrt(l);
  }
  const num2 = rx * rx * ry * ry - rx * rx * y * y - ry * ry * x * x;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num2 / (rx * rx * y * y + ry * ry * x * x)));
  const cx1 = (k * rx * y) / ry;
  const cy1 = (-k * ry * x) / rx;
  const cx = cp * cx1 - sp * cy1 + (x1 + x2) / 2;
  const cy = sp * cx1 + cp * cy1 + (y1 + y2) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (x - cx1) / rx, (y - cy1) / ry);
  let dt = ang((x - cx1) / rx, (y - cy1) / ry, (-x - cx1) / rx, (-y - cy1) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  const out: [number, number][] = [];
  for (let i = 1; i <= 12; i++) {
    const t = t1 + (dt * i) / 12;
    out.push([cx + rx * Math.cos(t) * cp - ry * Math.sin(t) * sp, cy + rx * Math.cos(t) * sp + ry * Math.sin(t) * cp]);
  }
  return out;
}

/** Els punts (i els de control) d'un camí SVG. */
function pathPoints(d: string): [number, number][] {
  const out: [number, number][] = [];
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  for (const [, cmd, args] of d.matchAll(/([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g)) {
    const a = nums(args!);
    const rel = cmd === cmd!.toLowerCase();
    const C = cmd!.toUpperCase();
    if (C === 'Z') {
      x = sx;
      y = sy;
      continue;
    }
    const step = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 }[C]!;
    for (let i = 0; i + step <= a.length; i += step) {
      const v = a.slice(i, i + step);
      const ox = rel ? x : 0;
      const oy = rel ? y : 0;
      if (C === 'H') x = v[0]! + (rel ? x : 0);
      else if (C === 'V') y = v[0]! + (rel ? y : 0);
      else if (C === 'A') {
        const nx = v[5]! + ox;
        const ny = v[6]! + oy;
        out.push(...arc(x, y, v[0]!, v[1]!, v[2]!, v[3]!, v[4]!, nx, ny));
        x = nx;
        y = ny;
      } else {
        for (let j = 0; j + 2 < v.length; j += 2) out.push([v[j]! + ox, v[j + 1]! + oy]);
        x = v[step - 2]! + ox;
        y = v[step - 1]! + oy;
      }
      out.push([x, y]);
      if (C === 'M' && i === 0) {
        sx = x;
        sy = y;
      }
    }
  }
  return out;
}

/** Els punts que ocupa una forma (en les seves coordenades), amb el gruix del traç. */
function shapePoints(tag: string, a: Attrs): [number, number][] {
  const sw = num(a, 'stroke-width') / 2;
  const grow = (pts: [number, number][]): [number, number][] =>
    sw ? pts.flatMap(([px, py]) => [[px - sw, py - sw] as [number, number], [px + sw, py + sw] as [number, number]]) : pts;
  switch (tag) {
    case 'circle': {
      const r = num(a, 'r') + sw;
      const cx = num(a, 'cx');
      const cy = num(a, 'cy');
      return [[cx - r, cy - r], [cx + r, cy + r], [cx - r, cy + r], [cx + r, cy - r]];
    }
    case 'ellipse': {
      const rx = num(a, 'rx') + sw;
      const ry = num(a, 'ry') + sw;
      const cx = num(a, 'cx');
      const cy = num(a, 'cy');
      return [[cx - rx, cy - ry], [cx + rx, cy + ry], [cx - rx, cy + ry], [cx + rx, cy - ry]];
    }
    case 'rect': {
      const x = num(a, 'x');
      const y = num(a, 'y');
      const w = num(a, 'width');
      const h = num(a, 'height');
      return grow([[x, y], [x + w, y], [x, y + h], [x + w, y + h]]);
    }
    case 'line':
      return grow([[num(a, 'x1'), num(a, 'y1')], [num(a, 'x2'), num(a, 'y2')]]);
    case 'polygon':
    case 'polyline': {
      const v = nums(a.points ?? '');
      const pts: [number, number][] = [];
      for (let i = 0; i + 1 < v.length; i += 2) pts.push([v[i]!, v[i + 1]!]);
      return grow(pts);
    }
    case 'path':
      return grow(pathPoints(a.d ?? ''));
    case 'text': {
      const x = num(a, 'x');
      const y = num(a, 'y');
      const fs = num(a, 'font-size', 12);
      return [[x - fs * 0.5, y - fs], [x + fs * 0.5, y + fs * 0.25]];
    }
    default:
      return [];
  }
}

/** La caixa d'un dibuix SVG (sense els llums), o `null` si no hi ha res. */
export function svgBox(svg: string): Box | null {
  const stack: M[] = [ID];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  let skip = 0;
  for (const [, close, tag, raw, self] of svg.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
    if (tag === 'g') {
      if (close) stack.pop();
      else if (!self) {
        const t = raw!.includes('transform') ? attrs(raw!).transform : undefined;
        stack.push(t ? mul(stack[stack.length - 1]!, transform(t)) : stack[stack.length - 1]!);
      }
      continue;
    }
    if (tag === 'text' && close) {
      skip = 0;
      continue;
    }
    if (close || skip) continue;
    if (tag === 'text') skip = self ? 0 : 1;
    const a = attrs(raw!);
    if (a.class === 'llum' || a['data-llum'] !== undefined || a.fill === 'url(#GLOW)') continue;
    const m = a.transform ? mul(stack[stack.length - 1]!, transform(a.transform)) : stack[stack.length - 1]!;
    for (const [px, py] of shapePoints(tag!, a)) {
      const X = m[0] * px + m[2] * py + m[4];
      const Y = m[1] * px + m[3] * py + m[5];
      if (X < x0) x0 = X;
      if (X > x1) x1 = X;
      if (Y < y0) y0 = Y;
      if (Y > y1) y1 = Y;
    }
  }
  return x0 <= x1 ? { x0, y0, x1, y1 } : null;
}

/** Si dues caixes es toquen, amb un marge `gap` entre elles. */
export const boxesTouch = (a: Box, b: Box, gap = 0) => a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.y0 < b.y1 + gap && b.y0 < a.y1 + gap;

/** Si algun punt (amb el seu radi, o `r`) és a menys de la seva distància d'una caixa. */
export function nearBox(b: Box, pts: readonly { x: number; y: number; r?: number }[], r = 0): boolean {
  for (const p of pts) {
    const d = p.r ?? r;
    if (p.y < b.y0 - d || p.y > b.y1 + d || p.x < b.x0 - d || p.x > b.x1 + d) continue;
    if (boxDist(b, p.x, p.y) < d) return true;
  }
  return false;
}

/** La distància d'un punt a una caixa (0 si és a dins). */
export function boxDist(b: Box, x: number, y: number): number {
  const dx = Math.max(b.x0 - x, 0, x - b.x1);
  const dy = Math.max(b.y0 - y, 0, y - b.y1);
  return Math.hypot(dx, dy);
}

/** Punts seguits al llarg d'un camí SVG (rectes i corbes), per guardar-ne la banda. */
export function pathSamples(d: string, per = 8): [number, number][] {
  const out: [number, number][] = [];
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let cx = 0;
  let cy = 0;
  const cubic = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
    for (let i = 1; i <= per; i++) {
      const t = i / per;
      const u = 1 - t;
      out.push([u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
    }
  };
  let prev = '';
  for (const [, cmd, args] of d.matchAll(/([MmLlHhVvCcSsQqTtZz])([^MmLlHhVvCcSsQqTtZz]*)/g)) {
    const a = nums(args!);
    const rel = cmd === cmd!.toLowerCase();
    const C = cmd!.toUpperCase();
    if (C === 'Z') {
      out.push([sx, sy]);
      x = sx;
      y = sy;
      prev = C;
      continue;
    }
    const step = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2 }[C]!;
    for (let i = 0; i + step <= a.length; i += step) {
      const v = a.slice(i, i + step).map((n, j) => n + (rel ? (C === 'V' ? y : C === 'H' ? x : j % 2 ? y : x) : 0));
      if (C === 'M' || C === 'L') {
        if (C === 'M' && i === 0) {
          sx = v[0]!;
          sy = v[1]!;
        }
        x = v[0]!;
        y = v[1]!;
        out.push([x, y]);
        cx = x;
        cy = y;
      } else if (C === 'H' || C === 'V') {
        if (C === 'H') x = v[0]!;
        else y = v[0]!;
        out.push([x, y]);
        cx = x;
        cy = y;
      } else if (C === 'C' || C === 'S') {
        const [x1, y1] = C === 'C' ? [v[0]!, v[1]!] : prev === 'C' || prev === 'S' ? [2 * x - cx, 2 * y - cy] : [x, y];
        const [x2, y2, x3, y3] = C === 'C' ? [v[2]!, v[3]!, v[4]!, v[5]!] : [v[0]!, v[1]!, v[2]!, v[3]!];
        cubic(x1, y1, x2, y2, x3, y3);
        cx = x2;
        cy = y2;
        x = x3;
        y = y3;
      } else {
        const [qx, qy] = C === 'Q' ? [v[0]!, v[1]!] : prev === 'Q' || prev === 'T' ? [2 * x - cx, 2 * y - cy] : [x, y];
        const [x3, y3] = C === 'Q' ? [v[2]!, v[3]!] : [v[0]!, v[1]!];
        cubic(x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), x3 + (2 / 3) * (qx - x3), y3 + (2 / 3) * (qy - y3), x3, y3);
        cx = qx;
        cy = qy;
        x = x3;
        y = y3;
      }
      prev = C;
    }
  }
  return out;
}

/**
 * Les bandes amples d'un terra (rius, rieres, colades, canals: camins amb un
 * traç de `min` o més i sense farcit), com a punts amb el radi que ocupen.
 */
export function bands(svg: string, min = 20): { x: number; y: number; r: number }[] {
  const out: { x: number; y: number; r: number }[] = [];
  for (const [, d, rest] of svg.matchAll(/<path d="([^"]*)"([^>]*)>/g)) {
    if (!/fill="none"/.test(rest!) || /transform=/.test(rest!)) continue;
    const w = Number(rest!.match(/stroke-width="([\d.]+)"/)?.[1] ?? 0);
    if (w < min) continue;
    for (const [x, y] of pathSamples(d!)) out.push({ x, y, r: w / 2 + 6 });
  }
  return out;
}
