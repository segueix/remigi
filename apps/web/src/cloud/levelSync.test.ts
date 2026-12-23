import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { circuitIds, circuitStore, raiseReached, readReached } from '../series/store';
import { createSeries, type Effort } from '../series/progress';
import { fetchLevels } from './firebase';
import { allowed, legacy, mergeEntries, parseBackup, readValues, restore, snapshot } from './driveSave';
import { googleDrive, linkedFile, type Handle } from './driveTransport';

vi.mock('./firebase', () => ({
  fetchLevels: vi.fn(),
  fetchCloudSave: async () => null,
  fetchRemiCrack: async () => null,
}));
const data = new Map<string, string>();
beforeEach(() => {
  data.clear();
  vi.stubGlobal('localStorage', {
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i],
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
    removeItem: (k: string) => data.delete(k),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('importa els nivells antics sense baixar ni escriure a Firebase', async () => {
  raiseReached('remivent', 12);
  vi.mocked(fetchLevels).mockResolvedValue({ reached: { remivent: 5, remipinya: 8, togans: 7, futur: 4 } });
  const before = readValues();
  restore(await legacy('laia', snapshot(before, {}, 10)), before);
  expect(readReached()).toEqual({ remivent: 12, remipinya: 8, togans: 7 });
});

it.each(circuitIds)('%s reprèn localment i en un aparell nou', (id) => {
  const series = createSeries<Effort>(id, () => true);
  raiseReached(id, 7);
  const plays = { 7: { hints: 1, undos: 0, elapsed: 335 } };
  series.saveStore({ sound: false, plays });
  expect(series.loadStore().plays).toEqual(plays);
  const entries = snapshot(readValues(), {}, 10);
  expect(Object.keys(entries)).toHaveLength(2);
  data.clear();
  restore(entries, {});
  expect(circuitStore(id).readProgress().reached).toBe(7);
  expect(series.loadStore().plays).toEqual(plays);
});

it('conserva el nivell importat quan canvia la versió dels taulers', () => {
  data.set('remigi:remivent:progres:v1', '{"reached":35,"best":{}}');
  expect(readReached().remivent).toBe(35);
});

it('no exporta cap credencial ni admet fitxers d’un altre compte', () => {
  for (const key of [
    'remigi:google',
    'remigi:drive:compte',
    'remigi:pendent:remidoku:0',
    'firebase:authUser',
    'altre',
  ])
    expect(allowed(key)).toBe(false);
  expect(() => parseBackup('{"owner":"a","version":1,"entries":{}}', 'b')).toThrow();
  expect(() =>
    parseBackup('{"owner":"a","version":1,"entries":{"remigi:google":{"at":0,"value":"1"}}}', 'a'),
  ).toThrow();
});

it('dos dispositius conserven els resultats de dies diferents i la partida esborrada no torna', () => {
  const key = 'remigi:remiquatre:v1';
  const base = snapshot({ [key]: '{"daily":{}}', 'remigi:game': '{}' }, {}, 10);
  const a = snapshot({ [key]: '{"daily":{"a":1}}' }, base, 20);
  const b = snapshot({ [key]: '{"daily":{"b":1}}', 'remigi:game': '{}' }, base, 30);
  const result = mergeEntries(a, b);
  expect(JSON.parse(result[key].value!).daily).toEqual({ a: 1, b: 1 });
  expect(result['remigi:game'].value).toBeNull();
});

it('crea al Drive privat i actualitza només el fitxer propi', async () => {
  const file = { owner: 'a', version: 1 as const, entries: {} };
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ files: [] }))
    .mockResolvedValueOnce(Response.json({ id: 'mine' }))
    .mockResolvedValueOnce(Response.json({}));
  vi.stubGlobal('fetch', fetcher);
  const drive = googleDrive('a', 'access', 'abcd', new AbortController().signal);
  await drive.read();
  await drive.write(file);
  await drive.write(file);
  expect(fetcher.mock.calls[0][0]).toContain('spaces=appDataFolder');
  expect(fetcher.mock.calls[1][1].body).toContain('"parents":["appDataFolder"]');
  expect(fetcher.mock.calls[2][0]).toContain('files/mine?');
  expect(fetcher.mock.calls[2][1].method).toBe('PATCH');
  expect(fetcher.mock.calls[2][1].body).not.toContain('access');
});

it('no sobreescriu un fitxer canviat durant la lectura', async () => {
  const write = vi.fn(),
    abort = vi.fn(async () => {});
  let raw = '';
  const file = linkedFile('a', {
    queryPermission: async () => 'granted',
    getFile: async () => new Blob([raw]),
    createWritable: async () => ({ write, abort }),
  } as unknown as Handle);
  await file.read();
  raw = 'canvi';
  await expect(file.write({ version: 1, owner: 'a', entries: {} })).rejects.toThrow();
  expect(write).not.toHaveBeenCalled();
});

it('dos nivells diferents del mateix joc es conserven i una partida acabada no reapareix', () => {
  const key = circuitStore('remivent').STORE_KEY;
  const start = snapshot({ [key]: '{"plays":{"1":{}}}' }, {}, 1);
  const a = snapshot({ [key]: '{"plays":{"2":{}}}' }, start, 2);
  const b = snapshot({ [key]: '{"plays":{"1":{},"3":{}}}' }, start, 3);
  const merged = mergeEntries(a, b);
  expect(JSON.parse(merged[key].value!).plays).toEqual({ 2: {}, 3: {} });
});

it('recupera les dades reals del RemiCrack inclosos els cofres i les estrelles', () => {
  data.set('remigi:remicrack', '{"level":37,"best":567}');
  data.set('remigi:remicrack:estrelles', '{"1":3}');
  data.set('remigi:remicrack:cofres', '[2,4]');
  const entries = snapshot(readValues(), {}, 10);
  const saved = parseBackup(JSON.stringify({ version: 1, owner: 'a', entries }), 'a');
  data.clear();
  restore(saved.entries, {});
  expect(JSON.parse(data.get('remigi:remicrack')!).level).toBe(37);
  expect(JSON.parse(data.get('remigi:remicrack:estrelles')!)).toEqual({ 1: 3 });
});

it('un permís de Drive caducat no es confon amb un Drive buit', async () => {
  const request = vi.fn().mockResolvedValueOnce(new Response(null, { status: 401 }));
  vi.stubGlobal('fetch', request);
  const target = googleDrive('a', 'access', 'abcd', new AbortController().signal);
  await expect(target.read()).rejects.toThrow('renovar');
  expect(request).toHaveBeenCalledTimes(1);
});

it.each(['remidoku', 'remiquatre', 'remicolles', 'remiglific'])('conserva els daus de %s', (game) => {
  const key = 'remigi:' + game + ':atzar:v1';
  data.set(key, JSON.stringify({ plays: { 0: { elapsed: 8 } } }));
  const entries = snapshot(readValues(), {}, 10);
  data.clear();
  restore(entries, {});
  expect(JSON.parse(data.get(key)!)).toMatchObject({ plays: { 0: { elapsed: 8 } } });
});
