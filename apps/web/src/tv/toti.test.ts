import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAnnouncer } from './veus';
import { createToti } from './toti';
import { totiGpu } from './totiGpu';
import { chunks, decode, wav } from './totiAudio';

afterEach(() => vi.unstubAllGlobals());

describe('En Toti a la Remigi TV', () => {
  it('manté l’Èlia a Matxa i separa les tres veus a la memòria cau', async () => {
    const synthesize = vi.fn(async () => 'https://example.test/veu');
    const toti = { generate: vi.fn(async () => new Blob(['veu'])), stop: vi.fn(), promote: vi.fn() };
    const tv = createAnnouncer('matxa', { synthesize }, { toti });
    expect(await tv.ready('Bon dia!', 'grau')).toBe(true);
    expect(await tv.ready('Bon dia!', 'grau')).toBe(true);
    expect(toti.generate).toHaveBeenCalledTimes(1);
    expect(synthesize).not.toHaveBeenCalled();
    await tv.ready('Bon dia!', 'elia');
    expect(synthesize).toHaveBeenCalledWith('Bon dia!', 'elia', expect.any(AbortSignal));
    tv.useGrau?.();
    expect(toti.stop).toHaveBeenCalledOnce();
    await tv.ready('Bon dia!', 'grau');
    expect(synthesize).toHaveBeenLastCalledWith('Bon dia!', 'grau', expect.any(AbortSignal));
    tv.dispose?.();
  });

  it('una fallada avisa i desactiva el motor local', async () => {
    const onTotiFailure = vi.fn();
    const toti = {
      generate: vi.fn(async () => {
        throw Error('GPU');
      }),
      stop: vi.fn(),
      promote: vi.fn(),
    };
    const synthesize = vi.fn(async () => 'url');
    const tv = createAnnouncer('matxa', { synthesize }, { toti, onTotiFailure });
    expect(await tv.ready('Prova', 'grau')).toBe(true);
    expect(synthesize).toHaveBeenCalledWith('Prova', 'grau', expect.any(AbortSignal));
    expect(onTotiFailure).toHaveBeenCalledOnce();
    expect(await tv.ready('Prova', 'grau')).toBe(true);
    expect(toti.generate).toHaveBeenCalledOnce();
    expect(synthesize).toHaveBeenCalledOnce();
  });

  it('rebutja els adaptadors de programari', async () => {
    for (const adapter of [
      null,
      { isFallbackAdapter: true },
      { info: { isFallbackAdapter: true } },
      { info: { description: 'SwiftShader' } },
    ]) {
      vi.stubGlobal('navigator', { gpu: { requestAdapter: async () => adapter } });
      expect(await totiGpu()).toBeNull();
    }
    const hardware = { info: { description: 'GPU' } };
    vi.stubGlobal('navigator', { gpu: { requestAdapter: async () => hardware } });
    expect(await totiGpu()).toBe(hardware);
  });

  it('si falla el worker no ho reintenta amb la CPU', async () => {
    const post = vi.fn();
    vi.stubGlobal(
      'Worker',
      class {
        onmessage?: (ev: unknown) => void;
        postMessage(data: unknown) {
          post(data);
          queueMicrotask(() => this.onmessage?.({ data: { type: 'error' } }));
        }
        terminate() {}
      },
    );
    const motor = createToti(() => {});
    await expect(motor.generate('Hola', true)).rejects.toThrow();
    expect(post).toHaveBeenCalledExactlyOnceWith({ text: 'Hola' });
  });

  it('llegeix nombres, conserva el punt volat i limita la mida de les frases', () => {
    expect(chunks('L’Èlia · 21% i 103 punts. Excel·lent!').join(' ')).toBe(
      "L'Èlia, vint-i-un per cent i cent tres punts. Excel·lent!",
    );
    expect(chunks('Una frase. '.repeat(60)).every((s) => s.length <= 52)).toBe(true);
  });

  it('reconstrueix el so a 24 kHz i descarta un espectre invàlid', async () => {
    expect(() => decode(new Float32Array(2))).toThrow();
    const spec = new Float32Array(1026 * 5);
    for (let i = 0; i < 5; i++) spec[i * 1026] = Math.log(20);
    const audio = decode(spec);
    expect(audio.length).toBe(1024);
    const data = new DataView(await wav([audio]).arrayBuffer());
    expect(data.getUint32(24, true)).toBe(24000);
    expect(data.getUint32(40, true)).toBe(data.byteLength - 44);
  });
});
