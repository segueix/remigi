import { useLayoutEffect, useRef, type RefObject } from 'react';

/** Quant dura el viatge d'una fitxa d'un lloc de la taula a un altre. */
export const FLIGHT_MS = 800;

/**
 * Les fitxes de la taula que canvien de lloc hi van lliscant (animació FLIP):
 * després de cada canvi de la taula es mira on és cada fitxa (`data-tile`) i,
 * si abans era en un altre lloc, surt d'allà i viatja fins al seu lloc nou.
 * Fa servir la propietat `translate` i no `transform`, perquè no xoqui amb
 * l'ampliació (`scale`) ni amb l'animació de les fitxes acabades de posar.
 *
 * Només quan `active` (la TV revela una jugada): saltar de moviment o canviar
 * de torn no fa volar res. Amb «reduir el moviment», les fitxes canvien de
 * lloc sense viatjar.
 */
export function useTileFlight(root: RefObject<HTMLElement | null>, frame: unknown, active: boolean): void {
  const last = useRef(new Map<string, { x: number; y: number }>());
  useLayoutEffect(() => {
    const container = root.current;
    if (!container) return;
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now = new Map<string, { x: number; y: number }>();
    const tiles: [string, HTMLElement][] = [];
    container.querySelectorAll<HTMLElement>('[data-tile]').forEach((element) => {
      // Un viatge a mitges s'acaba: es mesura el lloc de debò.
      if (typeof element.getAnimations === 'function') {
        for (const animation of element.getAnimations()) if (animation.id === 'viatge') animation.cancel();
      }
      const rect = element.getBoundingClientRect();
      if (rect.width === 0) return;
      const id = element.dataset.tile!;
      now.set(id, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
      tiles.push([id, element]);
    });
    if (active && !reduce) {
      for (const [id, element] of tiles) {
        const from = last.current.get(id);
        const to = now.get(id)!;
        if (!from || typeof element.animate !== 'function') continue;
        const dx = from.x - to.x;
        const dy = from.y - to.y;
        if (Math.abs(dx) < 2 && Math.abs(dy) < 2) continue;
        const animation = element.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0px 0px' }], {
          duration: FLIGHT_MS,
          easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)',
        });
        animation.id = 'viatge';
      }
    }
    last.current = now;
  }, [root, frame, active]);
}
