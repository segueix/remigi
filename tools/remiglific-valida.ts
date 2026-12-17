/**
 * El validador del catàleg del RemiGlífic, fora del navegador:
 *
 *   npm run remiglific:valida                      # el catàleg del joc
 *   npm run remiglific:valida -- camí/al/fitxer.json
 *
 * Comprova la versió d'una jugada o, si es passa el catàleg original,
 * la sèrie de tres jugades amb robots.
 *
 * Si alguna cosa falla, diu el registre i el pas i acaba amb el codi 1.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CatalogError, parseCatalog } from '../apps/web/src/remiglific/cataleg';
import { createSolver } from '../apps/web/src/remiglific/solver';
import { canonicalKey, verifyGame } from '../apps/web/src/remiglific/verificacio';

const DEFAULT = fileURLToPath(new URL('../apps/web/src/remiglific/cataleg/RemiGlific-v2.json', import.meta.url));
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
let humanTurns = 0;
let robotSteps = 0;
let pairs = 0;
let simpleAdds = 0;
const problems: string[] = [];
const seen = new Map<string, number>();

for (const game of catalog.games) {
  const check = verifyGame(game, solver);
  humanTurns += check.turns.length;
  robotSteps += check.robotSteps;
  simpleAdds += check.robotSimpleAdds;
  for (const turn of check.turns) pairs += turn.pairsExamined;
  for (const problem of check.problems) problems.push(`Registre ${game.id}, ${problem}`);
  const key = canonicalKey(game);
  const twin = seen.get(key);
  if (twin !== undefined) problems.push(`Registre ${game.id}: és el mateix problema que el ${twin} (colors intercanviats o numeració invertida)`);
  else seen.set(key, game.id);
}

const n = catalog.games.length;
const seconds = ((performance.now() - started) / 1000).toFixed(1);
console.log(`Catàleg: ${path}`);
console.log(`Versió ${catalog.version} · ${n} partides`);
const single = catalog.version === 2;
console.log(`Torns humans: ${humanTurns} · Parelles examinades: ${pairs}`);
if (!single) console.log(`Intervencions simples dels robots: ${simpleAdds} de ${robotSteps}`);
console.log(`Conjunts resolts pel cercador: ${solver.cacheSize.toLocaleString('ca')} · ${seconds} s`);
if (humanTurns !== (single ? 1 : 3) * n || robotSteps !== (single ? 0 : 4) * n || pairs !== (single ? 6 : 22) * n) {
  problems.push('Els recomptes globals no quadren.');
}
if (problems.length > 0) {
  console.error(`\n✗ ${problems.length} problemes:`);
  for (const problem of problems.slice(0, 50)) console.error(`  - ${problem}`);
  if (problems.length > 50) console.error(`  … i ${problems.length - 50} més`);
  process.exit(1);
}
console.log('\n✓ Totes les partides superen les comprovacions.');
