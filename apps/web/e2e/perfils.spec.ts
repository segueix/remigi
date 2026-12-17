import { expect, test, type Page } from '@playwright/test';
import { entraAlJocLliure, obreMenu, tancaMenu } from './ajudants';

const perfils = ['adult', 'jove', 'gran'] as const;
const roda = (page: Page) => page.getByRole('button', { name: 'Configuració', exact: true });
const retrat = (page: Page, edat: string) => page.locator('.cfg-edat[data-mostra="' + edat + '"]');
const fons = (page: Page, selector: string) => page.locator(selector).evaluate(el => getComputedStyle(el).backgroundImage);

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-19T12:00:00Z'));
  await page.addInitScript(() => {
    if (localStorage.getItem('remigi:musica')) return;
    localStorage.setItem('remigi:musica', JSON.stringify({ edat: 'adult', on: false, volume: 37 }));
    localStorage.setItem('remigi:temps-torn', 'cap');
    localStorage.setItem('remigi:remicodi:ajuda', '1');
  });
});

test('els retrats canvien tots els bàners menys l’Aventura i respecten el silenci, les fitxes i el tema', async ({ page }) => {
  await page.goto('./');
  const selectors = [
    '.inici-faristol', '.inici-taula', '.dia-boto', '.repte-doku', '.repte-glific', '.repte-codi',
    '.repte-crack', '.mode-lliure', '.mode-repte', '.mode-lliga.mode-card', '.tretigis-banner', '.tv-banner', '.tuto-baner',
  ];
  const mostres = selectors.map(() => new Set<string>());
  const aventura = new Set<string>();
  for (const edat of perfils) {
    await roda(page).click();
    await retrat(page, edat).click();
    await expect(retrat(page, edat)).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('data-perfil', edat);
    await expect(page.getByRole('switch', { name: 'Música' })).not.toBeChecked();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('remigi:musica')!))).toEqual({ edat, on: false, volume: 37 });
    await page.getByRole('button', { name: 'Tanca la configuració' }).click();
    await expect(page.locator('.inici-taula')).toBeVisible();
    for (const [i, selector] of selectors.entries()) mostres[i].add(await fons(page, selector));
    aventura.add(await fons(page, '.rc-banner'));
  }
  for (const [i, selector] of selectors.entries()) expect(mostres[i].size, selector).toBe(3);
  expect(aventura.size).toBe(1);

  await roda(page).click();
  await page.getByRole('button', { name: 'Clar', exact: true }).click();
  await page.getByRole('button', { name: /Fitxes de crema/ }).click();
  await retrat(page, 'gran').press('ArrowRight');
  await expect(retrat(page, 'jove')).toBeFocused();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-perfil', 'jove');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('main')).not.toHaveClass(/fitxes-inverses/);
  await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
  await expect(page.locator('.remicrack.rc-vista-mapa')).toBeVisible();
  expect(await page.locator('html').getAttribute('data-perfil')).toBeNull();
});

test('el menú de la partida canvia el feltre i el faristol sense repartir les fitxes', async ({ page }) => {
  await page.goto('./');
  await entraAlJocLliure(page);
  const fitxes = () => page.locator('.rack [data-tile]').evaluateAll(els => els.map(el => el.getAttribute('data-tile')));
  const inicial = await fitxes();
  expect(inicial.length).toBeGreaterThan(0);
  const feltre = await fons(page, '.board');
  const fusta = await fons(page, '.rack');
  await obreMenu(page);
  await retrat(page, 'gran').click();
  await tancaMenu(page);
  expect(await fons(page, '.board')).not.toBe(feltre);
  expect(await fons(page, '.rack')).not.toBe(fusta);
  expect(await fitxes()).toEqual(inicial);
});

test('els cinc minijocs canvien de paleta amb la configuració oberta en una altra pestanya', async ({ page, context }) => {
  const opcions = await context.newPage();
  await opcions.goto('./');
  await roda(opcions).click();
  for (const [url, selector] of [
    ['./remidoku/', '.rd-tauler'], ['./remiglific/', '.rg-unica .board'], ['./remicodi/', '.cd-tauler'],
    ['./remicrack-del-dia/', '.rcd-tauler'], ['./tretigis/', '.tretigis-tauler'],
  ]) {
    await page.goto(url);
    const tauler = page.locator(selector);
    await expect(tauler).toBeVisible();
    const abans = await tauler.evaluateHandle(el => el);
    const colors = new Set<string>();
    for (const edat of perfils) {
      await retrat(opcions, edat).click();
      await expect(page.locator('html')).toHaveAttribute('data-perfil', edat);
      colors.add(await fons(page, selector));
    }
    expect(colors.size, selector).toBe(3);
    expect(await tauler.evaluate((el, original) => el === original, abans), selector).toBe(true);
    await abans.dispose();
  }
  await opcions.close();
});

test('els sis aspectes tenen contrast de lectura i els retrats caben en un mòbil petit', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./');
  await roda(page).click();
  for (const mode of ['Clar', 'Fosc']) {
    await page.getByRole('button', { name: mode, exact: true }).click();
    for (const edat of perfils) {
      await retrat(page, edat).click();
      await expect(page.locator('html')).toHaveAttribute('data-perfil', edat);
      const contrast = await page.locator('.cfg-grup').first().evaluate(panel => {
        function llum(color: string) {
          const [r, g, b] = color.match(/\d+/g)!.map(Number).map(n => n / 255)
            .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        }
        const fons = llum(getComputedStyle(panel).backgroundColor);
        return ['.cfg-nom strong', '.cfg-fila-edats small', '.cfg-icona'].map(selector => {
          const text = llum(getComputedStyle(document.querySelector(selector)!).color);
          return (Math.max(fons, text) + 0.05) / (Math.min(fons, text) + 0.05);
        });
      });
      expect(Math.min(...contrast), mode + ' ' + edat).toBeGreaterThanOrEqual(4.5);
      const dins = await page.locator('.cfg-edat').evaluateAll(buttons => buttons.every(b => {
        const rect = b.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= innerWidth && rect.width >= 44 && b.scrollWidth <= b.clientWidth + 1;
      }));
      expect(dins).toBe(true);
    }
  }
});

test('amb el volum a zero i sense poder desar, el perfil continua disponible a la pestanya', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.inici-taula')).toBeVisible();
  await page.evaluate(() => {
    const key = 'remigi:musica';
    localStorage.setItem(key, JSON.stringify({ edat: 'jove', on: true, volume: 0 }));
    window.dispatchEvent(new StorageEvent('storage', { key }));
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (this: Storage, k: string, v: string) {
      if (k === key) throw new DOMException('Sense espai', 'QuotaExceededError');
      write.call(this, k, v);
    };
  });
  await roda(page).click();
  await expect(retrat(page, 'jove')).toBeChecked();
  await retrat(page, 'gran').click();
  await expect(page.getByRole('switch', { name: 'Música' })).not.toBeChecked();
  await page.getByRole('button', { name: 'Tanca la configuració' }).click();
  await roda(page).click();
  await expect(retrat(page, 'gran')).toBeChecked();
  await expect(page.getByRole('switch', { name: 'Música' })).not.toBeChecked();
});
