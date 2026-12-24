import { expect, test } from '@playwright/test';

// Data fixa sense substituir requestAnimationFrame. La velocitat de la màquina
// de CI és variable, per això registrem la cadència sense imposar un mínim de FPS.
for (const tablet of [false, true]) {
  test('RemiCrack · cadència durant la primera jugada amb pista' + (tablet ? ' en tauleta' : ''), async ({ page }, info) => {
    test.skip(tablet && info.project.name !== 'escriptori', 'La mida de tauleta es mesura una vegada');
    if (tablet) await page.setViewportSize({ width: 820, height: 1180 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      // page.clock també simula els fotogrames. Desplacem només el calendari
      // fins al juny, fora de temporada, sense tocar els temporitzadors.
      const nativeDate = Date;
      const offset = new Date(2026, 5, 15, 12).getTime() - nativeDate.now();
      const now = () => nativeDate.now() + offset;
      window.Date = new Proxy(nativeDate, {
        construct: (ctor, args) => Reflect.construct(ctor, args.length ? args : [now()]),
        get: (ctor, prop) => prop === 'now' ? now : Reflect.get(ctor, prop),
        apply: () => new nativeDate(now()).toString(),
      });
      localStorage.setItem('remigi:remicrack:rendiment', 'complet');
      localStorage.setItem('remigi:remicrack:so', 'no');
    });
    await page.goto('./');
    await page.getByRole('button', { name: 'RemiCrack', exact: true }).click();
    await page.getByRole('button', { name: 'Juga el nivell 1', exact: true }).click();
    await page.getByRole('button', { name: 'Juga', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Efectes sonors' })).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: /^Pista \(/ }).click();
    const pair = page.locator('.remicrack-cel.pista');
    await expect(pair).toHaveCount(2);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const targets = await pair.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
    for (const t of targets) await page.mouse.click(t.x + t.width / 2, t.y + t.height / 2);
    await expect(page.locator('.remicrack-tauler')).toHaveAttribute('aria-busy', 'true');
    const samples = await page.locator('.remicrack-tauler').evaluate(grid => new Promise<number[]>(resolve => {
      const times: number[] = [];
      function measure(now: number) {
        times.push(now);
        if (now - times[0]! >= 2000 || grid.getAttribute('aria-busy') !== 'true') resolve(times);
        else requestAnimationFrame(measure);
      }
      requestAnimationFrame(measure);
    }));
    expect(samples.length).toBeGreaterThan(1);
    const gaps = samples.slice(1).map((v, i) => v - samples[i]!).sort((a, b) => a - b);
    const fps = 1000 * gaps.length / (samples[samples.length - 1]! - samples[0]!);
    console.log('RC-FRAMES', tablet ? 'tauleta' : info.project.name, gaps.length, fps.toFixed(1), 'fps, p95', gaps[Math.ceil(gaps.length * 0.95) - 1]!.toFixed(1), 'ms');
  });
}
