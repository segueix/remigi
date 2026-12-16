import { describe, expect, it } from 'vitest';
import { allCodes, dailyCode, feedback, groupedHints } from './codi';
import {
  dailySpec,
  dailyStats,
  historyData,
  newPlay,
  parseStore,
  randomSpec,
  randomStats,
  recordResult,
  resultOf,
  secretOf,
  shareText,
  emptyStore,
  migrateLegacy,
  type Play,
  type Result,
} from './desat';
import { remicodiEntry, remicodiRanking, remicodiTopRanking } from './ranking';

const today = '2026-12-15';

/** Intents que no encerten (i diferents entre ells). */
const misses = (secret: number[], n: number) => allCodes().filter((c) => c.join() !== secret.join()).slice(0, n);

function won(day: string, tries = 3, seconds = 100): Result {
  const secret = dailyCode(day);
  const play: Play = { ...newPlay(dailySpec(day)), guesses: [...misses(secret, tries - 1), secret] };
  return resultOf(play, seconds, `${day}T10:00:00Z`)!;
}

function lost(day: string): Result {
  const secret = dailyCode(day);
  return resultOf({ ...newPlay(dailySpec(day)), guesses: misses(secret, 8) }, 300)!;
}

describe('el desat', () => {
  it('recupera exactament la partida d’avui, amb la fila, les anotacions i el «Desfés»', () => {
    const secret = dailyCode(today);
    const play: Play = {
      ...newPlay(dailySpec(today)),
      guesses: misses(secret, 2),
      row: [4, null, 9, null],
      marks: { 1: 'no', 9: 'si' },
      undo: [[null, null, null, null], [4, null, null, null]],
      elapsedMs: 42_000,
      started: true,
    };
    const store = { ...emptyStore(), play };
    expect(parseStore(JSON.stringify(store), today).play).toEqual(play);
  });

  it('la partida a mitges d’un altre dia no es reprèn', () => {
    const store = { ...emptyStore(), play: { ...newPlay(dailySpec('2026-12-14')), started: true } };
    expect(parseStore(JSON.stringify(store), today).play).toBeNull();
  });

  it('descarta dades manipulades', () => {
    const play = { ...newPlay(dailySpec(today)), row: [1, 1, null, null] };
    expect(parseStore(JSON.stringify({ ...emptyStore(), play }), today).play).toBeNull();
    const fake = { ...won(today), solved: false };
    expect(parseStore(JSON.stringify({ ...emptyStore(), daily: { [today]: fake } }), today).daily).toEqual({});
    expect(parseStore('no és json', today)).toEqual(emptyStore());
  });

  it('un resultat del dia no es pot tornar a escriure (no es pot reiniciar)', () => {
    let store = recordResult(emptyStore(), lost(today));
    store = recordResult(store, won(today));
    expect(store.daily[today].solved).toBe(false);
    expect(store.log).toHaveLength(1);
  });

  it('les partides a l’atzar van a part i no compten per a la ratxa', () => {
    const spec = randomSpec(today, 99);
    const secret = secretOf(spec);
    const result = resultOf({ ...newPlay(spec), guesses: [secret] }, 20)!;
    const store = recordResult(emptyStore(), result);
    expect(store.daily).toEqual({});
    expect(store.random).toMatchObject({ played: 1, won: 1 });
    expect(store.random.dist[0]).toBe(1);
    expect(dailyStats(store.daily, today).current).toBe(0);
    expect(randomStats(store.random).winRate).toBe(100);
    const parsed = parseStore(JSON.stringify(store), today);
    expect(parsed.random).toMatchObject({ played: 1, won: 1 });
    expect(parsed.log[0].secret).toEqual(secret);
  });
});

describe('les estadístiques del repte', () => {
  it('ratxa de dies resolts seguits; una derrota o un dia sense jugar la trenca', () => {
    let store = emptyStore();
    for (const r of [won('2026-12-10'), won('2026-12-11', 5), lost('2026-12-12'), won('2026-12-13', 4), won('2026-12-14', 4)]) {
      store = recordResult(store, r);
    }
    const stats = dailyStats(store.daily, today);
    expect(stats).toMatchObject({ played: 5, won: 4, winRate: 80, current: 2, best: 2 });
    expect(stats.dist).toEqual([0, 0, 1, 2, 1, 0, 0, 0]);
    expect(dailyStats(store.daily, '2026-12-16').current).toBe(0);
  });
});

describe('compartir', () => {
  it('mostra les pistes agrupades en emojis (verds i després blaus) i no revela cap fitxa del faristol', () => {
    const result = won(today, 4, 102);
    const text = shareText(result, 6, 'https://remigi.cat/remicodi/');
    expect(text).toContain('🔐 RemiCodi · 15/12/2026');
    expect(text).toContain('🎯 4/8 · 1 min 42 s');
    expect(text).toContain('🟩🟩🟩🟩');
    expect(text).toContain('🔥 6 dies seguits');
    expect(text).toContain('Em superes? https://remigi.cat/remicodi/');
    const rows = text.split('\n').filter((l) => /^[🟩🟦🟥]+$/u.test(l));
    expect(rows).toHaveLength(4);
    rows.forEach((line, i) => {
      const hints = groupedHints(feedback(result.secret, result.guesses[i]));
      expect(line).toBe(hints.map((h) => ({ green: '🟩', blue: '🟦', red: '🟥' })[h]).join(''));
      // Agrupades: primer els verds, després els blaus i al final les que no hi són.
      expect(line).toMatch(/^🟩*🟦*🟥*$/u);
    });
    // Cap número ni cap color de fitxa, ni la mida.
    expect(text).not.toMatch(/vermell|blau|groc|negre|lila|fitxes/);
  });

  it('una derrota surt com a X/8', () => {
    expect(shareText(lost(today), 0, 'u')).toContain('🎯 X/8');
  });
});

describe('l’historial', () => {
  it('s’exporta amb les regles, les estadístiques i les partides', () => {
    const store = recordResult(emptyStore(), won(today));
    const data = historyData(store, today);
    expect(data.rules).toEqual({ tiles: 10, colors: ['red', 'blue', 'orange', 'black', 'purple'], numbers: 2, length: 4, maxTries: 8, hints: 'agrupades' });
    expect(data.version).toBe(2);
    expect(data.games).toHaveLength(1);
    expect(JSON.parse(JSON.stringify(data)).daily.won).toBe(1);
  });
});

describe('la classificació', () => {
  it('només publica victòries, sense el faristol ni els intents', () => {
    const entry = remicodiEntry('  Can   Nyero ', won(today, 4, 102));
    expect(entry).toEqual({ alias: 'Can Nyero', tries: 4, seconds: 102, score: 500_000 - 102 });
    expect(() => remicodiEntry('x', lost(today))).toThrow();
  });

  it('ordena per intents i després per temps, i descarta documents falsejats', () => {
    const doc = (id: string, tries: number, seconds: number, score = (9 - tries) * 100_000 - seconds) => ({
      id,
      data: { alias: id, tries, seconds, score },
    });
    const ranked = remicodiRanking([doc('c', 5, 30), doc('a', 4, 300), doc('b', 4, 90), doc('fals', 1, 1, 999_999), doc('d', 4, 90)]);
    expect(ranked.map((r) => [r.id, r.rank])).toEqual([['b', 1], ['d', 1], ['a', 3], ['c', 4]]);
    const top = remicodiTopRanking([doc('a', 4, 300)], 'jo', won(today, 6, 50), 'Jo', 10);
    expect(top.at(-1)).toMatchObject({ you: true, gap: true, place: 0 });
  });
});

describe('les regles d’abans (8, 10 o 12 fitxes i un marc per fitxa)', () => {
  const v1 = (daily: Record<string, unknown>, extra: Record<string, unknown> = {}) => JSON.stringify({ sound: false, tiles: 12, daily, ...extra });
  const old = (day: string, solved: boolean, tries: number) => ({ spec: { kind: 'diari', day, seed: 0, tiles: 12 }, solved, tries, seconds: 90, guesses: [], secret: [], at: '' });

  it('del desat vell només es conserven el so i el resultat del repte de cada dia', () => {
    const store = migrateLegacy(
      v1({ '2026-12-14': old('2026-12-14', true, 3), '2026-12-15': old('2026-12-15', false, 8) }, { play: { spec: { kind: 'diari', day: today } }, log: [old('2026-12-14', true, 3)] }),
    );
    expect(store.sound).toBe(false);
    expect(store.previous).toEqual({ '2026-12-14': { solved: true, tries: 3, seconds: 90 }, '2026-12-15': { solved: false, tries: 8, seconds: 90 } });
    expect(store.daily).toEqual({});
    expect(store.play).toBeNull();
    expect(store.log).toEqual([]);
    expect(migrateLegacy(null)).toEqual(emptyStore());
    expect(migrateLegacy('no és json')).toEqual(emptyStore());
  });

  it('la ratxa continua amb els dies d’abans, i el repte nou d’un dia passa per davant', () => {
    let store = migrateLegacy(v1({ '2026-12-13': old('2026-12-13', true, 4), '2026-12-14': old('2026-12-14', true, 3) }));
    store = recordResult(store, won(today));
    expect(dailyStats(store.daily, today, store.previous)).toMatchObject({ played: 3, won: 3, current: 3, best: 3 });
    // Es desa i es torna a llegir igual.
    const again = parseStore(JSON.stringify(store), today);
    expect(again.previous).toEqual(store.previous);
    expect(dailyStats(again.daily, today, again.previous).current).toBe(3);
  });

  it('descarta els resultats d’abans mal formats', () => {
    const store = migrateLegacy(v1({ '2026-12-14': { solved: 'sí', tries: 3, seconds: 9 }, malament: old('2026-12-13', true, 3), '2026-12-12': { solved: true, tries: 12, seconds: 9 } }));
    expect(store.previous).toEqual({});
  });
});
