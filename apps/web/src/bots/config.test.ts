import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { botDay, type BotConfig } from './automatic';

const bots = JSON.parse(readFileSync(new URL('../../../../tools/jugadors-automatics/jugadors.json', import.meta.url), 'utf8')) as BotConfig[];
const workflow = readFileSync(new URL('../../../../.github/workflows/jugadors-automatics.yml', import.meta.url), 'utf8');
const minutes = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

describe('configuració de jugadors automàtics', () => {
  it('identificadors únics i vàlids', () => {
    expect(new Set(bots.map(b => b.uid)).size).toBe(bots.length);
    expect(new Set(bots.map(b => b.key)).size).toBe(bots.length);
    for (const bot of bots) expect(bot.uid).toMatch(/^[A-Za-z0-9]{28}$/);
  });

  it('els quatre nous juguen cada dia des del dia d’alta i amb forces separades', () => {
    const keys = ['enemicpublic', 'henryflow', 'rumigust', 'dainamaresme'];
    const newBots = keys.map(key => bots.find(b => b.key === key)!);
    for (const bot of newBots) expect(botDay(bot, '2026-11-29').plays).toBe(false);
    for (let i = 0; i < 60; i++) {
      const day = new Date(Date.UTC(2026, 10, 30 + i)).toISOString().slice(0, 10);
      const plans = newBots.map(bot => botDay(bot, day));
      expect(plans.every(p => p.plays)).toBe(true);
      expect(new Set(plans.map(p => p.rating)).size).toBe(4);
    }
  });

  it.each([60, 120])('cada jugador té execucions pròpies amb UTC+%i minuts', offset => {
    const slots = [...workflow.matchAll(/cron: '(\d+) (\d+) \* \* \*'/g)]
      .map(m => Number(m[1]) + 60 * Number(m[2]) + offset).sort((a,b) => a-b);
    const owners = new Map<number, string>();
    for (const bot of bots.filter(b => b.active)) {
      for (let minute = minutes(bot.from); minute < minutes(bot.to); minute++) {
        const slot = slots.find(s => s >= minute);
        expect(slot).toBeDefined();
        if (slot === undefined) continue;
        expect(owners.get(slot) ?? bot.key).toBe(bot.key);
        owners.set(slot, bot.key);
      }
    }
  });
});
