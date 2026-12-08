import { useEffect } from 'react';

/** Només les tres primeres partides noves en aquest navegador. */
export const SWAP_TUTORIAL_KEY = 'remigi:tretigis:gest-v1';
export const SWAP_TUTORIAL_MS = 3600;
const LIMIT = 3;
let sessionCount = 0;

export function takeSwapTutorial(): boolean {
  try {
    const n = Number(localStorage.getItem(SWAP_TUTORIAL_KEY) ?? 0);
    const count = Math.max(sessionCount, Number.isSafeInteger(n) && n >= 0 ? n : 0);
    if (count >= LIMIT) return false;
    sessionCount = count + 1;
    try { localStorage.setItem(SWAP_TUTORIAL_KEY, String(sessionCount)); } catch { /* Sessió actual. */ }
    return true;
  } catch {
    // Sense emmagatzematge persistent, com a mínim no es repeteix en aquesta sessió.
    if (sessionCount >= LIMIT) return false;
    sessionCount += 1;
    return true;
  }
}

/** Exclusivament il·lustrativa: no forma part de la graella ni del motor. */
export function TretigisGest({ onDone }: { onDone(): void }) {
  useEffect(() => {
    const id = window.setTimeout(onDone, SWAP_TUTORIAL_MS);
    return () => window.clearTimeout(id);
  }, [onDone]);
  return (
    <div className="tretigis-gest" data-testid="tretigis-gest" style={{ '--tr-gest-durada': SWAP_TUTORIAL_MS + 'ms' } as React.CSSProperties}>
      <svg viewBox="0 0 320 178" className="tretigis-gest-dibuix" aria-hidden="true">
        <g className="tr-gest-segona">
          <g transform="translate(124 14)">
            <rect width="72" height="84" rx="11" fill="rgba(255,255,255,.13)" stroke="white" strokeWidth="2.8" />
            <circle cx="60" cy="12" r="4" fill="white" />
            <text x="36" y="58" fill="white" fontSize="45" fontWeight="800" textAnchor="middle">5</text>
          </g>
        </g>
        <g className="tr-gest-tercera">
          <g transform="translate(220 14)">
            <rect width="72" height="84" rx="11" fill="rgba(255,255,255,.13)" stroke="white" strokeWidth="2.8" />
            <path d="M60 7l5 5-5 5-5-5z" fill="white" />
            <text x="36" y="58" fill="white" fontSize="45" fontWeight="800" textAnchor="middle">3</text>
          </g>
        </g>
        <g className="tr-gest-primera">
          <g transform="translate(28 14)">
            <rect width="72" height="84" rx="11" fill="rgba(255,255,255,.24)" stroke="white" strokeWidth="3.3" />
            <path d="M60 7l5 9H55z" fill="white" />
            <text x="36" y="58" fill="white" fontSize="45" fontWeight="800" textAnchor="middle">2</text>
          </g>
        </g>
        <g className="tr-gest-ma">
          <g transform="translate(64 62)">
            <circle className="tr-gest-toc" r="13" fill="none" stroke="white" strokeWidth="2.3" />
            <path d="M-8 39V3a8 8 0 0 1 16 0v34l7-7a8 8 0 0 1 12 3 8 8 0 0 1 13 5 8 8 0 0 1 13 7v17c0 12-6 22-15 29v12H-5V91c-9-8-15-19-22-32l-7-13c-5-10 5-17 12-10l14 14z"
              fill="rgba(255,255,255,.23)" stroke="white" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />
          </g>
        </g>
      </svg>
      <p role="status">Llisca una fitxa cap a la del costat per canviar-ne l’ordre.</p>
    </div>
  );
}
