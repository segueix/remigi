/**
 * Uneix fragments del generador del RemiGlífic en un sol catàleg, fora del navegador:
 *
 *   npm run remiglific:uneix -- --partides 365 --sortida camí/RemiGlific-v2.json f1.json f2.json …
 *
 * Generar 365 partides amb un sol procés pot tardar hores. Es poden generar
 * fragments en paral·lel (un procés per fragment, cadascun amb una llavor
 * diferent) i unir-los aquí: es prenen les partides en l'ordre dels fitxers,
 * es descarten les que repeteixen un problema d'un fragment anterior (colors
 * intercanviats o numeració invertida), es renumeren de l'1 en endavant i es
 * talla a `--partides`. Tots els fragments han de tenir la mateixa versió.
 * Amb els mateixos fragments surt sempre el mateix fitxer.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseCatalog, type CatalogFile, type CatalogRecord } from '../apps/web/src/remiglific/cataleg';
import { canonicalKey } from '../apps/web/src/remiglific/verificacio';

const args = process.argv.slice(2);
const option = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const count = Number(option('partides') ?? 365);
const out = option('sortida');
const files = args.filter((arg, i) => !arg.startsWith('--') && !args[i - 1]?.startsWith('--'));
if (!out || files.length === 0 || !Number.isInteger(count) || count < 1) {
  console.error('Ús: npm run remiglific:uneix -- --partides N --sortida catàleg.json fragment1.json fragment2.json …');
  process.exit(1);
}

let version: number | null = null;
const keys = new Set<string>();
const games: CatalogRecord[] = [];
let repeated = 0;
for (const file of files) {
  const raw = JSON.parse(readFileSync(file, 'utf8')) as CatalogFile;
  const parsed = parseCatalog(raw);
  if (version !== null && parsed.version !== version) {
    console.error(`✗ ${file} és de la versió ${parsed.version} i els anteriors de la ${version}`);
    process.exit(1);
  }
  version = parsed.version;
  parsed.games.forEach((game, i) => {
    const key = canonicalKey(game);
    if (keys.has(key)) {
      repeated++;
      return;
    }
    keys.add(key);
    games.push({ ...raw.games[i], id: games.length + 1 });
  });
}
if (games.length < count) {
  console.error(`✗ Només hi ha ${games.length} partides diferents (${repeated} repetides) i se'n demanen ${count}: genera un fragment més.`);
  process.exit(1);
}
const json = `{"version":${version},"games":[\n${games.slice(0, count).map((g) => JSON.stringify(g)).join(',\n')}\n]}\n`;
writeFileSync(out, json);
console.error(`✓ ${count} partides a ${out} (${repeated} repetides descartades). Comprova-les amb: npm run remiglific:valida -- ${out}`);
