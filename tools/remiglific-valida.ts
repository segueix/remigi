/**
 * El validador del catàleg del RemiGlífic, fora del navegador:
 *
 *   npm run remiglific:valida                      # el catàleg del joc
 *   npm run remiglific:valida -- camí/al/fitxer.json
 *
 * Llegeix el JSON, reconstrueix els vuit estats de cada partida i, amb el
 * cercador exacte, prova totes les parelles de cada torn humà (15 + 6 + 1 per
 * partida): n'hi ha d'haver una de sola i ha de ser la del catàleg. També
 * comprova que es conserven les 32 fitxes, que cada robot juga només les
 * seves, que el final és 30, 0, 1, 1, i que no hi ha dues partides que siguin
 * el mateix problema amb els colors intercanviats o la numeració invertida.
 * Des de la versió 2, també que el jugador no pugui baixar mai tres fitxes o
 * més (ni una combinació del faristol ni cap grup de tres o més que entri a
 * la taula).
 *
 * Si alguna cosa falla, diu el registre i el pas i acaba amb el codi 1.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CatalogError, parseCatalog } from '../apps/web/src/remiglific/cataleg';
import { createSolver } from '../apps/web/src/remiglific/solver';
import { STRICT_RACK_FROM_VERSION, canonicalKey, verifyGame } from '../apps/web/src/remiglific/verificacio';

const DEFAULT = fileURLToPath(new URL('../apps/web/src/remiglific/cataleg/RemiGlific-365.json', import.meta.url));
const path = process.argv.slice(2).find((arg) => !arg.startsWith('--')) ?? DEFAULT;

const started = performance.now();
let raw: unknown;
try {
  raw = JSON.parse(readFileSync(path, 'utf8'));
} catch (error) {
  console.error(`✗ No es pot llegir ${path}: ${(error as Error).message}`);
  process.exit(1);
}

let catalog: ReturnType<typeof parseCatalog>;
try {
  catalog = parseCatalog(raw);
} catch (error) {
  if (error instanceof CatalogError) {
    console.error(`✗ Catàleg corrupte. ${error.message}`);
    process.exit(1);
  }
  throw error;
}

const solver = createSolver();
const strictRack = catalog.version >= STRICT_RACK_FROM_VERSION;
let humanTurns = 0;
let robotSteps = 0;
let pairs = 0;
let simpleAdds = 0;
const problems: string[] = [];
const seen = new Map<string, number>();
const turnPairs = [0, 0, 0];

for (const game of catalog.games) {
  const check = verifyGame(game, solver, { strictRack });
  humanTurns += check.turns.length;
  robotSteps += check.robotSteps;
  simpleAdds += check.robotSimpleAdds;
  check.turns.forEach((turn, i) => {
    pairs += turn.pairsExamined;
    turnPairs[i] += turn.pairsExamined;
  });
  for (const problem of check.problems) problems.push(`Registre ${game.id}, ${problem}`);
  const key = canonicalKey(game);
  const twin = seen.get(key);
  if (twin !== undefined) problems.push(`Registre ${game.id}: és el mateix problema que el ${twin} (colors intercanviats o numeració invertida)`);
  else seen.set(key, game.id);
}

const n = catalog.games.length;
const seconds = ((performance.now() - started) / 1000).toFixed(1);
console.log(`Catàleg: ${path}`);
console.log(`Versió ${catalog.version} · ${n} partides${strictRack ? ' · mai més de dues fitxes per torn' : ''}`);
console.log(`Torns humans: ${humanTurns.toLocaleString('ca')} (esperats ${(3 * n).toLocaleString('ca')})`);
console.log(`Intervencions automàtiques: ${robotSteps.toLocaleString('ca')} (esperades ${(4 * n).toLocaleString('ca')})`);
console.log(`Parelles examinades: ${pairs.toLocaleString('ca')} (${turnPairs.join(' + ')}; esperades ${(22 * n).toLocaleString('ca')})`);
console.log(`Intervencions dels robots que només allarguen una combinació: ${simpleAdds} de ${robotSteps}`);
console.log(`Conjunts resolts pel cercador: ${solver.cacheSize.toLocaleString('ca')} · ${seconds} s`);

if (humanTurns !== 3 * n || robotSteps !== 4 * n || pairs !== 22 * n) problems.push('Els recomptes globals no quadren.');
if (problems.length > 0) {
  console.error(`\n✗ ${problems.length} problemes:`);
  for (const problem of problems.slice(0, 50)) console.error(`  - ${problem}`);
  if (problems.length > 50) console.error(`  … i ${problems.length - 50} més`);
  process.exit(1);
}
console.log('\n✓ Totes les partides superen les comprovacions.');
