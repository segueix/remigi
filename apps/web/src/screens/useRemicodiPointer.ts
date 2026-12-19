import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';

/** D'on surt la fitxa que s'arrossega: el faristol del jugador o una casella de la fila activa. */
export type DragSource = { from: 'rack'; id: number } | { from: 'slot'; slot: number; id: number };
/** On es deixa: una casella de la fila activa o el faristol (la fitxa hi torna). */
export type DropTarget = number | 'rack';

const LONG_PRESS_MS = 450;
const DRAG_DISTANCE = 6;

interface Options {
  onDrop(source: DragSource, target: DropTarget): void;
  /** La pulsació llarga (o el botó dret) sobre una fitxa del faristol: l'anotació. */
  onLongPress(id: number): void;
  onDragStart?(source: DragSource): void;
}

/**
 * Tocar, arrossegar i mantenir premut, amb el punter (ratolí, dit o llapis).
 * Captura el punter al botó d'origen; el clic de teclat continua funcionant
 * igual (només el toc que acaba un arrossegament o una pulsació llarga
 * s'ignora). La fitxa que es mou és una còpia que segueix el dit.
 */
export function useRemicodiPointer({ onDrop, onLongPress, onDragStart }: Options) {
  const state = useRef<{ pointer: number; source?: DragSource; mark?: number; x: number; y: number; active: boolean; timer: number } | null>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const hover = useRef<HTMLElement | null>(null);
  const suppress = useRef(false);
  const longFired = useRef(0);
  const latest = useRef({ onDrop, onLongPress, onDragStart });
  useEffect(() => {
    latest.current = { onDrop, onLongPress, onDragStart };
  });

  const clear = () => {
    const s = state.current;
    if (s) window.clearTimeout(s.timer);
    hover.current?.removeAttribute('data-drop');
    hover.current = null;
    state.current = null;
    ghost.current?.replaceChildren();
    document.documentElement.classList.remove('cd-arrossegant');
  };

  const targetAt = (x: number, y: number): HTMLElement | null =>
    document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-casella], [data-faristol]') ?? null;

  const bind = (source: DragSource | undefined, tap: () => void, mark?: number) => ({
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (!e.isPrimary || e.button !== 0) return;
      suppress.current = false;
      if (source === undefined && mark === undefined) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const timer =
        mark === undefined
          ? 0
          : window.setTimeout(() => {
              const s = state.current;
              if (!s || s.active) return;
              suppress.current = true;
              longFired.current = Date.now();
              navigator.vibrate?.(12);
              latest.current.onLongPress(mark);
              state.current = null;
            }, LONG_PRESS_MS);
      state.current = { pointer: e.pointerId, source, mark, x: e.clientX, y: e.clientY, active: false, timer };
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const s = state.current;
      if (!s || s.pointer !== e.pointerId) return;
      if (!s.active) {
        if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < DRAG_DISTANCE) return;
        window.clearTimeout(s.timer);
        if (!s.source) {
          state.current = null;
          return;
        }
        s.active = true;
        suppress.current = true;
        document.documentElement.classList.add('cd-arrossegant');
        const tile = e.currentTarget.querySelector('.cd-fitxa');
        if (tile && ghost.current) {
          const copy = tile.cloneNode(true) as HTMLElement;
          const box = tile.getBoundingClientRect();
          copy.style.width = `${box.width}px`;
          copy.style.height = `${box.height}px`;
          ghost.current.replaceChildren(copy);
        }
        latest.current.onDragStart?.(s.source);
      }
      const target = targetAt(e.clientX, e.clientY);
      if (target !== hover.current) {
        hover.current?.removeAttribute('data-drop');
        hover.current = target;
        target?.setAttribute('data-drop', '');
      }
      if (ghost.current) ghost.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -70%)`;
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      const s = state.current;
      if (!s || s.pointer !== e.pointerId) return;
      const target = s.active ? targetAt(e.clientX, e.clientY) : null;
      const dragged = s.active && s.source;
      clear();
      if (!dragged || !target) return;
      if (target.dataset.casella !== undefined) latest.current.onDrop(dragged, Number(target.dataset.casella));
      else latest.current.onDrop(dragged, 'rack');
    },
    onPointerCancel: clear,
    onLostPointerCapture(e: PointerEvent<HTMLElement>) {
      if (state.current?.pointer === e.pointerId) clear();
    },
    onClick(e: MouseEvent) {
      if (e.detail && suppress.current) {
        suppress.current = false;
        return;
      }
      tap();
    },
    onContextMenu(e: MouseEvent) {
      if (mark === undefined) return;
      e.preventDefault();
      // Al mòbil, la pulsació llarga també obre el menú: ja s'ha anotat.
      if (Date.now() - longFired.current < 1200) return;
      latest.current.onLongPress(mark);
    },
  });

  return { bind, ghost };
}
