import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Tile, TileColor } from '@remigi/core';
import { STEP_COUNT, TUTORIAL_KEY, Tutorial, checkGroup, checkRun, loadTutorial, solutionOf } from './Tutorial';

const t = (color: TileColor, value: number): Tile => ({ id: `${color}-${value}`, kind: 'number', color, value });

function store(value: string | null): Storage {
  return { getItem: (key: string) => (key === TUTORIAL_KEY ? value : null) } as unknown as Storage;
}

describe('tutorial: els exercicis', () => {
  it('un grup és el mateix número en colors diferents', () => {
    expect(checkGroup([t('red', 7), t('blue', 7), t('black', 7)]).ok).toBe(true);
    expect(checkGroup([t('red', 7), t('blue', 5), t('black', 7)])).toEqual({ ok: false, message: 'Han de ser el mateix número.' });
    expect(checkGroup([t('red', 7), t('red', 7), t('black', 7)]).ok).toBe(false);
  });

  it('una escala és números seguits del mateix color', () => {
    expect(checkRun([t('blue', 6), t('blue', 4), t('blue', 5)])).toEqual({ ok: true, message: 'Escala! 4 - 5 - 6 blau.' });
    expect(checkRun([t('blue', 4), t('blue', 5), t('blue', 8)]).ok).toBe(false);
    expect(checkRun([t('blue', 4), t('red', 5), t('blue', 6)]).message).toBe('Totes han de ser del mateix color.');
  });

  it('cada faristol té una solució (per tornar a un pas resolt)', () => {
    const rack = [t('red', 7), t('blue', 5), t('blue', 7), t('red', 9), t('black', 7)];
    expect(solutionOf(rack, checkGroup)).toEqual(['red-7', 'blue-7', 'black-7']);
    expect(solutionOf([t('blue', 4), t('red', 6), t('blue', 8), t('blue', 5), t('blue', 6)], checkRun)).toEqual(['blue-4', 'blue-5', 'blue-6']);
  });
});

describe('tutorial: on t’havies quedat', () => {
  it('sense res desat, comença pel principi', () => {
    expect(loadTutorial(store(null))).toEqual({ step: 0, done: false });
    expect(loadTutorial(null)).toEqual({ step: 0, done: false });
    expect(loadTutorial(store('no és json'))).toEqual({ step: 0, done: false });
  });

  it('recorda el pas i si l’has acabat, dins dels límits', () => {
    expect(loadTutorial(store(JSON.stringify({ step: 3, done: false })))).toEqual({ step: 3, done: false });
    expect(loadTutorial(store(JSON.stringify({ step: 99, done: true })))).toEqual({ step: STEP_COUNT - 1, done: true });
    expect(loadTutorial(store(JSON.stringify({ step: -4 })))).toEqual({ step: 0, done: false });
  });

  it('s’obre com una finestra amb el primer pas i els punts de progrés', () => {
    const html = renderToStaticMarkup(createElement(Tutorial, { onClose: () => undefined }));
    expect(html).toContain('role="dialog"');
    expect(html).toContain('Benvingut al Remigi');
    expect(html.match(/aria-label="Pas \d+: /g)).toHaveLength(STEP_COUNT);
  });
});
