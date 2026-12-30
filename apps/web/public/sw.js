/*
 * Service worker del joc: serveix per poder jugar sense connexió.
 *
 * Dues estratègies diferents, perquè els dos tipus de fitxer tenen problemes
 * diferents:
 *
 * - La **pàgina** es demana sempre a la xarxa primer, i només si no hi ha
 *   connexió es fa servir l'última que es va desar. Així una versió nova del
 *   joc arriba de seguida i no es queda ningú amb una pàgina antiga.
 * - Els **fitxers de codi i estils** porten un nom amb empremta (canvia a cada
 *   build), així que servir-los de la memòria mai no dona contingut caducat:
 *   si el fitxer ha canviat, també n'ha canviat el nom.
 */

// v2: la v1 podia haver desat fitxers buits (una publicació de GitHub Pages
// que va servir respostes de 0 bytes, 2026-12-13); canviar el nom els esborra.
const CACHE = 'remigi-v2';

/** Una resposta que es pot desar: correcta i no buida. */
async function worthKeeping(response) {
  if (!response.ok) return false;
  const length = response.headers.get('content-length');
  if (length !== null) return Number(length) > 0;
  return (await response.clone().arrayBuffer()).byteLength > 0;
}
const APP_SHELL = new URL('./index.html', self.registration.scope).toString();

self.addEventListener('install', () => {
  // La versió nova entra a manar de seguida, sense esperar que es tanquin
  // les pestanyes obertes.
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name.startsWith('remigi-') && name !== CACHE).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  // El navegador demana fragments (206) quan se salta de capítol.
  if (request.destination === 'video' || request.headers.has('range')) return;
  if (new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Les entrades del joc es desen per separat. Les pàgines informatives
    // (com /remigi/rummy-en-catala/) van a la xarxa tal qual.
    const scope = new URL(self.registration.scope).pathname;
    const path = new URL(request.url).pathname;
    if (!path.startsWith(scope)) return;
    const entry = path.slice(scope.length).replace(/(^|\/)index\.html$/, '$1').replace(/\/$/, '');
    if (entry !== '' && entry !== 'partida-del-dia' && entry !== 'tretigis' && entry !== 'remicrack' && entry !== 'remidoku' && entry !== 'remiponts' && entry !== 'remiquatre' && entry !== 'remicodi' && entry !== 'remisospita' && entry !== 'remigraons' && entry !== 'togans' && entry !== 'remisalts' && entry !== 'remicolles' && entry !== 'remipiles' && entry !== 'remivent' && entry !== 'remipinya' && entry !== 'remisardana' && entry !== 'remitruita' && entry !== 'remieruga' && entry !== 'remimoll' && entry !== 'remihort' && entry !== 'remiplec' && entry !== 'remicode' && entry !== 'remicrack-del-dia' && entry !== 'remiglific') return;
    const shell = entry ? new URL(`./${entry}/index.html`, self.registration.scope).toString() : APP_SHELL;
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request, { cache: 'no-store' });
          if (!(await worthKeeping(response))) throw new Error('la pàgina nova no està disponible');
          const cache = await caches.open(CACHE);
          await cache.put(shell, response.clone());
          return response;
        } catch {
          const cached = (await caches.match(shell)) ?? (shell !== APP_SHELL ? await caches.match(APP_SHELL) : undefined);
          if (cached) return cached;
          throw new Error('sense connexió i sense còpia desada');
        }
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      let cached = await cache.match(request);
      // Una còpia buida no serveix: es torna a demanar a la xarxa.
      if (cached && !(await worthKeeping(cached))) {
        await cache.delete(request);
        cached = undefined;
      }
      const fromNetwork = fetch(request)
        .then(async (response) => {
          if (await worthKeeping(response)) await cache.put(request, response.clone());
          return response;
        })
        .catch(() => cached);
      return cached ?? fromNetwork;
    })(),
  );
});
