import { describe, expect, it } from 'vitest';
import { COMPOSED_MUSIC_KEYS, forgetComposedMusic, parseMusicPrefs } from './musica';

describe('les preferències de la música', () => {
  it('interruptor, volum i edat, amb valors de sèrie si falten o no valen', () => {
    expect(parseMusicPrefs(null)).toEqual({ on: true, volume: 60, edat: 'adult' });
    expect(parseMusicPrefs('{"on":false,"volume":250}')).toEqual({ on: false, volume: 100, edat: 'adult' });
    expect(parseMusicPrefs('{"on":true,"volume":40,"edat":"gran"}')).toEqual({ on: true, volume: 40, edat: 'gran' });
    expect(parseMusicPrefs('{"edat":"nen"}').edat).toBe('adult');
    expect(parseMusicPrefs('no és json')).toEqual({ on: true, volume: 60, edat: 'adult' });
  });
});

describe('les peces compostes no es desen', () => {
  it('en obrir l’app s’esborren les peces desades abans, i res més', () => {
    const data = new Map<string, string>([
      ['remigi:musica-registre', '[{"style":"rumba","seed":1}]'],
      ['remigi:musica-vistes', '["x"]'],
      ['remigi:musica-darrer', 'rumba'],
      ['remigi:piano-llavors', '[1,2,3]'],
      ['remigi:musica', '{"on":true,"volume":40,"edat":"gran"}'],
      ['eltauler_league_jingle_seen', '["y"]'],
    ]);
    forgetComposedMusic({ removeItem: (key: string) => void data.delete(key) });
    expect([...data.keys()]).toEqual(['remigi:musica', 'eltauler_league_jingle_seen']);
    expect(COMPOSED_MUSIC_KEYS).toHaveLength(4);
  });
});
