import { isDayKey } from '../dia/daily';

export const LEVELS = 60;
export interface Finish {
  day: string;
  level: number;
  seconds: number;
  hints: number;
  tiles: number;
}

export interface Progress {
  best: Record<number, Finish>;
  days: string[];
  recent: Finish[];
  current: number;
  started: boolean;
}

const count = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;

/** Els jocs amb repte diari desen els nivells a part, sota el seu nom. */
export type LevelGame = 'remigraons' | 'togans' | 'remisalts' | 'remicolles' | 'remipiles' | 'remivent' | 'remipinya' |
  `${'remidoku' | 'remiquatre' | 'remiglific' | 'remiponts' | 'remicodi' | 'remisospita' | 'remicrack-dia'}:nivells`;

export function createProgressStore(game: LevelGame, levelCount: number, version = 'v1') {
  const STORE_KEY = 'remigi:' + game + ':' + version;
  const progressKey = 'remigi:' + game + ':progres:' + version;
  const levelId = (n: unknown): n is number => count(n) && n < levelCount;
  function result(r: Partial<Finish> | null): r is Finish {
    return !!r && isDayKey(r.day) && levelId(r.level) && count(r.seconds) && count(r.hints)
      && count(r.tiles) && r.tiles > 0 && r.tiles <= 42;
  }

  // La portada i el perfil no han de carregar els taulers ni els passos desfets.
  function readProgress(): Progress {
    const progress: Progress = { best: {}, days: [], recent: [], current: 0, started: false };
    try {
      const data = JSON.parse(localStorage.getItem(progressKey) ?? 'null');
      if (levelId(data?.current)) progress.current = data.current;
      progress.started = data?.started === true;
      if (Array.isArray(data?.days)) progress.days = data.days.filter(isDayKey);
      if (Array.isArray(data?.recent)) progress.recent = data.recent.filter(result).slice(0, 60);
      for (const r of Object.values<Finish>(data?.best ?? {})) {
        if (result(r)) progress.best[r.level] = r;
      }
    } catch { /* Si el desat és inaccessible, la partida continua en memòria. */ }
    return progress;
  }

  function saveProgress(progress: Progress) {
    try { localStorage.setItem(progressKey, JSON.stringify(progress)); }
    catch { /* Sense emmagatzematge persistent. */ }
  }

  return { STORE_KEY, readProgress, saveProgress };
}

export const { STORE_KEY, readProgress, saveProgress } = createProgressStore('remigraons', LEVELS);

export function recordFinish(progress: Progress, finish: Finish) {
  const previous = progress.best[finish.level];
  if (!previous || finish.hints < previous.hints ||
      (finish.hints === previous.hints && finish.seconds < previous.seconds)) {
    progress.best[finish.level] = finish;
  }
  if (!progress.days.includes(finish.day)) progress.days.push(finish.day);
  progress.recent = [finish, ...progress.recent.slice(0, 59)];
}
