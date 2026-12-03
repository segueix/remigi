import type { GameState, Meld, NumberTile, Tile, TileColor } from '@remigi/core';
import { describe, expect, it } from 'vitest';
import {
  findAutoMeldIndex,
  hasChanges,
  insertSmart,
  invalidMeldIndexes,
  missingOpeningPoints,
  moveTile,
  openingPoints,
  playedTileIds,
  restoreDraft,
  serializeDraft,
  startTurn,
  toMove,
  type TurnDraft,
} from './turnDraft';

function t(color: TileColor, value: number, copy = 'a'): NumberTile {
  return { id: `${color}-${value}-${copy}`, kind: 'number', color, value };
}

const joker: Tile = { id: 'joker-a', kind: 'joker' };

/** Esborrany directe: `board` és la taula de treball i `locked` el que ja hi era. */
function draft(board: Meld[], rack: Tile[], locked: string[] = []): TurnDraft {
  return { board, rack, locked: new Set(locked) };
}

const ids = (melds: Meld[]) => melds.map((m) => m.map((x) => x.id));

describe('inici del torn', () => {
  it('copia la taula i el faristol, i bloqueja les fitxes que ja hi eren', () => {
    const state = {
      board: [[t('red', 1), t('blue', 1), t('black', 1)]],
      players: [{ rack: [t('orange', 5)] }, { rack: [t('red', 9)] }],
    } as unknown as GameState;

    const d = startTurn(state, 0);
    expect(d.rack.map((x) => x.id)).toEqual(['orange-5-a']);
    expect(d.locked.has('red-1-a')).toBe(true);
    expect(d.locked.has('orange-5-a')).toBe(false);

    // La còpia és independent: tocar-la no ha de modificar l'estat del motor.
    d.board[0].push(t('orange', 1));
    expect(state.board[0]).toHaveLength(3);
  });
});

describe('inserció intel·ligent', () => {
  it('col·loca la fitxa a la posició que fa vàlida la jugada', () => {
    const run = [t('red', 7), t('red', 8), t('red', 9)];
    expect(insertSmart(run, t('red', 6)).map((x) => x.id)[0]).toBe('red-6-a');
    expect(insertSmart(run, t('red', 10)).map((x) => x.id)[3]).toBe('red-10-a');
  });

  it('completa un grup i accepta jokers', () => {
    const group = [t('red', 5), t('blue', 5), t('black', 5)];
    expect(insertSmart(group, t('orange', 5))).toHaveLength(4);
    expect(insertSmart([t('red', 7), t('red', 9)], joker).map((x) => x.id)).toEqual([
      'red-7-a',
      'joker-a',
      'red-9-a',
    ]);
  });

  it('si cap posició no la fa vàlida, la deixa al final', () => {
    const run = [t('red', 7), t('red', 8), t('red', 9)];
    expect(insertSmart(run, t('blue', 2)).map((x) => x.id)[3]).toBe('blue-2-a');
  });
});

describe('moure fitxes', () => {
  it('del faristol a una jugada nova i a una d’existent', () => {
    const d = draft([[t('red', 7), t('red', 8), t('red', 9)]], [t('red', 6), t('blue', 2)]);

    const nova = moveTile(d, 'blue-2-a', { kind: 'new' });
    expect(ids(nova.board)[1]).toEqual(['blue-2-a']);
    expect(nova.rack.map((x) => x.id)).toEqual(['red-6-a']);

    const dins = moveTile(d, 'red-6-a', { kind: 'meld', index: 0 });
    expect(ids(dins.board)[0]).toEqual(['red-6-a', 'red-7-a', 'red-8-a', 'red-9-a']);
  });

  it('torna al faristol una fitxa jugada aquest torn', () => {
    const d = draft([[t('red', 7)]], []);
    expect(moveTile(d, 'red-7-a', { kind: 'rack' }).rack.map((x) => x.id)).toEqual(['red-7-a']);
  });

  it('no deixa endur-se una fitxa que ja era a la taula', () => {
    const d = draft([[t('red', 7), t('red', 8), t('red', 9)]], [], [
      'red-7-a',
      'red-8-a',
      'red-9-a',
    ]);
    expect(moveTile(d, 'red-8-a', { kind: 'rack' })).toBe(d);
  });

  it('elimina la jugada que es queda sense fitxes', () => {
    const d = draft([[t('red', 7)], [t('blue', 1), t('blue', 2), t('blue', 3)]], []);
    const after = moveTile(d, 'red-7-a', { kind: 'rack' });
    expect(after.board).toHaveLength(1);
    expect(ids(after.board)[0]).toEqual(['blue-1-a', 'blue-2-a', 'blue-3-a']);
  });

  /**
   * Cas subtil: si en treure la fitxa la seva jugada queda buida i desapareix,
   * les jugades següents es desplacen i l'índex de destinació que venia de la
   * interfície ja no assenyala el mateix lloc.
   */
  it('ajusta l’índex de destinació quan una jugada anterior desapareix', () => {
    const d = draft([[t('red', 6)], [t('red', 7), t('red', 8), t('red', 9)]], []);
    const after = moveTile(d, 'red-6-a', { kind: 'meld', index: 1 });
    expect(after.board).toHaveLength(1);
    expect(ids(after.board)[0]).toEqual(['red-6-a', 'red-7-a', 'red-8-a', 'red-9-a']);
  });

  it('parteix una escala quan se’n treu una fitxa interior', () => {
    const run = Array.from({ length: 7 }, (_, index) => t('red', index + 1));
    const d = draft([run], [t('blue', 9)]);
    const after = moveTile(d, 'red-4-a', { kind: 'new' });

    expect(ids(after.board)).toEqual([
      ['red-1-a', 'red-2-a', 'red-3-a'],
      ['red-5-a', 'red-6-a', 'red-7-a'],
      ['red-4-a'],
    ]);
  });

  it('parteix una escala si s’hi afegeix un número repetit al mig', () => {
    const d = draft(
      [[t('red', 1), t('red', 2), t('red', 3), t('red', 4), t('red', 5)]],
      [t('red', 3, 'b')],
    );
    const after = moveTile(d, 'red-3-b', { kind: 'meld', index: 0 });

    expect(ids(after.board)).toEqual([
      ['red-1-a', 'red-2-a', 'red-3-a'],
      ['red-3-b', 'red-4-a', 'red-5-a'],
    ]);
  });

  it('parteix una escala amb joker si s’hi afegeix un número repetit al mig', () => {
    const d = draft(
      [[t('red', 3), t('red', 4), t('red', 5), joker, t('red', 7), t('red', 8)]],
      [t('red', 5, 'b'), t('red', 4, 'b')],
    );
    const after = moveTile(d, 'red-5-b', { kind: 'meld', index: 0 });
    expect(ids(after.board)).toEqual([
      ['red-3-a', 'red-4-a', 'red-5-a'],
      ['red-5-b', 'joker-a', 'red-7-a', 'red-8-a'],
    ]);
    expect(invalidMeldIndexes(after).size).toBe(0);

    // El joker a la primera meitat, i a la punta de l'escala.
    const jokerFirst = draft([[joker, t('red', 4), t('red', 5), t('red', 6)]], [t('red', 4, 'b')]);
    expect(ids(moveTile(jokerFirst, 'red-4-b', { kind: 'meld', index: 0 }).board)).toEqual([
      ['joker-a', 'red-4-a'],
      ['red-4-b', 'red-5-a', 'red-6-a'],
    ]);
  });

  it('el número que fa el joker hi entra al seu lloc i el joker passa a la punta', () => {
    const d = draft([[t('red', 3), t('red', 4), joker, t('red', 6), t('red', 7)]], [t('red', 5)]);
    const after = moveTile(d, 'red-5-a', { kind: 'meld', index: 0 });
    expect(ids(after.board)).toEqual([
      ['red-3-a', 'red-4-a', 'red-5-a', 'red-6-a', 'red-7-a', 'joker-a'],
    ]);
  });

  it('el doble toc també parteix una escala amb joker', () => {
    const d = draft(
      [[t('red', 3), t('red', 4), t('red', 5), joker, t('red', 7)]],
      [t('red', 4, 'b')],
      ['red-3-a', 'red-4-a', 'red-5-a', 'joker-a', 'red-7-a'],
    );
    expect(findAutoMeldIndex(d, 'red-4-b')).toBe(0);
  });

  it('també separa 1-2-3 + un altre 2 en 1-2 i 2-3', () => {
    const d = draft([[t('red', 1), t('red', 2), t('red', 3)]], [t('red', 2, 'b')]);
    const after = moveTile(d, 'red-2-b', { kind: 'meld', index: 0 });

    expect(ids(after.board)).toEqual([
      ['red-1-a', 'red-2-a'],
      ['red-2-b', 'red-3-a'],
    ]);
  });

  it('troba el grup de tres iguals per afegir-hi el quart color', () => {
    const d = draft(
      [[t('red', 5), t('blue', 5), t('black', 5)]],
      [t('orange', 5)],
    );

    expect(findAutoMeldIndex(d, 'orange-5-a')).toBe(0);
  });

  it('troba una jugada compatible per al doble toc, inclosa una parcial', () => {
    const partial = draft([[t('red', 1)]], [t('red', 2)]);
    expect(findAutoMeldIndex(partial, 'red-2-a')).toBe(0);

    const complete = draft([[t('red', 7), t('red', 8), t('red', 9)]], [t('red', 6)]);
    expect(findAutoMeldIndex(complete, 'red-6-a')).toBe(0);

    const none = draft([[t('red', 7), t('red', 8), t('red', 9)]], [t('blue', 2)]);
    expect(findAutoMeldIndex(none, 'blue-2-a')).toBeNull();
  });

  it('prioritza una jugada nova en curs encara que una jugada antiga quedaria vàlida', () => {
    const d = draft(
      [
        [t('red', 7), t('red', 8), t('red', 9)],
        [t('red', 5)],
      ],
      [t('red', 6)],
      ['red-7-a', 'red-8-a', 'red-9-a'],
    );

    // El 6 faria vàlida 6-7-8-9, però primer ha de continuar 5-6.
    expect(findAutoMeldIndex(d, 'red-6-a')).toBe(1);
  });

  it('permet completar una escala parcial amb un únic forat', () => {
    const d = draft([[t('red', 5)]], [t('red', 7), t('red', 6)]);

    expect(findAutoMeldIndex(d, 'red-7-a')).toBe(0);
    const ambSet = moveTile(d, 'red-7-a', { kind: 'meld', index: 0 });
    expect(findAutoMeldIndex(ambSet, 'red-6-a')).toBe(0);
  });

  it('el doble toc també pot partir una escala amb una còpia repetida', () => {
    const d = draft(
      [[t('red', 1), t('red', 2), t('red', 3), t('red', 4), t('red', 5)]],
      [t('red', 3, 'b')],
      ['red-1-a', 'red-2-a', 'red-3-a', 'red-4-a', 'red-5-a'],
    );

    expect(findAutoMeldIndex(d, 'red-3-b')).toBe(0);
    expect(ids(moveTile(d, 'red-3-b', { kind: 'meld', index: 0 }).board)).toEqual([
      ['red-1-a', 'red-2-a', 'red-3-a'],
      ['red-3-b', 'red-4-a', 'red-5-a'],
    ]);
  });

  it('no mou automàticament una fitxa de taula si trenca la jugada d’origen', () => {
    const d = draft(
      [
        [t('red', 3), t('red', 4), t('red', 5)],
        [t('red', 6), t('red', 7), t('red', 8)],
      ],
      [],
      ['red-3-a', 'red-4-a', 'red-5-a', 'red-6-a', 'red-7-a', 'red-8-a'],
    );

    // El 5 encaixa perfectament davant 6-7-8, però deixaria 3-4 invàlid.
    expect(findAutoMeldIndex(d, 'red-5-a')).toBeNull();
  });

  it('sí que mou una fitxa de taula si l’origen continua sent vàlid', () => {
    const d = draft(
      [
        [t('red', 2), t('red', 3), t('red', 4), t('red', 5)],
        [t('red', 6), t('red', 7), t('red', 8)],
      ],
      [],
      ['red-2-a', 'red-3-a', 'red-4-a', 'red-5-a', 'red-6-a', 'red-7-a', 'red-8-a'],
    );

    expect(findAutoMeldIndex(d, 'red-5-a')).toBe(1);
  });

  it('amb doble toc a la taula prioritza la darrera fitxa baixada del faristol', () => {
    const source = [t('red', 2), t('red', 3), t('red', 4), t('red', 5)];
    let d = draft([source], [t('red', 7), t('blue', 5)], source.map((tile) => tile.id));
    d = moveTile(d, 'red-7-a', { kind: 'new' });
    expect(findAutoMeldIndex(d, 'red-5-a')).toBe(1);

    d = moveTile(d, 'blue-5-a', { kind: 'new' });
    expect(findAutoMeldIndex(d, 'red-5-a')).toBe(2);
    expect(findAutoMeldIndex(d, 'red-5-a', { canRearrangeBoard: false })).toBeNull();
    expect(findAutoMeldIndex(d, 'red-4-a')).toBeNull();
    expect(ids(moveTile(d, 'red-5-a', { kind: 'meld', index: 2 }).board)).toEqual([
      ['red-2-a', 'red-3-a', 'red-4-a'],
      ['red-7-a'],
      ['blue-5-a', 'red-5-a'],
    ]);

    d = moveTile(d, 'blue-5-a', { kind: 'rack' });
    expect(findAutoMeldIndex(d, 'red-5-a')).toBe(1);
  });

  it('abans d’obrir només continua jugades noves del torn', () => {
    const oldOnly = draft(
      [[t('red', 7), t('red', 8), t('red', 9)]],
      [t('red', 6)],
      ['red-7-a', 'red-8-a', 'red-9-a'],
    );
    expect(findAutoMeldIndex(oldOnly, 'red-6-a', { canRearrangeBoard: false })).toBeNull();

    const withNew = draft(
      [
        [t('red', 7), t('red', 8), t('red', 9)],
        [t('red', 5)],
      ],
      [t('red', 6)],
      ['red-7-a', 'red-8-a', 'red-9-a'],
    );
    expect(findAutoMeldIndex(withNew, 'red-6-a', { canRearrangeBoard: false })).toBe(1);
  });

  it('ignora una fitxa inexistent o una destinació fora de rang', () => {
    const d = draft([[t('red', 7)]], [t('blue', 2)]);
    expect(moveTile(d, 'no-existeix', { kind: 'new' })).toBe(d);
    expect(moveTile(d, 'blue-2-a', { kind: 'meld', index: 9 })).toBe(d);
  });
});

describe('estat de la jugada en curs', () => {
  it('distingeix les fitxes jugades aquest torn de les que ja hi eren', () => {
    const d = draft([[t('red', 7), t('red', 8), t('red', 9)]], [], ['red-7-a', 'red-8-a']);
    expect([...playedTileIds(d)]).toEqual(['red-9-a']);
    expect(hasChanges(d)).toBe(true);
    expect(hasChanges(draft([], [t('red', 1)]))).toBe(false);
  });

  it('assenyala quines jugades no són vàlides', () => {
    const d = draft(
      [
        [t('red', 1), t('blue', 1), t('black', 1)],
        [t('red', 5), t('red', 9)],
      ],
      [],
    );
    expect([...invalidMeldIndexes(d)]).toEqual([1]);
  });

  it('compta els punts de la sortida inicial només de les jugades noves', () => {
    const d = draft(
      [
        [t('red', 10), t('blue', 10), t('black', 10)], // nova: 30 punts
        [t('red', 1), t('blue', 1), t('black', 1)], // ja era a la taula: no compta
      ],
      [],
      ['red-1-a', 'blue-1-a', 'black-1-a'],
    );
    expect(openingPoints(d)).toBe(30);
    expect(missingOpeningPoints(d)).toBe(0);
  });

  it('diu quants punts falten per poder obrir', () => {
    const d = draft([[t('red', 5), t('blue', 5), t('black', 5)]], []);
    expect(openingPoints(d)).toBe(15);
    expect(missingOpeningPoints(d)).toBe(15);
  });

  it('el moviment que rep el motor és la taula sencera', () => {
    const d = draft([[t('red', 7), t('red', 8), t('red', 9)]], []);
    expect(toMove(d)).toEqual({ type: 'play', board: d.board });
  });
});

describe('les escales s’endrecen soles mentre es construeixen', () => {
  const red = (value: number): Tile =>
    ({ id: `red-${value}-a`, kind: 'number', color: 'red', value }) as Tile;
  const jk = (id: string): Tile => ({ id, kind: 'joker' }) as Tile;

  function build(tiles: Tile[]): Meld {
    return tiles.slice(1).reduce<Meld>((meld, tile) => insertSmart(meld, tile), [tiles[0]]);
  }

  it('la segona fitxa ja queda al costat que toca', () => {
    expect(build([red(7), red(5)]).map((t) => t.id)).toEqual(['red-5-a', 'red-7-a']);
  });

  it('una escala deixada en qualsevol ordre acaba ordenada per valor', () => {
    expect(build([red(7), red(5), red(6), red(4)]).map((t) => t.id)).toEqual([
      'red-4-a',
      'red-5-a',
      'red-6-a',
      'red-7-a',
    ]);
  });

  it('un joker omple el forat del mig', () => {
    const meld = build([red(5), red(7), jk('joker-a')]);
    expect(meld.map((t) => t.id)).toEqual(['red-5-a', 'joker-a', 'red-7-a']);
  });

  it('el joker que sobra allarga per davant si l’escala acaba en 13', () => {
    const meld = build([red(12), red(13), jk('joker-a')]);
    expect(meld.map((t) => t.id)).toEqual(['joker-a', 'red-12-a', 'red-13-a']);
  });

  it('el joker que pot anar a totes dues puntes va on suma més (9-10-11, no 8-9-10)', () => {
    const meld = build([red(9), red(10), jk('joker-a')]);
    expect(meld.map((t) => t.id)).toEqual(['red-9-a', 'red-10-a', 'joker-a']);
    // 9 + 10 + 11 = 30: n'hi ha prou per a la sortida inicial.
    expect(openingPoints(draft([meld], []))).toBe(30);
  });

  it('el joker d’una punta es gira a l’altra deixant-lo a la mateixa jugada', () => {
    const d = draft([[jk('joker-a'), red(9), red(10)]], []);
    const girat = moveTile(d, 'joker-a', { kind: 'meld', index: 0 });
    expect(ids(girat.board)).toEqual([['red-9-a', 'red-10-a', 'joker-a']]);
    const tornat = moveTile(girat, 'joker-a', { kind: 'meld', index: 0 });
    expect(ids(tornat.board)).toEqual([['joker-a', 'red-9-a', 'red-10-a']]);
  });

  it('no gira el joker si trenca l’escala o si és al mig', () => {
    const alFinal = draft([[jk('joker-a'), red(12), red(13)]], []);
    expect(moveTile(alFinal, 'joker-a', { kind: 'meld', index: 0 })).toBe(alFinal);
    const alMig = draft([[red(5), jk('joker-a'), red(7)]], []);
    expect(moveTile(alMig, 'joker-a', { kind: 'meld', index: 0 })).toBe(alMig);
    const numero = draft([[red(5), red(6), red(7)]], []);
    expect(moveTile(numero, 'red-5-a', { kind: 'meld', index: 0 })).toBe(numero);
  });

  it('els grups no es toquen: el seu ordre no vol dir res', () => {
    const group: Meld = [
      { id: 'red-7-a', kind: 'number', color: 'red', value: 7 } as Tile,
      { id: 'blue-7-a', kind: 'number', color: 'blue', value: 7 } as Tile,
    ];
    const result = insertSmart(group, { id: 'red-7-b', kind: 'number', color: 'red', value: 7 } as Tile);
    // Repetits: no és material d'escala; la fitxa va al final i au.
    expect(result.map((t) => t.id)).toEqual(['red-7-a', 'blue-7-a', 'red-7-b']);
  });
});

describe('el torn a mig fer, desat i restaurat', () => {
  const state = {
    status: 'playing',
    turn: 7,
    currentPlayer: 0,
    board: [[t('red', 1), t('blue', 1), t('black', 1)]],
    players: [
      { kind: 'human', rack: [t('orange', 1), t('red', 9), t('red', 10)] },
      { kind: 'ai', rack: [t('blue', 9)] },
    ],
  } as unknown as GameState;

  it('torna a posar les fitxes a mig col·locar on eren', () => {
    let d = startTurn(state, 0);
    d = moveTile(d, 'orange-1-a', { kind: 'meld', index: 0 });
    d = moveTile(d, 'red-9-a', { kind: 'new' });
    const restored = restoreDraft(state, JSON.parse(JSON.stringify(serializeDraft(d, state))));
    expect(restored).not.toBeNull();
    expect(ids(restored!.board)).toEqual(ids(d.board));
    expect(restored!.rack.map((x) => x.id)).toEqual(['red-10-a']);
    expect(restored!.locked.has('red-1-a')).toBe(true);
    expect(hasChanges(restored!)).toBe(true);
    expect(restored!.lastPlacedTileId).toBe('red-9-a');
  });

  it('no val si és d’un altre torn o d’un altre jugador', () => {
    const saved = serializeDraft(startTurn(state, 0), state);
    expect(restoreDraft({ ...state, turn: 8 } as GameState, saved)).toBeNull();
    expect(restoreDraft({ ...state, currentPlayer: 1 } as GameState, saved)).toBeNull();
  });

  it('no val si les fitxes no quadren amb la partida', () => {
    const saved = serializeDraft(startTurn(state, 0), state);
    // Una fitxa que no és de la partida, una de menys i una de repetida.
    expect(restoreDraft(state, { ...saved, rack: [...saved.rack, 'blue-13-b'] })).toBeNull();
    expect(restoreDraft(state, { ...saved, rack: saved.rack.slice(1) })).toBeNull();
    expect(restoreDraft(state, { ...saved, rack: [...saved.rack.slice(1), saved.rack[0], saved.rack[0]] })).toBeNull();
    // Una fitxa que ja era a la taula no pot haver tornat al faristol.
    expect(
      restoreDraft(state, { ...saved, board: [['blue-1-a', 'black-1-a']], rack: [...saved.rack, 'red-1-a'] }),
    ).toBeNull();
    expect(restoreDraft(state, 'res')).toBeNull();
  });
});
