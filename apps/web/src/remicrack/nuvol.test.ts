import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fingerprint, mergeCrackSave, openOn, parseCrackSave, toCloud, type CrackSave } from './nuvol';
import { formatPlayTime, addPlayTime, readMarks, recordStreak, gainHelp, readCloudMeta, readCrackSave, readHelps, readProgress, readStars, recordStars, resetAll, saveProgress, spendHelp, writeCrackSave, markChestOpened, readOpenedChests, openLevels, START_HELPS } from './desat';
import { START_PROGRESS } from './dificultat';

const save = (over: Partial<CrackSave> = {}): CrackSave => ({
  progress: { ...START_PROGRESS },
  helps: { martell: 2, canvi: 2, moviments: 2, noves: 2, cadenes: 2, pista: 0 },
  stars: {},
  chests: [],
  open: 10,
  day: '2026-12-08',
  marks: { time: 0, streak: 0, best: 0 },
  changed: 1000,
  reset: 0,
  ...over,
});

const TODAY = '2026-12-08';

describe('desat de RemiCrack al compte', () => {
  it('el document es llegeix tal com es puja', () => {
    const s = save({
      progress: { step: 3.4, fails: 1, level: 23, best: 4200, recent: [3, 0, 2] },
      helps: { martell: 9, canvi: 0, moviments: 4, noves: 1, cadenes: 2, pista: 0, gift: '2026-12-07' },
      stars: { 1: 3, 2: 1, 10: 2 },
      album: { 1: { color: 'lila', day: TODAY }, 2: null },
      chests: [0, 2, 3],
      open: 25,
    });
    expect(parseCrackSave(JSON.parse(JSON.stringify(toCloud(s))))).toEqual(s);
  });

  it('un document estrany o d’una altra versió no val', () => {
    expect(parseCrackSave(null)).toBeNull();
    expect(parseCrackSave({ ...toCloud(save()), version: 2 })).toBeNull();
    expect(parseCrackSave({ ...toCloud(save()), helps: { martell: 99, canvi: 2, moviments: 2, noves: 2, cadenes: 2, pista: 0 } })).toBeNull();
    expect(parseCrackSave({ ...toCloud(save()), progress: { level: 0, step: 0, fails: 0, best: 0 } })).toBeNull();
  });

  it('un desat d’abans de «Cadenes potenciades» val i en dona les de sortida', () => {
    const { cadenes: _c, ...old } = toCloud(save()).helps as Record<string, unknown>;
    expect(parseCrackSave({ ...toCloud(save()), helps: old })!.helps.cadenes).toBe(START_HELPS);
  });

  it('els nivells oberts creixen 5 cada dia', () => {
    expect(openOn(save({ open: 20, day: '2026-12-05' }), TODAY)).toBe(35);
    expect(openOn(save({ open: 20, day: '2026-12-09' }), TODAY)).toBe(20);
  });

  it('sense res al compte, val el de l’aparell', () => {
    const local = save({ progress: { ...START_PROGRESS, level: 4 } });
    expect(mergeCrackSave(local, null, TODAY)).toEqual(local);
  });

  it('el nivell i les ajudes són del més avançat; les estrelles i els cofres s’ajunten', () => {
    const local = save({
      progress: { step: 1, fails: 0, level: 5, best: 900, recent: [3] },
      helps: { martell: 1, canvi: 1, moviments: 1, noves: 1, cadenes: 2, pista: 0 },
      stars: { 1: 3, 2: 1 },
      chests: [0],
      changed: 5000,
    });
    const remote = save({
      progress: { step: 4, fails: 1, level: 30, best: 700, recent: [2, 2] },
      helps: { martell: 7, canvi: 0, moviments: 3, noves: 5, cadenes: 2, pista: 0, gift: '2026-12-07' },
      stars: { 2: 3, 3: 2 },
      chests: [1, 2],
      open: 30,
      day: '2026-12-07',
      changed: 2000,
    });
    const merged = mergeCrackSave(local, remote, TODAY);
    expect(merged.progress).toEqual({ step: 4, fails: 1, level: 30, best: 900, recent: [2, 2] });
    expect(merged.helps).toEqual({ martell: 7, canvi: 0, moviments: 3, noves: 5, cadenes: 2, pista: 0, gift: '2026-12-07' });
    expect(merged.stars).toEqual({ 1: 3, 2: 3, 3: 2 });
    expect(merged.chests).toEqual([0, 1, 2]);
    expect(merged.open).toBe(35);
    expect(merged.changed).toBe(5000);
    // Ajuntar-ho una altra vegada no canvia res.
    expect(fingerprint(mergeCrackSave(merged, remote, TODAY), TODAY)).toBe(fingerprint(merged, TODAY));
  });

  it('amb el mateix nivell, les ajudes són les del canvi més nou (les gastades no tornen)', () => {
    const local = save({ progress: { ...START_PROGRESS, level: 8 }, helps: { martell: 0, canvi: 2, moviments: 2, noves: 2, cadenes: 2, pista: 0 }, changed: 9000 });
    const remote = save({ progress: { ...START_PROGRESS, level: 8 }, helps: { martell: 3, canvi: 2, moviments: 2, noves: 2, cadenes: 2, pista: 0 }, changed: 8000 });
    expect(mergeCrackSave(local, remote, TODAY).helps.martell).toBe(0);
    expect(mergeCrackSave({ ...local, changed: 7000 }, remote, TODAY).helps.martell).toBe(3);
  });

  it('el temps jugat i la millor ratxa no es perden; la ratxa d’ara és del més avançat', () => {
    const local = save({ progress: { ...START_PROGRESS, level: 9 }, marks: { time: 90_000, streak: 1, best: 6 } });
    const remote = save({ progress: { ...START_PROGRESS, level: 12 }, marks: { time: 60_000, streak: 4, best: 4 } });
    expect(mergeCrackSave(local, remote, TODAY).marks).toEqual({ time: 90_000, streak: 4, best: 6 });
  });

  it('començar de zero després de l’últim canvi de l’altre guanya sencer', () => {
    const fresh = save({ changed: 10_000, reset: 10_000 });
    const old = save({ progress: { ...START_PROGRESS, level: 40 }, stars: { 1: 3 }, chests: [0, 1], open: 40, changed: 9000 });
    expect(mergeCrackSave(fresh, old, TODAY)).toEqual(fresh);
    // I a l'altre aparell, el desat del compte (de zero) substitueix el vell.
    expect(mergeCrackSave(old, fresh, TODAY)).toEqual(fresh);
    // Però el que s'ha jugat després de començar de zero sí que compta.
    const after = save({ progress: { ...START_PROGRESS, level: 3 }, changed: 11_000 });
    expect(mergeCrackSave(after, fresh, TODAY).progress.level).toBe(3);
  });
});

describe('desat de RemiCrack a l’aparell', () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
      clear: () => data.clear(),
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('cada canvi de progrés, ajudes, estrelles o cofres queda marcat', () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    expect(readCloudMeta()).toEqual({ changed: 0, reset: 0 });
    gainHelp('martell');
    expect(readCloudMeta().changed).toBe(1_000_000);
    vi.setSystemTime(2_000_000);
    spendHelp('canvi');
    expect(readCloudMeta().changed).toBe(2_000_000);
    vi.setSystemTime(3_000_000);
    saveProgress({ ...START_PROGRESS, level: 2 });
    expect(readCloudMeta().changed).toBe(3_000_000);
    vi.setSystemTime(4_000_000);
    recordStars(1, 2);
    markChestOpened(0);
    expect(readCloudMeta().changed).toBe(4_000_000);
    vi.setSystemTime(5_000_000);
    resetAll();
    expect(readCloudMeta()).toEqual({ changed: 5_000_000, reset: 5_000_000 });
  });

  it('el desat ajuntat es torna a llegir igual', () => {
    const now = new Date(2026, 11, 8, 12);
    const s = save({
      progress: { step: 2, fails: 0, level: 17, best: 1500, recent: [1, 3] },
      helps: { martell: 4, canvi: 3, moviments: 0, noves: 6, cadenes: 2, pista: 0, gift: TODAY },
      stars: { 1: 2, 5: 3 },
      chests: [0, 2],
      open: 20,
      marks: { time: 4000, streak: 2, best: 5 },
      changed: 123,
      reset: 45,
    });
    writeCrackSave(s);
    expect(readCrackSave(now)).toEqual(s);
    expect(readProgress().level).toBe(17);
    expect(readHelps().noves).toBe(6);
    expect(readStars()).toEqual({ 1: 2, 5: 3 });
    expect([...readOpenedChests()]).toEqual([0, 2]);
    expect(openLevels(17, now)).toBe(20);
    // Desar el que ve del compte no compta com a canvi nou.
    expect(readCloudMeta()).toEqual({ changed: 123, reset: 45 });
  });

  it('el temps jugat suma i la ratxa creix amb cada nivell superat i torna a zero en perdre', () => {
    addPlayTime(1500);
    addPlayTime(2500);
    expect(readMarks().time).toBe(4000);
    recordStreak(true);
    recordStreak(true);
    recordStreak(true);
    expect(readMarks()).toMatchObject({ streak: 3, best: 3 });
    recordStreak(false);
    expect(readMarks()).toMatchObject({ streak: 0, best: 3 });
    // El temps jugat no compta com a canvi del progrés.
    expect(readCloudMeta().changed).toBe(0);
    resetAll();
    expect(readMarks()).toEqual({ time: 0, streak: 0, best: 0 });
  });

  it('el temps jugat es mostra en hores i minuts', () => {
    expect(formatPlayTime(0)).toBe('0 min');
    expect(formatPlayTime(59_999)).toBe('0 min');
    expect(formatPlayTime(42 * 60_000)).toBe('42 min');
    expect(formatPlayTime(6 * 3_600_000 + 42 * 60_000 + 30_000)).toBe('6 h 42 min');
  });
});
