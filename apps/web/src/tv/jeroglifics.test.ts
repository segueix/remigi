import type { GameState, Meld, NumberTile, Tile, TileColor } from '@remigi/core';
import { describe, expect, it } from 'vitest';
import { step } from './broadcast';
import { declineLine, offerLine, puzzleOf, verdictLine } from './jeroglifics';

function t(color: TileColor, value: number, copy = 'a'): NumberTile {
  return { id: `${color}-${value}-${copy}`, kind: 'number', color, value };
}

function table(rack: Tile[], board: Meld[] = []): GameState {
  return {
    seed: 1,
    bag: [t('black', 13, 'b'), t('black', 12, 'b')],
    board,
    players: [
      { id: 'p1', name: 'Rosa', kind: 'ai', aiLevel: 'easy', rack, hasOpened: true },
      { id: 'p2', name: 'Bernat', kind: 'ai', aiLevel: 'medium', rack: [t('blue', 1), t('blue', 5)], hasOpened: true },
    ],
    currentPlayer: 0,
    turn: 1,
    consecutivePasses: 0,
    status: 'playing',
  };
}

describe('els jeroglífics de la Remigi TV', () => {
  it('robar havent-hi una jugada de 2 fitxes o més fa jeroglífic', () => {
    const before = table([t('red', 7), t('red', 8), t('red', 9), t('blue', 2)]);
    const miss = puzzleOf(step(before, { type: 'draw' }, 0).step);
    expect(miss).not.toBeNull();
    expect(miss!.tilesUsed).toBe(3);
    expect(miss!.rack).toHaveLength(4);
  });

  it('una sola fitxa per allargar una jugada no és cap jeroglífic', () => {
    const before = table([t('red', 10), t('blue', 2)], [[t('red', 7, 'b'), t('red', 8, 'b'), t('red', 9, 'b')]]);
    const drawn = step(before, { type: 'draw' }, 0).step;
    expect(drawn.comment.error).toBe(true);
    expect(puzzleOf(drawn)).toBeNull();
  });

  it('qui juga, o roba sense jugada possible, no té jeroglífic', () => {
    const sense = table([t('red', 1), t('blue', 5)]);
    expect(puzzleOf(step(sense, { type: 'draw' }, 0).step)).toBeNull();
    const run = [t('red', 7), t('red', 8), t('red', 9)];
    const played = step(table([...run, t('blue', 2)]), { type: 'play', board: [run] }, 0).step;
    expect(puzzleOf(played)).toBeNull();
  });

  it('en Grau l’anuncia, i després diu si s’ha fet correctament o no', () => {
    const rival = offerLine('Rosa', 3, false, 0);
    expect(rival.speaker).toBe('grau');
    expect(rival.text).toContain('Rosa');
    expect(rival.text).toContain('3 fitxes');
    expect(offerLine('Marta', 4, true, 1).text).toContain('Marta');
    for (let seed = 0; seed < 4; seed++) {
      expect(verdictLine('resolt', 3, seed).text).toMatch(/correct/i);
      expect(verdictLine('curt', 3, seed).text).toMatch(/no del tot|gairebé/i);
      expect(verdictLine('ensenyat', 3, seed).text).toMatch(/no l’has/i);
      expect(verdictLine('abandonat', 3, seed).text).toMatch(/no l’has resolt/i);
      expect(verdictLine('temps', 3, seed).text).toMatch(/temps/i);
    }
    expect(declineLine(0).speaker).toBe('elia');
  });
});
