import { hashText } from './diari';
import { applyAction, createGame, type Action, type Game, type NewGame } from './motor';
import { SHAPES } from './regles';

/** Un nivell és un tauler fix. La forma canvia a cada nivell. */
export function levelStart(index: number, seed: number): NewGame {
  return { kind: 'entrenament', day: '2026-12-22', shape: SHAPES[index % SHAPES.length]!, seed: hashText('nivell:' + seed), rackSeed: hashText('faristol:' + seed) };
}

/** Torna a jugar les accions desades. Si n’hi ha cap que no valgui, no hi ha partida. */
export function playLevel(start: NewGame, actions: readonly Action[]): Game | null {
  let game = createGame(start);
  for (const action of actions) {
    const out = applyAction(game, action);
    if (!out.ok) return null;
    game = out.result.game;
  }
  return game;
}
