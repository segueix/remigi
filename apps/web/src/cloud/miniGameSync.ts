import { useEffect, useState } from 'react';
import { dayKey, previousDay } from '../dia/daily';
import { loadStore as loadDoku } from '../remidoku/diari';
import { dailyEntry } from '../remidoku/ranking';
import { loadStore as loadPonts } from '../remiponts/desat';
import { loadStore as loadFour } from '../remiquatre/desat';
import { loadStore as loadGlyph } from '../remiglific/desat';
import { remiglificEntry } from '../remiglific/ranking';
import { loadStore as loadCrack } from '../remicrackdia/desat';
import { publishRemidoku, publishRemiglific, publishRemicrackDia } from './firebase';

const games = ['remidoku', 'remiquatre', 'remiponts', 'remiglific', 'remicrackdia'] as const;
type MiniGame = typeof games[number];
const pendingEvent = 'remigi:resultat-pendent';
const publishedEvent = 'remigi:resultat-publicat';
const inFlight = new Set<string>();

/** Només marquem les partides noves. Mai es publica en bloc l'historial local.
 * Dues ranures alternes per al RemiGlífic, que també admet el repte d'ahir. */
function slot(game: MiniGame, day: string) {
  const index = game === 'remiglific' ? Math.floor(Date.parse(day) / 86400000) % 2 : 0;
  return `remigi:pendent:${game}:${index}`;
}

export function queueDailyResult(game: MiniGame, day: string) {
  try {
    localStorage.setItem(slot(game, day), JSON.stringify({ day, uid: null }));
    window.dispatchEvent(new Event(pendingEvent));
  } catch {
    // Sense espai local, el joc ha de continuar funcionant.
  }
}

/** Només llegim resultats oficials. Els constructors validen i trien els camps públics. */
async function publish(game: MiniGame, uid: string, alias: string, day: string, today: string) {
  switch (game) {
    case 'remidoku': {
      const result = loadDoku(today).daily[day];
      if (result?.seconds) return publishRemidoku(uid, day, dailyEntry(alias, result));
      break;
    }
    case 'remiquatre': {
      const result = loadFour(today).daily[day];
      if (result) return publishRemidoku(uid, day, dailyEntry(alias, result), 'remiquatre');
      break;
    }
    case 'remiponts': {
      const result = loadPonts(today).daily[day];
      if (result) return publishRemidoku(uid, day, dailyEntry(alias, result), 'remiponts');
      break;
    }
    case 'remiglific': {
      const result = loadGlyph(today).results[day];
      if (result) return publishRemiglific(uid, day, remiglificEntry(alias, result));
      break;
    }
    case 'remicrackdia': {
      const result = loadCrack(today).daily[day];
      if (result?.kind === 'diari') return publishRemicrackDia(uid, day, alias, result.score);
    }
  }
}

export async function syncMiniGames(uid: string, alias: string, today = dayKey()) {
  const flush = async (game: MiniGame, day: string) => {
    const key = slot(game, day);
    if (inFlight.has(key)) return;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const pending = JSON.parse(raw);
      if (pending.day !== day || (pending.uid && pending.uid !== uid)) return;
      // Una pujada fallida no es reintenta amb un altre compte del dispositiu.
      const bound = JSON.stringify({ day, uid });
      localStorage.setItem(key, bound);
      inFlight.add(key);
      const created = await publish(game, uid, alias, day, today);
      // Si ja hi era, la transacció conserva el primer resultat.
      if (localStorage.getItem(key) === bound) localStorage.removeItem(key);
      if (created !== undefined) window.dispatchEvent(new CustomEvent(publishedEvent, { detail: game }));
    } catch {
      // Es reintenta en recuperar la connexió, obrir la classificació o tornar a l'app.
    } finally {
      inFlight.delete(key);
    }
  };
  await Promise.all([...games.map(game => flush(game, today)), flush('remiglific', previousDay(today))]);
}

export function useMiniGameSync(uid: string | null, alias?: string) {
  useEffect(() => {
    if (!uid || !alias) return;
    const sync = () => void syncMiniGames(uid, alias);
    sync();
    window.addEventListener(pendingEvent, sync);
    window.addEventListener('online', sync);
    window.addEventListener('pageshow', sync);
    return () => {
      window.removeEventListener(pendingEvent, sync);
      window.removeEventListener('online', sync);
      window.removeEventListener('pageshow', sync);
    };
  }, [uid, alias]);
}

/** Si la taula ja és oberta, refresca-la quan acabi la transacció. */
export function useMiniGameRanking(game: MiniGame) {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const refresh = (event: Event) => {
      if ((event as CustomEvent).detail === game) setVersion(v => v + 1);
    };
    window.addEventListener(publishedEvent, refresh);
    window.dispatchEvent(new Event(pendingEvent));
    return () => window.removeEventListener(publishedEvent, refresh);
  }, [game]);
  return [version, () => {
    window.dispatchEvent(new Event(pendingEvent));
    setVersion(v => v + 1);
  }] as const;
}
