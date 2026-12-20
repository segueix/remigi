import { expect, test, type Page } from '@playwright/test';
import levels from '../src/togans/levels';

const cell = (page: Page, i: number) => page.locator('.togans [data-x="' + i + '"]');
const featured = [43, 44, 47, 51, 59, 60];
const firstBoard = levels[59 - 41];

test('el primer 6 baixa, es pot desfer i es recupera la prova sense tocar RemiGraons', async ({ page }) => {
  await page.goto('./togans/');
  const [start, five, four] = firstBoard.paths[0];
  await expect(page.getByRole('heading', { name: 'Togans' })).toBeVisible();
  await expect(page.locator('.togans #level')).toHaveText(/^Repte 59\s*★$/);
  await expect(page.locator('.togans #size')).toHaveText('Expert · 6×6');
  await expect(page.locator('.togans .fixed')).toHaveCount(6);
  await page.getByRole('button', { name: 'Prova', exact: true }).click();
  await cell(page, start).click();
  await cell(page, five).click();
  await cell(page, four).click();
  await expect(cell(page, four)).toHaveText('4');
  await page.getByRole('button', { name: 'Desfés' }).click();
  await expect(cell(page, four)).toHaveText('');
  await page.reload();
  await expect(cell(page, five)).toHaveText('5');
  await page.getByRole('button', { name: 'Descarta' }).click();
  await expect(cell(page, five)).toHaveText('');
  await page.locator('.togans #choose').click();
  await expect(page.locator('.togans .bar')).toHaveCount(1);
  await expect(page.locator('.togans .bar')).toContainText('Expert');
  const choices = page.locator('.togans .pick');
  await expect(choices).toHaveCount(20);
  await expect(choices.locator('.star')).toHaveCount(6);
  expect(await choices.evaluateAll(buttons => buttons.map(btn => btn.getAttribute('aria-label'))))
    .toEqual(Array.from({ length: 20 }, (_, i) => 'Repte ' + (41 + i) + (featured.includes(41 + i) ? ', destacat' : '')));
  await page.getByRole('button', { name: 'Repte 60, destacat', exact: true }).click();
  await expect(page.locator('.togans #level')).toHaveText(/^Repte 60\s*★$/);
  await expect(page.locator('.togans #size')).toHaveText('Expert · 6×6');
  await page.getByRole('button', { name: 'Pista', exact: true }).click();
  await expect(page.locator('.togans .hint')).toHaveAttribute('data-next', '5');
  await page.getByRole('button', { name: 'Posa-la' }).click();
  await expect(page.locator('.togans #board .slot:not(.fixed) .tile')).toHaveText('5');
  expect(await page.evaluate(() => localStorage.getItem('remigi:remigraons:v1'))).toBeNull();
});

test('els sis colors acaben a l’1 i només puntuen al perfil personal', async ({ page }) => {
  test.slow();
  await page.goto('./togans/');
  for (const path of firstBoard.paths) {
    for (const x of path) await cell(page, x).click();
    await expect(cell(page, path[5])).toHaveText('1');
  }
  const win = page.getByRole('dialog', { name: 'Tauler complet!' });
  await expect(win).toBeVisible();
  await win.getByRole('button', { name: 'Inici' }).click();
  await expect(page.locator('.home-summary')).toContainText('0 de 5');
  await expect(page.locator('.repte-togans')).toContainText('1 de 20');
  await expect(page.locator('.repte-stairs')).toHaveAttribute('data-progress', 'pending');
  expect(await page.evaluate(() => localStorage.getItem('remigi:remigraons:progres:v1'))).toBeNull();
  expect(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('remigi:pendent:')))).toBe(false);
  await page.goto('./togans/');
  await page.locator('.togans #check').click();
  await expect(page.locator('.togans #level')).toHaveText(/^Repte 60\s*★$/);
});

test('els 20 reptes experts van del 41 al 60 i, en completar-los, es torna al selector', async ({ page }) => {
  test.slow();
  await page.goto('./togans/');
  await expect(page.locator('.togans #board .slot')).toHaveCount(36);
  await page.locator('.togans #choose').click();
  await page.getByRole('button', { name: 'Repte 41', exact: true }).click();
  // Activem els botons com amb el teclat. Les proves de dalt cobreixen els tocs.
  await page.locator('.togans').evaluate((host, { boards, stars }) => {
    const root = host.shadowRoot!;
    const get = (s: string) => root.querySelector<HTMLElement>(s)!;
    for (const [i, board] of boards.entries()) {
      const number = 41 + i;
      const label = 'Repte ' + number + (stars.includes(number) ? '★' : '');
      if (get('#size').textContent !== 'Expert · 6×6' ||
          get('#level').textContent?.replace(/\s*★$/, '★') !== label) throw Error('S’esperava ' + label);
      for (const path of board.paths) {
        for (const [step, x] of path.entries()) {
          const btn = get('[data-x="' + x + '"]');
          btn.click();
          if (btn.textContent !== String(6 - step)) throw Error('Camí incorrecte al repte ' + number);
        }
      }
      if (get('#heading').textContent !== 'Tauler complet!' ||
          !get('#modal .summary').textContent?.endsWith((i + 1) + ' / 20')) {
        throw Error('No s’ha registrat el repte ' + number);
      }
      get('#modal [data-act="next"]').click();
    }
  }, { boards: levels, stars: featured });
  await expect(page.locator('.togans #heading')).toHaveText('Tria un repte');
  await expect(page.locator('.togans .pick i')).toHaveCount(20);
  await page.reload();
  await page.locator('.togans #choose').click();
  await expect(page.locator('.togans .eyebrow')).toHaveText('20 de 20 resolts');
});
