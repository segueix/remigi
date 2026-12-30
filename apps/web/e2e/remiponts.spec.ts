import { expect, test } from '@playwright/test';
import { dailyId, puzzle, solution } from '../src/remiponts/game';
import { openToday, playNext } from './nivells';

test.describe('Instruccions de cada minijoc', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test('RemiPonts deixa el 4 vermell i el 3 negre sense pont a les dues finestres', async ({ page }) => {
    await page.goto('./remiponts/');
    const dialog = page.getByRole('dialog');
    for (const first of [true, false]) {
      if (!first) {
        await playNext(page);
        await page.getByRole('button', { name: 'Com es juga' }).click();
      }
      const tiles = dialog.locator('.first-tiles span');
      await expect(tiles).toHaveText(['2', '2', '4', '3']);
      expect(await tiles.evaluateAll(items => items.map(el => [
        el.getAttribute('data-color'), getComputedStyle(el, '::after').content !== 'none',
      ]))).toEqual([['0', true], ['1', true], ['1', false], ['3', false]]);
      await expect(dialog).toContainText('4 vermell i el 3 negre');
      await dialog.getByRole('button', { name: 'Entesos' }).click();
    }
  });

  test('només apareixen en obrir cada joc per primera vegada', async ({ page }) => {
    test.slow();
    for (const [path, name, board] of [
      ['remiponts', 'RemiPonts', '.rp .rq-board'],
      ['remiquatre', 'RemiQuatre', '.rq-board'],
      ['remidoku', 'RemiDoku', '.rd-tauler'],
      ['remiglific', 'RemiGlífic', '.rg-unica .board'],
      ['remicodi', 'RemiCodi', '.cd-tauler'],
      ['remigraons', 'RemiGraons', '.rj-graons .st-board'],
      ['togans', 'Togans', '.rj-togans .st-board'],
      ['remisalts', 'RemiSalts', '.rj-board'],
      ['remicolles', 'RemiColles', '.rj-board'],
      ['remipiles', 'RemiPiles', '.rj-board'],
      ['remivent', 'RemiVent', '.rj-board'],
      ['remipinya', 'RemiPinya', '.rj-board'],
      ['remisardana', 'RemiSardana', '.rj-board'],
      ['remitruita', 'RemiTruita', '.rj-board'],
      ['remimoll', 'RemiMoll', '.rj-board'],
      ['remihort', 'RemiHort', '.rj-board'],
      ['remiplec', 'RemiPlec', '.rj-board'],
      ['remieruga', 'RemiEruga', '.rj-board'],
      ['remisospita', 'RemiSospita', '.rs-grid'],
      ['remicrack-del-dia', 'RemiCrack del dia', '.rcd-tauler'],
      ['tretigis', 'Tretigis', '.tretigis-tauler'],
      ['remicrack', 'RemiCrack', '.remicrack.rc-vista-mapa'],
    ]) {
      const dialog = page.getByRole('dialog', { name: 'Com es juga al ' + name, exact: true });
      await page.goto('./' + path + '/');
      await expect(dialog).toBeVisible();
      await expect(page.locator(board)).toHaveCount(0);
      await dialog.getByRole('button', { name: 'Entesos' }).click();
      await expect(page.locator(board).first()).toBeVisible();
      await page.goto('./' + path + '/');
      await expect(page.locator(board).first()).toBeVisible();
      await expect(dialog).toHaveCount(0);
    }
  });
});

test('RemiPonts marca els errors dos segons i torna només les fitxes incorrectes al faristol', async ({ page }) => {
  const day = '2026-12-19';
  await page.clock.install({ time: new Date(day + 'T12:00:00Z') });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.locator('.home-more summary').click();
  await page.locator('.home-more .repte-ponts .repte-juga').click();
  await openToday(page);
  await expect(page.getByRole('button', { name: 'Classificació del RemiPonts' })).toHaveCount(0);
  const id = dailyId(day);
  const answer = solution(id);
  const [a, b, correct, ...rest] = puzzle(id).flatMap((t, i) => t < 0 ? [i] : []);
  const cell = (i: number) => page.locator('[data-rq-cell="' + i + '"]');
  const tile = (i: number) => page.locator('[data-rq-tile="' + answer[i] + '"]');
  async function place(i: number, from = i) {
    await tile(from).click();
    await cell(i).click();
  }
  await expect(page.locator('.rp [data-fixed]')).toHaveCount(7);
  await page.getByRole('button', { name: 'Prova', exact: true }).click();
  await place(a);
  await expect(cell(a)).toHaveAttribute('data-trial', 'true');
  await page.getByRole('button', { name: 'Descarta' }).click();
  await expect(cell(a)).toBeEmpty();
  const check = page.getByRole('button', { name: 'Comprova' });
  const marked = page.locator('.rp [data-error]');
  await place(correct);
  await check.click();
  await expect(marked).toHaveCount(0);
  await expect(page.locator('.rq-notice')).toContainText('Vas bé');
  await place(a, b);
  await place(b, a);
  await page.clock.pauseAt(new Date(day + 'T12:01:00Z'));
  await check.click();
  await expect(marked).toHaveCount(2);
  await expect(check).toBeDisabled();
  for (const index of [a, b]) {
    await expect(cell(index)).toHaveCSS('outline-color', 'rgb(255, 57, 75)');
    expect(await cell(index).evaluate(el => getComputedStyle(el, '::after').content)).toBe('none');
  }
  await page.clock.fastForward(1999);
  await expect(marked).toHaveCount(2);
  await page.clock.fastForward(1);
  await expect(marked).toHaveCount(0);
  for (const index of [a, b]) {
    await expect(cell(index)).toBeEmpty();
    await expect(tile(index)).toBeEnabled();
  }
  await expect(tile(correct)).toBeDisabled();
  await expect(cell(correct)).not.toBeEmpty();
  await expect(page.locator('.rp [data-fixed] .rq-tile')).toHaveCount(7);
  await page.clock.resume();
  await page.goto('./remiponts/');
  await openToday(page);
  await expect(cell(a)).toBeEmpty();
  await expect(cell(correct)).not.toBeEmpty();
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(cell(a)).not.toBeEmpty();
  await expect(cell(b)).not.toBeEmpty();
  for (const i of rest) await place(i);
  await expect(marked).toHaveCount(2);
  await expect(marked).toHaveCount(0);
  await place(a);
  await place(b);
  await expect(page.getByRole('dialog', { name: 'Resultat del RemiPonts' })).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.getByRole('button', { name: 'Inici', exact: true }).last().click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-ponts')).toContainText('moviments');
});
