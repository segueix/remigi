import { describe, expect, it } from 'vitest';
import { clearArpeggio, tempoFor } from './musica';
import { tretigisShareText, tretigisUrl } from '../screens/TretigisScreen';

describe('música del Tretigis', () => {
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
    expect(tretigisUrl('https://eltauler.cat/remigi/')).toBe('https://eltauler.cat/remigi/tretigis/');
  });

  it('amb punts, repte; sense, invitació', () => {
    expect(tretigisShareText(1234, 'U')).toContain('punts al Tretigis');
    expect(tretigisShareText(1234, 'U')).toContain('Em superes?');
    expect(tretigisShareText(0, 'U')).toContain('Juga al Tretigis');
    expect(tretigisShareText(0, 'U').endsWith('\nU')).toBe(true);
  });
});
