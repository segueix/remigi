#!/usr/bin/env node
/**
 * Prepara les mostres del piano de la Remigi TV (`apps/web/public/tv/piano/`).
 *
 * És el mateix piano que fa servir l'Skagenerator: el piano vertical «Upright
 * Nr1» de la Versilian Community Sample Library 2 (VSCO 2 CE, llicència CC0),
 * gravat de Do2 a Do7 cada quarta/quinta (Do i Sol) en dues dinàmiques (mf i f).
 *
 * Per a cada gravació: mono a 22 050 Hz, retallada a 6 s amb una caiguda
 * final, i igualada de nivell (totes les notes d'una dinàmica sonen igual de
 * fort; la mf queda 5 dB per sota de la f, com a l'Skagenerator). Es desa en
 * MP3, que qualsevol navegador sap descodificar.
 *
 * Cal `ffmpeg`. Ús: `node tools/mostres-piano.mjs`
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'apps/web/public/tv/piano');
const BASE = 'https://raw.githubusercontent.com/sgossner/VSCO-2-CE/440300901dfe9275fd84e0b7763af1f8443ae62e/Keys/Upright%20Nr1/';
const RATE = 22050;
const SECONDS = 6;
const FADE = 1.5;
const LEVEL_DB = { f: -12, mf: -17 };
const NOTES = ['C2', 'G2', 'C3', 'G3', 'C4', 'G4', 'C5', 'G5', 'C6', 'G6', 'C7'];

/** Volum més alt en finestres de 30 ms (el mateix criteri que l'Skagenerator). */
function loudness(data) {
  const size = Math.round(RATE * 0.03);
  let best = 0;
  for (let start = 0; start + size <= data.length; start += size >> 1) {
    let sum = 0;
    for (let i = start; i < start + size; i++) sum += data[i] * data[i];
    best = Math.max(best, sum / size);
  }
  return Math.sqrt(best);
}

mkdirSync(OUT, { recursive: true });
const work = join(tmpdir(), 'remigi-piano');
mkdirSync(work, { recursive: true });

for (const note of NOTES) {
  for (const dynamic of ['mf', 'f']) {
    const name = `UR1_${note}_${dynamic}_RR1.wav`;
    const response = await fetch(BASE + name);
    if (!response.ok) throw new Error(`No s'ha pogut baixar ${name} (${response.status})`);
    const wav = join(work, name);
    writeFileSync(wav, Buffer.from(await response.arrayBuffer()));
    // A mono i a 22 050 Hz, en mostres de coma flotant.
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', wav, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], {
      maxBuffer: 1 << 28,
    });
    const all = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength >> 2);
    // Sense el silenci de davant (l'atac ha de ser a l'instant de la nota).
    let first = 0;
    const peak = all.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
    while (first < all.length && Math.abs(all[first]) < peak * 0.02) first++;
    first = Math.max(0, first - Math.round(RATE * 0.002));
    const data = all.slice(first, first + RATE * SECONDS);
    const gain = Math.min(10 ** (LEVEL_DB[dynamic] / 20) / loudness(data), 0.95 / peak);
    const fadeFrom = data.length - Math.round(RATE * FADE);
    for (let i = 0; i < data.length; i++) {
      const fade = i < fadeFrom ? 1 : Math.cos(((i - fadeFrom) / (data.length - fadeFrom)) * (Math.PI / 2)) ** 2;
      data[i] *= gain * fade;
    }
    const pcm = join(work, `${note}_${dynamic}.f32`);
    writeFileSync(pcm, Buffer.from(data.buffer));
    const out = join(OUT, `${note}-${dynamic}.mp3`);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', pcm, '-c:a', 'libmp3lame', '-b:a', '64k', out]);
    console.log(`✓ ${out.slice(ROOT.length + 1)}`);
  }
}
