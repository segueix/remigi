import { expect, test, type Page } from '@playwright/test';
import { STORE_KEY, dailySpec, emptyStore, newPlay, randomSpec, recordResult, resultOf, secretOf } from '../src/remicodi/desat';

const DAY = '2026-12-20';
const result = (page: Page) => page.getByRole('dialog', { name: 'Resultat del RemiCodi' });
const playDice = (page: Page) => result(page).getByRole('button', { name: 'Partida a l’atzar' }).click();
const rack = (page: Page, id: number) => page.locator('.cd-faristol-fitxa').nth(id);
const slot = (page: Page, i: number) => page.locator('[data-casella="' + i + '"]');
const submit = (page: Page) => page.getByRole('button', { name: 'Valida', exact: true }).click();

async function openDice(page: Page, seed?: number) {
  await page.clock.setFixedTime(new Date(DAY + 'T12:00:00Z'));
  const spec = dailySpec(DAY);
  const daily = resultOf({ ...newPlay(spec), guesses: [secretOf(spec)] }, 25)!;
  const store = recordResult(emptyStore(), daily);
  if (seed !== undefined) store.random.play = newPlay(randomSpec(DAY, seed));
  await page.addInitScript(({ key, data }) => {
    if (sessionStorage.getItem('e2e:remicodi-parella')) return;
    sessionStorage.setItem('e2e:remicodi-parella', '1');
    localStorage.setItem('remigi:remicodi:ajuda:v3', '1');
    localStorage.setItem(key, data);
  }, { key: STORE_KEY, data: JSON.stringify(store) });
  await page.goto('./remicodi/');
  await playDice(page);
  await expect(page.locator('.cd-mode')).toContainText('Parella opcional');
}

test('el dau nou explica la parella sense revelar el faristol i permet rectificar', async ({ page }) => {
  await openDice(page);
  await expect(page.getByLabel('Faristol de l’oponent, amagat')).toBeVisible();
  await expect(page.locator('.cd-missatge')).toContainText('Hi pot haver una parella');
  await page.getByRole('button', { name: 'Com es juga' }).click();
  const help = page.getByRole('dialog', { name: 'Com es juga' });
  await help.getByRole('button', { name: 'Pas 3 de l’exemple' }).click();
  await expect(help).toContainText('Només sobra aquesta còpia');
  await help.getByRole('button', { name: 'Som-hi!' }).click();
  await rack(page, 5).click();
  await expect(rack(page, 5).locator('.cd-copies')).toHaveText('+');
  await rack(page, 5).click();
  await expect(rack(page, 5).locator('.cd-copies')).toHaveText('×2');
  await rack(page, 5).click();
  await expect(page.locator('.cd-missatge')).toContainText('Només pots fer una parella');
  await rack(page, 7).click();
  await rack(page, 7).click();
  await expect(slot(page, 3)).toHaveClass(/buida/);
  await slot(page, 1).click();
  await expect(slot(page, 1)).toHaveClass(/buida/);
  await expect(slot(page, 0)).toHaveAccessibleName('Casella 1: 2 vermell');
  await expect(page.locator('.cd-fila.feta')).toHaveCount(0);
  await page.locator('.cd-barra .cd-daus').click();
  await expect(page.locator('.cd-fila.activa .plena')).toHaveCount(0);
  await expect(page.locator('.cd-mode')).toContainText('Parella opcional');
});

test('una còpia de més, dues verdes iguals, represa i victòria sense classificació', async ({ page }) => {
  // La llavor 2 amaga 1 vermell, 1 negre, 1 negre i 2 lila.
  await openDice(page, 2);
  for (const id of [0, 0, 7, 8]) await rack(page, id).click();
  await submit(page);
  await expect(page.locator('.cd-missatge')).toContainText('Només hi ha un 1 vermell');
  await expect(rack(page, 0)).toHaveAttribute('data-estat', 'verda');
  await expect(slot(page, 0)).toHaveClass(/fixa/);
  await rack(page, 0).click();
  await expect(slot(page, 1)).toHaveClass(/buida/);
  for (const id of [3, 3, 10]) await rack(page, id).click();
  await expect(page.locator('.cd-fila.activa .verda')).toHaveCount(1);
  await submit(page);
  await expect(page.locator('.cd-missatge')).toContainText('Parella confirmada');
  await expect(page.locator('.cd-fila.activa .verda')).toHaveCount(3);
  await page.reload();
  await playDice(page);
  await expect(page.locator('.cd-fila.feta')).toHaveCount(2);
  await expect(page.locator('.cd-fila.activa .verda')).toHaveCount(3);
  await rack(page, 9).click();
  await submit(page);
  await expect(result(page).locator('dd').first()).toHaveText('3/8');
  await expect(result(page).getByRole('button', { name: 'Classificació' })).toHaveCount(0);
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), STORE_KEY);
  expect(saved.random.won).toBe(1);
  expect(saved.daily[DAY].spec.rules).toBe(3);
  expect(saved.log[0].spec.rules).toBe(4);
});
