import { useId, type KeyboardEvent, type ReactElement } from 'react';
import { CheckIcon } from './icons';
import type { Edat } from '../piano/perfils';
import { NOM_EDAT, EDATS } from '../piano/perfils';

/**
 * Els tres retrats rodons per triar els colors i la música: joves
 * (20–40 anys), adults (41–60) i grans (61 o més). Cada cercle porta dues
 * figures de la mateixa edat, una dona i un home, separades per una diagonal:
 * la dona a dalt a l'esquerra i l'home a baix a la dreta. Dibuixats per l'app
 * (cap imatge externa).
 *
 * Cada figura es dibuixa en un quadre de 64 × 64 (cara al voltant de 32, 29) i
 * es redueix per encabir-la a la seva meitat del cercle.
 */

/** Espatlles i tronc (el tronc baixa prou perquè la diagonal el talli net). */
const SHOULDERS = 'M6 66 C8 51 19 46 32 46 C45 46 56 51 58 66 L58 110 L6 110 Z';

/** El coll alt de les dessuadores. */
const HOOD = 'M19 49 C21 43.5 26 41.5 32 41.5 C38 41.5 43 43.5 45 49 C41 47 37 46.4 32 46.4 C27 46.4 23 47 19 49 Z';

interface FaceProps {
  skin: string;
  mouth?: string;
  lips?: string;
  blush?: boolean;
}

function Face({ skin, mouth = 'M28.6 35 Q32 37.6 35.4 35', lips = '#7a3b2e', blush = false }: FaceProps) {
  return (
    <>
      <rect x="27" y="37" width="10" height="11" rx="3" fill={skin} />
      <ellipse cx="32" cy="28.5" rx="11.6" ry="13" fill={skin} />
      <ellipse cx="20.6" cy="29.5" rx="1.8" ry="2.6" fill={skin} />
      <ellipse cx="43.4" cy="29.5" rx="1.8" ry="2.6" fill={skin} />
      <circle cx="27.6" cy="29.4" r="1.35" fill="#2b2522" />
      <circle cx="36.4" cy="29.4" r="1.35" fill="#2b2522" />
      {blush && (
        <>
          <circle cx="24.8" cy="33.6" r="2.2" fill="#ef8f8f" opacity="0.4" />
          <circle cx="39.2" cy="33.6" r="2.2" fill="#ef8f8f" opacity="0.4" />
        </>
      )}
      <path d={mouth} fill="none" stroke={lips} strokeWidth="1.4" strokeLinecap="round" />
    </>
  );
}

/** Ulleres rodones, per als grans. */
function Glasses() {
  return (
    <>
      <circle cx="27.6" cy="29.4" r="3.6" fill="none" stroke="#4a4a52" strokeWidth="1.1" />
      <circle cx="36.4" cy="29.4" r="3.6" fill="none" stroke="#4a4a52" strokeWidth="1.1" />
      <path d="M31.2 29 Q32 28.4 32.8 29 M24 29 L21.6 28.4 M40 29 L42.4 28.4" fill="none" stroke="#4a4a52" strokeWidth="1.1" />
    </>
  );
}

/** Les arrugues de les galtes, per als grans. */
const WRINKLES = 'M24.6 34 Q25.4 35.6 26.6 36.4 M39.4 34 Q38.6 35.6 37.4 36.4';

/** Una noia: cabell llarg amb serrell, dessuadora lila i auriculars. */
function YoungWoman() {
  return (
    <>
      <path d={SHOULDERS} fill="#8b5cc7" />
      <path d={HOOD} fill="#7246ad" />
      <path d="M18.4 30 C17 16 24 10 32 10 C40 10 47 16 45.6 30 L47 52 C41 55 23 55 17 52 Z" fill="#4a2e22" />
      <Face skin="#f3cdb0" blush lips="#b4505a" />
      <path
        d="M19.8 27.6 C18.8 15.4 25 10.6 32 10.6 C39 10.6 45.2 15.4 44.2 27.6 C42.6 21.6 39.6 18.4 35.6 17.8 C31.8 21.4 25.6 22.4 19.8 27.6 Z"
        fill="#4a2e22"
      />
      <circle cx="21" cy="32" r="1.7" fill="#f8f8fb" />
      <circle cx="43" cy="32" r="1.7" fill="#f8f8fb" />
    </>
  );
}

/** Un noi: dessuadora amb caputxa, serrell despentinat i auriculars al coll. */
function YoungMan() {
  return (
    <>
      <path d={SHOULDERS} fill="#3f8f6b" />
      <path d={HOOD} fill="#2f7454" />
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

/** Una dona adulta: melena curta castanya, arracades i brusa amb escot. */
function AdultWoman() {
  return (
    <>
      <path d={SHOULDERS} fill="#2a9d8f" />
      <path d="M18.8 34 C17 18 23 11 32 11 C41 11 47 18 45.2 34 C45 38.4 43 40.6 40.6 40.6 L23.4 40.6 C21 40.6 19 38.4 18.8 34 Z" fill="#9c4a2a" />
      <Face skin="#dba27e" blush lips="#a8404c" mouth="M28.8 35.4 Q32 37.6 35.2 35.4" />
      <path d="M26.6 45.6 L32 52.6 L37.4 45.6 Z" fill="#dba27e" />
      <path d="M20.2 28 C19.6 16 25 11.6 32 11.6 C39.6 11.6 44.6 16 44 28 C43 22 39.6 18.4 33 17.8 C29 19.6 24 22.2 20.2 28 Z" fill="#9c4a2a" />
      <circle cx="20.6" cy="34" r="1.3" fill="#e8b84a" />
      <circle cx="43.4" cy="34" r="1.3" fill="#e8b84a" />
    </>
  );
}

/** Un home adult: clenxa al costat, barba curta i camisa amb coll. */
function AdultMan() {
  return (
    <>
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

/** Les perles del collaret, en arc sota el coll. */
const PEARLS = [26.4, 28.6, 30.9, 33.1, 35.4, 37.6].map((x) => ({ x, y: 46.6 + 2.4 * (1 - ((x - 32) / 6.4) ** 2) }));

/** Una dona gran: cabell gris recollit en un monyo, ulleres, collaret de perles i jaqueta de punt. */
function OldWoman() {
  return (
    <>
      <path d={SHOULDERS} fill="#7d6bb3" />
      <path d="M25.6 45.6 L32 55 L38.4 45.6 Z" fill="#f4ece2" />
      <circle cx="32" cy="9.8" r="5.2" fill="#d4d4dc" />
      <Face skin="#efc9a6" blush lips="#a8505a" mouth="M28.8 35.4 Q32 37.4 35.2 35.4" />
      <path d="M19.8 30.4 C18.6 17.6 24.6 12.4 32 12.4 C39.4 12.4 45.4 17.6 44.2 30.4 C43 23 39.4 18.6 32 18.6 C24.6 18.6 21 23 19.8 30.4 Z" fill="#dcdce3" />
      <path d="M24 15.8 Q32 13.6 40 15.8" fill="none" stroke="#b9b9c4" strokeWidth="0.8" strokeLinecap="round" />
      <Glasses />
      <path d={WRINKLES} fill="none" stroke="#c99d7b" strokeWidth="0.8" strokeLinecap="round" />
      {PEARLS.map(({ x, y }) => (
        <circle key={x} cx={x} cy={y} r="1.15" fill="#fbf8f2" stroke="#cfc4b2" strokeWidth="0.3" />
      ))}
    </>
  );
}

/** Un home gran: cabells blancs als costats, ulleres rodones, arrugues i jaqueta de punt. */
function OldMan() {
  return (
    <>
      <path d={SHOULDERS} fill="#8a3b4a" />
      <path d="M26.4 46 L32 58 L37.6 46 Z" fill="#f2e7d8" />
      <circle cx="32" cy="55" r="0.9" fill="#5b2330" />
      <circle cx="32" cy="60" r="0.9" fill="#5b2330" />
      <Face skin="#efc9a6" mouth="M28.8 35.4 Q32 37.4 35.2 35.4" />
      <path d="M19.8 31 C19 23 20.6 18.4 24.4 16.4 C23.2 20.4 22.8 24.8 23.4 30 Z" fill="#eeeef2" />
      <path d="M44.2 31 C45 23 43.4 18.4 39.6 16.4 C40.8 20.4 41.2 24.8 40.6 30 Z" fill="#eeeef2" />
      <path d="M27 20.6 Q32 19 37 20.6 M28.4 23 Q32 21.8 35.6 23" fill="none" stroke="#c99d7b" strokeWidth="0.9" strokeLinecap="round" />
      <path d="M25.2 25.4 L29.6 24.8 M34.4 24.8 L38.8 25.4" stroke="#e4e4ea" strokeWidth="1.5" strokeLinecap="round" />
      <Glasses />
      <path d={WRINKLES} fill="none" stroke="#c99d7b" strokeWidth="0.8" strokeLinecap="round" />
    </>
  );
}

interface Parella {
  dona: () => ReactElement;
  home: () => ReactElement;
  /** Fons de la meitat de la dona i de la de l'home. */
  fons: [string, string];
}

const PARELLES: Record<Edat, Parella> = {
  jove: { dona: YoungWoman, home: YoungMan, fons: ['#f7d3e4', '#bfe3f2'] },
  adult: { dona: AdultWoman, home: AdultMan, fons: ['#cdeedd', '#f6dc9b'] },
  gran: { dona: OldWoman, home: OldMan, fons: ['#f5dfcb', '#d9d2f0'] },
};

/** On va cada figura, reduïda, dins del cercle de 64: la dona amunt i a l'esquerra, l'home avall i a la dreta. */
const SCALE = 0.64;
const DONA_AT = 'translate(0.6 4.4)';
const HOME_AT = 'translate(22.4 23.4)';

export function AgeAvatar({ edat }: { edat: Edat }) {
  const { dona: Dona, home: Home, fons } = PARELLES[edat];
  // Identificadors propis per als retalls: el mateix retrat pot sortir dues vegades a la pàgina.
  const id = `retall-edat-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg className="avatar-edat" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={`${id}-cercle`}>
          <circle cx="32" cy="32" r="32" />
        </clipPath>
        <clipPath id={`${id}-dona`}>
          <polygon points="0,0 64,0 0,64" />
        </clipPath>
        <clipPath id={`${id}-home`}>
          <polygon points="64,0 64,64 0,64" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-cercle)`}>
        <g clipPath={`url(#${id}-dona)`}>
          <rect width="64" height="64" fill={fons[0]} />
          <g transform={`${DONA_AT} scale(${SCALE})`}>
            <Dona />
          </g>
        </g>
        <g clipPath={`url(#${id}-home)`}>
          <rect width="64" height="64" fill={fons[1]} />
          <g transform={`${HOME_AT} scale(${SCALE})`}>
            <Home />
          </g>
        </g>
        <line x1="64" y1="0" x2="0" y2="64" stroke="#fff" strokeWidth="1.6" />
      </g>
    </svg>
  );
}

const LABELS: Record<Edat, string> = { jove: 'Joves', adult: 'Adults', gran: 'Grans' };

/** Un sol control per als colors i la música, també al menú de la partida. */
export function AgePicker({ value, onChange }: { value: Edat; onChange(edat: Edat): void }) {
  function navigate(event: KeyboardEvent<HTMLSpanElement>) {
    const index = EDATS.indexOf(value);
    const count = EDATS.length;
    const positions: Record<string, number> = {
      ArrowLeft: (index + count - 1) % count,
      ArrowUp: (index + count - 1) % count,
      ArrowRight: (index + 1) % count,
      ArrowDown: (index + 1) % count,
      Home: 0,
      End: count - 1,
    };
    const next = positions[event.key];
    if (next === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.querySelectorAll('button')[next].focus();
    onChange(EDATS[next]);
  }

  return (
    <span className="cfg-edats" role="radiogroup" aria-label="Música i aparença" onKeyDown={navigate}>
      {EDATS.map((edat) => (
        <button
          key={edat}
          type="button"
          role="radio"
          className="cfg-edat"
          data-mostra={edat}
          aria-checked={value === edat}
          aria-label={LABELS[edat] + ', ' + NOM_EDAT[edat]}
          tabIndex={value === edat ? 0 : -1}
          onClick={() => onChange(edat)}
        >
          <AgeAvatar edat={edat} />
          {LABELS[edat]}
          <span className="cfg-paleta" aria-hidden="true" />
          {value === edat && <span className="cfg-triat" aria-hidden="true"><CheckIcon /></span>}
        </button>
      ))}
    </span>
  );
}
