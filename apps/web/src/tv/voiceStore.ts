/** Àudios breus i reutilitzables de la Remigi TV. */
export interface VoiceStore {
  get(key: string): Promise<Blob | undefined>;
  put(key: string, audio: Blob): Promise<void>;
  remove(key: string): Promise<void>;
}

// Separada de la memòria cau del service worker, que es neteja en actualitzar l'app.
const CACHE = 'veus-remigi-tv-v1';

function request(key: string): string {
  return new URL(`./.veus-tv/${encodeURIComponent(key)}`, location.href).href;
}

export const reusableVoices: VoiceStore = {
  async get(key) {
    const response = await (await caches.open(CACHE)).match(request(key));
    return response?.blob();
  },
  async put(key, audio) {
    await (await caches.open(CACHE)).put(request(key), new Response(audio));
  },
  async remove(key) {
    await (await caches.open(CACHE)).delete(request(key));
  },
};
