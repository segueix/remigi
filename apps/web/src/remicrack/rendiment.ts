/**
 * El mode lleuger del RemiCrack, per als mòbils de gama baixa
 * (`docs/REMICRACK.md`, «Mòbils de gama baixa»).
 *
 * - **Com es decideix**: amb el que el navegador diu del mòbil (memòria i
 *   nuclis, i si té activat l'estalvi de dades) i, si no n'hi ha prou, amb una
 *   mesura real: si en uns segons d'animació al camí o al tauler els fotogrames van lents,
 *   es passa a lleuger (i es recorda uns dies). Les pauses entre jugades
 *   queden fora de la mesura.
 * - **Què canvia**: es marca la pàgina amb `data-rc-lleuger`; els estils
 *   apaguen els efectes decoratius més costosos (desenfocaments, ombres amb
 *   filtre, animacions que no s'aturen, la neu i els llums del camí) i les
 *   explosions només escalen i s'esvaeixen. El camí té menys capítols a la
 *   memòria i el fons de la partida no es desenfoca.
 * - `remigi:remicrack:rendiment` pot forçar-ho: `lleuger` o `complet`.
 */
import { useSyncExternalStore } from 'react';

export type Tier = 'lleuger' | 'complet';
export type GraphicsMode = Tier | 'auto';

export const RENDIMENT_KEY = 'remigi:remicrack:rendiment';
/** Una baixada per fotogrames lents es recorda aquests dies (després es torna a mesurar). */
export const PROBE_DAYS = 14;
/** Fotogrames lents: la mitjana per sobre d'aquests ms (menys de ~36 per segon). */
export const SLOW_FRAME_MS = 28;

interface DeviceInfo {
  /** GB de memòria (Chrome i Android: 0,25–8; Safari no ho diu). */
  deviceMemory?: number;
  hardwareConcurrency?: number;
  saveData?: boolean;
}

/** Què diu el mòbil de si mateix: lleuger si té poca memòria, pocs nuclis o l'estalvi de dades. */
export function tierFromDevice({ deviceMemory, hardwareConcurrency, saveData }: DeviceInfo): Tier {
  if (saveData) return 'lleuger';
  if (deviceMemory !== undefined) {
    if (deviceMemory <= 2) return 'lleuger';
    if (deviceMemory <= 4 && hardwareConcurrency !== undefined && hardwareConcurrency <= 4) return 'lleuger';
    return 'complet';
  }
  // Sense la memòria (Safari, Firefox): només els de 2 nuclis o menys.
  if (hardwareConcurrency !== undefined && hardwareConcurrency <= 2) return 'lleuger';
  return 'complet';
}

/** La decisió desada: forçada (`lleuger`/`complet`) o una baixada per fotogrames lents, que caduca. */
function readStored(now: number): Tier | null {
  try {
    const raw = localStorage.getItem(RENDIMENT_KEY);
    if (raw === 'lleuger' || raw === 'complet') return raw;
    const data = raw ? (JSON.parse(raw) as { lent?: number }) : null;
    if (data && typeof data.lent === 'number' && now - data.lent < PROBE_DAYS * 86_400_000) return 'lleuger';
  } catch {
    // Res: es decideix pel mòbil.
  }
  return null;
}

function deviceInfo(): DeviceInfo {
  // Fora del navegador (les proves amb Node), sempre complet: el resultat no ha de dependre de la màquina.
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return {};
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return { deviceMemory: nav.deviceMemory, hardwareConcurrency: nav.hardwareConcurrency, saveData: nav.connection?.saveData };
}

let tier: Tier | null = null;
let preference: GraphicsMode | undefined;

export function graphicsMode(): GraphicsMode {
  if (preference) return preference;
  try {
    const raw = localStorage.getItem(RENDIMENT_KEY);
    if (raw === 'lleuger' || raw === 'complet') return raw;
  } catch {
    // Sense emmagatzematge.
  }
  return 'auto';
}

/** En tornar a automàtic es torna a mesurar, sense perdre la partida. */
export function setGraphicsMode(mode: GraphicsMode): void {
  preference = mode;
  samples.mapa.length = samples.joc.length = 0;
  try {
    if (mode === 'auto') localStorage.removeItem(RENDIMENT_KEY);
    else localStorage.setItem(RENDIMENT_KEY, mode);
  } catch {
    // La preferència només val per a la sessió.
  }
  setTier(mode === 'auto' ? tierFromDevice(deviceInfo()) : mode);
}

const listeners = new Set<() => void>();

/** El mode d'aquest mòbil (es calcula una vegada). */
export function currentTier(): Tier {
  tier ??= readStored(Date.now()) ?? tierFromDevice(deviceInfo());
  return tier;
}

export const isLight = () => currentTier() === 'lleuger';

function setTier(next: Tier) {
  if (tier === next) return;
  tier = next;
  applyTier();
  listeners.forEach((fn) => fn());
}

/** Marca la pàgina (`<html data-rc-lleuger>`) perquè els estils del RemiCrack se simplifiquin. */
export function applyTier(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.toggleAttribute('data-rc-lleuger', isLight());
}

/** Per als components: el mode actual, i es tornen a pintar si canvia. */
export function useLight(): boolean {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    isLight,
    () => false,
  );
}

/** Mitjana dels intervals entre fotogrames, sense el 10 % més llarg (una pausa sola no compta). */
export function meanFrame(intervals: readonly number[]): number {
  if (!intervals.length) return 0;
  const sorted = [...intervals].sort((a, b) => a - b);
  const kept = sorted.slice(0, Math.max(1, Math.floor(sorted.length * 0.9)));
  return kept.reduce((sum, v) => sum + v, 0) / kept.length;
}

// Mostres independents: un mapa fluid no garanteix cascades fluides.
const samples = { mapa: [] as number[], joc: [] as number[] };
const SAMPLE_SIZE = 150;

/** Només mesurem mentre es veu el camí o s'anima una jugada. En tornar
 * a jugar conservem la mostra, però mai el temps d'espera del jugador. */
export function probeFrames(view: keyof typeof samples): (() => void) | undefined {
  const intervals = samples[view];
  if (intervals.length >= SAMPLE_SIZE || typeof window === 'undefined' || typeof requestAnimationFrame !== 'function') return;
  if (isLight() || !window.matchMedia?.('(any-pointer: coarse)').matches) return;
  if (graphicsMode() !== 'auto') return;

  let stalls = intervals.filter((ms) => ms >= 100).length;
  let last: number | undefined;
  let frame = 0;
  const step = (t: number) => {
    if (document.hidden) return;
    if (last !== undefined) {
      const ms = t - last;
      intervals.push(ms);
      if (ms >= 100) stalls++;
    }
    last = t;
    // La mitjana retallada amaga les congelacions curtes però recurrents.
    // Una sola pausa (p. ex., en girar el dispositiu) no canvia el mode.
    const stalled = stalls >= 4 || (intervals.length === 24 && meanFrame(intervals) > 50);
    if (!stalled && intervals.length < SAMPLE_SIZE) {
      frame = requestAnimationFrame(step);
      return;
    }
    if (stalled || meanFrame(intervals) > SLOW_FRAME_MS) {
      try {
        localStorage.setItem(RENDIMENT_KEY, JSON.stringify({ lent: Date.now() }));
      } catch {
        // Res: només per a aquesta sessió.
      }
      setTier('lleuger');
    } else if (view === 'joc') {
      // Una altra mostra per a les cascades llargues o els nivells més costosos.
      intervals.length = 0;
      stalls = 0;
      frame = requestAnimationFrame(step);
    }
  };
  // Evitem les primeres pintades del mapa. Al tauler comencem amb la jugada.
  const start = () => { frame = requestAnimationFrame(step); };
  const timer = view === 'mapa' ? window.setTimeout(start, 2500) : undefined;
  if (view === 'joc') start();
  return () => {
    window.clearTimeout(timer);
    cancelAnimationFrame(frame);
  };
}

/** Per a les proves: tornar a calcular-ho tot. */
export function resetTierForTests(): void {
  tier = null;
  preference = undefined;
  samples.mapa.length = samples.joc.length = 0;
}
