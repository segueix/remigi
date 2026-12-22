import type { FirebaseApp } from 'firebase/app';
import type { Auth, User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore/lite';
import { cached, clearRankingCache } from './cache';
import {
  RANKING_SIZE,
  dayRanking,
  streakRecord,
  type StreakRecord,
  legacyDayEntry,
  type DayEntry,
  type PlayerEntry,
  type RankRow,
  type StarEntry,
  type TretigisEntry,
  type RemiCrackEntry,
} from './ranking';
import { LIVE_LIMIT, parseSnapshot, snapshotRanking } from './snapshot';
import {
  RECORD_DOC,
  parsePeriod,
  parseRecord,
  periodRanking,
  type PeriodEntry,
  type PeriodKind,
  type PeriodRecord,
  type PeriodSnapshot,
} from './period';

/**
 * La connexió amb Firebase (projecte `remigi-c37ac`): el compte de Google i
 * els rànquings. Aquesta configuració no és secreta (va dins de la web de tota
 * manera); el que protegeix les dades són les regles de Firestore
 * (`firestore.rules`) i els dominis autoritzats d'Authentication.
 *
 * El SDK es carrega a demanda (`import()`): qui no obre mai la partida del dia
 * ni ha entrat mai amb Google no baixa res de Firebase.
 */
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCtUkMrMJ8Ku3nQ7R5v3RP9Fb-Bo_TP7nA',
  authDomain: 'remigi-c37ac.firebaseapp.com',
  projectId: 'remigi-c37ac',
  storageBucket: 'remigi-c37ac.firebasestorage.app',
  messagingSenderId: '146496744955',
  appId: '1:146496744955:web:c04fd6d4ed3bfe85852f5e',
};

export interface CloudUser {
  uid: string;
  /**
   * El nom de pila del compte de Google: només per proposar-lo com a nom de
   * Remigi en entrar. No es desa enlloc tal qual.
   */
  firstName: string;
}

interface Services {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  /** Les funcions d'Auth, ja carregades: entrar ha de poder anar sense esperar res. */
  authApi: typeof import('firebase/auth');
}

let services: Promise<Services> | null = null;
/** Els serveis, un cop carregats (per poder obrir la finestra de Google dins del toc). */
let ready: Services | null = null;

function load(): Promise<Services> {
  services ??= (async () => {
    const [{ initializeApp }, authApi, { getFirestore }] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
      import('firebase/firestore/lite'),
    ]);
    const app = initializeApp(FIREBASE_CONFIG);
    ready = { app, auth: authApi.getAuth(app), db: getFirestore(app), authApi };
    return ready;
  })();
  // Si falla (sense connexió), el pròxim intent ho torna a provar.
  services.catch(() => {
    services = null;
  });
  return services;
}

/**
 * Carrega Firebase per endavant (a l'inici, mentre es veu «Entra»). Safari a
 * l'iPhone només deixa obrir la finestra de Google dins del mateix toc: si en
 * tocar encara s'ha de baixar Firebase, la finestra arriba tard i la bloqueja.
 */
export function preloadFirebase(): void {
  void load().catch(() => {});
}

const toUser = (user: User | null): CloudUser | null =>
  user ? { uid: user.uid, firstName: (user.displayName ?? '').trim().split(/\s+/)[0] ?? '' } : null;

/** Avisa de cada canvi de sessió (i de la d'ara en començar). Torna com deixar d'escoltar. */
export function watchUser(callback: (user: CloudUser | null) => void): () => void {
  let stop: (() => void) | null = null;
  let cancelled = false;
  void load()
    .then(({ auth, authApi }) => {
      if (cancelled) return;
      stop = authApi.onAuthStateChanged(auth, (user) => callback(toUser(user)));
    })
    .catch(() => callback(null));
  return () => {
    cancelled = true;
    stop?.();
  };
}

/** Marca que s'ha anat a Google per redirecció, per saber-ho en tornar. */
const REDIRECT_KEY = 'remigi:google:redireccio';

function markRedirect(on: boolean): void {
  try {
    if (on) localStorage.setItem(REDIRECT_KEY, String(Date.now()));
    else localStorage.removeItem(REDIRECT_KEY);
  } catch {
    // Sense emmagatzematge, no es podrà avisar si la redirecció falla.
  }
}

/** Errors de la finestra emergent que es poden salvar amb una redirecció. */
const REDIRECT_CODES = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
  'auth/web-storage-unsupported',
  'auth/internal-error',
]);

/**
 * Entra amb Google. Primer amb una finestra emergent, oberta **dins del mateix
 * toc** si Firebase ja és carregat (Safari a l'iPhone no deixa obrir-la més
 * tard); si el navegador no la deixa obrir, redirigint la pàgina.
 */
export function signInWithGoogle(): Promise<void> {
  const popup = (s: Services) => {
    const provider = new s.authApi.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return s.authApi.signInWithPopup(s.auth, provider).then(
      () => undefined,
      async (error: unknown) => {
        const code = (error as { code?: string }).code ?? '';
        if (!REDIRECT_CODES.has(code)) throw error;
        markRedirect(true);
        await s.authApi.signInWithRedirect(s.auth, provider);
      },
    );
  };
  // Sense cap `await` abans de la finestra: ha de sortir dins del toc.
  if (ready) return popup(ready);
  return load().then(popup);
}

/**
 * En tornar d'una redirecció de Google: si s'hi havia anat i no hi ha sessió,
 * l'entrada no s'ha completat (a Safari passa quan el navegador no deixa
 * compartir dades amb la pàgina d'inici de sessió de Google). Torna «failed»
 * per avisar el jugador; «ok» o «none» si no cal dir res.
 */
export async function checkRedirect(): Promise<'ok' | 'failed' | 'none'> {
  let pending = false;
  try {
    pending = localStorage.getItem(REDIRECT_KEY) !== null;
  } catch {
    pending = false;
  }
  if (!pending) return 'none';
  markRedirect(false);
  const { auth, authApi } = await load();
  try {
    const result = await authApi.getRedirectResult(auth);
    return result?.user || auth.currentUser ? 'ok' : 'failed';
  } catch {
    return 'failed';
  }
}

export async function signOutCloud(): Promise<void> {
  const { auth, authApi } = await load();
  await authApi.signOut(auth);
}

/**
 * Desa el resultat del dia. Només es pot crear un cop: si ja hi era, les
 * regles no deixen sobreescriure'l (`permission-denied`), i això vol dir que
 * ja està fet. Així no cal llegir-lo abans (una lectura menys).
 */
export async function submitDayResult(uid: string, day: string, entry: DayEntry): Promise<void> {
  const { db } = await load();
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore/lite');
  const ref = doc(db, 'dia', day, 'resultats', uid);
  const denied = (error: unknown) => (error as { code?: string }).code === 'permission-denied';
  try {
    await setDoc(ref, { ...entry, at: serverTimestamp() });
  } catch (error) {
    if (!denied(error)) throw error;
    /*
     * O ja hi era, o les regles publicades encara són les d'abans del
     * desempat (no accepten `rivals`): llavors, el format d'abans.
     */
    try {
      await setDoc(ref, { ...legacyDayEntry(entry), at: serverTimestamp() });
    } catch (again) {
      if (!denied(again)) throw again;
    }
  }
  clearRankingCache();
}

/**
 * El resultat del jugador d'un dia (`dia/{dia}/resultats/{uid}`), tal com el
 * va desar el primer aparell que la va acabar; null si encara no hi és.
 */
export async function fetchDayResult(uid: string, day: string): Promise<unknown> {
  const { db } = await load();
  const { doc, getDoc } = await import('firebase/firestore/lite');
  const snap = await getDoc(doc(db, 'dia', day, 'resultats', uid));
  return snap.exists() ? snap.data() : null;
}

/** Desa l'àlies i la ratxa del jugador (per al rànquing de ratxes). */
export async function submitPlayer(uid: string, entry: PlayerEntry): Promise<void> {
  const { db } = await load();
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore/lite');
  await setDoc(doc(db, 'jugadors', uid), { ...entry, at: serverTimestamp() });
  clearRankingCache();
}

export interface RawRow {
  id: string;
  data: unknown;
}

export interface DayView {
  rows: RankRow<DayEntry>[];
  /** D'on surt: en directe (pocs jugadors) o de la fotografia. */
  source: 'directe' | 'fotografia';
  /** Quan es va fer la fotografia (ms), si en surt. */
  updatedAt: number | null;
  /** És la classificació final del dia. */
  final: boolean;
  /** La teva fila hi és afegida després de la fotografia (posició provisional). */
  provisional: boolean;
}

/**
 * La classificació d'un dia, sencera. Primer, la fotografia (1 lectura):
 * amb molts jugadors (`LIVE_LIMIT` o més), és la que es mostra, amb la teva
 * fila al seu lloc si has jugat després. Amb pocs, la classificació es llegeix
 * en directe (com a molt `LIVE_LIMIT` lectures). Tot es desa 10 minuts.
 */
export function fetchDayView(day: string, uid: string | null, mine: DayEntry | null): Promise<DayView> {
  return cached(`vista:${day}:${uid ?? '-'}:${mine?.score ?? '-'}`, async () => {
    const { db } = await load();
    const { collection, doc, getDoc, getDocs, limit, orderBy, query } = await import('firebase/firestore/lite');
    // Si la fotografia no es pot llegir (regles sense publicar, per exemple), en directe.
    const data = await getDoc(doc(db, 'classificacio', day)).then(
      (snap) => (snap.exists() ? snap.data() : null),
      () => null,
    );
    const at = data && typeof (data as { at?: { toMillis?: () => number } }).at?.toMillis === 'function'
      ? (data as { at: { toMillis: () => number } }).at.toMillis()
      : null;
    const snapshot = parseSnapshot(data, at);
    if (snapshot && snapshot.rows.length >= LIVE_LIMIT) {
      const { rows, provisional } = snapshotRanking(snapshot, uid, mine);
      return { rows, source: 'fotografia', updatedAt: snapshot.updatedAt, final: snapshot.final, provisional };
    }
    const live = await getDocs(query(collection(db, 'dia', day, 'resultats'), orderBy('score'), limit(LIVE_LIMIT)));
    const rows = dayRanking(live.docs.map((d) => ({ id: d.id, data: d.data() })), uid);
    return { rows, source: 'directe', updatedAt: null, final: snapshot?.final ?? false, provisional: false };
  });
}

export interface PeriodView {
  rows: RankRow<PeriodEntry>[];
  /** El document, sense les files (null si encara no n'hi ha). */
  meta: Omit<PeriodSnapshot, 'rows'> | null;
}

/**
 * El rànquing de la setmana (`setmana/{AAAA-Www}`) o del mes (`mes/{AAAA-MM}`):
 * un sol document, que la tasca programada refà cada matí (1 lectura). Es desa
 * 10 minuts, com els altres.
 */
export function fetchPeriodView(kind: PeriodKind, key: string, uid: string | null): Promise<PeriodView> {
  return cached(`periode:${kind}:${key}:${uid ?? '-'}`, async () => {
    const { db } = await load();
    const { doc, getDoc } = await import('firebase/firestore/lite');
    const snap = await getDoc(doc(db, kind, key));
    const data = snap.exists() ? snap.data() : null;
    const at = (data as { at?: { toMillis?: () => number } } | null)?.at;
    const period = parsePeriod(data, typeof at?.toMillis === 'function' ? at.toMillis() : null);
    if (!period) return { rows: [], meta: null };
    const { rows: _rows, ...meta } = period;
    return { rows: periodRanking(period, uid), meta };
  });
}

/** El rècord de la setmana o del mes (`setmana/record`, `mes/record`): una sola lectura. */
export function fetchPeriodRecord(kind: PeriodKind): Promise<PeriodRecord | null> {
  return cached(`record:${kind}`, async () => {
    const { db } = await load();
    const { doc, getDoc } = await import('firebase/firestore/lite');
    const snap = await getDoc(doc(db, kind, RECORD_DOC));
    return snap.exists() ? parseRecord(snap.data()) : null;
  });
}

/**
 * El rècord de ratxa: les fitxes amb millor ratxa (índex simple de
 * `bestStreak`, que Firestore ja fa sol) i, d'aquestes, les que l'empaten.
 */
export function fetchStreakRecord(today: string): Promise<StreakRecord | null> {
  return cached(`record:ratxes:${today}`, async () => {
    const { db } = await load();
    const { collection, getDocs, limit, orderBy, query } = await import('firebase/firestore/lite');
    const snap = await getDocs(query(collection(db, 'jugadors'), orderBy('bestStreak', 'desc'), limit(RANKING_SIZE)));
    return streakRecord(snap.docs.map((d) => ({ id: d.id, data: d.data() })), today);
  });
}

/**
 * El top de ratxes vives: només els que han jugat avui o ahir (les altres ja
 * s'han trencat), filtrat a Firestore perquè només es llegeixin les que es
 * veuen. Demana l'índex compost `jugadors` (lastDay ↑, streak ↓), vegeu
 * `firestore.indexes.json`; mentre no hi sigui, es llegeixen més files i es
 * filtren aquí.
 */
export function fetchStreakRanking(today: string, yesterday: string): Promise<RawRow[]> {
  return cached(`ratxes:${today}`, async () => {
    const { db } = await load();
    const { collection, getDocs, limit, orderBy, query, where } = await import('firebase/firestore/lite');
    const players = collection(db, 'jugadors');
    try {
      const snap = await getDocs(
        query(players, where('lastDay', 'in', [yesterday, today]), orderBy('streak', 'desc'), limit(RANKING_SIZE)),
      );
      return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
    } catch (error) {
      if ((error as { code?: string }).code !== 'failed-precondition') throw error;
      // Sense l'índex encara: les ratxes més llargues, i `streakRanking` treu les mortes.
      const snap = await getDocs(query(players, orderBy('streak', 'desc'), limit(RANKING_SIZE * 3)));
      return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
    }
  });
}

/**
 * Desa les estrelles del jugador (`estrelles/{uid}`), guanyades fent els
 * jeroglífics de la Remigi TV, per a la classificació d'estrelles.
 */
export async function submitStars(uid: string, entry: StarEntry): Promise<void> {
  const { db } = await load();
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore/lite');
  await setDoc(doc(db, 'estrelles', uid), { ...entry, at: serverTimestamp() });
  clearRankingCache();
}

/** Les estrelles del compte a la classificació (`estrelles/{uid}`); null si encara no n'hi ha. */
export async function fetchStars(uid: string): Promise<unknown> {
  const { db } = await load();
  const { doc, getDoc } = await import('firebase/firestore/lite');
  const snap = await getDoc(doc(db, 'estrelles', uid));
  return snap.exists() ? snap.data() : null;
}

/** El top de la classificació d'estrelles (índex simple de `stars`, que Firestore ja fa sol). */
export function fetchStarRanking(): Promise<RawRow[]> {
  return cached('estrelles', async () => {
    const { db } = await load();
    const { collection, getDocs, limit, orderBy, query } = await import('firebase/firestore/lite');
    const snap = await getDocs(query(collection(db, 'estrelles'), orderBy('stars', 'desc'), limit(RANKING_SIZE)));
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  });
}

/**
 * Desa el rècord del Tretigis del jugador (`tretigis/{uid}`). Les regles
 * només deixen pujar-lo: si ja n'hi havia un de més alt, es rebutja.
 */
export async function submitTretigis(uid: string, entry: TretigisEntry): Promise<void> {
  const { db } = await load();
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore/lite');
  await setDoc(doc(db, 'tretigis', uid), { ...entry, at: serverTimestamp() });
  clearRankingCache();
}

/** El rècord del Tretigis del compte (`tretigis/{uid}`); null si encara no n'hi ha. */
export async function fetchTretigis(uid: string): Promise<unknown> {
  const { db } = await load();
  const { doc, getDoc } = await import('firebase/firestore/lite');
  const snap = await getDoc(doc(db, 'tretigis', uid));
  return snap.exists() ? snap.data() : null;
}

/** El top del Tretigis (índex simple de `best`, que Firestore ja fa sol). */
export function fetchTretigisRanking(): Promise<RawRow[]> {
  return cached('tretigis', async () => {
    const { db } = await load();
    const { collection, getDocs, limit, orderBy, query } = await import('firebase/firestore/lite');
    const snap = await getDocs(query(collection(db, 'tretigis'), orderBy('best', 'desc'), limit(RANKING_SIZE)));
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  });
}

/** Desa el nivell del RemiCrack del jugador a la classificació (`remicrackNivells/{uid}`). */
export async function submitRemiCrackRank(uid: string, entry: RemiCrackEntry): Promise<void> {
  const { db } = await load();
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore/lite');
  await setDoc(doc(db, 'remicrackNivells', uid), { ...entry, at: serverTimestamp() });
  clearRankingCache();
}

/** La fila del RemiCrack del compte a la classificació; null si encara no n'hi ha. */
export async function fetchRemiCrackRank(uid: string): Promise<unknown> {
  const { db } = await load();
  const { doc, getDoc } = await import('firebase/firestore/lite');
  const snap = await getDoc(doc(db, 'remicrackNivells', uid));
  return snap.exists() ? snap.data() : null;
}

/**
 * El top del RemiCrack per nivell (índex simple de `level`, que Firestore ja
 * fa sol). Se'n llegeixen uns quants més del top perquè, al mateix nivell,
 * les estrelles desempaten aquí.
 */
export function fetchRemiCrackRanking(): Promise<RawRow[]> {
  return cached('remicrack', async () => {
    const { db } = await load();
    const { collection, getDocs, limit, orderBy, query } = await import('firebase/firestore/lite');
    const snap = await getDocs(query(collection(db, 'remicrackNivells'), orderBy('level', 'desc'), limit(RANKING_SIZE * 2)));
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  });
}

/** El desat privat del jugador (`perfils/{uid}`): nivell i lliga en curs. */
export async function fetchCloudSave(uid: string): Promise<unknown> {
  const { db } = await load();
  const { doc, getDoc } = await import('firebase/firestore/lite');
  const snap = await getDoc(doc(db, 'perfils', uid));
  return snap.exists() ? snap.data() : null;
}

export async function submitCloudSave(uid: string, data: Record<string, unknown>): Promise<void> {
  const { db } = await load();
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore/lite');
  await setDoc(doc(db, 'perfils', uid), { ...data, at: serverTimestamp() });
}

/** El nivell assolit a cada mapa (`nivells/{uid}`, privat); null si encara no n'hi ha. */
export async function fetchLevels(uid: string): Promise<unknown> {
  const { db } = await load();
  const { doc, getDoc } = await import('firebase/firestore/lite');
  const snap = await getDoc(doc(db, 'nivells', uid));
  return snap.exists() ? snap.data() : null;
}

/**
 * Hi afegeix els jocs que han avançat. La transacció torna a llegir el compte:
 * si un altre dispositiu ha pujat més mentrestant, es queda el nivell més alt.
 */
export async function submitLevels(uid: string, reached: Record<string, number>): Promise<void> {
  const { db } = await load();
  const { doc, runTransaction, serverTimestamp } = await import('firebase/firestore/lite');
  const ref = doc(db, 'nivells', uid);
  await runTransaction(db, async (tx) => {
    const saved = (await tx.get(ref)).data()?.reached ?? {};
    const ahead = Object.entries(reached).filter(([id, level]) => !(saved[id] >= level));
    if (ahead.length) tx.set(ref, { reached: Object.fromEntries(ahead), at: serverTimestamp() }, { merge: true });
  });
}

/** El progrés privat de RemiCrack (`remicrack/{uid}`): nivell, ajudes, estrelles i cofres. */
export async function fetchRemiCrack(uid: string): Promise<unknown> {
  const { db } = await load();
  const { doc, getDoc } = await import('firebase/firestore/lite');
  const snap = await getDoc(doc(db, 'remicrack', uid));
  return snap.exists() ? snap.data() : null;
}

export async function submitRemiCrack(uid: string, data: Record<string, unknown>): Promise<void> {
  const { db } = await load();
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore/lite');
  const ref = doc(db, 'remicrack', uid);
  try {
    await setDoc(ref, { ...data, at: serverTimestamp() });
  } catch (error) {
    // Si la consola de Firebase encara té la regla d'abans de «Cadenes potenciades»,
    // rebutja el document sencer: es torna a pujar sense aquesta ajuda perquè la
    // resta del progrés (nivell, ajudes, estrelles…) passi igualment d'aparell.
    const helps = data.helps as Record<string, unknown> | undefined;
    if ((error as { code?: string })?.code !== 'permission-denied' || !helps || !('cadenes' in helps)) throw error;
    const { cadenes: _cadenes, ...rest } = helps;
    await setDoc(ref, { ...data, helps: rest, at: serverTimestamp() });
  }
}

/** La fitxa pública del jugador (àlies i ratxa del rànquing). */
export async function fetchPlayer(uid: string): Promise<unknown> {
  const { db } = await load();
  const { doc, getDoc } = await import('firebase/firestore/lite');
  const snap = await getDoc(doc(db, 'jugadors', uid));
  return snap.exists() ? snap.data() : null;
}

/** Si hi havia hagut sessió amb Google en aquest aparell (per carregar Firebase d'entrada). */
const SIGNED_KEY = 'remigi:google';

export function rememberSignedIn(signed: boolean): void {
  try {
    if (signed) localStorage.setItem(SIGNED_KEY, '1');
    else localStorage.removeItem(SIGNED_KEY);
  } catch {
    // Sense emmagatzematge, Firebase es carregarà en obrir la partida del dia.
  }
}

export function wasSignedIn(): boolean {
  try {
    return localStorage.getItem(SIGNED_KEY) === '1';
  } catch {
    return false;
  }
}

/** Amb sessió, la publicació és automàtica. La transacció conserva el primer resultat del compte. */
export async function publishRemidoku(uid: string, day: string, entry: ReturnType<typeof import('../remidoku/ranking').dailyEntry>, game: 'remidoku' | 'remiquatre' = 'remidoku') {
  const { db } = await load();
  const { doc, runTransaction, serverTimestamp } = await import('firebase/firestore/lite');
  const ref = doc(db, game, day.replaceAll('-', ''), 'indexos', uid);
  const created = await runTransaction(db, async (tx) => {
    if ((await tx.get(ref)).exists()) return false;
    tx.set(ref, { ...entry, at: serverTimestamp() });
    return true;
  });
  // El resultat ha de sortir de seguida a la classificació.
  clearRankingCache();
  return created;
}

/**
 * El teu resultat del RemiDoku del dia, si l'has publicat: les regles només
 * deixen llegir el propi document. Serveix per saber si ja hi ets quan no
 * surts entre els 50 primers.
 */
export async function fetchOwnRemidoku(uid: string, day: string, game: 'remidoku' | 'remiquatre' = 'remidoku'): Promise<RawRow | null> {
  const { db } = await load();
  const { doc, getDoc } = await import('firebase/firestore/lite');
  const snap = await getDoc(doc(db, game, day.replaceAll('-', ''), 'indexos', uid));
  return snap.exists() ? { id: snap.id, data: snap.data() } : null;
}

/**
 * Els 50 primers del RemiDoku d'un dia. Es desa 10 minuts, com els altres
 * rànquings: la classificació surt al joc, a la finestra del resultat i a la
 * pantalla de classificacions sense tornar a llegir Firestore cada cop.
 */
export function fetchRemidokuRanking(day: string, game: 'remidoku' | 'remiquatre' = 'remidoku'): Promise<RawRow[]> {
  return cached(`${game}:${day}`, async () => {
    const { db } = await load();
    const { collection, getDocs, limit, orderBy, query } = await import('firebase/firestore/lite');
    const rows = collection(db, game, day.replaceAll('-', ''), 'indexos');
    const snap = await getDocs(query(rows, orderBy('score', 'desc'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  });
}

/*
 * El RemiCodi del dia, com el RemiDoku: un document per compte i dia a
 * `remicodi/{AAAAMMDD}/resultats/{uid}` amb l'àlies, els intents, el temps i
 * l'índex. Ni el faristol ni els intents no surten mai de l'aparell. Es publica
 * automàticament amb sessió, només el mateix dia (ho comproven les regles).
 */
export async function publishRemicodi(uid: string, day: string, entry: import('../remicodi/ranking').RemicodiEntry) {
  const { db } = await load();
  const { doc, runTransaction, serverTimestamp } = await import('firebase/firestore/lite');
  const ref = doc(db, 'remicodi', day.replaceAll('-', ''), 'resultats', uid);
  const created = await runTransaction(db, async (tx) => {
    if ((await tx.get(ref)).exists()) return false;
    tx.set(ref, { ...entry, at: serverTimestamp() });
    return true;
  });
  clearRankingCache();
  return created;
}

/** El teu resultat del RemiCodi d'un dia, si l'has publicat (les regles només deixen llegir el propi). */
export async function fetchOwnRemicodi(uid: string, day: string): Promise<RawRow | null> {
  const { db } = await load();
  const { doc, getDoc } = await import('firebase/firestore/lite');
  const snap = await getDoc(doc(db, 'remicodi', day.replaceAll('-', ''), 'resultats', uid));
  return snap.exists() ? { id: snap.id, data: snap.data() } : null;
}

/** Els 50 primers del RemiCodi d'un dia (una sola consulta, desada 10 minuts). */
export function fetchRemicodiRanking(day: string): Promise<RawRow[]> {
  return cached(`remicodi:${day}`, async () => {
    const { db } = await load();
    const { collection, getDocs, limit, orderBy, query } = await import('firebase/firestore/lite');
    const rows = collection(db, 'remicodi', day.replaceAll('-', ''), 'resultats');
    const snap = await getDocs(query(rows, orderBy('score', 'desc'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  });
}

/*
 * El RemiGlífic i el RemiColles del dia, com el RemiCodi: un document per compte i dia a
 * `remiglific/{AAAAMMDD}/resultats/{uid}` amb l'àlies, les pistes, els
 * moviments, el temps i l'índex. Ni el tauler, ni els faristols, ni la
 * solució no surten mai de l'aparell. Amb sessió es publica el
 * mateix dia o, si el repte es va acabar després de mitjanit, l'endemà (ho
 * comproven les regles). La transacció només crea: un segon intent (per
 * exemple, després d'una connexió fallida) no duplica res. El RemiColles té la
 * seva col·lecció, sense moviments i només el mateix dia.
 */
export async function publishRemiglific(uid: string, day: string,
  entry: import('../remiglific/ranking').RemiglificEntry | import('../remicolles/ranking').RemicollesEntry, game: 'remiglific' | 'remicolles' = 'remiglific') {
  const { db } = await load();
  const { doc, runTransaction, serverTimestamp } = await import('firebase/firestore/lite');
  const ref = doc(db, game, day.replaceAll('-', ''), 'resultats', uid);
  const created = await runTransaction(db, async (tx) => {
    if ((await tx.get(ref)).exists()) return false;
    tx.set(ref, { ...entry, at: serverTimestamp() });
    return true;
  });
  clearRankingCache();
  return created;
}

/** El teu resultat del RemiGlífic d'un dia, si l'has publicat (les regles només deixen llegir el propi). */
export async function fetchOwnRemiglific(uid: string, day: string, game: 'remiglific' | 'remicolles' = 'remiglific'): Promise<RawRow | null> {
  const { db } = await load();
  const { doc, getDoc } = await import('firebase/firestore/lite');
  const snap = await getDoc(doc(db, game, day.replaceAll('-', ''), 'resultats', uid));
  return snap.exists() ? { id: snap.id, data: snap.data() } : null;
}

/** Els 50 primers del RemiGlífic d'un dia (una sola consulta, desada 10 minuts). */
export function fetchRemiglificRanking(day: string, game: 'remiglific' | 'remicolles' = 'remiglific'): Promise<RawRow[]> {
  return cached(`${game}:${day}`, async () => {
    const { db } = await load();
    const { collection, getDocs, limit, orderBy, query } = await import('firebase/firestore/lite');
    const rows = collection(db, game, day.replaceAll('-', ''), 'resultats');
    const snap = await getDocs(query(rows, orderBy('score', 'desc'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  });
}

/*
 * El RemiCrack del dia, a part de la classificació del mapa: un document per
 * compte i dia a `remicrackdia/{AAAAMMDD}/resultats/{uid}` (àlies i punts) i
 * un per compte i setmana a `remicrackdiaSetmana/{dillunsAAAAMMDD}/jugadors/{uid}`
 * (els punts de cada dia i la suma). Els dos s'escriuen a la mateixa
 * transacció: el del dia només es crea (mai se sobreescriu) i a la setmana
 * només s'hi pot afegir el dia d'avui amb els mateixos punts (ho comproven les
 * regles). Amb sessió es publica automàticament el mateix dia.
 */
export async function publishRemicrackDia(uid: string, day: string, name: string, points: number) {
  const { db } = await load();
  const { doc, runTransaction, serverTimestamp } = await import('firebase/firestore/lite');
  const { rcdEntry, weekEntry, weekStart, parseWeekEntry } = await import('../remicrackdia/ranking');
  const dayRef = doc(db, 'remicrackdia', day.replaceAll('-', ''), 'resultats', uid);
  const weekRef = doc(db, 'remicrackdiaSetmana', weekStart(day).replaceAll('-', ''), 'jugadors', uid);
  const entry = rcdEntry(name, points);
  const created = await runTransaction(db, async (tx) => {
    if ((await tx.get(dayRef)).exists()) return false;
    const weekSnap = await tx.get(weekRef);
    const previous = weekSnap.exists() ? parseWeekEntry(weekSnap.data()) : null;
    const week = weekEntry(name, day, points, previous);
    tx.set(dayRef, { ...entry, at: serverTimestamp() });
    tx.set(weekRef, { ...week, at: serverTimestamp() });
    return true;
  });
  clearRankingCache();
  return created;
}

/** El teu resultat del RemiCrack del dia, si l'has publicat (les regles només deixen llegir el propi). */
export async function fetchOwnRemicrackDia(uid: string, day: string): Promise<RawRow | null> {
  const { db } = await load();
  const { doc, getDoc } = await import('firebase/firestore/lite');
  const snap = await getDoc(doc(db, 'remicrackdia', day.replaceAll('-', ''), 'resultats', uid));
  return snap.exists() ? { id: snap.id, data: snap.data() } : null;
}

/** Els 50 primers del RemiCrack del dia d'un dia (una sola consulta, desada 10 minuts). */
export function fetchRemicrackDiaRanking(day: string): Promise<RawRow[]> {
  return cached(`remicrackdia:${day}`, async () => {
    const { db } = await load();
    const { collection, getDocs, limit, orderBy, query } = await import('firebase/firestore/lite');
    const rows = collection(db, 'remicrackdia', day.replaceAll('-', ''), 'resultats');
    const snap = await getDocs(query(rows, orderBy('points', 'desc'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  });
}

/** Els 50 primers de la setmana (de dilluns a diumenge) del RemiCrack del dia. */
export function fetchRemicrackDiaWeek(monday: string): Promise<RawRow[]> {
  return cached(`remicrackdiaSetmana:${monday}`, async () => {
    const { db } = await load();
    const { collection, getDocs, limit, orderBy, query } = await import('firebase/firestore/lite');
    const rows = collection(db, 'remicrackdiaSetmana', monday.replaceAll('-', ''), 'jugadors');
    const snap = await getDocs(query(rows, orderBy('total', 'desc'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  });
}
