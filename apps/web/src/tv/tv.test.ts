import {
  applyMove,
  createEngine,
  type GameState,
  type JokerTile,
  type Meld,
  type NumberTile,
  type Tile,
  type TileColor,
} from '@remigi/core';
import { describe, expect, it, vi } from 'vitest';
import {
  TV_ARCHIVE_KEY,
  TV_ARCHIVE_MAX,
  addToArchive,
  loadArchive,
  markReviewed,
  recordingOf,
  removeFromArchive,
  trimArchive,
  type ArchivedGame,
} from './archive';
import { REVEAL_BUDGET_MS, liveMove, moveTiming, movePlan, newLiveGame, step, turnTiming } from './broadcast';
import { EMPTY_MEMORY, commentTurn, summary, type CommentMemory } from './commentary';
import { deName, displayName, meldName, tilesName, tilesOrCount } from './describe';
import {
  decodeRecording,
  encodeRecording,
  extendRecording,
  moveBetween,
  replayStates,
  resumeRecording,
  type Recording,
} from './recording';
import { MATXA, createAnnouncer, createMatxaClient, parseSse, speakable } from './veus';

function t(color: TileColor, value: number, copy = 'a'): NumberTile {
  return { id: `${color}-${value}-${copy}`, kind: 'number', color, value };
}
const joker = (copy = 'a'): JokerTile => ({ id: `joker-${copy}`, kind: 'joker' });

/** Una partida petita de dos jugadors amb faristols i sac triats. */
function table(racks: Tile[][], board: Meld[] = [], opened = [true, true], bag: Tile[] = [t('black', 13, 'b')]): GameState {
  return {
    seed: 1,
    bag,
    board,
    players: racks.map((rack, i) => ({
      id: `p${i + 1}`,
      name: i === 0 ? 'Anna' : 'Bernat',
      kind: 'ai' as const,
      aiLevel: 'medium',
      rack,
      hasOpened: opened[i] ?? true,
    })),
    currentPlayer: 0,
    turn: 1,
    consecutivePasses: 0,
    status: 'playing',
  };
}

/** Una partida sencera entre bots, amb llavors fixes. */
function playedGame(players = 3): Recording {
  let seed = 99;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const start = newLiveGame(players, random);
  const engine = createEngine({ seed: 5 });
  const moves = [];
  let state = start;
  while (state.status === 'playing' && moves.length < 500) {
    const move = liveMove(state, engine);
    moves.push(move);
    state = applyMove(state, move);
  }
  return { start, moves };
}

function memoryStore() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe('gravació de partides', () => {
  it('codifica i descodifica una partida sencera, que es reprodueix igual', () => {
    const recording = playedGame();
    const encoded = encodeRecording(recording);
    const decoded = decodeRecording(JSON.parse(JSON.stringify(encoded)));
    expect(decoded).not.toBeNull();
    const original = replayStates(recording);
    const again = replayStates(decoded!);
    expect(again).toHaveLength(original.length);
    expect(again[again.length - 1].status).toBe('finished');
    expect(again[again.length - 1].winnerId).toBe(original[original.length - 1].winnerId);
  });

  it('ocupa poc: menys de 20 kB per partida', () => {
    const size = JSON.stringify(encodeRecording(playedGame(4))).length;
    expect(size).toBeLessThan(20_000);
  });

  it('rebutja gravacions malmeses', () => {
    expect(decodeRecording(null)).toBeNull();
    expect(decodeRecording({ v: 2 })).toBeNull();
    const encoded = encodeRecording(playedGame(2));
    expect(decodeRecording({ ...encoded, bag: 'zzz' })).toBeNull();
    expect(decodeRecording({ ...encoded, moves: ['x'] })).toBeNull();
  });

  it('dedueix el moviment entre dos estats: robar o jugar', () => {
    const before = table([[t('red', 1), t('red', 2), t('red', 3), t('blue', 9)], [t('black', 5)]]);
    const drew = applyMove(before, { type: 'draw' });
    expect(moveBetween(before, drew)).toEqual({ type: 'draw' });
    const played = applyMove(before, { type: 'play', board: [[t('red', 1), t('red', 2), t('red', 3)]] });
    expect(moveBetween(before, played)?.type).toBe('play');
    // Un estat que no ve del moviment següent (partida nova) no compta.
    expect(moveBetween(before, { ...drew, seed: 2 })).toBeNull();
  });

  it('va gravant estat rere estat, i torna a començar amb una partida nova', () => {
    const before = table([[t('red', 1), t('red', 2), t('red', 3), t('blue', 9)], [t('black', 5)]]);
    let recording = extendRecording(null, null, before);
    const next = applyMove(before, { type: 'draw' });
    recording = extendRecording(recording, before, next);
    expect(recording.moves).toEqual([{ type: 'draw' }]);
    expect(extendRecording(recording, next, next)).toBe(recording);
    const fresh = { ...before, seed: 7 };
    expect(extendRecording(recording, next, fresh)).toEqual({ start: fresh, moves: [] });
  });

  it('una partida represa continua la gravació desada si porta fins on som', () => {
    const recording = playedGame(2);
    const partial: Recording = { start: recording.start, moves: recording.moves.slice(0, 5) };
    const states = replayStates(partial);
    const resumed = resumeRecording(encodeRecording(partial), states[5]);
    expect(resumed.moves).toHaveLength(5);
    // Si no lliga, es grava des d'on es reprèn.
    const other = resumeRecording(encodeRecording(partial), states[3]);
    expect(other).toEqual({ start: states[3], moves: [] });
  });
});

describe('arxiu de la TV', () => {
  it('desa les partides acabades, la més nova primer, i en guarda un màxim', () => {
    const store = memoryStore();
    const recording = playedGame(2);
    for (let i = 0; i < TV_ARCHIVE_MAX + 3; i++) addToArchive(store, recording, 'lliure', 'p1', 1000 + i);
    const list = loadArchive(store);
    expect(list).toHaveLength(TV_ARCHIVE_MAX);
    expect(list[0].at).toBe(1000 + TV_ARCHIVE_MAX + 2);
    expect(list[0].winner).toBe(0);
    expect(recordingOf(list[0])?.moves).toHaveLength(recording.moves.length);
    expect(removeFromArchive(store, list[0].id)).toHaveLength(TV_ARCHIVE_MAX - 1);
  });

  it('marca com a revisades les partides mirades fins al final', () => {
    const store = memoryStore();
    const recording = playedGame(2);
    const [entry] = addToArchive(store, recording, 'lliure', 'p1', 1000);
    expect(entry.reviewed).toBeUndefined();
    expect(markReviewed(store, entry.id, 5000)[0].reviewed).toBe(5000);
    // Una segona vegada no canvia la data de la primera revisió.
    expect(markReviewed(store, entry.id, 9000)[0].reviewed).toBe(5000);
    expect(loadArchive(store)[0].reviewed).toBe(5000);
  });

  it('quan n’hi ha massa, primer surten les revisades i després les més velles', () => {
    const game = (id: string, reviewed?: number) => ({ id, reviewed }) as ArchivedGame;
    // La més nova primer: «a» acaba d'entrar.
    const list = [game('a'), game('b', 1), game('c'), game('d', 1), game('e')];
    expect(trimArchive(list, 4).map((item) => item.id)).toEqual(['a', 'b', 'c', 'e']);
    expect(trimArchive(list, 3).map((item) => item.id)).toEqual(['a', 'c', 'e']);
    expect(trimArchive(list, 2).map((item) => item.id)).toEqual(['a', 'c']);
    // La que acaba d'entrar no surt mai, encara que estigui revisada.
    expect(trimArchive([game('a', 1), game('b')], 1).map((item) => item.id)).toEqual(['a']);
  });

  it('no desa partides sense moviments i sobreviu a dades malmeses', () => {
    const store = memoryStore();
    expect(addToArchive(store, { start: playedGame(2).start, moves: [] }, 'lliure', undefined)).toEqual([]);
    store.setItem(TV_ARCHIVE_KEY, '{malmès');
    expect(loadArchive(store)).toEqual([]);
  });

  it('si l’emmagatzematge és ple, treu les més velles fins que hi cap', () => {
    const store = memoryStore();
    const recording = playedGame(2);
    addToArchive(store, recording, 'lliure', undefined, 1);
    addToArchive(store, recording, 'lliure', undefined, 2);
    const full = {
      getItem: store.getItem,
      setItem: vi.fn((key: string, value: string) => {
        if ((JSON.parse(value) as unknown[]).length > 1) throw new Error('quota');
        store.setItem(key, value);
      }),
    };
    expect(addToArchive(full, recording, 'directe', undefined, 3)).toHaveLength(1);
    expect(loadArchive(store)[0].origin).toBe('directe');
  });
});

describe('com es diuen les fitxes', () => {
  it('fitxes, còpies repetides i jokers', () => {
    expect(tilesName([t('red', 7)])).toBe('el 7 vermell');
    expect(tilesName([t('blue', 11), t('red', 1)])).toBe('l’11 blau i l’1 vermell');
    expect(tilesName([t('red', 9, 'a'), t('red', 9, 'b'), joker()])).toBe('els dos 9 vermells i un joker');
    expect(tilesOrCount([t('red', 1), t('red', 2), t('red', 3), t('red', 4), t('red', 5)])).toBe('5 fitxes');
  });

  it('grups i escales, també amb joker', () => {
    expect(meldName([t('red', 9), t('blue', 9), t('black', 9)])).toBe('un grup de tres 9');
    expect(meldName([t('orange', 3), joker(), t('orange', 5)])).toBe('una escala groga del 3 al 5');
    expect(meldName([t('blue', 9), t('blue', 10), t('blue', 11)])).toBe('una escala blava del 9 a l’11');
    expect(meldName([t('red', 1), t('blue', 2)])).toBeNull();
  });
});

describe('el comentarista', () => {
  const run = (before: GameState, move: Parameters<typeof applyMove>[1], memory: CommentMemory = EMPTY_MEMORY, index = 3) => {
    const after = applyMove(before, move);
    const best = createEngine().analyze(before).bestPlay;
    return commentTurn({ before, after, move, index, best }, memory);
  };

  it('presenta la partida al primer moviment', () => {
    const before = table([[t('red', 1)], [t('blue', 2)]]);
    const { comment } = run(before, { type: 'draw' }, EMPTY_MEMORY, 0);
    expect(comment.lines[0]).toMatchObject({ speaker: 'elia', at: 'abans' });
    expect(comment.lines[0].text).toContain('Anna i Bernat');
    // La presentació es diu abans del primer moviment; la narració del moviment, mentre es fa.
    expect(comment.lines.filter((line) => line.at === 'abans').map((line) => line.speaker)).toEqual(['elia', 'grau']);
    expect(comment.lines.find((line) => !line.at || line.at === 'durant')?.at).toBe('durant');
  });

  it('robar sense jugada és rutina: es mostra però no es diu', () => {
    const before = table([[t('red', 1), t('blue', 5)], [t('blue', 2)]]);
    const { comment } = run(before, { type: 'draw' });
    expect(comment.error).toBe(false);
    expect(comment.lines).toHaveLength(1);
    expect(comment.lines[0].quiet).toBe(true);
  });

  it('en Grau diu quina jugada ha oblidat qui roba havent-hi jugada', () => {
    const board: Meld[] = [[t('red', 4), t('red', 5), t('red', 6)]];
    const before = table([[t('red', 7), t('red', 8), t('blue', 1)], [t('blue', 2)]], board);
    const { comment, memory } = run(before, { type: 'draw' });
    expect(comment.error).toBe(true);
    const grau = comment.lines.find((line) => line.speaker === 'grau');
    expect(grau?.text).toMatch(/el 7 vermell i el 8 vermell/);
    expect(new Set(comment.missed)).toEqual(new Set(['red-7-a', 'red-8-a']));
    expect(memory.misses.p1).toBe(1);
  });

  it('la sortida oblidada es diu amb les jugades i els punts', () => {
    const before = table(
      [[t('red', 10), t('blue', 10), t('black', 10), t('blue', 1)], [t('blue', 2)]],
      [],
      [false, false],
    );
    const { comment } = run(before, { type: 'draw' });
    const grau = comment.lines.find((line) => line.speaker === 'grau');
    expect(grau?.text).toMatch(/sortida/);
    expect(grau?.text).toMatch(/un grup de tres 10/);
    expect(grau?.text).toMatch(/30 punts/);
    // I l'Èlia hi posa els dos motius possibles: no ho ha vist, o s'ho reserva.
    const elia = comment.lines.filter((line) => line.speaker === 'elia').pop();
    expect(elia?.text).toMatch(/no ho ha vist|descuit|no hagi trobat/);
    expect(elia?.text).toMatch(/reserv|estratègia|guardar/);
  });

  it('els noms compostos dels bots es diuen separats', () => {
    expect(displayName('GuineuAstuta')).toBe('Guineu Astuta');
    expect(displayName('PopVuitMans')).toBe('Pop Vuit Mans');
    expect(displayName('PingüíFred')).toBe('Pingüí Fred');
    expect(displayName('Mireia Roig')).toBe('Mireia Roig');
    expect(deName('Eriçó Punxes')).toBe('d’Eriçó Punxes');
    expect(deName('Bernat')).toBe('de Bernat');
  });

  it('narra la sortida, i avisa quan a algú li queden poques fitxes (i quines)', () => {
    const before = table(
      [[t('red', 10), t('blue', 10), t('black', 10), t('blue', 1), t('orange', 4)], [t('blue', 2)]],
      [],
      [false, false],
    );
    const { comment, memory } = run(before, {
      type: 'play',
      board: [[t('red', 10), t('blue', 10), t('black', 10)]],
    });
    expect(comment.lines[0].text).toMatch(/Anna.*un grup de tres 10.*30 punts\./i);
    // La narració va mentre es baixen les fitxes; l'anàlisi, després.
    expect(comment.lines[0].at).toBe('durant');
    expect(comment.lines.some((line) => /2 fitxes.*: l’1 blau i el 4 groc/.test(line.text) && !line.at)).toBe(true);
    expect(memory.lowTold.p1).toBe(2);
  });

  it('una jugada molt curta és un error, i es marquen les fitxes que faltaven', () => {
    const board: Meld[] = [[t('red', 4), t('red', 5), t('red', 6)]];
    const rack = [t('red', 7), t('blue', 1), t('blue', 2), t('blue', 3), t('black', 9), t('black', 10), t('black', 11), t('orange', 12)];
    const before = table([rack, [t('blue', 9)]], board);
    const { comment } = run(before, { type: 'play', board: [[t('red', 4), t('red', 5), t('red', 6), t('red', 7)]] });
    expect(comment.error).toBe(true);
    expect(comment.lines.some((line) => line.speaker === 'grau' && /podia baixar/.test(line.text))).toBe(true);
    expect(comment.missed).not.toContain('red-7-a');
  });

  it('des de la grada, el joker amagat es diu una sola vegada', () => {
    const before = table([[joker(), t('blue', 5), t('orange', 1)], [t('blue', 2)]]);
    const first = run(before, { type: 'draw' });
    expect(first.comment.lines.some((line) => /joker/.test(line.text))).toBe(true);
    const second = run(before, { type: 'draw' }, first.memory);
    expect(second.comment.lines.some((line) => /joker/.test(line.text))).toBe(false);
  });

  it('el final diu qui guanya, amb quantes fitxes es queden els altres i les errades', () => {
    const before = table([[t('red', 1), t('red', 2), t('red', 3)], [t('blue', 2), t('blue', 9)]]);
    const memory: CommentMemory = { ...EMPTY_MEMORY, misses: { p2: 2 } };
    const { comment } = run(before, { type: 'play', board: [[t('red', 1), t('red', 2), t('red', 3)]] }, memory);
    const text = comment.lines.map((line) => line.text).join(' ');
    expect(text).toMatch(/guanya|victòria|partida guanyada|s’endú la partida/i);
    expect(text).toMatch(/Bernat es queda amb 2 fitxes/);
    expect(text).toMatch(/Errades de la partida: 2 de Bernat/);
  });

  it('el resum diu el sac, qui va al davant i qui no ha sortit', () => {
    const state = table([[t('red', 1)], [t('blue', 2), t('blue', 3)]], [], [true, false]);
    // La frase de qui va al davant té diverses variants.
    expect(summary(state)).toMatch(/^Queda 1 fitxa al sac\. .*Anna.*1 fitxa.* Bernat encara no ha fet la sortida\.$/);
  });

  it('una partida sencera: comentaris deterministes, sense caselles buides', () => {
    const recording = playedGame(4);
    const collect = () => {
      const texts: string[] = [];
      let memory = EMPTY_MEMORY;
      let state = recording.start;
      recording.moves.forEach((move, index) => {
        const result = step(state, move, index, memory);
        memory = result.memory;
        state = result.step.after;
        texts.push(...result.step.comment.lines.map((line) => line.text));
      });
      return texts;
    };
    const texts = collect();
    expect(texts).toEqual(collect());
    expect(texts.length).toBeGreaterThan(recording.moves.length);
    for (const text of texts) {
      expect(text).not.toMatch(/undefined|null|NaN|  |baixa \.|baixa :/);
    }
  });

  it('les jugades es narren de maneres diferents, perquè la retransmissió no es faci monòtona', () => {
    const recording = playedGame(4);
    let memory = EMPTY_MEMORY;
    let state = recording.start;
    const openings = new Set<string>();
    recording.moves.forEach((move, index) => {
      const result = step(state, move, index, memory);
      memory = result.memory;
      state = result.step.after;
      for (const line of result.step.comment.lines) {
        if (line.at === 'durant') openings.add(line.text.split(' ').slice(0, 2).join(' ').replace(/[A-ZÀ-Ú][a-zà-ÿ’]+/g, 'X'));
      }
    });
    expect(openings.size).toBeGreaterThanOrEqual(5);
  });
});

describe('el temps de cada torn', () => {
  it('sense jugada va més ràpid que amb jugada, i robar havent-hi jugada es veu més a poc a poc', () => {
    const sense = turnTiming('sense-jugada');
    const oblidada = turnTiming('oblidada');
    const jugada = turnTiming('jugada');
    expect(sense.sortNumbers + sense.sortColors).toBeLessThan(oblidada.sortNumbers + oblidada.sortColors);
    expect(sense.sortNumbers + sense.sortColors).toBeLessThan(jugada.prepare + jugada.reveal + jugada.holdPlay);
    expect(sense.sortNumbers).toBeGreaterThan(0);
    expect(sense.sortColors).toBeGreaterThan(0);
  });
});

describe('la jugada, pas a pas', () => {
  const tile = (color: 'red' | 'blue' | 'black' | 'orange', value: number, copy = 'a') => ({
    id: `${color}-${value}-${copy}`,
    kind: 'number' as const,
    color,
    value,
  });

  const ids = (board: readonly (readonly { id: string }[])[]) => board.map((meld) => meld.map((t) => t.id));
  const noRepeats = (board: readonly (readonly { id: string }[])[]) => {
    const all = board.flat().map((t) => t.id);
    expect(new Set(all).size).toBe(all.length);
  };

  it('les jugades noves apareixen d’una en una i l’última taula és la definitiva', () => {
    const run = [tile('red', 1), tile('red', 2), tile('red', 3)];
    const after = [run, [tile('blue', 5), tile('blue', 6), tile('blue', 7)], [tile('black', 9), tile('orange', 9), tile('blue', 9)]];
    const plan = movePlan([run], after);
    expect(plan.relocated.size).toBe(0);
    expect(plan.frames.map((f) => f.kind)).toEqual(['completa', 'completa']);
    expect(plan.frames[0].board).toHaveLength(2);
    expect(plan.frames[1].board).toEqual(after);
  });

  it('allargar una jugada no mou cap fitxa de la taula', () => {
    const run = [tile('red', 1), tile('red', 2), tile('red', 3)];
    const plan = movePlan([run], [[...run, tile('red', 4)]]);
    expect(plan.relocated.size).toBe(0);
    expect(plan.frames).toHaveLength(1);
    expect(plan.frames[0].board).toEqual([[...run, tile('red', 4)]]);
    expect(plan.frames[0].fromRack.map((t) => t.id)).toEqual(['red-4-a']);
  });

  it('cada fitxa que canvia de grup s’amplia al seu lloc, es mou i hi queda ampliada fins que el grup és complet', () => {
    const before = [[tile('red', 3), tile('red', 4), tile('red', 5), tile('red', 6)]];
    const after = [
      [tile('red', 3), tile('red', 4), tile('red', 5)],
      [tile('red', 6), tile('blue', 6), tile('black', 6)],
    ];
    const plan = movePlan(before, after);
    expect([...plan.relocated]).toEqual(['red-6-a']);
    expect([...plan.fresh].sort()).toEqual(['black-6-a', 'blue-6-a']);
    expect(plan.frames.map((f) => f.kind)).toEqual(['completa', 'aixeca', 'mou', 'completa']);
    // L'escala escurçada: el 6 hi continua enganxat, al seu lloc, fins que es mou.
    expect(ids(plan.frames[0].board)).toEqual([['red-3-a', 'red-4-a', 'red-5-a', 'red-6-a']]);
    const [, aixeca, mou, completa] = plan.frames;
    expect(aixeca.tiles.map((t) => t.id)).toEqual(['red-6-a']);
    expect([...aixeca.lifted]).toEqual(['red-6-a']);
    expect(ids(aixeca.board)).toEqual([['red-3-a', 'red-4-a', 'red-5-a', 'red-6-a']]);
    expect(ids(mou.board)).toEqual([['red-3-a', 'red-4-a', 'red-5-a'], ['red-6-a']]);
    // El pas «mou» canvia la taula: és el que fa viatjar la fitxa.
    expect(ids(mou.board)).not.toEqual(ids(aixeca.board));
    expect([...mou.lifted]).toEqual(['red-6-a']);
    expect([...completa.lifted]).toEqual(['red-6-a']);
    expect(completa.fromRack.map((t) => t.id).sort()).toEqual(['black-6-a', 'blue-6-a']);
    expect(completa.board).toEqual(after);
    plan.frames.forEach((frame) => noRepeats(frame.board));
  });

  it('en una reordenació gran, les fitxes es mouen d’una en una i les que esperen es queden on eren', () => {
    const before = [
      [tile('red', 7), tile('blue', 7), tile('black', 7), tile('orange', 7)],
      [tile('blue', 3), tile('blue', 4), tile('blue', 5)],
    ];
    // El 7 blau va a l'escala blava, el 7 groc a un grup nou amb el 7 vermell (b) i el 7 negre (b) del faristol.
    const after = [
      [tile('red', 7), tile('blue', 7), tile('black', 7)],
      [tile('blue', 3), tile('blue', 4), tile('blue', 5), tile('blue', 6), tile('blue', 7, 'b')],
      [tile('orange', 7), tile('red', 7, 'b'), tile('black', 7, 'b')],
    ];
    const plan = movePlan(before, after);
    expect([...plan.relocated]).toEqual(['orange-7-a']);
    const kinds = plan.frames.map((f) => f.kind);
    expect(kinds).toEqual(['completa', 'completa', 'aixeca', 'mou', 'completa']);
    expect(plan.frames[0].board[0].map((t) => t.id)).toContain('red-7-a');
    // Mentre no es mou, el 7 groc es queda enganxat al seu grup d'abans; en moure's, marxa.
    expect(ids(plan.frames[2].board)).toContainEqual(['red-7-a', 'blue-7-a', 'black-7-a', 'orange-7-a']);
    expect(ids(plan.frames[3].board)).toContainEqual(['red-7-a', 'blue-7-a', 'black-7-a']);
    expect(plan.frames[plan.frames.length - 1].board).toEqual(after);
    plan.frames.forEach((frame) => noRepeats(frame.board));
    for (const frame of plan.frames) expect(frame.groups).toBe(3);
  });

  it('una jugada desfeta del tot: el que en queda espera al final i cada fitxa es mou al seu grup', () => {
    const before = [[tile('red', 5), tile('red', 6), tile('red', 7)]];
    const after = [
      [tile('red', 5), tile('blue', 5), tile('black', 5)],
      [tile('red', 6), tile('blue', 6), tile('black', 6)],
      [tile('red', 7), tile('blue', 7), tile('black', 7)],
    ];
    const plan = movePlan(before, after);
    expect(plan.relocated.size).toBe(3);
    expect(plan.frames.filter((f) => f.kind === 'aixeca').map((f) => f.tiles[0].id)).toEqual(['red-5-a', 'red-6-a', 'red-7-a']);
    expect(ids(plan.frames[0].board)).toEqual([['red-5-a', 'red-6-a', 'red-7-a']]);
    expect(plan.frames[plan.frames.length - 1].board).toEqual(after);
    plan.frames.forEach((frame) => noRepeats(frame.board));
  });

  it('cada fitxa es queda ampliada 3 s; amb moltes, tot s’escurça però la jugada no s’allarga gaire', () => {
    const run = (n: number) => Array.from({ length: n }, (_, i) => tile('red', i + 1));
    const few = movePlan([run(3)], [[tile('red', 1), tile('blue', 1), tile('black', 1)], [tile('red', 2), tile('red', 3), tile('red', 4)]]);
    expect(moveTiming(few.frames)).toEqual({ lift: 3000, move: 1100, complete: 1600 });
    // Una reordenació gran: 12 fitxes, cadascuna a un grup nou amb dues del faristol.
    const before = [run(12)];
    const after = run(12).map((t) => [t, tile('blue', t.value), tile('black', t.value)]);
    const big = movePlan(before, after);
    expect(big.relocated.size).toBe(12);
    // Més de ONE_BY_ONE_MAX: les del mateix grup alhora (aquí, una per grup igualment).
    expect(big.frames.filter((f) => f.kind === 'aixeca').length).toBe(12);
    const pace = moveTiming(big.frames);
    expect(pace.lift).toBeLessThan(3000);
    expect(pace.lift).toBeGreaterThanOrEqual(800);
    const total = big.frames.reduce((sum, f) => sum + (f.kind === 'aixeca' ? pace.lift : f.kind === 'mou' ? pace.move : pace.complete), 0);
    // Sense escurçar serien 68 s; amb els mínims, no gaire més del pressupost.
    expect(total).toBeLessThan(REVEAL_BUDGET_MS * 1.2);
  });

  it('en una reordenació gran, les fitxes que van al mateix grup s’aixequen alhora', () => {
    const before = [
      Array.from({ length: 9 }, (_, i) => tile('red', i + 1)),
      Array.from({ length: 9 }, (_, i) => tile('blue', i + 1)),
    ];
    // Cada parella vermella i blava del mateix número fa grup amb el negre del faristol.
    const after = Array.from({ length: 9 }, (_, i) => [tile('red', i + 1), tile('blue', i + 1), tile('black', i + 1)]);
    const plan = movePlan(before, after);
    expect(plan.relocated.size).toBe(18);
    const lifts = plan.frames.filter((f) => f.kind === 'aixeca');
    expect(lifts).toHaveLength(9);
    expect(lifts.every((f) => f.tiles.length === 2)).toBe(true);
    expect(plan.frames[plan.frames.length - 1].board).toEqual(after);
    plan.frames.forEach((frame) => noRepeats(frame.board));
  });

  it('dues fitxes iguals que el motor intercanvia no compten com a mogudes', () => {
    const a = tile('red', 7, 'a');
    const b = tile('red', 7, 'b');
    const before = [
      [a, tile('blue', 7), tile('black', 7)],
      [tile('red', 5), tile('red', 6), b],
    ];
    // La taula es veu igual, però el motor ha deixat cada 7 vermell on era l'altre, i allarga l'escala.
    const after = [
      [b, tile('blue', 7), tile('black', 7)],
      [tile('red', 5), tile('red', 6), a, tile('red', 8)],
    ];
    const plan = movePlan(before, after);
    expect(plan.relocated.size).toBe(0);
    expect(plan.frames.map((f) => f.kind)).toEqual(['completa']);
    expect(plan.frames[0].fromRack.map((t) => t.id)).toEqual(['red-8-a']);
  });
});

describe('veus Matxa', () => {
  it('llegeix els esdeveniments del flux SSE', () => {
    const { events, rest } = parseSse('data: {"msg":"estimation"}\n\ndata: {"msg":"process_completed","success":true}\n\ndata: {"msg');
    expect(events.map((ev) => ev.msg)).toEqual(['estimation', 'process_completed']);
    expect(rest).toBe('data: {"msg');
  });

  it('fa la crida de Gradio (accent i síntesi) i retorna l’adreça del WAV', async () => {
    const calls: { url: string; body?: unknown }[] = [];
    const fake = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      if (url.endsWith('/queue/join')) return new Response(JSON.stringify({ event_id: 'e1' }));
      const done = { msg: 'process_completed', event_id: 'e1', success: true, output: { data: [{ url: 'https://x/audio.wav' }] } };
      return new Response(`data: ${JSON.stringify(done)}\n\n`);
    });
    const client = createMatxaClient(fake, 'https://matxa');
    await expect(client.synthesize('Hola', 'grau')).resolves.toBe('https://x/audio.wav');
    const joins = calls.filter((call) => call.url === 'https://matxa/gradio_api/queue/join');
    expect(joins[0].body).toMatchObject({ fn_index: 3, data: ['central'] });
    expect(joins[1].body).toMatchObject({ fn_index: 0 });
    expect((joins[1].body as { data: unknown[] }).data.slice(0, 3)).toEqual(['Hola', 'central', 'grau']);
  });

  it('una frase tallada mentre se sintetitzava ja no sona', async () => {
    let resolve: (url: string) => void = () => {};
    const client = { synthesize: vi.fn(() => new Promise<string>((done) => (resolve = done))) };
    const play = vi.fn(() => Promise.resolve());
    vi.stubGlobal(
      'Audio',
      class {
        play = play;
        pause = vi.fn();
      },
    );
    vi.stubGlobal('window', {});
    try {
      const announcer = createAnnouncer('matxa', client);
      const speaking = announcer.speak('Hola', 'elia');
      announcer.cancel();
      resolve('https://x/audio.wav');
      await speaking;
      expect(play).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('si Matxa no respon, s’espera i s’hi torna fins que respon: mai cap altra veu', async () => {
    let calls = 0;
    const client = {
      synthesize: vi.fn(() => (++calls < 3 ? Promise.reject(new Error('dorm')) : Promise.resolve('https://x/a.wav'))),
    };
    const play = vi.fn(() => Promise.resolve());
    const speak = vi.fn();
    vi.stubGlobal(
      'Audio',
      class {
        play = play;
        pause = vi.fn();
        onended: (() => void) | null = null;
        constructor() {
          // El so «s'acaba» de seguida.
          setTimeout(() => this.onended?.(), 0);
        }
      },
    );
    vi.stubGlobal('window', { speechSynthesis: { speak, cancel: vi.fn(), getVoices: () => [] } });
    const waiting: boolean[] = [];
    const sleeps: number[] = [];
    try {
      const announcer = createAnnouncer('matxa', client, {
        onWaiting: (value) => waiting.push(value),
        sleep: async (ms) => void sleeps.push(ms),
      });
      await announcer.speak('Hola', 'grau');
      expect(client.synthesize).toHaveBeenCalledTimes(3);
      expect(sleeps).toEqual([2000, 4000]);
      expect(waiting).toEqual([true, true, false]);
      expect(play).toHaveBeenCalledTimes(1);
      expect(speak).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('una espera de Matxa es talla en posar pausa', async () => {
    const client = { synthesize: vi.fn(() => Promise.reject(new Error('dorm'))) };
    const announcer = createAnnouncer('matxa', client);
    const speaking = announcer.speak('Hola', 'elia');
    await new Promise((resolve) => setTimeout(resolve, 10));
    announcer.cancel();
    await speaking;
    expect(client.synthesize).toHaveBeenCalledTimes(1);
  });

  it('una baixada encallada caduca i la frase es torna a generar', async () => {
    vi.useFakeTimers();
    try {
      const client = { synthesize: vi.fn().mockResolvedValue('https://x/a.wav') };
      const prefetch = vi.fn<(url: string, signal: AbortSignal) => Promise<Blob>>()
        .mockImplementationOnce(() => new Promise(() => {}))
        .mockResolvedValueOnce(new Blob(['àudio']));
      const announcer = createAnnouncer('matxa', client, { prefetch });
      const first = announcer.ready('Hola', 'elia');
      await vi.advanceTimersByTimeAsync(MATXA.DOWNLOAD_TIMEOUT_MS);
      expect(await first).toBe(false);
      expect(prefetch.mock.calls[0][1].aborted).toBe(true);
      expect(await announcer.ready('Hola', 'elia')).toBe(true);
      expect(client.synthesize).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('descarta el WAV si no es reprodueix i torna a sintetitzar la frase', async () => {
    const client = { synthesize: vi.fn().mockResolvedValueOnce('https://x/vell.wav').mockResolvedValueOnce('https://x/nou.wav') };
    const played: string[] = [];
    vi.stubGlobal('Audio', class {
      onended: (() => void) | null = null;
      pause = vi.fn();
      constructor(private readonly url: string) {}
      async play() {
        played.push(this.url);
        if (this.url.endsWith('vell.wav')) throw new Error('àudio invàlid');
        this.onended?.();
      }
    });
    try {
      const announcer = createAnnouncer('matxa', client, { sleep: async () => {} });
      expect(await announcer.ready('Hola', 'elia')).toBe(true);
      await announcer.speak('Hola', 'elia');
      expect(client.synthesize).toHaveBeenCalledTimes(2);
      expect(played).toEqual(['https://x/vell.wav', 'https://x/nou.wav']);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('prepara un resultat i en reutilitza l’àudio desat en una altra sessió', async () => {
    const saved = new Map<string, Blob>();
    const voiceStore = {
      get: vi.fn(async (key: string) => saved.get(key)),
      put: vi.fn(async (key: string, audio: Blob) => { saved.set(key, audio); }),
      remove: vi.fn(async (key: string) => { saved.delete(key); }),
    };
    const synthesize = vi.fn(async () => 'https://x/estrelles.wav');
    const prefetch = vi.fn(async () => new Blob(['àudio']));
    const played: string[] = [];
    vi.stubGlobal('Audio', class {
      onended: (() => void) | null = null;
      pause = vi.fn();
      constructor(private readonly url: string) {}
      async play() {
        played.push(this.url);
        if (played.length === 2) throw new Error('àudio desat malmès');
        this.onended?.();
      }
    });
    try {
      const options = { prefetch, voiceStore, sleep: async () => {} };
      const first = createAnnouncer('matxa', { synthesize }, options);
      first.prepare('Dues estrelles.', 'grau', true);
      await first.speak('Dues estrelles.', 'grau', true);
      expect(synthesize).toHaveBeenCalledTimes(1);
      expect(voiceStore.put).toHaveBeenCalledTimes(1);

      const reopened = createAnnouncer('matxa', { synthesize }, options);
      await reopened.speak('Dues estrelles.', 'grau', true);
      expect(played).toHaveLength(3);
      expect(voiceStore.remove).toHaveBeenCalledTimes(1);
      expect(synthesize).toHaveBeenCalledTimes(2);
      expect(prefetch).toHaveBeenCalledTimes(2);

      const third = createAnnouncer('matxa', { synthesize }, options);
      await third.speak('Dues estrelles.', 'grau', true);
      expect(played).toHaveLength(4);
      expect(synthesize).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('els símbols es diuen amb paraules', () => {
    expect(speakable('Precisió del 90 %, Marta.')).toBe('Precisió del 90 per cent, Marta.');
    expect(speakable('Partida del dia #12 · dilluns')).toBe('Partida del dia número 12, dilluns');
  });

  it('fa unes quantes frases alhora, i la que ha de sonar passa davant de les preparades', async () => {
    const started: string[] = [];
    const finish = new Map<string, (url: string) => void>();
    const client = () => ({
      synthesize: vi.fn(
        (text: string) =>
          new Promise<string>((resolve) => {
            started.push(text);
            finish.set(text, resolve);
          }),
      ),
    });
    const announcer = createAnnouncer('matxa', [client(), client()]);
    for (const text of ['u', 'dos', 'tres', 'quatre']) announcer.prepare(text, 'elia');
    // Dues sessions: dues frases alhora.
    expect(started).toEqual(['u', 'dos']);
    // «quatre» s'ha de dir ara: passa davant de «tres».
    const ready = announcer.ready('quatre', 'elia');
    void announcer.speak('quatre', 'elia');
    finish.get('u')!('https://x/u.wav');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(started).toEqual(['u', 'dos', 'quatre']);
    finish.get('quatre')!('https://x/4.wav');
    expect(await ready).toBe(true);
    announcer.cancel();
  });

  it('sense veu, el locutor no diu res ni fa cap crida', async () => {
    const client = { synthesize: vi.fn() };
    const announcer = createAnnouncer('cap', client);
    await announcer.speak('Hola', 'elia');
    announcer.prepare('Hola', 'elia');
    expect(client.synthesize).not.toHaveBeenCalled();
  });
});
