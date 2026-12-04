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
  await expect(page.locator('.tv-jugador:not(.tv-torn) .tv-faristol').first().locator('.tile')).toHaveCount(14);
  // El text dels comentaris no treu vista a la taula: és tancat a sota de tot.
  await expect(page.locator('.tv-subtitols')).not.toHaveAttribute('open', '');
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.getByRole('button', { name: 'Moviment següent' }).click();
  await page.getByText('Text dels comentaris').click();
  await expect(page.locator('.tv-frase').first()).toContainText('Remigi TV');
  await expect(page.locator('.tv-elia').first()).toBeVisible();
  // Sota la taula, el faristol de qui juga ara (al mòbil; a l'ordinador, als costats).
  const torn = page.locator('.tv-torn-faristol');
  if (await torn.isVisible()) await expect(torn).toContainText('Juga');
  for (let i = 0; i < 400; i++) {
    if (await page.locator('.tv-copa').isVisible()) break;
    await page.getByRole('button', { name: 'Moviment següent' }).click();
  }
  await expect(page.locator('.tv-copa')).toBeVisible();
  await expect(page.locator('.tv-comentaris')).toContainText(/guanya/i);
  // Els noms compostos dels bots es llegeixen separats.
  for (const nom of await page.locator('.tv-nom strong').allInnerTexts()) expect(nom).not.toMatch(/[a-zà-ÿ][A-ZÀ-Þ]/);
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
  // Les partides del jugador es poden mirar senceres o en resum.
  await page.getByRole('button', { name: 'Sencera' }).click();
  await expect(page.getByText('REPETICIÓ')).toBeVisible();
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.getByRole('button', { name: 'Moviment següent' }).click();
  await page.getByText('Text dels comentaris').click();
  await expect(page.locator('.tv-frase').first()).toContainText('Jugador');
});

test('en acabar, la precisió; a l’historial, el tipus de partida i la porta a la Remigi TV', async ({ page }) => {
  test.setTimeout(240_000);
  await senseSo(page);
  await comencaDeZero(page, 'Jugador');
  expect(await robaFinsAlFinal(page)).toBe(true);
  // Robant sempre, se li escapen jugades: el final en diu la precisió.
  const precisio = page.locator('.game-over .precisio');
  await expect(precisio).toContainText(/Precisió: \d+%/, { timeout: 60_000 });
  const accuracy = Number((await precisio.innerText()).match(/Precisió: (\d+)%/)![1]);
  // L'historial té totes les partides, amb el tipus i la precisió.
  await page.goto('./');
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  const fila = page.locator('.history li').first();
  await expect(fila).toContainText('Joc lliure');
  await expect(fila).toContainText(`🎯 ${accuracy}%`);
  if (accuracy <= 90) {
    // Amb prou errades, es pot mirar comentada: la retransmissió és la del jugador.
    // S'obre el resum: la presentació és la de la partida del jugador.
    await fila.getByRole('button', { name: /Remigi TV/ }).click();
    await expect(page.getByText('RESUM', { exact: true })).toBeVisible();
    // Les veus es preparen d'entrada; el resum comença quan es prem «Comença».
    await expect(page.locator('.tv-preparant')).toBeVisible();
    await page.getByRole('button', { name: 'Comença', exact: true }).click();
    await expect(page.locator('.tv-preparant')).toHaveCount(0);
    await page.getByText('Text dels comentaris').click();
    await expect(page.locator('.tv-frase').first()).toContainText('la partida lliure de Jugador');
    // Abans d'una jugada que se li ha escapat, la TV s'atura perquè la busqui.
    await expect(page.locator('.tv-repte')).toContainText('Ho veus', { timeout: 90_000 });
    await page.getByRole('button', { name: 'Mostra-ho' }).click();
    await expect(page.locator('.tv-repte')).toHaveCount(0);
    // D'un moment al següent fins al final, amb la precisió i la partida sencera.
    await page.getByRole('button', { name: 'Pausa' }).click();
    for (let i = 0; i < 40 && !(await page.locator('.tv-final-resum').isVisible()); i++) {
      await page.getByRole('button', { name: 'Moment següent' }).click();
    }
    await expect(page.locator('.tv-final-resum')).toContainText(`Precisió de Jugador: ${accuracy}%`);
    const jeroglifics = page.getByRole('button', { name: 'Fes els jeroglífics d’aquesta partida' });
    if (await jeroglifics.isVisible()) {
      await jeroglifics.click();
      const surt = page.getByRole('button', { name: 'Surt dels jeroglífics' });
      // O bé s'obren els jeroglífics de la partida (i se'n torna a la TV), o bé s'explica per què no n'hi ha.
      await expect(surt.or(page.locator('.tv-final-resum').getByText(/jeroglífic/))).toBeVisible();
      if (await surt.isVisible()) {
        await expect(page.locator('.tile-board, .board').first()).toBeVisible();
        await surt.click();
        await expect(page.locator('.tv-final-resum')).toBeVisible();
      }
    }
    await page.getByRole('button', { name: 'Mira la partida sencera' }).click();
    await expect(page.getByText('REPETICIÓ')).toBeVisible();
  }
});

test('el bàner de la Remigi TV, a baix de l’inici', async ({ page }) => {
  await senseSo(page);
  await page.goto('./');
  const banner = page.locator('.tv-banner');
  await expect(banner).toBeVisible();
  await banner.click();
  await expect(page.getByRole('button', { name: /Mira una partida en directe/ })).toBeVisible();
});
