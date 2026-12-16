import { COLOR_NAMES } from '../remicrack/objectius';
import { isJoker, type TilePiece } from './motor';

/** El nom d'una fitxa per als lectors de pantalla: «2 blau», «comodí». */
export const pieceName = (p: TilePiece) => (isJoker(p) ? 'comodí' : `${p.value} ${COLOR_NAMES[p.color].one}`);
