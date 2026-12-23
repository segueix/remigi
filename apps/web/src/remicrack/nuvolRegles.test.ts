import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parseCrackSave, toCloud, type CrackSave } from './nuvol';
import { START_PROGRESS } from './dificultat';

const rules = readFileSync(new URL('../../../../firestore.rules', import.meta.url), 'utf8');

it.each(['nivells', 'perfils', 'remicrack'])('%s només permet recuperar o retirar el desat propi', collection => {
  const block = rules.split('match /' + collection + '/{uid} {')[1].split('}')[0];
  expect(block.trim()).toBe('allow get, delete: if request.auth != null && request.auth.uid == uid;');
});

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

it('Drive conserva tots els camps del format de RemiCrack anterior', () => {
  expect(parseCrackSave(toCloud(full))).toEqual(full);
});
