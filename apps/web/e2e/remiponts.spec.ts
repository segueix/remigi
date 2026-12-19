import { expect, test } from '@playwright/test';
import { dailyId, puzzle, solution } from '../src/remiponts/game';

test.describe('Instruccions de cada minijoc', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test('només apareixen en obrir cada joc per primera vegada', async ({ page }) => {
    test.slow();
    for (const [path, name, board] of [
      ['remiponts', 'RemiPonts', '.rp .rq-board'],
      ['remiquatre', 'RemiQuatre', '.rq-board'],
      ['remidoku', 'RemiDoku', '.rd-tauler'],
      ['remiglific', 'RemiGlífic', '.rg-unica .board'],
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

test('RemiPonts permet descartar una prova, corregir dues fitxes i acabar el repte', async ({ page }) => {
  const day = '2026-12-19';
  await page.clock.setFixedTime(new Date(day + 'T12:00:00Z'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.locator('.repte-ponts .repte-juga').click();
  const id = dailyId(day);
  const answer = solution(id);
  const [a, b, ...rest] = puzzle(id).flatMap((t, i) => t < 0 ? [i] : []);
  const cell = (i: number) => page.locator('[data-rq-cell="' + i + '"]');
  async function place(i: number, from = i) {
    await page.locator('[data-rq-tile="' + answer[from] + '"]').click();
    await cell(i).click();
  }
  await expect(page.locator('.rp [data-fixed]')).toHaveCount(7);
  await page.getByRole('button', { name: 'Prova', exact: true }).click();
  await place(a);
  await expect(cell(a)).toHaveAttribute('data-trial', 'true');
  await page.getByRole('button', { name: 'Descarta' }).click();
  await expect(cell(a)).toBeEmpty();
  await place(a, b);
  await place(b, a);
  await page.getByRole('button', { name: 'Comprova' }).click();
  await expect(page.locator('.rp [data-error]')).toHaveCount(2);
  await page.goto('./remiponts/');
  for (const i of rest) await place(i);
  await expect(page.locator('.rp [data-error]')).toHaveCount(2);
  await cell(a).click();
  await cell(b).click();
  await expect(page.getByRole('dialog', { name: 'Resultat del RemiPonts' })).toBeVisible();
  await page.getByRole('button', { name: 'Inici', exact: true }).last().click();
  await expect(page.locator('.home-summary')).toContainText('1 de 5');
});
