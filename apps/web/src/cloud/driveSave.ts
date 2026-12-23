import { createProfile } from '@remigi/core';
import { resetHistoryCache, trimHistory } from '../remicrack/historial';
import { parseLeagueState } from '../lliga/league';
import { dayKey, readCrackSave, writeCrackSave } from '../remicrack/desat';
import { fingerprint, mergeCrackSave, parseCrackSave, toCloud } from '../remicrack/nuvol';
import { LEVELS as storeLimit, circuitIds, circuitStore, type Progress } from '../series/store';
import { mergeStars, parseStars } from '../tv/stars';
import { buildCloudSave, mergeCloudSave, parseCloudSave } from './cloudSave';
import { fetchCloudSave, fetchLevels, fetchRemiCrack } from './firebase';

export interface Entry {
  at: number;
  value: string | null;
  boards?: Record<string, number>;
}
export type Entries = Record<string, Entry>;
export interface Backup {
  version: 1;
  owner: string;
  entries: Entries;
}
const profile = 'remigi:profile:local';
const league = 'remigi:lliga';
const crack = 'remigi:remicrack';
const core = new Set([
  profile,
  league,
  'remigi:lliure',
  'remigi:repte',
  'remigi:dia',
  'remigi:partides',
  'remigi:game',
  'remigi:game:repte',
  'remigi:game:lliga',
  'remigi:game:dia',
  'remigi:estrelles',
  'remigi:tretigis:record',
  'remigi:tretigis:partida',
  'remigi:tema',
  'remigi:fitxes',
  'remigi:temps-torn',
  'remigi:jeroglifics',
  'remigi:guies',
  'remigi:musica',
  'remigi:tretigis:so',
  crack,
]);
for (const suffix of [
  'partida',
  'repeticions',
  'vistos',
  'avatar',
  'selfies:vist',
  'faristol-partides',
  'pista-auto',
  'atzar',
  'historial',
  'impuls',
  'quinzena-fets',
  'quinzena-premis',
  'so',
  'musica',
  'volum',
])
  core.add(crack + ':' + suffix);
for (const id of circuitIds) {
  const key = circuitStore(id).STORE_KEY;
  core.add(key);
  core.add(key.replace(/:v(\d+)$/, ':progres:v$1'));
}

/** No s’exporten credencials, memòries cau, rànquings pendents ni dades d'altres apps. */
export function allowed(key: string) {
  return (
    core.has(key) || /^remigi:(?:remi[a-z-]+|togans)(?::(?:diari|atzar|nivells))?(?::progres)?:v\d+$/.test(key)
  );
}

export function parseBackup(raw: string, owner: string): Backup {
  const file = JSON.parse(raw);
  if (
    file?.version !== 1 ||
    file.owner !== owner ||
    !file.entries ||
    typeof file.entries !== 'object' ||
    Array.isArray(file.entries)
  )
    throw Error('Format o compte incorrecte');
  for (const [key, item] of Object.entries<Entry>(file.entries)) {
    if (
      !allowed(key) ||
      !item ||
      !Number.isSafeInteger(item.at) ||
      item.at < 0 ||
      (item.value !== null && typeof item.value !== 'string')
    )
      throw Error('Dades incorrectes');
    if (
      item.boards &&
      Object.entries(item.boards).some(([id, at]) => !/^[0-9-]+$/.test(id) || !Number.isSafeInteger(at) || at < 0)
    )
      throw Error('Tauler incorrecte');
    if (item.value === null) continue;
    if (
      /:v[0-9]+$/.test(key) ||
      key === 'remigi:dia' ||
      key === 'remigi:partides' ||
      key === 'remigi:remicrack:historial'
    ) {
      const o = JSON.parse(item.value);
      if (
        !o ||
        typeof o !== 'object' ||
        (key === 'remigi:partides' && !Array.isArray(o)) ||
        (key === 'remigi:dia' && !Array.isArray(o.results)) ||
        (key === 'remigi:remicrack:historial' && !Array.isArray(o.partides))
      )
        throw Error('Format desconegut');
    }
    if (key === profile) {
      const p = JSON.parse(item.value);
      if (
        p?.id !== 'local' ||
        typeof p.name !== 'string' ||
        !Array.isArray(p.history) ||
        ![p.rating, p.gamesPlayed, p.wins].every(Number.isFinite)
      )
        throw Error('Perfil incorrecte');
    }
    if (key === crack && !parseCrackSave(JSON.parse(item.value))) throw Error('RemiCrack incorrecte');
  }
  return file;
}

export function readValues() {
  const values: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !allowed(key) || key === crack) continue;
    const value = localStorage.getItem(key);
    if (value !== null) values[key] = value;
  }
  if (
    localStorage.getItem(crack) ||
    localStorage.getItem(crack + ':nuvol') ||
    localStorage.getItem(crack + ':ajudes')
  )
    values[crack] = JSON.stringify(toCloud(readCrackSave(new Date())));
  return values;
}

// Una marca per tauler permet conservar partides diferents del mateix joc.
function boards(key: string, value: string | null) {
  if (!value || !/:v[0-9]+$/.test(key)) return {};
  const obj = JSON.parse(value);
  return obj?.plays ?? obj?.games ?? {};
}
function boardTimes(key: string, value: string | null, old: Entry | undefined, at: number) {
  const prior = boards(key, old?.value ?? null);
  const next = boards(key, value);
  const times = { ...old?.boards };
  for (const id of new Set([...Object.keys(prior), ...Object.keys(next)])) {
    if (!/^[0-9-]+$/.test(id)) continue;
    if (JSON.stringify(prior[id]) !== JSON.stringify(next[id])) times[id] = at;
  }
  return Object.keys(times).length ? { boards: times } : {};
}

/** L'aparell acabat de connectar no fa passar un perfil buit per una partida nova. */
export function snapshot(values: Record<string, string>, previous: Entries, now: number): Entries {
  return Object.fromEntries(
    [...new Set([...Object.keys(previous), ...Object.keys(values)])].sort().map((key) => {
      const value = values[key] ?? null;
      const old = previous[key];
      const at = old ? Math.max(now, old.at + 1) : now;
      return [key, old?.value === value ? old : { value, at, ...boardTimes(key, value, old, at) }];
    }),
  );
}

function progress(a: Progress, b: Progress) {
  const current = b.reached > a.reached ? b : a;
  const best = { ...a.best };
  for (const r of Object.values(b.best ?? {})) {
    const prior = best[r.level];
    if (!prior || r.hints < prior.hints || (r.hints === prior.hints && r.seconds < prior.seconds))
      best[r.level] = r;
  }
  const recent = [...new Map([...a.recent, ...b.recent].map((r) => [JSON.stringify(r), r])).values()]
    .sort((x, y) => y.day.localeCompare(x.day))
    .slice(0, 60);
  return { ...current, best, days: [...new Set([...a.days, ...b.days])].sort(), recent };
}

function combine(key: string, newer: string, older: string): string {
  if (key === 'remigi:tretigis:record') return String(Math.max(Number(newer), Number(older)));
  if (key === league) {
    const a = parseLeagueState(newer),
      b = parseLeagueState(older),
      p = createProfile('local', 'Jugador');
    return mergeCloudSave(buildCloudSave(p, b), p, a).league ? older : newer;
  }
  if ((!newer.startsWith('{') || !older.startsWith('{')) && key !== 'remigi:partides') return newer;
  const a = JSON.parse(newer),
    b = JSON.parse(older);
  if (key === crack) {
    const today = dayKey(new Date());
    const left = parseCrackSave(a)!,
      right = parseCrackSave(b)!;
    const merged = mergeCrackSave(left, right, today);
    return fingerprint(left, today) === fingerprint(merged, today) ? newer : JSON.stringify(toCloud(merged));
  }
  if (key === profile) {
    const winner = b.gamesPlayed > a.gamesPlayed ? b : a;
    const history = [...new Map([...b.history, ...a.history].map((row) => [row.date, row])).values()]
      .sort((x, y) => String(x.date).localeCompare(y.date))
      .slice(-50);
    return JSON.stringify({ ...winner, history });
  }
  if (key === 'remigi:estrelles') {
    const stars = mergeStars(parseStars(a), parseStars(b));
    return JSON.stringify({ ...stars, puzzles: Math.max(stars.puzzles, parseStars(b).puzzles) });
  }
  if (key === 'remigi:partides')
    return JSON.stringify(
      [...new Map([...b, ...a].map((row) => [row.id, row])).values()].sort((x, y) => y.at - x.at).slice(0, 200),
    );
  if (key === 'remigi:remicrack:historial') {
    a.partides = [...new Map([...b.partides, ...a.partides].map((row) => [row.id, row])).values()].sort((x, y) =>
      String(x.inici).localeCompare(y.inici),
    );
    return trimHistory(a);
  }
  if (key === 'remigi:dia') {
    a.results = [...new Map([...b.results, ...a.results].map((row) => [row.day, row])).values()].sort((x, y) =>
      y.day.localeCompare(x.day),
    );
  }
  if (key.includes(':progres:') && Array.isArray(a.recent) && Array.isArray(b.recent))
    return JSON.stringify(progress(a, b));
  for (const field of ['daily', 'archive', 'previous', 'results']) {
    if (a[field] && b[field] && !Array.isArray(a[field]) && typeof a[field] === 'object')
      a[field] = { ...b[field], ...a[field] };
  }
  return JSON.stringify(a);
}

export function mergeEntries(local: Entries, remote: Entries): Entries {
  const result = { ...local };
  for (const [key, other] of Object.entries(remote)) {
    const here = result[key];
    if (!here) {
      result[key] = other;
      continue;
    }
    const [a, b] = here.at >= other.at ? [here, other] : [other, here];
    if (!a.value || !b.value) {
      result[key] = a;
      continue;
    }
    const value = a.value === b.value ? a.value : combine(key, a.value, b.value);
    result[key] = { at: a.at, value };
    if (a.boards || b.boards) {
      const doc = JSON.parse(value);
      const plays = doc.plays ?? doc.games;
      const prior = boards(key, b.value);
      const times = { ...a.boards };
      if (plays)
        for (const [id, at] of Object.entries(b.boards ?? {})) {
          if ((times[id] ?? -1) >= at) continue;
          times[id] = at;
          if (id in prior) plays[id] = prior[id];
          else delete plays[id];
        }
      result[key] = { at: a.at, value: JSON.stringify(doc), boards: times };
    }
  }
  return result;
}

/** Lectura de transició, només si el jugador vol recuperar el compte anterior. */
export async function legacy(uid: string, local: Entries) {
  const [raw, levels, oldCrack] = await Promise.all([fetchCloudSave(uid), fetchLevels(uid), fetchRemiCrack(uid)]);
  const old = parseCloudSave(raw);
  const changes: Entries = {};
  const add = (key: string, data: unknown) => {
    changes[key] = { at: 1, value: JSON.stringify(data) };
  };
  if (old) {
    const p = JSON.parse(local[profile]?.value ?? 'null') ?? createProfile('local', 'Jugador');
    const m = mergeCloudSave(old, p, parseLeagueState(local[league]?.value ?? null));
    if (m.level || m.name) add(profile, { ...p, ...m.level, name: m.name ?? p.name });
    if (m.league) add(league, m.league);
  }
  for (const id of circuitIds) {
    const n = (levels as { reached?: Record<string, number> } | null)?.reached?.[id];
    if (!n || !Number.isSafeInteger(n) || n < 1) continue;
    const store = circuitStore(id),
      p = store.readProgress();
    if (p.reached < n)
      add(store.STORE_KEY.replace(/:v(\d+)$/, ':progres:v$1'), {
        ...p,
        reached: Math.min(n, storeLimit),
        current: Math.min(n, storeLimit - 1),
        started: false,
      });
  }
  const c = parseCrackSave(oldCrack);
  if (c) add(crack, toCloud(c));
  for (const [k, v] of Object.entries(changes)) v.at = Math.max(Date.now(), (local[k]?.at ?? 0) + 1);
  return mergeEntries(changes, local);
}

export function restore(entries: Entries, before: Record<string, string>) {
  const undo = new Map<string, string | null>();
  for (const k of Object.keys(localStorage)) if (k.startsWith(crack + ':')) undo.set(k, localStorage.getItem(k));
  try {
    for (const [k, { value }] of Object.entries(entries)) {
      if (!allowed(k) || (before[k] ?? null) === value) continue;
      undo.set(k, localStorage.getItem(k));
      if (k === crack && value) writeCrackSave(parseCrackSave(JSON.parse(value))!);
      else if (value === null) localStorage.removeItem(k);
      else localStorage.setItem(k, value);
    }
    const after = readValues();
    if (entries[crack]?.value && after[crack] !== entries[crack].value) {
      const today = dayKey(new Date());
      if (
        fingerprint(parseCrackSave(JSON.parse(after[crack]))!, today) !==
        fingerprint(parseCrackSave(JSON.parse(entries[crack].value))!, today)
      )
        throw Error('No hi ha prou espai');
    }
    if (after['remigi:remicrack:historial'] !== before['remigi:remicrack:historial']) resetHistoryCache();
    return after;
  } catch (e) {
    for (const k of Object.keys(localStorage))
      if (k.startsWith(crack + ':') && !undo.has(k)) localStorage.removeItem(k);
    for (const k of undo.keys()) localStorage.removeItem(k);
    for (const [k, v] of undo) if (v !== null) localStorage.setItem(k, v);
    throw e;
  }
}
