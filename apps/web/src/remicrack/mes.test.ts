import { describe, expect, it } from 'vitest';
import { COVER_HP, POINTS, SIZE, clearSet, createRng, emptyGrid, findMatches, playMove, type Grid, type Piece } from './remicrack';
import { ELEMENTS, MONTHLY_ELEMENTS, debutsAt, monthlyAt, weatherOf, withCover, withMonthly } from './elements';
import { FESTA, FESTES, dayKey, easter, festaForLevel, festaOf } from './festes';
import { createLevelBoard, levelLayout } from './nivells';
import { parseGame } from './desat';

const t = (color: 'red' | 'blue' | 'orange' | 'black', value: number, extra: Partial<Piece> = {}): Piece =>
  ({ id: `${color}${value}-${Math.random()}`, kind: 'tile', color, value, ...extra }) as Piece;

/** Un tauler sense cap combinació (el mateix dels tests de Nadal). */
function quietGrid(): Grid {
  const g = emptyGrid();
  const colors = ['red', 'blue', 'black', 'orange'] as const;
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) g[r]![c] = t(colors[(r + c) % 4]!, ((r * 2 + c * 3) % 2) * 3 + 1 + ((r + c) % 2 === 0 ? 0 : 1));
  return g;
}
const row4 = (g: Grid) => findMatches(g).filter((m) => m.dir === 'row' && m.cells[0]!.row === 4);
const has = (set: { removed: { row: number; col: number }[] }, row: number, col: number) => set.removed.some((p) => p.row === row && p.col === col);

describe('les festes del calendari', () => {
  it('Pasqua i les festes mòbils (2027: Dijous Gras el 4 de febrer, Cendra el 10)', () => {
    expect(dayKey(easter(2027))).toBe('2027-03-28');
    expect(dayKey(easter(2026))).toBe('2026-04-05');
    expect(festaOf(new Date(2027, 1, 4))?.id).toBe('dijousgras');
    expect(festaOf(new Date(2027, 1, 6))?.id).toBe('carnestoltes');
    expect(festaOf(new Date(2027, 1, 9))?.id).toBe('carnestoltes');
    expect(festaOf(new Date(2027, 1, 10))?.id).toBe('cendra');
    expect(festaOf(new Date(2027, 1, 11))).toBeNull();
  });

  it('les de data fixa tornen cada any; els dies sense festa, res', () => {
    for (const year of [2026, 2027, 2030]) {
      expect(festaOf(new Date(year, 11, 13))?.id).toBe('llucia');
      expect(festaOf(new Date(year, 11, 31))?.id).toBe('capdany');
      expect(festaOf(new Date(year, 0, 17))?.id).toBe('antoni');
    }
    expect(festaOf(new Date(2026, 11, 10))).toBeNull();
    // Cada any (de 2027 a 2040, amb Pasques de març i d'abril), totes les festes surten algun dia,
    // cadascuna el seu dia (i les de diversos dies, tants dies com en té).
    // Si una mòbil cau el dia d'una de data fixa, passa la de data fixa (2029: Cendra per Sant Valentí).
    const fixedDays = new Set(FESTES.flatMap((f) => ('md' in f.date ? [f.date.md] : [])));
    const seen = new Set<string>();
    for (let year = 2027; year <= 2040; year++) {
      const days = new Map<string, number>();
      const hidden = new Set<string>();
      for (let d = new Date(year, 0, 1); d.getFullYear() === year; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
        const f = festaOf(d);
        if (f) days.set(f.id, (days.get(f.id) ?? 0) + 1);
        if (f && fixedDays.has(dayKey(d).slice(5))) {
          const offset = Math.round((d.getTime() - easter(year).getTime()) / 86_400_000);
          for (const m of FESTES) if ('pasqua' in m.date && offset >= m.date.pasqua && offset < m.date.pasqua + (m.date.days ?? 1)) hidden.add(m.id);
        }
      }
      for (const f of FESTES) {
        if ('md' in f.date) expect(days.get(f.id), `${f.id} ${year}`).toBe(1);
        else if (!hidden.has(f.id) || (f.date.days ?? 1) > 1) expect(days.get(f.id), `${f.id} ${year}`).toBeGreaterThan(0);
        if (days.has(f.id)) seen.add(f.id);
      }
    }
    expect([...seen].sort()).toEqual(FESTES.map((f) => f.id).sort());
    expect(festaOf(new Date(2029, 1, 14))?.id).toBe('valenti');
    expect(festaOf(new Date(2027, 3, 23))?.name).toBe('Sant Jordi');
    expect(festaOf(new Date(2027, 2, 29))?.id).toBe('mona'); // Pasqua 2027: 28 de març.
    expect(festaOf(new Date(2027, 4, 27))?.id).toBe('corpus');
    expect(festaOf(new Date(2027, 8, 11))?.id).toBe('diada');
  });

  it('només el primer nivell nou que es comença el dia de la festa la porta (i si es torna a provar aquell dia)', () => {
    const day = new Date(2027, 0, 17, 10);
    const first = festaForLevel(23, true, day, null);
    expect(first.festa?.id).toBe('antoni');
    expect(first.mark).toEqual({ day: '2027-01-17', level: 23 });
    // El mateix nivell, tornat a provar el mateix dia: també.
    expect(festaForLevel(23, true, day, first.mark).festa?.id).toBe('antoni');
    // El següent nivell del mateix dia, ja no.
    expect(festaForLevel(24, true, day, first.mark).festa).toBeNull();
    // Un nivell repetit no la porta.
    expect(festaForLevel(5, false, day, null).festa).toBeNull();
    // L'endemà, res (si aquell dia no es va jugar, no es guarda).
    expect(festaForLevel(23, true, new Date(2027, 0, 18), first.mark).festa).toBeNull();
  });

  it('la fitxa de festa es posa al tauler i es desa', () => {
    const layout = { ...levelLayout(12), festa: 'reis' as const };
    const { grid, cells } = createLevelBoard(layout, createRng(4));
    const pieces = grid.flat().filter((p) => p?.kind === 'tile' && p.special === 'festa');
    expect(pieces).toHaveLength(1);
    expect(pieces[0]).toMatchObject({ festa: 'reis' });
    const saved = {
      grid,
      cells,
      rng: createRng(9),
      score: 0,
      movesLeft: 20,
      target: 5000,
      moves: 20,
      help: 0.1,
      hintsLeft: 1,
      stats: {},
      mask: layout.mask.map((row) => row.map((on) => (on ? '1' : '0')).join('')),
      numbers: layout.numbers,
      level: 12,
      family: layout.family,
      version: 4,
      festa: 'reis',
    };
    const back = parseGame(JSON.parse(JSON.stringify(saved)))!;
    expect(back.festa).toBe('reis');
    expect(back.grid).toEqual(grid);
  });

  it('en un trio, fa l’efecte de la seva festa i suma els punts de festa, amb el seu nom al rètol', () => {
    const g = quietGrid();
    g[4]![0] = t('red', 3);
    g[4]![1] = t('blue', 3, { special: 'festa', festa: 'esteve' });
    g[4]![2] = t('black', 3);
    const set = clearSet(g, row4(g));
    expect(set.festes).toEqual(['esteve']);
    // Els canelons de Sant Esteve: la fila i la columna.
    for (let r = 0; r < SIZE; r++) expect(has(set, r, 1)).toBe(true);
    expect(set.events).toContain('festa');

    const h = quietGrid();
    h[4]![0] = t('red', 3);
    h[4]![1] = t('blue', 3, { special: 'festa', festa: 'capdany' });
    h[5]![2] = t('black', 3);
    const result = playMove(h, { row: 4, col: 2 }, { row: 5, col: 2 }, createRng(2), { help: 0 });
    const step = result.steps[0]!;
    expect(step.festa).toBe('capdany');
    expect(step.label).toBe(`Cap d’Any: ${FESTA.capdany.piece.toLowerCase()} (+${POINTS.festa})`);
    // La fila (8) i les 12 campanades.
    expect(step.removed.length).toBeGreaterThanOrEqual(8 + 12);
  });
});

describe('els elements nous del mes (gener del 2027: el ninot de neu i la pala)', () => {
  it('al seu mes, cada nivell en porta un; després, entren a l’aleatori (un de cada tres nivells, més o menys)', () => {
    expect(MONTHLY_ELEMENTS.map((m) => m.id)).toEqual(['ninot', 'pala']);
    expect(monthlyAt(new Date(2026, 11, 20))).toEqual({ debut: [], pool: [] });
    expect(monthlyAt(new Date(2027, 0, 20))).toEqual({ debut: ['ninot', 'pala'], pool: [] });
    expect(monthlyAt(new Date(2027, 2, 1))).toEqual({ debut: [], pool: ['ninot', 'pala'] });
    expect(withMonthly(['bloc'], 4, new Date(2026, 11, 20))).toEqual(['bloc']);
    expect(withMonthly(['bloc'], 4, new Date(2027, 0, 20))).toEqual(['bloc', 'ninot']);
    expect(withMonthly(['bloc'], 5, new Date(2027, 0, 20))).toEqual(['bloc', 'pala']);
    // Als tres primers nivells (on s'aprèn a jugar), cap.
    expect(withMonthly([], 1, new Date(2027, 0, 20))).toEqual([]);
    expect(withMonthly([], 3, new Date(2027, 0, 20))).toEqual([]);
    let some = 0;
    for (let level = 4; level <= 303; level++) {
      const ids = withMonthly([], level, new Date(2027, 1, 15));
      expect(ids.length).toBeLessThanOrEqual(1);
      some += ids.length;
    }
    expect(some).toBeGreaterThan(60);
    expect(some).toBeLessThan(140);
  });

  it('el clima del mes: al desembre i al gener, neu i glaç', () => {
    expect(weatherOf(new Date(2027, 0, 5))).toEqual(['neu', 'glac']);
    expect(withCover([], 2, new Date(2027, 0, 5))).toEqual(['neu']);
    expect(withCover([], 5, new Date(2027, 0, 5))).toEqual(['glac']);
    expect(withCover([], 3, new Date(2027, 0, 5))).toEqual([]);
  });

  it('el clima de tot l’any: cada mes, dues capes que tornen cada any (bassals i boira a la primavera, sorra a l’estiu, fulles a la tardor)', () => {
    expect(weatherOf(new Date(2027, 3, 10))).toEqual(['bassal', 'boira']);
    expect(weatherOf(new Date(2027, 6, 10))).toEqual(['sorra', 'bassal']);
    expect(weatherOf(new Date(2027, 9, 10))).toEqual(['fulles', 'boira']);
    expect(withCover(['neu'], 7, new Date(2027, 6, 10))).toEqual(['sorra']);
    expect(withCover([], 10, new Date(2027, 6, 10))).toEqual(['bassal']);
    for (let m = 0; m < 12; m++) for (const id of weatherOf(new Date(2027, m, 1))) expect(ELEMENTS[id].group).toBe('obstacle');
    // Al camí, el nivell 2 i el 5 estrenen les capes del mes.
    expect(debutsAt(2, new Date(2027, 9, 3))).toContain('fulles');
    expect(debutsAt(5, new Date(2027, 9, 3))).toContain('boira');
  });

  it('les capes noves es posen al tauler, es trenquen amb els cops que toca i es desen', () => {
    for (const id of ['bassal', 'boira', 'sorra', 'fulles'] as const) {
      const layout = { ...levelLayout(12), elements: [id], intro: id };
      const { grid, cells } = createLevelBoard(layout, createRng(5));
      const covers = grid.flat().filter((p) => p?.kind === id);
      expect(covers.length, id).toBeGreaterThanOrEqual(5);
      expect(covers[0]).toMatchObject({ hp: COVER_HP[id] });
      const back = parseGame(JSON.parse(JSON.stringify({ grid, cells, rng: createRng(1), score: 0, movesLeft: 20, target: 5000, moves: 20, help: 0.1, hintsLeft: 1, stats: {}, mask: layout.mask.map((row) => row.map((on) => (on ? '1' : '0')).join('')), numbers: layout.numbers, level: 12, family: layout.family, version: 4 })))!;
      expect(back.grid).toEqual(grid);
    }
    // Un trio al costat: el bassal (un cop) s'eixuga i la sorra (dos cops) només s'escampa.
    const g = quietGrid();
    g[4]![0] = t('red', 3);
    g[4]![1] = t('blue', 3);
    g[5]![2] = t('black', 3);
    g[5]![1] = { id: 'b', kind: 'bassal', hp: 1, under: t('orange', 2) as never };
    g[3]![1] = { id: 's', kind: 'sorra', hp: 2, under: t('orange', 2) as never };
    const step = playMove(g, { row: 4, col: 2 }, { row: 5, col: 2 }, createRng(1), { help: 0 }).steps[0]!;
    expect(step.events).toEqual(expect.arrayContaining(['bassal', 'sorra']));
    expect(step.grid[3]![1]).toMatchObject({ kind: 'sorra', hp: 1 });
    expect(step.grid[5]![1]).toMatchObject({ kind: 'tile', color: 'orange', value: 2 });
  });

  it('el ninot i la pala es posen al tauler', () => {
    for (const id of ['ninot', 'pala'] as const) {
      const layout = { ...levelLayout(30), elements: [id], intro: id };
      const { grid, layout: used } = createLevelBoard(layout, createRng(7));
      expect(used.elements).toEqual([id]);
      const n = grid.flat().filter((p) => (id === 'ninot' ? p?.kind === 'ninot' : p?.kind === 'tile' && p.special === 'pala')).length;
      expect(n).toBeGreaterThanOrEqual(ELEMENTS[id].start[0]);
    }
  });

  it('el ninot tira una bola de neu cada tres moviments i es fon amb dos cops', () => {
    const g = quietGrid();
    g[1]![6] = { id: 'ninot', kind: 'ninot', hp: 2, n: 2 };
    g[4]![0] = t('red', 3);
    g[4]![1] = t('blue', 3);
    g[5]![2] = t('black', 3);
    const result = playMove(g, { row: 4, col: 2 }, { row: 5, col: 2 }, createRng(3), { help: 0 });
    expect(result.used).toBe(true);
    const thrown = result.steps.find((s) => s.events?.includes('ninot-tira'));
    expect(thrown?.label).toContain('El ninot de neu tira una bola de neu');
    const snow = result.grid.flat().filter((p) => p?.kind === 'neu');
    expect(snow.length).toBeGreaterThanOrEqual(1);
    expect(result.grid.flat().find((p) => p?.kind === 'ninot')).toMatchObject({ n: 0 });

    // Dues combinacions al costat el fonen.
    const h = quietGrid();
    h[3]![1] = { id: 'ninot', kind: 'ninot', hp: 1, n: 0 };
    h[4]![0] = t('red', 3);
    h[4]![1] = t('blue', 3);
    h[4]![2] = t('black', 3);
    const set = clearSet(h, row4(h));
    expect(set.weak.some((p) => p.row === 3 && p.col === 1)).toBe(true);
  });

  it('la pala de neu treu un cop als obstacles de la seva fila i la seva columna, i no toca les fitxes', () => {
    const g = quietGrid();
    g[4]![0] = t('red', 3);
    g[4]![1] = t('blue', 3, { special: 'pala' });
    g[4]![2] = t('black', 3);
    g[0]![1] = { id: 'c', kind: 'caixa', hp: 2 };
    g[7]![1] = { id: 'n', kind: 'neu', hp: 1, under: t('red', 2) as never };
    g[2]![1] = t('orange', 2, { hidden: true });
    const set = clearSet(g, row4(g));
    expect(set.shoveled).toBe(2);
    expect(has(set, 0, 1)).toBe(true);
    expect(has(set, 7, 1)).toBe(true);
    // Les fitxes normals de la columna, no; la tapada es destapa (cop feble).
    expect(has(set, 1, 1)).toBe(false);
    expect(set.weak.some((p) => p.row === 2 && p.col === 1)).toBe(true);
    expect(set.events).toContain('pala');
  });
});
