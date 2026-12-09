import { describe, expect, it } from 'vitest';
import { lightAt } from './cami';
import { clockText, lightHours, skyAt, sunTimes } from './sol';

describe('el sol i la lluna del camí', () => {
  it('el sol surt més tard i es pon més d’hora a l’hivern', () => {
    const winter = sunTimes(new Date(2026, 11, 21));
    const summer = sunTimes(new Date(2027, 5, 21));
    expect(clockText(winter.rise)).toBe('8:15');
    expect(winter.set).toBeGreaterThan(17.2);
    expect(winter.set).toBeLessThan(17.6);
    expect(summer.rise).toBeLessThan(6.5);
    expect(summer.set).toBeGreaterThan(21.3);
  });

  it('de dia, el sol fa el seu camí; de nit, la lluna', () => {
    expect(skyAt(new Date(2026, 11, 21, 12, 50))).toMatchObject({ body: 'sol' });
    expect(skyAt(new Date(2026, 11, 21, 12, 50)).progress).toBeCloseTo(0.5, 1);
    expect(skyAt(new Date(2026, 11, 21, 8, 0)).body).toBe('lluna');
    expect(skyAt(new Date(2026, 11, 21, 23, 0))).toMatchObject({ body: 'lluna' });
    expect(skyAt(new Date(2026, 11, 22, 0, 50)).progress).toBeCloseTo(0.5, 1);
  });

  it('la llum del camí segueix el sol: de nit els llums encesos, al migdia apagats', () => {
    const at = (h: number, m = 0) => lightAt(lightHours(new Date(2026, 11, 21, h, m)));
    expect(at(13).night).toBe(0);
    expect(at(23).night).toBe(1);
    // A les 18:00 de desembre ja és fosc (el sol s'ha post a les 17:25); al juny, encara és de dia.
    expect(at(18).night).toBeGreaterThan(0.5);
    expect(lightAt(lightHours(new Date(2027, 5, 21, 18, 0))).night).toBe(0);
  });
});
