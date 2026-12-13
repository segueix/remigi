import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { toCloud, type CrackSave } from './nuvol';
import { START_PROGRESS } from './dificultat';

/**
 * La regla de `remicrack/{uid}` a `firestore.rules` ha d'acceptar tot el que
 * puja `toCloud`: si una clau nova no hi és, Firestore rebutja el document
 * sencer i el progrés deixa de passar d'un aparell a l'altre.
 */
const rules = readFileSync(new URL('../../../../firestore.rules', import.meta.url), 'utf8');
const block = rules.slice(rules.indexOf('match /remicrack/{uid}'), rules.indexOf('match /classificacio/'));

function allowed(path: string): string[] {
  const m = block.match(new RegExp(`request\\.resource\\.data${path.replace(/\./g, '\\.')}\\.keys\\(\\)\\.hasOnly\\(\\[([^\\]]*)\\]\\)`));
  if (!m) throw new Error(`No hi ha hasOnly per a «${path || '/'}» a la regla de remicrack`);
  return [...m[1]!.matchAll(/'([^']+)'/g)].map((x) => x[1]!);
}

const full: CrackSave = {
  progress: { ...START_PROGRESS, recent: [1, 2] },
  helps: { martell: 1, canvi: 2, moviments: 3, noves: 4, cadenes: 5, pista: 6, gift: '2026-12-13' },
  stars: { 1: 3 },
  chests: [0],
  open: 15,
  day: '2026-12-13',
  marks: { time: 10, streak: 2, best: 3 },
  changed: 1000,
  reset: 0,
};

describe('regla de Firestore del desat de RemiCrack', () => {
  const doc = toCloud(full);

  it('accepta totes les claus del document', () => {
    expect(allowed('')).toEqual(expect.arrayContaining([...Object.keys(doc), 'at']));
  });

  it('accepta totes les ajudes, també «Cadenes potenciades»', () => {
    expect(allowed('.helps')).toEqual(expect.arrayContaining(Object.keys(doc.helps as object)));
    for (const id of Object.keys(doc.helps as object).filter((k) => k !== 'gift')) expect(block).toContain(`helps.${id}, 9)`);
  });

  it('accepta el progrés i les marques', () => {
    expect(allowed('.progress')).toEqual(expect.arrayContaining(Object.keys(doc.progress as object)));
    expect(allowed('.marks')).toEqual(expect.arrayContaining(Object.keys(doc.marks as object)));
  });
});
