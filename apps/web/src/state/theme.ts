import { useSyncExternalStore } from 'react';

/**
 * Mode clar o fosc. «Automàtic» segueix el sistema (i canvia quan canvia el
 * sistema); «clar» i «fosc» el fixen. Per defecte, fosc (si no s'ha triat
 * res). És una preferència del dispositiu, com l'aspecte de les fitxes: viu a
 * localStorage (totes tres opcions s'hi desen). El CSS llegeix
 * `<html data-theme="light|dark">`, que ja posa un petit script a index.html
 * abans de pintar res (sense parpelleig en obrir l'app).
 */
export type ThemeChoice = 'auto' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_KEY = 'remigi:tema';
export const THEME_OPTIONS: readonly ThemeChoice[] = ['auto', 'light', 'dark'];
/** Sense cap tria desada, Remigi és fosc. */
export const DEFAULT_THEME: ThemeChoice = 'dark';

export function readTheme(raw: string | null): ThemeChoice {
  return raw === 'light' || raw === 'dark' || raw === 'auto' ? raw : DEFAULT_THEME;
}

export function resolveTheme(choice: ThemeChoice, prefersDark: boolean): ResolvedTheme {
  if (choice === 'auto') return prefersDark ? 'dark' : 'light';
  return choice;
}

function prefersDark(): boolean {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

function load(): ThemeChoice {
  try {
    return readTheme(localStorage.getItem(THEME_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

let current: ThemeChoice = typeof window === 'undefined' ? DEFAULT_THEME : load();
const listeners = new Set<() => void>();

/** La barra del navegador segueix el perfil i el mode clar o fosc. */
export function updateThemeColor(): void {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const root = document.documentElement;
  const dark = root.dataset.theme === 'dark';
  const color = root.dataset.perfil && getComputedStyle(root).getPropertyValue(dark ? '--fons' : '--accent').trim();
  meta.setAttribute('content', color || (dark ? '#1c1917' : '#0f766e'));
}

/** Posa el tema a `<html>` (i el color de la barra del navegador). */
export function applyTheme(choice: ThemeChoice = current): ResolvedTheme {
  const resolved = resolveTheme(choice, prefersDark());
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolved;
    updateThemeColor();
  }
  return resolved;
}

export function getTheme(): ThemeChoice {
  return current;
}

export function setTheme(choice: ThemeChoice): void {
  current = readTheme(choice);
  try {
    // També «automàtic»: sense res desat, l'app torna a ser fosca.
    localStorage.setItem(THEME_KEY, current);
  } catch {
    // Sense emmagatzematge, la tria dura mentre duri la pestanya.
  }
  applyTheme(current);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Aplica el tema desat i, en automàtic, el segueix si el sistema canvia. */
export function initTheme(): void {
  applyTheme(current);
  try {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (current === 'auto') applyTheme(current);
    });
  } catch {
    // Navegadors antics: el tema es queda com era en obrir l'app.
  }
}

export function useTheme(): [ThemeChoice, (choice: ThemeChoice) => void] {
  const choice = useSyncExternalStore(subscribe, getTheme, () => 'auto' as ThemeChoice);
  return [choice, setTheme];
}
