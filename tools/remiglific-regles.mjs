/**
 * Prova les regles de Firestore del RemiGlífic amb l'emulador, sense tocar
 * producció. Cal Java i, en una carpeta a part (no al projecte),
 * firebase-tools, @firebase/rules-unit-testing i firebase:
 *
 *     mkdir /tmp/emu && (cd /tmp/emu && npm init -y && npm i firebase-tools@15 @firebase/rules-unit-testing firebase)
 *     EMU_DIR=/tmp/emu /tmp/emu/node_modules/.bin/firebase emulators:exec --only firestore \
 *       --project remigi-proves "node tools/remiglific-regles.mjs"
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
const B = compact(shift(today, -2));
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

/** L'índex, com a `remiglific/ranking.ts`. */
const score = (hints, moves, seconds) => (6 - hints) * 100_000_000 + (999 - moves) * 100_000 + (99_999 - seconds);
const entry = (hints, moves, seconds, extra = {}) => ({ alias: 'Anna', hints, moves, seconds, score: score(hints, moves, seconds), at: serverTimestamp(), ...extra });
const ref = (db, day, uid) => doc(db, 'remiglific', day, 'resultats', uid);
/** Com l'app: una transacció que només crea. */
const publish = (db, day, uid, data) =>
  runTransaction(db, async (tx) => {
    if ((await tx.get(ref(db, day, uid))).exists()) return false;
    tx.set(ref(db, day, uid), data);
    return true;
  });

const anna = env.authenticatedContext('anna').firestore();
await check('publica avui', assertSucceeds(publish(anna, T, 'anna', entry(0, 13, 154))));
await check('un segon intent no duplica res (la transacció veu que ja hi és)', (async () => {
  const created = await publish(anna, T, 'anna', entry(0, 13, 154));
  if (created !== false) throw new Error('ha creat un segon document');
})());
await check('no es pot sobreescriure', assertFails(setDoc(ref(anna, T, 'anna'), entry(0, 6, 10))));
await check('publica ahir (repte acabat després de mitjanit)', assertSucceeds(publish(anna, Y, 'anna', entry(1, 15, 300))));

const biel = env.authenticatedContext('biel').firestore();
await check('abans d’ahir, no', assertFails(setDoc(ref(biel, B, 'biel'), entry(0, 13, 154))));
await check('7 pistes, no', assertFails(setDoc(ref(biel, T, 'biel'), entry(7, 13, 154))));
await check('menys de 6 moviments, no', assertFails(setDoc(ref(biel, T, 'biel'), entry(0, 5, 154))));
await check('0 segons, no', assertFails(setDoc(ref(biel, T, 'biel'), entry(0, 13, 0))));
await check('índex que no quadra, no', assertFails(setDoc(ref(biel, T, 'biel'), { ...entry(0, 13, 154), score: score(0, 13, 154) + 1 })));
await check('claus de més (el tauler), no', assertFails(setDoc(ref(biel, T, 'biel'), entry(0, 13, 154, { board: 'V1V2V3' }))));
await check('per un altre compte, no', assertFails(setDoc(ref(biel, T, 'anna2'), entry(0, 13, 154))));
await check('sense compte, no', assertFails(setDoc(ref(env.unauthenticatedContext().firestore(), T, 'x'), entry(0, 13, 154))));
await check('hora que no és la del servidor, no', assertFails(setDoc(ref(biel, T, 'biel'), { ...entry(0, 13, 154), at: new Date() })));
await check('i després d’aquests intents, un resultat correcte sí', assertSucceeds(publish(biel, T, 'biel', entry(2, 20, 600))));
await check('esborrar, no', assertFails((async () => {
  const { deleteDoc } = require('firebase/firestore');
  await deleteDoc(ref(anna, T, 'anna'));
})()));

const anon = env.unauthenticatedContext().firestore();
const rows = collection(anon, 'remiglific', T, 'resultats');
await check('llista amb límit de 50, sense compte', assertSucceeds(getDocs(query(rows, orderBy('score', 'desc'), limit(50)))));
await check('llista sense límit, no', assertFails(getDocs(query(rows, orderBy('score', 'desc')))));
await check('llista amb límit de 51, no', assertFails(getDocs(query(rows, orderBy('score', 'desc'), limit(51)))));
await check('get del propi', assertSucceeds(getDoc(ref(anna, T, 'anna'))));
await check('get d’un altre, no', assertFails(getDoc(ref(biel, T, 'anna'))));

// El RemiCodi continua igual.
const codi = (tries, seconds) => ({ alias: 'Anna', tries, seconds, score: (9 - tries) * 100000 - seconds, at: serverTimestamp() });
await check('el RemiCodi continua acceptant el seu document', assertSucceeds(setDoc(doc(anna, 'remicodi', T, 'resultats', 'anna'), codi(4, 102))));

await env.cleanup();
console.log(`\n${ok} superades, ${bad} fallades`);
process.exit(bad ? 1 : 0);
