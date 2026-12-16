/**
 * El reproductor de la música de piano dels jocs: toca sense fi el que compon
 * `compositor.ts` amb les mostres del piano de cua (`public/piano-cua/`, el
 * Grand Piano de GeneralUser GS que fa servir el Piano New Age de
 * l'Skagenerator; vegeu `tools/mostres-piano-cua.mjs`). Només piano: cap altre
 * instrument.
 *
 * - **Sempre una peça nova**: cada vegada que comença, una llavor nova
 *   (`crypto`), que no sigui cap de les 500 darreres que han sonat en aquest
 *   aparell. Com que el compositor és determinista, la llavor és tota la peça.
 * - **Infinita**: compon un fragment (8 compassos) quan en queden menys de
 *   8 s per sonar i programa les notes amb un segon d'avançada.
 * - **Una sola peça alhora** per a tota l'app. Qui la demana la «reclama»
 *   (`claim`) i, en sortir, la deixa (`release`); si en mig segon un altre la
 *   reclama per al mateix joc i la mateixa edat (de la partida a la pausa entre
 *   partides, per exemple), continua sense tall.
 * - Amb l'app amagada s'atura on és i continua en tornar-hi.
 *
 * Les mostres es baixen el primer cop que cal (uns 2,4 MB, primer la
 * dinàmica suau i després la forta). El context d'àudio fa servir 32 kHz,
 * com les mostres, perquè la memòria del mòbil no s'ompli.
 */
import { composeFragment, createState, type Estat, type Fragment, type Inici } from './compositor';
import { perfilDe, type Edat, type Joc } from './perfils';

/** Les notes gravades (MIDI) i les dues dinàmiques (vegeu l'eina). */
export const SAMPLE_NOTES: readonly number[] = Array.from({ length: 24 }, (_, i) => 30 + i * 3);
export const LAYERS = { p: 46, f: 104 } as const;
type Layer = keyof typeof LAYERS;

export const SEEDS_KEY = 'remigi:piano-llavors';
const SEEDS_MAX = 500;

/** La mostra més propera (en semitons) a una nota. */
export function nearestSample(midi: number): number {
  return SAMPLE_NOTES.reduce((best, n) => (Math.abs(n - midi) < Math.abs(best - midi) ? n : best), SAMPLE_NOTES[0]);
}

/**
 * Quina dinàmica i quin guany per a una velocitat: per sota de 75, la suau;
 * a partir d'aquí, la forta (si ja és a punt). El guany segueix la corba de
 * volum del MIDI (una potència de la velocitat) respecte de la gravada.
 */
export function voiceFor(velocity: number, loud: boolean): { layer: Layer; gain: number } {
  const layer: Layer = velocity >= 75 && loud ? 'f' : 'p';
  const gain = Math.min(2.2, (Math.max(1, velocity) / LAYERS[layer]) ** 1.6);
  return { layer, gain };
}

/** Una llavor nova que no hagi sonat fa poc en aquest aparell. */
export function freshSeed(store: Pick<Storage, 'getItem' | 'setItem'> | null, random: () => number = defaultRandom): number {
  let used: number[] = [];
  try {
    const raw: unknown = JSON.parse(store?.getItem(SEEDS_KEY) ?? '[]');
    if (Array.isArray(raw)) used = raw.filter((x): x is number => typeof x === 'number');
  } catch {
    used = [];
  }
  let seed = 1 + Math.floor(random() * 2147483646);
  for (let k = 0; k < 20 && used.includes(seed); k++) seed = 1 + Math.floor(random() * 2147483646);
  try {
    store?.setItem(SEEDS_KEY, JSON.stringify([...used, seed].slice(-SEEDS_MAX)));
  } catch {
    // Sense emmagatzematge, també és nova (la probabilitat de repetir-la és ínfima).
  }
  return seed;
}

function defaultRandom(): number {
  try {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] / 4294967296;
  } catch {
    return Math.random();
  }
}

function safeStore(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/* ---------- El reproductor ---------- */

export interface Peticio {
  joc: Joc;
  edat: Edat;
  /** Volum, de 0 a 100. */
  volume: number;
  inici?: Inici;
  /** Tempo imposat pel joc (el Tretigis). */
  tempo?: number | null;
  /** Una peça diferent dins del mateix joc (el capítol del RemiCrack). */
  variant?: string;
}

export interface Sonant {
  joc: Joc;
  edat: Edat;
  seed: number;
  /** El fragment que sona ara. */
  info: Fragment['info'] | null;
}

interface Piece {
  key: string;
  joc: Joc;
  edat: Edat;
  state: Estat;
  bus: GainNode;
  /** Quan comença el fragment següent (temps del context). */
  cursor: number;
  queue: { time: number; end: number; midi: number; velocity: number }[];
  sources: Set<AudioBufferSourceNode>;
  /** Cinc posicions de l'estèreo (dels greus als aguts), cap al bus de la peça. */
  pans: StereoPannerNode[];
  frames: { start: number; info: Fragment['info'] }[];
}

const LOOKAHEAD = 1.2;
const COMPOSE_AHEAD = 8;
const TICK_MS = 200;
/** Volum màxim (amb el control al 100). La música dels jocs ha de quedar per sota dels efectes. */
const MAX_GAIN = 0.85;

function createEngine(baseUrl: string) {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let input: GainNode | null = null;
  const buffers = new Map<string, AudioBuffer>();
  let soft: Promise<void> | null = null;
  let loud = false;
  let piece: Piece | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let pendingStop: ReturnType<typeof setTimeout> | null = null;
  let volume = 60;
  let holds = new Set<string>();
  let listening = false;
  let failed = false;

  const gainFor = (v: number) => MAX_GAIN * (Math.max(0, Math.min(100, v)) / 100) ** 2;

  function context(): AudioContext | null {
    if (ctx) return ctx;
    if (failed || typeof window === 'undefined') return null;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor({ latencyHint: 'playback', sampleRate: 32000 });
    } catch {
      try {
        ctx = new Ctor();
      } catch {
        failed = true;
        return null;
      }
    }
    const c = ctx;
    master = c.createGain();
    master.gain.value = gainFor(volume);
    // Un compressor suau perquè els acords plens no saturin.
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 2.5;
    comp.attack.value = 0.01;
    comp.release.value = 0.3;
    master.connect(comp).connect(c.destination);
    // La sala: una reverberació curta i càlida (impuls generat, sense fitxers).
    input = c.createGain();
    const dry = c.createGain();
    dry.gain.value = 0.82;
    const wet = c.createGain();
    wet.gain.value = 0.32;
    const reverb = c.createConvolver();
    reverb.buffer = impulse(c, 2.4);
    input.connect(dry).connect(master);
    input.connect(reverb).connect(wet).connect(master);
    watch();
    return c;
  }

  function impulse(c: AudioContext, seconds: number): AudioBuffer {
    const length = Math.round(c.sampleRate * seconds);
    const buffer = c.createBuffer(2, length, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let low = 0;
      for (let i = 0; i < length; i++) {
        // Soroll filtrat (més fosc com més tard) amb una caiguda exponencial.
        const t = i / length;
        low += (Math.random() * 2 - 1 - low) * (0.5 - 0.42 * t);
        data[i] = low * Math.exp(-5.5 * t) * (i < c.sampleRate * 0.012 ? i / (c.sampleRate * 0.012) : 1);
      }
    }
    return buffer;
  }

  function watch() {
    if (listening || typeof document === 'undefined') return;
    listening = true;
    document.addEventListener('visibilitychange', applyHolds);
    // Si el navegador no la deixa sonar encara, en el primer toc.
    window.addEventListener('pointerdown', () => {
      if (ctx?.state === 'suspended' && piece && !document.hidden && !holds.size) void ctx.resume().catch(() => {});
    });
  }

  function applyHolds() {
    if (!ctx) return;
    if (document.hidden || holds.size || !piece) void ctx.suspend().catch(() => {});
    else void ctx.resume().catch(() => {});
  }

  async function fetchLayer(c: AudioContext, layer: Layer) {
    await Promise.all(
      SAMPLE_NOTES.map(async (midi) => {
        try {
          const response = await fetch(`${baseUrl}${midi}-${layer}.mp3`);
          if (!response.ok) return;
          buffers.set(`${midi}-${layer}`, await c.decodeAudioData(await response.arrayBuffer()));
        } catch {
          // Una mostra que no arriba: la nota sona amb la del costat.
        }
      }),
    );
  }

  function load(c: AudioContext): Promise<void> {
    soft ??= fetchLayer(c, 'p').then(() => {
      // La dinàmica forta, després i només si l'aparell té memòria de sobres.
      const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
      if (memory === undefined || memory > 3) void fetchLayer(c, 'f').then(() => (loud = true));
    });
    return soft;
  }

  function bufferFor(midi: number, layer: Layer): { buffer: AudioBuffer; root: number } | null {
    const order = [...SAMPLE_NOTES].sort((a, b) => Math.abs(a - midi) - Math.abs(b - midi));
    for (const root of order.slice(0, 3)) {
      const buffer = buffers.get(`${root}-${layer}`) ?? buffers.get(`${root}-p`);
      if (buffer) return { buffer, root };
    }
    return null;
  }

  function playNote(p: Piece, n: Piece['queue'][number]) {
    const c = ctx;
    if (!c) return;
    const { layer, gain } = voiceFor(n.velocity, loud);
    const sample = bufferFor(n.midi, layer);
    if (!sample) return;
    const src = c.createBufferSource();
    src.buffer = sample.buffer;
    src.playbackRate.value = 2 ** ((n.midi - sample.root) / 12);
    const env = c.createGain();
    const start = Math.max(n.time, c.currentTime);
    env.gain.setValueAtTime(gain, start);
    // L'apagador: la corda s'apaga en uns 100 ms en deixar la tecla (o el pedal).
    const end = Math.max(start + 0.05, n.end);
    env.gain.setTargetAtTime(0, end, 0.09);
    src.connect(env).connect(p.pans[Math.max(0, Math.min(4, Math.round((n.midi - 64) / 12) + 2))]);
    src.start(start);
    src.stop(Math.min(end + 0.7, start + sample.buffer.duration / src.playbackRate.value));
    p.sources.add(src);
    src.onended = () => {
      p.sources.delete(src);
      env.disconnect();
    };
  }

  function tick() {
    const c = ctx;
    const p = piece;
    if (!c || !p || c.state !== 'running') return;
    // Si la pestanya s'ha adormit, no es recupera el temps perdut: es continua des d'ara.
    if (p.cursor < c.currentTime - 0.5 && !p.queue.length) p.cursor = c.currentTime + 0.1;
    while (p.cursor < c.currentTime + COMPOSE_AHEAD) {
      const fragment = composeFragment(p.state);
      for (const n of fragment.notes) p.queue.push({ time: p.cursor + n.time, end: p.cursor + n.end, midi: n.midi, velocity: n.velocity });
      p.frames.push({ start: p.cursor, info: fragment.info });
      if (p.frames.length > 4) p.frames.shift();
      p.cursor += fragment.seconds;
    }
    p.queue.sort((a, b) => a.time - b.time);
    const horizon = c.currentTime + LOOKAHEAD;
    let k = 0;
    while (k < p.queue.length && p.queue[k].time < horizon) {
      const n = p.queue[k++];
      if (n.end > c.currentTime) playNote(p, n);
    }
    p.queue.splice(0, k);
  }

  function fadeOut(p: Piece, seconds = 0.8) {
    const c = ctx;
    if (!c) return;
    const now = c.currentTime;
    p.bus.gain.cancelScheduledValues(now);
    p.bus.gain.setValueAtTime(p.bus.gain.value, now);
    p.bus.gain.linearRampToValueAtTime(0, now + seconds);
    p.queue = [];
    setTimeout(() => {
      for (const src of p.sources) {
        try {
          src.stop();
        } catch {
          // Ja s'havia aturat.
        }
      }
      p.sources.clear();
      for (const pan of p.pans) pan.disconnect();
      p.bus.disconnect();
    }, seconds * 1000 + 100);
  }

  function stop() {
    if (pendingStop) clearTimeout(pendingStop);
    pendingStop = null;
    if (timer) clearInterval(timer);
    timer = null;
    if (piece) fadeOut(piece);
    piece = null;
    // Quan s'ha acabat d'esvair, el context dorm (no gasta bateria).
    setTimeout(() => {
      if (!piece && ctx) void ctx.suspend().catch(() => {});
    }, 1100);
  }

  function start(req: Peticio) {
    const c = context();
    if (!c || !master || !input) return;
    const key = `${req.joc}:${req.edat}:${req.variant ?? ''}`;
    if (pendingStop) clearTimeout(pendingStop);
    pendingStop = null;
    volume = req.volume;
    master.gain.setTargetAtTime(gainFor(volume), c.currentTime, 0.05);
    if (piece?.key === key) {
      piece.state.tempo = req.tempo ?? piece.state.tempo;
      applyHolds();
      return;
    }
    if (piece) fadeOut(piece);
    const estil = perfilDe(req.joc, req.edat).estil;
    const state = createState(estil, freshSeed(safeStore()), req.inici ?? {});
    if (req.tempo) state.tempo = Math.max(estil.bpm[0], Math.min(estil.bpm[1], req.tempo));
    const bus = c.createGain();
    bus.gain.setValueAtTime(0, c.currentTime);
    // Cada peça entra a poc a poc (i la de abans s'esvaeix alhora).
    bus.gain.linearRampToValueAtTime(1, c.currentTime + 1.2);
    bus.connect(input);
    // Els greus a l'esquerra i els aguts a la dreta, com assegut davant del piano.
    const pans = [0, 1, 2, 3, 4].map((i) => {
      const pan = c.createStereoPanner();
      pan.pan.value = (i - 2) * 0.12;
      pan.connect(bus);
      return pan;
    });
    const p: Piece = { key, joc: req.joc, edat: req.edat, state, bus, cursor: c.currentTime + 0.25, queue: [], sources: new Set(), pans, frames: [] };
    piece = p;
    applyHolds();
    void load(c).then(() => {
      if (piece !== p) return;
      p.cursor = Math.max(p.cursor, c.currentTime + 0.2);
      if (!timer) timer = setInterval(tick, TICK_MS);
      tick();
    });
  }

  return {
    /** Comença (o continua, si ja sona) la música d'un joc. S'ha de cridar després d'un gest de la persona. */
    claim(req: Peticio) {
      start(req);
    },
    /** Deixa la música d'un joc: s'atura si en mig segon ningú no la torna a reclamar. */
    release(joc: Joc) {
      if (!piece || piece.joc !== joc) return;
      if (pendingStop) clearTimeout(pendingStop);
      pendingStop = setTimeout(stop, 500);
    },
    stop,
    setVolume(v: number) {
      volume = v;
      if (ctx && master) master.gain.setTargetAtTime(gainFor(v), ctx.currentTime, 0.08);
    },
    /** El Tretigis: el tempo (negres per minut) segons la velocitat de caiguda. */
    setTempo(bpm: number | null) {
      if (!piece) return;
      const [lo, hi] = piece.state.estil.bpm;
      piece.state.tempo = bpm == null ? null : Math.max(lo, Math.min(hi, bpm));
    },
    /** Atura la música mentre duri un motiu (un vídeo, un menú…) i la reprèn quan ja no n'hi ha cap. */
    hold(reason: string, on: boolean) {
      holds = new Set(holds);
      if (on) holds.add(reason);
      else holds.delete(reason);
      applyHolds();
    },
    playing(): Sonant | null {
      if (!piece) return null;
      const now = ctx?.currentTime ?? 0;
      const frame = [...piece.frames].reverse().find((f) => f.start <= now) ?? piece.frames[0] ?? null;
      return { joc: piece.joc, edat: piece.edat, seed: piece.state.seed, info: frame?.info ?? null };
    },
  };
}

export type PianoEngine = ReturnType<typeof createEngine>;

let engine: PianoEngine | null = null;

/** El reproductor de tota l'app (es crea el primer cop que cal). */
export function pianoEngine(): PianoEngine {
  engine ??= createEngine(`${import.meta.env.BASE_URL}piano-cua/`);
  return engine;
}
