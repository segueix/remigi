import type { LocalVoice, VoicePart } from './toti';
import { chunks } from './totiAudio';
import type { Line, Speaker } from './commentary';
import type { VoiceStore } from './voiceStore';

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
 * Es fan unes quantes frases alhora (`MATXA.PARALLEL`, una sessió cadascuna)
 * i la que ha de sonar passa davant de les que es preparen per endavant.
 *
 * Amb en Toti activat, els torns del segon comentarista es generen al dispositiu.
 * Per a Matxa, si no hi ha xarxa o el servei dorm, la retransmissió s'espera
 * i hi torna a provar fins que respon (com la Lliga de llegendes TV). La TV no fa
 * servir les veus del sistema operatiu.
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
  DOWNLOAD_TIMEOUT_MS: 12000,
  PLAY_TIMEOUT_MS: 90000,
  CACHE_SIZE: 160,
  /**
   * Frases que se sintetitzen alhora, cadascuna amb la seva sessió de Gradio
   * (dins d'una sessió, Gradio les fa d'una en una).
   */
  PARALLEL: 3,
} as const;

/**
 * El text tal com l'ha de llegir Matxa: els símbols que la veu no sap dir
 * es diuen amb paraules («90 %» → «90 per cent»).
 */
export function speakable(text: string): string {
  return text
    .replace(/\s*%/g, ' per cent')
    .replace(/\s*·\s*/g, ', ')
    .replace(/#(\d)/g, 'número $1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** La veu de Matxa de cada comentarista. */
export const MATXA_SPEAKER: Record<Speaker, string> = { elia: 'elia', grau: 'grau' };

/** Veus activades (Matxa amb en Toti opcional), o només text. */
export type VoiceMode = 'matxa' | 'cap';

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

/* ---------- El locutor de la TV ---------- */

/**
 * Esperes entre intents quan Matxa no respon (la demo de Hugging Face de
 * vegades dorm i triga a despertar-se). Després de l'última, es continua
 * provant amb aquesta mateixa espera.
 */
export const RETRY_DELAYS_MS = [2000, 4000, 8000, 15000] as const;

/**
 * Prepara el guió en paral·lel i només compta el tram inicial seguit que ja
 * es pot reproduir. Si una frase falla, es recupera abans de seguir amb la cua.
 */
export async function prepareSummaryVoices(
  script: readonly Line[],
  announcer: Pick<Announcer, 'ready'>,
  signal: AbortSignal,
  onProgress: (done: number) => void,
): Promise<void> {
  const ready = script.map(() => false);
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (!signal.aborted && next < script.length) {
      const index = next++;
      const line = script[index];
      for (let attempt = 0; !signal.aborted; attempt++) {
        const available = await announcer.ready(line.text, line.speaker);
        if (signal.aborted) return;
        if (available) {
          ready[index] = true;
          if (index === done) {
            while (ready[done]) done++;
            onProgress(done);
          }
          break;
        }
        await retryWait(RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)], signal);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(MATXA.PARALLEL, script.length) }, worker));
}

function retryWait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener('abort', finish, { once: true });
  });
}

export interface Announcer {
  /** Prepara (sintetitza per endavant) una frase que es dirà aviat. */
  prepare(text: string, speaker: Speaker, reuseAudio?: boolean): void;
  /**
   * Prepara una frase i espera que estigui a punt per sonar: `true` si ho
   * està, `false` si Matxa no ha respost (llavors `speak` hi tornarà a provar).
   * Sense veus, `true` de seguida.
   */
  ready(text: string, speaker: Speaker): Promise<boolean>;
  /**
   * Diu la frase amb Matxa; es resol quan s'acaba (o quan es talla). Si Matxa
   * no respon, s'hi torna a provar fins que respon: com a la Lliga de
   * llegendes TV, la retransmissió s'espera, i mai no surt cap altra veu.
   */
  speak(text: string, speaker: Speaker, reuseAudio?: boolean): Promise<void>;
  /** Talla el que s'estigui dient (i les esperes pendents). */
  cancel(): void;
  setMode(mode: VoiceMode): void;
  useGrau?(): void;
  dispose?(): void;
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

export interface AnnouncerEvents {
  /** Matxa no respon i s'està esperant per tornar-hi (`false` quan respon o es talla). */
  onWaiting?(waiting: boolean): void;
  /** Espera (per als tests). */
  sleep?(ms: number): Promise<void>;
  /**
   * Baixa l'àudio sintetitzat perquè en sonar no hagi d'esperar la xarxa.
   */
  prefetch?(url: string, signal: AbortSignal): Promise<Blob>;
  voiceStore?: VoiceStore;
  toti?: LocalVoice;
  onTotiFailure?(): void;
}

/** Baixa un àudio perquè es pugui reproduir des del dispositiu. */
export async function fetchAudioLocally(url: string, signal: AbortSignal): Promise<Blob> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`àudio ${response.status}`);
  const audio = await response.blob();
  if (!audio.size || audio.type.startsWith('text/')) throw new Error('àudio invàlid');
  return audio;
}

export function createAnnouncer(
  mode: VoiceMode,
  clients: MatxaClient | readonly MatxaClient[] = Array.from({ length: MATXA.PARALLEL }, () => createMatxaClient()),
  events: AnnouncerEvents = {},
): Announcer {
  let current = mode;
  let stopCurrent: (() => void) | null = null;
  /*
   * Cada `cancel()` passa a una generació nova: una frase que encara
   * s'estava sintetitzant (o esperant un nou intent) quan s'ha tallat (pausa,
   * tornar enrere, sortir) ja no sona.
   */
  let generation = 0;
  let wakeSleep: (() => void) | null = null;
  const cache = new Map<string, Promise<string>>();
  let local = events.toti;
  let stopId = 0;
  const isToti = (speaker: Speaker) => speaker === 'grau' && local;
  const keyOf = (text: string, speaker: Speaker) => `${isToti(speaker) ? 'toti-v1' : speaker}|${text}`;
  const sleep =
    events.sleep ??
    ((ms: number) =>
      new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, ms);
        wakeSleep = () => {
          clearTimeout(timer);
          resolve();
        };
      }));

  /*
   * La cua de síntesi. Cada client (una sessió de Gradio) fa una frase alhora,
   * i la frase que ha de sonar ara (`speak`) passa davant de les que es
   * preparen per endavant (`prepare`, `ready`). El temps màxim compta des que
   * la frase comença a sintetitzar-se, no des que entra a la cua: així una
   * cua llarga de preparació no fa caducar les frases.
   */
  const pool = Array.isArray(clients) ? [...clients] : [clients as MatxaClient];
  const idle = pool.map((_, i) => i);
  interface Job {
    key: string;
    text: string;
    speaker: Speaker;
    urgent: boolean;
    resolve(url: string): void;
    reject(error: unknown): void;
  }
  const queue: Job[] = [];
  const checkingStorage = new Map<string, { urgent: boolean }>();

  function discard(key: string, promise: Promise<string>): void {
    if (cache.get(key) !== promise) return;
    cache.delete(key);
    void promise.then((url) => {
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    }).catch(() => {});
  }

  function pump() {
    while (idle.length > 0 && queue.length > 0) {
      const at = queue.findIndex((job) => job.urgent);
      const job = queue.splice(at >= 0 ? at : 0, 1)[0];
      const slot = idle.shift()!;
      const controller = new AbortController();
      withTimeout<string>(pool[slot].synthesize(speakable(job.text), job.speaker, controller.signal), MATXA.SYNTH_TIMEOUT_MS)
        .then(job.resolve, (error: unknown) => {
          controller.abort();
          job.reject(error);
        })
        .finally(() => {
          idle.push(slot);
          pump();
        });
    }
  }

  function switchToGrau() {
    const previous = local;
    local = undefined;
    previous?.stop();
    for (const [k, p] of cache) if (k.startsWith('toti-v1|')) discard(k, p);
  }

  const turns = new Map<string, number>();
  function partsOf(text: string, speaker: Speaker): { text: string; part?: VoicePart }[] {
    if (!isToti(speaker)) return [{ text }];
    if (!turns.has(text)) turns.set(text, turns.size + 1);
    const turn = turns.get(text)!;
    const pieces = chunks(text);
    return pieces.map((piece, index) => ({
      text: piece,
      part: { turn, index: index + 1, total: pieces.length },
    }));
  }

  function synth(text: string, speaker: Speaker, urgent: boolean, reuseAudio = false, part?: VoicePart): Promise<string> {
    const key = keyOf(text, speaker);
    let promise = cache.get(key);
    if (promise) {
      // Si encara és a la cua, ara passa davant.
      if (urgent) {
        if (isToti(speaker)) local?.promote(text);
        const waiting = queue.find((job) => job.key === key);
        if (waiting) waiting.urgent = true;
        const checking = checkingStorage.get(key);
        if (checking) checking.urgent = true;
      }
      return promise;
    }
    const engine = isToti(speaker);
    const version = stopId;
    const pending = (async () => {
      const store = reuseAudio ? events.voiceStore : undefined;
      if (store) {
        const priority = { urgent };
        checkingStorage.set(key, priority);
        const saved = await store.get(key).catch(() => undefined);
        if (checkingStorage.get(key) === priority) checkingStorage.delete(key);
        if (saved?.size) return URL.createObjectURL(saved);
        urgent = priority.urgent;
      }
      if (engine) {
        if (!part || version !== stopId || engine !== local) throw new Error('cancel·lat');
        try {
          const audio = await engine.generate(text, urgent, part);
          await store?.put(key, audio).catch(() => {});
          return URL.createObjectURL(audio);
        } catch (error) {
          if (local && current === 'matxa' && !(error instanceof Error && error.name === 'AbortError')) {
            switchToGrau();
            events.onTotiFailure?.();
          }
          throw error;
        }
      }
      const url = await new Promise<string>((resolve, reject) => {
        queue.push({ key, text, speaker, urgent, resolve, reject });
        pump();
      });
      if (!events.prefetch) return url;
      const controller = new AbortController();
      try {
        const audio = await withTimeout(events.prefetch(url, controller.signal), MATXA.DOWNLOAD_TIMEOUT_MS);
        await store?.put(key, audio).catch(() => {});
        return URL.createObjectURL(audio);
      } catch (error) {
        controller.abort();
        throw error;
      }
    })();
    void pending.catch(() => discard(key, pending));
    cache.set(key, pending);
    while (cache.size > MATXA.CACHE_SIZE) {
      const [oldest, evicted] = cache.entries().next().value!;
      discard(oldest, evicted);
    }
    return pending;
  }

  // Si el dispositiu perd WebGPU, prepara la mateixa frase amb la clau d’en Grau.
  async function prepareVoice(text: string, speaker: Speaker, reuseAudio = false) {
    const engine = isToti(speaker);
    const version = stopId;
    try {
      // Posem els fragments a la cua en ordre. «A punt» continua comptant comentaris sencers.
      await Promise.all(partsOf(text, speaker).map((piece) =>
        synth(piece.text, speaker, false, reuseAudio, piece.part),
      ));
    } catch (error) {
      if (!engine || local || current !== 'matxa' || version !== stopId) throw error;
      await synth(text, speaker, false, reuseAudio);
    }
  }

  function playUrl(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const audio = new Audio(url);
      let done = false;
      const finish = (error?: unknown) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        audio.onended = null;
        audio.onerror = null;
        stopCurrent = null;
        if (error === undefined) resolve();
        else {
          audio.pause();
          reject(error);
        }
      };
      const timer = setTimeout(() => finish(new Error('temps de reproducció exhaurit')), MATXA.PLAY_TIMEOUT_MS);
      stopCurrent = () => {
        audio.pause();
        finish();
      };
      audio.onended = () => finish();
      audio.onerror = () => finish(new Error('àudio'));
      void audio.play().catch((error: unknown) => finish(error ?? new Error('àudio')));
    });
  }

  return {
    prepare(text, speaker, reuseAudio) {
      if (current === 'matxa') void prepareVoice(text, speaker, reuseAudio).catch(() => {});
    },
    async ready(text, speaker) {
      if (current !== 'matxa') return true;
      try {
        await prepareVoice(text, speaker);
        return true;
      } catch {
        return false;
      }
    },
    async speak(text, speaker, reuseAudio) {
      if (current === 'cap') return;
      const mine = generation;
      const stale = () => mine !== generation || current !== 'matxa';
      const parts = partsOf(text, speaker);
      for (let i = 0, attempt = 0; i < parts.length && !stale(); ) {
        // Si en Grau pren el relleu, només ha de dir el que falta.
        const part = local ? parts[i].part : undefined;
        const line = part ? parts[i].text : i === 0 ? text : parts.slice(i).map((p) => p.text).join(' ');
        const key = keyOf(line, speaker);
        const pending = synth(line, speaker, true, reuseAudio, part);
        let url: string | undefined;
        try {
          url = await pending;
          if (stale()) return;
          if (key !== keyOf(line, speaker)) continue;
          if (attempt > 0) events.onWaiting?.(false);
          const next = parts[i + 1];
          if (part && next) {
            // Si el comentari no estava preparat, avancem igualment el fragment següent.
            void synth(next.text, speaker, true, reuseAudio, next.part).catch(() => {});
          }
          await playUrl(url);
          if (!part) return;
          i++;
          attempt = 0;
        } catch (error) {
          if (stale()) return;
          // Si l'àudio és dolent, el següent intent l'ha de tornar a generar.
          if (!(error instanceof Error && error.name === 'NotAllowedError')) {
            if (url && reuseAudio) await events.voiceStore?.remove(key).catch(() => {});
            discard(key, pending);
            // Si el navegador no pot reproduir el WAV, no el regenerem en bucle.
            if (part && url && local && !stale()) {
              switchToGrau();
              events.onTotiFailure?.();
            }
          }
          if (stale()) return;
          if (key !== keyOf(line, speaker)) continue;
          // Matxa no respon (o el so no ha pogut sonar): s'espera i s'hi torna.
          events.onWaiting?.(true);
          await sleep(RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)]);
          attempt++;
        }
      }
    },
    cancel() {
      generation++;
      stopCurrent?.();
      stopCurrent = null;
      wakeSleep?.();
      wakeSleep = null;
      events.onWaiting?.(false);
    },
    setMode(next) {
      current = next;
      if (next === 'cap') {
        this.cancel();
        stopId++;
        local?.stop();
      }
    },
    useGrau: switchToGrau,
    dispose() {
      this.cancel();
      stopId++;
      local?.stop();
      for (const [k, p] of cache) discard(k, p);
    },
  };
}
