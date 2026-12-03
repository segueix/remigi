import { expect, test, type Page } from '@playwright/test';
import { comencaDeZero, robaFinsAlFinal } from './ajudants';

/**
 * La Remigi TV: les proves van sense veu ni música (cap crida a Matxa ni so),
 * perquè el que es comprova és la retransmissió: la partida, els faristols
 * de tothom i els comentaris.
 */
async function senseSo(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('remigi:tv-veu', 'cap');
    localStorage.setItem('remigi:musica', JSON.stringify({ on: false, volume: 60 }));
  });
}

test('una partida en directe entre bots, amb tots els faristols i els comentaris', async ({ page }) => {
  await senseSo(page);
  await page.goto('./');
  await page.getByRole('button', { name: '📺 Remigi TV' }).click();
  await page.getByRole('button', { name: '3', exact: true }).click();
  await page.getByRole('button', { name: /Mira una partida en directe/ }).click();
  await expect(page.getByText('● EN DIRECTE')).toBeVisible();
  // Com al pòquer per la tele: es veuen els tres faristols, amb les 14 fitxes de cadascú.
  await expect(page.locator('.tv-jugador')).toHaveCount(3);
  await expect(page.locator('.tv-faristol').first().locator('.tile')).toHaveCount(14);
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.getByRole('button', { name: 'Moviment següent' }).click();
  await expect(page.locator('.tv-frase').first()).toContainText('Benvinguts a la Remigi TV');
  await expect(page.locator('.tv-elia').first()).toBeVisible();
  for (let i = 0; i < 400; i++) {
    if (await page.locator('.tv-copa').isVisible()) break;
    await page.getByRole('button', { name: 'Moviment següent' }).click();
  }
  await expect(page.locator('.tv-copa')).toBeVisible();
  await expect(page.locator('.tv-comentaris')).toContainText('Guanya');
  // La partida en directe queda gravada per tornar-la a veure.
  await page.getByRole('button', { name: 'Surt' }).click();
  await expect(page.locator('.tv-arxiu-partida')).toHaveCount(1);
  await expect(page.locator('.tv-arxiu-partida')).toContainText('TV en directe');
});

test('les partides acabades es graven i es poden tornar a veure', async ({ page }) => {
  test.setTimeout(240_000);
  await senseSo(page);
  await comencaDeZero(page, 'Jugador');
  expect(await robaFinsAlFinal(page)).toBe(true);
  await page.goto('./');
  await page.getByRole('button', { name: '📺 Remigi TV' }).click();
  await expect(page.locator('.tv-arxiu-partida')).toHaveCount(1);
  await expect(page.locator('.tv-arxiu-partida')).toContainText('Jugador');
  await page.getByRole('button', { name: '▶ Mira-la' }).click();
  await expect(page.getByText('REPETICIÓ')).toBeVisible();
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.getByRole('button', { name: 'Moviment següent' }).click();
  await expect(page.locator('.tv-frase').first()).toContainText('Jugador');
});
