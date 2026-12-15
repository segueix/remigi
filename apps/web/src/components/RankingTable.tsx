import type { ReactNode } from 'react';
import type { RankRow } from '../cloud/ranking';
import { RankingIcon } from './icons';
import './RankingTable.css';

/** L'estat d'una classificació: carregant, amb error o feta. */
export type RankLoad<T> = { state: 'carregant' } | { state: 'error' } | { state: 'fet'; rows: RankRow<T>[] };

export interface RankColumn<T> {
  /** La capçalera, una sola vegada: «Jugades», «Índex», «Temps»… */
  label: string;
  value(entry: T): string;
  /** En verd (bo) o en vermell (dolent); sense to, el color normal. */
  tone?(entry: T): 'bo' | 'dolent' | undefined;
}

interface Props<T extends { alias: string }> {
  load: RankLoad<T>;
  /** El text quan encara no hi ha ningú. */
  empty: string;
  /** La primera és la que mana (gran); les altres, el detall. */
  columns: RankColumn<T>[];
  /** El resultat sencer, per als lectors de pantalla. */
  label(entry: T): string;
  /** Un afegit petit al costat del nom («1 pista»). */
  note?(entry: T): string | null;
  /** Torna a carregar (quan ha fallat). */
  onRetry?(): void;
}

const MEDALS = ['🥇', '🥈', '🥉'];

/**
 * La taula comuna de totes les classificacions: els tres primers en un podi
 * i, a sota, la resta en files. La teva fila va destacada i, si queda per
 * sota de la pantalla, es queda enganxada a baix perquè sempre la vegis.
 */
export function RankingTable<T extends { alias: string }>({ load, empty, columns, label, note, onRetry }: Props<T>) {
  if (load.state === 'carregant') {
    return (
      <div className="rk-carregant" role="status" aria-label="Carregant la classificació">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="rk-carregant-fila" />
        ))}
      </div>
    );
  }
  if (load.state === 'error') {
    return (
      <div className="rk-buit rk-error">
        <p>No s’ha pogut carregar la classificació.</p>
        {onRetry && (
          <button type="button" className="secondary" onClick={onRetry}>
            Torna-ho a provar
          </button>
        )}
      </div>
    );
  }
  const { rows } = load;
  if (rows.length === 0) {
    return (
      <div className="rk-buit">
        <span className="rk-buit-icona" aria-hidden="true">
          <RankingIcon />
        </span>
        <p>{empty}</p>
      </div>
    );
  }

  /* El podi, només amb tres primers de debò (cap fila afegida a sota). */
  const podium = rows.length >= 3 && rows.slice(0, 3).every((row) => row.place >= 1 && row.place <= 3 && !row.gap);
  const rest = podium ? rows.slice(3) : rows;
  const [main, ...details] = columns;

  return (
    <div className="rk">
      {podium && (
        <ol className="rk-podi" aria-label="Podi">
          {rows.slice(0, 3).map((row, i) => (
            <li key={row.id} className={`rk-podi-lloc rk-podi-${i + 1}${row.you ? ' jo' : ''}`}>
              <span className="rk-podi-medalla" aria-hidden="true">
                {MEDALS[row.place - 1]}
              </span>
              <span className="rk-podi-nom">
                {row.entry.alias}
                {row.you && <span className="rk-tu">Tu</span>}
              </span>
              <span className={toneClass('rk-podi-valor', main, row.entry)} aria-label={`${row.place}a posició: ${label(row.entry)}`}>
                {main.value(row.entry)}
              </span>
              {(details.length > 0 || note?.(row.entry)) && (
                <span className="rk-podi-detall" aria-hidden="true">
                  {[...details.map((column) => `${column.label} ${column.value(row.entry)}`), note?.(row.entry)]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              )}
              <span className="rk-podi-base" aria-hidden="true">
                {row.place}
              </span>
            </li>
          ))}
        </ol>
      )}

      {rest.length > 0 && (
      <ol className="rk-llista" style={{ ['--rk-columnes' as string]: columns.length }}>
        <li className="rk-capcalera" aria-hidden="true">
          <span>#</span>
          <span>Jugador</span>
          {columns.map((column) => (
            <span key={column.label} className="rk-num">
              {column.label}
            </span>
          ))}
        </li>
        {rest.map((row) => {
          const extra = note?.(row.entry);
          return (
            <li key={row.id} className={['rk-fila', row.you && 'jo', row.gap && 'salt'].filter(Boolean).join(' ')}>
              <span className={row.place >= 1 && row.place <= 3 ? 'rk-pos medalla' : 'rk-pos'}>
                {row.place === 0 ? '·' : row.place <= 3 ? MEDALS[row.place - 1] : row.place}
              </span>
              <span className="rk-nom">
                <span className="rk-nom-text">{row.entry.alias}</span>
                {row.you && <span className="rk-tu">Tu</span>}
                {extra && <small className="rk-nota-fila">{extra}</small>}
              </span>
              <span className={toneClass('rk-num rk-principal', main, row.entry)} aria-label={label(row.entry)}>
                {main.value(row.entry)}
              </span>
              {details.map((column) => (
                <span key={column.label} className={toneClass('rk-num rk-detall', column, row.entry)} aria-hidden="true">
                  {column.value(row.entry)}
                </span>
              ))}
            </li>
          );
        })}
      </ol>
      )}
    </div>
  );
}

function toneClass<T>(base: string, column: RankColumn<T>, entry: T): string {
  const tone = column.tone?.(entry);
  return tone ? `${base} ${tone}` : base;
}

/** Una nota plegable: «Com es compta», amb l'explicació a dins. */
export function RankingInfo({ children }: { children: ReactNode }) {
  return (
    <details className="rk-info">
      <summary>Com es compta</summary>
      <div className="rk-info-text dia-ranking-nota" role="note">
        {children}
      </div>
    </details>
  );
}
