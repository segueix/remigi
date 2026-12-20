// Els índexs del desat v3 són estables. El primer tauler continua sent el 41.
export const FIRST = 41;
export const ORIGINALS = 20;
export const LEVELS = ORIGINALS + 156;
export const OPENING = 59;
export const FEATURED = new Set([43, 44, 47, 51, 59, 60,
  ...Array.from({ length: LEVELS - ORIGINALS }, (_, i) => FIRST + ORIGINALS + i),
]);
