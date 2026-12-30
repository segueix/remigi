import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
// De `vitest/config` i no de `vite`, perquè la config porta l'apartat `test`.
import { defineConfig } from 'vitest/config';

/**
 * A GitHub Pages el joc no penja de l'arrel del domini sinó de
 * `/remigi/`, així que el build necessita saber-ho per generar bé les rutes
 * dels fitxers. En desenvolupament sempre és l'arrel.
 *
 * `BASE_PATH` permet publicar-lo en una altra ruta sense tocar el codi.
 */
const BASE_PATH = process.env.BASE_PATH ?? '/remigi/';

export default defineConfig(({ command, isPreview }) => ({
  // També a `preview`, que serveix el build de producció: si allà es servís des
  // de l'arrel, les rutes dels fitxers no lligarien i les proves de navegador
  // no estarien comprovant el que es publica de debò.
  base: command === 'build' || isPreview ? BASE_PATH : '/',
  // La publicació (el commit a GitHub Actions): l'historial de partides del RemiCrack la desa amb cada partida.
  define: { __REMIGI_BUILD__: JSON.stringify(process.env.GITHUB_SHA?.slice(0, 7) ?? 'local') },
  build: {
    // Una entrada HTML per modalitat perquè cada enllaç tingui les seves metadades.
    rolldownOptions: {
      input: ['index.html', 'partida-del-dia/index.html', 'tretigis/index.html', 'remicrack/index.html', 'remidoku/index.html', 'remiquatre/index.html', 'remiponts/index.html', 'remicodi/index.html', 'remisospita/index.html', 'remigraons/index.html', 'togans/index.html', 'remisalts/index.html', 'remicolles/index.html', 'remipiles/index.html', 'remivent/index.html', 'remipinya/index.html', 'remisardana/index.html', 'remitruita/index.html', 'remieruga/index.html', 'remimoll/index.html', 'remihort/index.html', 'remiplec/index.html', 'remicode/index.html', 'remicrack-del-dia/index.html', 'remiglific/index.html']
        .map((path) => fileURLToPath(new URL(path, import.meta.url))),
    },
  },
  plugins: [react(), {
    name: 'remigi-publication-version',
    apply: 'build',
    // Vite copia public/sw.js sense transformar-lo. El segell fa que el
    // navegador detecti cada publicació, encara que només canviï el joc.
    writeBundle(options) {
      const path = resolve(options.dir ?? 'dist', 'sw.js');
      const source = readFileSync(path, 'utf8');
      writeFileSync(path, `// Publicació: ${randomUUID()}\n${source}`);
    },
  }],
  // @remigi/core és un paquet del workspace que publica codi font TypeScript
  // (el seu `main` apunta a src/index.ts). Vite el tracta com a codi del
  // projecte gràcies a l'enllaç simbòlic de npm workspaces, així que el
  // transpila igual que la resta de fonts i no cal cap àlies.
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
}));
