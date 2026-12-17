import { describe, expect, it } from 'vitest';
import { fragments, mergeAlbums, mosaicOrder, updateAlbum } from './selfies';
import { parseAlbum } from './desat';

describe('Les selfies del Remi', () => {
  const day = '2026-12-17';
  const empty = new Set<number>();
  const three = new Set([0, 1, 2]);
  it('conserva les tres postals anteriors i el color inicial sense inventar cap data', () => {
    const book = updateAlbum({}, 46, empty, 'blau', day);
    expect(Object.keys(book)).toHaveLength(3);
    expect(book[3]).toEqual({ color: 'blau', day: '' });
    expect(fragments(3, 46, empty, book).pixels).toBe(600);
    expect(fragments(4, 46, three, book).pixels).toBe(0);
    expect(updateAlbum(book, 46, three, 'lila', day)).toEqual(book);
  });
  it('compta cada nivell i cofre una vegada i completa en obrir el cofre pendent', () => {
    const opened = new Set([0, 1, 1, 3]);
    expect(fragments(1, 6, new Set([0]), {}).pixels).toBe(200);
    expect(fragments(1, 15, three, {}).pixels).toBe(570);
    const book = updateAlbum({}, 16, opened, 'taronja', day, 1);
    expect(book[1]).toBeNull();
    expect(fragments(1, 16, opened, book)).toMatchObject({ pixels: 550, missing: [2] });
    expect(updateAlbum(book, 16, opened, 'lila', day)).toEqual(book);
    const stamped = updateAlbum(book, 16, three, 'negre', day);
    expect(stamped[1]).toEqual({ color: 'negre', day });
    expect(updateAlbum({}, 16, three, 'negre', day, 1)).toEqual(stamped);
    expect(mergeAlbums(stamped, book)).toEqual(stamped);
    expect(mergeAlbums(book, stamped)).toEqual(stamped);
    expect(parseAlbum({ ...stamped, 2: { color: 'mau', day } })).toEqual(stamped);
  });
  it('revela 600 píxels diferents, en el mateix ordre a tots els dispositius', () => {
    const order = mosaicOrder(2);
    expect(order).toEqual(mosaicOrder(2));
    expect(order).not.toEqual(mosaicOrder(3));
    expect([...order].sort((a,b) => a-b)).toEqual(Array.from({ length: 600 }, (_,i) => i));
  });
});
