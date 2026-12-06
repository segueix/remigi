import { describe, expect, it } from 'vitest';
import { SECTION_BARS, STEPS_PER_BAR, clearArpeggio, composeBar, scaleNote, sectionFor, tempoFor } from './musica';
import { tretigisShareText, tretigisUrl } from '../screens/TretigisScreen';

describe('música del Tretigis', () => {
  it('és determinista: mateixa llavor i compàs, mateixes notes', () => {
    expect(composeBar(42, 5)).toEqual(composeBar(42, 5));
    expect(composeBar(42, 5)).not.toEqual(composeBar(43, 5));
  });

  it('cada compàs omple els 8 passos amb el baix i té melodia', () => {
    for (let bar = 0; bar < 64; bar++) {
      const notes = composeBar(7, bar);
      for (const note of notes) {
        expect(note.step).toBeGreaterThanOrEqual(0);
        expect(note.step).toBeLessThan(STEPS_PER_BAR);
        expect(note.step + note.len).toBeLessThanOrEqual(STEPS_PER_BAR);
        expect(note.vel).toBeGreaterThan(0);
        expect(note.vel).toBeLessThanOrEqual(1);
        // Dins del teclat i de les gravacions (Do2–Do7).
        expect(note.midi).toBeGreaterThanOrEqual(36);
        expect(note.midi).toBeLessThanOrEqual(96);
      }
      const steps = new Set(notes.map((note) => note.step));
      expect(steps.size).toBe(STEPS_PER_BAR);
    }
  });

  it('la melodia és dins de l’escala menor harmònica de la secció', () => {
    const allowed = [0, 2, 3, 5, 7, 8, 11];
    for (let bar = 0; bar < SECTION_BARS * 4; bar++) {
      const { tonic } = sectionFor(99, Math.floor(bar / SECTION_BARS));
      for (const note of composeBar(99, bar)) {
        expect(allowed).toContain((((note.midi - tonic) % 12) + 12) % 12);
      }
    }
  });

  it('la secció acaba a la tònica i la primera és en La menor', () => {
    expect(sectionFor(1, 0).tonic).toBe(57);
    const last = composeBar(1, SECTION_BARS - 1);
    const melody = last.filter((note) => note.vel >= 0.7);
    expect(melody.at(-1)!.midi).toBe(scaleNote(57, 7));
  });

  it('el tempo segueix el ritme de caiguda', () => {
    expect(tempoFor(1000)).toBe(112);
    expect(tempoFor(300)).toBe(168);
    expect(tempoFor(650)).toBeGreaterThan(112);
    expect(tempoFor(5000)).toBe(112);
  });

  it('l’arpegi d’eliminar puja amb la cadena i s’allarga amb la bonificació', () => {
    expect(clearArpeggio(1, false)).toHaveLength(4);
    expect(clearArpeggio(1, true)).toHaveLength(6);
    expect(clearArpeggio(3, false)[0]).toBeGreaterThan(clearArpeggio(1, false)[0]!);
  });
});

describe('compartir el Tretigis', () => {
  it('l’enllaç obre el Tretigis', () => {
    expect(tretigisUrl('https://eltauler.cat/remigi/')).toBe('https://eltauler.cat/remigi/?partida=tretigis');
  });

  it('amb punts, repte; sense, invitació', () => {
    expect(tretigisShareText(1234, 'U')).toContain('punts al Tretigis');
    expect(tretigisShareText(1234, 'U')).toContain('Em superes?');
    expect(tretigisShareText(0, 'U')).toContain('Juga al Tretigis');
    expect(tretigisShareText(0, 'U').endsWith('\nU')).toBe(true);
  });
});
