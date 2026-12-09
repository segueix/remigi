import { describe, expect, it } from 'vitest';
import { SWIPE_PX, swipeTarget } from './useGridSwipe';

describe('lliscar el dit en un tauler', () => {
  const from = { row: 2, col: 2 };

  it('si el dit no es mou prou, és un toc', () => {
    expect(swipeTarget(from, SWIPE_PX - 1, 0)).toBeNull();
    expect(swipeTarget(from, 5, -7)).toBeNull();
  });

  it('va a la veïna del costat que domina', () => {
    expect(swipeTarget(from, SWIPE_PX, 4)).toEqual({ row: 2, col: 3 });
    expect(swipeTarget(from, -40, 10)).toEqual({ row: 2, col: 1 });
    expect(swipeTarget(from, 3, 25)).toEqual({ row: 3, col: 2 });
    expect(swipeTarget(from, -10, -30)).toEqual({ row: 1, col: 2 });
  });

  it('sempre una sola casella, encara que el dit vagi lluny', () => {
    expect(swipeTarget(from, 300, 0)).toEqual({ row: 2, col: 3 });
  });
});
