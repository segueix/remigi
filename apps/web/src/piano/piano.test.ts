import { describe, expect, it } from 'vitest';
import { composeFragment, createState, type Fragment } from './compositor';
import { EDATS, JOCS, PERFILS, perfilDe, type Edat, type Joc } from './perfils';
import { LAYERS, SAMPLE_NOTES, SEEDS_KEY, freshSeed, nearestSample, voiceFor } from './motor';
import { chapterPianoStart, chapterTune } from '../remicrack/melodies';

function piece(joc: Joc, edat: Edat, seed: number, count: number): Fragment[] {
  const state = createState(perfilDe(joc, edat).estil, seed);
  return Array.from({ length: count }, () => composeFragment(state));
}

function memoryStore() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

describe('el compositor de piano', () => {
  it('és determinista: la mateixa llavor dona la mateixa peça, una altra llavor una altra', () => {
    expect(piece('dia', 'adult', 7, 3)).toEqual(piece('dia', 'adult', 7, 3));
    const a = piece('dia', 'adult', 7, 2).flatMap((f) => f.notes.map((n) => n.midi));
    const b = piece('dia', 'adult', 8, 2).flatMap((f) => f.notes.map((n) => n.midi));
    expect(a).not.toEqual(b);
  });

  it('els 21 estils componen sense fi notes vàlides, dins del piano i del seu registre', () => {
    for (const joc of JOCS)
      for (const edat of EDATS) {
        const { estil } = perfilDe(joc, edat);
        const fragments = piece(joc, edat, 1234 + JOCS.indexOf(joc), 24);
        for (const f of fragments) {
          expect(f.seconds).toBeGreaterThan(4);
          expect(f.notes.some((n) => n.melody) || f.info.texture === 'Interludi').toBe(true);
          for (const n of f.notes) {
            expect(Number.isFinite(n.time) && Number.isFinite(n.end) && n.end > n.time).toBe(true);
            expect(n.midi).toBeGreaterThanOrEqual(Math.min(estil.terra, 36));
            expect(n.midi).toBeLessThanOrEqual(estil.sostre);
            expect(n.velocity).toBeGreaterThan(0);
            expect(n.velocity).toBeLessThanOrEqual(127);
          }
        }
      }
  });

  it('la melodia continua d’un fragment al següent (comença a prop de l’última nota)', () => {
    const fragments = piece('remicrack', 'adult', 99, 12);
    for (let i = 1; i < fragments.length; i++) {
      const last = fragments[i - 1].notes.filter((n) => n.melody).at(-1);
      const first = fragments[i].notes.find((n) => n.melody);
      if (last && first && fragments[i].info.texture !== 'Interludi') expect(Math.abs(first.midi - last.midi)).toBeLessThanOrEqual(9);
    }
  });

  it('la peça evoluciona: modula i canvia de textura', () => {
    const fragments = piece('dia', 'adult', 42, 30);
    expect(new Set(fragments.map((f) => f.info.key)).size).toBeGreaterThan(2);
    expect(new Set(fragments.map((f) => f.info.texture)).size).toBeGreaterThan(2);
  });

  it('la lliga té un tema principal que torna', () => {
    for (const edat of EDATS) {
      const themes = piece('lliga', edat, 5, 20).filter((f) => f.info.theme);
      expect(themes.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('el Tretigis va sense pedal, ràpid i dens; el RemiDoku, lent i amb poques notes', () => {
    const tretigis = piece('tretigis', 'jove', 3, 8);
    const remidoku = piece('remidoku', 'jove', 3, 8);
    const density = (list: Fragment[]) => list.reduce((s, f) => s + f.notes.length, 0) / list.reduce((s, f) => s + f.seconds, 0);
    expect(density(tretigis)).toBeGreaterThan(density(remidoku) * 3);
    expect(tretigis[0].info.bpm).toBeGreaterThan(100);
    expect(remidoku[0].info.bpm).toBeLessThan(80);
    // Sense pedal, cap nota no s'allarga més enllà del que dura.
    expect(Math.max(...tretigis.flatMap((f) => f.notes.filter((n) => !n.melody).map((n) => n.end - n.time)))).toBeLessThan(1.5);
  });

  it('el tempo imposat pel joc (el Tretigis) es fa servir dins del marge de l’estil', () => {
    const state = createState(perfilDe('tretigis', 'adult').estil, 11);
    state.tempo = 150;
    expect(composeFragment(state).info.bpm).toBe(150);
  });

  it('per als de 61 anys o més, la melodia no puja tant ni el baix baixa tant, i la harmonia és clàssica', () => {
    for (const joc of JOCS) {
      const gran = perfilDe(joc, 'gran').estil;
      const jove = perfilDe(joc, 'jove').estil;
      expect(gran.sostre).toBeLessThanOrEqual(83);
      expect(gran.sostre).toBeLessThan(jove.sostre + 1);
      expect(gran.terra).toBeGreaterThanOrEqual(40);
      expect(gran.harmonia).toBe('classica');
      const notes = piece(joc, 'gran', 21, 10).flatMap((f) => f.notes);
      expect(Math.min(...notes.map((n) => n.midi))).toBeGreaterThanOrEqual(40);
    }
  });

  it('cada joc i cada edat tenen un estil propi (21 de diferents)', () => {
    const all = JOCS.flatMap((joc) => EDATS.map((edat) => JSON.stringify(PERFILS[joc][edat].estil)));
    expect(new Set(all).size).toBe(21);
    for (const joc of JOCS) for (const edat of EDATS) expect(PERFILS[joc][edat].motiu.length).toBeGreaterThan(40);
  });

  it('la Remigi TV deixa sentir les veus: poques notes, suau i sense pols', () => {
    const density = (list: Fragment[]) => list.reduce((s, f) => s + f.notes.length, 0) / list.reduce((s, f) => s + f.seconds, 0);
    for (const edat of EDATS) {
      const { estil } = perfilDe('tv', edat);
      expect(estil.textures.some((t) => t === 'pulse' || t === 'pulseChords' || t === 'full')).toBe(false);
      const tv = piece('tv', edat, 9, 10);
      const dia = piece('dia', edat, 9, 10);
      expect(density(tv)).toBeLessThan(density(dia));
      const mean = (list: Fragment[]) => {
        const v = list.flatMap((f) => f.notes.map((n) => n.velocity));
        return v.reduce((s, x) => s + x, 0) / v.length;
      };
      expect(mean(tv)).toBeLessThan(mean(dia));
    }
  });

  it('el RemiCrack comença amb la melodia del capítol', () => {
    const start = chapterPianoStart(1);
    const tune = chapterTune(1);
    expect(start.meter).toBe(tune.beats);
    expect(start.bpm).toBe(tune.tempo);
    expect(start.key?.tonic).toBe(tune.key % 12);
    expect(start.motif?.cells).toHaveLength(2);
    const state = createState(perfilDe('remicrack', 'adult').estil, 3, start);
    const first = composeFragment(state);
    expect(first.info.meter).toBe(tune.beats);
    // El primer compàs fa el ritme del capítol.
    const cell = start.motif!.cells[0].filter((d) => d > 0);
    const melody = first.notes.filter((n) => n.melody && n.time < (60 / first.info.bpm) * tune.beats - 0.05);
    expect(melody.length).toBe(cell.length);
  });
});

describe('el reproductor', () => {
  it('cada vegada una llavor nova, que no repeteix les darreres', () => {
    const store = memoryStore();
    const seeds = [0.1, 0.1, 0.2, 0.1, 0.1, 0.3];
    let i = 0;
    const random = () => seeds[i++ % seeds.length];
    const a = freshSeed(store, random);
    const b = freshSeed(store, random);
    expect(b).not.toBe(a);
    expect(JSON.parse(store.getItem(SEEDS_KEY)!)).toEqual([a, b]);
  });

  it('tria la mostra més propera i la dinàmica segons la força', () => {
    expect(SAMPLE_NOTES).toHaveLength(24);
    expect(nearestSample(60)).toBe(60);
    expect(nearestSample(61)).toBe(60);
    expect(nearestSample(62)).toBe(63);
    expect(voiceFor(40, true).layer).toBe('p');
    expect(voiceFor(100, true).layer).toBe('f');
    expect(voiceFor(100, false).layer).toBe('p');
    expect(voiceFor(LAYERS.p, true).gain).toBeCloseTo(1);
    expect(voiceFor(30, true).gain).toBeLessThan(voiceFor(60, true).gain);
  });
});
