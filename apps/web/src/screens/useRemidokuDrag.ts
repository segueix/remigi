import { useRef, type PointerEvent, type MouseEvent } from 'react';

/** Captura al botó d’origen. El clic de teclat continua funcionant. */
export function useRemidokuDrag(begin: (id: number) => void, drop: (id: number, cell: number) => void) {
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

  // Un gest curt però clar sobre una inicial també serveix per fer un pas.
  // No es redirigeix mai un destí explícit ni un gest diagonal.
  function destination(source: HTMLElement, x: number, y: number) {
    const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-cela]');
    if (hit && hit !== source) return hit;
    const d = drag.current;
    if (!d || !source.classList.contains('inicial')) return null;
    const dx = x - d.x, dy = y - d.y;
    const large = Math.max(Math.abs(dx), Math.abs(dy));
    if (large < source.offsetWidth * .32 || large > source.offsetWidth ||
        Math.min(Math.abs(dx), Math.abs(dy)) > large * .48) return null;
    const board = source.parentElement;
    if (!board) return null;
    const n = Number(board.style.getPropertyValue('--n'));
    const index = Number(source.dataset.cela);
    const step = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * n;
    return board.querySelector<HTMLElement>(`[data-cela="${index + step}"]`);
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
        begin(d.id);
        suppress.current = true;
        el.classList.toggle('inicial', e.currentTarget.classList.contains('inicial'));
        el.replaceChildren(e.currentTarget.querySelector('.rd-fitxa')!.cloneNode(true));
      }
      const { clientX: x, clientY: y, currentTarget: source } = e;
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        const candidate = destination(source, x, y);
        const cell = candidate && (source.dataset.cela !== undefined
          ? candidate.classList.contains('veina') : !candidate.classList.contains('mobil')) ? candidate : null;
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
      const cell = d.active && destination(e.currentTarget, e.clientX, e.clientY);
      cancel();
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
