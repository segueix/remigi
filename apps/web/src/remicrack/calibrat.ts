/**
 * El calibratge del RemiCrack amb els jugadors automàtics. Fitxer generat per
 * `tools/recalibra-remicrack.ts` (`npm run recalibra`): el workflow
 * `recalibra-remicrack.yml` el torna a fer sol cada vegada que canvia el motor
 * del joc. No l'editis a mà. L'informe: `docs/REMICRACK-CALIBRATGE.md`.
 */
export const CALIBRAT_DATA = '2026-12-09';

export const CALIBRAT: {
  /** La mitjana del jugador a l'atzar al 9×9, per ajuda (`BOT_MEAN`). */
  botMean: readonly (readonly [help: number, points: number])[];
  /** El factor de l'objectiu de cada forma (`FAMILY_FACTOR`). */
  familyFactor: Readonly<Record<string, number>>;
  /** El factor de l'objectiu de cada element (`TARGET_EFFECT`). */
  targetEffect: Readonly<Record<string, number>>;
} = {
  botMean: [
    [0, 19700],
    [0.05, 20200],
    [0.1, 20800],
    [0.15, 22400],
  ],
  familyFactor: {
    quadrat: 1.05,
    octagon: 1,
    cercle: 0.85,
    piramide: 0.7,
    rectangle: 0.8,
    rombe: 0.7,
    creu: 0.8,
    copa: 0.8,
    marc: 0.75,
    pont: 0.85,
    embut: 0.8,
    arc: 0.9,
    finestres: 0.75,
    te: 0.75,
    rellotge: 0.8,
    ziga: 0.5,
    escaire: 0.6,
    escala: 0.45,
  },
  targetEffect: {
    neu: 1,
    glac: 0.95,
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
    comodi: 1.5,
    bomba: 1,
    fletxa: 1.1,
    llamp: 1.1,
    numero: 1.05,
    pinzell: 1.1,
    remoli: 1,
    doble: 1.05,
    trucat: 1.2,
    ou: 1.3,
    daurada: 1.35,
    bruta: 1.05,
    mirall: 1.8,
    portal: 1,
    cinta: 1.45,
    font: 1.2,
    clepsidra: 1.25,
    gerro: 1.05,
    clau: 1.1,
    cofre: 1.15,
    bombeta: 0.6,
    estrella: 1.25,
  },
};
