import { diceStore } from './progress';
import { createProgressStore } from './store';

// Els reptes d’Avui que també es juguen a l’atzar. Abans tenien 120 nivells, i
// els que ja s’havien fet encara compten. El perfil només en llegeix el
// progrés, sense carregar cap tauler.
const games = [
  { id: 'remidoku', name: 'RemiDoku', old: 'remidoku:nivells' },
  { id: 'remiquatre', name: 'RemiQuatre', old: 'remiquatre:nivells' },
  { id: 'remiglific', name: 'RemiGlífic', old: 'remiglific:nivells' },
  { id: 'remicolles', name: 'RemiColles', old: 'remicolles' },
] as const;

export const diceGames = games.map(({ id, name, old }) =>
  ({ name, read: diceStore(id).readProgress, readOld: createProgressStore(old, 120).readProgress }));
