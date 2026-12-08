/*
 * Instal·lar RemiCrack com una app a banda (amb la seva icona i el seu nom).
 *
 * Només a l'entrada `remicrack/`, que porta el manifest propi del joc: allà,
 * Chrome, Edge i Android avisen amb `beforeinstallprompt` que l'app es pot
 * instal·lar i el joc hi posa un botó. A l'iPhone i l'iPad no hi ha avís: el
 * botó explica com fer-ho des de «Comparteix». Dins de l'app ja instal·lada
 * (display-mode standalone) no surt res.
 */

/** L'avís del navegador que deixa obrir el diàleg d'instal·lació quan es vulgui. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** La pàgina és l'entrada pròpia del RemiCrack (`…/remicrack/`). */
export function isRemiCrackEntry(pathname: string): boolean {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.at(-1) === 'index.html') segments.pop();
  return segments.at(-1) === 'remicrack';
}

/** S'està jugant dins d'una app instal·lada (sense la barra del navegador). */
export function isStandalone(win: Window = window): boolean {
  try {
    return win.matchMedia('(display-mode: standalone)').matches || (win.navigator as { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}

/** iPhone o iPad (també l'iPad que es presenta com a Mac), on s'instal·la a mà. */
export function isAppleMobile(nav: Navigator = navigator): boolean {
  return /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
}

/** L'app RemiCrack instal·lada: el joc és tota l'app i no hi ha «Inici» del Remigi. */
export function isInstalledRemiCrack(win: Window = window): boolean {
  return isRemiCrackEntry(win.location.pathname) && isStandalone(win);
}

/**
 * S'ha de cridar d'hora (a l'arrencada), perquè l'avís pot arribar abans que
 * es pinti el joc. Només a l'entrada del RemiCrack: a la resta del Remigi el
 * navegador ofereix el Remigi sencer, com sempre.
 */
export function listenForInstall(win: Window = window): void {
  if (!isRemiCrackEntry(win.location.pathname) || isStandalone(win)) return;
  win.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as InstallPromptEvent;
    notify();
  });
  win.addEventListener('appinstalled', () => {
    deferred = null;
    installed = true;
    notify();
  });
}

/** Com es pot instal·lar ara: amb el diàleg del navegador, explicant-ho (iPhone) o gens. */
export type InstallWay = 'prompt' | 'apple' | null;

export function installWay(win: Window = window): InstallWay {
  if (installed || !isRemiCrackEntry(win.location.pathname) || isStandalone(win)) return null;
  if (deferred) return 'prompt';
  return isAppleMobile(win.navigator) ? 'apple' : null;
}

/** Obre el diàleg del navegador. Retorna si s'ha acceptat. */
export async function promptInstall(): Promise<boolean> {
  const event = deferred;
  if (!event) return false;
  deferred = null;
  notify();
  await event.prompt();
  const { outcome } = await event.userChoice;
  return outcome === 'accepted';
}

/** Avisa quan canvia la manera d'instal·lar (per tornar a pintar el botó). */
export function onInstallChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
