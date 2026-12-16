/**
 * Els estils de la música de piano: un per joc (els sis jocs i la Remigi TV) i
 * per franja d'edat (7 × 3 = 21).
 *
 * Totes les peces surten del mateix generador (`compositor.ts`, el Piano New
 * Age de l'Skagenerator) i del mateix piano de cua; el que canvia és el que
 * cada estil en tria. La justificació completa és a `docs/MUSICA-PIANO.md`.
 *
 * **Les tres edats.** El gust musical d'una persona es fixa sobretot amb la
 * música que sent entre els 10 i els 30 anys (l'anomenat «bony de la
 * reminiscència»). Per això cada franja mira cap a la música de la seva
 * joventut, sempre tocada només amb piano:
 *
 * - **20–40 anys** (nascuts entre 1986 i 2006): el piano neoclàssic i
 *   cinematogràfic de les plataformes, les bandes sonores de sèries i
 *   videojocs i el «lo-fi» per estudiar. Bucles de quatre acords
 *   (I–V–vi–IV, i–♭VI–♭III–♭VII), colors add9 i sus2, ostinatos que es
 *   repeteixen, ritmes sincopats i poques modulacions.
 * - **41–60 anys** (1966–1985): el new age dels anys 80 i 90 i la balada
 *   romàntica de piano. Acords maj7 i add9, arpegis que flueixen, melodies
 *   cantables en arc, la melodia en octaves al clímax i modulacions sovint.
 *   És el generador original de l'Skagenerator gairebé tal qual.
 * - **61 anys o més** (fins al 1965): la tradició clàssica i romàntica i la
 *   cançó melòdica (valsos, nocturns, himnes, boleros). Harmonia funcional
 *   amb tríades i la dominant amb sèptima que resol, més compàs de 3/4,
 *   frases simètriques que tornen (la repetició fa la melodia familiar),
 *   tempos tranquils i dinàmica suau. A més, la melodia no puja tan amunt i
 *   el baix no baixa tant: amb l'edat es perd sobretot l'oïda dels aguts
 *   (presbiacúsia) i els greus massa greus emboliquen; el pedal es canvia a
 *   cada mig compàs perquè les notes no es barregin.
 *
 * **Els sis jocs.** Cada joc hi posa el seu caràcter:
 *
 * - **Partida del dia**: el ritual tranquil d'una partida al dia. Música
 *   lluminosa i serena, en major, que acompanya sense distreure.
 * - **Lliga**: competició per jornades i un campió. Un himne: tema principal
 *   que torna cada pocs fragments (com cada jornada), pols que empeny,
 *   modulacions un to amunt.
 * - **Repte**: el duel contra rivals que s'adapten. Tensió i determinació:
 *   sobretot en menor, amb un pols constant i suspensions que es resolen.
 * - **RemiDoku**: lògica i concentració. Minimalisme: poques notes,
 *   motius que es repeteixen, energia baixa i gairebé sense canvis bruscos
 *   (no ha de competir amb el pensament).
 * - **Tretigis**: fitxes que cauen cada vegada més de pressa. Moto perpetu
 *   en corxeres i semicorxeres, notes netes (sense pedal) i el tempo lligat a
 *   la velocitat de caiguda.
 * - **RemiCrack**: un viatge per capítols d'un conte. Música narrativa
 *   que comença amb la melodia del capítol (to, mode, compàs, tempo i motiu de
 *   `melodies.ts`) i la desenvolupa sense fi.
 * - **Remigi TV**: música de fons d'una retransmissió amb comentaristes. Ha
 *   de deixar sentir les veus: poques notes, dinàmica suau, energia baixa i
 *   gairebé plana, cap pols ni textura atapeïda, i la melodia una mica per
 *   sobre del registre de la veu parlada.
 */
import type { Estil } from './compositor';

export type Joc = 'dia' | 'lliga' | 'repte' | 'remidoku' | 'tretigis' | 'remicrack' | 'tv';
export type Edat = 'jove' | 'adult' | 'gran';

export const JOCS: readonly Joc[] = ['dia', 'lliga', 'repte', 'remidoku', 'tretigis', 'remicrack', 'tv'];
export const EDATS: readonly Edat[] = ['jove', 'adult', 'gran'];

export const NOM_JOC: Record<Joc, string> = {
  dia: 'Partida del dia',
  lliga: 'Lliga',
  repte: 'Repte',
  remidoku: 'RemiDoku',
  tretigis: 'Tretigis',
  remicrack: 'RemiCrack',
  tv: 'Remigi TV',
};

export const NOM_EDAT: Record<Edat, string> = { jove: '20–40 anys', adult: '41–60 anys', gran: '61 anys o més' };

/** El punt de partida de tots els estils: el Relax-New Age de l'Skagenerator. */
const BASE: Estil = {
  harmonia: 'newage',
  major: 0.72,
  tonics: { major: [0, 2, 3, 5, 7, 8, 10], minor: [2, 4, 7, 9, 0] },
  metre3: 0.2,
  bpm: [62, 76],
  textures: ['open', 'roll', 'arp', 'arpHarmony', 'wide'],
  ritmes: 'newage',
  salts: 0.25,
  registre: 67,
  sostre: 86,
  terra: 36,
  energia: { centre: 0.5, amplitud: 0.36, periode: [8, 13] },
  capitol: [3, 6],
  modulacio: 'veina',
  tema: false,
  pedal: 'acord',
  pols: ['eighth'],
  repeticio: 0.2,
  bucle: 0,
  velocitat: 58,
  dinamica: 20,
  humanitzar: 0.012,
  interludi: 0.25,
  canviCompas: 0.2,
  derivaTempo: 3,
};

/** Comú a la franja de 61 anys o més: registre més central, pedal net i dinàmica suau. */
const GRAN: Partial<Estil> = { harmonia: 'classica', registre: 66, sostre: 82, terra: 40, pedal: 'mig', dinamica: 14, salts: 0.2 };

export interface Perfil {
  joc: Joc;
  edat: Edat;
  /** El caràcter en poques paraules. */
  nom: string;
  /** Per què sona així (vegeu `docs/MUSICA-PIANO.md`). */
  motiu: string;
  estil: Estil;
}

const def = (joc: Joc, edat: Edat, nom: string, motiu: string, estil: Partial<Estil>): Perfil => ({
  joc,
  edat,
  nom,
  motiu,
  estil: { ...BASE, ...(edat === 'gran' ? GRAN : {}), ...estil },
});

export const PERFILS: Record<Joc, Record<Edat, Perfil>> = {
  dia: {
    jove: def('dia', 'jove', 'Matí neoclàssic', 'Piano de llista de reproducció per concentrar-se: bucles de quatre acords, ostinato suau i melodia sincopada, en major lluminós.', {
      harmonia: 'moderna', major: 0.7, bpm: [70, 84], metre3: 0.1, textures: ['open', 'ostinato', 'arp', 'arpHarmony'], ritmes: 'sincopat', bucle: 0.55,
      registre: 69, energia: { centre: 0.45, amplitud: 0.28, periode: [8, 12] }, repeticio: 0.35, capitol: [4, 7],
    }),
    adult: def('dia', 'adult', 'Relax-New Age', 'El Relax-New Age de l’Skagenerator tal qual: acords maj7 i add9, arpegis que flueixen i modulacions a tonalitats veïnes, com el new age de piano dels 80 i 90.', {
      major: 0.78,
    }),
    gran: def('dia', 'gran', 'Vals i cançó del matí', 'Melodia cantable i simètrica sobre tríades i la dominant que resol; sovint en vals; acompanyament d’Alberti com a les sonates clàssiques.', {
      major: 0.85, bpm: [60, 72], metre3: 0.45, textures: ['open', 'waltz', 'alberti', 'arpHarmony'], ritmes: 'cantabile', salts: 0.15, repeticio: 0.5, interludi: 0.1,
    }),
  },
  lliga: {
    jove: def('lliga', 'jove', 'Èpic cinematogràfic', 'Com una banda sonora èpica de pel·lícula o de videojoc: bucle menor i–♭VI–♭III–♭VII, ostinato de semicorxeres i un tema principal que torna a cada «jornada».', {
      harmonia: 'moderna', major: 0.35, tema: true, metre3: 0, bpm: [92, 112], textures: ['ostinato', 'pulse', 'pulseChords', 'full'], pols: ['sixteenth', 'eighth'],
      ritmes: 'epic', salts: 0.7, modulacio: 'puja', bucle: 0.5, pedal: 'mig', registre: 70, sostre: 89, velocitat: 62, energia: { centre: 0.62, amplitud: 0.3, periode: [7, 11] },
    }),
    adult: def('lliga', 'adult', 'Èpic-New Age', 'L’Èpic-New Age de l’Skagenerator: pols de piano en tresets, tríades de fanfàrria amb el gir ♭VII, melodia heroica amb salts de quinta i un tema que torna i puja un to.', {
      harmonia: 'epica', major: 0.85, tema: true, metre3: 0, bpm: [88, 108], textures: ['pulse', 'pulseChords', 'full'], pols: ['triplet', 'triplet', 'eighth', 'sixteenth'],
      ritmes: 'epic', salts: 0.75, modulacio: 'puja', pedal: 'sec', registre: 70, sostre: 89, velocitat: 64, energia: { centre: 0.64, amplitud: 0.3, periode: [7, 11] },
    }),
    gran: def('lliga', 'gran', 'Himne i marxa', 'Un himne de piano: acords plens a cada temps, ritmes puntejats de marxa, cadències perfectes i un tema principal que torna, com els himnes i les marxes de sempre.', {
      major: 0.9, tema: true, metre3: 0, bpm: [76, 96], textures: ['block', 'alberti', 'pulseChords', 'full'], pols: ['eighth', 'triplet'], ritmes: 'epic',
      salts: 0.45, modulacio: 'puja', repeticio: 0.4, registre: 68, sostre: 83, velocitat: 62,
    }),
  },
  repte: {
    jove: def('repte', 'jove', 'Tensió en bucle', 'Ostinato menor que no s’atura (com la música de tensió de sèries i jocs), síncopes i bucles que mantenen la concentració en el duel.', {
      harmonia: 'moderna', major: 0.2, bpm: [80, 96], metre3: 0.05, textures: ['ostinato', 'arp', 'pulse', 'pulseChords'], pols: ['eighth', 'sixteenth'], ritmes: 'sincopat',
      bucle: 0.6, salts: 0.4, capitol: [5, 8], pedal: 'mig', energia: { centre: 0.55, amplitud: 0.3, periode: [7, 11] },
    }),
    adult: def('repte', 'adult', 'New age dramàtic', 'New age en menor amb pols de tresets quan puja l’energia: les suspensions (sus4) es resolen com una jugada que surt bé.', {
      major: 0.3, bpm: [76, 92], textures: ['roll', 'arp', 'pulse', 'pulseChords', 'wide'], pols: ['triplet', 'eighth'], salts: 0.45, metre3: 0.1,
      energia: { centre: 0.55, amplitud: 0.34, periode: [7, 12] },
    }),
    gran: def('repte', 'gran', 'Drama romàntic', 'Com un nocturn o un estudi romàntic: menor amb la sensible (dominant major), arpegis amplis i acompanyament d’Alberti; la tensió es resol sempre a la tònica.', {
      major: 0.35, bpm: [66, 84], metre3: 0.3, textures: ['open', 'alberti', 'arpHarmony', 'wide'], ritmes: 'cantabile', salts: 0.3, repeticio: 0.45,
    }),
  },
  remidoku: {
    jove: def('remidoku', 'jove', 'Piano per estudiar', 'Minimalisme de llista per estudiar: un ostinato que gairebé no canvia, poques notes llargues a la melodia, gairebé sense modulacions i a volum baix.', {
      harmonia: 'moderna', major: 0.55, bpm: [64, 76], metre3: 0.1, textures: ['open', 'ostinato', 'ostinato', 'arp'], ritmes: 'minimal', bucle: 0.7, modulacio: 'cap',
      capitol: [6, 10], energia: { centre: 0.35, amplitud: 0.15, periode: [10, 14] }, velocitat: 50, dinamica: 10, interludi: 0.35, salts: 0.15, repeticio: 0.4,
    }),
    adult: def('remidoku', 'adult', 'New age contemplatiu', 'El Relax-New Age en la versió més quieta: acords oberts i arpegis lents, melodia de notes llargues i onades d’energia petites.', {
      major: 0.65, bpm: [58, 68], metre3: 0.3, textures: ['open', 'roll', 'arp'], ritmes: 'minimal', capitol: [5, 8], energia: { centre: 0.3, amplitud: 0.18, periode: [10, 14] },
      velocitat: 50, dinamica: 12, salts: 0.15,
    }),
    gran: def('remidoku', 'gran', 'Gimnopèdia tranquil·la', 'Un tres per quatre lent i transparent, com les peces tranquil·les de saló: baix i acord, melodia senzilla que es repeteix i res que sobti.', {
      major: 0.7, bpm: [54, 66], metre3: 0.65, textures: ['open', 'waltz', 'roll'], ritmes: 'minimal', registre: 65, sostre: 79, capitol: [5, 8],
      energia: { centre: 0.3, amplitud: 0.15, periode: [10, 14] }, velocitat: 50, dinamica: 10, repeticio: 0.6, salts: 0.1,
    }),
  },
  tretigis: {
    jove: def('tretigis', 'jove', 'Arcade modern', 'Motor de semicorxeres a la mà esquerra i motius curts i repetits, en menor, com la música dels jocs d’arcade actuals; el tempo segueix la velocitat de caiguda.', {
      harmonia: 'moderna', major: 0.25, bpm: [112, 168], metre3: 0, textures: ['pulse', 'pulseChords', 'full'], pols: ['eighth', 'sixteenth'], ritmes: 'arcade', salts: 0.55,
      bucle: 0.6, pedal: 'sec', capitol: [3, 5], energia: { centre: 0.62, amplitud: 0.28, periode: [6, 9] }, humanitzar: 0.004, velocitat: 62, interludi: 0, canviCompas: 0,
    }),
    adult: def('tretigis', 'adult', 'Arcade dels 80', 'Pols de corxeres com el synth-pop i les màquines recreatives dels 80, tríades netes i modulacions un to amunt que acceleren la sensació de pressa.', {
      harmonia: 'epica', major: 0.45, bpm: [108, 160], metre3: 0, textures: ['pulse', 'pulseChords', 'full'], pols: ['eighth'], ritmes: 'arcade', salts: 0.5, modulacio: 'puja',
      pedal: 'sec', capitol: [3, 5], energia: { centre: 0.62, amplitud: 0.28, periode: [6, 9] }, humanitzar: 0.005, velocitat: 62, interludi: 0, canviCompas: 0,
    }),
    gran: def('tretigis', 'gran', 'Dansa popular', 'Una dansa ràpida en menor amb la sensible, com les danses populars: baix d’Alberti, frases que es repeteixen i notes netes; més tranquil·la quan les fitxes cauen a poc a poc.', {
      major: 0.3, bpm: [100, 150], metre3: 0, textures: ['alberti', 'pulse', 'pulseChords'], pols: ['eighth'], ritmes: 'arcade', salts: 0.35, pedal: 'sec', repeticio: 0.5,
      registre: 67, capitol: [3, 5], humanitzar: 0.006, interludi: 0, canviCompas: 0,
    }),
  },
  remicrack: {
    jove: def('remicrack', 'jove', 'Aventura de videojoc', 'Com la banda sonora d’un joc d’aventures: la melodia del capítol es desenvolupa amb ostinatos, síncopes i colors add9.', {
      harmonia: 'moderna', bpm: [76, 104], metre3: 0.3, textures: ['open', 'arp', 'ostinato', 'arpHarmony'], ritmes: 'sincopat', salts: 0.45, capitol: [3, 5],
    }),
    adult: def('remicrack', 'adult', 'Conte new age', 'El Relax-New Age que explica un conte: la melodia del capítol obre la peça i es transforma fragment a fragment, amb vals de tant en tant.', {
      bpm: [66, 104], metre3: 0.45,
    }),
    gran: def('remicrack', 'gran', 'Vals de conte', 'Vals i cançó de conte: la melodia del capítol amb baix i acord, frases que tornen i cadències clares.', {
      bpm: [72, 108], metre3: 0.6, textures: ['open', 'waltz', 'alberti', 'arpHarmony'], ritmes: 'cantabile', repeticio: 0.45,
    }),
  },
  tv: {
    jove: def('tv', 'jove', 'Lo-fi de retransmissió', 'El piano «lo-fi» de les retransmissions i els vídeos en directe: un bucle de quatre acords i un ostinato suau, amb una melodia sincopada que entra i surt sense tapar les veus.', {
      harmonia: 'moderna', major: 0.55, bpm: [68, 80], metre3: 0, textures: ['open', 'ostinato', 'arp'], ritmes: 'sincopat', bucle: 0.7, capitol: [5, 8],
      energia: { centre: 0.32, amplitud: 0.14, periode: [10, 14] }, registre: 71, velocitat: 46, dinamica: 10, salts: 0.2, interludi: 0.35, repeticio: 0.4,
    }),
    adult: def('tv', 'adult', 'Lounge new age', 'El new age de sobretaula dels programes dels 80 i 90: acords maj7 i m9 oberts o arpegiats a poc a poc i una melodia de notes llargues, a sota de les veus.', {
      major: 0.7, bpm: [60, 72], metre3: 0.15, textures: ['open', 'roll', 'arp'], ritmes: 'minimal', capitol: [4, 7],
      energia: { centre: 0.3, amplitud: 0.15, periode: [10, 14] }, registre: 71, velocitat: 46, dinamica: 10, salts: 0.2, interludi: 0.3,
    }),
    gran: def('tv', 'gran', 'Piano de saló', 'El piano de saló dels programes de sobretaula de sempre: cançó tranquil·la amb tríades i la dominant que resol, de vegades en vals, i frases que tornen.', {
      major: 0.8, bpm: [58, 72], metre3: 0.4, textures: ['open', 'waltz', 'roll'], ritmes: 'cantabile', registre: 69,
      energia: { centre: 0.3, amplitud: 0.14, periode: [10, 14] }, velocitat: 46, dinamica: 10, repeticio: 0.5, salts: 0.15, interludi: 0.2,
    }),
  },
};

export const perfilDe = (joc: Joc, edat: Edat): Perfil => PERFILS[joc][edat];
