import { describe, expect, it } from 'vitest';
import type { ArchivedGame, TvOrigin } from './archive';
import { isRevision, latestText, tvSummary } from './banner';

/** Una entrada d'arxiu mínima: el jugador humà és el primer si `human`. */
function entry(id: string, at: number, origin: TvOrigin, extra: Partial<ArchivedGame> = {}, human = true): ArchivedGame {
  return {
    id,
    at,
    origin,
    names: ['Jugador', 'Rival'],
    winner: -1,
    turns: 10,
    data: {
      players: [
        { i: 'p1', n: 'Jugador', k: human ? 'human' : 'ai', r: '', o: true },
        { i: 'p2', n: 'Rival', k: 'ai', r: '', o: true },
      ],
    } as unknown as ArchivedGame['data'],
    ...extra,
  };
}

describe('el bàner de la Remigi TV', () => {
  it('sense partides, la TV no està activa', () => {
    expect(tvSummary([], 4)).toEqual({ revisions: 0, pending: 0, latest: null, stars: 4 });
  });

  it('només compta les partides del jugador, i les pendents són les que no s’han mirat fins al final', () => {
    const archive = [
      entry('a', 100, 'lliga', { reviewed: 150 }),
      entry('b', 300, 'dia'),
      entry('c', 200, 'lliure'),
      entry('d', 400, 'directe'),
      entry('e', 500, 'repte', {}, false),
    ];
    expect(archive.filter(isRevision).map((game) => game.id)).toEqual(['a', 'b', 'c']);
    const summary = tvSummary(archive, 12);
    expect(summary.revisions).toBe(3);
    expect(summary.pending).toBe(2);
    expect(summary.stars).toBe(12);
    // La darrera és la més recent de les seves, encara que no sigui la primera de la llista.
    expect(summary.latest).toEqual({ origin: 'Partida del dia', won: null, reviewed: false });
  });

  it('la darrera partida diu si l’has guanyada i la precisió', () => {
    const won = tvSummary([entry('a', 1, 'lliga', { winner: 0, accuracy: 86 })], 0).latest!;
    expect(won).toEqual({ origin: 'Lliga', won: true, accuracy: 86, reviewed: false });
    expect(latestText(won)).toBe('Lliga · guanyada · precisió 86 %');

    const lost = tvSummary([entry('b', 1, 'repte', { winner: 1, reviewed: 2 })], 0).latest!;
    expect(lost.won).toBe(false);
    expect(lost.reviewed).toBe(true);
    expect(latestText(lost)).toBe('Repte · perduda');

    expect(latestText({ origin: 'Joc lliure', won: null, reviewed: false })).toBe('Joc lliure');
  });
});
