/**
 * Prova les regles de Firestore del RemiColles amb l'emulador, sense tocar
 * producció. Cal Java i, en una carpeta a part (no al projecte),
 * firebase-tools, @firebase/rules-unit-testing i firebase:
 *
 *     mkdir /tmp/emu && (cd /tmp/emu && npm init -y && npm i firebase-tools@15 @firebase/rules-unit-testing firebase)
 *     EMU_DIR=/tmp/emu /tmp/emu/node_modules/.bin/firebase emulators:exec --only firestore \
 *       --project remigi-proves "node tools/remicolles-regles.mjs"
 *
 * Les proves depenen del dia d'avui (hora de Barcelona), com les regles.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(`${process.env.EMU_DIR ?? process.cwd()}/`);
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { doc, getDoc, setDoc, runTransaction, collection, query, orderBy, limit, getDocs, serverTimestamp } = require('firebase/firestore');

const bcn = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const today = bcn(new Date());
const compact = (s) => s.replaceAll('-', '');
const shift = (s, n) => {
  const d = new Date(`${s}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const T = compact(today);
const Y = compact(shift(today, -1));
console.log('avui', today);

const env = await initializeTestEnvironment({
  projectId: 'remigi-proves',
  firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8089 },
});
let ok = 0;
let bad = 0;
const check = async (name, p) => {
  try {
    await p;
    ok++;
    console.log('✔', name);
  } catch (e) {
    bad++;
    console.log('✘', name, e.message?.slice(0, 160));
  }
};

/** L'índex, com a `remicolles/ranking.ts`. */
const score = (hints, seconds) => (100 - hints) * 100_000 - seconds;
const entry = (hints, seconds, extra = {}) => ({ alias: 'Anna', hints, seconds, score: score(hints, seconds), at: serverTimestamp(), ...extra });
const ref = (db, day, uid) => doc(db, 'remicolles', day, 'resultats', uid);
/** Com l'app: una transacció que només crea. */
const publish = (db, day, uid, data) =>
  runTransaction(db, async (tx) => {
    if ((await tx.get(ref(db, day, uid))).exists()) return false;
    tx.set(ref(db, day, uid), data);
    return true;
  });

const anna = env.authenticatedContext('anna').firestore();
await check('publica avui', assertSucceeds(publish(anna, T, 'anna', entry(0, 154))));
await check('un segon intent no duplica res (la transacció veu que ja hi és)', (async () => {
  const created = await publish(anna, T, 'anna', entry(0, 154));
  if (created !== false) throw new Error('ha creat un segon document');
})());
await check('no es pot sobreescriure', assertFails(setDoc(ref(anna, T, 'anna'), entry(0, 10))));

const biel = env.authenticatedContext('biel').firestore();
const no = (name, data, day = T, uid = 'biel', db = biel) => check(name + ', no', assertFails(setDoc(ref(db, day, uid), data)));
await no('ahir', entry(0, 154), Y);
await no('100 pistes', entry(100, 154));
await no('pistes negatives', entry(-1, 154));
await no('0 segons', entry(0, 0));
await no('més d’un dia', entry(0, 86_400));
await no('segons amb decimals', entry(0, 12.5));
await no('índex que no quadra', entry(0, 154, { score: score(0, 154) + 1 }));
await no('claus de més (el tauler)', entry(0, 154, { colles: '012' }));
await no('sense pistes al document', { alias: 'Biel', seconds: 154, score: score(0, 154), at: serverTimestamp() });
await no('àlies massa llarg', entry(0, 154, { alias: 'x'.repeat(25) }));
await no('per un altre compte', entry(0, 154), T, 'anna2');
await no('sense compte', entry(0, 154), T, 'x', env.unauthenticatedContext().firestore());
await no('hora que no és la del servidor', entry(0, 154, { at: new Date() }));
await check('i després d’aquests intents, un resultat correcte sí', assertSucceeds(publish(biel, T, 'biel', entry(99, 86_399))));
await check('esborrar, no', assertFails((async () => {
  const { deleteDoc } = require('firebase/firestore');
  await deleteDoc(ref(anna, T, 'anna'));
})()));

const anon = env.unauthenticatedContext().firestore();
const rows = collection(anon, 'remicolles', T, 'resultats');
await check('llista amb límit de 50, sense compte', assertSucceeds(getDocs(query(rows, orderBy('score', 'desc'), limit(50)))));
await check('llista sense límit, no', assertFails(getDocs(query(rows, orderBy('score', 'desc')))));
await check('llista amb límit de 51, no', assertFails(getDocs(query(rows, orderBy('score', 'desc'), limit(51)))));
await check('get del propi', assertSucceeds(getDoc(ref(anna, T, 'anna'))));
await check('get d’un altre, no', assertFails(getDoc(ref(biel, T, 'anna'))));

// El RemiGlífic continua igual.
const glyph = { alias: 'Anna', hints: 0, moves: 13, seconds: 154, score: 698_699_845, at: serverTimestamp() };
await check('el RemiGlífic continua acceptant el seu document', assertSucceeds(setDoc(doc(anna, 'remiglific', T, 'resultats', 'anna'), glyph)));

await env.cleanup();
console.log(`\n${ok} superades, ${bad} fallades`);
process.exit(bad ? 1 : 0);
