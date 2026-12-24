import { describe, expect, it } from 'vitest';
import { STORY, TITLES } from './capitols';
import { STORY_TUNES, chapterSong, chapterTune, chord, degree, generatedTune, parseMelody, tuneToSong } from './melodies';
import { CAROL } from './nadala';

const barLength = (bar: readonly [number | null, number][]) => bar.reduce((s, [, len]) => s + len, 0);

describe('les melodies de piano dels capítols', () => {
  it('la notació: graus de l’escala, durades i acords en xifres romanes', () => {
    expect(degree(60, 'major', 0)).toBe(60);
    expect(degree(60, 'major', 7)).toBe(72);
    expect(degree(60, 'major', -1)).toBe(59);
    expect(degree(57, 'harmonica', 6)).toBe(68);
    expect(parseMelody(60, 'major', '0 2/2 r | 4/.5 5/.5 7/3')).toEqual([
      [[60, 1], [64, 2], [null, 1]],
      [[67, 0.5], [69, 0.5], [72, 3]],
    ]);
    expect(chord(60, 'major', 'I')).toEqual([36, 52, 55, 60]);
    expect(chord(60, 'major', 'V7')).toEqual([43, 53, 55, 59, 62]);
    expect(chord(69, 'harmonica', 'V')).toEqual([40, 52, 56, 59]);
    expect(() => chord(60, 'major', 'X')).toThrow();
  });

  it('cada capítol de la història té la seva melodia, escrita a mà, amb els compassos sencers', () => {
    expect(STORY_TUNES).toHaveLength(STORY.length);
    const ids = new Set<string>();
    STORY.forEach((_, i) => {
      const song = chapterSong(i + 1);
      ids.add(JSON.stringify(song.melody));
      expect(song.melody, `capítol ${i + 1}`).toHaveLength(8);
      expect(song.chords).toHaveLength(8);
      for (const bar of song.melody) expect(barLength(bar), `capítol ${i + 1}`).toBe(song.beats);
      for (const bar of song.melody) for (const [m] of bar) if (m !== null) expect(m).toBeGreaterThanOrEqual(50), expect(m).toBeLessThanOrEqual(88);
    });
    expect(ids.size).toBe(STORY.length);
  });

  it('els títols del mode automàtic: una melodia generada per títol, sempre la mateixa, que acaba a la tònica', () => {
    const seen = new Set<string>();
    for (const title of TITLES) {
      const tune = generatedTune(title);
      expect(generatedTune(title)).toEqual(tune);
      const song = tuneToSong(title.name, tune);
      seen.add(tune.melody);
      expect(song.melody).toHaveLength(8);
      for (const bar of song.melody) expect(barLength(bar), title.name).toBe(tune.beats);
      expect(song.melody[7]).toEqual([[tune.key, tune.beats]]);
      expect(tune.tempo).toBeGreaterThanOrEqual(90);
      expect(tune.tempo).toBeLessThanOrEqual(140);
    }
    expect(seen.size).toBe(TITLES.length);
    // Els volcans, en menor harmònica o menor; el desert, en menor harmònica.
    expect(['harmonica', 'menor']).toContain(generatedTune({ name: 'Els volcans d’Olot', themes: ['volcans'] }).mode);
    expect(generatedTune({ name: 'L’oasi', themes: ['desert'] }).mode).toBe('harmonica');
    // El mateix títol, la mateixa cançó, en qualsevol volta del mode automàtic.
    const primer = STORY.length + 1;
    const a = Array.from({ length: 300 }, (_, k) => primer + k).find((c) => chapterSong(c).id === chapterSong(primer).id && c !== primer)!;
    expect(chapterTune(a)).toEqual(chapterTune(primer));
  });

  it('la nadala, com a cançó del mateix piano', () => {
    expect(CAROL).toMatchObject({ id: 'nadala', beats: 3, left: 'vals' });
    for (const bar of CAROL.melody) expect(barLength(bar)).toBe(3);
  });
});
