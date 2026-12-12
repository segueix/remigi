import { useCallback, useMemo, useRef } from 'react';

/** Una casella d'un tauler en graella. */
export interface GridPos {
  row: number;
  col: number;
}

/** Quant s'ha de moure el dit (en píxels) perquè compti com a lliscar i no com a toc. */
export const SWIPE_PX = 18;

/**
 * La casella veïna cap on s'ha mogut el dit, o null si no s'ha mogut prou: el
 * costat que domina (horitzontal o vertical) i una sola casella.
 */
export function swipeTarget(from: GridPos, dx: number, dy: number, threshold = SWIPE_PX): GridPos | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return null;
  return Math.abs(dx) > Math.abs(dy)
    ? { row: from.row, col: from.col + Math.sign(dx) }
    : { row: from.row + Math.sign(dy), col: from.col };
}

/** La casella sota el dit: l'element més proper amb `data-fila` i `data-col`. */
export function cellFromTarget(target: EventTarget | null): GridPos | null {
  const el = (target as Element | null)?.closest?.<HTMLElement>('[data-fila][data-col]');
  if (!el) return null;
  return { row: Number(el.dataset.fila), col: Number(el.dataset.col) };
}

interface Options {
  /** Si es pot començar un gest en aquesta casella (p. ex. només mentre es juga). */
  canStart(pos: GridPos): boolean;
  /** Si des d'aquesta casella es pot lliscar (sense, el gest acaba com un toc). Per defecte, sí. */
  canSwipe?(pos: GridPos): boolean;
  /** Lliscar el dit d'una casella cap a la veïna. */
  onSwipe(from: GridPos, to: GridPos): void;
  /** Un toc (o un gest que no s'ha pogut lliscar). */
  onTap(pos: GridPos): void;
  /**
   * Mentre el dit llisca i encara no ha arribat a fer la jugada: la veïna cap
   * on apunta (a partir d'un terç del recorregut), o null quan deixa
   * d'apuntar-hi. Serveix per avançar què farà l'intercanvi.
   */
  onAim?(from: GridPos, to: GridPos | null): void;
  /** El dit (o el ratolí) es posa sobre el tauler o se n'aixeca. */
  onPress?(down: boolean, pos: GridPos): void;
  threshold?: number;
}

/**
 * El dit (o el ratolí) als taulers en graella dels jocs del Remigi: tocar una
 * fitxa i després la veïna, o lliscar-la directament cap a la veïna. El
 * moviment es fa tan bon punt el dit ha avançat prou (sense esperar a
 * aixecar-lo), i el dit queda «capturat» pel tauler encara que surti de la
 * casella. Els handlers van al contenidor del tauler, que ha de tenir
 * `touch-action: none` perquè lliscar no faci córrer la pàgina. Les caselles
 * porten `data-fila` i `data-col`.
 */
export function useGridSwipe({ canStart, canSwipe, onSwipe, onTap, onAim, onPress, threshold = SWIPE_PX }: Options) {
  const latest = useRef({ canStart, canSwipe, onSwipe, onTap, onAim, onPress, threshold });
  latest.current = { canStart, canSwipe, onSwipe, onTap, onAim, onPress, threshold };
  const pointer = useRef<{ pos: GridPos; x: number; y: number; id: number; swiped: boolean; aim: GridPos | null } | null>(null);

  /** S'acaba el gest: deixa d'apuntar i avisa que el dit ja no hi és. */
  const release = useCallback(() => {
    const p = pointer.current;
    pointer.current = null;
    if (!p) return;
    if (p.aim) latest.current.onAim?.(p.pos, null);
    latest.current.onPress?.(false, p.pos);
  }, []);

  const cancel = useCallback(() => release(), [release]);

  const handlers = useMemo(
    () => ({
      onPointerDown(event: React.PointerEvent) {
        if (event.button !== 0 && event.pointerType === 'mouse') return;
        const pos = cellFromTarget(event.target);
        if (!pos || !latest.current.canStart(pos)) return;
        pointer.current = { pos, x: event.clientX, y: event.clientY, id: event.pointerId, swiped: false, aim: null };
        latest.current.onPress?.(true, pos);
        try {
          (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
        } catch {
          /* Sense captura, el gest també funciona (el dit no surt del tauler gaire sovint). */
        }
      },
      onPointerMove(event: React.PointerEvent) {
        const p = pointer.current;
        if (!p || p.swiped || p.id !== event.pointerId) return;
        const { canSwipe: can, onSwipe: swipe, onAim: aim, threshold: min } = latest.current;
        if (can && !can(p.pos)) return;
        const dx = event.clientX - p.x;
        const dy = event.clientY - p.y;
        const to = swipeTarget(p.pos, dx, dy, min);
        if (!to) {
          // Encara no és una jugada: cap on apunta el dit.
          const toward = swipeTarget(p.pos, dx, dy, min / 3);
          if (aim && (toward?.row !== p.aim?.row || toward?.col !== p.aim?.col)) {
            p.aim = toward;
            aim(p.pos, toward);
          }
          return;
        }
        p.swiped = true;
        if (p.aim) {
          p.aim = null;
          aim?.(p.pos, null);
        }
        swipe(p.pos, to);
      },
      onPointerUp(event: React.PointerEvent) {
        const p = pointer.current;
        if (!p || p.id !== event.pointerId) return;
        release();
        if (p.swiped) return;
        const { canSwipe: can, onSwipe: swipe, onTap: tap, threshold: min } = latest.current;
        // Si no hi ha hagut cap `pointermove` (un gest molt ràpid), es mira on s'ha aixecat el dit.
        const to = !can || can(p.pos) ? swipeTarget(p.pos, event.clientX - p.x, event.clientY - p.y, min) : null;
        if (to) swipe(p.pos, to);
        else tap(p.pos);
      },
      onPointerCancel() {
        release();
      },
    }),
    [release],
  );

  /** El dit és sobre el tauler (un gest a mig fer). */
  const pressing = useCallback(() => pointer.current !== null, []);

  return { handlers, cancel, pressing };
}
