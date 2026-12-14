import { useRef, type PointerEvent, type MouseEvent } from 'react';

/** Captura al botó d’origen. El clic de teclat continua funcionant. */
export function useRemidokuDrag(drop: (id: number, cell: number) => void) {
  const drag = useRef<{ pointer: number; id: number; x: number; y: number; active: boolean } | null>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const hover = useRef<HTMLElement | null>(null);
  const frame = useRef(0);
  const suppress = useRef(false);

  function cancel() {
    cancelAnimationFrame(frame.current);
    hover.current?.removeAttribute('data-drop');
    hover.current = null;
    drag.current = null;
    ghost.current?.replaceChildren();
  }

  const handlers = (id: number | undefined, tap: () => void) => ({
    onPointerDown(e: PointerEvent<HTMLButtonElement>) {
      if (!e.isPrimary || e.button !== 0) return;
      suppress.current = false;
      if (id === undefined) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { pointer: e.pointerId, id, x: e.clientX, y: e.clientY, active: false };
    },
    onPointerMove(e: PointerEvent<HTMLButtonElement>) {
      const d = drag.current;
      const el = ghost.current;
      if (!d || d.pointer !== e.pointerId || !el) return;
      if (!d.active) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
        d.active = true;
        suppress.current = true;
        el.classList.toggle('inicial', e.currentTarget.classList.contains('inicial'));
        el.replaceChildren(e.currentTarget.querySelector('.rd-fitxa')!.cloneNode(true));
      }
      const { clientX: x, clientY: y } = e;
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        const cell = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-cela]') ?? null;
        if (cell !== hover.current) {
          hover.current?.removeAttribute('data-drop');
          hover.current = cell;
          cell?.setAttribute('data-drop', '');
        }
        el.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-75%)`;
      });
    },
    onPointerUp(e: PointerEvent<HTMLButtonElement>) {
      const d = drag.current;
      if (!d || d.pointer !== e.pointerId) return;
      cancel();
      if (!d.active) return;
      const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-cela]');
      if (cell && cell !== e.currentTarget) drop(d.id, Number(cell.dataset.cela));
    },
    onPointerCancel: cancel,
    onLostPointerCapture(e: PointerEvent<HTMLButtonElement>) {
      if (drag.current?.pointer === e.pointerId) cancel();
    },
    onClick(e: MouseEvent) {
      if (e.detail && suppress.current) return;
      tap();
    },
  });
  return { handlers, ghost };
}
