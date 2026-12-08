import { describe, expect, it } from 'vitest';
import { isAppleMobile, isRemiCrackEntry } from './install';

describe('instal·lar RemiCrack', () => {
  it('reconeix l’entrada pròpia del joc, a l’arrel i sota /remigi/', () => {
    expect(isRemiCrackEntry('/remigi/remicrack/')).toBe(true);
    expect(isRemiCrackEntry('/remigi/remicrack/index.html')).toBe(true);
    expect(isRemiCrackEntry('/remicrack')).toBe(true);
    expect(isRemiCrackEntry('/remigi/')).toBe(false);
    expect(isRemiCrackEntry('/remigi/tretigis/')).toBe(false);
  });

  it('distingeix l’iPhone i l’iPad (on s’instal·la des de «Comparteix»)', () => {
    const nav = (userAgent: string, platform = '', maxTouchPoints = 0) =>
      ({ userAgent, platform, maxTouchPoints }) as Navigator;
    expect(isAppleMobile(nav('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'))).toBe(true);
    expect(isAppleMobile(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 5))).toBe(true);
    expect(isAppleMobile(nav('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 0))).toBe(false);
    expect(isAppleMobile(nav('Mozilla/5.0 (Linux; Android 15; Pixel 9)', 'Linux armv8l', 5))).toBe(false);
  });
});
