import { useEffect, useRef } from 'react';
import { REMI_COLORS, type RemiColor } from '../remicrack/desat';

/**
 * El Remi, l'avatar del jugador: una fitxa del Remigi amb cara, braços i cames
 * (la proposta «Remi Fitxa»). De moment només es tria el color: els quatre de
 * les fitxes i el lila. Més endavant s'hi afegiran pentinats, ulleres i altres
 * complements que s'aniran desbloquejant amb les estrelles.
 */
export const REMI_INFO: Record<RemiColor, { name: string; face: string; side: string }> = {
  vermell: { name: 'Vermell', face: '#e11d48', side: '#9f1239' },
  blau: { name: 'Blau', face: '#2563eb', side: '#1e3a8a' },
  taronja: { name: 'Taronja', face: '#f59e0b', side: '#b45309' },
  negre: { name: 'Negre', face: '#3f3f46', side: '#18181b' },
  lila: { name: 'Lila', face: '#8b5cf6', side: '#5b21b6' },
};

/** El Remi dibuixat (SVG quadrat, 100 × 100). */
export function RemiFitxa({ color, className }: { color: RemiColor; className?: string }) {
  const { face, side } = REMI_INFO[color];
  return (
    <svg className={className ? `rc-remi ${className}` : 'rc-remi'} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {/* Braços i cames, darrere la fitxa. */}
      <path d="M28 58l-10 9M72 58l10 9" stroke={face} strokeWidth="6" strokeLinecap="round" />
      <path d="M40 80v11M60 80v11" stroke={side} strokeWidth="6" strokeLinecap="round" />
      {/* La fitxa: el gruix de sota, la cara i la lluentor de dalt. */}
      <rect x="26" y="20" width="48" height="64" rx="9" fill={side} />
      <rect x="26" y="16" width="48" height="64" rx="9" fill={face} />
      <rect x="31" y="20" width="38" height="11" rx="5" fill="#fff" opacity="0.28" />
      {/* El número de la fitxa, al front. */}
      <text x="50" y="33" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff" fontFamily="system-ui, sans-serif">
        3
      </text>
      {/* Els ulls, les galtes i el somriure. */}
      <circle cx="40" cy="48" r="5" fill="#fff" />
      <circle cx="60" cy="48" r="5" fill="#fff" />
      <circle cx="41" cy="49" r="2.6" fill="#111" />
      <circle cx="61" cy="49" r="2.6" fill="#111" />
      <circle cx="34" cy="58" r="3.2" fill="#fda4af" opacity="0.55" />
      <circle cx="66" cy="58" r="3.2" fill="#fda4af" opacity="0.55" />
      <path d="M41 60c5 5.5 13 5.5 18 0" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/**
 * La secció de l'avatar: el Remi gran i els cinc colors per triar. S'obre en
 * tocar el cercle del Remi al mapa.
 */
export function RemiCrackAvatar({ color, stars, onPick, onClose }: { color: RemiColor; stars: number; onPick(color: RemiColor): void; onClose(): void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal?.();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="rc-avatar"
      aria-labelledby="rc-avatar-titol"
      onClose={onClose}
      onClick={(event) => {
        // Tocar fora de la finestra la tanca.
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
    >
      <div className="rc-avatar-interior">
        <h2 id="rc-avatar-titol">El teu Remi</h2>
        <div className="rc-avatar-gran" data-color={color}>
          <RemiFitxa color={color} />
        </div>
        <p className="rc-avatar-estrelles">
          <i aria-hidden="true">★</i> {stars} estrelles
        </p>
        <div className="rc-avatar-colors" role="group" aria-label="Color del Remi">
          {REMI_COLORS.map((c) => (
            <button key={c} type="button" className="rc-avatar-color" data-color={c} aria-pressed={c === color} aria-label={REMI_INFO[c].name} onClick={() => onPick(c)}>
              <RemiFitxa color={c} />
            </button>
          ))}
        </div>
        <p className="rc-avatar-aviat">Aviat podràs triar-li pentinat, ulleres i altres complements amb les estrelles que guanyis.</p>
        <button type="button" className="rc-boto-gran rc-avatar-fet" onClick={() => dialog.current?.close()}>
          Fet
        </button>
      </div>
    </dialog>
  );
}
