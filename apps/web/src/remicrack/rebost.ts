/**
 * **El rebost de peces del mapa**: el catàleg de peces 3D que creix cada mes.
 *
 * Cada mes, l'agent del dia 9 (`docs/REMICRACK-MES.md`, «El rebost de peces»)
 * hi afegeix peces noves, amb `des` = el mes nou, i totes les anteriors es
 * continuen fent servir. Així els mapes no repeteixen sempre les mateixes
 * peces: la varietat es multiplica cada mes.
 *
 * - **Cada peça té variants** (`R`): colors, mides, quantitats o detalls
 *   diferents, com a mínim tres de ben diferents (ho comprova la prova).
 * - **On encaixa** (`terres`): la peça surt als capítols que treuen objectes
 *   d'alguna d'aquestes terres (`Land.props`).
 * - **Des de quin mes** (`des`): un capítol només fa servir les peces del seu
 *   mes de la història i dels anteriors (`mesDelCapitol`). Així, les peces
 *   noves no canvien els mapes dels mesos que ja s'han jugat.
 * - **Grups**: `cami.ts` ajunta de tant en tant dues peces (una de gran i una
 *   de petita, l'una al costat de l'altra, sense tocar-se). Amb N peces hi ha
 *   N × N parelles, i amb les variants de cadascuna, encara més: cada peça
 *   nova multiplica les combinacions possibles.
 *
 * Estil: el mateix 3D de joguina que `decorat.ts` (les eines són a `EINES`).
 * Res de `Math.random`: tot surt de `R`.
 */
import type { LandId } from './cami';
import { STORY } from './capitols';
import { D, E, EINES, TILE_COLORS, type Rand } from './decorat';

const { toy, om, cir, ell, bee, flowers, petals, bolaP, boles, ou, cil, con, cupula, extr, llosa, bloc, fitxa, traç, glow, dark, light, r1, O } = EINES;

export interface Peca {
  /** Un nom únic (en català, sense espais). */
  id: string;
  /** El mes que l'estrena (`AAAA-MM`): cap capítol d'un mes anterior no la fa servir. */
  des: string;
  /** Les terres on encaixa (d'on el capítol treu els objectes). */
  terres: readonly LandId[];
  /** El dibuix, a (x, y), en 3D de joguina; `R` en tria la variant. */
  draw: (x: number, y: number, R: Rand, variant: number) => string;
  /** Una peça que ja existia (`decorat.ts`) i que ara també surt en altres terres: no compta com a nova. */
  reus?: boolean;
}

/** El primer mes de la història (els capítols 1–10). */
export const MES_INICI = '2026-12';
/** Capítols de la història per mes. */
export const CAPITOLS_PER_MES = 10;
/** Quantes peces noves, com a mínim, ha d'estrenar cada mes (i mai menys que el mes anterior). */
export const PECES_PER_MES = 9;

/** El mes `n` mesos després de `mes` (`AAAA-MM`). */
export function mesMes(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number) as [number, number];
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}

/** El mes de la història d'un capítol (els del mode automàtic, el del darrer mes de la història). */
export function mesDelCapitol(chapter: number): string {
  const c = Math.min(Math.max(1, chapter), STORY.length);
  return mesMes(MES_INICI, Math.floor((c - 1) / CAPITOLS_PER_MES));
}

/** Els mesos de la història, del primer al darrer. */
export function mesosDeLaHistoria(): string[] {
  const n = Math.ceil(STORY.length / CAPITOLS_PER_MES);
  return Array.from({ length: n }, (_, i) => mesMes(MES_INICI, i));
}

const tria = <T>(R: Rand, l: readonly T[]): T => l[Math.floor(R() * l.length)]!;

/* ---------- Les peces ---------- */

export const REBOST: readonly Peca[] = [
  /* ---- Desembre del 2026 ---- */
  {
    id: 'pou',
    des: '2026-12',
    terres: ['prat', 'poble', 'vinya', 'desert', 'ametllers'],
    draw(x, y, R) {
      const by = y + 8;
      const pedra = tria(R, ['#b9b0a2', '#c9a27a', '#9aa1ab', '#d6c7a8']);
      const teula = tria(R, ['#c2410c', '#2563eb', '#15803d', '#7c3aed']);
      const r = 9 + R() * 2;
      let o = om(x + 10, by, r + 6, 4.5) + cil(x, by, r, 9, pedra, `<ellipse cx="${r1(x)}" cy="${r1(by - 9)}" rx="${r1(r * 0.72)}" ry="${r1(r * 0.28)}" fill="#1e3a5f"/>`);
      o += traç(`M${r1(x - r + 2)} ${r1(by - 8)} V${r1(by - 25)} M${r1(x + r - 2)} ${r1(by - 8)} V${r1(by - 25)}`, 1.8, '#7a4a2a');
      if (R() < 0.6) o += traç(`M${r1(x - r + 2)} ${r1(by - 20)} H${r1(x + r - 2)}`, 1.2, '#a0683a') + cil(x + 2, by - 12, 2.6, 4, '#8a5a33');
      return o + con(x, by - 24, r + 4, 9, teula);
    },
  },
  {
    id: 'paller',
    des: '2026-12',
    terres: ['prat', 'vinya', 'poble'],
    draw(x, y, R) {
      const by = y + 8;
      const palla = tria(R, ['#e9c46a', '#d4a72c', '#f1d27a']);
      const n = 1 + Math.floor(R() * 2);
      let o = om(x + 10, by, 14 + n * 6, 4.5);
      for (let i = n - 1; i >= 0; i--) {
        const px = x + (i ? -12 : 0) + (n > 1 ? 6 : 0);
        const py = by - (i ? 4 : 0);
        const s = i ? 0.75 : 1;
        o += cil(px, py, 9 * s, 7 * s, palla) + con(px, py - 7 * s, 9.5 * s, 12 * s, light(palla, 0.08));
        o += traç(`M${r1(px)} ${r1(py - 18 * s)} V${r1(py - 24 * s)}`, 1.2, '#7a4a2a');
      }
      return o;
    },
  },
  {
    id: 'carro',
    des: '2026-12',
    terres: ['prat', 'vinya', 'poble', 'desert', 'ametllers'],
    draw(x, y, R) {
      const by = y + 8;
      const fusta = tria(R, ['#b77d3e', '#9a6a3a', '#c98a45']);
      const roda = (rx: number) => toy(ell(rx, by - 3, 5, 5.4), `<ellipse cx="${r1(rx)}" cy="${r1(by - 3)}" rx="5" ry="5.4" fill="#6b4423"/><ellipse cx="${r1(rx)}" cy="${r1(by - 3)}" rx="3.4" ry="3.8" fill="${fusta}"/><path d="M${r1(rx - 3.4)} ${r1(by - 3)} h6.8 M${r1(rx)} ${r1(by - 6.8)} v7.6" stroke="#6b4423" stroke-width="1"/>${cir(rx, by - 3, 1.1).replace('/>', ' fill="#3a2a1a"/>')}`);
      let o = om(x + 10, by + 1, 20, 4.5);
      o += traç(`M${r1(x + 13)} ${r1(by - 7)} L${r1(x + 24)} ${r1(by - 2)}`, 1.6, '#7a4a2a');
      o += bloc(x, by - 4, 0, 26, 13, 6, fusta, dark(fusta, 0.45), '', () => '', light(fusta, 0.1), 3);
      const carrega = Math.floor(R() * 3);
      if (carrega === 0) o += ou(x, by - 15, 11, 5.5, '#e9c46a');
      else if (carrega === 1) o += cil(x - 6, by - 10, 4, 7, '#8a5a33') + cil(x + 5, by - 10, 4, 7, '#a0683a');
      else o += fitxa(x - 5, by - 9, 0.3, tria(R, ['#e11d48', '#2563eb', '#f59e0b']), 1 + Math.floor(R() * 3)) + fitxa(x + 6, by - 8, -0.2, '#27272a', 1 + Math.floor(R() * 3));
      return o + roda(x - 8) + roda(x + 8);
    },
  },
  {
    id: 'rusc',
    des: '2026-12',
    terres: ['prat', 'bosc', 'vinya', 'ametllers'],
    draw(x, y, R) {
      const by = y + 8;
      const n = 1 + Math.floor(R() * 3);
      const cols = ['#f4d35e', '#ee964b', '#f4f1ea', '#7fb3d5'];
      let o = om(x + 9, by, 13, 4) + cil(x - 5, by, 1.4, 5, '#6b4423') + cil(x + 5, by, 1.4, 5, '#6b4423');
      for (let i = 0; i < n; i++) {
        const c = tria(R, cols);
        o += bloc(x, by - 4, 0.15, 13, 10, 6, c, dark(c, 0.55), '', (_, a) => (i === 0 ? `<rect x="${r1(a / 2 - 2)}" y="3.6" width="4" height="1.6" rx=".8" fill="${O}"/>` : ''), undefined, 5 + i * 6.4);
      }
      o += llosa(x, by - 4, 0.15, 16, 13, 1.8, '#c2410c', '#7c2d12', '', 5 + n * 6.4 + 0.4);
      for (let i = 0; i < 3; i++) {
        const ax = x + 10 + R() * 8;
        const ay = by - 16 - R() * 12;
        o += `<ellipse cx="${r1(ax)}" cy="${r1(ay)}" rx="1.8" ry="1.3" fill="#ffd23f" stroke="${O}" stroke-width=".6"/><path d="M${r1(ax - 0.8)} ${r1(ay - 1.2)} h1.6" stroke="${O}" stroke-width=".6"/>`;
      }
      return o;
    },
  },
  {
    id: 'moli',
    des: '2026-12',
    terres: ['prat', 'poble', 'vinya', 'delta', 'cims', 'ametllers'],
    draw(x, y, R) {
      const by = y + 8;
      const teula = tria(R, ['#c2410c', '#1e3a8a', '#7c2d12', '#15803d']);
      const vela = tria(R, ['#f4f1ea', '#fde68a', '#fecaca']);
      const h = 24 + R() * 6;
      const a0 = R() * Math.PI;
      let o = om(x + 11, by, 15, 4.5) + cil(x, by, 8, h, '#f4ecdc') + con(x, by - h, 9.5, 9, teula);
      o += `<rect x="${r1(x - 2)}" y="${r1(by - 9)}" width="4" height="7" rx="2" fill="#7a4a2a" stroke="${O}" stroke-width=".8"/>`;
      const hx = x;
      const hy = by - h - 2;
      let formes = '';
      let colors = '';
      for (let i = 0; i < 4; i++) {
        const a = a0 + (i * Math.PI) / 2;
        const ex = hx + Math.cos(a) * 16;
        const ey = hy + Math.sin(a) * 16;
        const nx = -Math.sin(a) * 5.5;
        const ny = Math.cos(a) * 5.5;
        const p = `M${r1(hx + Math.cos(a) * 4)} ${r1(hy + Math.sin(a) * 4)} L${r1(ex)} ${r1(ey)} L${r1(ex + nx)} ${r1(ey + ny)} L${r1(hx + Math.cos(a) * 5 + nx)} ${r1(hy + Math.sin(a) * 5 + ny)}Z`;
        formes += `<path d="${p}"/>`;
        colors += `<path d="${p}" fill="${i % 2 ? vela : dark(vela, 0.12)}" stroke="${O}" stroke-width=".8" stroke-linejoin="round"/><path d="M${r1(hx + Math.cos(a) * 7 + nx * 0.5)} ${r1(hy + Math.sin(a) * 7 + ny * 0.5)} L${r1(ex + nx * 0.5)} ${r1(ey + ny * 0.5)}" stroke="${dark(vela, 0.3)}" stroke-width=".6"/>`;
      }
      return o + toy(formes, colors) + bolaP(hx, hy, 2.4, '#6b4423');
    },
  },
  {
    id: 'llenya',
    des: '2026-12',
    terres: ['bosc', 'pirineu', 'cims', 'poble'],
    draw(x, y, R) {
      const by = y + 8;
      const escorca = tria(R, ['#7a4a2a', '#5f3c20', '#8a5a33']);
      const fusta = tria(R, ['#e9c08a', '#f1d3a0', '#d9a86a']);
      const files = R() < 0.5 ? [3, 2, 1] : [2, 1];
      const r = 3.6;
      const L = 18;
      let formes = '';
      let colors = '';
      files.forEach((n, fila) => {
        for (let i = 0; i < n; i++) {
          const lx = x + 6 + (i - (n - 1) / 2) * r * 2.1;
          const ly = by - r - fila * r * 1.8;
          formes += `<rect x="${r1(lx - L)}" y="${r1(ly - r)}" width="${L}" height="${r1(r * 2)}" rx="${r1(r)}"/>${cir(lx, ly, r)}`;
          colors += `<rect x="${r1(lx - L)}" y="${r1(ly - r)}" width="${L}" height="${r1(r * 2)}" rx="${r1(r)}" fill="${escorca}"/><path d="M${r1(lx - L + 3)} ${r1(ly - r * 0.5)} H${r1(lx - 2)}" stroke="${light(escorca, 0.3)}" stroke-width=".9"/><circle cx="${r1(lx)}" cy="${r1(ly)}" r="${r}" fill="${fusta}"/><circle cx="${r1(lx)}" cy="${r1(ly)}" r="${r1(r * 0.5)}" fill="none" stroke="${dark(fusta, 0.25)}" stroke-width=".7"/>`;
        }
      });
      return om(x + 4, by, 20, 4) + toy(formes, colors);
    },
  },
  {
    id: 'font',
    des: '2026-12',
    terres: ['poble', 'desert', 'vinya', 'taula'],
    draw(x, y, R) {
      const by = y + 8;
      const pedra = tria(R, ['#d6c7a8', '#b9b0a2', '#e2c9a0', '#a8b5c4']);
      const aigua = '#5ab0d8';
      const alta = R() < 0.5;
      let o = om(x + 10, by, 18, 5) + cil(x, by, 13, 5, pedra, `<ellipse cx="${r1(x)}" cy="${r1(by - 5)}" rx="10.5" ry="4" fill="${aigua}"/><ellipse cx="${r1(x - 3)}" cy="${r1(by - 5.6)}" rx="3.5" ry="1" fill="#bfeaf7"/>`, 5.4);
      o += cil(x, by - 5, 2, alta ? 13 : 8, pedra);
      const top = by - 5 - (alta ? 13 : 8);
      o += cil(x, top, 5.5, 2.4, pedra, `<ellipse cx="${r1(x)}" cy="${r1(top - 2.4)}" rx="4" ry="1.4" fill="${aigua}"/>`);
      for (const s of [-1, 1]) o += `<path d="M${r1(x)} ${r1(top - 3)} q${s * 6} -5 ${s * 9} ${r1(by - 6 - top + 3)}" stroke="#bfeaf7" stroke-width="1.4" fill="none" opacity=".9"/>`;
      return o;
    },
  },
  {
    id: 'banc',
    des: '2026-12',
    terres: ['poble', 'prat', 'vinya', 'ametllers'],
    draw(x, y, R) {
      const by = y + 8;
      const c = tria(R, ['#15803d', '#b91c1c', '#b77d3e', '#1e3a8a']);
      let o = om(x + 8, by, 16, 4);
      o += cil(x - 9, by, 1.4, 6, '#3a3a3a') + cil(x + 9, by, 1.4, 6, '#3a3a3a');
      // El respatller, darrere (primer), i el seient davant.
      o += cil(x - 9, by - 7, 1.2, 9, '#3a3a3a') + cil(x + 9, by - 7, 1.2, 9, '#3a3a3a');
      o += bloc(x, by - 8, 0, 24, 1.6, 6, c, dark(c, 0.45), '', () => '', light(c, 0.1), 10);
      o += llosa(x, by - 2, 0, 24, 8, 1.8, c, dark(c, 0.35), '', 6);
      if (R() < 0.45) o += boles([[x + 4, by - 14, 3.6], [x + 6.5, by - 18, 2.4]], tria(R, ['#f4a261', '#3a3a3a', '#f4f1ea']));
      return o;
    },
  },
  {
    id: 'rocam',
    des: '2026-12',
    terres: ['bosc', 'cims', 'pirineu', 'volca', 'desert', 'mar', 'illes'],
    draw(x, y, R) {
      const c = tria(R, ['#9aa1ab', '#a8836a', '#6b6f78', '#c9b28a']);
      const molsa = R() < 0.6;
      const n = 2 + Math.floor(R() * 2);
      let o = '';
      const peces = [[0, 0, 1.1], [13, 4, 0.75], [-11, 5, 0.65]].slice(0, n);
      for (const [dx, dy, s] of peces.sort((a, b) => a[1]! - b[1]!)) o += D.rock(x + dx!, y + dy!, s!, c);
      if (molsa) o += `<ellipse cx="${r1(x - 3)}" cy="${r1(y - 4)}" rx="4.5" ry="1.8" fill="#6f9a4a" stroke="${O}" stroke-width=".6"/>`;
      return o;
    },
  },

  /* ---- Peces que ja hi havia, ara també en altres terres (no compten com a noves) ---- */
  { id: 'veler', des: MES_INICI, reus: true, terres: ['illes', 'delta'], draw: (x, y, R) => E.sailboat(x, y, R() * 60 - 30, tria(R, ['#e63946', '#ffd23f', '#ffffff', '#2f6fe4'])) },
  { id: 'dofins', des: MES_INICI, reus: true, terres: ['illes'], draw: (x, y, R) => E.dolphin(x, y, R() * 60 - 30) },
  { id: 'gavines', des: MES_INICI, reus: true, terres: ['illes', 'delta'], draw: (x, y, R) => E.islet(x, y, R, 0.8 + R() * 0.3) + E.gulls(x + 8, y - 20) },
  { id: 'rai', des: MES_INICI, reus: true, terres: ['illes', 'mar'], draw: (x, y, R) => D.raft(x, y, R) },
  { id: 'para-sol', des: MES_INICI, reus: true, terres: ['illes', 'mar'], draw: (x, y, R) => `<ellipse cx="${x}" cy="${y + 6}" rx="20" ry="9" fill="#f3d79b" stroke="${O}" stroke-width="1.2"/>` + D.umbrella(x, y, tria(R, ['#ff5c8a', '#1fb6e8', '#ffd23f']), '#fff') },
  { id: 'palmera', des: MES_INICI, reus: true, terres: ['desert'], draw: (x, y, R) => D.palm(x, y, 0.8 + R() * 0.3) },
  { id: 'tenda', des: MES_INICI, reus: true, terres: ['bosc'], draw: (x, y, R) => D.tent(x, y, tria(R, ['#e63946', '#2f6fe4', '#2a9d4f'])) },
  { id: 'foguera', des: MES_INICI, reus: true, terres: ['bosc', 'cims'], draw: (x, y) => D.fire(x, y) },
  { id: 'cistella', des: MES_INICI, reus: true, terres: ['prat'], draw: (x, y) => D.basket(x, y) },
  { id: 'barrils', des: MES_INICI, reus: true, terres: ['poble'], draw: (x, y) => D.barrel(x, y) },
  { id: 'masia', des: MES_INICI, reus: true, terres: ['prat', 'volca'], draw: (x, y, R) => D.masia(x, y, R() * 30 - 15) },
  { id: 'cabana', des: MES_INICI, reus: true, terres: ['bosc', 'cims'], draw: (x, y, R) => E.cabin(x, y, tria(R, ['#b91c1c', '#1e3a8a', '#7a4a2a'])) },
  { id: 'faig', des: MES_INICI, reus: true, terres: ['bosc', 'volca'], draw: (x, y, R) => E.beech(x, y, 1, Math.floor(R() * 100), false) },
  { id: 'avet-nevat', des: MES_INICI, reus: true, terres: ['cims'], draw: (x, y, R) => E.snowPine(x, y, 0.9 + R() * 0.3) },
  { id: 'ovella', des: MES_INICI, reus: true, terres: ['vinya', 'cims', 'ametllers'], draw: (x, y) => D.sheep(x, y) },
  { id: 'torre-de-daus', des: MES_INICI, reus: true, terres: ['taula'], draw: (x, y, R) => D.diceTower(x, y, R) },
  { id: 'faristol', des: MES_INICI, reus: true, terres: ['taula'], draw: (x, y, R) => D.rack(x, y, R) },
  { id: 'corona', des: MES_INICI, reus: true, terres: ['taula'], draw: (x, y, R) => D.crown(x, y, R() * 30 - 15) },
  { id: 'capsa', des: MES_INICI, reus: true, terres: ['taula'], draw: (x, y, R) => D.box(x, y, R() * 40 - 20) },
  { id: 'fitxa', des: MES_INICI, reus: true, terres: ['taula'], draw: (x, y, R) => D.tile(x, y, R() * 60 - 30, tria(R, TILE_COLORS), 1 + Math.floor(R() * 9)) },
  { id: 'pedres-de-lava', des: MES_INICI, reus: true, terres: ['volca'], draw: (x, y, R) => E.lavaStones(x, y, R) },
  { id: 'agro', des: MES_INICI, reus: true, terres: ['prat'], draw: (x, y) => E.heron(x, y) },

  /* ---- Gener del 2027 ---- */
  {
    id: 'iglu',
    des: '2027-01',
    terres: ['pirineu', 'cims'],
    draw(x, y, R) {
      const by = y + 8;
      const r = 13 + R() * 3;
      let linies = '';
      for (let i = 1; i < 3; i++) linies += `<path d="M${r1(x - r * (1 - i * 0.12))} ${r1(by - i * r * 0.32)} Q${r1(x)} ${r1(by - i * r * 0.32 + 3)} ${r1(x + r * (1 - i * 0.12))} ${r1(by - i * r * 0.32)}" stroke="#a9bfdc" stroke-width=".9" fill="none"/>`;
      let o = om(x + 10, by, r + 6, 4.5, 'rgba(60,80,120,.25)') + cupula(x, by, r, r * 0.95, '#f4f8ff', linies);
      o += toy(`<path d="M${r1(x + 2)} ${r1(by + 1)} v-6 a4.5 4.5 0 0 1 9 0 v6z"/>`, `<path d="M${r1(x + 2)} ${r1(by + 1)} v-6 a4.5 4.5 0 0 1 9 0 v6z" fill="#e8f0fb"/><path d="M${r1(x + 3.8)} ${r1(by + 1)} v-5 a2.7 2.7 0 0 1 5.4 0 v5z" fill="#2b3a5a"/>`);
      if (R() < 0.5) o += traç(`M${r1(x - 4)} ${r1(by - r * 0.9)} v-9`, 1, '#6b4423') + `<path d="M${r1(x - 4)} ${r1(by - r * 0.9 - 9)} l7 2 l-7 2z" fill="${tria(R, ['#e11d48', '#2563eb', '#f59e0b'])}" stroke="${O}" stroke-width=".7"/>`;
      return o + glow(x + 6.5, by - 3, 10);
    },
  },
  {
    id: 'esquis',
    des: '2027-01',
    terres: ['pirineu', 'cims'],
    draw(x, y, R) {
      const by = y + 8;
      const c = tria(R, ['#e11d48', '#2563eb', '#f59e0b', '#16a34a']);
      const b = tria(R, ['#f4f4f5', '#27272a', '#facc15']);
      let o = om(x + 8, by, 15, 4, 'rgba(60,80,120,.25)') + ou(x, by - 2, 13, 4.5, '#f4f8ff');
      o += traç(`M${r1(x - 5)} ${r1(by - 3)} L${r1(x - 1)} ${r1(by - 30)}`, 3.2, c) + traç(`M${r1(x + 3)} ${r1(by - 3)} L${r1(x - 2)} ${r1(by - 30)}`, 3.2, c);
      o += `<path d="M${r1(x - 1.6)} ${r1(by - 28)} q1 -3 2 -3" stroke="${b}" stroke-width="1.4" fill="none"/>`;
      o += traç(`M${r1(x + 9)} ${r1(by - 3)} L${r1(x + 12)} ${r1(by - 24)}`, 1.1, '#52525b') + cir(x + 9.4, by - 6, 2).replace('/>', ` fill="${b}" stroke="${O}" stroke-width=".7"/>`);
      return o;
    },
  },
  {
    id: 'cranc',
    des: '2027-01',
    terres: ['mar', 'illes', 'delta'],
    draw(x, y, R) {
      const by = y + 6;
      const c = tria(R, ['#e63946', '#f77f00', '#c2410c', '#7c3aed']);
      // Sempre damunt d'una platgeta (al mar no hi pot caminar).
      let o = `<path d="M${r1(x - 18)} ${r1(by + 2)} Q${r1(x - 10)} ${r1(by - 8)} ${r1(x + 4)} ${r1(by - 6)} Q${r1(x + 18)} ${r1(by - 5)} ${r1(x + 17)} ${r1(by + 2)} Q${r1(x)} ${r1(by + 7)} ${r1(x - 18)} ${r1(by + 2)}Z" fill="#f3d79b" stroke="${O}" stroke-width="1.2"/>`;
      o += om(x + 4, by + 1, 11, 3);
      let potes = '';
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) potes += `M${r1(x + s * 5)} ${r1(by - 4 + i * 1.6)} l${s * 5} ${r1(2 + i)}`;
      o += traç(potes, 1.2, dark(c, 0.15));
      o += traç(`M${r1(x - 5)} ${r1(by - 6)} l-4 -5 M${r1(x + 5)} ${r1(by - 6)} l4 -5`, 1.4, c);
      o += ou(x, by - 4, 8, 4.6, c) + boles([[x - 10, by - 12, 2.8], [x + 10, by - 12, 2.8]], c);
      o += `<path d="M${r1(x - 2)} ${r1(by - 8)} v-3 M${r1(x + 2)} ${r1(by - 8)} v-3" stroke="${O}" stroke-width="1"/><circle cx="${r1(x - 2)}" cy="${r1(by - 11.6)}" r="1.3" fill="#fff" stroke="${O}" stroke-width=".6"/><circle cx="${r1(x + 2)}" cy="${r1(by - 11.6)}" r="1.3" fill="#fff" stroke="${O}" stroke-width=".6"/>`;
      return o;
    },
  },
  {
    id: 'nansa',
    des: '2027-01',
    terres: ['mar', 'delta', 'illes'],
    draw(x, y, R) {
      const by = y + 7;
      const c = tria(R, ['#c98a45', '#8a5a33', '#d9b26a']);
      const boia = tria(R, ['#e63946', '#f77f00', '#ffd23f']);
      let malla = '';
      for (let i = -2; i <= 2; i++) malla += `<path d="M${r1(x + i * 3.2)} ${r1(by - 1)} V${r1(by - 11)}" stroke="${dark(c, 0.35)}" stroke-width=".7"/>`;
      malla += `<path d="M${r1(x - 8)} ${r1(by - 6)} Q${r1(x)} ${r1(by - 3)} ${r1(x + 8)} ${r1(by - 6)}" stroke="${dark(c, 0.35)}" stroke-width=".7" fill="none"/>`;
      let o = `<ellipse cx="${r1(x)}" cy="${r1(by + 1)}" rx="13" ry="3.5" fill="rgba(255,255,255,.45)"/>` + cil(x, by, 8.5, 11, c, `<ellipse cx="${r1(x)}" cy="${r1(by - 11)}" rx="4" ry="1.6" fill="${O}"/>`, 3.4) + malla;
      if (R() < 0.7) {
        const bx = x + 15 + R() * 4;
        o += `<path d="M${r1(x + 7)} ${r1(by - 9)} Q${r1(bx - 4)} ${r1(by - 16)} ${r1(bx)} ${r1(by - 4)}" stroke="#e9e4dc" stroke-width="1" fill="none"/>` + boles([[bx, by - 3, 3.4]], boia);
      }
      return o;
    },
  },
  {
    id: 'estrella',
    des: '2027-01',
    terres: ['mar', 'illes'],
    draw(x, y, R) {
      const c = tria(R, ['#f97316', '#e11d48', '#a855f7', '#facc15']);
      const n = R() < 0.5 ? 1 : 2;
      const estel = (k: number, f: number) =>
        `<path d="M${Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2 - Math.PI / 2 + f;
          const v = (i % 2 ? 3.6 : 9) * k;
          return `${r1(Math.cos(a) * v)} ${r1(Math.sin(a) * v)}`;
        }).join(' L')}Z"`;
      let o = `<path d="M${r1(x - 20)} ${r1(y + 6)} Q${r1(x - 8)} ${r1(y - 9)} ${r1(x + 10)} ${r1(y - 6)} Q${r1(x + 22)} ${r1(y - 3)} ${r1(x + 18)} ${r1(y + 6)} Q${r1(x)} ${r1(y + 12)} ${r1(x - 20)} ${r1(y + 6)}Z" fill="#f3d79b" stroke="${O}" stroke-width="1.2"/>`;
      for (let i = 0; i < n; i++) {
        const k = i ? 0.7 : 1;
        o += extr(x - 3 + i * 13, y + i * 3, R() * 6, 2.6, estel(k, i * 0.4), c, dark(c, 0.3), `<circle cx="0" cy="0" r="${r1(1.6 * k)}" fill="${light(c, 0.4)}"/>`);
      }
      return o;
    },
  },
  {
    id: 'brases',
    des: '2027-01',
    terres: ['volca'],
    draw(x, y, R) {
      const by = y + 6;
      const c = tria(R, ['#3a3440', '#4a3a36', '#2f2f3a']);
      const foc = tria(R, ['#ff7a1a', '#ff4d2e', '#ffb02e']);
      const s = 0.9 + R() * 0.4;
      const P = (a: number, b: number) => `${r1(x + a * s)} ${r1(by + b * s)}`;
      const d = `M${P(-12, 0)} Q${P(-13, -10)} ${P(-3, -13)} Q${P(9, -14)} ${P(12, -5)} Q${P(13, 1)} ${P(5, 1)}Z`;
      const esquerda = `M${P(-7, -2)} l${r1(4 * s)} ${r1(-4 * s)} l${r1(3 * s)} ${r1(2 * s)} l${r1(4 * s)} ${r1(-5 * s)}`;
      return om(x + 5, by + 0.5, 14 * s, 4) + toy(`<path d="${d}"/>`, `<path d="${d}" fill="${dark(c, 0.2)}"/><path d="M${P(-11, -1)} Q${P(-12, -9)} ${P(-3, -12)} Q${P(7, -13)} ${P(9, -6)}Z" fill="${c}"/><path d="${esquerda}" stroke="${foc}" stroke-width="2" fill="none" stroke-linecap="round"/><path d="${esquerda}" stroke="#ffe08a" stroke-width=".7" fill="none"/>`) + glow(x, by - 6 * s, 16);
    },
  },
  {
    id: 'anecs',
    des: '2027-01',
    terres: ['delta', 'prat', 'illes'],
    draw(x, y, R) {
      const n = 1 + Math.floor(R() * 3);
      let o = '';
      for (let i = 0; i < n; i++) {
        const ax = x - (n - 1) * 8 + i * 16;
        const ay = y + (i % 2) * 4;
        const cos = tria(R, ['#f4f1ea', '#8a6a4a', '#f4f1ea']);
        const cap = cos === '#8a6a4a' ? '#1f7a4a' : '#f4f1ea';
        o += `<ellipse cx="${r1(ax + 1)}" cy="${r1(ay + 2)}" rx="9" ry="2.6" fill="rgba(255,255,255,.45)"/>`;
        o += ou(ax, ay - 2, 7.5, 4.4, cos) + boles([[ax + 5, ay - 8.5, 3.2]], cap);
        o += `<path d="M${r1(ax + 7.6)} ${r1(ay - 9)} l4 1 l-4 1.4z" fill="#f77f00" stroke="${O}" stroke-width=".7" stroke-linejoin="round"/><circle cx="${r1(ax + 6)}" cy="${r1(ay - 9.6)}" r=".8" fill="${O}"/>`;
      }
      return o;
    },
  },
  {
    id: 'fita',
    des: '2027-01',
    terres: ['cims', 'pirineu', 'volca', 'desert'],
    draw(x, y, R) {
      const by = y + 8;
      const c = tria(R, ['#9aa1ab', '#b9a58a', '#7a7f8a']);
      const n = 3 + Math.floor(R() * 3);
      let o = om(x + 8, by, 13, 4);
      let z = 0;
      for (let i = 0; i < n; i++) {
        const rx = 10 - i * 1.4 + R() * 1.5;
        const ry = 3.4 - i * 0.2;
        const dx = (R() - 0.5) * 2.4;
        o += ou(x + dx, by - z - ry, rx, ry, i % 2 ? light(c, 0.12) : c);
        z += ry * 1.55;
      }
      if (R() < 0.4) o += `<ellipse cx="${r1(x)}" cy="${r1(by - z - 1)}" rx="3" ry="1.5" fill="#f4f8ff" stroke="${O}" stroke-width=".6"/>`;
      return o;
    },
  },
  {
    id: 'trineu',
    des: '2027-01',
    terres: ['pirineu', 'cims', 'bosc'],
    draw(x, y, R) {
      const by = y + 7;
      const c = tria(R, ['#b91c1c', '#1e3a8a', '#b77d3e', '#15803d']);
      let o = om(x + 8, by, 17, 4, 'rgba(60,80,120,.25)');
      o += traç(`M${r1(x - 14)} ${r1(by)} H${r1(x + 12)} q4 0 4 -5`, 1.6, '#52525b');
      o += cil(x - 8, by - 1, 1, 4, '#52525b') + cil(x + 8, by - 1, 1, 4, '#52525b');
      o += llosa(x, by - 2, 0, 26, 10, 2.4, c, dark(c, 0.35), '', 6);
      const carrega = Math.floor(R() * 3);
      if (carrega === 0) o += bloc(x - 3, by - 6, 0.2, 9, 8, 7, '#facc15', '#a16207', '', () => '', undefined, 8.5);
      else if (carrega === 1) o += cil(x - 4, by - 9, 4, 6, '#8a5a33') + cil(x + 5, by - 8, 3.4, 5, '#a0683a');
      else o += ou(x, by - 12, 7, 4.5, '#f4f8ff') + bolaP(x + 6, by - 13, 2.4, '#e63946');
      return o;
    },
  },

  /* ---- Febrer del 2027 (les del capítol de més; la segona tanda, amb els capítols 22–25) ---- */
  {
    id: 'espantaocells',
    des: '2027-02',
    terres: ['ametllers', 'prat', 'vinya', 'delta'],
    draw(x, y, R) {
      const by = y + 9;
      const c = tria(R, TILE_COLORS);
      const roba = tria(R, ['#2563eb', '#c2410c', '#15803d', '#9b3fd1']);
      const cap = c === '#27272a' ? '#3f3f46' : c;
      let o = om(x + 8, by, 14, 4) + traç(`M${r1(x)} ${r1(by)} V${r1(by - 24)}`, 2.4, '#8a5a34') + traç(`M${r1(x - 14)} ${r1(by - 19)} H${r1(x + 14)}`, 2.2, '#8a5a34');
      const camisa = `M${r1(x - 12)} ${r1(by - 22)} H${r1(x + 12)} L${r1(x + 11)} ${r1(by - 15.5)} L${r1(x + 6)} ${r1(by - 16)} L${r1(x + 7)} ${r1(by - 6)} H${r1(x - 7)} L${r1(x - 6)} ${r1(by - 16)} L${r1(x - 11)} ${r1(by - 15.5)}Z`;
      o += toy(`<path d="${camisa}"/>`, `<path d="${camisa}" fill="${roba}"/><path d="M${r1(x + 2)} ${r1(by - 21)} L${r1(x + 12)} ${r1(by - 21.5)} L${r1(x + 11)} ${r1(by - 15.5)} L${r1(x + 6)} ${r1(by - 16)} L${r1(x + 7)} ${r1(by - 6)} H${r1(x + 3)}Z" fill="${dark(roba, 0.25)}"/><rect x="${r1(x - 4)}" y="${r1(by - 13)}" width="4.6" height="4.6" fill="#ffd23f" stroke="${O}" stroke-width=".7" transform="rotate(8 ${r1(x)} ${r1(by)})"/>`);
      // El cap és una fitxa amb cara, i el barret de palla.
      o += toy(`<rect x="${r1(x - 6)}" y="${r1(by - 38)}" width="12" height="15" rx="2.6"/>`, `<rect x="${r1(x - 6)}" y="${r1(by - 38)}" width="12" height="15" rx="2.6" fill="${cap}"/><path d="M${r1(x + 3.4)} ${r1(by - 37)} v13" stroke="${dark(cap, 0.3)}" stroke-width="3"/><circle cx="${r1(x - 2.6)}" cy="${r1(by - 31)}" r="1.7" fill="#fff"/><circle cx="${r1(x + 2.4)}" cy="${r1(by - 31)}" r="1.7" fill="#fff"/><circle cx="${r1(x - 2.3)}" cy="${r1(by - 30.8)}" r=".8" fill="${O}"/><circle cx="${r1(x + 2.7)}" cy="${r1(by - 30.8)}" r=".8" fill="${O}"/><path d="M${r1(x - 3)} ${r1(by - 27)} q3 2.6 6 0" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round"/>`);
      o += R() < 0.65 ? ou(x, by - 38, 10, 2.8, '#e8c26a') + cupula(x, by - 39, 6, 6, '#e8c26a', `<path d="M${r1(x - 5.6)} ${r1(by - 39.6)} h11.2" stroke="${roba}" stroke-width="2"/>`) : con(x, by - 37, 7, 13, roba) + bolaP(x, by - 50, 2, '#ffd23f');
      return R() < 0.5 ? o + ou(x + 12, by - 22.5, 3.4, 2.4, '#4a4a55') + `<path d="M${r1(x + 15)} ${r1(by - 23)} l3 .6 l-3 .9z" fill="#f59e0b" stroke="${O}" stroke-width=".5"/>` : o;
    },
  },
  {
    id: 'estenedor',
    des: '2027-02',
    terres: ['ametllers', 'poble', 'prat'],
    draw(x, y, R) {
      const by = y + 9;
      const w = 21 + R() * 4;
      let o = om(x + 6, by + 1, w + 2, 4) + traç(`M${r1(x - w)} ${r1(by)} v-27 M${r1(x + w)} ${r1(by)} v-27`, 2.4, '#8a5a34');
      o += `<path d="M${r1(x - w)} ${r1(by - 25)} Q${r1(x)} ${r1(by - 21)} ${r1(x + w)} ${r1(by - 25)}" stroke="${O}" stroke-width="1.2" fill="none"/>`;
      // Tres peces esteses: una camisa, un mitjó o una fitxa de roba, cada cop en un altre ordre.
      const que = [0, 1, 2].map(() => Math.floor(R() * 4));
      const colors = ['#e11d48', '#2563eb', '#f59e0b', '#9b3fd1', '#16a34a', '#f4f1ea'];
      que.forEach((k, i) => {
        const cx = x + (i - 1) * w * 0.62;
        const cy = by - 22.6 - Math.abs(i - 1) * 0.9;
        const c = tria(R, colors);
        const P = (a: number, b: number) => `${r1(cx + a)} ${r1(cy + b)}`;
        const d = [
          `M${P(-6, 0)} H${r1(cx + 6)} L${P(7, 5)} L${P(4.4, 5.6)} V${r1(cy + 13)} H${r1(cx - 4.4)} V${r1(cy + 5.6)} L${P(-7, 5)}Z`,
          `M${P(-3, 0)} H${r1(cx + 2)} V${r1(cy + 9)} L${P(6, 11)} Q${P(6, 14.4)} ${P(2, 14)} L${P(-3, 12)}Z`,
          `M${P(-5, 0)} H${r1(cx + 5)} V${r1(cy + 14)} H${r1(cx - 5)}Z`,
          `M${P(-5, 0)} H${r1(cx + 5)} L${P(5.6, 14)} H${r1(cx + 1)} L${P(0, 6)} L${P(-1, 14)} H${r1(cx - 5.6)}Z`,
        ][k]!;
        o += toy(`<path d="${d}"/>`, `<path d="${d}" fill="${c}"/><path d="M${P(3.6, 1)} v${k === 1 ? 7 : 11}" stroke="${dark(c, 0.24)}" stroke-width="2.4" opacity=".7"/>${k === 2 ? `<text x="${r1(cx)}" y="${r1(cy + 10.4)}" text-anchor="middle" font-size="9" font-weight="900" font-family="system-ui,sans-serif" fill="${c === '#f4f1ea' ? O : '#fff'}">${1 + Math.floor(R() * 9)}</text>` : ''}<path d="M${P(-3, -1.4)} v3 M${P(3, -1.4)} v3" stroke="#e8c26a" stroke-width="1.5"/>`, 2.4);
      });
      return o;
    },
  },
  {
    id: 'cabas-ametlles',
    des: '2027-02',
    terres: ['ametllers', 'vinya', 'poble'],
    draw(x, y, R) {
      const by = y + 8;
      const c = tria(R, ['#e0bd7a', '#c98a45', '#d9a35c']);
      const cinta = tria(R, ['#e11d48', '#2563eb', '#16a34a']);
      const ametlla = (ax: number, ay: number, g: number) => `<ellipse cx="${r1(ax)}" cy="${r1(ay)}" rx="3" ry="2" fill="#b77d3e" stroke="${O}" stroke-width=".9" transform="rotate(${g} ${r1(ax)} ${r1(ay)})"/><path d="M${r1(ax - 1.6)} ${r1(ay - 0.4)} h2.4" stroke="#e8c28a" stroke-width=".7" transform="rotate(${g} ${r1(ax)} ${r1(ay)})"/>`;
      let o = om(x + 8, by, 15, 4) + `<path d="M${r1(x - 9)} ${r1(by - 12)} Q${r1(x)} ${r1(by - 29)} ${r1(x + 9)} ${r1(by - 12)}" stroke="${O}" stroke-width="4" fill="none"/><path d="M${r1(x - 9)} ${r1(by - 12)} Q${r1(x)} ${r1(by - 29)} ${r1(x + 9)} ${r1(by - 12)}" stroke="${c}" stroke-width="2" fill="none"/>`;
      o += cil(x, by - 1, 10.5, 11, c, `<ellipse cx="${r1(x)}" cy="${r1(by - 12)}" rx="8.4" ry="3.2" fill="#6b4423"/>`);
      o += `<path d="M${r1(x - 10)} ${r1(by - 5)} Q${r1(x)} ${r1(by - 0.6)} ${r1(x + 10)} ${r1(by - 5)}" stroke="${cinta}" stroke-width="2.4" fill="none"/><path d="M${r1(x - 7)} ${r1(by - 9)} l2 6 M${r1(x - 2)} ${r1(by - 8)} l2 7 M${r1(x + 4)} ${r1(by - 8)} l1.6 6" stroke="${dark(c, 0.3)}" stroke-width=".8"/>`;
      for (let i = 0; i < 5; i++) o += ametlla(x - 5.6 + i * 2.8, by - 13.6 - (i % 2) * 1.8, i * 40);
      const n = 1 + Math.floor(R() * 4);
      for (let i = 0; i < n; i++) o += ametlla(x + 14 + (i % 2) * 6, by - 1 + i * 2.2 - 2, i * 55 + 10);
      return R() < 0.5 ? o + flowers([[x - 8, by - 13], [x - 11, by - 9]], 1.7, '#d6336c') : o;
    },
  },
  {
    id: 'estel-de-paper',
    des: '2027-02',
    terres: ['ametllers', 'prat', 'illes', 'mar'],
    draw(x, y, R) {
      const [c1, c2] = tria(R, [['#e11d48', '#ffd23f'], ['#2563eb', '#ffffff'], ['#f59e0b', '#9b3fd1'], ['#16a34a', '#ffd23f']] as const);
      const s = 0.95 + R() * 0.2;
      const g = -22 + R() * 44;
      const cy = y - 22;
      const cua = `M${r1(x)} ${r1(cy + 17 * s)} q8 6 1 12 t3 12`;
      // Vola a mitja alçada: l'ombra queda a terra, lluny de l'estel.
      let o = om(x + 6, y + 12, 10, 3, 'rgba(0,0,0,.16)') + `<path d="${cua}" stroke="${O}" stroke-width="1.4" fill="none"/>`;
      for (let i = 0; i < 3; i++) {
        const [lx, ly] = [x + [4.4, 3.4, 1.2][i]!, cy + 17 * s + [5, 11.4, 17][i]!];
        o += `<path d="M${r1(lx)} ${r1(ly)} l-4.6 -2 v4z M${r1(lx)} ${r1(ly)} l4.6 -2 v4z" fill="${i % 2 ? c1 : c2}" stroke="${O}" stroke-width=".8" stroke-linejoin="round"/>`;
      }
      const P = (a: number, b: number) => `${r1(x + a * s)} ${r1(cy + b * s)}`;
      const cos = `M${P(0, -17)} L${P(12, -3)} L${P(0, 17)} L${P(-12, -3)}Z`;
      const cara = R() < 0.5 ? `<circle cx="${r1(x - 3 * s)}" cy="${r1(cy - 4 * s)}" r="1.4" fill="${O}"/><circle cx="${r1(x + 3 * s)}" cy="${r1(cy - 4 * s)}" r="1.4" fill="${O}"/><path d="M${P(-3, 0)} q3 3 6 0" stroke="${O}" stroke-width="1.2" fill="none" stroke-linecap="round"/>` : '';
      return o + `<g transform="rotate(${r1(g)} ${r1(x)} ${r1(cy + 17 * s)})">${toy(`<path d="${cos}"/>`, `<path d="${cos}" fill="${c1}"/><path d="M${P(0, -17)} L${P(12, -3)} L${P(0, -3)}Z M${P(0, -3)} L${P(0, 17)} L${P(-12, -3)}Z" fill="${c2}"/><path d="M${P(0, -17)} V${r1(cy + 17 * s)} M${P(-12, -3)} H${r1(x + 12 * s)}" stroke="${O}" stroke-width=".9"/>${cara}`)}</g>`;
    },
  },
  {
    id: 'regadora',
    des: '2027-02',
    terres: ['ametllers', 'prat', 'poble'],
    draw(x, y, R) {
      const by = y + 8;
      const c = tria(R, ['#3aa6a0', '#e4572e', '#f0b429', '#5b8def']);
      const cap = R() < 0.5 ? 1 : -1;
      let o = om(x + 8, by, 16, 4);
      o += traç(`M${r1(x + cap * 7)} ${r1(by - 5)} L${r1(x + cap * 17)} ${r1(by - 14)}`, 3, c) + ou(x + cap * 18, by - 15, 3.4, 2.6, light(c, 0.25));
      o += `<path d="M${r1(x - cap * 7)} ${r1(by - 13)} Q${r1(x - cap * 17)} ${r1(by - 12)} ${r1(x - cap * 8)} ${r1(by - 3)}" stroke="${O}" stroke-width="4" fill="none"/><path d="M${r1(x - cap * 7)} ${r1(by - 13)} Q${r1(x - cap * 17)} ${r1(by - 12)} ${r1(x - cap * 8)} ${r1(by - 3)}" stroke="${dark(c, 0.15)}" stroke-width="2" fill="none"/>`;
      o += cil(x, by - 1, 8.4, 13, c, `<ellipse cx="${r1(x)}" cy="${r1(by - 14)}" rx="6" ry="2.3" fill="#2f8fb5"/>`);
      o += `<path d="M${r1(x - 7.6)} ${r1(by - 6)} Q${r1(x)} ${r1(by - 2.4)} ${r1(x + 7.6)} ${r1(by - 6)}" stroke="#fff" stroke-width="1.4" fill="none" opacity=".6"/>`;
      // El que rega: un brot, una tulipa o un test amb una flor.
      const tx = x + cap * 21;
      const flor = Math.floor(R() * 3);
      o += traç(`M${r1(tx)} ${r1(by + 1)} v-6 M${r1(tx)} ${r1(by - 2)} q3 0 4 -3 M${r1(tx)} ${r1(by - 1)} q-3 0 -4 -3`, 1.5, '#3f9a3a');
      if (flor === 1) o += boles([[tx, by - 7, 2.8]], '#e11d48');
      if (flor === 2) o += flowers([[tx, by - 7]], 2.2, '#f59e0b');
      return o;
    },
  },
  {
    id: 'menjadora',
    des: '2027-02',
    terres: ['ametllers', 'bosc', 'prat'],
    draw(x, y, R) {
      const by = y + 9;
      const t = tria(R, ['#c2410c', '#2563eb', '#15803d', '#9b3fd1']);
      let o = om(x + 7, by, 12, 3.6) + cil(x, by, 1.5, 20, '#8a5a34') + llosa(x, by - 14, 0, 25, 16, 2, '#e0bd7a', '#a9713c', `<ellipse cx="2" cy="1" rx="6" ry="3.6" fill="#b77d3e"/>`, 6);
      o += cil(x - 8, by - 20, 0.9, 10, '#8a5a34') + cil(x + 8, by - 20, 0.9, 10, '#8a5a34');
      const teulat = `M${r1(x - 15)} ${r1(by - 28)} L${r1(x)} ${r1(by - 40)} L${r1(x + 15)} ${r1(by - 28)} L${r1(x)} ${r1(by - 25)}Z`;
      const ocell = (ox: number, oy: number, c: string, s: number) =>
        ou(ox, oy, 4, 3, c) + boles([[ox + s * 3, oy - 3.4, 2.4]], c) + `<path d="M${r1(ox + s * 5)} ${r1(oy - 3.8)} l${s * 2.6} .7 l${-s * 2.6} 1z" fill="#f59e0b" stroke="${O}" stroke-width=".5"/><circle cx="${r1(ox + s * 3.6)}" cy="${r1(oy - 4)}" r=".7" fill="${O}"/><ellipse cx="${r1(ox + s)}" cy="${r1(oy + 0.8)}" rx="2" ry="1.3" fill="#fff" opacity=".75"/>`;
      const quants = Math.floor(R() * 3);
      const colors = ['#38a3d1', '#e4572e', '#f0b429'];
      if (quants > 0) o += ocell(x - 3, by - 21.4, tria(R, colors), 1);
      o += toy(`<path d="${teulat}"/>`, `<path d="${teulat}" fill="${t}"/><path d="M${r1(x)} ${r1(by - 40)} L${r1(x + 15)} ${r1(by - 28)} L${r1(x)} ${r1(by - 25)}Z" fill="${dark(t, 0.25)}"/><path d="M${r1(x - 10)} ${r1(by - 29)} L${r1(x - 1)} ${r1(by - 37)}" stroke="#fff" stroke-width="1.3" opacity=".5" stroke-linecap="round"/>`);
      if (quants > 1) o += ocell(x + 1, by - 42, tria(R, colors), -1);
      return o;
    },
  },
  {
    id: 'conills',
    des: '2027-02',
    terres: ['ametllers', 'prat', 'bosc'],
    draw(x, y, R) {
      const n = 1 + Math.floor(R() * 2);
      let o = '';
      for (let i = 0; i < n; i++) {
        const c = tria(R, ['#b08968', '#f4f1ea', '#8d8a94', '#d8b48a']);
        const s = i ? 0.8 : 1;
        const cap = i ? -1 : 1;
        const cx = x - (n - 1) * 9 + i * 20;
        const by = y + 8 + i * 2;
        const orella = (dx: number, g: number) => {
          const [ex, ey] = [cx + cap * dx * s, by - 19 * s];
          return `<g transform="rotate(${cap * g} ${r1(ex)} ${r1(ey + 5 * s)})">${ou(ex, ey, 1.9 * s, 5.4 * s, c)}<ellipse cx="${r1(ex)}" cy="${r1(ey + 0.6)}" rx="${r1(0.9 * s)}" ry="${r1(3.4 * s)}" fill="#f3a3bf"/></g>`;
        };
        o += om(cx + 4, by, 10 * s, 3 * s) + boles([[cx - cap * 8 * s, by - 5 * s, 2.6 * s]], '#ffffff') + ou(cx - cap * 1.5 * s, by - 5 * s, 7.4 * s, 5 * s, c) + orella(3.4, -14) + orella(6.4, 10) + boles([[cx + cap * 5 * s, by - 10.4 * s, 4.4 * s]], c);
        o += `<circle cx="${r1(cx + cap * 6.4 * s)}" cy="${r1(by - 11 * s)}" r="${r1(0.9 * s)}" fill="${O}"/><circle cx="${r1(cx + cap * 9 * s)}" cy="${r1(by - 9.6 * s)}" r="${r1(0.9 * s)}" fill="#e0557f"/>`;
      }
      // De vegades, amb una pastanaga al davant.
      if (n === 1 && R() < 0.6) o += con(x + 17, y + 11, 2.2, 8, '#f77f00') + traç(`M${r1(x + 17)} ${r1(y + 12)} l-2 3 M${r1(x + 17)} ${r1(y + 12)} l2 3`, 1.1, '#3f9a3a');
      return o;
    },
  },
  {
    id: 'carreto',
    des: '2027-02',
    terres: ['ametllers', 'vinya', 'prat'],
    draw(x, y, R) {
      const by = y + 8;
      const c = tria(R, ['#e4572e', '#2f9e8f', '#f0b429', '#5b6ee1']);
      const que = Math.floor(R() * 3);
      let o = om(x + 6, by, 19, 4.4) + traç(`M${r1(x + 8)} ${r1(by - 8)} L${r1(x + 22)} ${r1(by - 13)} M${r1(x + 7)} ${r1(by - 6)} v6`, 2.2, '#8a5a34');
      // La càrrega: terra amb una pala, fitxes o pètals.
      if (que === 0) o += ou(x - 1, by - 14, 10, 5, '#7a5230') + traç(`M${r1(x + 3)} ${r1(by - 15)} L${r1(x + 9)} ${r1(by - 31)}`, 1.8, '#c98a45') + traç(`M${r1(x + 6.6)} ${r1(by - 32)} h5`, 1.8, '#c98a45');
      else if (que === 1) o += fitxa(x - 5, by - 14, 0.3, tria(R, TILE_COLORS), 1 + Math.floor(R() * 9)) + fitxa(x + 4, by - 16, -0.4, tria(R, TILE_COLORS), 1 + Math.floor(R() * 9));
      else o += boles([[x - 7, by - 13, 4.6, '#f9bfd3'], [x, by - 15.4, 5.4, '#fdeef3'], [x + 6.6, by - 13, 4.4, '#f3a3bf']], '#f9bfd3') + flowers([[x - 4, by - 16], [x + 4, by - 17]], 1.7, '#d6336c');
      const caixa = `M${r1(x - 14)} ${r1(by - 15)} H${r1(x + 12)} L${r1(x + 7)} ${r1(by - 4)} H${r1(x - 7)}Z`;
      o += toy(`<path d="${caixa}"/>`, `<path d="${caixa}" fill="${c}"/><path d="M${r1(x + 12)} ${r1(by - 15)} L${r1(x + 7)} ${r1(by - 4)} H${r1(x + 1)} L${r1(x + 4)} ${r1(by - 15)}Z" fill="${dark(c, 0.24)}"/><path d="M${r1(x - 12)} ${r1(by - 13.4)} H${r1(x + 10)}" stroke="#fff" stroke-width="1.5" opacity=".5"/>`);
      return o + toy(cir(x - 11, by - 3, 4.6), `<circle cx="${r1(x - 11)}" cy="${r1(by - 3)}" r="4.6" fill="#3a3440"/><circle cx="${r1(x - 11)}" cy="${r1(by - 3)}" r="2.2" fill="#e8e2d0"/>`);
    },
  },
  {
    id: 'senyal',
    des: '2027-02',
    terres: ['ametllers', 'prat', 'bosc', 'pirineu', 'volca', 'desert'],
    draw(x, y, R) {
      const by = y + 9;
      const n = 2 + Math.floor(R() * 2);
      const fusta = tria(R, ['#c98a45', '#a9713c', '#e0bd7a']);
      let o = om(x + 6, by, 11, 3.6) + cil(x, by, 1.9, 30, '#8a5a34');
      for (let i = 0; i < n; i++) {
        const s = (i + Math.floor(R() * 2)) % 2 ? 1 : -1;
        const cy = by - 27 + i * 7.6;
        const l = 14 + R() * 4;
        const d = `M${r1(x - s * 6)} ${r1(cy - 3)} H${r1(x + s * l)} L${r1(x + s * (l + 4))} ${r1(cy)} L${r1(x + s * l)} ${r1(cy + 3)} H${r1(x - s * 6)}Z`;
        const c = i === 0 ? tria(R, TILE_COLORS) : fusta;
        o += toy(`<path d="${d}"/>`, `<path d="${d}" fill="${c}"/><path d="M${r1(x - s * 5)} ${r1(cy + 2)} H${r1(x + s * l)}" stroke="${dark(c, 0.28)}" stroke-width="1.6"/>`, 2.4) + `<text x="${r1(x + s * 5)}" y="${r1(cy + 2.1)}" text-anchor="middle" font-size="6" font-weight="900" font-family="system-ui,sans-serif" fill="${i === 0 ? '#fff' : O}">${1 + Math.floor(R() * 9)}</text>`;
      }
      if (R() < 0.4) o += bee(x + 13, by - 38) + bee(x - 12, by - 36);
      return o + `<path d="${petals(x, by + 2, 11, 3, 5, Math.floor(R() * 90), 0.9)}" fill="#fbd0de" stroke="#d98aa8" stroke-width=".4"/>`;
    },
  },
];

/** Una peça pel seu nom, per posar-la a mà en una escena (`c.rebost`). */
export function pecaDelRebost(id: string): Peca {
  const p = REBOST.find((q) => q.id === id);
  if (!p) throw new Error(`No hi ha cap peça «${id}» al rebost.`);
  return p;
}

/** El mes (`AAAA-MM`) d'una data, segons el rellotge del jugador. */
export function mesDeLaData(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Les peces del rebost que pot fer servir un capítol: les de les seves terres.
 * Al mapa del joc, `mes` és el mes d'avui: tots els capítols, també els primers,
 * fan servir les peces fins al mes d'avui (i cap de més endavant). Així qui
 * comença a jugar veu les novetats de cada actualització, i ningú no veu les
 * d'un mes que encara no ha començat. Sense `mes` (l'àlbum de postals i les
 * proves), les del mes del capítol a la història i d'abans.
 */
export function pecesDelCapitol(chapter: number, terres: readonly LandId[], mes?: string): Peca[] {
  const fins = mes ?? mesDelCapitol(chapter);
  return REBOST.filter((p) => p.des <= fins && p.terres.some((t) => terres.includes(t)));
}
