import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { it } from 'vitest';
import { nextDraw } from './atzar';
import { parseCatalog, reconstructSingle, SINGLE_VERSION } from './cataleg';
import { emptyStore, parseStore, resultOf, withResult } from './desat';
import { splitCodes } from './fitxes';
import {
  applyMove, askHint, confirm, draftOf, hintFor, newPlay, parsePlay, pendingMoves, phaseOf, undo,
} from './partida';
import { remiglificEntry } from './ranking';
import { runDirection } from './sentit';
import { createSolver, hasRackMeld } from './solver';
import { canonicalKey, verifyGame } from './verificacio';

const catalog = parseCatalog(JSON.parse(readFileSync(new URL('./cataleg/RemiGlific-v2.json', import.meta.url), 'utf8')));
const practice = parseCatalog(JSON.parse(readFileSync(new URL('./cataleg/RemiGlific-dau.json', import.meta.url), 'utf8')));
const games = [...catalog.games, ...practice.games];
const day = '2026-12-18';

it('descarta escales i grups del faristol encara que estiguin desordenats o hi sobri una fitxa', () => {
  const solver = createSolver();
  for (const record of [
    { id: 157, board: 'B1G1N1 G4G5G6 N4N5N6 B2B3B4B5', player: 'V5N3V4V6', solution: 'V4G4N4 V6G6N6 B5G5N5 B1G1N1 B2B3B4' },
    { id: 174, board: 'V5B5G5 G1G2G3 B1B2B3 N2N3N4N5', player: 'V3V2B4V1', solution: 'B2G2N2 N3N4N5 V1B1G1 V5B5G5 V3B3G3' },
    { id: 186, board: 'V6V7V8 V5B5G5N5 N2N3N4 V4B4G4', player: 'V3G6N6B6', solution: 'V4V5V6V7V8 N2N3N4N5 B4B5B6 G4G5G6' },
  ]) {
    const report = verifyGame(reconstructSingle(record), solver);
    assert.equal(report.turns[0].validPairs.length, 1);
    assert.deepEqual(report.problems, ['el faristol ja conté un grup o una escala']);
  }
  assert.ok(hasRackMeld(splitCodes('N8N6N5N7')!));
  assert.ok(hasRackMeld(splitCodes('G8N8V8B8')!));
  assert.ok(!hasRackMeld(splitCodes('N8N1N2B1')!));
  assert.ok(!hasRackMeld(splitCodes('V2B3V4V5')!));
});

it('els 365 reptes diaris i els 200 del dau són diferents i tenen una única parella i un únic repartiment', () => {
  const solver = createSolver();
  assert.equal(catalog.version, SINGLE_VERSION);
  assert.equal(catalog.games.length, 365);
  assert.equal(practice.version, SINGLE_VERSION);
  assert.equal(practice.games.length, 200);
  assert.equal(new Set(games.map(canonicalKey)).size, games.length);
  for (const game of games) {
    const report = verifyGame(game, solver);
    assert.deepEqual(report.problems, [], 'Repte ' + game.id);
    assert.equal(report.robotSteps, 0);
    assert.equal(report.turns.length, 1);
    assert.equal(report.turns[0].pairsExamined, 6);
    assert.equal(report.turns[0].validPairs.length, 1);
  }
}, 30_000);

it('barreja els sentits de les escales sense girar grups ni alterar el joc', () => {
  for (const game of games) {
    const { board } = game.states[0];
    const original = JSON.stringify(board);
    const descending = runDirection(board, game.id);
    const runs = board.filter(row => row[0].kind === 'number' && row[1].kind === 'number' && row[0].value !== row[1].value);
    if (runs.length >= 2) assert.equal(new Set(runs.map(descending)).size, 2);
    for (const row of board) if (!runs.includes(row)) assert.equal(descending(row), false);
    assert.deepEqual(board.map(descending), board.map(runDirection(board, game.id)));
    assert.equal(JSON.stringify(board), original);
  }
  const game = catalog.games[0];
  const start = newPlay(game, day, SINGLE_VERSION);
  const extended = applyMove(start, 'orange-2-a', { kind: 'meld', index: 2 }).play;
  const before = draftOf(start)!.board;
  const after = draftOf(extended)!.board;
  assert.equal(after[2].length, before[2].length + 1);
  const variants = new Set<boolean>();
  for (let seed = 0; seed < 12; seed++) {
    const descending = runDirection(before, seed);
    variants.add(descending(before[2]));
    assert.equal(descending(after[2]), descending(before[2]));
  }
  assert.equal(variants.size, 2);
});

it('el dau exhaureix tots els taulers i evita repetir el darrer quan enceta un altre cicle', () => {
  const size = practice.games.length;
  let history: number[] = [];
  for (let i = 0; i < size; i++) {
    const draw = nextDraw(size, history, () => 0.999);
    assert.equal(draw.id, size - i);
    history = draw.history;
  }
  assert.equal(new Set(history).size, size);
  assert.deepEqual(nextDraw(size, history, () => 0), { id: 2, history: [2] });
  for (const invalid of [null, {}, [1, 1], [1, 0], [1, size + 1], [1, '2']]) {
    assert.deepEqual(nextDraw(size, invalid, () => 0), { id: 1, history: [1] });
  }
  assert.deepEqual(nextDraw(1, [1]), { id: 1, history: [1] });
});

it('cada mínim es pot assolir fitxa a fitxa i el resultat diari compleix el contracte de Firestore', () => {
  for (const game of games) {
    const hint = hintFor(game, 0);
    const moves = hint.toMove.size + hint.slots.size;
    assert.equal(hint.slots.size, 2);
    assert.ok(moves >= 6 && moves <= 8);
    let play = newPlay(game, day, SINGLE_VERSION);
    const hints = game.id % 3;
    for (let i = 0; i < hints; i++) play = askHint(play);
    // Reconstrueix cada combinació al voltant de les fitxes que queden quietes.
    for (const meld of game.states[1].board) {
      const moving = (id: string) => hint.toMove.has(id) || hint.slots.has(id);
      let anchor = meld.find((t) => !moving(t.id))?.id;
      for (const { id } of meld) {
        if (!moving(id)) continue;
        const index = draftOf(play)!.board.findIndex((m) => m.some((t) => t.id === anchor));
        const r = applyMove(play, id, index < 0 ? { kind: 'new' } : { kind: 'meld', index });
        assert.equal(r.refused, undefined, 'Repte ' + game.id);
        play = r.play;
        anchor ??= id;
      }
    }
    assert.equal(pendingMoves(play), moves);
    const done = confirm(play);
    assert.equal(phaseOf(done).kind, 'final', 'Repte ' + game.id);
    assert.equal(done.player.length, 2);
    if (practice.games.includes(game)) continue;
    const result = resultOf(done, 72);
    const saved = parseStore(JSON.stringify(withResult(emptyStore(), result)), day);
    assert.deepEqual(saved.results[day], result);
    assert.deepEqual(remiglificEntry('Anna', result), {
      alias: 'Anna', hints, moves, seconds: 72,
      score: (6 - hints) * 100_000_000 + (999 - moves) * 100_000 + 99_999 - 72,
    });
  }
}, 30_000);

it('desar i desfer conserva les dues pistes i el faristol, sense dividir escales automàticament', () => {
  const game = catalog.games[0];
  const start = newPlay(game, day, SINGLE_VERSION);
  const hinted = askHint(askHint(askHint(start)));
  assert.deepEqual(hinted.hints, [2]);
  const middle = start.board[0][1];
  const moved = applyMove(hinted, middle, { kind: 'new' }).play;
  assert.equal(draftOf(moved)!.board.length, start.board.length + 1);
  const loaded = parsePlay(JSON.parse(JSON.stringify(moved)), game)!;
  assert.ok(loaded);
  assert.equal(applyMove(loaded, middle, { kind: 'rack' }).refused, 'antiga');
  assert.deepEqual(undo(loaded).history, start.history);
  assert.deepEqual(undo(loaded).hints, [2]);
  assert.equal(parsePlay({ ...moved, version: 1 }, game), null);
  assert.equal(parsePlay({ ...moved, hints: [3] }, game), null);
  const one = applyMove(loaded, start.player[0], { kind: 'new' }).play;
  const two = applyMove(one, start.player[1], { kind: 'new' }).play;
  assert.equal(applyMove(two, start.player[2], { kind: 'new' }).refused, 'tercera');
  assert.equal(phaseOf(confirm(two)).kind, 'jugador');
});
