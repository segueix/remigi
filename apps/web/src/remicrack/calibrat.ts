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
    [0, 31000],
    [0.05, 34900],
    [0.1, 42800],
    [0.15, 42800],
  ],
  familyFactor: {
    quadrat: 0.9,
    octagon: 0.75,
    cercle: 0.65,
    piramide: 0.5,
    rectangle: 0.6,
    rombe: 0.55,
    creu: 0.55,
    copa: 0.6,
    marc: 0.55,
    pont: 0.8,
    embut: 0.55,
    arc: 0.6,
    finestres: 0.65,
    te: 0.75,
    rellotge: 0.6,
    ziga: 0.4,
    escaire: 0.5,
    escala: 0.3,
  },
  targetEffect: {
    neu: 0.95,
    glac: 0.95,
    bloc: 1,
    caixa: 0.95,
    caixa2: 0.95,
    gel: 1,
    cadena: 1.05,
    molsa: 0.95,
    teranyina: 1.1,
    compte: 1,
    tapada: 1,
    camaleo: 1,
    comodi: 1.6,
    bomba: 1,
    fletxa: 1.2,
    llamp: 1.2,
    numero: 1.2,
    pinzell: 0.95,
    remoli: 1,
    doble: 1.05,
    trucat: 1.4,
    ou: 1.25,
    daurada: 1.3,
    bruta: 1.05,
    mirall: 2,
    portal: 1.1,
    cinta: 1.25,
    font: 1.1,
    clepsidra: 1.65,
    gerro: 1.05,
    clau: 1,
    cofre: 1.1,
    bombeta: 0.5,
    estrella: 1.15,
  },
};
