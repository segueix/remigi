import type { Speaker } from './commentary';

/**
 * Les veus de la Remigi TV: l'Èlia i en Grau, les veus neuronals catalanes
 * Matxa del BSC (projecte Aina), les mateixes que comenten la Lliga de
 * llegendes TV d'El Tauler (vegeu `veuneural.js` d'El Tauler).
 *
 * Matxa és una veu EN LÍNIA: el text que es llegeix s'envia a la demo pública
 * del projecte Aina a Hugging Face (API Gradio amb CORS obert):
 *
 *   1. /gradio_api/queue/join  fn 3 (accent)            → la sessió accepta l'accent
 *   2. /gradio_api/queue/join  fn 0 (text, accent, veu…) → comença la síntesi
 *   3. /gradio_api/queue/data  (flux SSE)              → URL del WAV generat
 *
 * Si no hi ha xarxa o el servei dorm, es fa servir la veu del dispositiu i
 * durant un minut no es torna a provar Matxa. Res d'això atura la partida: en
 * el pitjor cas, els comentaris només es llegeixen a la pantalla.
 */

export const MATXA = {
  BASE_URL: 'https://projecte-aina-matxa-alvocat-tts-ca.hf.space',
  FN_PREDICT: 0,
  FN_ACCENT: 3,
  ACCENT: 'central',
  TEMPERATURE: 0.2,
  LENGTH_SCALE: 0.89,
  MAX_CHARS: 480,
  SYNTH_TIMEOUT_MS: 15000,
  COOLDOWN_MS: 60000,
  CACHE_SIZE: 30,
} as const;

/** La veu de Matxa de cada comentarista. */
export const MATXA_SPEAKER: Record<Speaker, string> = { elia: 'elia', grau: 'grau' };

export type VoiceMode = 'matxa' | 'dispositiu' | 'cap';

/* ---------- Client Gradio ---------- */

interface SseEvent {
  msg?: string;
  event_id?: string;
  success?: boolean;
  output?: { data?: unknown[] };
}

/** Separa un flux SSE en esdeveniments JSON («data: {...}»); `rest` és el tros incomplet. */
export function parseSse(buffer: string): { events: SseEvent[]; rest: string } {
  const parts = buffer.split(/\r?\n\r?\n/);
  const rest = parts.pop() ?? '';
  const events: SseEvent[] = [];
  for (const block of parts) {
    const data = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim())
      .join('\n');
    if (!data) continue;
    try {
      events.push(JSON.parse(data) as SseEvent);
    } catch {
      // Un esdeveniment que no és JSON (un «heartbeat») no ens diu res.
    }
  }
  return { events, rest };
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export interface MatxaClient {
  /** Sintetitza el text amb la veu demanada i retorna l'adreça del WAV. */
  synthesize(text: string, speaker: Speaker, signal?: AbortSignal): Promise<string>;
}

export function createMatxaClient(doFetch: Fetch = (input, init) => fetch(input, init), base: string = MATXA.BASE_URL): MatxaClient {
  let session: { hash: string; ready: Promise<unknown> | null; chain: Promise<unknown> } | null = null;

  async function readCompleted(resp: Response, eventId: string | undefined): Promise<SseEvent> {
    const matches = (ev: SseEvent) => ev.msg === 'process_completed' && (!eventId || ev.event_id === eventId);
    if (resp.body && typeof resp.body.getReader === 'function') {
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      try {
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) break;
          buffer += decoder.decode(chunk.value, { stream: true });
          const parsed = parseSse(buffer);
          buffer = parsed.rest;
          const found = parsed.events.find(matches);
          if (found) return found;
        }
      } finally {
        void reader.cancel().catch(() => {});
      }
      const tail = parseSse(`${buffer}\n\n`).events.find(matches);
      if (tail) return tail;
      throw new Error('stream-ended');
    }
    const found = parseSse(`${await resp.text()}\n\n`).events.find(matches);
    if (!found) throw new Error('stream-ended');
    return found;
  }

  async function call(hash: string, fnIndex: number, data: unknown[], signal?: AbortSignal): Promise<unknown[]> {
    const join = await doFetch(`${base}/gradio_api/queue/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data, fn_index: fnIndex, session_hash: hash, event_data: null, trigger_id: null }),
      signal,
    });
    if (!join.ok) throw new Error(`join-${join.status}`);
    const joined = (await join.json()) as { event_id?: string };
    const resp = await doFetch(`${base}/gradio_api/queue/data?session_hash=${encodeURIComponent(hash)}`, { signal });
    if (!resp.ok) throw new Error(`data-${resp.status}`);
    const ev = await readCompleted(resp, joined?.event_id);
    if (!ev.success || !ev.output?.data) throw new Error('failed');
    return ev.output.data;
  }

  /* Les crides d'una sessió van en fila: Gradio no en vol dues alhora. */
  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const s = session!;
    const run = s.chain.then(task, task);
    s.chain = run.catch(() => {});
    return run;
  }

  async function attempt(text: string, speaker: Speaker, signal: AbortSignal | undefined, retry: boolean): Promise<string> {
    if (!session) {
      session = { hash: `remigi${Math.random().toString(36).slice(2, 12)}`, ready: null, chain: Promise.resolve() };
    }
    const s = session;
    s.ready ??= enqueue(() => call(s.hash, MATXA.FN_ACCENT, [MATXA.ACCENT], signal));
    try {
      await s.ready;
      const out = await enqueue(() =>
        call(
          s.hash,
          MATXA.FN_PREDICT,
          [text, MATXA.ACCENT, MATXA_SPEAKER[speaker], MATXA.TEMPERATURE, MATXA.LENGTH_SCALE],
          signal,
        ),
      );
      const file = out[0] as { url?: string; path?: string } | undefined;
      const url = file?.url ?? (file?.path ? `${base}/gradio_api/file=${file.path}` : null);
      if (!url) throw new Error('no-audio');
      return url;
    } catch (err) {
      // Sessió caducada al servidor: se'n fa una de nova, una sola vegada.
      session = null;
      if (retry && !signal?.aborted) return attempt(text, speaker, signal, false);
      throw err;
    }
  }

  return {
    synthesize(text, speaker, signal) {
      const clean = text.slice(0, MATXA.MAX_CHARS).trim();
      if (!clean) return Promise.reject(new Error('empty'));
      return attempt(clean, speaker, signal, true);
    },
  };
}

/* ---------- El locutor: Matxa, o la veu del dispositiu ---------- */

export interface Announcer {
  /** Prepara (sintetitza per endavant) una frase que es dirà aviat. */
  prepare(text: string, speaker: Speaker): void;
  /** Diu la frase; es resol quan s'acaba (o quan es talla). */
  speak(text: string, speaker: Speaker): Promise<void>;
  /** Talla el que s'estigui dient. */
  cancel(): void;
  setMode(mode: VoiceMode): void;
  /** Quina veu ha sonat l'últim cop (per dir-ho a la pantalla). */
  lastEngine(): 'matxa' | 'dispositiu' | null;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        clearTimeout(timer);
        reject(err instanceof Error ? err : new Error(String(err)));
      },
    );
  });
}

/** La veu del dispositiu en català, si n'hi ha; amb un to diferent per a cada comentarista. */
function speakWithDevice(text: string, speaker: Speaker, register: (cancel: () => void) => void): Promise<void> {
  return new Promise((resolve) => {
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
      resolve();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ca-ES';
    const voices = synth.getVoices();
    const catalan = voices.filter((voice) => voice.lang.toLowerCase().startsWith('ca'));
    if (catalan.length > 0) utterance.voice = catalan[speaker === 'grau' && catalan.length > 1 ? 1 : 0];
    utterance.pitch = speaker === 'grau' ? 0.8 : 1.15;
    utterance.rate = 1.05;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    register(() => {
      synth.cancel();
      resolve();
    });
    synth.speak(utterance);
  });
}

export function createAnnouncer(mode: VoiceMode, client: MatxaClient = createMatxaClient()): Announcer {
  let current = mode;
  let cooldownUntil = 0;
  let stopCurrent: (() => void) | null = null;
  /*
   * Cada `cancel()` passa a una generació nova: una frase que encara
   * s'estava sintetitzant quan s'ha tallat (pausa, tornar enrere, sortir) ja
   * no sona quan la síntesi acaba.
   */
  let generation = 0;
  let last: 'matxa' | 'dispositiu' | null = null;
  const cache = new Map<string, Promise<string>>();
  const keyOf = (text: string, speaker: Speaker) => `${speaker}|${text}`;

  function synth(text: string, speaker: Speaker): Promise<string> {
    const key = keyOf(text, speaker);
    let promise = cache.get(key);
    if (!promise) {
      promise = withTimeout(client.synthesize(text, speaker), MATXA.SYNTH_TIMEOUT_MS);
      promise.catch(() => {
        cache.delete(key);
        cooldownUntil = Date.now() + MATXA.COOLDOWN_MS;
      });
      cache.set(key, promise);
      while (cache.size > MATXA.CACHE_SIZE) cache.delete(cache.keys().next().value as string);
    }
    return promise;
  }

  const matxaReady = () => current === 'matxa' && Date.now() >= cooldownUntil;

  function playUrl(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const audio = new Audio(url);
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        stopCurrent = null;
        resolve();
      };
      stopCurrent = () => {
        audio.pause();
        finish();
      };
      audio.onended = finish;
      audio.onerror = () => {
        if (done) return;
        done = true;
        stopCurrent = null;
        reject(new Error('audio'));
      };
      void audio.play().catch((err: unknown) => {
        if (done) return;
        done = true;
        stopCurrent = null;
        reject(err instanceof Error ? err : new Error('play'));
      });
    });
  }

  return {
    prepare(text, speaker) {
      if (matxaReady()) void synth(text, speaker).catch(() => {});
    },
    async speak(text, speaker) {
      if (current === 'cap') return;
      const mine = generation;
      const stale = () => mine !== generation;
      if (matxaReady()) {
        try {
          const url = await synth(text, speaker);
          if (stale() || current !== 'matxa') return;
          last = 'matxa';
          await playUrl(url);
          return;
        } catch {
          // Matxa no respon: aquesta frase (i el minut següent) amb la veu del dispositiu.
        }
      }
      // S'ha pogut tallar o apagar mentre s'esperava Matxa.
      if (stale() || (current as VoiceMode) === 'cap') return;
      last = 'dispositiu';
      await speakWithDevice(text, speaker, (cancel) => (stopCurrent = cancel));
      stopCurrent = null;
    },
    cancel() {
      generation++;
      stopCurrent?.();
      stopCurrent = null;
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // Sense síntesi de veu no hi ha res a tallar.
      }
    },
    setMode(next) {
      current = next;
      if (next === 'cap') this.cancel();
    },
    lastEngine: () => last,
  };
}
