import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Un Web Audio de mentida: apunta quins nodes es creen, a quines freqüències sonen i quan s'aturen. */
interface Nota { freq: number; stop: number }
function fals() {
  const notes: Nota[] = [];
  const nodes: string[] = [];
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
  const node = (nom: string, extra: object = {}) => {
    nodes.push(nom);
    const n: Record<string, unknown> = { gain: param(), frequency: param(), Q: param(), pan: param(), connect: (o: unknown) => o, disconnect() {}, ...extra };
    return n;
  };
  class Ctx {
    currentTime = 0;
    sampleRate = 1000;
    state = 'running';
    destination = {};
    createGain = () => node('gain');
    createBiquadFilter = () => node('filtre');
    createStereoPanner = () => node('pan');
    createConvolver = () => node('sala');
    createDynamicsCompressor = () => node('compressor', { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() });
    createBuffer = (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n) });
    createBufferSource = () => node('soroll', { start() {}, stop() {} });
    createOscillator = () => {
      const nota: Nota = { freq: 0, stop: 0 };
      notes.push(nota);
      return node('osc', { frequency: { ...param(), setValueAtTime: (f: number) => void (nota.freq = f) }, start() {}, stop: (t: number) => void (nota.stop = t) });
    };
    close = () => Promise.resolve();
  }
  return { Ctx, notes, nodes };
}

describe('els sons de percussió, amb làmines de marimba', () => {
  let web: ReturnType<typeof fals>;
  const carrega = async (tier: 'complet' | 'lleuger') => {
    vi.resetModules();
    web = fals();
    vi.stubGlobal('window', { AudioContext: web.Ctx });
    vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'remigi:remicrack:rendiment' ? tier : null), setItem() {} });
    return import('./so');
  };
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it('la cadena puja amb cada pas i a partir del tercer porta un baix', async () => {
    const { sfx } = await carrega('complet');
    const melodia = (n: number) => {
      web.notes.length = 0;
      sfx.chain(n, 0);
      return web.notes.map((x) => x.freq);
    };
    const [dos, tres, cinc] = [melodia(2), melodia(3), melodia(5)];
    expect(Math.max(...tres)).toBeGreaterThan(Math.max(...dos));
    expect(Math.max(...cinc)).toBeGreaterThan(Math.max(...tres));
    expect(Math.min(...dos)).toBeGreaterThan(300);
    expect(Math.min(...tres)).toBeLessThan(200);
  });

  it('manté el silenci encara que el navegador bloquegi el desat', async () => {
    const { sfx, setSoundOn, soundOn, ELEMENT_SFX } = await carrega('complet');
    vi.stubGlobal('localStorage', { getItem: () => null, setItem() { throw new Error('Bloquejat'); } });
    setSoundOn(false);
    expect(soundOn()).toBe(false);
    for (const effect of Object.values(ELEMENT_SFX)) effect(0);
    sfx.chain(4, 0);
    expect(web.nodes).toHaveLength(0);
    setSoundOn(true);
    sfx.select();
    expect(web.notes.length).toBeGreaterThan(0);
  });

  it('ajorna la sala fins que cal i respecta un canvi de mode en plena partida', async () => {
    const { sfx } = await carrega('complet');
    const { setGraphicsMode } = await import('./rendiment');
    sfx.select();
    setGraphicsMode('lleuger');
    sfx.chain(2, 0);
    expect(web.nodes).not.toContain('sala');
    setGraphicsMode('complet');
    sfx.chain(3, 0);
    expect(web.nodes.filter(n => n === 'sala')).toHaveLength(1);
  });

  it('cada efecte de partida i de temporada respecta el silenci', async () => {
    const { ELEMENT_SFX, sfx, sfxMore, setSoundOn } = await carrega('complet');
    const partida: Record<keyof typeof sfx | keyof typeof sfxMore, () => void> = {
      ...sfx, ...sfxMore,
      blink: () => sfx.blink(2, 0), ray: () => sfx.ray(0, 'row'), pop: () => sfx.pop(0),
      boom: () => sfx.boom(0), bulb: () => sfx.bulb(0), llufa: () => sfx.llufa(0),
      cross: () => sfx.cross(0), chain: () => sfx.chain(2, 0), land: () => sfx.land(0),
      score: () => sfx.score(0), star: () => sfx.star(1), bonus: () => sfx.bonus(3),
      win: () => sfx.win(3), alerta: () => sfxMore.alerta(2),
    };
    const effects = [...Object.entries(ELEMENT_SFX), ...Object.entries(partida)];
    for (const [name, effect] of effects) {
      web.nodes.length = 0;
      effect(0.1);
      expect(web.nodes.some(n => n === 'osc' || n === 'soroll'), name).toBe(true);
    }
    vi.stubGlobal('localStorage', { getItem: () => 'no' });
    setSoundOn(false);
    web.nodes.length = 0;
    for (const [, effect] of effects) effect(0);
    expect(web.nodes).toHaveLength(0);
  });

  it('una sola sala per a tots els sons, i cap en mode lleuger', async () => {
    const ple = await carrega('complet');
    for (let i = 2; i < 6; i++) ple.sfx.chain(i, 0);
    ple.sfx.cross(0);
    ple.sfx.star(3);
    expect(web.nodes.filter((n) => n === 'sala')).toHaveLength(1);
    const lleuger = await carrega('lleuger');
    lleuger.sfx.chain(4, 0);
    expect(web.nodes.filter((n) => n === 'sala')).toHaveLength(0);
    expect(web.notes.length).toBeGreaterThan(0);
  });

  it('són curts: cap no s’allarga més de set dècimes, i sense so no es crea res', async () => {
    const { sfx, setSoundOn } = await carrega('complet');
    sfx.chain(8, 0);
    expect(Math.max(...web.notes.map((n) => n.stop))).toBeLessThan(0.7);
    setSoundOn(false);
    vi.stubGlobal('localStorage', { getItem: () => 'no', setItem() {} });
    web.notes.length = 0;
    sfx.chain(3, 0);
    sfx.cross(0);
    expect(web.notes).toHaveLength(0);
  });
});
