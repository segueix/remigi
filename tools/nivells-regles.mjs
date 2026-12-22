/**
 * Prova les regles de Firestore dels mapes (`nivells/{uid}`) amb l'emulador,
 * sense tocar producció. Es prepara com `tools/remicolles-regles.mjs`:
 *
 *     EMU_DIR=/tmp/emu /tmp/emu/node_modules/.bin/firebase emulators:exec --only firestore \
 *       --project remigi-proves "node tools/nivells-regles.mjs"
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(`${process.env.EMU_DIR ?? process.cwd()}/`);
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { doc, getDoc, setDoc, deleteDoc, collection, getDocs, limit, query, runTransaction, serverTimestamp } = require('firebase/firestore');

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

const anna = env.authenticatedContext('anna').firestore();
const biel = env.authenticatedContext('biel').firestore();
const anon = env.unauthenticatedContext().firestore();
const ref = (db, uid = 'anna') => doc(db, 'nivells', uid);
/** Com l'app: només hi va el que ha avançat. */
const push = (db, reached, uid = 'anna') => setDoc(ref(db, uid), { reached, at: serverTimestamp() }, { merge: true });

await check('un compte sense document el pot llegir (és buit)', assertSucceeds(getDoc(ref(anna))));
await check('la primera pujada', assertSucceeds(push(anna, { remivent: 12 })));
await check('un altre joc s’hi afegeix', assertSucceeds(push(anna, { remipinya: 3 })));
await check('i conserva el que ja hi havia', (async () => {
  const { reached } = (await getDoc(ref(anna))).data();
  if (reached.remivent !== 12 || reached.remipinya !== 3) throw new Error(JSON.stringify(reached));
})());
await check('dos dispositius alhora: es queda el nivell més alt', (async () => {
  // Com `submitLevels`: es torna a llegir el document abans d'escriure-hi.
  const raise = (level) => runTransaction(anna, async (tx) => {
    const saved = (await tx.get(ref(anna))).data().reached;
    if (!(saved.remivent >= level)) tx.set(ref(anna), { reached: { remivent: level }, at: serverTimestamp() }, { merge: true });
  });
  await Promise.all([raise(15), raise(14), raise(13)]);
  const { reached } = (await getDoc(ref(anna))).data();
  if (reached.remivent !== 15 || reached.remipinya !== 3) throw new Error(JSON.stringify(reached));
})());
await check('un joc que encara no existeix també hi cap', assertSucceeds(push(anna, { jocfutur: 1 })));
await check('un altre compte no el llegeix', assertFails(getDoc(ref(biel))));
await check('sense compte tampoc', assertFails(getDoc(ref(anon))));
await check('ningú no pot fer la llista de jugadors', assertFails(getDocs(query(collection(anna, 'nivells'), limit(5)))));
await check('un altre compte no hi escriu', assertFails(push(biel, { remivent: 1 })));
await check('sense compte no s’hi escriu', assertFails(push(anon, { remivent: 1 })));
await check('un altre compte no l’esborra', assertFails(deleteDoc(ref(biel))));
await check('un camp de més, no', assertFails(setDoc(ref(biel, 'biel'), { reached: { remivent: 1 }, alias: 'Biel', at: serverTimestamp() })));
await check('una llista en lloc del mapa, no', assertFails(setDoc(ref(biel, 'biel'), { reached: [1], at: serverTimestamp() })));
await check('una hora que no és la del servidor, no', assertFails(setDoc(ref(biel, 'biel'), { reached: { remivent: 1 }, at: new Date() })));
const many = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => ['joc' + i, 1]));
await check('61 jocs, no', assertFails(push(biel, many(61), 'biel')));
await check('60 jocs, sí', assertSucceeds(push(biel, many(60), 'biel')));
await check('el propi jugador el pot esborrar', assertSucceeds(deleteDoc(ref(anna))));

await env.cleanup();
console.log(`\n${ok} superades, ${bad} fallades`);
process.exit(bad ? 1 : 0);
