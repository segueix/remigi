import { afterEach, describe, expect, test, vi } from 'vitest';
import { createAnnouncer, createMatxaClient, isAccent, parseSse, readingMs, VOICE_PAIRS, type MatxaClient } from './matxa';
import { aboutLog, DEFAULT_TV_PREFS, parseTvPrefs, pauseAfterTurn } from './tvPrefs';

afterEach(() => {
  vi.useRealTimers();
});

/** Un servidor Gradio fals: respon cada crida amb l'esdeveniment completat. */
function fakeGradio(audioUrl = 'https://matxa.test/file.wav') {
  const calls: { url: string; body?: unknown }[] = [];
  let event = 0;
  const doFetch = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (url.endsWith('/queue/join')) {
      event += 1;
      return new Response(JSON.stringify({ event_id: `e${event}` }), { status: 200 });
    }
    const sse =
      `data: {"msg":"estimation","event_id":"e${event}"}\n\n` +
      `data: ${JSON.stringify({ msg: 'process_completed', event_id: `e${event}`, success: true, output: { data: [{ url: audioUrl }] } })}\n\n`;
    return new Response(sse, { status: 200 });
  });
  return { doFetch, calls };
}

describe('client de Matxa', () => {
  test('primer tria l’accent i després demana la frase', async () => {
    const { doFetch, calls } = fakeGradio();
    const client = createMatxaClient(doFetch, 'https://matxa.test');
    const url = await client.synthesize('Hola, Remigi!', 'central', 'grau');
    expect(url).toBe('https://matxa.test/file.wav');
    const joins = calls.filter((call) => call.url.endsWith('/queue/join')).map((call) => call.body as { fn_index: number; data: unknown[] });
    expect(joins.map((join) => join.fn_index)).toEqual([3, 0]);
    expect(joins[0].data).toEqual(['central']);
    expect(joins[1].data.slice(0, 3)).toEqual(['Hola, Remigi!', 'central', 'grau']);

    // La segona frase del mateix accent ja no torna a triar l'accent.
    await client.synthesize('Una altra', 'central', 'elia');
    expect(calls.filter((call) => call.url.endsWith('/queue/join'))).toHaveLength(3);
  });

  test('un error del servidor es propaga (després de provar una sessió nova)', async () => {
    const doFetch = vi.fn(async () => new Response('', { status: 503 }));
    const client = createMatxaClient(doFetch, 'https://matxa.test');
    await expect(client.synthesize('Hola', 'balear', 'quim')).rejects.toThrow('join-503');
    expect(doFetch).toHaveBeenCalledTimes(2);
  });

  test('el flux SSE es llegeix encara que arribi a trossos', () => {
    const { events, rest } = parseSse('data: {"msg":"a"}\n\ndata: {"msg":"b"}\n\ndata: {"ms');
    expect(events.map((event) => event.msg)).toEqual(['a', 'b']);
    expect(rest).toBe('data: {"ms');
  });

  test('quatre accents, cadascun amb una veu femenina i una de masculina', () => {
    expect(Object.keys(VOICE_PAIRS)).toEqual(['central', 'nord-occidental', 'valencia', 'balear']);
    expect(VOICE_PAIRS.central.ella.speaker).toBe('elia');
    expect(VOICE_PAIRS.central.ell.speaker).toBe('grau');
    expect(isAccent('valencia')).toBe(true);
    expect(isAccent('marcià')).toBe(false);
  });
});

describe('el locutor', () => {
  test('si Matxa falla, sense cap altra veu, espera el temps de lectura i no hi torna fins passat el minut', async () => {
    vi.useFakeTimers();
    const client: MatxaClient = { synthesize: vi.fn(async () => Promise.reject(new Error('offline'))) };
    let clock = 0;
    const announcer = createAnnouncer(client, () => clock);
    const request = { text: 'Ull, que ha robat i podia baixar tres fitxes.', accent: 'central' as const, speaker: 'ell' as const, volume: 1 };

    const first = announcer.speak(request);
    await vi.advanceTimersByTimeAsync(readingMs(request.text) + 10);
    await expect(first).resolves.toBe('cap');
    expect(client.synthesize).toHaveBeenCalledTimes(1);

    clock = 30_000;
    const second = announcer.speak({ ...request, text: 'Una altra frase.' });
    await vi.advanceTimersByTimeAsync(readingMs('Una altra frase.') + 10);
    await second;
    expect(client.synthesize).toHaveBeenCalledTimes(1);
  });

  test('aturar talla l’espera', async () => {
    vi.useFakeTimers();
    const client: MatxaClient = { synthesize: vi.fn(async () => Promise.reject(new Error('offline'))) };
    const announcer = createAnnouncer(client, () => 0);
    const speech = announcer.speak({ text: 'Una frase prou llarga per esperar una estona.', accent: 'central', speaker: 'ella', volume: 1 });
    await vi.advanceTimersByTimeAsync(10);
    announcer.stop();
    await expect(speech).resolves.toBe('cap');
  });

  test('el temps de lectura creix amb el text, amb un mínim', () => {
    expect(readingMs('Hola')).toBe(2000);
    expect(readingMs('x'.repeat(150))).toBe(10_000);
  });
});

describe('preferències de la TV', () => {
  test('valors per defecte i valors malmesos', () => {
    expect(parseTvPrefs(null)).toEqual(DEFAULT_TV_PREFS);
    expect(parseTvPrefs('no és json')).toEqual(DEFAULT_TV_PREFS);
    expect(parseTvPrefs(JSON.stringify({ voices: false, accent: 'balear', music: false, speed: 2 }))).toEqual({
      voices: false,
      accent: 'balear',
      music: false,
      speed: 2,
    });
    expect(parseTvPrefs(JSON.stringify({ accent: 'klingon', speed: 7 }))).toEqual(DEFAULT_TV_PREFS);
  });

  test('ràpid escurça les pauses', () => {
    expect(pauseAfterTurn(false, 2)).toBeLessThan(pauseAfterTurn(false, 1));
    expect(pauseAfterTurn(true, 1)).toBeLessThan(pauseAfterTurn(false, 1));
  });

  test('presenta la partida de l’historial', () => {
    expect(aboutLog('2026-12-03T10:00:00.000Z', 'lliga')).toBe('de la lliga del 3 de desembre');
    expect(aboutLog('2026-12-01T10:00:00.000Z', 'dia')).toBe('de la partida del dia de l’1 de desembre');
    expect(aboutLog('no és data', 'lliure')).toBe('de joc lliure');
  });
});
