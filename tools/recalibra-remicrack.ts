/**
 * Recalibra el RemiCrack amb els jugadors automàtics i escriu el resultat a
 * `apps/web/src/remicrack/calibrat.ts` (i l'informe a
 * `docs/REMICRACK-CALIBRATGE.md`). No cal demanar-ho: el workflow
 * `desplega.yml` ho fa sol un cop al dia si el motor del joc ha canviat (les
 * regles, les formes, els elements o les caselles especials); les fusions
 * publiquen de seguida amb els valors que hi ha.
 *
 *     npm run recalibra            (des de l'arrel; fa servir tots els nuclis)
 *     RC_PROCESSOS=2 npm run recalibra
 *
 * Mesura, amb els dos jugadors automàtics (`calibratge.ts`: a l'atzar i el que
 * tria la jugada que esborra més línies):
 * - `botMean`: la mitjana de punts del de l'atzar en 20 moviments al quadrat
 *   de 9×9 de referència, per a cada ajuda de les peces noves;
 * - `familyFactor`: la mediana de cada forma (els dos jugadors, sense ajuda)
 *   en vegades la del 9×9, arrodonida a 0,05;
 * - `targetEffect`: cada element sol (també els de Nadal, la neu i el glaç),
 *   al quadrat i al grau 12: la mediana en vegades la del nivell sense
 *   elements, esmorteïda (relació^0,85 si fa baixar els punts i ^0,5 si els
 *   fa pujar, arrodonida a 0,05; entre 0,96 i 1,06, 1);
 * - `numbersFactor`: els nivells Supercrack, per mida de tauler (petit, mitjà,
 *   gran) i fitxes de l'1 a N (de 4 fins al màxim de la mida): la mitjana de
 *   tres, dues i dues formes de la mida en vegades la de l'1 al 3, arrodonida
 *   a 0,05 (clau `petit4`, `mitja5`, `gran6`…).
 * Les llavors són fixes: amb el mateix codi, surt el mateix. Si els números no
 * canvien, el fitxer no es toca.
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gameReport, type Player } from '../apps/web/src/remicrack/calibratge';
import { levelParams } from '../apps/web/src/remicrack/dificultat';
import { ELEMENTS, type ElementId } from '../apps/web/src/remicrack/elements';
import { SHAPE_ORDER, SIZE_MAX_NUMBERS, familyLayout, legacyLayout, levelLayout, type BoardSize, type Family } from '../apps/web/src/remicrack/nivells';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const OUT = join(root, 'apps/web/src/remicrack/calibrat.ts');
const REPORT = join(root, 'docs/REMICRACK-CALIBRATGE.md');

const HELPS = [0, 0.05, 0.1, 0.15] as const;
const PLAYERS: Player[] = ['atzar', 'linies'];
/** Partides per mesura: les dels objectius i les formes, i les de cada element. */
const GAMES = 60;
const ELEMENT_GAMES = 30;
const ELEMENT_STEP = 12;
/** Els rangs dels nivells molt difícils i les formes amples on es mesuren. */
/** Les formes que es mesuren per a cada mida de tauler dels nivells Supercrack. */
const SIZE_SHAPES: Record<BoardSize, readonly Family[]> = { petit: ['rombe', 'ziga', 'escala'], mitja: ['cercle', 'piramide'], gran: ['quadrat', 'octagon'] };
const SIZES = Object.keys(SIZE_SHAPES) as BoardSize[];
const numbersOf = (size: BoardSize) => Array.from({ length: SIZE_MAX_NUMBERS[size] - 2 }, (_, i) => 3 + i);

interface Job {
  id: string;
  games: number;
  run: () => { median: number; mean: number };
}

function jobs(): Job[] {
  const list: Job[] = [];
  const legacy = legacyLayout(1);
  for (const help of HELPS)
    for (const player of PLAYERS)
      list.push({
        id: `bot|${help}|${player}`,
        games: GAMES,
        run: () => gameReport({ mask: legacy.mask, numbers: legacy.numbers }, player, 1e9, help, 20, GAMES, 1),
      });
  SHAPE_ORDER.forEach((family, i) => {
    const l = familyLayout(family, i + 1);
    for (const player of PLAYERS)
      list.push({
        id: `forma|${family}|${player}`,
        games: GAMES,
        run: () => gameReport({ mask: l.mask, numbers: l.numbers }, player, 1e9, 0, 20, GAMES, i + 1),
      });
  });
  for (const size of SIZES)
    for (const n of numbersOf(size))
      SIZE_SHAPES[size].forEach((family, i) => {
        const l = familyLayout(family, i + 1);
        for (const player of PLAYERS)
          list.push({
            id: `nombres|${n}|${family}|${player}`,
            games: ELEMENT_GAMES,
            run: () => gameReport({ mask: l.mask, numbers: n }, player, 1e9, 0.1, 20, ELEMENT_GAMES, i + 1),
          });
      });
  const square = levelLayout(1);
  const p = levelParams(ELEMENT_STEP, 0, square.family);
  const ids: (ElementId | '')[] = ['', ...(Object.keys(ELEMENTS) as ElementId[])];
  for (const id of ids)
    for (const player of PLAYERS)
      list.push({
        id: `element|${id}|${player}`,
        games: ELEMENT_GAMES,
        run: () =>
          gameReport({ mask: square.mask, numbers: square.numbers, elements: id ? [id] : [] }, player, p.target, p.help, p.moves, ELEMENT_GAMES, 7),
      });
  return list;
}

/** Un tros de la feina (en un procés fill): escriu els resultats en JSON. */
function worker(part: number, parts: number) {
  const out: Record<string, { median: number; mean: number }> = {};
  jobs().forEach((job, i) => {
    if (i % parts !== part) return;
    const r = job.run();
    out[job.id] = { median: r.median, mean: r.mean };
  });
  process.stdout.write(JSON.stringify(out));
}

function runParts(parts: number): Promise<Record<string, { median: number; mean: number }>> {
  const tsx = join(root, 'node_modules/.bin/tsx');
  const self = fileURLToPath(import.meta.url);
  return Promise.all(
    Array.from({ length: parts }, (_, part) =>
      new Promise<Record<string, { median: number; mean: number }>>((resolve, reject) => {
        const child = spawn(tsx, [self, '--tros', `${part}/${parts}`], { stdio: ['ignore', 'pipe', 'inherit'] });
        let text = '';
        child.stdout.on('data', (d) => (text += d));
        child.on('exit', (code) => (code === 0 ? resolve(JSON.parse(text)) : reject(new Error(`tros ${part}: sortida ${code}`))));
      }),
    ),
  ).then((all) => Object.assign({}, ...all));
}

const round05 = (x: number) => Math.round(x * 20) / 20;
const round100 = (x: number) => Math.round(x / 100) * 100;
const fmt = (n: number) => Math.round(n).toLocaleString('ca');
const dec = (n: number, d = 2) => n.toFixed(d).replace('.', ',');

export interface Calibrat {
  botMean: [number, number][];
  familyFactor: Record<string, number>;
  targetEffect: Record<string, number>;
  numbersFactor: Record<string, number>;
}

function compute(r: Record<string, { median: number; mean: number }>) {
  const get = (id: string) => {
    const v = r[id];
    if (!v) throw new Error(`falta la mesura ${id}`);
    return v;
  };
  // La mitjana del de l'atzar, que no baixi mai en pujar l'ajuda.
  let last = 0;
  const botMean = HELPS.map((h) => {
    last = Math.max(last, round100(get(`bot|${h}|atzar`).mean));
    return [h, last] as [number, number];
  });
  const ref = get('bot|0|atzar').median + get('bot|0|linies').median;
  const familyFactor: Record<string, number> = {};
  const familyRows: string[] = [];
  for (const family of SHAPE_ORDER) {
    const a = get(`forma|${family}|atzar`).median;
    const l = get(`forma|${family}|linies`).median;
    familyFactor[family] = Math.max(0.05, round05((a + l) / ref));
    familyRows.push(`| ${family} | ${fmt(a)} | ${fmt(l)} | ${dec(familyFactor[family]!)} |`);
  }
  const base = (get('element||atzar').median + get('element||linies').median) / 2;
  const targetEffect: Record<string, number> = {};
  const elementRows: string[] = [];
  for (const id of Object.keys(ELEMENTS) as ElementId[]) {
    const med = (get(`element|${id}|atzar`).median + get(`element|${id}|linies`).median) / 2;
    const rel = med / base;
    // Les peces que ajuden (rel > 1), més esmorteïdes: es mesuren al quadrat i a les formes estretes ajuden
    // menys (al marc, amb el comodí i la clepsidra, ni el jugador hàbil arribava a l'objectiu).
    targetEffect[id] = rel >= 0.96 && rel <= 1.06 ? 1 : Math.max(0.05, round05(rel ** (rel > 1 ? 0.5 : 0.85)));
    elementRows.push(`| ${id} | ${fmt(med)} | ${dec(rel)} | ${dec(targetEffect[id]!)} |`);
  }
  const numbersSum = (size: BoardSize, n: number) =>
    SIZE_SHAPES[size].reduce((sum, f) => sum + get(`nombres|${n}|${f}|atzar`).mean + get(`nombres|${n}|${f}|linies`).mean, 0);
  const numbersFactor: Record<string, number> = {};
  const numberRows: string[] = [];
  for (const size of SIZES)
    for (const n of numbersOf(size).slice(1)) {
      const rel = numbersSum(size, n) / numbersSum(size, 3);
      numbersFactor[`${size}${n}`] = Math.max(0.05, round05(rel));
      numberRows.push(`| ${size} (${SIZE_SHAPES[size].join(', ')}) | 1–${n} | ${dec(rel)} | ${dec(numbersFactor[`${size}${n}`]!)} |`);
    }
  const report = [
    '# RemiCrack: calibratge automàtic',
    '',
    'Fitxer generat per `tools/recalibra-remicrack.ts` (`npm run recalibra`), que el workflow',
    '`desplega.yml` executa cada dia si el motor del joc ha canviat. No l’editis a mà.',
    'Els valors són a `apps/web/src/remicrack/calibrat.ts`; el mètode, a `docs/REMICRACK.md`.',
    '',
    `## Objectiu de referència (quadrat de 9×9, 20 moviments, ${GAMES} partides)`,
    '',
    '| Ajuda | Atzar: mitjana | Atzar: mediana | Hàbil: mitjana | Hàbil: mediana | `botMean` |',
    '|---|---|---|---|---|---|',
    ...HELPS.map(
      (h, i) =>
        `| ${dec(h * 100, 0)} % | ${fmt(get(`bot|${h}|atzar`).mean)} | ${fmt(get(`bot|${h}|atzar`).median)} | ${fmt(get(`bot|${h}|linies`).mean)} | ${fmt(get(`bot|${h}|linies`).median)} | ${fmt(botMean[i]![1])} |`,
    ),
    '',
    `## Formes (sense ajuda, ${GAMES} partides per jugador; referència ${fmt(ref / 2)})`,
    '',
    '| Forma | Atzar: mediana | Hàbil: mediana | `familyFactor` |',
    '|---|---|---|---|',
    ...familyRows,
    '',
    `## Elements (quadrat, grau ${ELEMENT_STEP}, ${ELEMENT_GAMES} partides per jugador; sense elements ${fmt(base)})`,
    '',
    '| Element | Mediana | Relació | `targetEffect` |',
    '|---|---|---|---|',
    ...elementRows,
    '',
    `## Més números (nivells Supercrack, per mida de tauler; ajuda del 10 %, ${ELEMENT_GAMES} partides per jugador)`,
    '',
    '| Mida | Fitxes | Punts, en vegades l’1–3 | `numbersFactor` |',
    '|---|---|---|---|',
    ...numberRows,
    '',
  ].join('\n');
  return { data: { botMean, familyFactor, targetEffect, numbersFactor } satisfies Calibrat, report };
}

function source(data: Calibrat, date: string): string {
  return `/**
 * El calibratge del RemiCrack amb els jugadors automàtics. Fitxer generat per
 * \`tools/recalibra-remicrack.ts\` (\`npm run recalibra\`): el workflow
 * \`desplega.yml\` el torna a fer sol un cop al dia si el motor del joc ha
 * canviat. No l'editis a mà. L'informe: \`docs/REMICRACK-CALIBRATGE.md\`.
 */
export const CALIBRAT_DATA = '${date}';

export const CALIBRAT: {
  /** La mitjana del jugador a l'atzar al 9×9, per ajuda (\`BOT_MEAN\`). */
  botMean: readonly (readonly [help: number, points: number])[];
  /** El factor de l'objectiu de cada forma (\`FAMILY_FACTOR\`). */
  familyFactor: Readonly<Record<string, number>>;
  /** El factor de l'objectiu de cada element (\`TARGET_EFFECT\`). */
  targetEffect: Readonly<Record<string, number>>;
  /** El factor de l'objectiu amb fitxes de l'1 a N, en vegades l'1–3 (\`numbersFactor\`). */
  numbersFactor: Readonly<Record<string, number>>;
} = ${format(data)};
`;
}

/** Com el JSON, però una línia per valor i sense cometes a les claus. */
function format(data: Calibrat): string {
  const record = (r: Record<string, number>) =>
    `{\n${Object.entries(r)
      .map(([k, v]) => `    ${k}: ${v},`)
      .join('\n')}\n  }`;
  return `{
  botMean: [
${data.botMean.map(([h, p]) => `    [${h}, ${p}],`).join('\n')}
  ],
  familyFactor: ${record(data.familyFactor)},
  targetEffect: ${record(data.targetEffect)},
  numbersFactor: ${record(data.numbersFactor)},
}`;
}

/** Les dades d'ara, per no reescriure el fitxer si no canvien. */
function current(): string | null {
  try {
    const text = readFileSync(OUT, 'utf8');
    const at = text.indexOf('} = ');
    return at < 0 ? null : text.slice(at + 4).trim();
  } catch {
    return null;
  }
}

async function main() {
  const at = process.argv.indexOf('--tros');
  if (at >= 0) {
    const [part, parts] = process.argv[at + 1]!.split('/').map(Number);
    worker(part!, parts!);
    return;
  }
  const parts = Number(process.env.RC_PROCESSOS ?? cpus().length);
  const t0 = Date.now();
  console.log(`Recalibrant el RemiCrack amb ${parts} processos (${jobs().length} mesures)…`);
  const results = await runParts(parts);
  const { data, report } = compute(results);
  const text = source(data, new Date().toISOString().slice(0, 10));
  const fresh = text.slice(text.indexOf('} = ') + 4).trim();
  if (current() === fresh) {
    console.log('Cap canvi: el calibratge ja estava al dia.');
  } else {
    writeFileSync(OUT, text);
    writeFileSync(REPORT, report);
    console.log(`Calibratge nou escrit a ${OUT} i ${REPORT}.`);
  }
  console.log(`Fet en ${Math.round((Date.now() - t0) / 1000)} s.`);
}

void main();
