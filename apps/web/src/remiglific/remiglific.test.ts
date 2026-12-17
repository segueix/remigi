import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Meld } from '@remigi/core';
import { dayKey } from '../dia/daily';
import { CALENDAR, challengeFor, daysBetween, rivalsFor, type CatalogEntry } from './calendari';
import { CatalogError, HUMAN_STEPS, parseCatalog, reconstruct, type CatalogRecord, type ReferenceGame } from './cataleg';
import {
  bestStreak,
  currentStreak,
  emptyStore,
  parseStore,
  pendingEarlierDay,
  resultOf,
  shareText,
  withPlay,
  withResult,
  type Result,
} from './desat';
import { boardCode, indexOfCode, indexOfId, maskOf, ALL_TILES } from './fitxes';
import {
  applyMove,
  askHint,
  checkConfirm,
  confirm,
  draftOf,
  hintFor,
  newPlay,
  parsePlay,
  pendingMoves,
  phaseOf,
  robotStep,
  tilesToMove,
  totalHints,
  transitionBoard,
  undo,
  type Play,
} from './partida';
import { glyphScore, remiglificEntry, remiglificRanking } from './ranking';
import { createSolver } from './solver';
import { canonicalKey, playableBeyondPair, verifyGame } from './verificacio';

const RAW = JSON.parse(readFileSync(new URL('./cataleg/RemiGlific-365.json', import.meta.url), 'utf8')) as {
  version: number;
  games: CatalogRecord[];
};
const RAW2 = JSON.parse(readFileSync(new URL('./cataleg/RemiGlific-v2.json', import.meta.url), 'utf8')) as {
  version: number;
  games: CatalogRecord[];
};
const FIRST: CatalogRecord = {
  id: 1,
  board: 'V8B8G8N8 G1G2G3G4 V5V6V7 N3N4N5 B6G6N6 V1V2V3',
  player: 'B1N1B2B3B5G7',
  botA: 'N2V4B7',
  botB: 'G5B4N7',
  steps: [
    'B1G1N1 G2G3G4',
    'N2N3N4N5',
    'G2G3G4G5',
    'B1B2B3 G1G2G3G4G5 N1N2N3N4N5',
    'V4V5V6V7',
    'B1B2B3B4',
    'B1B2B3 G1G2G3G4G5G6G7 N1N2N3N4N5N6 B4B5B6',
  ],
};

const id = (code: string) => ALL_TILES[indexOfCode(code)].id;
const codes = (tiles: readonly { id: string }[]) =>
  tiles.map((t) => boardCode([[ALL_TILES.find((a) => a.id === t.id)!]])).join(' ');
const sortedBoard = (board: readonly Meld[]) => boardCode(board).split(' ').map((m) => m.match(/../g)!.sort().join('')).sort().join(' ');
const game1 = (): ReferenceGame => reconstruct(FIRST);
const meldIndexOf = (play: Play, code: string) => draftOf(play)!.board.findIndex((m) => m.some((t) => t.id === id(code)));

/** Fa una seqüència de moviments i comprova que tots s'accepten. */
function moves(play: Play, list: [string, 'new' | 'rack' | string][]): Play {
  let p = play;
  for (const [tile, to] of list) {
    const destination = to === 'new' ? { kind: 'new' as const } : to === 'rack' ? { kind: 'rack' as const } : { kind: 'meld' as const, index: meldIndexOf(p, to) };
    const r = applyMove(p, id(tile), destination);
    expect(r.refused, `${tile} → ${to}`).toBeUndefined();
    p = r.play;
  }
  return p;
}

/** La primera jugada de referència: B1 i N1 amb el G1 de l'escala groga. */
const referenceTurn1 = (p: Play) => moves(p, [['G1', 'new'], ['B1', 'G1'], ['N1', 'G1']]);

describe('catàleg', () => {
  it('el catàleg versionat té 365 partides i es reconstrueix sencer', () => {
    const catalog = parseCatalog(RAW);
    expect(catalog.version).toBe(1);
    expect(catalog.games).toHaveLength(365);
    for (const game of catalog.games) {
      expect(game.states).toHaveLength(8);
      const counts = game.states.map((s) => [s.board.flat().length, s.player.length, s.botA.length, s.botB.length]);
      expect(counts).toEqual([
        [20, 6, 3, 3],
        [22, 4, 3, 3],
        [23, 4, 2, 3],
        [24, 4, 2, 2],
        [26, 2, 2, 2],
        [27, 2, 1, 2],
        [28, 2, 1, 1],
        [30, 0, 1, 1],
      ]);
      // Les 32 fitxes es conserven a cada estat.
      for (const s of game.states) {
        const all = [...s.board.flat(), ...s.player, ...s.botA, ...s.botB].map((t) => t.id);
        expect(new Set(all).size).toBe(32);
      }
    }
  });

  it('el primer registre fa exactament la seqüència descrita', () => {
    const g = game1();
    expect(RAW.games[0]).toEqual(FIRST);
    expect(g.steps.map((s) => codes(s.added).split(' ').sort().join(' '))).toEqual(['B1 N1', 'N2', 'G5', 'B2 B3', 'V4', 'B4', 'B5 G7']);
    expect(codes(g.states[7].botA)).toBe('B7');
    expect(codes(g.states[7].botB)).toBe('N7');
    expect(boardCode(g.states[1].board)).toBe('V8B8G8N8 B1G1N1 G2G3G4 V5V6V7 N3N4N5 B6G6N6 V1V2V3');
    expect(sortedBoard(g.states[7].board)).toBe(
      sortedBoard(parseCatalog({ version: 1, games: [FIRST] }).games[0].states[7].board),
    );
  });

  it('verifica tot el catàleg amb el cercador exacte: una sola parella per torn', () => {
    const solver = createSolver();
    let turns = 0;
    let robots = 0;
    let pairs = 0;
    const keys = new Set<string>();
    for (const game of parseCatalog(RAW).games) {
      const check = verifyGame(game, solver);
      expect(check.problems, `registre ${game.id}`).toEqual([]);
      turns += check.turns.length;
      robots += check.robotSteps;
      pairs += check.turns.reduce((sum, t) => sum + t.pairsExamined, 0);
      expect(check.turns.map((t) => t.pairsExamined)).toEqual([15, 6, 1]);
      keys.add(canonicalKey(game));
    }
    expect([turns, robots, pairs]).toEqual([1095, 1460, 8030]);
    expect(keys.size).toBe(365);
  }, 60_000);

  it('al catàleg 2 el jugador no pot baixar mai més de dues fitxes, i cap problema no repeteix el catàleg 1', () => {
    const solver = createSolver();
    const catalog = parseCatalog(RAW2);
    expect(catalog.version).toBe(2);
    expect(catalog.games).toHaveLength(365);
    const before = new Set(parseCatalog(RAW).games.map(canonicalKey));
    const keys = new Set<string>();
    for (const game of catalog.games) {
      const check = verifyGame(game, solver, { strictRack: true });
      expect(check.problems, `registre ${game.id}`).toEqual([]);
      const key = canonicalKey(game);
      expect(before.has(key), `registre ${game.id}`).toBe(false);
      keys.add(key);
    }
    expect(keys.size).toBe(365);
  }, 120_000);

  it('detecta quan el jugador podria baixar tres fitxes o més', () => {
    const solver = createSolver();
    const g = game1();
    // El faristol de la partida 1 del catàleg 1 ja té l'escala B1 B2 B3.
    const board = maskOf(g.states[0].board.flat().map((t) => indexOfId(t.id)));
    const rack = g.states[0].player.map((t) => indexOfId(t.id));
    expect(playableBeyondPair(solver, board, rack)).not.toBeNull();
    expect(verifyGame(g, solver).problems).toEqual([]);
    expect(verifyGame(g, solver, { strictRack: true }).problems.join(' ')).toMatch(/pas 1: es poden baixar \d fitxes/);
  });

  it('el cercador tracta bé el bit 31 (el N8)', () => {
    const solver = createSolver();
    const n6n7n8 = maskOf(['N6', 'N7', 'N8'].map(indexOfCode));
    expect(n6n7n8).toBeGreaterThan(2 ** 31);
    expect(solver.canPartition(n6n7n8)).toBe(true);
    expect(solver.canPartition(maskOf(['N7', 'N8', 'N1'].map(indexOfCode)))).toBe(false);
    expect(solver.partition(maskOf(['V8', 'B8', 'G8', 'N8'].map(indexOfCode)))).toHaveLength(1);
  });

  it('rebutja catàlegs corruptes dient el registre i el pas', () => {
    const bad = (patch: Partial<CatalogRecord>) => () => reconstruct({ ...FIRST, ...patch });
    expect(bad({ steps: FIRST.steps.map((s, i) => (i === 1 ? 'N2N3N4' : s)) })).toThrowError(/Registre 1, pas 2: les fitxes N5 desapareixen/);
    expect(bad({ steps: FIRST.steps.map((s, i) => (i === 2 ? 'G2G3G4G5 B4' : s)) })).toThrowError(/Registre 1, pas 3/);
    expect(bad({ steps: FIRST.steps.map((s, i) => (i === 1 ? 'G2G3G4G5' : s)) })).toThrowError(/pas 2: el robot A havia de jugar N2 i juga G5/);
    expect(bad({ player: 'B1N1B2B3B5V8' })).toThrowError(/Registre 1: hi ha fitxes repetides/);
    expect(bad({ board: 'V8B8G8N8 G1G2G4 V5V6V7 N3N4N5 B6G6N6 V1V2V3' })).toThrowError(/no és una combinació legal/);
    expect(bad({ steps: FIRST.steps.slice(0, 6) })).toThrowError(/calen 7 passos/);
    expect(() => parseCatalog({ version: 3, games: [FIRST] })).toThrowError(CatalogError);
    expect(() => parseCatalog({ version: 1, games: [{ ...FIRST, id: 2 }] })).toThrowError(/s'esperava l'id 1/);
  });
});

describe('calendari', () => {
  it('el 16 de desembre de 2026 és el dia 1 del catàleg 1, el 18 comença el 2 i després del 365 torna a l’1', () => {
    expect(challengeFor('2026-12-16')).toEqual({ day: '2026-12-16', version: 1, id: 1 });
    expect(challengeFor('2026-12-17')).toEqual({ day: '2026-12-17', version: 1, id: 2 });
    expect(challengeFor('2026-12-18')).toEqual({ day: '2026-12-18', version: 2, id: 1 });
    expect(challengeFor('2026-12-19')).toEqual({ day: '2026-12-19', version: 2, id: 2 });
    expect(challengeFor('2027-12-17')).toEqual({ day: '2027-12-17', version: 2, id: 365 });
    expect(challengeFor('2027-12-18').id).toBe(1);
    // Abans de començar, el primer catàleg, en mòdul positiu.
    expect(challengeFor('2026-12-15')).toEqual({ day: '2026-12-15', version: 1, id: 365 });
  });

  it('compta dies de calendari, també amb els canvis d’hora', () => {
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2);
    expect(daysBetween('2027-10-30', '2027-11-01')).toBe(2);
    expect(challengeFor('2027-03-28').id - challengeFor('2027-03-27').id).toBe(1);
    expect(challengeFor('2027-10-31').id - challengeFor('2027-10-30').id).toBe(1);
    // La data és la de Barcelona: a les 23.30 UTC de l'estiu ja és l'endemà.
    expect(dayKey(new Date('2027-07-01T22:30:00Z'))).toBe('2027-07-02');
    expect(dayKey(new Date('2027-01-01T22:30:00Z'))).toBe('2027-01-01');
    expect(dayKey(new Date('2027-01-01T23:30:00Z'))).toBe('2027-01-02');
  });

  it('un catàleg nou entra en vigor sense canviar els dies anteriors', () => {
    const load = async () => null;
    const calendar: CatalogEntry[] = [...CALENDAR, { version: 3, from: '2028-06-01', size: 100, load }];
    expect(challengeFor('2028-05-31', calendar)).toEqual(challengeFor('2028-05-31'));
    expect(challengeFor('2028-06-01', calendar)).toEqual({ day: '2028-06-01', version: 3, id: 1 });
    expect(challengeFor('2028-09-09', calendar).id).toBe(1);
  });

  it('els rivals depenen del dia i del seient, i són els mateixos a tots els aparells', () => {
    const [a, b] = rivalsFor('2026-12-16');
    expect(rivalsFor('2026-12-16')).toEqual([a, b]);
    expect(a.seat).toBe('A');
    expect(b.seat).toBe('B');
    expect(a.name).not.toBe(b.name);
    const week = ['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'].map((d) => rivalsFor(d).map((r) => r.name).join());
    expect(new Set(week).size).toBeGreaterThan(1);
  });
});

describe('partida', () => {
  it('la solució de referència: tres jugades i victòria amb 30, 0, 1, 1', () => {
    const g = game1();
    let p = newPlay(g, '2026-12-16', 1);
    expect(phaseOf(p)).toEqual({ kind: 'jugador', turn: 0 });
    p = referenceTurn1(p);
    expect(checkConfirm(p).ok).toBe(true);
    expect(pendingMoves(p)).toBe(3);
    p = confirm(p);
    expect(phaseOf(p)).toEqual({ kind: 'robot', seat: 'A' });
    p = robotStep(p, g);
    expect(phaseOf(p)).toEqual({ kind: 'robot', seat: 'B' });
    p = robotStep(p, g);
    expect(phaseOf(p)).toEqual({ kind: 'jugador', turn: 1 });
    expect(sortedBoard(draftOf(p)!.board)).toBe(sortedBoard(g.states[3].board));
    // Segona: B2 i B3 desfan el grup d'uns i el G1 i el N1 tornen a les escales.
    p = moves(p, [['G1', 'G2'], ['N1', 'N2'], ['B2', 'B1'], ['B3', 'B1']]);
    expect(checkConfirm(p).ok).toBe(true);
    p = robotStep(robotStep(confirm(p), g), g);
    // Tercera: B5 i G7, amb el B4, el G6 i el N6.
    p = moves(p, [['B4', 'new'], ['B5', 'B4'], ['B6', 'B4'], ['G6', 'G5'], ['G7', 'G5'], ['N6', 'N5']]);
    expect(checkConfirm(p)).toMatchObject({ ok: true });
    p = confirm(p);
    expect(phaseOf(p)).toEqual({ kind: 'final' });
    expect([p.board.flat().length, p.player.length, p.botA.length, p.botB.length]).toEqual([30, 0, 1, 1]);
    expect(p.moves).toBe(3 + 4 + 6);
    expect(p.turnMoves).toEqual([3, 4, 6]);
    // La solució final és la del jugador, tal com l'ha deixada.
    expect(sortedBoard(boardOfPlay(p))).toBe(sortedBoard(g.states[7].board));
  });

  it('accepta una disposició alternativa (V8 a l’escala vermella) i arriba al mateix segon repte', () => {
    const g = game1();
    let alt = referenceTurn1(newPlay(g, '2026-12-16', 1));
    alt = moves(alt, [['V8', 'V5']]);
    expect(sortedBoard(draftOf(alt)!.board)).toContain('V5V6V7V8');
    expect(sortedBoard(draftOf(alt)!.board)).toContain('B8G8N8');
    expect(checkConfirm(alt).ok).toBe(true);
    alt = confirm(alt);
    const afterA = robotStep(alt, g);
    // El robot A reorganitza: torna el quartet de vuits i entra el N2.
    expect(sortedBoard(boardOfPlay(afterA))).toBe(sortedBoard(g.states[2].board));
    const ref = robotStep(robotStep(confirm(referenceTurn1(newPlay(g, '2026-12-16', 1))), g), g);
    const viaAlt = robotStep(afterA, g);
    expect(sortedBoard(boardOfPlay(viaAlt))).toBe(sortedBoard(boardOfPlay(ref)));
    expect(viaAlt.botA).toEqual(ref.botA);
    expect(viaAlt.botB).toEqual(ref.botB);
    expect(viaAlt.player.sort()).toEqual(ref.player.sort());
  });

  it('rebutja una tercera fitxa i no deixa tornar al faristol una fitxa antiga', () => {
    const g = game1();
    let p = referenceTurn1(newPlay(g, '2026-12-16', 1));
    const third = applyMove(p, id('B2'), { kind: 'new' });
    expect(third.refused).toBe('tercera');
    expect(third.play).toBe(p);
    const old = applyMove(p, id('G1'), { kind: 'rack' });
    expect(old.refused).toBe('antiga');
    // Per canviar la parella, primer se'n retira una.
    p = applyMove(p, id('N1'), { kind: 'rack' }).play;
    expect(checkConfirm(p)).toMatchObject({ ok: false, problem: 'falten', placed: 1 });
    expect(applyMove(p, id('B2'), { kind: 'new' }).refused).toBeUndefined();
  });

  it('«Desfés» recula pas a pas fins a la posició d’inici del torn i resta moviments', () => {
    const g = game1();
    const start = newPlay(g, '2026-12-16', 1);
    let p = referenceTurn1(start);
    expect(pendingMoves(p)).toBe(3);
    p = undo(p);
    expect(pendingMoves(p)).toBe(2);
    p = undo(undo(undo(p)));
    expect(pendingMoves(p)).toBe(0);
    expect(draftOf(p)!.board.map((m) => m.map((t) => t.id))).toEqual(start.board);
    // Un moviment que no canvia res no compta.
    expect(applyMove(p, id('G2'), { kind: 'meld', index: meldIndexOf(p, 'G3') }).refused).toBe('res');
    // Endreçar el faristol tampoc.
    expect(applyMove(p, id('B1'), { kind: 'rack', index: 3 }).refused).toBe('res');
  });

  it('confirma només amb dues fitxes i combinacions legals; una prova dolenta no gasta el torn', () => {
    const g = game1();
    let p = newPlay(g, '2026-12-16', 1);
    expect(checkConfirm(p)).toMatchObject({ ok: false, problem: 'falten', placed: 0 });
    p = moves(p, [['B1', 'new'], ['N1', 'B1']]);
    expect(checkConfirm(p)).toMatchObject({ ok: false, problem: 'invalides' });
    expect(confirm(p)).toBe(p);
    expect(phaseOf(confirm(p)).kind).toBe('jugador');
    // Doble confirmació: la segona no fa res.
    const done = confirm(referenceTurn1(newPlay(g, '2026-12-16', 1)));
    expect(confirm(done)).toBe(done);
    expect(done.step).toBe(1);
  });

  it('les pistes surten de la referència, no toquen l’esborrany i cada nivell compta un cop', () => {
    const g = game1();
    const hint = hintFor(g, 0);
    expect(boardCode(hint.shape)).toBe('B1G1N1 G2G3G4');
    expect([...hint.slots].sort()).toEqual([id('B1'), id('N1')].sort());
    expect([...hint.toMove]).toEqual([id('G1')]);
    let p = moves(newPlay(g, '2026-12-16', 1), [['B2', 'new']]);
    const before = p.history;
    p = askHint(askHint(askHint(p)));
    expect(p.hints).toEqual([2, 0, 0]);
    expect(totalHints(p)).toBe(2);
    expect(p.history).toBe(before);
    expect(p.started).toBe(true);
    // A la segona jugada: es mouen el G1 i el N1, i el B1 es queda.
    expect([...hintFor(g, 1).toMove].sort()).toEqual([id('G1'), id('N1')].sort());
    expect(tilesToMove(g.states[1].board, g.states[2].board).size).toBe(0);
  });

  it('en recarregar entre A i B es reprèn sense duplicar cap jugada', () => {
    const g = game1();
    const afterA = robotStep(confirm(referenceTurn1(newPlay(g, '2026-12-16', 1))), g);
    const saved = JSON.parse(JSON.stringify(afterA));
    const restored = parsePlay(saved, g)!;
    expect(restored).not.toBeNull();
    expect(phaseOf(restored)).toEqual({ kind: 'robot', seat: 'B' });
    const next = robotStep(restored, g);
    expect(next.botA).toEqual(afterA.botA);
    expect(next.botB.length).toBe(2);
    expect(next.board.flat().length).toBe(24);
    // Un desat manipulat (una fitxa de més al faristol) es descarta.
    expect(parsePlay({ ...saved, player: [...saved.player, id('B7')] }, g)).toBeNull();
    expect(parsePlay({ ...saved, id: 2 }, g)).toBeNull();
  });

  it('la transició conserva al seu lloc les combinacions que no canvien', () => {
    const g = game1();
    const before = g.states[1].board;
    const after = transitionBoard(before, g.states[2].board);
    expect(boardCode(after)).toBe('V8B8G8N8 B1G1N1 G2G3G4 V5V6V7 N2N3N4N5 B6G6N6 V1V2V3');
  });
});

function boardOfPlay(play: Play): Meld[] {
  return play.board.map((meld) => meld.map((tid) => ALL_TILES.find((t) => t.id === tid)!));
}

describe('desat, ratxa i compartir', () => {
  const result = (day: string, hints = 0, moves = 13, seconds = 150): Result => ({
    day,
    version: 1,
    id: challengeFor(day).id,
    hints,
    turnHints: [hints, 0, 0],
    moves,
    turnMoves: [3, 4, moves - 7],
    seconds,
    at: `${day}T10:00:00.000Z`,
  });

  it('un sol resultat per dia: el primer', () => {
    let store = withResult(emptyStore(), result('2026-12-16', 0, 13));
    store = withResult(store, result('2026-12-16', 2, 30));
    expect(store.results['2026-12-16'].moves).toBe(13);
  });

  it('la ratxa es manté amb pistes i es trenca un dia sense jugar', () => {
    const results = {
      '2026-12-14': result('2026-12-14'),
      '2026-12-15': result('2026-12-15', 4),
      '2026-12-16': result('2026-12-16', 1),
    };
    expect(currentStreak(results, '2026-12-16')).toBe(3);
    expect(currentStreak(results, '2026-12-17')).toBe(3);
    expect(currentStreak(results, '2026-12-18')).toBe(0);
    expect(bestStreak({ ...results, '2026-12-20': result('2026-12-20') })).toBe(3);
  });

  it('una partida començada abans de mitjanit es pot acabar i s’imputa al dia original', () => {
    const g = game1();
    const play = moves(newPlay(g, '2026-12-16', 1), [['B2', 'new']]);
    const store = withPlay(emptyStore(), play);
    const text = JSON.stringify(store);
    const tomorrow = parseStore(text, '2026-12-17');
    expect(pendingEarlierDay(tomorrow, '2026-12-17')).toBe('2026-12-16');
    const done = resultOf({ ...play, step: 7, turnMoves: [3, 4, 6], moves: 13 }, 200, new Date('2026-12-17T00:10:00Z'));
    expect(done.day).toBe('2026-12-16');
    const after = withResult(tomorrow, done);
    expect(Object.keys(after.plays)).toEqual([]);
    expect(after.results['2026-12-16']).toBeDefined();
    // Al cap d'una setmana, la partida a mitges es descarta.
    expect(pendingEarlierDay(parseStore(text, '2026-12-24'), '2026-12-24')).toBeNull();
  });

  it('el text compartit no revela cap fitxa', () => {
    const text = shareText(result('2026-12-16', 1, 15, 222), 3, 'https://eltauler.cat/remigi/remiglific/');
    expect(text).toContain('RemiGlífic · 16/12/2026');
    expect(text).toContain('🟨🟩🟩');
    expect(text).toContain('3 min 42 s');
    expect(text).not.toMatch(/[VBGN][1-8]/);
  });
});

describe('classificació', () => {
  it('ordena per pistes, moviments i temps; tres empats comparteixen posició', () => {
    expect(glyphScore(0, 50, 9000)).toBeGreaterThan(glyphScore(1, 6, 1));
    expect(glyphScore(1, 6, 86_399)).toBeGreaterThan(glyphScore(1, 7, 1));
    expect(glyphScore(1, 7, 100)).toBeGreaterThan(glyphScore(1, 7, 101));
    const row = (rid: string, alias: string, hints: number, moves: number, seconds: number) => ({
      id: rid,
      data: { ...remiglificEntry(alias, { hints, moves, seconds }) },
    });
    const ranked = remiglificRanking([
      row('a', 'Anna', 1, 12, 100),
      row('b', 'Biel', 0, 20, 400),
      row('c', 'Carla', 1, 12, 100),
      row('d', 'Dídac', 1, 12, 99),
      { id: 'e', data: { alias: 'Trampa', hints: 0, moves: 6, seconds: 1, score: 1 } },
    ]);
    expect(ranked.map((r) => [r.alias, r.rank])).toEqual([
      ['Biel', 1],
      ['Dídac', 2],
      ['Anna', 3],
      ['Carla', 3],
    ]);
  });

  it('no publica resultats impossibles', () => {
    expect(() => remiglificEntry('Anna', { hints: 7, moves: 10, seconds: 10 })).toThrow();
    expect(() => remiglificEntry('Anna', { hints: 0, moves: 5, seconds: 10 })).toThrow();
    expect(() => remiglificEntry('Anna', { hints: 0, moves: 6, seconds: 0 })).toThrow();
    expect(Object.keys(remiglificEntry('Anna', { hints: 0, moves: 6, seconds: 10 })).sort()).toEqual(['alias', 'hints', 'moves', 'score', 'seconds']);
  });

  it('dos aparells amb la mateixa data tenen el mateix repte', () => {
    const a = challengeFor(dayKey(new Date('2026-12-20T08:00:00Z')));
    const b = challengeFor(dayKey(new Date('2026-12-20T22:59:00Z')));
    expect(a).toEqual(b);
    const game = parseCatalog(RAW).games[a.id - 1];
    expect(game.id).toBe(a.id);
    expect(HUMAN_STEPS.map((k) => game.steps[k].actor)).toEqual(['jugador', 'jugador', 'jugador']);
  });
});
