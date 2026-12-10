/**
 * El calibratge del RemiCrack amb els jugadors automàtics. Fitxer generat per
 * `tools/recalibra-remicrack.ts` (`npm run recalibra`): el workflow
 * `recalibra-remicrack.yml` el torna a fer sol cada vegada que canvia el motor
 * del joc. No l'editis a mà. L'informe: `docs/REMICRACK-CALIBRATGE.md`.
 */
export const CALIBRAT_DATA = '2026-12-10';

export const CALIBRAT: {
  /** La mitjana del jugador a l'atzar al 9×9, per ajuda (`BOT_MEAN`). */
  botMean: readonly (readonly [help: number, points: number])[];
  /** El factor de l'objectiu de cada forma (`FAMILY_FACTOR`). */
  familyFactor: Readonly<Record<string, number>>;
  /** El factor de l'objectiu de cada element (`TARGET_EFFECT`). */
  targetEffect: Readonly<Record<string, number>>;
  /** El factor de l'objectiu amb fitxes de l'1 a N, en vegades l'1–3 (`numbersFactor`). */
  numbersFactor: Readonly<Record<string, number>>;
} = {
  botMean: [
    [0, 20100],
    [0.05, 20100],
    [0.1, 21000],
    [0.15, 22000],
  ],
  familyFactor: {
    quadrat: 1.05,
    octagon: 1,
    cercle: 0.85,
    piramide: 0.75,
    rectangle: 0.8,
    rombe: 0.7,
    creu: 0.8,
    copa: 0.8,
    marc: 0.7,
    pont: 0.85,
    embut: 0.8,
    arc: 0.9,
    finestres: 0.75,
    te: 0.75,
    rellotge: 0.8,
    ziga: 0.5,
    escaire: 0.6,
    escala: 0.45,
    corona: 0.8,
    campana: 0.65,
  },
  targetEffect: {
    neu: 1,
    glac: 0.95,
    bassal: 1,
    boira: 1,
    sorra: 0.95,
    fulles: 1,
    bloc: 1,
    caixa: 1,
    caixa2: 1,
    gel: 1,
    cadena: 1,
    molsa: 1,
    teranyina: 1,
    compte: 1,
    tapada: 1,
    camaleo: 1,
    comodi: 1.25,
    bomba: 1,
    fletxa: 1.05,
    llamp: 1.05,
    numero: 1.05,
    pinzell: 1.05,
    remoli: 1,
    doble: 1.05,
    trucat: 1.1,
    ou: 1.15,
    daurada: 1.2,
    bruta: 1.05,
    mirall: 1.4,
    portal: 1,
    cinta: 1.25,
    font: 1.1,
    clepsidra: 1.15,
    gerro: 1.05,
    clau: 1.05,
    cofre: 1.1,
    bombeta: 1.1,
    estrella: 1.15,
    confeti: 1.25,
    cor: 1.1,
    llufa: 1.2,
    ninot: 0.9,
    pala: 1.05,
    tortell: 1.15,
  },
  numbersFactor: {
    petit4: 0.75,
    mitja4: 0.8,
    mitja5: 0.7,
    gran4: 0.8,
    gran5: 0.7,
    gran6: 0.7,
  },
};
