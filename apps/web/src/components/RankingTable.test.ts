import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RankingTable, type RankColumn, type RankLoad } from './RankingTable';
import type { RankRow } from '../cloud/ranking';

interface Entry {
  alias: string;
  points: number;
}

const row = (id: string, place: number, points: number, extra: Partial<RankRow<Entry>> = {}): RankRow<Entry> => ({
  id,
  place,
  entry: { alias: id, points },
  you: false,
  ...extra,
});

const columns: RankColumn<Entry>[] = [
  { label: 'Punts', value: (e) => String(e.points), tone: (e) => (e.points < 0 ? 'dolent' : undefined) },
  { label: 'Dies', value: () => '3' },
];

const render = (load: RankLoad<Entry>) =>
  renderToStaticMarkup(
    createElement(RankingTable<Entry>, { load, empty: 'Encara no hi ha ningú.', columns, label: (e) => `${e.points} punts` }),
  );

describe('la taula comuna de les classificacions', () => {
  it('posa els tres primers al podi (el primer al mig) i la resta en files', () => {
    const html = render({ state: 'fet', rows: [row('Laia', 1, 90), row('Pau', 2, 80), row('Ona', 3, 70), row('Pol', 4, 60)] });
    expect(html).toContain('aria-label="Podi"');
    expect((html.match(/rk-podi-lloc/g) ?? []).length).toBe(3);
    expect(html).toContain('aria-label="1a posició: 90 punts"');
    expect((html.match(/class="rk-fila/g) ?? []).length).toBe(1);
    // La capçalera diu un sol cop què és cada columna.
    expect(html).toContain('<span class="rk-num">Punts</span><span class="rk-num">Dies</span>');
  });

  it('sense tres primers de debò (empat o pocs jugadors), tot en files', () => {
    expect(render({ state: 'fet', rows: [row('Laia', 1, 90), row('Pau', 2, 80)] })).not.toContain('rk-podi');
    expect(render({ state: 'fet', rows: [row('Laia', 1, 90), row('Pau', 2, 80), row('Tu', 0, 10, { you: true, gap: true })] })).not.toContain('rk-podi');
  });

  it('marca la teva fila i la separa quan no ets entre els primers', () => {
    const html = render({
      state: 'fet',
      rows: [row('Laia', 1, 90), row('Pau', 2, 80), row('Ona', 3, 70), row('Jo', 0, -5, { you: true, gap: true })],
    });
    expect(html).toContain('class="rk-fila jo salt"');
    expect(html).toContain('<span class="rk-tu">Tu</span>');
    expect(html).toContain('<span class="rk-pos">·</span>');
    expect(html).toContain('class="rk-num rk-principal dolent"');
  });

  it('carregant, buida i amb error', () => {
    expect(render({ state: 'carregant' })).toContain('aria-label="Carregant la classificació"');
    expect(render({ state: 'fet', rows: [] })).toContain('Encara no hi ha ningú.');
    const error = renderToStaticMarkup(
      createElement(RankingTable<Entry>, { load: { state: 'error' }, empty: '', columns, label: () => '', onRetry: () => {} }),
    );
    expect(error).toContain('No s’ha pogut carregar la classificació.');
    expect(error).toContain('Torna-ho a provar');
  });
});
