/**
 * Prova les regles de Firestore del RemiCrack del dia amb l'emulador (i que
 * el RemiCodi continua igual). Cal Java i, en una carpeta a part (no al
 * projecte), firebase-tools, @firebase/rules-unit-testing i firebase:
 *
 *     mkdir /tmp/emu && (cd /tmp/emu && npm init -y && npm i firebase-tools@15 @firebase/rules-unit-testing firebase)
 *     EMU_DIR=/tmp/emu /tmp/emu/node_modules/.bin/firebase emulators:exec --only firestore \
 *       --project remigi-proves "node tools/remicrack-dia-regles.mjs"
 *
 * Les proves depenen del dia d'avui (hora de Barcelona), com les regles.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(`${process.env.EMU_DIR ?? process.cwd()}/`);
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { doc, getDoc, setDoc, writeBatch, collection, query, orderBy, limit, getDocs, serverTimestamp } = require('firebase/firestore');

const bcn = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const today = bcn(new Date());
const compact = (s) => s.replaceAll('-', '');
const shift = (s, n) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dow = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
const monday = shift(today, -dow);
const T = compact(today), M = compact(monday), Y = compact(shift(today, -1));
console.log('avui', today, 'dilluns', monday);

const env = await initializeTestEnvironment({ projectId: 'remigi-proves', firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8089 } });
let ok = 0, bad = 0;
const check = async (name, p) => { try { await p; ok++; console.log('✔', name); } catch (e) { bad++; console.log('✘', name, e.message?.slice(0, 160)); } };

const publish = (db, uid, day, points, week, extra = {}) => {
  const b = writeBatch(db);
  b.set(doc(db, 'remicrackdia', day, 'resultats', uid), { alias: 'Anna', points, at: serverTimestamp(), ...extra });
  b.set(doc(db, 'remicrackdiaSetmana', M, 'jugadors', uid), { ...week, at: serverTimestamp() });
  return b.commit();
};

const anna = env.authenticatedContext('anna').firestore();
await check('publica avui (dia i setmana nova)', assertSucceeds(publish(anna, 'anna', T, 104020, { alias: 'Anna', days: { [T]: 104020 }, total: 104020 })));
await check('no es pot tornar a publicar el mateix dia', assertFails(publish(anna, 'anna', T, 130, { alias: 'Anna', days: { [T]: 130 }, total: 130 })));
await check('no es pot modificar el resultat del dia', assertFails(setDoc(doc(anna, 'remicrackdia', T, 'resultats', 'anna'), { alias: 'Anna', points: 999, at: serverTimestamp() })));

const biel = env.authenticatedContext('biel').firestore();
await check('ahir, no', assertFails(publish(biel, 'biel', Y, 50, { alias: 'Biel', days: { [Y]: 50 }, total: 50 })));
await check('punts del dia i de la setmana diferents, no', assertFails(publish(biel, 'biel', T, 50, { alias: 'Biel', days: { [T]: 60 }, total: 60 })));
await check('suma falsa, no', assertFails(publish(biel, 'biel', T, 50, { alias: 'Biel', days: { [T]: 50 }, total: 500 })));
await check('el dia sense la setmana, no', assertFails(setDoc(doc(biel, 'remicrackdia', T, 'resultats', 'biel'), { alias: 'Biel', points: 50, at: serverTimestamp() })));
await check('la setmana sense el dia, no', assertFails(setDoc(doc(biel, 'remicrackdiaSetmana', M, 'jugadors', 'biel'), { alias: 'Biel', days: { [T]: 50 }, total: 50, at: serverTimestamp() })));
await check('més de 9999999 punts, no', assertFails(publish(biel, 'biel', T, 10000000, { alias: 'Biel', days: { [T]: 10000000 }, total: 10000000 })));
await check('claus de més, no', assertFails(publish(biel, 'biel', T, 50, { alias: 'Biel', days: { [T]: 50 }, total: 50 }, { moves: 3 })));
await check('per un altre compte, no', assertFails(publish(biel, 'anna2', T, 50, { alias: 'Biel', days: { [T]: 50 }, total: 50 })));

// Una setmana amb un dia d'abans (si avui no és dilluns): s'hi afegeix avui.
if (dow > 0) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'remicrackdiaSetmana', M, 'jugadors', 'carla'), { alias: 'Carla', days: { [M]: 70 }, total: 70, at: new Date() });
  });
  const carla = env.authenticatedContext('carla').firestore();
  await check('esborrar un dia d\'abans, no', assertFails(publish(carla, 'carla', T, 40, { alias: 'Carla', days: { [T]: 40 }, total: 110 })));
  await check('canviar un dia d\'abans, no', assertFails(publish(carla, 'carla', T, 40, { alias: 'Carla', days: { [M]: 700, [T]: 40 }, total: 740 })));
  await check('afegir avui a la setmana', assertSucceeds(publish(carla, 'carla', T, 40, { alias: 'Carla', days: { [M]: 70, [T]: 40 }, total: 110 })));
}

const anon = env.unauthenticatedContext().firestore();
await check('tothom llegeix els 50 primers del dia', assertSucceeds(getDocs(query(collection(anon, 'remicrackdia', T, 'resultats'), orderBy('points', 'desc'), limit(50)))));
await check('i de la setmana', assertSucceeds(getDocs(query(collection(anon, 'remicrackdiaSetmana', M, 'jugadors'), orderBy('total', 'desc'), limit(50)))));
await check('sense límit, no', assertFails(getDocs(collection(anon, 'remicrackdia', T, 'resultats'))));
await check('el propi document, sí', assertSucceeds(getDoc(doc(anna, 'remicrackdia', T, 'resultats', 'anna'))));
await check('el d\'un altre, no', assertFails(getDoc(doc(biel, 'remicrackdia', T, 'resultats', 'anna'))));
// El RemiCodi continua igual.
await check('el RemiCodi continua acceptant un resultat vàlid', assertSucceeds(setDoc(doc(biel, 'remicodi', T, 'resultats', 'biel'), { alias: 'Biel', tries: 3, seconds: 60, score: 6 * 100000 - 60, at: serverTimestamp() })));
await env.cleanup();
console.log(`\n${ok} correctes, ${bad} errors`);
process.exit(bad ? 1 : 0);
