/**
 * Les veus de Remigi TV: Matxa, el model de veu neuronal en català del BSC
 * (projecte Aina), el mateix que fa servir la TV d'El Tauler (`veuneural.js`).
 * S'hi parla a través de la demo pública a Hugging Face (API Gradio amb CORS
 * obert):
 *
 *   1. /gradio_api/queue/join  fn 3 (accent)  → la sessió accepta els parlants d'aquell accent
 *   2. /gradio_api/queue/join  fn 0 (text, accent, parlant…)
 *   3. /gradio_api/queue/data  (flux SSE) → l'adreça del WAV generat
 *
 * És una veu EN LÍNIA: el text dels comentaris s'envia al servidor del BSC.
 * Si no hi ha xarxa o el servei dorm, es fa servir la veu del dispositiu
 * (`speechSynthesis`) i, durant un minut, no s'hi torna a provar. Sense cap
 * veu, el comentari es llegeix al rètol el temps que trigaria a dir-se.
 */

export const MATXA_BASE_URL = 'https://projecte-aina-matxa-alvocat-tts-ca.hf.space';
const FN_PREDICT = 0;
const FN_ACCENT = 3;
const TEMPERATURE = 0.2;
const LENGTH_SCALE = 0.89;
const MAX_CHARS = 480;
export const SYNTH_TIMEOUT_MS = 15_000;
export const COOLDOWN_MS = 60_000;

export type Accent = 'central' | 'nord-occidental' | 'valencia' | 'balear';

export interface MatxaVoice {
  speaker: string;
  name: string;
  /** Com es presenta als comentaris: «l’Elia», «en Grau». */
  intro: string;
}

/** Les vuit veus de Matxa, en parelles: una de femenina i una de masculina per accent. */
export const VOICE_PAIRS: Record<Accent, { label: string; ella: MatxaVoice; ell: MatxaVoice }> = {
  central: {
    label: 'Central (Elia i Grau)',
    ella: { speaker: 'elia', name: 'Elia', intro: 'l’Elia' },
    ell: { speaker: 'grau', name: 'Grau', intro: 'en Grau' },
  },
  'nord-occidental': {
    label: 'Nord-occidental (Emma i Pere)',
    ella: { speaker: 'emma', name: 'Emma', intro: 'l’Emma' },
    ell: { speaker: 'pere', name: 'Pere', intro: 'en Pere' },
  },
  valencia: {
    label: 'Valencià (Gina i Lluc)',
    ella: { speaker: 'gina', name: 'Gina', intro: 'la Gina' },
    ell: { speaker: 'lluc', name: 'Lluc', intro: 'en Lluc' },
  },
  balear: {
    label: 'Balear (Olga i Quim)',
    ella: { speaker: 'olga', name: 'Olga', intro: 'l’Olga' },
    ell: { speaker: 'quim', name: 'Quim', intro: 'en Quim' },
  },
};

export function isAccent(value: unknown): value is Accent {
  return typeof value === 'string' && value in VOICE_PAIRS;
}

/* ---------- Flux SSE de Gradio ---------- */

interface GradioEvent {
  msg?: string;
  event_id?: string;
  success?: boolean;
  output?: { data?: unknown[] };
}

/** Separa un flux SSE en esdeveniments JSON; retorna també el tros final incomplet. */
export function parseSse(buffer: string): { events: GradioEvent[]; rest: string } {
  const parts = buffer.split(/\r?\n\r?\n/);
  const rest = parts.pop() ?? '';
  const events: GradioEvent[] = [];
  for (const block of parts) {
    const data = block
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim())
      .join('\n');
    if (!data) continue;
    try {
      events.push(JSON.parse(data) as GradioEvent);
    } catch {
      // Línia que no és JSON: es descarta.
    }
  }
  return { events, rest };
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export interface MatxaClient {
  /** Sintetitza el text i retorna l'adreça del WAV. */
  synthesize(text: string, accent: Accent, speaker: string, signal?: AbortSignal): Promise<string>;
}

export function createMatxaClient(doFetch: Fetch = (input, init) => fetch(input, init), base = MATXA_BASE_URL): MatxaClient {
  /* Una sessió per accent; les crides d'una sessió van en fila. */
  const sessions = new Map<Accent, { hash: string; chain: Promise<unknown>; ready: Promise<unknown> | null }>();

  function session(accent: Accent) {
    let s = sessions.get(accent);
    if (!s) {
      s = { hash: `remigi${Math.random().toString(36).slice(2, 12)}`, chain: Promise.resolve(), ready: null };
      sessions.set(accent, s);
    }
    return s;
  }

  async function completed(response: Response, eventId: string | undefined): Promise<GradioEvent> {
    const matches = (event: GradioEvent) =>
      event.msg === 'process_completed' && (!eventId || event.event_id === eventId);
    if (response.body && typeof response.body.getReader === 'function') {
      const reader = response.body.getReader();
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
        void reader.cancel().catch(() => undefined);
      }
      const tail = parseSse(`${buffer}\n\n`).events.find(matches);
      if (tail) return tail;
      throw new Error('stream-ended');
    }
    const found = parseSse(`${await response.text()}\n\n`).events.find(matches);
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
    const response = await doFetch(`${base}/gradio_api/queue/data?session_hash=${encodeURIComponent(hash)}`, { signal });
    if (!response.ok) throw new Error(`data-${response.status}`);
    const event = await completed(response, joined?.event_id);
    if (!event.success || !event.output?.data) throw new Error('failed');
    return event.output.data;
  }

  return {
    async synthesize(text, accent, speaker, signal) {
      const clean = text.slice(0, MAX_CHARS).trim();
      if (!clean) throw new Error('empty');
      const attempt = async (retry: boolean): Promise<string> => {
        const s = session(accent);
        const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
          const run = s.chain.then(task, task);
          s.chain = run.catch(() => undefined);
          return run;
        };
        s.ready ??= enqueue(() => call(s.hash, FN_ACCENT, [accent], signal));
        try {
          await s.ready;
          const out = await enqueue(() =>
            call(s.hash, FN_PREDICT, [clean, accent, speaker, TEMPERATURE, LENGTH_SCALE], signal),
          );
          const file = out[0] as { url?: string; path?: string } | undefined;
          const url = file?.url ?? (file?.path ? `${base}/gradio_api/file=${file.path}` : null);
          if (!url) throw new Error('no-audio');
          return url;
        } catch (error) {
          // Sessió caducada al servidor: se'n fa una de nova, un sol cop.
          sessions.delete(accent);
          if (retry && !signal?.aborted) return attempt(false);
          throw error;
        }
      };
      return attempt(true);
    },
  };
}

/* ---------- El locutor: Matxa, la veu del dispositiu o el rètol ---------- */

export type VoiceSource = 'matxa' | 'dispositiu' | 'cap';

export interface SpeakRequest {
  text: string;
  accent: Accent;
  speaker: 'ella' | 'ell';
  /** Volum de la veu, de 0 a 1. */
  volume: number;
}

/** Temps de lectura d'un comentari sense veu (≈ 15 caràcters per segon, mínim 2 s). */
export function readingMs(text: string): number {
  return Math.max(2000, Math.round((text.length / 15) * 1000));
}

export interface Announcer {
  /** Prepara l'àudio per endavant (mentre es diu el comentari anterior). */
  prefetch(request: SpeakRequest): void;
  /** Diu el comentari i resol quan s'acaba (o quan s'atura). */
  speak(request: SpeakRequest): Promise<VoiceSource>;
  /** Talla el que soni. */
  stop(): void;
  /** D'on ha sortit l'última veu. */
  lastSource(): VoiceSource;
}

export function createAnnouncer(client: MatxaClient = createMatxaClient(), now: () => number = Date.now): Announcer {
  const cache = new Map<string, Promise<string>>();
  let cooldownUntil = 0;
  let current: HTMLAudioElement | null = null;
  let finishCurrent: (() => void) | null = null;
  let last: VoiceSource = 'cap';
  /* Cada `stop` en canvia el número: una frase que arriba tard ja no sona. */
  let generation = 0;

  const keyOf = (r: SpeakRequest) => `${r.accent}|${r.speaker}|${r.text}`;

  function synth(request: SpeakRequest): Promise<string> {
    const key = keyOf(request);
    let pending = cache.get(key);
    if (!pending) {
      const voice = VOICE_PAIRS[request.accent][request.speaker];
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = setTimeout(() => controller?.abort(), SYNTH_TIMEOUT_MS * 2);
      pending = client
        .synthesize(request.text, request.accent, voice.speaker, controller?.signal)
        .finally(() => clearTimeout(timer));
      pending.catch(() => cache.delete(key));
      cache.set(key, pending);
      if (cache.size > 30) cache.delete(cache.keys().next().value as string);
    }
    return pending;
  }

  function playUrl(url: string, volume: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const audio = new Audio(url);
      audio.volume = Math.max(0, Math.min(1, volume));
      current = audio;
      const done = () => {
        if (current === audio) current = null;
        finishCurrent = null;
        resolve();
      };
      finishCurrent = done;
      audio.onended = done;
      audio.onerror = () => {
        if (current === audio) current = null;
        finishCurrent = null;
        reject(new Error('audio'));
      };
      audio.play().catch(reject);
    });
  }

  function deviceVoice(request: SpeakRequest): Promise<boolean> {
    const synthApi = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    if (!synthApi || typeof SpeechSynthesisUtterance === 'undefined') return Promise.resolve(false);
    const voices = synthApi.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith('ca'));
    if (voices.length === 0) return Promise.resolve(false);
    return new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(request.text);
      utterance.lang = 'ca-ES';
      // Dues veus diferents encara que el dispositiu només en tingui una: to més alt o més greu.
      utterance.voice = voices[request.speaker === 'ell' && voices.length > 1 ? 1 : 0];
      utterance.pitch = request.speaker === 'ell' ? 0.8 : 1.15;
      utterance.volume = request.volume;
      finishCurrent = () => {
        finishCurrent = null;
        resolve(true);
      };
      utterance.onend = () => finishCurrent?.();
      utterance.onerror = () => {
        finishCurrent = null;
        resolve(false);
      };
      synthApi.speak(utterance);
    });
  }

  return {
    prefetch(request) {
      if (now() < cooldownUntil) return;
      synth(request).catch(() => undefined);
    },
    async speak(request) {
      const mine = generation;
      if (now() >= cooldownUntil) {
        try {
          const url = await Promise.race([
            synth(request),
            new Promise<string>((_, reject) => setTimeout(() => reject(new Error('timeout')), SYNTH_TIMEOUT_MS)),
          ]);
          if (mine !== generation) return last;
          await playUrl(url, request.volume);
          last = 'matxa';
          return last;
        } catch {
          if (mine !== generation) return last;
          cooldownUntil = now() + COOLDOWN_MS;
        }
      }
      if (mine !== generation) return last;
      if (await deviceVoice(request)) {
        last = 'dispositiu';
        return last;
      }
      last = 'cap';
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, readingMs(request.text));
        finishCurrent = () => {
          clearTimeout(timer);
          finishCurrent = null;
          resolve(undefined);
        };
      });
      return last;
    },
    stop() {
      generation += 1;
      if (current) {
        current.pause();
        current = null;
      }
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // res
      }
      finishCurrent?.();
    },
    lastSource: () => last,
  };
}
