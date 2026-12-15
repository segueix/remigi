/**
 * Els 30 elements de RemiCrack (obstacles, peces que ajuden, caselles
 * especials i objectius), els de temporada (per Nadal, bombetes i estrella; al
 * gener, llufes dels Innocents i el tortell de Reis) i la neu i el
 * glaç, que tapen una part del tauler en alguns nivells (`levelCover`). Regles a `docs/REMICRACK.md`.
 *
 * - **Com apareixen**: el nivell 4 n'introdueix el primer i, a partir d'allà,
 *   un de nou cada 3 nivells (l'ordre de `ELEMENT_ORDER` alterna els que
 *   costen i els que ajuden). El nivell que l'introdueix el porta sol; els dos
 *   següents, amb un i dos dels ja coneguts triats a l'atzar.
 * - **Quan ja hi són tots** (a partir del nivell 94): cada nivell en porta 3,
 *   tret d'una baralla de les 30 remenada a cada volta de 10 nivells. Tots
 *   surten igual de sovint, cap no es repeteix dins de la volta i les
 *   combinacions (amb les 18 formes, les variants i les posicions a l'atzar de
 *   cada partida) no es repeteixen.
 * - **Com a molt**: 3 elements per nivell i `MAX_ELEMENTS` peces especials al
 *   tauler alhora.
 *
 * Tot és reproduïble a partir del número de nivell i de la versió del
 * generador; les posicions, a l'atzar de cada partida.
 */
import { CALIBRAT } from './calibrat';
import {
  SIZE,
  createRng,
  elementPiece,
  findMatches,
  isActive,
  nextRandom,
  type Cells,
  type Grid,
  type Mask,
  type Pos,
  type Rng,
  type BulbKind,
  type StarKind,
  type SpawnKind,
  type TilePiece,
  coverPiece,
  COVER_HP,
  COVER_KINDS,
  type CoverKind,
} from './remicrack';

export type ElementId =
  | 'bloc'
  | 'caixa'
  | 'caixa2'
  | 'gel'
  | 'cadena'
  | 'molsa'
  | 'teranyina'
  | 'compte'
  | 'tapada'
  | 'camaleo'
  | 'comodi'
  | 'bomba'
  | 'fletxa'
  | 'llamp'
  | 'numero'
  | 'pinzell'
  | 'remoli'
  | 'doble'
  | 'trucat'
  | 'ou'
  | 'daurada'
  | 'bruta'
  | 'mirall'
  | 'portal'
  | 'cinta'
  | 'font'
  | 'clepsidra'
  | 'gerro'
  | 'clau'
  | 'cofre'
  | 'bombeta'
  | 'estrella'
  | 'llufa'
  | 'tortell'
  | 'confeti'
  | 'cor'
  | 'neu'
  | 'glac'
  | 'bassal'
  | 'boira'
  | 'sorra'
  | 'fulles'
  | 'ninot'
  | 'pala';

export type ElementGroup = 'obstacle' | 'ajuda' | 'casella' | 'objectiu' | 'nadal' | 'gener' | 'febrer';

export const GROUP_NAMES: Record<ElementGroup, string> = {
  obstacle: 'Obstacle',
  ajuda: 'Ajuda',
  casella: 'Casella',
  objectiu: 'Objectiu',
  nadal: 'Nadal',
  gener: 'Gener',
  febrer: 'Febrer',
};

export interface ElementInfo {
  name: string;
  /** Què fa, en una frase (a l'entrada del nivell i a l'ajuda). */
  text: string;
  /** Com s'activa o com te'n desfàs (a la presentació de l'element). */
  how: string;
  /** Un consell per treure'n profit. */
  tip: string;
  group: ElementGroup;
  /** Quants n'hi ha en començar: el mínim (el nivell que l'introdueix) i el màxim. */
  start: readonly [number, number];
  /** Què pot entrar per dalt durant la partida, i amb quina probabilitat per peça nova. */
  spawn?: Partial<Record<SpawnKind, number>>;
}

export const ELEMENTS: Record<ElementId, ElementInfo> = {
  neu: {
    name: 'Neu', group: 'obstacle', start: [10, 13],
    text: 'Un tros del tauler està colgat de neu: no es veu què hi ha a sota.',
    how: 'Una combinació just al costat o un raig de fila o columna trenca la neu d’una casella i hi deixa la fitxa que tapava.',
    tip: 'Comença per les vores de la neu: cada fitxa destapada ja pot combinar per trencar la del costat.',
  },
  glac: {
    name: 'Glaç', group: 'obstacle', start: [7, 9],
    text: 'Una placa de glaç gruixut tapa unes quantes caselles.',
    how: 'Li calen dos cops: el primer l’esquerda i el segon la trenca i destapa la fitxa de sota.',
    tip: 'Els rajos de fila o columna piquen totes les caselles glaçades de la línia alhora.',
  },
  bassal: {
    name: 'Bassal', group: 'obstacle', start: [10, 13],
    text: 'Ha plogut: uns quants bassals tapen un tros del tauler i no es veu què hi ha a sota.',
    how: 'Una combinació just al costat o un raig de fila o columna eixuga el bassal d’una casella i hi deixa la fitxa que tapava.',
    tip: 'Com la neu: comença per les vores, que cada fitxa destapada ja pot combinar.',
  },
  boira: {
    name: 'Boira', group: 'obstacle', start: [10, 13],
    text: 'Un banc de boira s’ha posat damunt del tauler: no deixa veure les fitxes de sota.',
    how: 'Una combinació just al costat o un raig de fila o columna l’esvaeix i hi deixa la fitxa que tapava.',
    tip: 'Els rajos de fila o columna s’emporten tota la boira de la línia d’una vegada.',
  },
  sorra: {
    name: 'Sorra', group: 'obstacle', start: [7, 9],
    text: 'Una duna de sorra calenta, de l’estiu, colga unes quantes caselles.',
    how: 'Li calen dos cops: el primer l’escampa i el segon la treu i destapa la fitxa de sota.',
    tip: 'Fes rajos que hi passin: piquen totes les caselles de sorra de la línia alhora.',
  },
  fulles: {
    name: 'Fulles', group: 'obstacle', start: [10, 13],
    text: 'Ha arribat la tardor: un munt de fulles seques tapa un tros del tauler.',
    how: 'Una combinació just al costat o un raig de fila o columna les escombra i hi deixa la fitxa que tapaven.',
    tip: 'Escombra des de les vores: cada fitxa destapada ja pot combinar.',
  },
  bloc: {
    name: 'Bloc gris', group: 'obstacle', start: [3, 5],
    text: 'Una pedra que no cau, no es mou ni combina.',
    how: 'Només la trenca un raig de fila o columna que hi passi per sobre.',
    tip: 'Les peces de sobre s’hi aturen: fes rajos a la seva fila o columna.',
  },
  caixa: {
    name: 'Caixa', group: 'obstacle', start: [4, 6], spawn: { caixa: 0.015 },
    text: 'Cau com una fitxa, però no combina.',
    how: 'Es trenca amb una combinació just al costat o amb un raig.',
    tip: 'Combina al seu costat: un sol cop n’hi ha prou.',
  },
  caixa2: {
    name: 'Caixa reforçada', group: 'obstacle', start: [3, 4],
    text: 'Una caixa amb reforços de ferro.',
    how: 'Li calen dos cops: el primer li treu els reforços i el segon la trenca.',
    tip: 'Un raig i una combinació al costat compten com dos cops.',
  },
  gel: {
    name: 'Gel', group: 'obstacle', start: [4, 6], spawn: { gel: 0.01 },
    text: 'La fitxa queda glaçada: combina, però no es pot moure.',
    how: 'El primer raig (o la combinació en què entri) trenca el gel.',
    tip: 'Mou les peces del voltant per fer una combinació amb la fitxa glaçada.',
  },
  cadena: {
    name: 'Cadena', group: 'obstacle', start: [3, 5],
    text: 'La fitxa encadenada no es mou ni cau.',
    how: 'S’allibera amb una combinació just al costat o amb un raig.',
    tip: 'Mentre està encadenada, fa de terra: les de sobre no cauen.',
  },
  molsa: {
    name: 'Molsa', group: 'obstacle', start: [2, 3],
    text: 'Creix: si en un moviment no la toques, s’escampa a una fitxa veïna.',
    how: 'Desapareix amb una combinació al costat o un raig.',
    tip: 'Atura-la aviat: com més n’hi ha, més costa.',
  },
  teranyina: {
    name: 'Teranyina', group: 'obstacle', start: [3, 4],
    text: 'La peça de la casella queda enganxada: no es mou ni cau.',
    how: 'S’esborra quan la peça que hi ha desapareix en una combinació o un raig.',
    tip: 'La peça enganxada encara combina: fes-la servir de pal de paller.',
  },
  compte: {
    name: 'Compte enrere', group: 'obstacle', start: [1, 2], spawn: { compte: 0.004 },
    text: 'Una fitxa amb un número que baixa a cada moviment.',
    how: `Si arriba a zero, esclata i perds ${3} moviments. Esborra-la abans.`,
    tip: 'Vigila el número petit: quan és baix, és la prioritat.',
  },
  tapada: {
    name: 'Fitxa tapada', group: 'obstacle', start: [5, 7], spawn: { tapada: 0.02 },
    text: 'No se’n veu el color ni el número.',
    how: 'Es destapa amb una combinació just al costat (o un raig).',
    tip: 'Destapa-les aviat: amaguen jugades.',
  },
  camaleo: {
    name: 'Camaleó', group: 'obstacle', start: [2, 3], spawn: { camaleo: 0.01 },
    text: 'Canvia de color a cada moviment (vermell, blau, groc, negre…).',
    how: 'Combina com una fitxa normal amb el color que tingui en aquell moment.',
    tip: 'Mira quin color tindrà al moviment següent i prepara-li la jugada.',
  },
  comodi: {
    name: 'Comodí', group: 'ajuda', start: [2, 2], spawn: { comodi: 0.012 },
    text: 'Fa de qualsevol color i de qualsevol número.',
    how: 'En un trio o una escala, a més de la línia, esborra les dues diagonals.',
    tip: 'Posa’l al mig del tauler: les diagonals són més llargues.',
  },
  bomba: {
    name: 'Bomba', group: 'ajuda', start: [2, 2], spawn: { bomba: 0.012 },
    text: 'Una fitxa amb una bomba.',
    how: 'Quan entra en un trio o una escala, esclata el quadrat de 3×3 del voltant.',
    tip: 'Fes-la esclatar al costat d’obstacles: els trenca de cop.',
  },
  fletxa: {
    name: 'Fletxa', group: 'ajuda', start: [2, 2], spawn: { fletxaH: 0.007, fletxaV: 0.007 },
    text: 'Una fitxa amb una fletxa ↔ o ↕.',
    how: 'En un trio o una escala, esborra també tota la seva fila (↔) o columna (↕).',
    tip: 'Una fletxa en una combinació de l’altra direcció fa una creu.',
  },
  llamp: {
    name: 'Llamp de color', group: 'ajuda', start: [1, 1], spawn: { llamp: 0.006 },
    text: 'Una fitxa amb un llamp.',
    how: 'En un trio o una escala, esborra totes les fitxes del seu color.',
    tip: 'Com més fitxes del seu color, més punts.',
  },
  numero: {
    name: 'Número daurat', group: 'ajuda', start: [1, 1], spawn: { numero: 0.006 },
    text: 'Una fitxa amb el número daurat.',
    how: 'En un trio o una escala, esborra totes les fitxes que tenen el seu número.',
    tip: 'Ideal per buidar el tauler i fer cadenes.',
  },
  pinzell: {
    name: 'Pinzell', group: 'ajuda', start: [2, 2], spawn: { pinzell: 0.01 },
    text: 'Una fitxa amb un pinzell.',
    how: 'En un trio o una escala, pinta del seu color les fitxes veïnes.',
    tip: 'Pintar del mateix color prepara escales noves.',
  },
  remoli: {
    name: 'Remolí', group: 'ajuda', start: [2, 2], spawn: { remoli: 0.01 },
    text: 'Una fitxa amb un remolí.',
    how: 'En un trio o una escala, barreja les peces del quadrat de 3×3 del voltant.',
    tip: 'Fes-lo servir quan una zona s’ha quedat sense jugades.',
  },
  doble: {
    name: 'Fitxa ×2', group: 'ajuda', start: [2, 2], spawn: { doble: 0.01 },
    text: 'Una fitxa que porta ×2.',
    how: 'En un trio o una escala, dobla els punts de tot aquell pas.',
    tip: 'Guarda-la per a una jugada gran o una cadena.',
  },
  trucat: {
    name: 'Dau trucat', group: 'ajuda', start: [2, 2], spawn: { trucat: 0.008 },
    text: 'Un dau vermell.',
    how: 'Quan esclata, esborra la seva fila i la seva columna, en creu.',
    tip: 'Fes-lo esclatar amb un raig: la creu pot encadenar més daus.',
  },
  ou: {
    name: 'Ou', group: 'ajuda', start: [2, 2], spawn: { ou: 0.006 },
    text: 'Un ou que no combina.',
    how: 'Amb dos cops (combinacions al costat o rajos) es trenca i en surt un comodí.',
    tip: 'Clivella’l aviat: el comodí és una gran ajuda.',
  },
  daurada: {
    name: 'Casella daurada', group: 'casella', start: [5, 7],
    text: 'Una casella amb una estrella daurada.',
    how: 'Si una de les peces del trio o l’escala és a sobre, el pas val el doble.',
    tip: 'Busca combinacions que passin per les caselles daurades.',
  },
  bruta: {
    name: 'Rajola bruta', group: 'casella', start: [8, 12],
    text: 'Una casella tacada.',
    how: `Es neteja quan s’hi esborra una peça: cada una suma 100 punts.`,
    tip: 'Els rajos en netegen moltes de cop.',
  },
  mirall: {
    name: 'Mirall', group: 'casella', start: [2, 2],
    text: 'Una casella de vidre platejat.',
    how: 'Un raig que hi passa es desvia i esborra també la línia perpendicular.',
    tip: 'Un sol raig pot fer una creu: apunta als miralls.',
  },
  portal: {
    name: 'Portals', group: 'casella', start: [2, 2],
    text: 'Dues caselles lliures connectades, lluny l’una de l’altra.',
    how: 'Les peces dels dos portals es poden intercanviar com si fossin veïnes.',
    tip: 'Porta una peça d’una punta a l’altra per acabar una combinació.',
  },
  cinta: {
    name: 'Cinta transportadora', group: 'casella', start: [1, 1],
    text: 'Una fila amb una cinta que es mou.',
    how: 'A cada moviment, les peces de la fila avancen una casella cap a la dreta.',
    tip: 'Pensa on quedarà cada peça després del moviment.',
  },
  font: {
    name: 'Font de daus', group: 'casella', start: [1, 2],
    text: 'Una casella que fabrica daus.',
    how: 'Cada 4 moviments, la fitxa que hi ha es converteix en un dau.',
    tip: 'El número petit diu quants moviments falten.',
  },
  clepsidra: {
    name: 'Clepsidra', group: 'objectiu', start: [2, 2], spawn: { clepsidra: 0.002 },
    text: 'Una fitxa amb un rellotge de sorra.',
    how: 'Si l’esborres (en una combinació o un raig), tens 2 moviments més (com a molt 2 per jugada). N’entra una de nova quan ja no en queda cap.',
    tip: 'Cada clepsidra és temps extra: no la deixis escapar.',
  },
  gerro: {
    name: 'Gerro', group: 'objectiu', start: [2, 2],
    text: 'Un gerro que no combina.',
    how: 'Fes-lo baixar fins a baix de tot del tauler: surt i suma 500 punts.',
    tip: 'Es pot intercanviar: baixa’l esborrant les peces de sota.',
  },
  clau: {
    name: 'Clau i cadenats', group: 'objectiu', start: [3, 4],
    text: 'Una clau a dalt i una filera de cadenats a baix.',
    how: 'Fes baixar la clau fins a baix de tot: obre tots els cadenats (+100 cada un).',
    tip: 'Els cadenats no deixen caure res: obre’ls tan aviat com puguis.',
  },
  cofre: {
    name: 'Cofre', group: 'objectiu', start: [1, 2],
    text: 'Un cofre del tresor amb tres panys.',
    how: 'Amb tres cops (combinacions al costat o rajos) s’obre: en surten un comodí i dos daus.',
    tip: 'El número diu quants cops falten.',
  },
  bombeta: {
    name: 'Bombeta de l’arbre', group: 'nadal', start: [3, 4], spawn: { bombeta: 0.02 },
    text: 'Una bombeta de Nadal de color vermell, blau, groc o negre. Per Nadal, surten en lloc dels daus.',
    how: 'Fa de qualsevol fitxa del seu color: de qualsevol número del nivell, però només d’aquell color.',
    tip: 'Encaixa en qualsevol escala del seu color i en qualsevol trio on falti el seu color.',
  },
  estrella: {
    name: 'Estrella de Nadal', group: 'nadal', start: [1, 1],
    text: 'L’estrella de dalt de l’arbre. Només n’hi ha una a tota la partida.',
    how: 'Si un raig de fila o columna hi passa per sobre, esclata tot el tauler i cada fitxa suma 50 vegades el seu número: uns 8.000 punts. No combina.',
    tip: 'Prepara un trio o una escala a la seva fila o columna: és la jugada més gran del nivell.',
  },
  confeti: {
    name: 'Confeti de Carnestoltes', group: 'febrer', start: [3, 4], spawn: { confeti: 0.02 },
    text: 'Un grapat de confeti de Carnestoltes, vermell, blau, groc o negre. Al febrer, surt en lloc dels daus.',
    how: 'Fa de qualsevol fitxa del seu color. Quan s’esborra, el confeti s’escampa per les dues diagonals i s’emporta totes les fitxes del seu color (+75 cada una), en cadena.',
    tip: 'Mira les diagonals: com més fitxes del seu color hi hagi, més confeti.',
  },
  cor: {
    name: 'Cor de Sant Valentí', group: 'febrer', start: [1, 1],
    text: 'Un cor vermell, per Sant Valentí. Només n’hi ha un a tota la partida.',
    how: 'Si un raig de fila o columna hi passa per sobre, esclata tot el tauler (cada fitxa suma 50 vegades el seu número) i hi deixa dues fitxes ×2. No combina.',
    tip: 'Prepara un trio o una escala a la seva fila o columna, i després aprofita les dues fitxes ×2.',
  },
  llufa: {
    name: 'Llufa dels Innocents', group: 'gener', start: [3, 4], spawn: { llufa: 0.02 },
    text: 'Una llufa de paper retallat, com les que es pengen d’amagat a l’esquena pels Innocents: vermella, blava, groga o negra. Al gener, surten en lloc dels daus.',
    how: 'Fa de qualsevol fitxa del seu color: de qualsevol número, però només d’aquell color. Quan s’esborra, s’enganxa a totes les fitxes del seu color de la seva fila i la seva columna, que se’n van amb ella: 75 punts més per cada una. Les llufes penjades fan el mateix, en cadena.',
    tip: 'Esborra-la en una fila o una columna plena del seu color: com més fitxes penja, més punts.',
  },
  ninot: {
    name: 'Ninot de neu', group: 'obstacle', start: [1, 2],
    text: 'Un ninot de neu plantat al tauler, amb barret, bufanda i nas de pastanaga. No es mou.',
    how: `Cada ${3} moviments tira una bola de neu a una fitxa a prop, que queda colgada. Es fon amb dos cops: combinacions al costat o rajos.`,
    tip: 'Fon-lo aviat: com més dura, més neu hi ha al tauler.',
  },
  pala: {
    name: 'Pala de neu', group: 'ajuda', start: [2, 2], spawn: { pala: 0.008 },
    text: 'Una fitxa amb una pala de treure neu.',
    how: 'En un trio o una escala, neteja la seva fila i la seva columna: treu un cop a la neu, el glaç, les caixes, la molsa, el gel, les cadenes i el ninot, i destapa les fitxes tapades (+40 per obstacle).',
    tip: 'Fes-la servir en una fila o una columna plena de neu o de glaç.',
  },
  tortell: {
    name: 'Tortell de Reis', group: 'gener', start: [1, 1],
    text: 'El tortell dels Reis d’Orient, amb fruita confitada i la corona. Només n’hi ha un a tota la partida.',
    how: 'Si un raig de fila o columna hi passa per sobre, es fa gran, esclata tot el tauler i cada fitxa suma 50 vegades el seu número: uns 8.000 punts. I després, la sorpresa: els tres Reis hi deixen tres comodins. No combina.',
    tip: 'Prepara un trio o una escala a la seva fila o columna: la sorpresa del tortell és la jugada més gran del nivell.',
  },
};

/**
 * L'ordre en què s'introdueixen: comença pel que s'entén a cop d'ull i
 * alterna un que costa amb un que ajuda.
 */
export const ELEMENT_ORDER: readonly ElementId[] = [
  'comodi',
  'bloc',
  'bomba',
  'caixa',
  'clepsidra',
  'gel',
  'fletxa',
  'cadena',
  'daurada',
  'caixa2',
  'llamp',
  'molsa',
  'gerro',
  'tapada',
  'numero',
  'teranyina',
  'doble',
  'bruta',
  'camaleo',
  'pinzell',
  'mirall',
  'compte',
  'ou',
  'cinta',
  'remoli',
  'portal',
  'trucat',
  'font',
  'cofre',
  'clau',
];

/** El nivell que introdueix el primer element, cada quants nivells n'entra un de nou i quants en porta cada nivell, com a molt. */
export const FIRST_ELEMENT_LEVEL = 4;
export const ELEMENT_EVERY = 3;
export const MAX_PER_LEVEL = 3;
/** Nivells de cada volta quan ja hi són tots: 30 elements, 3 per nivell. */
const ROUND = ELEMENT_ORDER.length / MAX_PER_LEVEL;
/** El primer nivell amb tots els elements ja introduïts. */
export const ALL_ELEMENTS_LEVEL = FIRST_ELEMENT_LEVEL + ELEMENT_EVERY * ELEMENT_ORDER.length;

/** Una llavor reproduïble per a la tria d'elements. */
function elementRng(version: number, n: number, salt: number): Rng {
  let h = Math.imul(n ^ 0x27d4eb2f, 0x165667b1) ^ Math.imul(version + 31, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b);
  h ^= h >>> 13;
  return createRng(h >>> 0);
}

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(rng) * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** La baralla d'una volta (quan ja hi són tots): els 30 remenats. */
function deck(round: number, version: number): ElementId[] {
  return shuffle(ELEMENT_ORDER, elementRng(version, round, 1));
}

/** L'element que introdueix un nivell (si n'introdueix cap). */
export function introducedAt(level: number, version = 3): ElementId | null {
  if (version < 3 || level < FIRST_ELEMENT_LEVEL) return null;
  const offset = level - FIRST_ELEMENT_LEVEL;
  if (offset % ELEMENT_EVERY !== 0) return null;
  return ELEMENT_ORDER[offset / ELEMENT_EVERY] ?? null;
}

/**
 * Els elements d'un nivell (com a molt 3). Abans del nivell 4, cap. Mentre
 * se'n van introduint: el nou, sol el primer nivell i amb un i dos dels
 * coneguts els dos següents. Després, 3 per nivell, d'una baralla remenada.
 */
export function levelElements(level: number, version = 3): ElementId[] {
  if (version < 3 || level < FIRST_ELEMENT_LEVEL) return [];
  const offset = level - FIRST_ELEMENT_LEVEL;
  const index = Math.floor(offset / ELEMENT_EVERY);
  if (index < ELEMENT_ORDER.length) {
    const current = ELEMENT_ORDER[index]!;
    const extra = Math.min(offset % ELEMENT_EVERY, index);
    const known = shuffle(ELEMENT_ORDER.slice(0, index), elementRng(version, level, 2));
    return [current, ...known.slice(0, extra)];
  }
  const n = level - ALL_ELEMENTS_LEVEL;
  const round = Math.floor(n / ROUND);
  const cards = deck(round, version);
  if (round > 0) {
    // Cap element no es repeteix entre el darrer nivell d'una volta i el primer de la següent.
    const last = new Set(deck(round - 1, version).slice(-MAX_PER_LEVEL));
    for (let i = 0; i < MAX_PER_LEVEL; i++) {
      if (!last.has(cards[i]!)) continue;
      const j = cards.findIndex((c, k) => k >= MAX_PER_LEVEL && !last.has(c));
      [cards[i], cards[j]] = [cards[j]!, cards[i]!];
    }
  }
  const slot = n % ROUND;
  return cards.slice(slot * MAX_PER_LEVEL, slot * MAX_PER_LEVEL + MAX_PER_LEVEL);
}

/** El que pot entrar per dalt durant la partida en un nivell amb aquests elements. */
export function spawnExtras(ids: readonly ElementId[]): Partial<Record<SpawnKind, number>> | undefined {
  const out: Partial<Record<SpawnKind, number>> = {};
  for (const id of ids) Object.assign(out, ELEMENTS[id].spawn ?? {});
  return Object.keys(out).length ? out : undefined;
}

/**
 * Els de gener fan el mateix que els de Nadal: fins que el recalibratge
 * automàtic els mesuri (`calibrat.ts`), prenen el factor del seu bessó.
 */
const TWIN: Partial<Record<ElementId, ElementId>> = { llufa: 'bombeta', tortell: 'estrella', confeti: 'bombeta', cor: 'estrella', bassal: 'neu', boira: 'neu', fulles: 'neu', sorra: 'glac' };

/**
 * L'objectiu de punts, en vegades el del nivell sense elements: els obstacles
 * fan fer menys punts i les peces que ajuden, més. Es mesura sol amb els
 * jugadors automàtics cada vegada que canvia el motor del joc (`calibrat.ts`,
 * `tools/recalibra-remicrack.ts`); un element nou, fins que es recalibra, 1.
 */
export const TARGET_EFFECT: Record<ElementId, number> = Object.fromEntries(
  (Object.keys(ELEMENTS) as ElementId[]).map((id) => [id, CALIBRAT.targetEffect[id] ?? CALIBRAT.targetEffect[TWIN[id] ?? id] ?? 1]),
) as Record<ElementId, number>;

/** El factor de l'objectiu: el dels elements del nivell (entre 0,75 i 2,5) i, a sobre, el dels de temporada. */
export function elementsFactor(ids: readonly ElementId[]): number {
  const season = ids.filter(isSeasonElement);
  const f = ids.filter((id) => !isSeasonElement(id)).reduce((acc, id) => acc * TARGET_EFFECT[id], 1);
  return Math.min(2.5, Math.max(0.75, f)) * season.reduce((acc, id) => acc * TARGET_EFFECT[id], 1);
}

/* ---------- Temporades: el calendari d'elements per mes ---------- */

/**
 * La base dels elements de cada mes, que es torna a fer servir cada any. Cada
 * temporada té dos elements principals (a més dels de cada nivell):
 * - el **gran** (`star`): un de sol a dalt del tauler, que un raig desperta i
 *   fa esclatar tot el tauler (l'estrella de Nadal, el tortell de Reis);
 * - el **comú** (`bulb`): surt en lloc dels daus, d'un dels quatre colors, i fa
 *   de qualsevol número del seu color (la bombeta, la llufa).
 * Per afegir un mes: el seu `SeasonId`, els dos elements a `ELEMENTS` (grup amb
 * el nom de la temporada), el dibuix, el so, i una entrada aquí. Els mesos sense
 * entrada no en porten cap.
 */
export type SeasonId = 'nadal' | 'gener' | 'febrer';

export interface Season {
  id: SeasonId;
  /** El mes (0 = gener … 11 = desembre): tot el mes, cada any. */
  month: number;
  /** El que es llegeix al peu del mapa. */
  tagline: string;
  /** L'element gran: un per partida, que fa esclatar tot el tauler. */
  star: ElementId & StarKind;
  /** L'element comú: surt en lloc dels daus. */
  bulb: ElementId & BulbKind;
}

export const SEASON_CALENDAR: readonly Season[] = [
  { id: 'gener', month: 0, tagline: 'Reis i llufes', star: 'tortell', bulb: 'llufa' },
  { id: 'febrer', month: 1, tagline: 'Carnestoltes i Sant Valentí', star: 'cor', bulb: 'confeti' },
  { id: 'nadal', month: 11, tagline: 'Nadal', star: 'estrella', bulb: 'bombeta' },
];

const SEASONS = Object.fromEntries(SEASON_CALENDAR.map((s) => [s.id, s])) as Record<SeasonId, Season>;
export const seasonInfo = (id: SeasonId): Season => SEASONS[id];

/** Els elements de cada temporada: el comú i el gran. */
export const SEASON_ELEMENTS = Object.fromEntries(SEASON_CALENDAR.map((s) => [s.id, [s.bulb, s.star]])) as unknown as Record<SeasonId, readonly ElementId[]>;
/** Els elements de Nadal (tot el desembre): les bombetes de l'arbre i una estrella per partida. */
export const CHRISTMAS_ELEMENTS: readonly ElementId[] = SEASON_ELEMENTS.nadal;
/** Els elements de gener (tot el mes): les llufes dels Innocents i el tortell de Reis (6 de gener). */
export const JANUARY_ELEMENTS: readonly ElementId[] = SEASON_ELEMENTS.gener;
const ALL_SEASON: readonly ElementId[] = SEASON_CALENDAR.flatMap((s) => [s.bulb, s.star]);
export const isSeasonElement = (id: ElementId) => ALL_SEASON.includes(id);

/** La temporada d'una data, segons el calendari (Nadal tot el desembre, gener tot el gener); la resta de l'any, cap. Cada any torna. */
export function seasonOf(date: Date): SeasonId | null {
  return SEASON_CALENDAR.find((s) => s.month === date.getMonth())?.id ?? null;
}

/** Nadal: tot el desembre (al gener, els Reis i les llufes). */
export const isChristmasDate = (date: Date) => seasonOf(date) === 'nadal';

/** La temporada dels elements d'una partida (la de les peces que porta), o cap. */
export function seasonOfElements(ids: readonly ElementId[]): SeasonId | null {
  return SEASON_CALENDAR.find((s) => ids.includes(s.bulb) || ids.includes(s.star))?.id ?? null;
}

/** La temporada de les peces que hi ha en un tauler (una partida desada es queda amb els seus, encara que canviï el mes). */
export function seasonOfPieces(pieces: Iterable<{ kind: string; special?: string } | null>): SeasonId | null {
  const list = [...pieces];
  return SEASON_CALENDAR.find((s) => list.some((p) => p && (p.kind === s.star || (p.kind === 'tile' && p.special === s.bulb))))?.id ?? null;
}

/** En temporada, les peces que serien daus (les de l'inici i les que entren) són l'element comú: bombetes per Nadal, llufes al gener. */
export const dicedAsBulbs = (ids: readonly ElementId[]): BulbKind | false => SEASON_CALENDAR.find((s) => ids.includes(s.bulb))?.bulb ?? false;

/* ---------- Neu i glaç ---------- */

/** El primer nivell amb neu i el primer amb glaç (i després, cada 5 nivells). */
export const SNOW_FROM = 2;
export const ICE_FROM = 5;
const COVER_EVERY = 5;

/** La capa que tapa una part del tauler en aquest nivell: la primera del clima del mes (`neu`), la segona (`glac`) o res. */
export function levelCover(level: number): 'neu' | 'glac' | null {
  if (level >= SNOW_FROM && (level - SNOW_FROM) % COVER_EVERY === 0) return 'neu';
  // Des del primer Supercrack, traslladem el glaç al nivell següent.
  const iceSlot = level >= 15 ? level - 1 : level;
  if (iceSlot >= ICE_FROM && (iceSlot - ICE_FROM) % COVER_EVERY === 0) return 'glac';
  return null;
}

/**
 * El clima de cada mes: les dues capes que tapen una part del tauler en alguns
 * nivells (`levelCover`: la primera al nivell 2 i cada 5, la segona al 5 i
 * cada 5). Tornen cada any. Neu i glaç a l'hivern, bassals i boira a la
 * primavera, sorra a l'estiu, fulles a la tardor.
 */
export type WeatherId = CoverKind;
export const DEFAULT_WEATHER: readonly WeatherId[] = ['neu', 'glac'];
export const WEATHER_CALENDAR: Readonly<Record<number, readonly [WeatherId, WeatherId]>> = {
  0: ['neu', 'glac'],
  1: ['glac', 'boira'],
  2: ['bassal', 'boira'],
  3: ['bassal', 'boira'],
  4: ['bassal', 'sorra'],
  5: ['sorra', 'bassal'],
  6: ['sorra', 'bassal'],
  7: ['sorra', 'bassal'],
  8: ['fulles', 'bassal'],
  9: ['fulles', 'boira'],
  10: ['fulles', 'boira'],
  11: ['neu', 'glac'],
};
export const weatherOf = (date: Date): readonly WeatherId[] => WEATHER_CALENDAR[date.getMonth()] ?? DEFAULT_WEATHER;
const isWeather = (id: ElementId) => (COVER_KINDS as readonly string[]).includes(id);

/** Els elements d'un nivell amb la seva capa (la del clima del mes: al gener, neu o glaç; a l'abril, bassals o boira…). */
export function withCover(ids: readonly ElementId[], level: number, date = new Date()): ElementId[] {
  const slot = levelCover(level);
  if (!slot) return [...ids];
  const weather = weatherOf(date);
  const cover = slot === 'neu' ? weather[0]! : (weather[1] ?? weather[0]!);
  const out = ids.filter((id) => !isWeather(id));
  return [...out, cover];
}

/* ---------- Els elements nous de cada mes ---------- */

/**
 * Cada mes entren dos elements nous (a més dels de la temporada i del clima).
 * El seu mes, cada nivell en porta un (alternant-los); a partir del mes
 * següent, entren a l'aleatori: un de cada tres nivells, més o menys, en porta
 * un dels dels mesos d'abans. `month`: `AAAA-MM`.
 */
export const MONTHLY_ELEMENTS: readonly { id: ElementId; month: string }[] = [
  { id: 'ninot', month: '2027-01' },
  { id: 'pala', month: '2027-01' },
];
const isMonthly = (id: ElementId) => MONTHLY_ELEMENTS.some((m) => m.id === id);

const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

/** Els elements nous del mes d'una data, i els dels mesos d'abans (els de l'aleatori). */
export function monthlyAt(date: Date): { debut: ElementId[]; pool: ElementId[] } {
  const month = monthKey(date);
  return {
    debut: MONTHLY_ELEMENTS.filter((m) => m.month === month).map((m) => m.id),
    pool: MONTHLY_ELEMENTS.filter((m) => m.month < month).map((m) => m.id),
  };
}

/** Els elements d'un nivell amb els nous del mes (o, passat el seu mes, un dels d'abans a l'atzar). */
/** Des de quin nivell surten els elements del mes. */
export const MONTHLY_FROM_LEVEL = 4;

export function withMonthly(ids: readonly ElementId[], level: number, date: Date): ElementId[] {
  const { debut, pool } = monthlyAt(date);
  const out = ids.filter((id) => !isMonthly(id));
  // Els primers nivells (on s'aprèn a jugar), sense.
  if (level < MONTHLY_FROM_LEVEL) return out;
  if (debut.length) return [...out, debut[level % debut.length]!];
  if (!pool.length) return out;
  // Un número reproduïble per nivell: decideix si en porta un i quin.
  let h = Math.imul(level ^ 0x2c1b3c6d, 0x297a2d39);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  if (h % 3 !== 0) return out;
  return [...out, pool[(h >>> 8) % pool.length]!];
}

/**
 * Els elements que surten per primera vegada en un nivell (per al camí): els
 * de Nadal al nivell 1 (per Nadal), la neu i el glaç al seu primer nivell i
 * cada element de la llista al nivell que l'introdueix.
 */
export function debutsAt(level: number, date: Date): ElementId[] {
  const out: ElementId[] = [];
  const season = seasonOf(date);
  if (level === 1 && season) out.push(...SEASON_ELEMENTS[season]);
  const weather = weatherOf(date);
  if (level === SNOW_FROM) out.push(weather[0]!);
  if (level === ICE_FROM) out.push(weather[1] ?? weather[0]!);
  const intro = introducedAt(level);
  if (intro) out.push(intro);
  return out;
}

/** Els elements d'un nivell amb els de la temporada (al desembre, els de Nadal hi són a tots els nivells; al gener, els de gener). */
export function withSeason(ids: readonly ElementId[], date: Date): ElementId[] {
  const season = seasonOf(date);
  return season ? [...ids.filter((id) => !isSeasonElement(id)), ...SEASON_ELEMENTS[season]] : [...ids];
}

/* ---------- Col·locació al tauler ---------- */

/** Una fitxa normal (sense res especial): on es pot posar un element. */
const plain = (grid: Grid, cells: Cells, { row, col }: Pos) => {
  const p = grid[row]![col];
  return p?.kind === 'tile' && !p.special && !p.guard && !p.hidden && !cells[row]![col];
};

/**
 * Posa els elements d'un nivell en un tauler ja fet (sense combinacions), a
 * l'atzar de la partida. `first`: és el nivell que introdueix l'element (en
 * posa el mínim). Torna fals si no hi caben.
 */
export function placeElements(grid: Grid, cells: Cells, mask: Mask, ids: readonly ElementId[], rng: Rng, numbers: number, intro: ElementId | null): boolean {
  const active: Pos[] = [];
  for (let row = 0; row < SIZE; row++) for (let col = 0; col < SIZE; col++) if (isActive(mask, { row, col })) active.push({ row, col });
  const pickInt = (n: number) => Math.floor(nextRandom(rng) * n);
  const free = (filter: (p: Pos) => boolean = () => true) => active.filter((p) => plain(grid, cells, p) && filter(p));
  const take = (list: Pos[]) => list.splice(pickInt(list.length), 1)[0];
  const many = (n: number, filter?: (p: Pos) => boolean) => {
    const list = free(filter);
    const out: Pos[] = [];
    for (let k = 0; k < n && list.length; k++) out.push(take(list)!);
    return out;
  };
  const tileAt = (p: Pos) => grid[p.row]![p.col] as TilePiece;
  const inBoard = (r: number, c: number) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;
  const runBottom = (p: Pos) => !isActive(mask, { row: p.row + 1, col: p.col });
  const topHalf = (p: Pos) => p.row <= 2 && !runBottom(p);

  for (const id of ids) {
    const [min, max] = ELEMENTS[id].start;
    const count = id === intro ? min : min + pickInt(max - min + 1);
    switch (id) {
      case 'bloc':
      case 'molsa':
        for (const p of many(count, (q) => q.row >= 2)) grid[p.row]![p.col] = { id: `${id}-${p.row}-${p.col}-${rng.n++}`, kind: id };
        break;
      case 'caixa':
      case 'caixa2':
        for (const p of many(count)) grid[p.row]![p.col] = { id: `caixa-${p.row}-${p.col}-${rng.n++}`, kind: 'caixa', hp: id === 'caixa2' ? 2 : 1 };
        break;
      case 'ou':
        for (const p of many(count)) grid[p.row]![p.col] = elementPiece('ou', rng, numbers);
        break;
      case 'cofre':
        for (const p of many(count, (q) => q.row >= 2)) grid[p.row]![p.col] = { id: `cofre-${p.row}-${p.col}-${rng.n++}`, kind: 'cofre', hp: 3 };
        break;
      case 'gel':
      case 'cadena':
        for (const p of many(count)) grid[p.row]![p.col] = { ...tileAt(p), guard: id };
        break;
      case 'tapada':
        for (const p of many(count)) grid[p.row]![p.col] = { ...tileAt(p), hidden: true };
        break;
      case 'compte':
        for (const p of many(count, (q) => q.row >= 2)) grid[p.row]![p.col] = { ...tileAt(p), special: 'compte', count: 9 };
        break;
      case 'fletxa':
        for (const p of many(count)) grid[p.row]![p.col] = { ...tileAt(p), special: nextRandom(rng) < 0.5 ? 'fletxaH' : 'fletxaV' };
        break;
      case 'camaleo':
      case 'comodi':
      case 'bomba':
      case 'llamp':
      case 'numero':
      case 'pinzell':
      case 'remoli':
      case 'doble':
      case 'clepsidra':
        for (const p of many(count)) grid[p.row]![p.col] = { ...tileAt(p), special: id };
        break;
      case 'trucat':
        for (const p of many(count)) grid[p.row]![p.col] = { ...elementPiece('trucat', rng, numbers) };
        break;
      case 'gerro':
        for (const p of many(count, topHalf)) grid[p.row]![p.col] = { id: `gerro-${p.row}-${p.col}-${rng.n++}`, kind: 'gerro' };
        break;
      case 'clau': {
        // Els cadenats: un tros de fila seguit a la part de baix; la clau, a dalt.
        const rows = active.filter((p) => p.row >= 4 && !runBottom(p));
        let placed = false;
        for (let tries = 0; tries < 20 && !placed && rows.length; tries++) {
          const start = rows[pickInt(rows.length)]!;
          const cellsInRow = Array.from({ length: count }, (_, k) => ({ row: start.row, col: start.col + k }));
          if (!cellsInRow.every((q) => isActive(mask, q) && plain(grid, cells, q))) continue;
          for (const q of cellsInRow) grid[q.row]![q.col] = { id: `cadenat-${q.row}-${q.col}-${rng.n++}`, kind: 'cadenat' };
          const [key] = many(1, (q) => q.row <= 1 && q.col !== start.col);
          if (!key) return false;
          grid[key.row]![key.col] = { id: `clau-${key.row}-${key.col}-${rng.n++}`, kind: 'clau' };
          placed = true;
        }
        if (!placed) return false;
        break;
      }
      case 'daurada':
      case 'bruta':
      case 'teranyina':
      case 'font':
      case 'mirall':
        for (const p of many(count, id === 'teranyina' ? (q) => q.row >= 1 : undefined)) cells[p.row]![p.col] = { kind: id };
        break;
      case 'portal': {
        // Dos portals lluny l'un de l'altre.
        const list = free();
        const a = take(list);
        if (!a) return false;
        const far = list.filter((q) => Math.abs(q.row - a.row) + Math.abs(q.col - a.col) >= 5);
        const b = far[pickInt(far.length)];
        if (!b) return false;
        cells[a.row]![a.col] = { kind: 'portal' };
        cells[b.row]![b.col] = { kind: 'portal' };
        break;
      }
      case 'pala':
        for (const p of many(count)) grid[p.row]![p.col] = { ...tileAt(p), special: 'pala' };
        break;
      case 'ninot':
        // El ninot de neu, fix, a la meitat de dalt (la neu que tira cau a prop).
        for (const p of many(count, (q) => q.row >= 1 && q.row <= 5)) grid[p.row]![p.col] = { id: `ninot-${p.row}-${p.col}-${rng.n++}`, kind: 'ninot', hp: 2, n: 0 };
        break;
      case 'bombeta':
      case 'llufa':
      case 'confeti': {
        // Cada bombeta (o llufa), on no faci ja una combinació (fa de qualsevol número del seu color).
        const list = free();
        let placed = 0;
        while (placed < count && list.length) {
          const p = take(list)!;
          const before = grid[p.row]![p.col];
          grid[p.row]![p.col] = { ...tileAt(p), value: 1, special: id, wildMax: numbers };
          if (findMatches(grid).length) grid[p.row]![p.col] = before;
          else placed++;
        }
        if (!placed) return false;
        break;
      }
      case 'neu':
      case 'glac':
      case 'bassal':
      case 'boira':
      case 'sorra':
      case 'fulles': {
        // Una placa seguida de caselles tapades (dues o tres files), a la meitat de baix.
        let best: Pos[] = [];
        for (let tries = 0; tries < 40 && best.length < count; tries++) {
          const height = COVER_HP[id] === 1 ? 2 + pickInt(2) : 2;
          const width = Math.ceil(count / height) + 1;
          const top = 3 + pickInt(Math.max(1, SIZE - 3 - height));
          const left = pickInt(Math.max(1, SIZE - width + 1));
          const area: Pos[] = [];
          for (let r = top; r < top + height; r++)
            for (let c = left; c < left + width; c++) if (inBoard(r, c) && isActive(mask, { row: r, col: c }) && plain(grid, cells, { row: r, col: c })) area.push({ row: r, col: c });
          if (area.length > best.length) best = area.slice(0, Math.max(count, area.length));
        }
        if (best.length < Math.ceil(count * 0.7)) return false;
        for (const p of best) grid[p.row]![p.col] = coverPiece(id, tileAt(p), `${id}-${p.row}-${p.col}-${rng.n++}`);
        break;
      }
      case 'estrella':
      case 'tortell':
      case 'cor': {
        // Una sola estrella (o un tortell), a dalt, perquè vagi baixant.
        const [p] = many(1, (q) => q.row <= 2 && !runBottom(q));
        if (!p) return false;
        grid[p.row]![p.col] = { id: `${id}-${p.row}-${p.col}-${rng.n++}`, kind: id };
        break;
      }
      case 'cinta': {
        // Una fila amb almenys 5 caselles actives seguides.
        const rows: number[] = [];
        for (let row = 1; row < SIZE - 1; row++) {
          let run = 0;
          let best = 0;
          for (let col = 0; col < SIZE; col++) {
            run = isActive(mask, { row, col }) ? run + 1 : 0;
            best = Math.max(best, run);
          }
          if (best >= 5) rows.push(row);
        }
        const row = rows[pickInt(rows.length)];
        if (row === undefined) return false;
        for (let col = 0; col < SIZE; col++) if (isActive(mask, { row, col })) cells[row]![col] = { kind: 'cinta' };
        break;
      }
    }
  }
  // Els elements no han de deixar cap combinació feta.
  return findMatches(grid).length === 0;
}
