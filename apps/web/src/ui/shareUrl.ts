const SHARE_PATHS = { dia: 'partida-del-dia', tretigis: 'tretigis', remicrack: 'remicrack', remidoku: 'remidoku', remiquatre: 'remiquatre', remicodi: 'remicodi', remisospita: 'remisospita', remigraons: 'remigraons', togans: 'togans', remisalts: 'remisalts', remicolles: 'remicolles', remipiles: 'remipiles', remivent: 'remivent', remipinya: 'remipinya', remisardana: 'remisardana', remitruita: 'remitruita', remieruga: 'remieruga', remimoll: 'remimoll', remihort: 'remihort', remiplec: 'remiplec', remiponts: 'remiponts', remicrackdia: 'remicrack-del-dia', remiglific: 'remiglific' } as const;

export type SharedMode = keyof typeof SHARE_PATHS;

/** Cada modalitat té un HTML propi: el lector de previsualitzacions no necessita JavaScript. */
export function modeShareUrl(base: string, mode: SharedMode): string {
  try {
    const url = new URL(base);
    url.pathname = `${url.pathname.replace(/\/+$/, '')}/${SHARE_PATHS[mode]}/`;
    url.search = '';
    url.hash = '';
    return url.toString();
  } catch {
    return base;
  }
}

/** Detecta el mode de l'enllaç nou tant a l'arrel com sota /remigi/. */
export function modeFromSharePath(pathname: string): SharedMode | null {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.at(-1) === 'index.html') segments.pop();
  const slug = segments.at(-1);
  if (slug === 'remicode') return 'remicodi';
  const modes = Object.keys(SHARE_PATHS) as SharedMode[];
  return modes.find((mode) => SHARE_PATHS[mode] === slug) ?? null;
}
