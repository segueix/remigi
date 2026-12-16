/**
 * Prova les regles de Firestore del RemiCodi amb l'emulador, sense tocar
 * producció: els reptes de 10 fitxes (sense camp `rules`) i els de 15
 * (`rules: 3`, a partir del dia d'activació). Cal Java i, en una carpeta a part
 * (no al projecte), firebase-tools, @firebase/rules-unit-testing i firebase:
 *
 *     mkdir /tmp/emu && (cd /tmp/emu && npm init -y && npm i firebase-tools@15 @firebase/rules-unit-testing firebase)
 *     EMU_DIR=/tmp/emu /tmp/emu/node_modules/.bin/firebase emulators:exec --only firestore \
 *       --project remigi-proves "node tools/remicodi-regles.mjs"
 *
 * Les regles depenen del dia d'avui (hora de Barcelona). Per provar els dos
 * casos el mateix dia, es carreguen dues vegades: tal com són (avui és abans
 * de l'activació) i amb la data d'activació canviada per la d'avui.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(`${process.env.EMU_DIR ?? process.cwd()}/`);
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { doc, setDoc, serverTimestamp } = require('firebase/firestore');

const bcn = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const T = bcn(new Date()).replaceAll('-', '');
const ACTIVATION = '20270101';
console.log('avui', T, 'activació', ACTIVATION);

const original = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
if (!original.includes(`day >= '${ACTIVATION}'`)) throw new Error('No trobo la data d’activació a firestore.rules');
const score = (tries, seconds) => (9 - tries) * 100000 - seconds;
const entry = (extra = {}) => ({ alias: 'Anna', tries: 4, seconds: 102, score: score(4, 102), at: serverTimestamp(), ...extra });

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

async function suite(label, rules, run) {
  const env = await initializeTestEnvironment({ projectId: 'remigi-proves', firestore: { rules, host: '127.0.0.1', port: 8089 } });
  await env.clearFirestore();
  console.log(`\n${label}`);
  await run(env);
  await env.cleanup();
}

const ref = (env, uid) => doc(env.authenticatedContext(uid).firestore(), 'remicodi', T, 'resultats', uid);

// 1. Les regles tal com són: avui encara és un dia de 10 fitxes.
if (T < ACTIVATION) {
  await suite('Abans de l’activació (10 fitxes)', original, async (env) => {
    await check('document de 10 fitxes, sí', assertSucceeds(setDoc(ref(env, 'anna'), entry())));
    await check('amb rules: 3, no (no és un dia de 15)', assertFails(setDoc(ref(env, 'biel'), entry({ rules: 3 }))));
    await check('9 intents, no', assertFails(setDoc(ref(env, 'carla'), entry({ tries: 9, score: score(9, 102) }))));
  });
}

// 2. Amb la data d'activació a avui: un dia de 15 fitxes.
await suite('Dia de 15 fitxes', original.replace(`day >= '${ACTIVATION}'`, `day >= '${T}'`), async (env) => {
  await check('document amb rules: 3, sí', assertSucceeds(setDoc(ref(env, 'anna'), entry({ rules: 3 }))));
  await check('sense rules (una app de 10 fitxes sense actualitzar), no', assertFails(setDoc(ref(env, 'biel'), entry())));
  await check('rules: 2, no', assertFails(setDoc(ref(env, 'carla'), entry({ rules: 2 }))));
  await check('rules: 3 amb un índex que no quadra, no', assertFails(setDoc(ref(env, 'dani'), entry({ rules: 3, score: 1 }))));
  await check('rules: 3 amb una clau de més, no', assertFails(setDoc(ref(env, 'eva'), entry({ rules: 3, secret: [0, 1, 2, 3] }))));
  await check('no es pot sobreescriure', assertFails(setDoc(ref(env, 'anna'), entry({ rules: 3, tries: 1, score: score(1, 102) }))));
});

console.log(`\n${ok} superades, ${bad} fallades`);
process.exit(bad ? 1 : 0);
