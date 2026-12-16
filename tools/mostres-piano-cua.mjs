#!/usr/bin/env node
/**
 * Prepara les mostres del piano de cua de la música dels jocs
 * (`apps/web/public/piano-cua/`).
 *
 * És el mateix piano de cua que fa servir el Piano New Age de l'Skagenerator:
 * el «Grand Piano» (programa 0) de GeneralUser GS 2.0.3 (S. Christian Collins,
 * llicència lliure, vegeu `apps/web/public/piano-cua/LLICENCIA.txt`), a la
 * mateixa versió fixada (commit i SHA-256 de `soundbank-source.json` de
 * l'Skagenerator).
 *
 * Cada nota es toca amb el sintetitzador SoundFont `spessasynth_core` (el
 * motor de l'Skagenerator), sense reverberació ni chorus, cada tercera menor
 * de Fa♯1 a Re♯7 (24 notes) i en dues dinàmiques: `p` (velocitat 46) i `f`
 * (velocitat 104). El reproductor transposa cada mostra com a molt una mica
 * més d'un semitò i barreja les dues dinàmiques segons la força de la nota.
 *
 * Per a cada nota: mono a 32 000 Hz, la durada segons el registre (els greus
 * ressonen més: 9 s, 7 s o 5 s) amb una caiguda final, i un sol guany per a
 * totes les mostres (es conserva l'equilibri natural del piano entre greus i
 * aguts i entre `p` i `f`). Es desa en MP3, que qualsevol navegador sap
 * descodificar.
 *
 * Cal `ffmpeg` i `spessasynth_core` 4.4.9 (no és una dependència del projecte:
 * `npm install --no-save spessasynth_core@4.4.9`, o bé
 * `SPESSASYNTH_CORE=/camí/a/spessasynth_core/dist/index.js`).
 *
 * Ús: `node tools/mostres-piano-cua.mjs [GeneralUser-GS.sf2]`
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'apps/web/public/piano-cua');
const URL_SF2 =
  'https://raw.githubusercontent.com/mrbumpy409/GeneralUser-GS/684543d5e5efaef08d02be50dcda8d552478fa60/GeneralUser-GS.sf2';
const SHA256 = '9575028c7a1f589f5770fccc8cff2734566af40cd26ed836944e9a5152688cfe';
const RATE = 32000;
const FADE = 1.2;
/** Les notes gravades (MIDI): cada tercera menor, de Fa♯1 (30) a Re♯7 (99). */
export const NOTES = Array.from({ length: 24 }, (_, i) => 30 + i * 3);
export const LAYERS = { p: 46, f: 104 };
const secondsFor = (midi) => (midi < 52 ? 9 : midi < 76 ? 7 : 5);

const module = process.env.SPESSASYNTH_CORE ? pathToFileURL(process.env.SPESSASYNTH_CORE).href : 'spessasynth_core';
const { SoundBankLoader, SpessaSynthProcessor, SpessaLog } = await import(module);
SpessaLog.setLogLevel(false, false, false);

async function soundFont() {
  const local = process.argv[2];
  let raw = local && existsSync(local) ? readFileSync(local) : null;
  if (!raw) {
    console.log('Descarregant GeneralUser GS…');
    const response = await fetch(URL_SF2);
    if (!response.ok) throw new Error(`No s'ha pogut baixar el banc (${response.status})`);
    raw = Buffer.from(await response.arrayBuffer());
  }
  if (createHash('sha256').update(raw).digest('hex') !== SHA256) throw new Error('El banc no és la versió fixada (SHA-256)');
  return SoundBankLoader.fromArrayBuffer(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
}

async function renderNote(bank, midi, velocity) {
  const synth = new SpessaSynthProcessor(RATE, { eventsEnabled: false });
  synth.soundBankManager.addSoundBank(bank, 'gu');
  await synth.ready;
  synth.programChange(0, 0);
  synth.controllerChange(0, 7, 127);
  synth.controllerChange(0, 10, 64);
  synth.controllerChange(0, 91, 0);
  synth.controllerChange(0, 93, 0);
  const length = Math.round(secondsFor(midi) * RATE);
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  const block = 128;
  synth.noteOn(0, midi, velocity);
  const l = new Float32Array(block);
  const r = new Float32Array(block);
  for (let offset = 0; offset < length; offset += block) {
    const count = Math.min(block, length - offset);
    l.fill(0);
    r.fill(0);
    synth.process(l, r, 0, count);
    left.set(l.subarray(0, count), offset);
    right.set(r.subarray(0, count), offset);
  }
  const mono = new Float32Array(length);
  for (let i = 0; i < length; i++) mono[i] = (left[i] + right[i]) / 2;
  // Sense el silenci de davant: l'atac ha de ser a l'instant de la nota.
  const peak = mono.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  let first = 0;
  while (first < length && Math.abs(mono[first]) < peak * 0.01) first++;
  return mono.slice(Math.max(0, first - Math.round(RATE * 0.001)));
}

mkdirSync(OUT, { recursive: true });
const work = join(tmpdir(), 'remigi-piano-cua');
mkdirSync(work, { recursive: true });
const bank = await soundFont();
const takes = [];
for (const midi of NOTES) for (const [layer, velocity] of Object.entries(LAYERS)) takes.push({ midi, layer, data: await renderNote(bank, midi, velocity) });
// Un sol guany per a totes: la mostra més forta queda a 0,9.
const peak = takes.reduce((m, t) => Math.max(m, t.data.reduce((p, x) => Math.max(p, Math.abs(x)), 0)), 0);
const gain = 0.9 / peak;
for (const { midi, layer, data } of takes) {
  const fadeFrom = data.length - Math.round(RATE * FADE);
  for (let i = 0; i < data.length; i++) {
    const fade = i < fadeFrom ? 1 : Math.cos(((i - fadeFrom) / (data.length - fadeFrom)) * (Math.PI / 2)) ** 2;
    data[i] *= gain * fade;
  }
  const pcm = join(work, `${midi}-${layer}.f32`);
  writeFileSync(pcm, Buffer.from(data.buffer, data.byteOffset, data.byteLength));
  const out = join(OUT, `${midi}-${layer}.mp3`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', pcm, '-c:a', 'libmp3lame', '-b:a', '56k', out]);
  console.log(`✓ ${out.slice(ROOT.length + 1)}`);
}
