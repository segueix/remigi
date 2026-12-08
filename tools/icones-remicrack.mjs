/*
 * Genera les icones de l'app RemiCrack i la imatge per compartir-la.
 *
 * Tot surt d'un sol dibuix en SVG (una explosió groga darrere de tres fitxes
 * del 5 i un dau, sobre lila), que es pinta amb el Chromium de Playwright:
 *
 *   node tools/icones-remicrack.mjs
 *
 * Si el Playwright del projecte no troba el navegador, indica'l amb
 * `CHROMIUM_PATH=/camí/al/chromium`.
 *
 * Escriu a `apps/web/public/remicrack/` (icones i `icona.svg`) i a
 * `apps/web/public/compartir/remicrack-v2.jpg` (la del botó «Comparteix» del camí
 * i l'enllaç: el logo i «Comença el teu camí · 5 nivells nous cada dia»).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = resolve(ROOT, 'apps/web/public');
const OUT = resolve(PUBLIC, 'remicrack');

/* ---------- Peces del dibuix ---------- */

const TILE = {
  red: ['#f2546d', '#d0153b', '#9f1239'],
  blue: ['#5b9bff', '#1d4ed8', '#1e3a8a'],
  orange: ['#fcd34d', '#e39b0b', '#a16207'],
};

/** Les formes de cada color (les mateixes que a les fitxes del joc), en una caixa de 10×10. */
const SHAPE = {
  red: '<polygon points="5,0.8 9.5,9 0.5,9"/>',
  blue: '<circle cx="5" cy="5" r="4.3"/>',
  orange: '<polygon points="5,0.2 9.8,5 5,9.8 0.2,5"/>',
};

function defs() {
  const tiles = Object.entries(TILE)
    .map(
      ([color, [a, b, c]]) => `
    <radialGradient id="t-${color}" cx="35%" cy="28%" r="80%">
      <stop offset="0" stop-color="${a}"/><stop offset="0.6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/>
    </radialGradient>`,
    )
    .join('');
  return `
  <defs>
    <radialGradient id="fons" cx="50%" cy="44%" r="70%">
      <stop offset="0" stop-color="#c026d3"/>
      <stop offset="0.38" stop-color="#7c3aed"/>
      <stop offset="1" stop-color="#2e1065"/>
    </radialGradient>
    <radialGradient id="esclat" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#fffbeb"/>
      <stop offset="0.35" stop-color="#fde047"/>
      <stop offset="1" stop-color="#f97316"/>
    </radialGradient>
    <radialGradient id="dau" cx="30%" cy="25%" r="85%">
      <stop offset="0" stop-color="#ffffff"/><stop offset="0.6" stop-color="#f3efff"/><stop offset="1" stop-color="#ddd3fa"/>
    </radialGradient>
    <radialGradient id="punt" cx="35%" cy="35%" r="70%">
      <stop offset="0" stop-color="#a78bfa"/><stop offset="1" stop-color="#6d28d9"/>
    </radialGradient>
    <filter id="ombra" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="10" stdDeviation="9" flood-color="#1e0538" flood-opacity="0.55"/>
    </filter>
    <filter id="brill" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="14"/>
    </filter>${tiles}
  </defs>`;
}

/** Raigs del sol de fons, des de (cx, cy). */
function rays(cx, cy, count, length, opacity) {
  const out = [];
  for (let i = 0; i < count; i += 2) {
    const a1 = (i / count) * Math.PI * 2;
    const a2 = ((i + 1) / count) * Math.PI * 2;
    const p = (a) => `${(cx + Math.cos(a) * length).toFixed(1)},${(cy + Math.sin(a) * length).toFixed(1)}`;
    out.push(`<polygon points="${cx},${cy} ${p(a1)} ${p(a2)}"/>`);
  }
  return `<g fill="#fff" opacity="${opacity}">${out.join('')}</g>`;
}

/** Estrella de n puntes (l'esclat). */
function star(cx, cy, points, outer, inner, rotation = 0) {
  const out = [];
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outer : inner * (i % 4 === 1 ? 1 : 0.82);
    const a = rotation + (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    out.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return out.join(' ');
}

/** Espurna de quatre puntes. */
function sparkle(x, y, size, color = '#fff') {
  const s = size;
  const w = size * 0.22;
  return `<path d="M${x} ${y - s} Q${x + w} ${y - w} ${x + s} ${y} Q${x + w} ${y + w} ${x} ${y + s} Q${x - w} ${y + w} ${x - s} ${y} Q${x - w} ${y - w} ${x} ${y - s}Z" fill="${color}"/>`;
}

/** Una fitxa del joc (costat `s`): fons de color amb relleu, 5 blanc i la forma a la cantonada. */
function tile(x, y, s, color, value = '5') {
  const r = s * 0.17;
  const stroke = color === 'orange' ? `stroke="#5b3a00" stroke-width="${s * 0.035}" paint-order="stroke"` : '';
  return `
    <g transform="translate(${x} ${y})">
      <rect width="${s}" height="${s}" rx="${r}" fill="url(#t-${color})"/>
      <rect x="${s * 0.04}" y="${s * 0.03}" width="${s * 0.92}" height="${s * 0.45}" rx="${r * 0.8}" fill="#fff" opacity="0.13"/>
      <rect y="${s * 0.86}" width="${s}" height="${s * 0.14}" rx="${r * 0.6}" fill="#000" opacity="0.18"/>
      <g transform="translate(${s * 0.75} ${s * 0.07}) scale(${s * 0.018})" fill="#fff" opacity="0.92">${SHAPE[color]}</g>
      <text x="${s * 0.46}" y="${s * 0.74}" text-anchor="middle" font-family="Inter, 'DejaVu Sans', sans-serif" font-weight="900" font-size="${s * 0.62}" fill="#fff" ${stroke}>${value}</text>
    </g>`;
}

/** Un dau blanc amb cinc punts liles. */
function die(x, y, s) {
  const dots = [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.5, 0.5],
    [0.27, 0.73],
    [0.73, 0.73],
  ];
  return `
    <g transform="translate(${x} ${y})">
      <rect width="${s}" height="${s}" rx="${s * 0.19}" fill="url(#dau)" stroke="#a78bfa" stroke-width="${s * 0.04}"/>
      ${dots.map(([dx, dy]) => `<circle cx="${s * dx}" cy="${s * dy}" r="${s * 0.1}" fill="url(#punt)"/>`).join('')}
    </g>`;
}

/**
 * La icona (512×512). `rounded`: amb les cantonades arrodonides (icona normal);
 * sense, el fons ocupa tot el quadrat i el dibuix es queda dins de la zona
 * segura del 80 % (icona «maskable», que el mòbil retalla a la seva forma).
 */
function iconSvg({ rounded = true, scale = 1 } = {}) {
  const c = 256;
  const s = 132;
  const g = 16;
  const block = s * 2 + g;
  const x0 = c - block / 2;
  const y0 = c - block / 2 + 6;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${defs()}
  ${rounded ? '<clipPath id="retall"><rect width="512" height="512" rx="112"/></clipPath>' : ''}
  <g ${rounded ? 'clip-path="url(#retall)"' : ''}>
    <rect width="512" height="512" fill="url(#fons)"/>
    ${rays(c, c, 28, 520, 0.07)}
    <g transform="translate(${c} ${c}) scale(${scale}) translate(${-c} ${-c})">
      <circle cx="${c}" cy="${c}" r="170" fill="#fde047" opacity="0.55" filter="url(#brill)"/>
      <polygon points="${star(c, c, 12, 232, 132, 0.12)}" fill="url(#esclat)" stroke="#fff7d6" stroke-width="6" stroke-linejoin="round"/>
      <g filter="url(#ombra)" transform="rotate(-9 ${c} ${c})">
        ${tile(x0, y0, s, 'red')}
        ${tile(x0 + s + g, y0, s, 'blue')}
        ${tile(x0, y0 + s + g, s, 'orange')}
        <g transform="rotate(14 ${x0 + s * 1.5 + g} ${y0 + s * 1.5 + g})">${die(x0 + s + g + 8, y0 + s + g + 8, s - 16)}</g>
      </g>
      ${sparkle(118, 104, 30)}
      ${sparkle(408, 128, 22, '#fef08a')}
      ${sparkle(410, 400, 30)}
      ${sparkle(96, 396, 18, '#fef08a')}
    </g>
  </g>
</svg>`;
}

/** La imatge per compartir l'enllaç (1200×630): el nom a l'esquerra i la icona a la dreta. */
function shareHtml() {
  const letters = [...'RemiCrack']
    .map((ch, i) => {
      const rot = (i - 4) * 1.5 + (((i * 2) % 3) - 1) * 5;
      const dy = (((i * 7) % 3) - 1) * 3;
      return `<span style="transform: rotate(${rot}deg) translateY(${dy}px)${i >= 4 ? '; font-size: 1.12em' : ''}">${ch}</span>`;
    })
    .join('');
  return `<!doctype html><html><head><style>
    html, body { margin: 0; }
    body {
      width: 1200px; height: 630px; overflow: hidden; display: flex; align-items: center; gap: 30px;
      box-sizing: border-box; padding: 0 70px;
      font-family: Inter, sans-serif; color: #fff;
      background:
        radial-gradient(circle at 78% 50%, #c026d3 0%, transparent 45%),
        radial-gradient(circle at 20% 110%, #4c1d95 0%, transparent 60%),
        linear-gradient(135deg, #2e1065, #6d28d9 60%, #3b0764);
    }
    .text { flex: 1; }
    .logo { display: flex; font-size: 118px; font-weight: 900; line-height: 1; }
    .logo span {
      display: inline-block;
      -webkit-text-stroke: 4px #3b0764; paint-order: stroke fill;
      text-shadow: 0 4px 0 #7c3aed, 0 8px 0 #5b21b6, 0 12px 0 #3b0764, 0 18px 24px rgb(0 0 0 / 0.5);
    }
    p { margin: 40px 0 0; font-size: 38px; font-weight: 700; line-height: 1.3; color: #f3e8ff; max-width: 620px; }
    p b { color: #fde047; }
    p.crida { margin-top: 44px; font-size: 54px; font-weight: 900; color: #fff; text-shadow: 0 3px 0 #5b21b6; }
    p.crida + p { margin-top: 14px; }
    .peu { margin-top: 26px; font-size: 26px; font-weight: 600; color: #d8b4fe; }
    svg { width: 430px; height: 430px; flex: none; filter: drop-shadow(0 20px 30px rgb(0 0 0 / 0.45)); }
  </style></head><body>
    <div class="text">
      <div class="logo">${letters}</div>
      <p class="crida">Comença el teu camí</p>
      <p><b>5 nivells nous</b> cada dia: fes <b>trios</b> i <b>escales</b> i encadena <b>explosions</b>.</p>
      <div class="peu">Gratis, en català · eltauler.cat</div>
    </div>
    ${iconSvg()}
  </body></html>`;
}

/* ---------- Sortida ---------- */

mkdirSync(OUT, { recursive: true });
writeFileSync(resolve(OUT, 'icona.svg'), iconSvg());

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const page = await browser.newPage({ deviceScaleFactor: 1 });

async function png(svg, size, file) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<!doctype html><html><body style="margin:0;background:transparent">${svg.replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body></html>`,
  );
  await page.screenshot({ path: resolve(OUT, file), omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}

await png(iconSvg(), 512, 'icona-512.png');
await png(iconSvg(), 192, 'icona-192.png');
await png(iconSvg({ rounded: false, scale: 0.82 }), 512, 'icona-maskable-512.png');
await png(iconSvg({ rounded: false, scale: 0.82 }), 192, 'icona-maskable-192.png');
// A l'iPhone, la pantalla d'inici arrodoneix les cantonades ella mateixa: el fons ha d'arribar a les vores.
await png(iconSvg({ rounded: false, scale: 0.9 }), 180, 'apple-touch-icon.png');

mkdirSync(resolve(PUBLIC, 'compartir'), { recursive: true });
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(shareHtml());
await page.screenshot({ path: resolve(PUBLIC, 'compartir/remicrack-v2.jpg'), type: 'jpeg', quality: 88 });

await browser.close();
console.log('Icones del RemiCrack generades a', OUT);
