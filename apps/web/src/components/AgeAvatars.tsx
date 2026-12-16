import type { ReactElement } from 'react';
import type { Edat } from '../piano/perfils';
import { NOM_EDAT, EDATS } from '../piano/perfils';

/**
 * Els tres retrats rodons per triar per a qui es compon la música: un
 * adolescent (20–40 anys), un adult (41–60) i un ancià (61 o més). Dibuixats
 * per l'app (cap imatge externa) i sense rètol a sota: el nom de cada franja
 * només el sent qui fa servir un lector de pantalla.
 */

const SHOULDERS = 'M6 66 C8 51 19 46 32 46 C45 46 56 51 58 66 Z';

function Face({ skin, mouth = 'M28.6 35 Q32 37.6 35.4 35' }: { skin: string; mouth?: string }) {
  return (
    <>
      <rect x="27" y="37" width="10" height="11" rx="3" fill={skin} />
      <ellipse cx="32" cy="28.5" rx="11.6" ry="13" fill={skin} />
      <ellipse cx="20.6" cy="29.5" rx="1.8" ry="2.6" fill={skin} />
      <ellipse cx="43.4" cy="29.5" rx="1.8" ry="2.6" fill={skin} />
      <circle cx="27.6" cy="29.4" r="1.35" fill="#2b2522" />
      <circle cx="36.4" cy="29.4" r="1.35" fill="#2b2522" />
      <path d={mouth} fill="none" stroke="#7a3b2e" strokeWidth="1.4" strokeLinecap="round" />
    </>
  );
}

/** Un adolescent: dessuadora amb caputxa, serrell despentinat i auriculars al coll. */
function Teen() {
  return (
    <>
      <circle cx="32" cy="32" r="32" fill="#bfe3f2" />
      <path d={SHOULDERS} fill="#3f8f6b" />
      <path d="M19 49 C21 43.5 26 41.5 32 41.5 C38 41.5 43 43.5 45 49 C41 47 37 46.4 32 46.4 C27 46.4 23 47 19 49 Z" fill="#2f7454" />
      <path d="M29.2 49 L28.6 57 M34.8 49 L35.4 57" stroke="#e9f5ef" strokeWidth="1.3" strokeLinecap="round" />
      <Face skin="#f1c7a5" />
      <path
        d="M19.6 27.5 C18.6 16 25 10.6 32.6 11 C40.6 11.4 46.2 16.6 44.6 27.5 C43.4 22.4 41 19.6 37.8 18.6 C37 21.2 34.6 22.4 31.6 21.4 C29.6 23.4 26 23.8 23.6 22.6 C21.8 23.8 20.4 25.4 19.6 27.5 Z"
        fill="#3a2a22"
      />
      <path d="M21.5 44.5 Q32 53 42.5 44.5" fill="none" stroke="#2d2d34" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="21.3" cy="44.2" r="2.6" fill="#2d2d34" />
      <circle cx="42.7" cy="44.2" r="2.6" fill="#2d2d34" />
    </>
  );
}

/** Un adult: clenxa al costat, barba curta i camisa amb coll. */
function Adult() {
  return (
    <>
      <circle cx="32" cy="32" r="32" fill="#f6dc9b" />
      <path d={SHOULDERS} fill="#2f4f7a" />
      <path d="M26.4 45.6 L32 52 L29 53.4 L24.6 47.4 Z M37.6 45.6 L32 52 L35 53.4 L39.4 47.4 Z" fill="#f4f6fb" />
      <Face skin="#d9a07a" mouth="M28.8 35.6 Q32 37.4 35.2 35.6" />
      <path
        d="M20.6 31 C21 40.5 26 43.4 32 43.4 C38 43.4 43 40.5 43.4 31 C42 35.6 39.2 37.8 35.6 38 Q32 36.4 28.4 38 C24.8 37.8 22 35.6 20.6 31 Z"
        fill="#5a3b28"
      />
      <path d="M28.8 35.6 Q32 37.4 35.2 35.6" fill="none" stroke="#7a3b2e" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M20.2 26 C19.8 15.6 26 12.4 32.6 12.4 C40.2 12.4 45 16.4 43.8 26 C42.8 21 40 18.4 34.6 18 C33.8 19.6 31 20.4 27.6 20 C24.2 20.6 21.8 22.6 20.2 26 Z" fill="#5a3b28" />
      <path d="M26 25.6 L29.4 25 M34.6 25 L38 25.6" stroke="#5a3b28" strokeWidth="1.3" strokeLinecap="round" />
    </>
  );
}

/** Un ancià: cabells blancs als costats, ulleres rodones, arrugues i jaqueta de punt. */
function Elder() {
  return (
    <>
      <circle cx="32" cy="32" r="32" fill="#d9d2f0" />
      <path d={SHOULDERS} fill="#8a3b4a" />
      <path d="M26.4 46 L32 58 L37.6 46 Z" fill="#f2e7d8" />
      <circle cx="32" cy="55" r="0.9" fill="#5b2330" />
      <circle cx="32" cy="60" r="0.9" fill="#5b2330" />
      <Face skin="#efc9a6" mouth="M28.8 35.4 Q32 37.4 35.2 35.4" />
      <path d="M19.8 31 C19 23 20.6 18.4 24.4 16.4 C23.2 20.4 22.8 24.8 23.4 30 Z" fill="#eeeef2" />
      <path d="M44.2 31 C45 23 43.4 18.4 39.6 16.4 C40.8 20.4 41.2 24.8 40.6 30 Z" fill="#eeeef2" />
      <path d="M27 20.6 Q32 19 37 20.6 M28.4 23 Q32 21.8 35.6 23" fill="none" stroke="#c99d7b" strokeWidth="0.9" strokeLinecap="round" />
      <path d="M25.2 25.4 L29.6 24.8 M34.4 24.8 L38.8 25.4" stroke="#e4e4ea" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="27.6" cy="29.4" r="3.6" fill="none" stroke="#4a4a52" strokeWidth="1.1" />
      <circle cx="36.4" cy="29.4" r="3.6" fill="none" stroke="#4a4a52" strokeWidth="1.1" />
      <path d="M31.2 29 Q32 28.4 32.8 29 M24 29 L21.6 28.4 M40 29 L42.4 28.4" fill="none" stroke="#4a4a52" strokeWidth="1.1" />
      <path d="M24.6 34 Q25.4 35.6 26.6 36.4 M39.4 34 Q38.6 35.6 37.4 36.4" fill="none" stroke="#c99d7b" strokeWidth="0.8" strokeLinecap="round" />
    </>
  );
}

const PORTRAITS: Record<Edat, () => ReactElement> = { jove: Teen, adult: Adult, gran: Elder };

export function AgeAvatar({ edat }: { edat: Edat }) {
  const Portrait = PORTRAITS[edat];
  return (
    <svg className="avatar-edat" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={`retall-edat-${edat}`}>
          <circle cx="32" cy="32" r="32" />
        </clipPath>
      </defs>
      <g clipPath={`url(#retall-edat-${edat})`}>
        <Portrait />
      </g>
    </svg>
  );
}

/** Els tres retrats en fila: el que es toca és el que sonarà. */
export function AgePicker({ value, onChange }: { value: Edat; onChange(edat: Edat): void }) {
  return (
    <span className="cfg-edats" role="radiogroup" aria-label="Per a quina edat es compon la música">
      {EDATS.map((edat) => (
        <button
          key={edat}
          type="button"
          role="radio"
          className="cfg-edat"
          aria-checked={value === edat}
          aria-label={NOM_EDAT[edat]}
          onClick={() => onChange(edat)}
        >
          <AgeAvatar edat={edat} />
        </button>
      ))}
    </span>
  );
}
