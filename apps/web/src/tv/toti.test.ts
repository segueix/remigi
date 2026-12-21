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
    await expect(motor.generate('Hola', true, { turn: 1, index: 1, total: 1 })).rejects.toThrow();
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

describe('Reproducció progressiva d’en Toti', () => {
  const comment = 'Precisió del 90 %, Dani. Veurem la jugada que se t’ha escapat. Abans et deixarem buscar-la.';
  const fragments = chunks(comment);
  function recording() {
    const played: string[] = [];
    vi.stubGlobal('Audio', class {
      onended: (() => void) | null = null;
      constructor(private url: string) {}
      async play() {
        played.push(this.url.startsWith('blob:') ? await (await fetch(this.url)).text() : this.url);
        this.onended?.();
      }
      pause() {}
    });
    let finish!: (value: Blob) => void;
    let fail!: (error: Error) => void;
    const pending = new Promise<Blob>((resolve, reject) => { finish = resolve; fail = reject; });
    const generate = vi.fn(async (text: string) => text === fragments[1] ? pending : new Blob([text]));
    const synthesize = vi.fn(async (line: string) => 'Grau ' + line);
    const tv = createAnnouncer('matxa', { synthesize }, {
      toti: { generate, stop: vi.fn(), promote: vi.fn() },
    });
    return { tv, played, finish, fail, generate };
  }

  it('comença abans que el comentari estigui complet i no repeteix fragments', async () => {
    const { tv, played, finish, generate } = recording();
    const ready = tv.ready(comment, 'grau');
    const speaking = tv.speak(comment, 'grau');
    await vi.waitFor(() => expect(played).toEqual([fragments[0]]));
    finish(new Blob([fragments[1]]));
    await speaking;
    expect(await ready).toBe(true);
    expect(played).toEqual(fragments);
    expect(generate).toHaveBeenCalledTimes(fragments.length);
    tv.dispose?.();
  });

  it('el canvi a en Grau evita repetir la part que ja s’ha sentit', async () => {
    const { tv, played, fail } = recording();
    const speaking = tv.speak(comment, 'grau');
    await vi.waitFor(() => expect(played).toEqual([fragments[0]]));
    fail(Error('WebGPU'));
    await speaking;
    expect(played).toEqual([fragments[0], 'Grau ' + fragments.slice(1).join(' ')]);
    tv.dispose?.();
  });

  it('si el WAV no es pot reproduir, no el torna a generar indefinidament', async () => {
    const { tv, generate } = recording();
    const played: string[] = [];
    vi.stubGlobal('Audio', class {
      onended: (() => void) | null = null;
      constructor(private url: string) {}
      async play() {
        if (this.url.startsWith('blob:')) throw new Error('WAV malmès');
        played.push(this.url);
        this.onended?.();
      }
      pause() {}
    });
    await tv.speak('Hola!', 'grau');
    expect(generate).toHaveBeenCalledOnce();
    expect(played).toEqual(['Grau Hola!']);
    tv.dispose?.();
  });

  it('la pausa impedeix que el fragment pendent soni tot sol', async () => {
    const { tv, played, finish } = recording();
    const speaking = tv.speak(comment, 'grau');
    await vi.waitFor(() => expect(played).toEqual([fragments[0]]));
    tv.cancel();
    finish(new Blob([fragments[1]]));
    await speaking;
    expect(played).toEqual([fragments[0]]);
    tv.dispose?.();
  });
});
