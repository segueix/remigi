/**
 * Els cinc cofres del camí de RemiCrack, en SVG (espai de 124×114, amb la
 * base del cofre a y≈96): pirata, reial, «crack», fitxes i caramel. Vegeu
 * `remicrack/cofres.ts`.
 */
import type { ChestStyle } from '../remicrack/cofres';

const shadow = `<ellipse cx="62" cy="99" rx="48" ry="8" fill="rgba(0,0,0,.28)"/>`;
// Formes comunes: tapa arrodonida i caixa.
const LID = 'M12 54 V40 Q12 14 60 14 Q108 14 108 40 V54 Z';
const BODY = 'M14 52 H106 V90 Q106 96 100 96 H20 Q14 96 14 90 Z';
const star = (x: number, y: number, r: number, c = '#fff') =>
  `<path d="M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z" fill="${c}"/>`;

/* 1. El cofre del pirata: fusta, cèrcols de ferro i pany d'or. */
function pirata(id: string): string {
  return `<g>
  <defs>
    <linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8743a"/><stop offset="1" stop-color="#8a4f24"/></linearGradient>
    <linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a5a2a"/><stop offset="1" stop-color="#6e3d1b"/></linearGradient>
  </defs>
  ${shadow}
  <path d="${BODY}" fill="url(#${id}c)" stroke="#3b2210" stroke-width="3" stroke-linejoin="round"/>
  <path d="M16 68 H104 M16 82 H104" stroke="#5a3214" stroke-width="2.2" opacity=".7"/>
  <path d="M30 70 l10 0 M64 84 l14 0 M84 60 l10 0" stroke="#c98b52" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>
  <path d="${LID}" fill="url(#${id}t)" stroke="#3b2210" stroke-width="3" stroke-linejoin="round"/>
  <path d="M15 38 Q22 20 60 20 Q98 20 105 38" stroke="#5a3214" stroke-width="2" fill="none" opacity=".6"/>
  <path d="M24 30 Q40 22 56 22" stroke="#d99a5f" stroke-width="3" stroke-linecap="round" fill="none" opacity=".7"/>
  <rect x="10" y="50" width="100" height="7" rx="3" fill="#4a4f57" stroke="#2a2d33" stroke-width="2"/>
  ${[26, 94]
    .map(
      (x: number) => `<path d="M${x - 5} 18 Q${x} 16 ${x + 5} 18 V96 H${x - 5}Z" fill="#5c626b" stroke="#2a2d33" stroke-width="2"/>
  <circle cx="${x}" cy="30" r="1.8" fill="#b9c2cc"/><circle cx="${x}" cy="44" r="1.8" fill="#b9c2cc"/><circle cx="${x}" cy="66" r="1.8" fill="#b9c2cc"/><circle cx="${x}" cy="84" r="1.8" fill="#b9c2cc"/>`,
    )
    .join('')}
  <path d="M50 46 H70 V64 Q70 70 60 74 Q50 70 50 64 Z" fill="#f4c430" stroke="#7a5200" stroke-width="2.4" stroke-linejoin="round"/>
  <circle cx="60" cy="57" r="3.4" fill="#3b2210"/><path d="M58.4 58 L57 66 H63 L61.6 58Z" fill="#3b2210"/>
  <path d="M53 49 H62" stroke="#fff3b0" stroke-width="2" stroke-linecap="round"/>
</g>`;
}

/* 2. El cofre reial: or, vellut vermell i pedres precioses. */
function reial(id: string): string {
  return `<g>
  <defs>
    <linearGradient id="${id}o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset=".55" stop-color="#f4b62a"/><stop offset="1" stop-color="#c98500"/></linearGradient>
    <linearGradient id="${id}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0344f"/><stop offset="1" stop-color="#9c1530"/></linearGradient>
  </defs>
  ${shadow}
  <path d="${BODY}" fill="url(#${id}v)" stroke="#5c0a1c" stroke-width="3" stroke-linejoin="round"/>
  <path d="${LID}" fill="url(#${id}v)" stroke="#5c0a1c" stroke-width="3" stroke-linejoin="round"/>
  <path d="M30 28 Q44 20 58 20" stroke="#ff8ea0" stroke-width="3" stroke-linecap="round" fill="none" opacity=".75"/>
  <rect x="10" y="49" width="100" height="8" rx="3.5" fill="url(#${id}o)" stroke="#8a5a00" stroke-width="2"/>
  <path d="M14 90 Q14 96 20 96 H100 Q106 96 106 90 V86 H14Z" fill="url(#${id}o)" stroke="#8a5a00" stroke-width="2"/>
  ${[24, 96]
    .map((x: number) => `<path d="M${x - 6} 19 Q${x} 16 ${x + 6} 19 V96 H${x - 6}Z" fill="url(#${id}o)" stroke="#8a5a00" stroke-width="2"/>`)
    .join('')}
  <path d="M38 14 L44 6 L52 12 L60 3 L68 12 L76 6 L82 14Z" fill="url(#${id}o)" stroke="#8a5a00" stroke-width="2" stroke-linejoin="round"/>
  <circle cx="44" cy="6" r="2.4" fill="#3dd6f5"/><circle cx="60" cy="3" r="2.8" fill="#e63946"/><circle cx="76" cy="6" r="2.4" fill="#3dd6f5"/>
  <ellipse cx="24" cy="36" rx="3.6" ry="4.6" fill="#2fbf71" stroke="#0e5c33" stroke-width="1.4"/>
  <ellipse cx="96" cy="36" rx="3.6" ry="4.6" fill="#2fbf71" stroke="#0e5c33" stroke-width="1.4"/>
  <ellipse cx="24" cy="72" rx="3.6" ry="4.6" fill="#3d7bff" stroke="#14307a" stroke-width="1.4"/>
  <ellipse cx="96" cy="72" rx="3.6" ry="4.6" fill="#3d7bff" stroke="#14307a" stroke-width="1.4"/>
  <circle cx="60" cy="60" r="13" fill="url(#${id}o)" stroke="#8a5a00" stroke-width="2.4"/>
  <path d="M60 51 L67 58 L60 70 L53 58Z" fill="#b04cff" stroke="#4b0f7a" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M56.5 56 L60 52.5 L62 54.5" stroke="#f0d4ff" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  ${star(104, 12, 6)}${star(14, 24, 4)}${star(112, 66, 3.5)}
</g>`;
}

/* 3. El cofre «crack»: cristall lila amb esquerdes per on surt la llum. */
function crack(id: string): string {
  return `<g>
  <defs>
    <linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a78bfa"/><stop offset="1" stop-color="#6d28d9"/></linearGradient>
    <linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#3b0f8c"/></linearGradient>
    <radialGradient id="${id}l" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffbe0"/><stop offset=".4" stop-color="#fde047" stop-opacity=".8"/><stop offset="1" stop-color="#fde047" stop-opacity="0"/></radialGradient>
    <filter id="${id}g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
  </defs>
  ${shadow}
  <ellipse cx="60" cy="52" rx="58" ry="20" fill="url(#${id}l)" opacity=".85"/>
  <path d="${BODY}" fill="url(#${id}c)" stroke="#22d3ee" stroke-width="3" stroke-linejoin="round"/>
  <path d="M22 60 L34 70 L28 88 M88 62 L98 74" stroke="#c4b5fd" stroke-width="1.4" fill="none" opacity=".55"/>
  <path d="${LID}" fill="url(#${id}t)" stroke="#22d3ee" stroke-width="3" stroke-linejoin="round"/>
  <path d="M20 40 L34 22 M46 18 L40 40 M78 18 L90 34" stroke="#ede9fe" stroke-width="2" stroke-linecap="round" opacity=".7"/>
  <path d="M12 53 H108" stroke="#fde047" stroke-width="5" filter="url(#${id}g)"/>
  <path d="M12 53 H108" stroke="#fffbe0" stroke-width="1.8"/>
  <path d="M42 96 L48 84 L42 76 L52 66 L46 58 L56 53" stroke="#fde047" stroke-width="6" fill="none" stroke-linejoin="round" filter="url(#${id}g)"/>
  <path d="M42 96 L48 84 L42 76 L52 66 L46 58 L56 53" stroke="#fffbe0" stroke-width="2.2" fill="none" stroke-linejoin="round"/>
  <path d="M60 53 L64 40 L58 32 L66 22" stroke="#fde047" stroke-width="5" fill="none" stroke-linejoin="round" filter="url(#${id}g)"/>
  <path d="M60 53 L64 40 L58 32 L66 22" stroke="#fffbe0" stroke-width="1.8" fill="none" stroke-linejoin="round"/>
  <rect x="66" y="58" width="22" height="22" rx="6" fill="#22d3ee" stroke="#0e7490" stroke-width="2.2"/>
  ${star(77, 69, 7, '#ffffff')}
  <path d="M60 4 V12 M40 8 L44 15 M80 8 L76 15 M24 18 L30 23 M96 18 L90 23" stroke="#fde047" stroke-width="2.6" stroke-linecap="round"/>
</g>`;
}

/* 4. El cofre de fitxes: les quatre fitxes del Remigi (vermell, blau, groc i negre). */
function fitxes(id: string): string {
  const tile = (x: number, y: number, bg: string, shape: string) =>
    `<g transform="translate(${x} ${y}) rotate(${(x % 7) - 3})"><rect x="-8.5" y="-8.5" width="17" height="17" rx="3.5" fill="#fffaf0" stroke="#1c1917" stroke-width="1.6"/><rect x="-6.5" y="-6.5" width="13" height="13" rx="2.5" fill="${bg}"/>${shape}</g>`;
  return `<g>
  <defs>
    <linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b5ea8"/><stop offset="1" stop-color="#243b65"/></linearGradient>
    <linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c4a85"/><stop offset="1" stop-color="#172747"/></linearGradient>
  </defs>
  ${shadow}
  <path d="${BODY}" fill="url(#${id}c)" stroke="#0d1830" stroke-width="3" stroke-linejoin="round"/>
  <path d="${LID}" fill="url(#${id}t)" stroke="#0d1830" stroke-width="3" stroke-linejoin="round"/>
  <path d="M26 30 Q40 21 56 20" stroke="#7fa2e6" stroke-width="3" stroke-linecap="round" fill="none" opacity=".7"/>
  <path d="M12 40 Q12 14 60 14 Q108 14 108 40" stroke="#f5c518" stroke-width="3" fill="none"/>
  <rect x="10" y="49" width="100" height="7" rx="3" fill="#f5c518" stroke="#7a5d00" stroke-width="2"/>
  ${tile(28, 72, '#cc0000', '<polygon points="0,-4.2 4.4,3.4 -4.4,3.4" fill="#fff"/>')}
  ${tile(46, 76, '#1d4ed8', '<circle r="3.8" fill="#fff"/>')}
  ${tile(76, 76, '#f5c518', '<polygon points="0,-4.6 4.6,0 0,4.6 -4.6,0" fill="#3a2c00"/>')}
  ${tile(94, 72, '#1c1917', '<rect x="-3.6" y="-3.6" width="7.2" height="7.2" rx=".8" fill="#fff"/>')}
  <rect x="50" y="44" width="20" height="22" rx="5" fill="#f5c518" stroke="#7a5d00" stroke-width="2.2"/>
  <text x="60" y="61" text-anchor="middle" font-family="Arial Rounded MT Bold, Arial, sans-serif" font-weight="900" font-size="15" fill="#243b65">R</text>
  <g transform="translate(60 30)">${tile(0, 0, '#cc0000', '<text y="4.5" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="12" fill="#fff">7</text>')}</g>
</g>`;
}

/* 5. El cofre de caramel: ratlles de piruleta, pany d'espiral i llaminadures. */
function caramel(id: string): string {
  return `<g>
  <defs>
    <pattern id="${id}s" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="14" height="14" fill="#fff5f8"/><rect width="7" height="14" fill="#ff5c8a"/></pattern>
    <linearGradient id="${id}m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7ef0c2"/><stop offset="1" stop-color="#20b483"/></linearGradient>
    <linearGradient id="${id}o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#7a1238" stop-opacity=".25"/></linearGradient>
  </defs>
  ${shadow}
  <path d="${BODY}" fill="url(#${id}s)" stroke="#9d174d" stroke-width="3" stroke-linejoin="round"/>
  <path d="${BODY}" fill="url(#${id}o)"/>
  <path d="${LID}" fill="url(#${id}s)" stroke="#9d174d" stroke-width="3" stroke-linejoin="round"/>
  <path d="${LID}" fill="url(#${id}o)"/>
  <path d="M10 50 Q14 59 22 55 Q30 62 38 55 Q46 62 54 55 Q62 62 70 55 Q78 62 86 55 Q94 62 102 55 Q108 58 110 50 Z" fill="url(#${id}m)" stroke="#0f7a57" stroke-width="2" stroke-linejoin="round"/>
  <circle cx="60" cy="66" r="13" fill="#fff" stroke="#9d174d" stroke-width="2.4"/>
  <path d="M60 66 m0 -1.5 a1.5 1.5 0 1 1 -1.5 1.5 a3.5 3.5 0 0 1 3.5 -3.5 a5.5 5.5 0 0 1 5.5 5.5 a7.5 7.5 0 0 1 -7.5 7.5 a9.5 9.5 0 0 1 -9.5 -9.5" stroke="#ff5c8a" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  <ellipse cx="34" cy="14" rx="7" ry="5.5" fill="#ffd23f" stroke="#b7791f" stroke-width="1.6"/>
  <ellipse cx="50" cy="10" rx="6" ry="5" fill="#3dd6f5" stroke="#0e7490" stroke-width="1.6"/>
  <path d="M70 12 l-4 -6 M70 12 l4 -6" stroke="#b04cff" stroke-width="2" stroke-linecap="round"/>
  <ellipse cx="70" cy="12" rx="6.5" ry="4.5" fill="#b04cff" stroke="#5b1a96" stroke-width="1.6"/>
  <ellipse cx="86" cy="15" rx="6" ry="5" fill="#7ef0c2" stroke="#0f7a57" stroke-width="1.6"/>
  <circle cx="32" cy="12" r="1.6" fill="#fff" opacity=".8"/><circle cx="48" cy="8.5" r="1.4" fill="#fff" opacity=".8"/><circle cx="84" cy="13" r="1.4" fill="#fff" opacity=".8"/>
</g>`;
}


const ART: Record<ChestStyle, (id: string) => string> = { pirata, reial, crack, fitxes, caramel };

/** El dibuix d'un cofre (`id`: un prefix únic per als degradats). */
export function chestSvg(style: ChestStyle, id: string): string {
  return ART[style](id);
}

export const CHEST_VIEWBOX = '0 -6 124 114';
