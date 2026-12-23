/** Punt comú del desat dels minijocs, fins i tot sense sessió. */
export function saveLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('remigi:desat'));
  } catch {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('remigi:sense-espai'));
  }
}
