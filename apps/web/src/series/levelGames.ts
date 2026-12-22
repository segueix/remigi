import { createProgressStore } from '../remigraons/progress';
import { LEVELS } from './progress';

// Els nivells dels jocs que també tenen repte diari. El perfil només en llegeix
// el progrés, sense carregar cap tauler.
const games = [
  { id: 'remidoku', name: 'RemiDoku' },
  { id: 'remiquatre', name: 'RemiQuatre' },
  { id: 'remiglific', name: 'RemiGlífic' },
  { id: 'remiponts', name: 'RemiPonts' },
  { id: 'remicodi', name: 'RemiCodi' },
  { id: 'remisospita', name: 'RemiSospita' },
  { id: 'remicrack-dia', name: 'RemiCrack del dia' },
] as const;

export const levelGames = games.map(({ id, name }) => ({ name, read: createProgressStore(`${id}:nivells`, LEVELS).readProgress }));
