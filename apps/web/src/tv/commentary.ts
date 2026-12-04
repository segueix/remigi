import {
  analyzeMeld,
  finalScores,
  isJoker,
  isNumberTile,
  meldPoints,
  type GameState,
  type Meld,
  type NumberTile,
} from '@remigi/core';
import { movedBoardTileIds } from '../game/missedChances';

/**
 * Els comentaris de Remigi TV: dues veus (una de femenina i una de masculina)
 * que expliquen la partida torn a torn. Ella narra el que passa a la taula;
 * ell ho analitza: les omissions (robar quan hi havia jugada), les jugades
 * curtes (baixar-ne menys de les que es podia) i les jugades perfectes.
 *
 * Com a la TV d'El Tauler, tot el que diuen és verificat: el que ha passat surt
 * de comparar l'estat d'abans i el de després, i el que es podia fer surt de
 * l'anàlisi del motor (`engine.analyze`, sense errors humans), que arriba ja
 * calculada. Aquest mòdul no toca el DOM, la xarxa ni el motor: és pur.
 */

export type Speaker = 'ella' | 'ell';

export type CommentKind =
  | 'intro'
  | 'jugada'
  | 'sortida'
  | 'omissio'
  | 'curta'
  | 'perfecta'
  | 'avis'
  | 'sac'
  | 'recompte'
  | 'ratxa'
  | 'lider'
  | 'final';

export interface Comment {
  speaker: Speaker;
  text: string;
  kind: CommentKind;
}

/** El que el motor diu que es podia fer abans del moviment. */
export interface TurnAnalysis {
  /** Fitxes del faristol que baixava la millor jugada (0 si no n'hi havia). */
  bestTiles: number;
  /** Identificadors d'aquestes fitxes: diuen si és la mateixa omissió d'abans. */
  bestTileIds: readonly string[];
}

/** El que els comentaristes recorden d'un torn a l'altre. */
export interface TvMemory {
  /** Omissions i jugades curtes de cada jugador. */
  omissions: number[];
  /** L'última omissió comentada de cada jugador, per no repetir-la torn rere torn. */
  lastOmission: (string | null)[];
  /** La quantitat de fitxes més baixa ja anunciada de cada jugador. */
  lowAnnounced: number[];
  bagEmptyAnnounced: boolean;
  turnsSinceRecount: number;
  /** Torns seguits de cada jugador sense cap jugada possible (verificat pel motor). */
  stuck: number[];
  /** Qui va sol al davant (menys fitxes), o null si encara no se sap. */
  leader: number | null;
  /** Torn de l'últim comentari de ratxa (n'hi ha prou amb un cada dues voltes). */
  lastStreakTurn: number;
  /** Ja s'ha dit que ningú no pot sortir. */
  slowStartAnnounced: boolean;
}

export function newMemory(players: number): TvMemory {
  return {
    omissions: Array(players).fill(0),
    lastOmission: Array(players).fill(null),
    lowAnnounced: Array(players).fill(Infinity),
    bagEmptyAnnounced: false,
    turnsSinceRecount: 0,
    stuck: Array(players).fill(0),
    leader: null,
    lastStreakTurn: -Infinity,
    slowStartAnnounced: false,
  };
}

export type Pick = <T>(options: readonly T[]) => T;

/** Tria a l'atzar amb el generador donat (proves deterministes). */
export function picker(random: () => number = Math.random): Pick {
  return (options) => options[Math.min(options.length - 1, Math.floor(random() * options.length))];
}

/* ---------- Paraules ---------- */

const FEMININE = [
  'zero', 'una', 'dues', 'tres', 'quatre', 'cinc', 'sis', 'set', 'vuit', 'nou', 'deu',
  'onze', 'dotze', 'tretze', 'catorze', 'quinze', 'setze', 'disset', 'divuit', 'dinou', 'vint',
];
const MASCULINE = ['zero', 'un', 'dos', ...FEMININE.slice(3)];

/** «dues fitxes», «una fitxa»: el compte en lletres fins a vint. */
export function tilesWord(n: number): string {
  const word = FEMININE[n] ?? String(n);
  return `${word} ${n === 1 ? 'fitxa' : 'fitxes'}`;
}

export function pointsWord(n: number): string {
  const word = MASCULINE[n] ?? String(n);
  return `${word} ${n === 1 ? 'punt' : 'punts'}`;
}

const NUMBER_NAMES = ['', 'u', 'dos', 'tres', 'quatre', 'cinc', 'sis', 'set', 'vuit', 'nou', 'deu', 'onze', 'dotze', 'tretze'];
const NUMBER_PLURALS = ['', 'uns', 'dosos', 'tresos', 'quatres', 'cincs', 'sisos', 'sets', 'vuits', 'nous', 'deus', 'onzes', 'dotzes', 'tretzes'];
const RUN_COLORS = { red: 'vermella', blue: 'blava', black: 'negra', orange: 'taronja' } as const;

/** «de l'u», «del tres»; «a l'onze», «al sis». */
function fromValue(value: number): string {
  return value === 1 || value === 11 ? `de l’${NUMBER_NAMES[value]}` : `del ${NUMBER_NAMES[value]}`;
}
function toValue(value: number): string {
  return value === 1 || value === 11 ? `a l’${NUMBER_NAMES[value]}` : `al ${NUMBER_NAMES[value]}`;
}

/** «una escala blava del tres al sis», «un grup de quatre sets». */
export function describeMeld(meld: Meld): string {
  const info = analyzeMeld(meld);
  const numbers = meld.filter(isNumberTile);
  const jokers = meld.length - numbers.length;
  const withJoker = jokers === 0 ? '' : jokers === 1 ? ' amb el comodí' : ' amb els dos comodins';
  if (!info.valid || numbers.length === 0) return `una jugada ${de(tilesWord(meld.length))}`;
  if (info.kind === 'group') {
    const plural = NUMBER_PLURALS[numbers[0].value];
    return meld.length === 3 ? `un trio ${de(plural)}${withJoker}` : `un grup de quatre ${plural}${withJoker}`;
  }
  const anchorIndex = meld.findIndex(isNumberTile);
  const anchor = meld[anchorIndex] as NumberTile;
  const start = anchor.value - anchorIndex;
  const end = start + meld.length - 1;
  return `una escala ${RUN_COLORS[anchor.color]} ${fromValue(start)} ${toValue(end)}${withJoker}`;
}

/** «GuineuAstuta» → «Guineu Astuta»: que la veu ho llegeixi com dues paraules. */
export function spokenName(name: string): string {
  return name.replace(/([a-zà-ÿ])([A-ZÀ-Þ])/g, '$1 $2');
}

/** «de Grau», «d’Eriçó», «d’onze»: la preposició apostrofada davant de vocal (o hac i vocal). */
export function de(word: string): string {
  return /^h?[aeiouàèéíïòóúü]/i.test(word) ? `d’${word}` : `de ${word}`;
}

/** «A, B i C». */
export function listWords(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} i ${items[items.length - 1]}`;
}

/* ---------- Comentaristes ---------- */

export interface Commentators {
  /** Com es presenta cadascú: «l’Elia», «en Grau». */
  ella: string;
  ell: string;
}

export interface IntroContext {
  /** Directe (bots ara mateix) o una partida de l'historial. */
  kind: 'directe' | 'historial';
  /** Per a l'historial: «del 3 de desembre», «de la lliga»… */
  about?: string;
}

export function introComments(
  state: GameState,
  voices: Commentators,
  context: IntroContext,
  pick: Pick = picker(),
): Comment[] {
  const names = state.players.map((player) => spokenName(player.name));
  const first = names[state.currentPlayer];
  const hello =
    context.kind === 'directe'
      ? pick([
          `Bones, i benvinguts a Remigi TV, en directe! Sóc ${voices.ella}, i m’acompanya ${voices.ell}.`,
          `Comença una partida en directe a Remigi TV. Sóc ${voices.ella}, amb ${voices.ell} al costat.`,
          `Hola a tothom! Això és Remigi TV i la partida comença ara mateix. Us parla ${voices.ella}, i al meu costat, ${voices.ell}.`,
        ])
      : `Benvinguts a Remigi TV. Avui tornem a veure una partida${context.about ? ` ${context.about}` : ''}. Sóc ${voices.ella}, i m’acompanya ${voices.ell}.`;
  return [
    { speaker: 'ella', kind: 'intro', text: hello },
    {
      speaker: 'ell',
      kind: 'intro',
      text: pick([
        `A la taula hi ha ${listWords(names)}, amb catorze fitxes cadascú. Comença ${first}.`,
        `Avui s’asseuen a la taula ${listWords(names)}. Catorze fitxes per cap, i obre el joc ${first}.`,
      ]),
    },
  ];
}

export interface TurnCommentary {
  comments: Comment[];
  /** Línia curta per al rètol, també dels torns sense veu. */
  caption: string;
  memory: TvMemory;
}

/**
 * Els comentaris d'un torn: `before` és la partida just abans del moviment
 * del jugador `before.currentPlayer`, i `after`, just després. `analysis` és
 * el que el motor hi veia (o `null` si no s'ha pogut analitzar: llavors no es
 * parla d'omissions).
 */
export function turnComments(
  before: GameState,
  after: GameState,
  analysis: TurnAnalysis | null,
  memory: TvMemory,
  pick: Pick = picker(),
): TurnCommentary {
  const mover = before.currentPlayer;
  const name = spokenName(before.players[mover].name);
  const rackBefore = before.players[mover].rack;
  const rackAfter = after.players[mover].rack;
  const played = rackBefore.length - rackAfter.length;
  const comments: Comment[] = [];
  const next: TvMemory = {
    ...memory,
    omissions: [...memory.omissions],
    lastOmission: [...memory.lastOmission],
    lowAnnounced: [...memory.lowAnnounced],
    turnsSinceRecount: memory.turnsSinceRecount + 1,
    stuck: [...(memory.stuck ?? before.players.map(() => 0))],
    leader: memory.leader ?? null,
    lastStreakTurn: memory.lastStreakTurn ?? -Infinity,
    slowStartAnnounced: memory.slowStartAnnounced ?? false,
  };
  let caption: string;
  const bestKey = analysis ? [...analysis.bestTileIds].sort().join('|') : null;

  if (played <= 0) {
    const passed = before.bag.length === 0;
    const noMove = analysis !== null && analysis.bestTiles === 0;
    caption = noMove
      ? `${name} no té cap jugada possible: ${passed ? 'passa' : 'roba una fitxa'}.`
      : passed
        ? `${name} passa.`
        : `${name} roba una fitxa.`;
    next.stuck[mover] = noMove ? next.stuck[mover] + 1 : 0;
    const players = before.players.length;
    const nobodyOut = !after.players.some((player) => player.hasOpened);
    if (noMove && nobodyOut && !next.slowStartAnnounced && next.stuck.every((n) => n >= 2)) {
      // A l'inici, si ningú no pot sortir, es diu una vegada per a tots.
      next.slowStartAnnounced = true;
      next.lastStreakTurn = before.turn;
      comments.push({
        speaker: 'ella',
        kind: 'ratxa',
        text: pick([
          'Inici travat: dues voltes i ningú no té encara la sortida.',
          'Comença lenta, la partida: ningú no troba els trenta punts per sortir.',
          'De moment, tothom roba. Els trenta punts de la sortida es fan esperar.',
        ]),
      });
    } else if (
      noMove &&
      !nobodyOut &&
      next.stuck[mover] >= 3 &&
      next.stuck[mover] % 3 === 0 &&
      before.turn - next.lastStreakTurn >= players * 2
    ) {
      next.lastStreakTurn = before.turn;
      const turns = FEMININE[next.stuck[mover]] === undefined ? next.stuck[mover] : MASCULINE[next.stuck[mover]];
      comments.push({
        speaker: 'ella',
        kind: 'ratxa',
        text: pick([
          `${name} ja porta ${turns} torns seguits sense cap jugada possible. El faristol se li va omplint.`,
          `Mala ratxa per a ${name}: ${turns} torns sense poder baixar res.`,
          `${name} no troba la manera d’entrar: ${turns} torns seguits robant.`,
        ]),
      });
    }
    if (analysis && analysis.bestTiles >= 2 && bestKey !== memory.lastOmission[mover]) {
      next.omissions[mover] += 1;
      next.lastOmission[mover] = bestKey;
      const n = tilesWord(analysis.bestTiles);
      const verb = passed ? 'ha passat' : 'ha robat';
      comments.push({
        speaker: 'ell',
        kind: 'omissio',
        text: !before.players[mover].hasOpened
          ? pick([
              `Compte, que ${name} ${verb} i ja podia fer la sortida: tenia ${n} per baixar.`,
              `Omissió ${de(name)}: la sortida ja hi era, amb ${n}, i ${passed ? 'ha passat' : 'ha preferit robar'}.`,
              `${name} tenia la sortida a la mà, ${n}, i no l’ha feta.`,
            ])
          : pick([
              `Ull, que ${name} ${verb} i podia baixar ${n}.`,
              `Aquí hi ha una omissió: ${name} tenia jugada ${de(n)} i ${passed ? 'ha passat' : 'ha robat'}.`,
              `${name} ${verb}, però el motor hi veia una jugada ${de(n)}. Se l’ha deixada escapar.`,
              `Atenció a aquesta: ${name} podia col·locar ${n} i no ho ha fet.`,
              `Una ocasió perduda per a ${name}: hi havia jugada ${de(n)}.`,
            ]),
      });
      if (!before.players[mover].hasOpened) {
        // Si no surt, pot ser que no ho hagi vist… o que s'ho guardi expressament.
        comments.push({
          speaker: 'ella',
          kind: 'omissio',
          text: pick([
            'Potser no ho ha vist… o potser prefereix reservar-se les fitxes per sortir més endavant amb més força.',
            'Qui sap si és un descuit o una estratègia: hi ha qui s’estima més esperar i no ensenyar el joc tan aviat.',
            'Pot ser que no hagi vist la combinació, o que vulgui guardar-se-la. De vegades, esperar també és jugar.',
            'O no ho ha vist, o s’ho reserva. Amb tantes fitxes a la mà, però, esperar té un preu.',
          ]),
        });
      }
    }
  } else {
    const fromRack = new Set(rackBefore.map((tile) => tile.id));
    const newMelds = after.board.filter((meld) => meld.every((tile) => fromRack.has(tile.id)));
    const newMeldTiles = newMelds.reduce((sum, meld) => sum + meld.length, 0);
    const moved = movedBoardTileIds(before.board, after.board).size;
    const usedJoker = rackBefore.some(isJoker) && !rackAfter.some(isJoker);
    const opened = !before.players[mover].hasOpened && after.players[mover].hasOpened;
    caption = `${name} baixa ${tilesWord(played)}.`;

    let text: string;
    if (opened) {
      const points = newMelds.reduce((sum, meld) => sum + meldPoints(meld), 0);
      text = pick([
        `${name} fa la sortida amb ${pointsWord(points)}: ${newMelds.length === 1 ? describeMeld(newMelds[0]) : `baixa ${tilesWord(played)}`}.`,
        `Sortida ${de(name)}! ${pointsWord(points).replace(/^./, (c) => c.toUpperCase())} amb ${tilesWord(played)}.`,
        `Ja hi és! ${name} obre amb ${pointsWord(points)} i deixa ${tilesWord(played)} a la taula.`,
      ]);
      if (points >= 50) text += pick([' Una sortida de luxe!', ' Quina manera d’entrar a la partida!']);
      caption = `${name} fa la sortida (${points} punts).`;
    } else if (moved > 0) {
      text = pick([
        `${name} reordena la taula: mou ${tilesWord(moved)} i en baixa ${tilesWord(played).replace(/ fitx(a|es)$/, '')} de la mà.`,
        `Moviment de taula ${de(name)}: recol·loca ${tilesWord(moved)} per baixar-ne ${tilesWord(played).replace(/ fitx(a|es)$/, '')}.`,
        `Ara ${name} remena la taula: desfà i refà jugades, mou ${tilesWord(moved)} i col·loca ${tilesWord(played)} del faristol.`,
      ]);
    } else if (newMelds.length > 0) {
      const extra = played - newMeldTiles;
      text = `${name} baixa ${describeMeld(newMelds[0])}${
        newMelds.length > 1 ? ` i ${newMelds.length - 1 === 1 ? 'una jugada més' : `${FEMININE[newMelds.length - 1]} jugades més`}` : ''
      }${extra > 0 ? `, i encara col·loca ${tilesWord(extra)} a la taula` : ''}.`;
    } else {
      text = pick([
        `${name} allarga jugades de la taula amb ${tilesWord(played)}.`,
        `${name} hi afegeix ${tilesWord(played)}, aprofitant el que ja hi ha a la taula.`,
        `Sense fer gaire soroll, ${name} enganxa ${tilesWord(played)} a jugades que ja hi havia.`,
      ]);
    }
    if (usedJoker && !opened) text += pick([' I hi fa servir el comodí.', ' I gasta el comodí.', ' El comodí, a la taula!']);
    comments.push({ speaker: 'ella', kind: opened ? 'sortida' : 'jugada', text });

    if (analysis) {
      const left = analysis.bestTiles - played;
      if (left >= 2) {
        next.omissions[mover] += 1;
        comments.push({
          speaker: 'ell',
          kind: 'curta',
          text: pick([
            `Bé, però se n’ha deixat ${tilesWord(left)} a la mà: hi havia jugada ${de(tilesWord(analysis.bestTiles))}.`,
            `Jugada curta: ${name} podia baixar-ne ${tilesWord(analysis.bestTiles).replace(/ fitx(a|es)$/, '')}, ${FEMININE[left] ?? left} més de les que ha baixat.`,
            `Correcte, però hi havia més: el motor hi veia ${tilesWord(analysis.bestTiles)}, i ${name} ${played === 1 ? 'n’ha posat una' : `n’ha posat ${FEMININE[played] ?? played}`}.`,
          ]),
        });
      } else if (played === analysis.bestTiles && (played >= 5 || moved > 0)) {
        comments.push({
          speaker: 'ell',
          kind: 'perfecta',
          text: pick([
            'Jugada perfecta: no se’n podia baixar cap més.',
            `Res a dir: és exactament el que hauria fet el motor.`,
            `Molt ben vist per ${name}: és la millor jugada possible.`,
            `Això és llegir bé la taula: ${name} ho aprofita tot.`,
            'Impecable. Si jo fos a la taula, no ho hauria fet millor.',
          ]),
        });
      }
    }
    next.lastOmission[mover] = null;
  }

  /* Algú s'acosta al final. */
  const left = rackAfter.length;
  if (left > 0 && left <= 2 && left < next.lowAnnounced[mover] && after.status === 'playing') {
    next.lowAnnounced[mover] = left;
    comments.push({
      speaker: comments.length > 0 && comments[comments.length - 1].speaker === 'ella' ? 'ell' : 'ella',
      kind: 'avis',
      text:
        left === 1
          ? pick([`Atenció, que a ${name} només li queda una fitxa!`, `${name} es queda amb una sola fitxa. Pot tancar al proper torn!`])
          : pick([`Compte amb ${name}: ja només té dues fitxes.`, `${name} s’acosta al final: li queden dues fitxes.`]),
    });
  }

  if (!memory.bagEmptyAnnounced && before.bag.length > 0 && after.bag.length === 0 && after.status === 'playing') {
    next.bagEmptyAnnounced = true;
    comments.push({
      speaker: 'ell',
      kind: 'sac',
      text: 'S’ha buidat el sac. A partir d’ara, qui no pugui jugar haurà de passar.',
    });
  }

  /* Qui va sol al davant (menys fitxes). El primer cop només s'apunta. */
  if (after.status === 'playing') {
    const counts = after.players.map((player) => player.rack.length);
    const fewest = Math.min(...counts);
    const leaders = counts.flatMap((count, index) => (count === fewest ? [index] : []));
    if (leaders.length === 1) {
      const leader = leaders[0];
      if (memory.leader !== null && memory.leader !== undefined && memory.leader !== leader && leader === mover && before.turn > before.players.length * 2) {
        const leaderName = spokenName(after.players[leader].name);
        comments.push({
          speaker: 'ella',
          kind: 'lider',
          text: pick([
            `I amb això, ${leaderName} passa al davant: és qui té menys fitxes.`,
            `Canvi al capdavant! Ara mana ${leaderName}, amb ${tilesWord(fewest)}.`,
            `${leaderName} s’escapa: ja és qui en té menys a la mà.`,
          ]),
        });
      }
      next.leader = leader;
    }
  }

  /* Cada volta i mitja de taula sense res a dir, un recompte. */
  const recountEvery = before.players.length * 4;
  if (comments.length > 0) next.turnsSinceRecount = 0;
  else if (next.turnsSinceRecount >= recountEvery && after.status === 'playing') {
    next.turnsSinceRecount = 0;
    comments.push({ speaker: 'ella', kind: 'recompte', text: recount(after) });
  }

  return { comments, caption, memory: next };
}

/** «Recompte: al davant, X, amb sis fitxes; després…» */
export function recount(state: GameState): string {
  const order = state.players
    .map((player, index) => ({ name: spokenName(player.name), tiles: player.rack.length, index }))
    .sort((a, b) => a.tiles - b.tiles || a.index - b.index);
  const [leader, ...rest] = order;
  return `Recompte: va al davant ${leader.name}, amb ${tilesWord(leader.tiles)}; ${listWords(
    rest.map((item) => `${item.name} en té ${FEMININE[item.tiles] ?? item.tiles}`),
  )}. Al sac en queden ${FEMININE[state.bag.length] ?? state.bag.length}.`;
}

/** El tancament: qui guanya, el marcador i el balanç d'omissions. */
export function closingComments(state: GameState, memory: TvMemory, pick: Pick = picker()): Comment[] {
  const winnerIndex = state.players.findIndex((player) => player.id === state.winnerId);
  const winner = state.players[winnerIndex];
  const comments: Comment[] = [];
  if (winner) {
    const name = spokenName(winner.name);
    comments.push({
      speaker: 'ella',
      kind: 'final',
      text:
        winner.rack.length === 0
          ? pick([
              `I ${name} col·loca l’última fitxa! Guanya la partida!`,
              `${name} es queda sense fitxes i s’emporta la partida!`,
              `Final! ${name} buida el faristol i guanya.`,
            ])
          : `Partida bloquejada: el sac és buit i ningú no pot jugar. Guanya ${name}, que és qui té menys punts a la mà.`,
    });
  }
  const scores = finalScores(state);
  comments.push({
    speaker: 'ell',
    kind: 'final',
    text: `Marcador final: ${listWords(
      scores.map((score) =>
        score.points >= 0
          ? `${spokenName(score.name)} en suma ${score.points}`
          : `${spokenName(score.name)} en resta ${-score.points}`,
      ),
    )}.`,
  });
  const total = memory.omissions.reduce((sum, n) => sum + n, 0);
  if (total === 0) {
    comments.push({
      speaker: 'ell',
      kind: 'final',
      text: 'I una partida neta: ningú no s’ha deixat cap jugada clara.',
    });
  } else {
    const who = state.players
      .map((player, index) => ({ name: spokenName(player.name), n: memory.omissions[index] ?? 0 }))
      .filter((item) => item.n > 0)
      .sort((a, b) => b.n - a.n)
      .map((item) => `${item.name}, ${item.n === 1 ? 'una' : FEMININE[item.n] ?? item.n}`);
    comments.push({
      speaker: 'ell',
      kind: 'final',
      text: `Pel que fa a omissions i jugades curtes: ${listWords(who)}.`,
    });
  }
  comments.push({
    speaker: 'ella',
    kind: 'final',
    text: pick([
      'Això és tot des de Remigi TV. Fins a la propera partida!',
      'Gràcies per mirar Remigi TV. Fins aviat!',
      'I fins aquí la retransmissió. Una abraçada, i fins a la propera!',
    ]),
  });
  return comments;
}
