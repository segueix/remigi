import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { coverPiece, type Piece, type TilePiece } from '../remicrack/remicrack';
import { PieceView } from './RemiCrackPeces';

const render = (piece: Piece) => renderToStaticMarkup(createElement(PieceView, { piece }));
const tile: TilePiece = { id: 't', kind: 'tile', color: 'blue', value: 4 };

describe('materials de RemiCrack', () => {
  it('les cobertes amaguen la fitxa fins i tot després del primer cop', () => {
    for (const kind of ['neu', 'glac', 'bassal', 'boira', 'sorra', 'fulles'] as const) {
      const html = render({ ...coverPiece(kind, tile, 'c'), hp: 1 });
      expect(html).toContain('rc-' + kind);
      expect(html).not.toContain('rc-num');
    }
  });

  it('el glaç i la closca només tenen esquerdes quan queda un cop', () => {
    for (const kind of ['glac', 'ou'] as const) {
      expect(render({ kind, id: 'o', hp: 2 })).not.toContain('<path');
      expect(render({ kind, id: 'o', hp: 1 })).toContain('<path');
    }
  });

  it('el gel i les cadenes conserven el número i les ratlles', () => {
    for (const guard of ['gel', 'cadena'] as const) {
      const html = render({ ...tile, guard });
      expect(html).toContain('rc-num">4<');
      expect(html).toContain('rc-ratlles');
    }
  });
});
