import { useEffect, useMemo } from 'react';
import type { TileColor } from '@remigi/core';
import { ColorShape } from '../components/TileView';
import { Ratlles } from './RemiCrackRatlles';
import { ArrowIcon, BurstIcon, InstallIcon } from '../components/icons';
import { isStandalone } from '../pwa/install';
import { isChristmas } from '../remicrack/cami';
import { LEVELS_PER_DAY, readProgress, readStars } from '../remicrack/desat';
import { applyTier } from '../remicrack/rendiment';

/**
 * El tauler en miniatura del bàner: quatre files. La tercera és la jugada (tres
 * 5 de colors diferents i un 2): s'encén, un raig la travessa, esclata amb
 * «CRACK!» i hi tornen a caure fitxes noves. El dau de dalt roda. En bucle i
 * sense salts: en acabar, el tauler torna a ser el mateix.
 */
type MiniCell = { color: TileColor; value: number } | 'dau';
const MINI: MiniCell[][] = [
  [{ color: 'blue', value: 3 }, 'dau', { color: 'orange', value: 1 }, { color: 'red', value: 4 }],
  [{ color: 'black', value: 6 }, { color: 'red', value: 2 }, { color: 'blue', value: 6 }, { color: 'orange', value: 3 }],
  [{ color: 'red', value: 5 }, { color: 'blue', value: 5 }, { color: 'orange', value: 5 }, { color: 'black', value: 2 }],
  [{ color: 'orange', value: 4 }, { color: 'black', value: 1 }, { color: 'red', value: 6 }, { color: 'blue', value: 2 }],
];
const MATCH_ROW = 2;
/** Les espurnes de l'esclat: angle (graus) i distància (en caselles). */
const SPARKS = [-160, -120, -75, -35, 0, 30, 70, 115, 150, 185].map((angle, i) => ({ angle, far: 1.2 + (i % 3) * 0.35 }));

const DOTS_FIVE = [0, 2, 4, 6, 8];

interface Props {
  onPlay(): void;
}

/**
 * El bàner del RemiCrack a l'inici, damunt del Tretigis: lila elèctric amb un
 * sol de raigs que gira, les lletres de llaminadura del joc i un tauler on
 * esclata una línia. Tot el bàner porta al joc; l'enllaç per tenir-lo com a
 * app (l'entrada `remicrack/`, amb el seu manifest) va per damunt.
 */
export function RemiCrackBanner({ onPlay }: Props) {
  const { level, stars, christmas, standalone } = useMemo(() => {
    const all = readStars();
    return {
      level: readProgress().level,
      stars: Object.values(all).reduce((sum, n) => sum + n, 0),
      christmas: isChristmas(new Date()),
      standalone: typeof window !== 'undefined' && isStandalone(),
    };
  }, []);
  const started = level > 1 || stars > 0;
  // Als mòbils de gama baixa, el sol del bàner no gira (`remicrack/rendiment.ts`).
  useEffect(() => applyTier(), []);

  return (
    <div className={`rc-banner${christmas ? ' rc-banner-nadal' : ''}`}>
      <span className="rc-banner-sol" aria-hidden="true" />
      {christmas && <span className="rc-banner-neu" aria-hidden="true" />}

      <span className="bn-cap">
        <span className="bn-cap-icona" aria-hidden="true">
          <BurstIcon />
        </span>
        <span className="bn-kicker">{christmas ? 'Nou · Edició de Nadal' : 'Nou · Trenca fitxes'}</span>
      </span>

      <strong className="rc-logo rc-banner-logo" aria-label="RemiCrack">
        {[...'RemiCrack'].map((ch, i) => (
          <span key={i} aria-hidden="true" style={{ '--i': i } as React.CSSProperties}>
            {ch}
          </span>
        ))}
      </strong>

      <span className="rc-banner-text">
        Fes <strong>trios</strong> i <strong>escales</strong>, encadena <strong>explosions</strong> que multipliquen
        els punts i avança pel camí de nivells. Cada dia, <strong>{LEVELS_PER_DAY} nivells nous</strong>.
      </span>

      <span className="rc-banner-meta">
        {started ? (
          <>
            <span className="rc-banner-xip">Nivell {level}</span>
            <span className="rc-banner-xip rc-banner-estrelles">
              <span aria-hidden="true">★</span> {stars}
            </span>
          </>
        ) : (
          <span className="rc-banner-xip">Gratis · en català</span>
        )}
        {!standalone && (
          <a className="rc-banner-app" href={`${import.meta.env.BASE_URL}remicrack/`}>
            <InstallIcon />
            Tingues-lo com a app
          </a>
        )}
      </span>

      <span className="rc-banner-mini" aria-hidden="true">
        <span className="rc-banner-tauler">
          {MINI.map((row, r) =>
            row.map((cell, c) => {
              const style = { gridRow: r + 1, gridColumn: c + 1, '--c': c } as React.CSSProperties;
              const match = r === MATCH_ROW ? ' rcb-jugada' : '';
              if (cell === 'dau')
                return (
                  <span key={`${r}-${c}`} className="rcb-dau" style={style}>
                    {Array.from({ length: 9 }, (_, i) => (
                      <i key={i} className={DOTS_FIVE.includes(i) ? 'on' : undefined} />
                    ))}
                  </span>
                );
              return (
                <span key={`${r}-${c}`} className={`rcb-fitxa rc-${cell.color}${match}`} style={style} data-n={cell.value <= 3 ? cell.value : undefined}>
                  <Ratlles value={cell.value} />
                  <ColorShape color={cell.color} />
                  <span className="rcb-num">{cell.value}</span>
                </span>
              );
            }),
          )}
          <span className="rcb-raig" style={{ gridRow: MATCH_ROW + 1 }} />
          <span className="rcb-esclat" style={{ gridRow: MATCH_ROW + 1 }}>
            {SPARKS.map((spark, i) => (
              <i key={i} style={{ '--a': `${spark.angle}deg`, '--d': spark.far } as React.CSSProperties} />
            ))}
          </span>
          <span className="rcb-crack">CRACK!</span>
          <span className="rcb-punts">+450</span>
        </span>
      </span>

      <button type="button" className="rc-banner-cta" onClick={onPlay} aria-label="RemiCrack">
        <span>{started ? `Juga el nivell ${level}` : 'Juga'}</span>
        <ArrowIcon />
      </button>
    </div>
  );
}
