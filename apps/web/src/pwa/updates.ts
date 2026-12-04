/*
 * Una publicació nova recarrega la pàgina, i això tancaria de cop el que
 * s'està mirant (Remigi TV). Mentre algú «reté» les actualitzacions, la
 * recàrrega s'espera i es fa quan es deixa anar.
 */
let holds = 0;
let pendingReload: (() => void) | null = null;

/** Ajorna les recàrregues per actualització; retorna la funció que les deixa anar. */
export function holdUpdates(): () => void {
  holds += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holds = Math.max(0, holds - 1);
    if (holds === 0 && pendingReload) {
      const reload = pendingReload;
      pendingReload = null;
      reload();
    }
  };
}

/** Recarrega ara, o quan ningú no retingui les actualitzacions. */
export function reloadWhenFree(reload: () => void): void {
  if (holds > 0) pendingReload = reload;
  else reload();
}

/** Comprova publicacions en tornar al joc, recuperar connexió i cada minut. */
export function registerUpdates(baseUrl: string): void {
  if (!('serviceWorker' in navigator)) return;
  const serviceWorker = navigator.serviceWorker;
  const hadController = Boolean(serviceWorker.controller);
  let reloaded = false;

  // Instal·lem el listener abans del registre perquè no es perdi l'activació.
  serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    reloadWhenFree(() => window.location.reload());
  });

  void serviceWorker.register(`${baseUrl}sw.js`, { updateViaCache: 'none' })
    .then((registration) => {
      let checking = false;
      const check = async () => {
        if (checking || reloaded || document.visibilityState !== 'visible' || !navigator.onLine) return;
        checking = true;
        try {
          await registration.update();
        } catch {
          // Sense xarxa o durant un desplegament, es reintenta al proper avís.
        } finally {
          checking = false;
        }
      };
      document.addEventListener('visibilitychange', () => { void check(); });
      for (const event of ['online', 'focus', 'pageshow']) {
        window.addEventListener(event, () => { void check(); });
      }
      window.setInterval(() => { void check(); }, 60_000);
      void check();
    })
    .catch((error) => {
      console.warn('No s’ha pogut registrar el service worker:', error);
    });
}
