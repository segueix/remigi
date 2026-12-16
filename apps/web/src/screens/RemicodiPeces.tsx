import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { CODE_COLOR_LABELS, tileOf, type Feedback, type Hint } from '../remicodi/codi';

/** «1 vermell», «2 lila»: el nom de la fitxa per als lectors de pantalla. */
export function tileLabel(id: number): string {
  const t = tileOf(id);
  return `${t.n} ${CODE_COLOR_LABELS[t.c]}`;
}

/** «2 al lloc, 1 en un altre lloc, 1 que no hi és». */
export function feedbackLabel(f: Feedback): string {
  return `${f.green} al lloc, ${f.blue} en un altre lloc, ${f.red} que no ${f.red === 1 ? 'hi és' : 'hi són'}`;
}

/** La classe de cada pista: verd (al lloc), blau (en un altre lloc) i vermell (no hi és). */
export const HINT_CLASS: Record<Hint, string> = { green: 'marc-verd', blue: 'marc-blau', red: 'marc-vermell' };

/**
 * Les pistes agrupades d'un intent: quantes fitxes són al seu lloc (verd) i
 * quantes en un altre lloc (blau), en números. No diuen quines. Sense
 * `feedback`, el lloc buit de la fila que encara no s'ha validat.
 */
export function Clues({ feedback }: { feedback?: Feedback }) {
  if (!feedback)
    return (
      <span className="cd-pistes buides" aria-hidden="true">
        <i className="cd-pista" />
        <i className="cd-pista" />
      </span>
    );
  return (
    <span className="cd-pistes" role="img" aria-label={feedbackLabel(feedback)}>
      <i className={['cd-pista', HINT_CLASS.green, feedback.green === 0 && 'zero'].filter(Boolean).join(' ')} style={{ '--i': 0 } as CSSProperties}>
        {feedback.green}
      </i>
      <i className={['cd-pista', HINT_CLASS.blue, feedback.blue === 0 && 'zero'].filter(Boolean).join(' ')} style={{ '--i': 1 } as CSSProperties}>
        {feedback.blue}
      </i>
    </span>
  );
}

/**
 * Una fitxa del RemiCodi, amb gruix i sense cap forma geomètrica. Segons
 * l'aspecte triat (classe `cd-color` a sobre), crema amb el número del color o
 * del color amb el número blanc, com a la resta de l'app.
 */
export function CodeTile({ id, className }: { id: number; className?: string }) {
  const t = tileOf(id);
  return (
    <span className={['cd-fitxa', `cd-t-${t.c}`, className].filter(Boolean).join(' ')} aria-hidden="true">
      <b>{t.n}</b>
    </span>
  );
}

/** La part del darrere d'una fitxa de l'oponent: crema, amb «RemiCodi» i un filet daurat. */
export function TileBack() {
  return (
    <span className="cd-fitxa cd-dors" aria-hidden="true">
      <i>
        Remi
        <b>Codi</b>
      </i>
    </span>
  );
}

/** Una mostra petita d'una pista, per a la llegenda i l'historial. */
export function HintSample({ hint, className }: { hint: Hint; className?: string }) {
  return <i className={['cd-mostra-marc', HINT_CLASS[hint], className].filter(Boolean).join(' ')} aria-hidden="true" />;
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
