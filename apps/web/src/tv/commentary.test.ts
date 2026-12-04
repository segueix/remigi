import { applyMove, createEngine, createGame, type GameState, type Tile, type TileColor } from '@remigi/core';
import { describe, expect, test } from 'vitest';
import {
  closingComments,
  de,
  describeMeld,
  introComments,
  listWords,
  newMemory,
  picker,
  recount,
  spokenName,
  tilesWord,
  turnComments,
} from './commentary';
import { analyzeTurn } from './director';

const COLORS: Record<string, TileColor> = { r: 'red', b: 'blue', k: 'black', o: 'orange' };
function t(code: string): Tile {
  if (code.startsWith('j')) return { id: `joker-${code[1]}`, kind: 'joker' };
  const color = COLORS[code[0]];
  const value = Number(code.slice(1, -1));
  return { id: `${color}-${value}-${code.slice(-1)}`, kind: 'number', color, value };
}
const tiles = (codes: string) => codes.split(' ').map(t);

/** Una posició feta a mà: el jugador 0 té el torn. */
function position(rack: string, board: string[] = [], hasOpened = true, bag = 'k1a k2a k3a'): GameState {
  const base = createGame({
    seed: 1,
    players: [
      { name: 'GuineuAstuta', kind: 'ai', aiLevel: 'medium' },
      { name: 'LlopDeNit', kind: 'ai', aiLevel: 'medium' },
    ],
  });
  return {
    ...base,
    bag: bag ? tiles(bag) : [],
    board: board.map(tiles),
    players: [
      { ...base.players[0], rack: tiles(rack), hasOpened },
      { ...base.players[1], rack: tiles('o1a o2a o9a o13b b13b'), hasOpened: true },
    ],
    currentPlayer: 0,
  };
}

const first = picker(() => 0);

describe('paraules', () => {
  test('comptes de fitxes en lletres', () => {
    expect(tilesWord(1)).toBe('una fitxa');
    expect(tilesWord(2)).toBe('dues fitxes');
    expect(tilesWord(14)).toBe('catorze fitxes');
    expect(tilesWord(25)).toBe('25 fitxes');
  });

  test('les jugades es descriuen tal com són', () => {
    expect(describeMeld(tiles('r3a r4a r5a r6a'))).toBe('una escala vermella del tres al sis');
    expect(describeMeld(tiles('b1a b2a b3a'))).toBe('una escala blava de l’u al tres');
    expect(describeMeld(tiles('k9a k10a k11a'))).toBe('una escala negra del nou a l’onze');
    expect(describeMeld(tiles('r7a b7a k7a'))).toBe('un trio de sets');
    expect(describeMeld(tiles('r2a b2a k2a o2a'))).toBe('un grup de quatre dosos');
    expect(describeMeld(tiles('ja o5a o6a'))).toBe('una escala taronja del quatre al sis amb el comodí');
  });

  test('els noms de bot es llegeixen com a paraules', () => {
    expect(spokenName('GuineuAstuta')).toBe('Guineu Astuta');
    expect(spokenName('PingüíFred')).toBe('Pingüí Fred');
    expect(spokenName('Mireia Roig')).toBe('Mireia Roig');
    expect(listWords(['A', 'B', 'C'])).toBe('A, B i C');
    expect(de('Eriçó Punxes')).toBe('d’Eriçó Punxes');
    expect(de('Grau')).toBe('de Grau');
    expect(de('onze fitxes')).toBe('d’onze fitxes');
    expect(describeMeld(tiles('r11a b11a k11a'))).toBe('un trio d’onzes');
  });
});

describe('comentaris de cada torn', () => {
  test('robar havent-hi jugada és una omissió, i no es repeteix', () => {
    const before = position('r5a r6a r7a b11a');
    const after = applyMove(before, { type: 'draw' });
    const analysis = { bestTiles: 3, bestTileIds: ['red-5-a', 'red-6-a', 'red-7-a'] };
    const result = turnComments(before, after, analysis, newMemory(2), first);
    expect(result.caption).toBe('Guineu Astuta roba una fitxa.');
    expect(result.comments).toHaveLength(1);
    expect(result.comments[0]).toMatchObject({ speaker: 'ell', kind: 'omissio' });
    expect(result.comments[0].text).toContain('tres fitxes');
    expect(result.memory.omissions).toEqual([1, 0]);

    // El torn següent, amb la mateixa jugada a la mà, ja no es torna a dir.
    const again = turnComments(before, after, analysis, result.memory, first);
    expect(again.comments.filter((c) => c.kind === 'omissio')).toHaveLength(0);
    expect(again.memory.omissions).toEqual([1, 0]);
  });

  test('sense sortida feta, l’omissió parla de la sortida', () => {
    const before = position('r10a r11a r12a b1a', [], false);
    const after = applyMove(before, { type: 'draw' });
    const result = turnComments(before, after, { bestTiles: 3, bestTileIds: ['x'] }, newMemory(2), first);
    expect(result.comments[0].text).toContain('sortida');
  });

  test('robar sense jugada possible no diu res', () => {
    const before = position('r1a b5a k9a');
    const after = applyMove(before, { type: 'draw' });
    expect(turnComments(before, after, { bestTiles: 0, bestTileIds: [] }, newMemory(2), first).comments).toEqual([]);
  });

  test('la sortida es narra amb els punts', () => {
    const before = position('r10a r11a r12a b1a b2a', [], false);
    const after = applyMove(before, { type: 'play', board: [tiles('r10a r11a r12a')] });
    const result = turnComments(before, after, { bestTiles: 3, bestTileIds: [] }, newMemory(2), first);
    expect(result.comments[0]).toMatchObject({ speaker: 'ella', kind: 'sortida' });
    expect(result.comments[0].text).toContain('33 punts');
    expect(result.comments[0].text).toContain('escala vermella del deu al dotze');
    expect(result.caption).toContain('sortida');
  });

  test('una jugada curta la comenta ell', () => {
    const before = position('r5a r6a r7a b9a k9a o9a');
    const after = applyMove(before, { type: 'play', board: [tiles('r5a r6a r7a')] });
    const result = turnComments(before, after, { bestTiles: 6, bestTileIds: [] }, newMemory(2), first);
    expect(result.comments.map((c) => c.kind)).toEqual(['jugada', 'curta']);
    expect(result.comments[1].text).toContain('tres fitxes');
    expect(result.memory.omissions[0]).toBe(1);
  });

  test('la jugada perfecta i llarga es celebra', () => {
    const before = position('r5a r6a r7a b9a k9a o9a o1a');
    const after = applyMove(before, { type: 'play', board: [tiles('r5a r6a r7a'), tiles('b9a k9a o9a')] });
    const result = turnComments(before, after, { bestTiles: 6, bestTileIds: [] }, newMemory(2), first);
    expect(result.comments.map((c) => c.kind)).toContain('perfecta');
    expect(result.comments[0].text).toContain('i una jugada més');
  });

  test('allargar i reordenar la taula', () => {
    const before = position('r8a b1a b2a', ['r5a r6a r7a']);
    const after = applyMove(before, { type: 'play', board: [tiles('r5a r6a r7a r8a')] });
    expect(turnComments(before, after, null, newMemory(2), first).comments[0].text).toContain('allarga');

    const split = position('b6a k6a o1a', ['r3a r4a r5a r6a']);
    const moved = applyMove(split, { type: 'play', board: [tiles('r3a r4a r5a'), tiles('r6a b6a k6a')] });
    const text = turnComments(split, moved, null, newMemory(2), first).comments[0].text;
    expect(text).toBe('Guineu Astuta reordena la taula: mou quatre fitxes i en baixa dues de la mà.');
  });

  test('avisa quan a algú només li queda una fitxa', () => {
    const before = position('r5a r6a r7a b1a');
    const after = applyMove(before, { type: 'play', board: [tiles('r5a r6a r7a')] });
    const result = turnComments(before, after, null, newMemory(2), first);
    expect(result.comments.some((c) => c.kind === 'avis' && c.text.includes('una fitxa'))).toBe(true);
    expect(turnComments(before, after, null, result.memory, first).comments.some((c) => c.kind === 'avis')).toBe(false);
  });

  test('avisa un sol cop quan es buida el sac', () => {
    const before = position('r1a b5a', [], true, 'k1a');
    const after = applyMove(before, { type: 'draw' });
    const result = turnComments(before, after, null, newMemory(2), first);
    expect(result.comments.map((c) => c.kind)).toContain('sac');
    expect(result.memory.bagEmptyAnnounced).toBe(true);
  });

  test('un recompte cada tantes jugades sense res a dir', () => {
    const before = position('r1a b5a k9a');
    const after = applyMove(before, { type: 'draw' });
    let memory = newMemory(2);
    const kinds: string[] = [];
    for (let i = 0; i < 8; i++) {
      const result = turnComments(before, after, null, memory, first);
      memory = result.memory;
      kinds.push(...result.comments.map((c) => c.kind));
    }
    expect(kinds).toEqual(['recompte']);
    expect(recount(after)).toContain('va al davant');
  });
});

describe('presentació i tancament', () => {
  test('la presentació diu qui juga i qui comença', () => {
    const state = position('r1a');
    const intro = introComments(state, { ella: 'l’Elia', ell: 'en Grau' }, { kind: 'historial', about: 'de la lliga' }, first);
    expect(intro.map((c) => c.speaker)).toEqual(['ella', 'ell']);
    expect(intro[0].text).toContain('l’Elia');
    expect(intro[0].text).toContain('de la lliga');
    expect(intro[1].text).toContain('Comença Guineu Astuta');
  });

  test('el tancament dona el guanyador, el marcador i les omissions', () => {
    const before = position('r5a r6a r7a');
    const final = applyMove(before, { type: 'play', board: [tiles('r5a r6a r7a')] });
    expect(final.status).toBe('finished');
    const memory = { ...newMemory(2), omissions: [0, 2] };
    const closing = closingComments(final, memory, first);
    expect(closing[0].text).toContain('Guineu Astuta');
    expect(closing[1].text).toMatch(/Guineu Astuta en suma \d+/);
    expect(closing[2].text).toContain('Llop De Nit, dues');
  });
});

describe('una partida sencera comentada', () => {
  test('cap comentari buit ni amb forats', () => {
    const engine = createEngine({ seed: 99 });
    const analysisEngine = createEngine();
    let state = createGame({
      seed: 99,
      players: ['GuineuAstuta', 'LlopDeNit', 'DofiVeloç', 'GataMandra'].map((name, i) => ({
        name,
        kind: 'ai' as const,
        aiLevel: (['rookie', 'easy', 'medium', 'expert'] as const)[i],
      })),
    });
    const pick = picker(() => 0.5);
    let memory = newMemory(4);
    const all = [...introComments(state, { ella: 'l’Elia', ell: 'en Grau' }, { kind: 'directe' }, pick)];
    while (state.status === 'playing' && state.turn < 400) {
      const next = applyMove(state, engine.play(state).move);
      const result = turnComments(state, next, analyzeTurn(analysisEngine, state), memory, pick);
      memory = result.memory;
      all.push(...result.comments);
      state = next;
    }
    all.push(...closingComments(state, memory, pick));
    expect(state.status).toBe('finished');
    expect(all.length).toBeGreaterThan(10);
    for (const comment of all) {
      expect(comment.text.trim().length).toBeGreaterThan(5);
      expect(comment.text).not.toMatch(/undefined|NaN|Infinity|\[object/);
    }
    // Hi ha tant narració com anàlisi.
    expect(all.some((c) => c.speaker === 'ella' && c.kind === 'jugada')).toBe(true);
    expect(all.some((c) => c.speaker === 'ell' && (c.kind === 'omissio' || c.kind === 'curta' || c.kind === 'perfecta'))).toBe(true);
  }, 30_000);
});

describe('més comentaris', () => {
  test('si no surt podent fer-ho, ella diu que potser no ho ha vist o s’ho reserva', () => {
    const before = position('r10a r11a r12a b1a', [], false);
    const after = applyMove(before, { type: 'draw' });
    const result = turnComments(before, after, { bestTiles: 3, bestTileIds: ['red-10-a'] }, newMemory(2), first);
    expect(result.comments.map((c) => c.speaker)).toEqual(['ell', 'ella']);
    expect(result.comments[1].text).toMatch(/no ho ha vist/);
    expect(result.comments[1].text).toMatch(/reservar/);
  });

  test('sense cap jugada possible, el rètol ho diu, i cada tres torns ho comenten', () => {
    const before = position('r1a b5a k9a');
    const after = applyMove(before, { type: 'draw' });
    let memory = newMemory(2);
    const kinds: string[] = [];
    for (let i = 0; i < 3; i++) {
      const result = turnComments(before, after, { bestTiles: 0, bestTileIds: [] }, memory, first);
      expect(result.caption).toBe('Guineu Astuta no té cap jugada possible: roba una fitxa.');
      memory = result.memory;
      kinds.push(...result.comments.map((c) => c.kind));
    }
    expect(kinds).toEqual(['ratxa']);
  });

  test('si a l’inici ningú no pot sortir, es diu un sol cop per a tothom', () => {
    const base = position('r1a b5a k9a', [], false);
    const before = { ...base, players: base.players.map((player) => ({ ...player, hasOpened: false })) };
    const after = applyMove(before, { type: 'draw' });
    let memory = { ...newMemory(2), stuck: [1, 2] };
    const kinds: string[] = [];
    for (let i = 0; i < 6; i++) {
      const result = turnComments(before, after, { bestTiles: 0, bestTileIds: [] }, memory, first);
      memory = result.memory;
      kinds.push(...result.comments.map((c) => c.kind));
    }
    expect(kinds).toEqual(['ratxa']);
  });

  test('qui passa sol al davant, un cop avançada la partida', () => {
    const base = position('r5a r6a r7a b9a', [], true);
    const before = { ...base, turn: 20 };
    const after = applyMove(before, { type: 'play', board: [tiles('r5a r6a r7a')] });
    const memory = { ...newMemory(2), leader: 1 };
    const result = turnComments(before, after, null, memory, first);
    expect(result.comments.some((c) => c.kind === 'lider' && c.text.includes('Guineu Astuta'))).toBe(true);
    expect(result.memory.leader).toBe(0);
  });
});

