import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { it } from 'vitest';
import { parseCatalog, SINGLE_VERSION } from './cataleg';
import { emptyStore, parseStore, resultOf, withResult } from './desat';
import {
  applyMove, askHint, confirm, draftOf, hintFor, newPlay, parsePlay, pendingMoves, phaseOf, undo,
} from './partida';
import { remiglificEntry } from './ranking';
import { createSolver } from './solver';
import { canonicalKey, verifyGame } from './verificacio';

const catalog = parseCatalog(JSON.parse(readFileSync(new URL('./cataleg/RemiGlific-v2.json', import.meta.url), 'utf8')));
const day = '2026-12-18';

it('els 365 reptes són diferents i tenen una única parella i un únic repartiment', () => {
  const solver = createSolver();
  assert.equal(catalog.version, SINGLE_VERSION);
  assert.equal(catalog.games.length, 365);
  assert.equal(new Set(catalog.games.map(canonicalKey)).size, 365);
  for (const game of catalog.games) {
    const report = verifyGame(game, solver);
    assert.deepEqual(report.problems, [], 'Repte ' + game.id);
    assert.equal(report.robotSteps, 0);
    assert.equal(report.turns.length, 1);
    assert.equal(report.turns[0].pairsExamined, 6);
    assert.equal(report.turns[0].validPairs.length, 1);
  }
}, 30_000);

it('cada mínim es pot assolir fitxa a fitxa i el resultat compleix el contracte de Firestore', () => {
  for (const game of catalog.games) {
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
