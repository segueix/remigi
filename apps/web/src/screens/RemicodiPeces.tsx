import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { COLOR_LABELS } from '@remigi/core';
import { feedbackPegs, tileOf, type Feedback } from '../remicodi/codi';

/** «1 vermell», «2 groc»: el nom de la fitxa per als lectors de pantalla. */
export function tileLabel(id: number): string {
  const t = tileOf(id);
  return `${t.n} ${COLOR_LABELS[t.c]}`;
}

/** «2 al lloc, 1 fora de lloc, 1 absent». */
export function feedbackLabel(f: Feedback): string {
  return `${f.green} al lloc, ${f.orange} fora de lloc, ${f.grey} ${f.grey === 1 ? 'absent' : 'absents'}`;
}

/** Una fitxa del RemiCodi: crema, amb gruix i el número del color (sense cap forma geomètrica). */
export function CodeTile({ id, className }: { id: number; className?: string }) {
  const t = tileOf(id);
  return (
    <span className={['cd-fitxa', `cd-t-${t.c}`, className].filter(Boolean).join(' ')} aria-hidden="true">
      <b>{t.n}</b>
    </span>
  );
}

/** La part del darrere d'una fitxa de l'oponent: violeta, amb el filet daurat. */
export function TileBack() {
  return (
    <span className="cd-fitxa cd-dors" aria-hidden="true">
      <i />
    </span>
  );
}

const PEG_CLASS = { green: 'cd-p-verd', orange: 'cd-p-taronja', grey: 'cd-p-gris' } as const;

/**
 * Les quatre pistes d'un intent en un quadre de 2 × 2, sempre agrupades:
 * verdes (disc ple), taronges (anell) i grises (punt petit). La forma les
 * distingeix encara que no es vegin els colors.
 */
export function Pegs({ f, fresh, className }: { f: Feedback; fresh?: boolean; className?: string }) {
  return (
    <span className={['cd-pistes', fresh && 'nova', className].filter(Boolean).join(' ')} role="img" aria-label={feedbackLabel(f)}>
      {feedbackPegs(f).map((p, i) => (
        <i key={i} className={`cd-pista ${PEG_CLASS[p]}`} style={{ '--i': i } as CSSProperties} />
      ))}
    </span>
  );
}

/** Una pista sola, per a les llegendes. */
export function Peg({ kind }: { kind: keyof typeof PEG_CLASS }) {
  return <i className={`cd-pista ${PEG_CLASS[kind]}`} aria-hidden="true" />;
}

/** La distribució de les victòries per intents (1 a 8), amb barres. */
export function Distribution({ dist, highlight }: { dist: readonly number[]; highlight?: number | null }) {
  const max = Math.max(1, ...dist);
  return (
    <ol className="cd-distribucio" aria-label="Victòries per nombre d’intents">
      {dist.map((n, i) => (
        <li key={i} className={highlight === i + 1 ? 'teva' : undefined}>
          <span className="cd-dist-intent">{i + 1}</span>
          <span className="cd-dist-barra" style={{ '--barra': `${Math.max(6, (100 * n) / max)}%` } as CSSProperties}>
            <span>{n}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Una finestra a sobre del joc (com es juga, estadístiques): centrada, amb
 * l'Esc i el fons per tancar-la i el focus a dins mentre és oberta.
 */
export function Modal({ label, onClose, children, className }: { label: string; onClose(): void; children: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      previous?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="cd-capa" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} className={['cd-dialeg', className].filter(Boolean).join(' ')} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        <button type="button" className="cd-tanca" onClick={onClose} aria-label="Tanca">
          ×
        </button>
        {children}
      </div>
    </div>
  );
}
