const games = ['remidoku', 'remiglific', 'remiquatre', 'remicodi', 'remiponts', 'remicrackdia'] as const;
export type GuideGame = typeof games[number];
export const gestureKey = (game: GuideGame) => 'remigi:' + game + ':gest:v1';
const guidePreference = 'remigi:guies';
const memory = new Map<string, number>();

export function guidesEnabled() {
  try { return localStorage.getItem(guidePreference) !== 'no'; } catch { return true; }
}

export function setGuides(on: boolean) {
  localStorage.setItem(guidePreference, on ? 'si' : 'no');
  if (on) {
    for (const game of games) localStorage.removeItem(gestureKey(game));
    memory.clear();
  }
}

export function views(key: string) {
  if (memory.has(key)) return memory.get(key)!;
  try { return Number(localStorage.getItem(key)) || 0; } catch { return 0; }
}

export function markViewed(key: string, count: number) {
  try {
    localStorage.setItem(key, String(count));
    memory.delete(key);
  } catch {
    memory.set(key, count);
  }
}
