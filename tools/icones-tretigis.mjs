/*
 * Genera les icones del Tretigis (pestanya del navegador, cercadors i
 * pantalla d'inici), amb l'estil de la seva imatge per compartir: un tauler
 * blau marí on cau una fitxa i, a baix, una escala de tres fitxes.
 *
 *   node tools/icones-tretigis.mjs
 *
 * Si el Playwright del projecte no troba el navegador, indica'l amb
 * `CHROMIUM_PATH=/camí/al/chromium`.
 *
 * Escriu a `apps/web/public/tretigis/` (`icona.svg`, PNG de 192 i 512 i
 * `apple-touch-icon.png`).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'apps/web/public/tretigis');

/** Els colors de les fitxes de la imatge del Tretigis: fons pastís, número fosc i la marca de sota. */
const TILE = {
  crema: ['#fbeccb', '#f3d9a4', '#5b3a1a'],
  vermell: ['#f6b9ab', '#e9937f', '#7f1d1d'],
  groc: ['#f8dc85', '#efc354', '#5b3a00'],
  blau: ['#cbd8ff', '#a7bdfb', '#1e3a8a'],
};

function tile(x, y, s, color, value) {
  const [a, b, ink] = TILE[color];
  const id = `g-${color}`;
  return `
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
    <g transform="translate(${x} ${y})">
      <rect y="${s * 0.05}" width="${s}" height="${s}" rx="${s * 0.16}" fill="#000" opacity="0.35"/>
      <rect width="${s}" height="${s}" rx="${s * 0.16}" fill="url(#${id})"/>
      <text x="${s / 2}" y="${s * 0.66}" text-anchor="middle" font-family="'DejaVu Serif', Georgia, serif" font-weight="700" font-size="${s * 0.56}" fill="${ink}">${value}</text>
      <circle cx="${s / 2}" cy="${s * 0.83}" r="${s * 0.05}" fill="${ink}"/>
    </g>`;
}

/** Una casella buida del tauler (`on`: la columna per on cau la fitxa, amb la fletxa). */
function cell(x, y, s, on = false) {
  const arrow = on
    ? `<path d="M${x + s * 0.36} ${y + s * 0.42} L${x + s / 2} ${y + s * 0.58} L${x + s * 0.64} ${y + s * 0.42}" fill="none" stroke="#a5b8f0" stroke-width="${s * 0.07}" stroke-linecap="round" stroke-linejoin="round"/>`
    : '';
  return `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.14}" fill="${on ? '#2a4374' : '#1d2b4b'}"/>${arrow}`;
}

/**
 * La icona (512×512). `rounded`: amb les cantonades arrodonides (icona
 * normal); sense, el fons ocupa tot el quadrat (la de l'iPhone, que arrodoneix
 * les cantonades ella mateixa).
 */
function iconSvg({ rounded = true, scale = 1 } = {}) {
  const c = 256;
  const s = 104;
  const g = 14;
  const cols = 3;
  const rows = 3;
  const w = cols * s + (cols - 1) * g;
  const h = rows * s + (rows - 1) * g;
  const x0 = c - w / 2;
  const y0 = c - h / 2;
  const at = (col, row) => [x0 + col * (s + g), y0 + row * (s + g)];
  const cells = [];
  for (let row = 0; row < rows; row += 1)
    for (let col = 0; col < cols; col += 1) {
      if (row === rows - 1) continue;
      if (row === 0 && col === 1) continue;
      cells.push(cell(...at(col, row), s, row === 1 && col === 1));
    }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="fons" cx="50%" cy="38%" r="75%">
      <stop offset="0" stop-color="#22325a"/><stop offset="1" stop-color="#0d1426"/>
    </radialGradient>
    ${rounded ? '<clipPath id="retall"><rect width="512" height="512" rx="112"/></clipPath>' : ''}
  </defs>
  <g ${rounded ? 'clip-path="url(#retall)"' : ''}>
    <rect width="512" height="512" fill="url(#fons)"/>
    <g transform="translate(${c} ${c}) scale(${scale}) translate(${-c} ${-c})">
      <rect x="${x0 - 26}" y="${y0 - 26}" width="${w + 52}" height="${h + 52}" rx="44" fill="#0f182c" stroke="#7f95c9" stroke-width="5"/>
      ${cells.join('')}
      ${tile(...at(1, 0), s, 'crema', '7')}
      ${tile(...at(0, 2), s, 'blau', '4')}
      ${tile(...at(1, 2), s, 'blau', '5')}
      ${tile(...at(2, 2), s, 'blau', '6')}
    </g>
  </g>
</svg>`;
}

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
// A l'iPhone, la pantalla d'inici arrodoneix les cantonades ella mateixa: el fons ha d'arribar a les vores.
await png(iconSvg({ rounded: false, scale: 0.9 }), 180, 'apple-touch-icon.png');

await browser.close();
console.log('Icones del Tretigis generades a', OUT);
