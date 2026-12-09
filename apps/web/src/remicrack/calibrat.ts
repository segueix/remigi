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
    [0, 32900],
    [0.05, 35200],
    [0.1, 42400],
    [0.15, 48400],
  ],
  familyFactor: {
    quadrat: 1.55,
    octagon: 1.3,
    cercle: 0.95,
    piramide: 0.65,
    rectangle: 0.85,
    rombe: 1.15,
    creu: 0.8,
    copa: 0.85,
    marc: 1,
    pont: 1.85,
    embut: 0.8,
    arc: 0.95,
    finestres: 1.35,
    te: 1.65,
    rellotge: 0.9,
    ziga: 0.65,
    escaire: 0.85,
    escala: 0.45,
  },
  targetEffect: {
    neu: 0.85,
    glac: 0.85,
    bloc: 1,
    caixa: 0.95,
    caixa2: 0.95,
    gel: 0.9,
    cadena: 1,
    molsa: 0.95,
    teranyina: 1,
    compte: 0.9,
    tapada: 1,
    camaleo: 0.9,
    comodi: 1.7,
    bomba: 1,
    fletxa: 1,
    llamp: 1.1,
    numero: 1.15,
    pinzell: 1,
    remoli: 1.1,
    doble: 1,
    trucat: 1.3,
    ou: 1.25,
    daurada: 1.3,
    bruta: 0.95,
    mirall: 1.9,
    portal: 0.95,
    cinta: 1.3,
    font: 1,
    clepsidra: 1.5,
    gerro: 1,
    clau: 0.8,
    cofre: 1.05,
    bombeta: 0.45,
    estrella: 1.05,
  },
};
