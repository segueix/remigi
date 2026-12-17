import { describe, expect, it } from 'vitest';
import { historyCsv, historyData, type Session } from './analysis';
import { parseStore } from './diari';
import { dailySpec } from './modes';

const today = '2026-12-17';
const before = '2026-11-20';
const result = { moves: 17, hints: 1, minimum: 15, seconds: 130 };

function session(mode: Session['mode'], seed: number): Session {
  return {
    spec: { ...dailySpec(today), seed },
    mode,
    started: '2026-12-17T11:00:00Z',
    board: {
      size: 5, open: Array(25).fill(true), start: {}, clues: { 0: 1, 5: 2 },
      pool: Array.from({ length: 15 }, (_, j) => ({ n: j % 6 + 1, c: 'red' as const })),
    },
    actions: [{ kind: 'hint', ms: 56 }, { kind: 'assist', ms: 120 }, { kind: 'undo', ms: 230 }],
    progress: { hints: 1, moves: 4, placed: {}, elapsedMs: 10200 },
  };
}

const lines = (data: ReturnType<typeof historyData>) => historyCsv(data).trim().split('\r\n').map(l => l.split(';'));

describe('exportació de l’historial del RemiDoku', () => {
  it('conserva els resultats antics sense inventar dades ni repetir la partida acabada', () => {
    const store = parseStore(null);
    store.daily[today] = result;
    store.archive[before] = { moves: 23, hints: 0 };
    const game = { ...session('daily', 32), result };
    const data = historyData(store, today, [game]);
    expect(data.daily).toEqual([{ day: today, ...result, score: 5000 }]);
    expect(data.sessions[0].actions).toEqual(game.actions);
    expect(historyCsv(data).startsWith('\uFEFFData;Modalitat;')).toBe(true);
    const [header, complete, old, extra] = lines(data);
    expect(complete).toEqual([
      today, 'Repte del dia', 'Resolta', 'Mitjà', '5 × 5', '2', '17', '15', '2', '1', '130', '5000', '1', '0', '0', '1', '32',
    ]);
    expect(old.length).toBe(header.length);
    expect(old.slice(0, 12)).toEqual([before, 'Repte anterior', 'Resolta', '', '', '', '23', '', '', '0', '', '']);
    expect(extra).toBe(undefined);
  });

  it('actualitza la partida en curs i separa les diverses tirades del dau del mateix dia', () => {
    const store = parseStore(null);
    const old = session('daily', 111);
    const active = session('daily', 111);
    active.progress.moves = 8;
    active.actions.push({ kind: 'move', id: 2, to: 4, ms: 8900 });
    const practice = { ...session('practice', 222), result };
    const data = historyData(store, today, [old, practice, session('practice', 333)], active);
    expect(data.sessions.map(s => s.spec.seed)).toEqual([111, 222, 333]);
    expect(data.sessions[0].actions.at(-1)?.to).toBe(4);
    expect(lines(data).slice(1).map(r => [r[1], r[2], r[6], r[10], r[11]])).toEqual([
      ['Repte del dia', 'Sense acabar', '8', '10', ''],
      ['Dau', 'Resolta', '17', '130', '5000'],
      ['Dau', 'Sense acabar', '4', '10', ''],
    ]);
    expect(old.progress.moves).toBe(4);
  });

  it('inclou el progrés dels reptes sense traça i els resultats anteriors a les últimes 100 sessions', () => {
    const store = parseStore(null);
    store.daily['2026-01-15'] = result;
    store.games[before] = { day: before, seed: 777, placed: {}, notes: {}, moves: 3, hints: 0, elapsedMs: 12345 };
    const sessions = Array.from({ length: 100 }, (_, i) => session('practice', i));
    const data = historyData(store, today, sessions);
    expect(data.inProgress[0]).toMatchObject({ day: before, moves: 3, seed: 777 });
    const rows = lines(data);
    expect(rows.length).toBe(103);
    expect(rows[101].slice(0, 3)).toEqual([before, 'Repte anterior', 'Sense acabar']);
    expect(rows[101].slice(-1)).toEqual(['777']);
    expect(rows[102][11]).toBe('5000');
  });

  it('separa el dau del repte encara que coincideixi la llavor i no hi afegeix el perfil', () => {
    const store = { ...parseStore(null), playerName: 'NOM PRIVAT', email: 'adreça@example.org' };
    const data = historyData(store, today, [session('practice', 0)], session('daily', 0));
    expect(lines(data).length).toBe(3);
    expect(/NOM PRIVAT|example.org/.test(JSON.stringify(data) + historyCsv(data))).toBe(false);
  });
});
