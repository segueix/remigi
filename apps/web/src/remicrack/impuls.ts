/**
 * L'impuls d'un nou intent: quan un nivell s'acaba sense les tres estrelles,
 * el següent intent d'aquell nivell porta una ajuda, mesurada per com de lluny
 * ha quedat el jugador de ★★★.
 *
 * - 1r intent nou: una «Cadenes potenciades» de regal (l'ajuda de la barra:
 *   ×2 a les cadenes durant 4 jugades), que el jugador fa servir quan vol.
 * - A partir del 2n: comodins de regal al tauler d'inici (1 a 3).
 *
 * Mesurat amb els robots (`calibratge.ts`, `gameReport(..., boost)`): cadenes
 * ×2 durant 4 jugades, en un moment qualsevol, ≈ +7–12 % de punts (ben
 * triat, més); 2 comodins ≈ +7–14 %; 3 ≈ +16–18 %. Una ajuda per intent, mai
 * tota de cop: el jugador s'hi acosta però l'ha de guanyar.
 *
 * S'oblida quan s'aconsegueixen les tres estrelles (o el nivell surt dels
 * darrers que s'han provat).
 */

export const IMPULS_KEY = 'remigi:remicrack:impuls';
/** Quants nivells es recorden alhora (els darrers que s'han provat). */
const KEEP = 12;
export const MAX_GIFT_JOKERS = 3;

export interface ImpulsEntry {
  /** Intents acabats sense ★★★ (seguits, en aquest nivell). */
  tries: number;
  /** El millor resultat d'aquests intents, en fracció dels punts de ★★★ (0–1). */
  best: number;
  /** Quan es va jugar per darrer cop (per oblidar els més vells). */
  at: number;
  /** Ja s'ha donat la «Cadenes potenciades» del 1r intent nou. */
  gifted?: boolean;
}

export type ImpulsBook = Record<string, ImpulsEntry>;

export interface Impuls {
  /** «Cadenes potenciades» de regal en començar l'intent (0 o 1). */
  chains: number;
  /** Fitxes normals del tauler d'inici que passen a ser comodins. */
  jokers: number;
  extraMoves?: number;
}

function read(): ImpulsBook {
  try {
    const raw = JSON.parse(localStorage.getItem(IMPULS_KEY) ?? 'null') as unknown;
    return parseBook(raw);
  } catch {
    return {};
  }
}

export function parseBook(raw: unknown): ImpulsBook {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: ImpulsBook = {};
  for (const [level, value] of Object.entries(raw as Record<string, unknown>)) {
    const e = value as Record<string, unknown> | null;
    if (!/^\d+$/.test(level) || !e) continue;
    const { tries, best, at } = e;
    if (!Number.isInteger(tries) || (tries as number) < 1 || (tries as number) > 999) continue;
    if (typeof best !== 'number' || !(best >= 0 && best <= 1)) continue;
    out[level] = { tries: tries as number, best, at: typeof at === 'number' && Number.isFinite(at) ? at : 0, ...(e.gifted === true ? { gifted: true } : {}) };
  }
  return out;
}

function write(book: ImpulsBook): void {
  try {
    localStorage.setItem(IMPULS_KEY, JSON.stringify(book));
  } catch {
    // Sense espai: es juga sense impuls.
  }
}

/**
 * Apunta com ha acabat un intent: amb ★★★ s'oblida el nivell; si no, compta
 * un intent més i es queda amb el millor resultat (punts / punts de ★★★).
 */
export function noteAttempt(book: ImpulsBook, level: number, stars: number, score: number, threeStars: number, now = Date.now()): ImpulsBook {
  const next = { ...book };
  const id = String(level);
  if (stars >= 3) {
    delete next[id];
    return next;
  }
  const ratio = threeStars > 0 ? Math.min(1, Math.max(0, score / threeStars)) : 0;
  const before = next[id];
  next[id] = { tries: (before?.tries ?? 0) + 1, best: Math.max(before?.best ?? 0, ratio), at: now, ...(before?.gifted ? { gifted: true } : {}) };
  const ids = Object.keys(next);
  if (ids.length > KEEP) {
    ids.sort((a, b) => next[b]!.at - next[a]!.at);
    for (const old of ids.slice(KEEP)) delete next[old];
  }
  return next;
}

/**
 * L'impuls d'un nou intent, segons els intents que porta i la distància a ★★★.
 * `assisted`: el nivell ja porta l'ajuda dels intents fallats (objectiu més
 * baix, `dificultat.ts`); llavors els comodins de regal no passen de 2.
 */
export function impulsFor(entry: ImpulsEntry | undefined, assisted = false): Impuls | null {
  if (!entry || entry.tries < 1) return null;
  // 1r intent nou: la «Cadenes potenciades» de regal (si encara no s'ha donat).
  if (entry.tries < 2) return entry.gifted ? null : { chains: 1, jokers: 0 };
  const gap = Math.max(0, 1 - entry.best);
  // Comodins: 1 si s'hi ha quedat a prop, 2 a mitja distància i 3 si queda lluny; un més per cada intent de més.
  const base = gap < 0.1 ? 1 : gap < 0.25 ? 2 : 3;
  const jokers = Math.min(assisted ? 2 : MAX_GIFT_JOKERS, base + (entry.tries - 2));
  return { chains: 0, jokers, extraMoves: Math.min(3, entry.tries - 1) };
}

/** Marca que s'ha donat la «Cadenes potenciades» del 1r intent nou; torna si tocava (només un cop per nivell). */
export function claimChainGift(book: ImpulsBook, level: number): { book: ImpulsBook; given: boolean } {
  const entry = book[String(level)];
  if (!entry || entry.tries !== 1 || entry.gifted) return { book, given: false };
  return { book: { ...book, [String(level)]: { ...entry, gifted: true } }, given: true };
}

export function readImpuls(level: number, assisted = false): Impuls | null {
  return impulsFor(read()[String(level)], assisted);
}

/** En començar un intent nou: la «Cadenes potenciades» de regal, si toca. */
export function takeChainGift(level: number): boolean {
  const { book, given } = claimChainGift(read(), level);
  if (given) write(book);
  return given;
}

export function recordAttempt(level: number, stars: number, score: number, threeStars: number): void {
  write(noteAttempt(read(), level, stars, score, threeStars));
}

/** Com es diu al jugador: «1 Cadenes potenciades de regal» o «2 comodins de regal». */
export function impulsText(impuls: Impuls): string {
  const parts: string[] = [];
  if (impuls.chains) parts.push('Cadenes potenciades de regal');
  if (impuls.jokers) parts.push(impuls.jokers === 1 ? '1 comodí de regal' : `${impuls.jokers} comodins de regal`);
  if (impuls.extraMoves) parts.push(impuls.extraMoves === 1 ? '+1 moviment' : '+' + impuls.extraMoves + ' moviments');
  if (impuls.extraMoves === 3) parts.push('Més opcions de cadena');
  return parts.join(' · ');
}
