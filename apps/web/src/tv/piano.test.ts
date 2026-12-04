import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PIANO_SAMPLE_FILES, composePiano, renderPiano, renderPianoAsync, type PianoSample } from './piano';

/** Gravacions de prova: una nota amb harmònics que s'apaga, a cada Do i Sol, en dues dinàmiques. */
const RATE = 8000;
const FAKE: PianoSample[] = PIANO_SAMPLE_FILES.map(({ midi, loud }) => {
  const data = new Float32Array(RATE * 3);
  const hz = 440 * Math.pow(2, (midi - 69) / 12);
  for (let i = 0; i < data.length; i++) {
    const t = i / RATE;
    data[i] = (loud ? 0.5 : 0.3) * Math.exp(-t * 1.5) * (Math.sin(2 * Math.PI * hz * t) + 0.3 * Math.sin(4 * Math.PI * hz * t));
  }
  return { midi, loud, rate: RATE, data };
});

describe('la música de piano de la TV', () => {
  it('la mateixa llavor dona la mateixa peça, i llavors diferents, peces diferents', () => {
    expect(composePiano(42)).toEqual(composePiano(42));
    const keys = new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify(composePiano(i + 1).notes.slice(0, 12))));
    expect(keys.size).toBeGreaterThan(20);
  });

  it('és relaxant: lenta, setze compassos i notes dins del registre del piano', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const piece = composePiano(seed);
      expect(piece.bpm).toBeGreaterThanOrEqual(52);
      expect(piece.bpm).toBeLessThanOrEqual(66);
      expect(piece.bars).toBe(16);
      for (const note of piece.notes) {
        expect(note.midi).toBeGreaterThanOrEqual(33);
        expect(note.midi).toBeLessThanOrEqual(88);
        expect(note.beat).toBeGreaterThanOrEqual(0);
        expect(note.beat).toBeLessThan(64);
        expect(note.vel).toBeLessThanOrEqual(0.8);
      }
    }
  });

  it('la melodia i l’acompanyament només fan servir notes de la tonalitat', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const piece = composePiano(seed);
      const tonic = { 'Do major': 0, 'Fa major': 5, 'Sol major': 7, 'Re major': 2, 'Mi♭ major': 3, 'La♭ major': 8, 'Si♭ major': 10 }[
        piece.keyName
      ]!;
      const scale = new Set([0, 2, 4, 5, 7, 9, 11].map((step) => (tonic + step) % 12));
      for (const note of piece.notes) expect(scale.has(((note.midi % 12) + 12) % 12)).toBe(true);
    }
  });

  it('hi ha totes les gravacions del piano a public/tv/piano/', () => {
    expect(PIANO_SAMPLE_FILES).toHaveLength(22);
    for (const { file } of PIANO_SAMPLE_FILES) expect(existsSync(new URL(`../../public/tv/piano/${file}`, import.meta.url))).toBe(true);
  });

  it('es toca amb les gravacions en un bucle sense saturar', () => {
    const piece = composePiano(7);
    const data = renderPiano(piece, FAKE, 8000);
    expect(data.length).toBe(Math.round(piece.seconds * 8000));
    let peak = 0;
    let energy = 0;
    let finite = true;
    for (const value of data) {
      finite &&= Number.isFinite(value);
      peak = Math.max(peak, Math.abs(value));
      energy += value * value;
    }
    expect(finite).toBe(true);
    expect(peak).toBeLessThanOrEqual(0.81);
    expect(energy / data.length).toBeGreaterThan(1e-4);
    // El principi del bucle porta la cua del final: no comença en silenci.
    expect(Math.abs(data[0]) + Math.abs(data[1]) + Math.abs(data[2])).toBeGreaterThan(0);
  });

  it('sense gravacions, silenci (i cap error)', () => {
    const data = renderPiano(composePiano(7), [], 4000);
    expect(data.every((value) => value === 0)).toBe(true);
  });

  it('el render a trossos dona el mateix so sense bloquejar, i es pot cancel·lar', async () => {
    const piece = composePiano(7);
    let ticks = 0;
    const timer = setInterval(() => ticks++, 0);
    const chunked = await renderPianoAsync(piece, FAKE, 4000, { budgetMs: 1 });
    clearInterval(timer);
    expect(chunked).toEqual(renderPiano(piece, FAKE, 4000));
    expect(ticks).toBeGreaterThan(0);
    expect(await renderPianoAsync(piece, FAKE, 4000, { budgetMs: 0, cancelled: () => true })).toBeNull();
  });
});
