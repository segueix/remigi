import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PieceView } from './RemiCrackPeces';
import type { TilePiece } from '../remicrack/remicrack';

const tile = (value: number, extra: Partial<TilePiece> = {}): TilePiece => ({ id: 't', kind: 'tile', color: 'blue', value, ...extra }) as TilePiece;
const lines = (html: string) => (html.match(/<line /g) ?? []).length;

describe('les ratlles de les fitxes 4, 5 i 6', () => {
  it('el 4 en porta 2, el 5 en porta 3 i el 6 en porta 4; de l’1 al 3, cap', () => {
    expect([1, 2, 3, 4, 5, 6].map((v) => lines(renderToStaticMarkup(createElement(PieceView, { piece: tile(v) }))))).toEqual([0, 0, 0, 2, 3, 4]);
  });

  it.each([[4, 0], [5, 45], [6, 90]] as const)('orienta les ratlles del %i sense girar la xifra', (value, angle) => {
    const html = renderToStaticMarkup(createElement(PieceView, { piece: tile(value) }));
    expect(html).toContain(`<g transform="rotate(${angle} 50 50)"><line`);
    expect(html).toContain(`</g></svg><span class="rc-num">${value}</span>`);
  });

  it('van per sota del número', () => {
    const html = renderToStaticMarkup(createElement(PieceView, { piece: tile(5) }));
    expect(html.indexOf('rc-ratlles')).toBeLessThan(html.indexOf('rc-num'));
  });

  it('el comodí i la fitxa tapada no en porten', () => {
    expect(lines(renderToStaticMarkup(createElement(PieceView, { piece: tile(6, { special: 'comodi' }) })))).toBe(0);
    expect(lines(renderToStaticMarkup(createElement(PieceView, { piece: tile(6, { hidden: true }) })))).toBe(0);
  });
});
