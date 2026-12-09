/**
 * Analitza historials de partides del RemiCrack descarregats des del joc
 * («Com es juga» › Configuració › Diagnòstic › Descarrega historial de
 * partides). No envia res enlloc: llegeix els fitxers i escriu un resum.
 *
 *   npx tsx tools/analitza-historial.ts remicrack-historial-*.json
 *
 * Ajunta diversos fitxers (de diversos aparells o dies) sense repetir
 * partides i separa els resultats per assistència (pista automàtica
 * activada o no) i per versió del joc. Mostra: el temps de decisió (mediana
 * i percentil 90), els intents que no valien, l'ús de les pistes, les
 * jugades senzilles que hi havia, els punts directes i de cascada, i els
 * resultats per forma i per grau de dificultat.
 */
import { readFileSync } from 'node:fs';
import type { ActionRecord, GameRecord, HistoryFile } from '../apps/web/src/remicrack/historial';

const files = process.argv.slice(2);
if (!files.length) {
  console.error('Ús: npx tsx tools/analitza-historial.ts historial.json [altres.json…]');
  process.exit(1);
}

const games = new Map<string, GameRecord>();
for (const file of files) {
  const data = JSON.parse(readFileSync(file, 'utf8')) as HistoryFile;
  if (data.joc !== 'RemiCrack' || !Array.isArray(data.partides)) {
    console.error(`${file}: no és un historial del RemiCrack`);
    continue;
  }
  if (data.versio !== 1) console.error(`${file}: format ${data.versio}, aquest analitzador és per al 1 (es prova igualment)`);
  // Si una partida surt en dos fitxers, es queda la que té més accions (la més nova).
  for (const g of data.partides) if ((games.get(g.id)?.accions.length ?? -1) < g.accions.length) games.set(g.id, g);
}
const all = [...games.values()].sort((a, b) => a.inici.localeCompare(b.inici));

/* ---------- Ajudes ---------- */

const pct = (n: number, d: number) => (d ? `${((n / d) * 100).toFixed(0)}%` : '–');
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
function quantile(xs: number[], q: number): number {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
}
const secs = (ms: number) => (Number.isFinite(ms) ? `${(ms / 1000).toFixed(1)} s` : '–');
const num = (n: number, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '–');
function groupBy<T>(xs: T[], key: (x: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const x of xs) {
    const k = key(x);
    out.set(k, [...(out.get(k) ?? []), x]);
  }
  return new Map([...out].sort(([a], [b]) => a.localeCompare(b, 'ca', { numeric: true })));
}
function table(head: string[], rows: (string | number)[][]): void {
  const cells = [head, ...rows.map((r) => r.map(String))];
  const widths = head.map((_, i) => Math.max(...cells.map((r) => r[i]!.length)));
  for (const [i, r] of cells.entries()) {
    console.log(r.map((c, j) => (j === 0 ? c.padEnd(widths[j]!) : c.padStart(widths[j]!))).join('  '));
    if (i === 0) console.log(widths.map((w) => '─'.repeat(w)).join('  '));
  }
}

const finished = (g: GameRecord) => g.estat === 'guanyada' || g.estat === 'perduda';
const moves = (g: GameRecord) => g.accions.filter((a) => a.tipus === 'jugada');
const ofType = (g: GameRecord, t: ActionRecord['tipus']) => g.accions.filter((a) => a.tipus === t);
/** Assistència: activada, desactivada o canviada a mitja partida. */
const assistance = (g: GameRecord) => (g.assistenciaCanviada ? 'canviada' : g.assistencia ? 'pista auto sí' : 'pista auto no');
const version = (g: GameRecord) => `${g.versio.publicacio} · regles ${g.versio.regles} · gen ${g.versio.generador}`;
const gradeBand = (g: GameRecord) => {
  const lo = Math.floor(g.grau / 6) * 6;
  return `grau ${String(lo).padStart(2)}–${lo + 6}`;
};

/* ---------- Informe ---------- */

console.log(`Historial del RemiCrack: ${all.length} partides de ${files.length} fitxer(s)`);
if (!all.length) process.exit(0);
console.log(`Des de ${all[0]!.inici} fins a ${all.at(-1)!.inici}`);
const states = groupBy(all, (g) => g.estat);
console.log(`Estat: ${[...states].map(([k, v]) => `${k} ${v.length}`).join(' · ')}`);
console.log('Recorda: són poques partides i d’un sol jugador o pocs; mira-ho com a indici, no com a prova.\n');

function block(title: string, split: (g: GameRecord) => string): void {
  console.log(`## ${title}\n`);
  const rows: (string | number)[][] = [];
  for (const [k, gs] of groupBy(all, split)) {
    const ms = gs.flatMap((g) => moves(g).map((a) => a.decisioMs ?? NaN)).filter(Number.isFinite);
    const nMoves = gs.reduce((n, g) => n + moves(g).length, 0);
    const invalid = gs.reduce((n, g) => n + ofType(g, 'invalida').length, 0);
    const auto1 = gs.reduce((n, g) => n + ofType(g, 'pista-auto').filter((a) => a.fase === 1).length, 0);
    const auto2 = gs.reduce((n, g) => n + ofType(g, 'pista-auto').filter((a) => a.fase === 2).length, 0);
    const manual = gs.reduce((n, g) => n + ofType(g, 'pista').length, 0);
    const done = gs.filter(finished);
    const won = done.filter((g) => g.estat === 'guanyada');
    const stars = [1, 2, 3].map((s) => won.filter((g) => g.resultat?.estrelles === s).length);
    rows.push([
      k,
      gs.length,
      `${won.length}/${done.length}`,
      stars.join('/'),
      gs.filter((g) => g.estat === 'abandonada').length,
      secs(quantile(ms, 0.5)),
      secs(quantile(ms, 0.9)),
      num(invalid / Math.max(1, nMoves), 2),
      num(auto1 / Math.max(1, gs.length)),
      num(auto2 / Math.max(1, gs.length)),
      num(manual / Math.max(1, gs.length)),
    ]);
  }
  table(['', 'partides', 'guanyades', '1★/2★/3★', 'abandon.', 'decisió p50', 'p90', 'invàl./jug.', 'auto1/part.', 'auto2/part.', 'pistes/part.'], rows);
  console.log();
}

block('Per assistència', assistance);
block('Per versió', version);
block('Per forma', (g) => g.forma);
block('Per grau de dificultat (en començar)', gradeBand);
block('Per objectiu del nivell', (g) => g.objectiu?.tipus ?? 'punts');

console.log('## Les jugades\n');
const allMoves = all.flatMap(moves);
const withAvail = allMoves.filter((a) => a.disponibles);
const noSimple = withAvail.filter((a) => a.disponibles!.senzilles === 0).length;
const oneSimple = withAvail.filter((a) => a.disponibles!.senzilles === 1).length;
const direct = allMoves.reduce((n, a) => n + (a.punts?.directes ?? 0), 0);
const cascade = allMoves.reduce((n, a) => n + (a.punts?.cascades ?? 0), 0);
const doubles = allMoves.filter((a) => (a.punts?.linies ?? 0) >= 2).length;
console.log(`Jugades: ${allMoves.length} · amb dues línies o més d’entrada: ${pct(doubles, allMoves.length)}`);
console.log(
  `Jugades senzilles a la vista en decidir: mitjana ${num(mean(withAvail.map((a) => a.disponibles!.senzilles)))} · cap ${pct(noSimple, withAvail.length)} · només una ${pct(oneSimple, withAvail.length)}`,
);
console.log(`Punts: directes ${pct(direct, direct + cascade)} · de cascades ${pct(cascade, direct + cascade)}`);
// La pista automàtica: quantes jugades es fan amb la pista a la vista i quantes segueixen la jugada que marcava.
let afterAuto = 0;
let followed = 0;
for (const g of all) {
  let hint: ActionRecord | null = null;
  for (const a of g.accions) {
    if (a.tipus === 'pista-auto') hint = a;
    else if (a.tipus === 'jugada') {
      if (hint && (a.pistaAuto ?? 0) > 0) {
        afterAuto++;
        const same = (x?: number[], y?: number[]) => x && y && x[0] === y[0] && x[1] === y[1];
        if ((same(a.a, hint.a) && same(a.b, hint.b)) || (same(a.a, hint.b) && same(a.b, hint.a))) followed++;
      }
      hint = null;
    }
  }
}
console.log(`Jugades fetes amb la pista automàtica a la vista: ${pct(afterAuto, allMoves.length)} · d’aquestes, la que marcava: ${pct(followed, afterAuto)}`);
const adaptive = all.filter((g) => g.accions.some((a) => a.ajuda)).length;
console.log(`Partides on l’ajuda adaptativa de les peces noves ha pujat: ${adaptive} de ${all.length}`);
const gen = all.filter((g) => g.generador);
const short = gen.reduce((n, g) => n + (g.generador!.taulersCurts ?? 0), 0);
const boards = gen.reduce((n, g) => n + (g.generador!.taulers ?? 0), 0);
const refills = gen.reduce((n, g) => n + (g.generador!.recarregues ?? 0), 0);
const refillsShort = gen.reduce((n, g) => n + (g.generador!.recarreguesCurtes ?? 0), 0);
console.log(
  `Generador sense les jugades senzilles que volia: taulers ${short} de ${boards} · peces noves ${refillsShort} de ${refills}`,
);
const ratio = all
  .filter(finished)
  .map((g) => (g.resultat ? g.resultat.punts / g.parametres.objectiu : NaN))
  .filter(Number.isFinite);
console.log(`Punts finals / objectiu (partides acabades): mediana ${num(quantile(ratio, 0.5), 2)} · p10 ${num(quantile(ratio, 0.1), 2)} · p90 ${num(quantile(ratio, 0.9), 2)}`);
// Els nivells amb objectiu del Remigi: quina part de l'objectiu es fa (1 = just complert).
const goalRatio = all
  .filter((g) => finished(g) && g.objectiu && g.resultat?.objectiuFet !== undefined)
  .map((g) => g.resultat!.objectiuFet! / g.objectiu!.quantitat);
if (goalRatio.length)
  console.log(
    `Objectiu fet / demanat (nivells amb objectiu): mediana ${num(quantile(goalRatio, 0.5), 2)} · p10 ${num(quantile(goalRatio, 0.1), 2)} · p90 ${num(quantile(goalRatio, 0.9), 2)} · no complert ${pct(goalRatio.filter((r) => r < 1).length, goalRatio.length)}`,
  );
const early = all.filter((g) => g.estat === 'guanyada' && (g.resultat?.movimentsSobrants ?? 0) > 0).length;
console.log(`Acabades abans d’hora amb ★★★: ${pct(early, all.filter(finished).length)}`);
