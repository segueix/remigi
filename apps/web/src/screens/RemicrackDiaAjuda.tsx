import { useEffect, useRef, type ReactNode } from 'react';
import type { TileColor } from '@remigi/core';
import { PieceView } from './RemiCrackPeces';
import { CHAIN_BOOST, HELPS, POINTS, TOTAL_MOVES, MOVES } from '../remicrackdia/regles';
import type { TilePiece } from '../remicrackdia/motor';

const tile = (value: number, color: TileColor, joker = false): TilePiece => ({
  id: `${value}${color}${joker ? 'c' : ''}`,
  kind: 'tile',
  color,
  value,
  ...(joker ? { special: 'comodi' as const } : {}),
});

/** Una fila d'exemple, amb fitxes petites. */
function Example({ tiles, label }: { tiles: TilePiece[]; label: string }) {
  return (
    <span className="rcd-exemple" role="img" aria-label={label}>
      {tiles.map((t, i) => (
        <span key={i} className="rcd-exemple-fitxa">
          <PieceView piece={t} />
        </span>
      ))}
    </span>
  );
}

function Dialog({ label, onClose, children }: { label: string; onClose(): void; children: ReactNode }) {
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
    <div className="rcd-capa" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} className="rcd-dialeg" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        <button type="button" className="rcd-tanca" onClick={onClose} aria-label="Tanca">
          ×
        </button>
        {children}
      </div>
    </div>
  );
}

/** «Com es juga»: les regles en poques línies, amb exemples. És l'única explicació del faristol. */
export function HowToPlay({ onClose, onExport, legacy, training }: { training: boolean; legacy?: boolean; onClose(): void; onExport?(): void }) {
  return (
    <Dialog label="Com es juga" onClose={onClose}>
      <h3>Com es juga</h3>
      {training ? (
        <p>
          A l’entrenament, els uns són rodons, els dosos són quadrats i els tresos són hexagonals.
          Toca una fitxa per il·luminar les del mateix número. Per fer escales, fixa’t en el color de fons.
        </p>
      ) : (
        <p>
          El mateix tauler per a tothom. Tens <strong>{TOTAL_MOVES} jugades</strong> ({MOVES.base} + {MOVES.extra}, ja comptades) per fer tants punts com
          puguis. Un sol intent puntuable al dia.
        </p>
      )}
      <ul className="rcd-regles">
        <li>
          <strong>Intercanvia</strong> dues fitxes veïnes (lliscant o tocant-les) per fer una combinació. Si no combinen, tornen al lloc i no gastes res.
        </li>
        <li>
          <strong>Trio</strong>: el mateix número de tres colors. <strong>Quartet</strong>: dels quatre colors.
          <Example tiles={[tile(2, 'red'), tile(2, 'blue'), tile(2, 'orange'), tile(2, 'black')]} label="Quartet: 2 vermell, 2 blau, 2 groc, 2 negre" />
        </li>
        <li>
          <strong>Escala</strong>: 1-2-3 o 3-2-1 del mateix color. El <strong>comodí</strong> ★ fa la fitxa que falta (un per combinació).
          <Example tiles={[tile(1, 'blue'), tile(2, 'red', true), tile(3, 'blue')]} label="Escala: 1 blau, comodí, 3 blau" />
        </li>
        <li>
          Una combinació s’emporta <strong>tota la fila</strong> (o tota la columna). Cauen fitxes noves: la primera de cada columna es veu a dalt.
        </li>
        <li>
          <strong>Faristol</strong>: toca una de les tres fitxes (o arrossega-la) i després qualsevol fitxa del tauler. Si la del faristol fa una combinació
          on la poses, la del tauler passa al faristol, al mateix lloc. Gasta una jugada, com un intercanvi.
          <Example tiles={[tile(3, 'red'), tile(3, 'blue'), tile(3, 'orange')]} label="El 3 groc del faristol completa un trio amb el 3 vermell i el 3 blau" />
        </li>
        <li>
          <strong>Punts</strong>. {legacy ? (
            <>Aquesta partida conserva la puntuació anterior. Cada fitxa val el seu número, el comodí val 2 i la jugada directa suma 20 per quartet i 10 per línia addicional.</>
          ) : (
            <>L’1 val 5, el 2 i el comodí en valen 10 i el 3 en val 15. Suma {POINTS.line} punts per línia.
          A la jugada inicial, dues línies multipliquen el total per 2, tres per 3,5 i quatre per 5. Després suma {POINTS.quartet} per quartet.
          Una fila que suma 16 amb un quartet dona 140 punts.</>
          )}
        </li>
        <li>
          <strong>Cadenes</strong>. Si la caiguda forma noves combinacions, la primera cascada val ×2, la segona ×3, la tercera ×4 i les següents ×5. Amb «Cadenes ×2» arribes a ×10.
        </li>
        <li>
          <strong>Ajudes del dia</strong>: «Pista» ×{HELPS.pista} tria la jugada que dona més punts entre el tauler i el faristol, incloses les cascades i les bonificacions. Toca la casella verda per jugar-la.
          «Canvia-les totes» ×{HELPS.canvi}, «Intercanvi lliure» ×{HELPS.lliure} (dues veïnes sense combinar) i «Cadenes ×2»
          ×{HELPS.cadenes} (les cascades de les {CHAIN_BOOST.moves} jugades següents valen el doble). No gasten jugades.
        </li>
      </ul>
      <p className="rcd-ajuda-peu">Quan acabis, pots fer entrenaments amb altres taulers: no compten per a la classificació.</p>
      {onExport && (
        <button type="button" className="rcd-exporta" onClick={onExport}>
          Baixa l’historial (JSON)
        </button>
      )}
    </Dialog>
  );
}
