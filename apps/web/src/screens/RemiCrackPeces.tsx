/**
 * Com es dibuixen les peces de RemiCrack (fitxes, daus, elements i caselles)
 * i la presentació de cada element (`ElementCard`): què és, com funciona i un
 * consell. Es fa servir al tauler, a l'entrada del nivell i a l'ajuda.
 */
import { memo } from 'react';
import { ColorShape } from '../components/TileView';
import type { Cell, Piece, TilePiece } from '../remicrack/remicrack';
import { ELEMENTS, GROUP_NAMES, type ElementId } from '../remicrack/elements';
import { FESTA, type FestaId } from '../remicrack/festes';
import { Ratlles } from './RemiCrackRatlles';

const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

export function DieFace({ face, className }: { face: number; className?: string }) {
  return (
    <span className={className ? `rc-dau ${className}` : 'rc-dau'} data-cara={face}>
      {Array.from({ length: 9 }, (_, i) => (
        <i key={i} className={PIPS[face]!.includes(i) ? 'on' : undefined} />
      ))}
    </span>
  );
}

/**
 * El dau que roda una casella: un cub amb la cara d'ara al davant i la nova
 * al costat d'on ve, que gira 90° mentre avança, com si rodés per la taula.
 */
export function RollingDie({ from, to, dx, dy }: { from: number; to: number; dx: number; dy: number }) {
  const dir = dx > 0 ? 'dreta' : dx < 0 ? 'esquerra' : dy > 0 ? 'avall' : 'amunt';
  return (
    <span className="rc-cub">
      <span className={`rc-cub-cos rc-roda-${dir}`}>
        <DieFace face={from} className="rc-cara-davant" />
        <DieFace face={to} className={`rc-cara-${dir}`} />
      </span>
    </span>
  );
}

type Special = NonNullable<TilePiece['special']>;

/** Les icones de les fitxes especials (traç, com les de l'app), en un medalló a la cantonada. */
const MARKS: Partial<Record<Special, React.ReactNode>> = {
  bomba: (
    <>
      <circle cx="11" cy="14" r="6.5" fill="currentColor" stroke="none" />
      <path d="M15.5 9.5l2.5-2.5" />
      <path d="M18 3.5v2M20.5 6h-2M19.8 4.2l-1.2 1.2" stroke="#f97316" />
      <circle cx="9" cy="12" r="1.6" fill="#fff" stroke="none" />
    </>
  ),
  fletxaH: <path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4" />,
  fletxaV: <path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4" />,
  llamp: <path d="M13.5 2.5 5.5 13.5h5.5L9.5 21.5l9-12h-5.5Z" fill="#facc15" stroke="#854d0e" strokeWidth="1.6" />,
  pinzell: (
    <>
      <path d="M14 4.5 19.5 10l-7 7-5.5-5.5Z" />
      <path d="M7 11.5c-2 0-3.5 1.5-3.5 4 0 1.8-1 2.8-1 2.8s4.5.7 6.5-1.3" fill="currentColor" />
    </>
  ),
  remoli: <path d="M12 12a2 2 0 1 1 2-2 4 4 0 1 1-4-4 6 6 0 1 1-6 6 8 8 0 0 1 8-8" />,
  doble: (
    <text x="12" y="16.5" textAnchor="middle" fontSize="12" fontWeight="900" fill="currentColor" stroke="none">
      ×2
    </text>
  ),
  clepsidra: (
    <>
      <path d="M6.5 3.5h11M6.5 20.5h11" />
      <path d="M7.5 3.5c0 5 9 5 9 8.5s-9 3.5-9 8.5M16.5 3.5c0 5-9 5-9 8.5s9 3.5 9 8.5" />
      <path d="M9.5 18.5h5l-2.5-2.5Z" fill="#f59e0b" stroke="none" />
    </>
  ),
  pala: (
    <>
      {/* La pala de treure neu: el mànec i la fulla ampla, amb neu a sobre. */}
      <path d="M15.5 3.5 10 12" />
      <path d="M14 2.5l3 2" />
      <path d="M6.5 10.5l7 4.2-2.8 5.3c-.5.9-1.6 1.2-2.5.7l-3.6-2.1c-.9-.5-1.2-1.6-.7-2.5Z" fill="currentColor" fillOpacity="0.3" />
      <path d="M5.2 16.4c1.3.4 2.5 1.1 3.6 2.1" stroke="#fff" strokeWidth="2" />
    </>
  ),
  camaleo: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="13" cy="11" r="3.2" fill="currentColor" stroke="none" />
      <circle cx="14" cy="10" r="1" fill="#fff" stroke="none" />
    </>
  ),
};

/**
 * El dibuix de cada festa (`festes.ts`): la icona gran de la fitxa de festa i
 * de la targeta de la festa. Traç fosc i colors plens, en 24×24.
 */
const FESTA_ART: Record<FestaId, React.ReactNode> = {
  llucia: (
    <>
      {/* Una espelma amb la flama i la llum (Santa Llúcia, la vista). */}
      <circle cx="12" cy="6.5" r="5" fill="#fde68a" opacity="0.55" stroke="none" />
      <path d="M12 3c1.6 2 1.8 3.6 0 5.4-1.8-1.8-1.6-3.4 0-5.4Z" fill="#f97316" stroke="#c2410c" strokeWidth="0.8" />
      <rect x="9" y="9.5" width="6" height="11" rx="1" fill="#fff7ed" stroke="#9a3412" strokeWidth="1" />
      <path d="M7 20.5h10" stroke="#9a3412" strokeWidth="1.6" />
    </>
  ),
  tio: (
    <>
      {/* El tió: un tronc amb cara, barretina vermella i manta. */}
      <ellipse cx="11" cy="14.5" rx="8" ry="4.6" fill="#a16207" stroke="#713f12" strokeWidth="1" />
      <ellipse cx="18.4" cy="14.5" rx="2.4" ry="4.4" fill="#fde68a" stroke="#713f12" strokeWidth="1" />
      <path d="M17 12.6c.8-.4 1.6-.4 2.4 0" stroke="#713f12" strokeWidth="0.8" fill="none" />
      <circle cx="17.6" cy="14" r="0.6" fill="#1f2937" stroke="none" />
      <circle cx="19.4" cy="14" r="0.6" fill="#1f2937" stroke="none" />
      <path d="M17.6 16c.6.5 1.2.5 1.8 0" stroke="#1f2937" strokeWidth="0.7" fill="none" />
      <path d="M15.5 10.3c.8-3.6 3.6-5 6.6-4.6l-1.2 2.2c-1.6-.1-3 .6-3.6 2.6Z" fill="#dc2626" stroke="#991b1b" strokeWidth="0.8" />
      <path d="M4 12.5c2.6-1.6 6.4-1.6 9.6.4v5.6c-3.2 1.4-6.8 1.4-9.6 0Z" fill="#2563eb" opacity="0.85" stroke="#1e3a8a" strokeWidth="0.8" />
      <path d="M5 20.5l-1 2M13 20.6l1 2" stroke="#713f12" strokeWidth="1.4" />
    </>
  ),
  nadal: (
    <>
      {/* L'olla d'escudella fumejant, amb un galet. */}
      <path d="M8 5c-1-1 0-2 0-3M12 5c-1-1 0-2 0-3M16 5c-1-1 0-2 0-3" stroke="#94a3b8" strokeWidth="1.2" fill="none" />
      <path d="M3.5 9h17l-1.6 9.2c-.3 1.6-1.6 2.8-3.2 2.8H8.3c-1.6 0-2.9-1.2-3.2-2.8Z" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1" />
      <path d="M2.5 9h19" stroke="#7f1d1d" strokeWidth="1.8" />
      <path d="M9 13.5a3 2.4 0 1 0 6 0" fill="none" stroke="#fde68a" strokeWidth="2" />
    </>
  ),
  esteve: (
    <>
      {/* Tres canelons gratinats a la safata. */}
      <rect x="3" y="13" width="18" height="7" rx="2" fill="#e5e7eb" stroke="#6b7280" strokeWidth="1" />
      {[6.5, 12, 17.5].map((x) => (
        <g key={x}>
          <rect x={x - 2.3} y="8" width="4.6" height="9" rx="2.3" fill="#fbbf24" stroke="#b45309" strokeWidth="0.9" />
          <path d={`M${x - 1.6} 10.5h3.2M${x - 1.6} 13h3.2`} stroke="#f8fafc" strokeWidth="0.9" />
        </g>
      ))}
    </>
  ),
  innocents: (
    <>
      {/* La cara de la broma: ulls que riuen i la llengua fora. */}
      <circle cx="12" cy="12" r="8.6" fill="#fde047" stroke="#a16207" strokeWidth="1" />
      <path d="M7.4 10c.9-1.2 2.3-1.2 3.2 0M13.4 10c.9-1.2 2.3-1.2 3.2 0" stroke="#713f12" strokeWidth="1.2" fill="none" />
      <path d="M7.5 13.6c2.8 2.6 6.2 2.6 9 0" stroke="#713f12" strokeWidth="1.2" fill="none" />
      <path d="M11.2 14.9h3v2.2a1.5 1.5 0 0 1-3 0Z" fill="#f43f5e" stroke="#9f1239" strokeWidth="0.7" />
    </>
  ),
  capdany: (
    <>
      {/* El raïm de les dotze campanades. */}
      <path d="M12 2.5v3M12 4c1.6-1.4 3.6-1.4 5 0" stroke="#15803d" strokeWidth="1.3" fill="none" />
      {[
        [9, 7.5], [12, 7.2], [15, 7.5], [7.5, 10.5], [10.5, 10.5], [13.5, 10.5], [16.5, 10.5], [9, 13.5], [12, 13.5], [15, 13.5], [10.5, 16.5], [13.5, 16.5], [12, 19.4],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.7" fill="#86efac" stroke="#166534" strokeWidth="0.7" />
      ))}
    </>
  ),
  anynou: (
    <>
      {/* L'ampolla de cava que salta. */}
      <path d="M10 22h5.4c.6 0 1-.4 1-1v-9c0-1.6-.9-2.6-1.8-3.4V6h-3.8v2.6c-.9.8-1.8 1.8-1.8 3.4v9c0 .6.4 1 1 1Z" fill="#166534" stroke="#052e16" strokeWidth="0.9" />
      <rect x="10.6" y="4" width="4.2" height="2.6" rx="0.6" fill="#facc15" stroke="#a16207" strokeWidth="0.7" />
      <rect x="9.6" y="13" width="6.2" height="4.4" fill="#fef3c7" stroke="none" />
      <path d="M8 3 6 1.5M12.7 2V.5M17.4 3l2-1.5M5.5 5.5 3.5 5M20 5.5l2-.5" stroke="#facc15" strokeWidth="1.2" />
    </>
  ),
  cavalcada: (
    <>
      {/* El fanalet de la cavalcada. */}
      <path d="M12 1.5v3M9 4.5h6" stroke="#78350f" strokeWidth="1.2" />
      <path d="M8 6.5h8l1.4 11.5H6.6Z" fill="#fde68a" stroke="#b45309" strokeWidth="1" />
      <path d="M9 9.5h6M8.6 13h6.8" stroke="#f59e0b" strokeWidth="0.9" />
      <circle cx="12" cy="11.5" r="2.2" fill="#f97316" opacity="0.8" stroke="none" />
      <path d="M6.6 18h10.8l-1 3H7.6Z" fill="#b45309" stroke="#78350f" strokeWidth="0.8" />
    </>
  ),
  reis: (
    <>
      {/* La corona dels Reis. */}
      <path d="M3.5 18.5 2.5 7.5l5 4.5L12 4.5l4.5 7.5 5-4.5-1 11Z" fill="#facc15" stroke="#a16207" strokeWidth="1" />
      <rect x="3.5" y="18.5" width="17" height="2.6" rx="0.8" fill="#eab308" stroke="#a16207" strokeWidth="0.9" />
      <circle cx="12" cy="14.5" r="1.6" fill="#dc2626" stroke="none" />
      <circle cx="7.4" cy="15.2" r="1.2" fill="#2563eb" stroke="none" />
      <circle cx="16.6" cy="15.2" r="1.2" fill="#16a34a" stroke="none" />
    </>
  ),
  antoni: (
    <>
      {/* La ferradura dels Tres Tombs. */}
      <path d="M6 21V12a6 6 0 0 1 12 0v9" fill="none" stroke="#6b7280" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M6 21V12a6 6 0 0 1 12 0v9" fill="none" stroke="#d1d5db" strokeWidth="2.2" strokeLinecap="round" />
      {[[6, 15], [6.8, 10.4], [17.2, 10.4], [18, 15]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="0.7" fill="#374151" stroke="none" />
      ))}
    </>
  ),
  candelera: (
    <>
      {/* Dues espelmes de la Candelera, amb un llaç. */}
      <circle cx="12" cy="5.8" r="4.8" fill="#fde68a" opacity="0.5" stroke="none" />
      <path d="M9.4 2.6c1.2 1.5 1.3 2.6 0 4-1.3-1.4-1.2-2.5 0-4ZM14.6 2.6c1.2 1.5 1.3 2.6 0 4-1.3-1.4-1.2-2.5 0-4Z" fill="#f97316" stroke="#c2410c" strokeWidth="0.7" />
      <rect x="8" y="7.5" width="2.8" height="13" rx="0.8" fill="#fefce8" stroke="#a16207" strokeWidth="0.9" />
      <rect x="13.2" y="7.5" width="2.8" height="13" rx="0.8" fill="#fefce8" stroke="#a16207" strokeWidth="0.9" />
      <path d="M7 13.5c2.5 1.2 7.5 1.2 10 0M12 14.2l-2 3.4M12 14.2l2 3.4" stroke="#dc2626" strokeWidth="1.2" fill="none" />
    </>
  ),
  dijousgras: (
    <>
      {/* La botifarra d'ou, lligada, amb rodanxes. */}
      <path d="M4 15.5c0-5 4.8-9.5 11-9.5 2.6 0 4.5 1.4 4.5 3.4 0 2-1.6 2.6-3.6 2.6-3.4 0-6.2 2.6-6.2 5.4 0 1.6-1.3 2.6-2.9 2.6S4 18.2 4 15.5Z" fill="#fef3c7" stroke="#a16207" strokeWidth="1" />
      <path d="M17 7.6c.8.6 1.4 1.2 1.8 2.2" stroke="#e5e7eb" strokeWidth="0.9" fill="none" />
      <path d="M19.5 9.5l2-1M4.8 18.4l-2 1" stroke="#78350f" strokeWidth="1.2" />
      <circle cx="15" cy="19" r="2.6" fill="#fef9c3" stroke="#a16207" strokeWidth="0.9" />
      <circle cx="15" cy="19" r="1" fill="#facc15" stroke="none" />
    </>
  ),
  carnestoltes: (
    <>
      {/* La màscara de Carnestoltes amb confeti. */}
      <path d="M3 9.5c3-1.6 6-1.6 9 0 3-1.6 6-1.6 9 0-.2 4-2.4 6.5-5 6.5-1.8 0-3-1-4-2.4-1 1.4-2.2 2.4-4 2.4-2.6 0-4.8-2.5-5-6.5Z" fill="#a855f7" stroke="#581c87" strokeWidth="1" />
      <ellipse cx="7.8" cy="11.4" rx="1.8" ry="1.2" fill="#1f2937" stroke="none" />
      <ellipse cx="16.2" cy="11.4" rx="1.8" ry="1.2" fill="#1f2937" stroke="none" />
      <rect x="4" y="3" width="2" height="2" fill="#f43f5e" stroke="none" transform="rotate(20 5 4)" />
      <rect x="17" y="2.5" width="2" height="2" fill="#22c55e" stroke="none" transform="rotate(-25 18 3.5)" />
      <rect x="11" y="18.5" width="2" height="2" fill="#facc15" stroke="none" transform="rotate(30 12 19.5)" />
      <circle cx="20" cy="18" r="1" fill="#3b82f6" stroke="none" />
      <circle cx="3.5" cy="18.5" r="1" fill="#f97316" stroke="none" />
    </>
  ),
  cendra: (
    <>
      {/* La sardina, amb escates i la cua. */}
      <path d="M2.5 12c3-4 8.5-5.2 13.5-2.4L21.5 6v12L16 14.4C11 17.2 5.5 16 2.5 12Z" fill="#94a3b8" stroke="#334155" strokeWidth="1" />
      <path d="M2.5 12c3 2.6 8.4 3 13.5 0" fill="#cbd5e1" stroke="none" />
      <circle cx="6" cy="11" r="0.9" fill="#0f172a" stroke="none" />
      <path d="M10 9.6c.8 1.4.8 3.4 0 4.8M12.6 9.4c.8 1.5.8 3.7 0 5.2" stroke="#475569" strokeWidth="0.8" fill="none" />
    </>
  ),
  eulalia: (
    <>
      {/* La creu en aspa de Santa Eulàlia, amb la flor del 12 de febrer. */}
      <path d="M5 5l14 14M19 5 5 19" stroke="#7c2d12" strokeWidth="4" />
      <path d="M5 5l14 14M19 5 5 19" stroke="#f59e0b" strokeWidth="2" />
      <circle cx="12" cy="12" r="2.6" fill="#fef3c7" stroke="#b45309" strokeWidth="0.9" />
    </>
  ),
  valenti: (
    <>
      {/* La carta d'amor, tancada amb un cor. */}
      <rect x="3" y="6" width="18" height="13" rx="1.5" fill="#fff1f2" stroke="#9f1239" strokeWidth="1" />
      <path d="M3.5 6.8 12 13l8.5-6.2" fill="none" stroke="#9f1239" strokeWidth="1" />
      <path d="M12 17.4c-2.6-1.8-3.8-3-3.8-4.4 0-1.1.9-1.9 1.9-1.9.8 0 1.5.5 1.9 1.1.4-.6 1.1-1.1 1.9-1.1 1 0 1.9.8 1.9 1.9 0 1.4-1.2 2.6-3.8 4.4Z" fill="#e11d48" stroke="#881337" strokeWidth="0.7" />
    </>
  ),
  josep: (
    <>
      {/* La cassoleta de crema catalana amb el sucre cremat. */}
      <ellipse cx="12" cy="12" rx="9" ry="4" fill="#fbbf24" stroke="#92400e" strokeWidth="1" />
      <ellipse cx="12" cy="11.6" rx="7" ry="2.8" fill="#b45309" stroke="none" />
      <path d="M8 11.2c1.4-.6 2.6.4 4 0s2.6-.8 4 0" stroke="#fde68a" strokeWidth="0.8" fill="none" />
      <path d="M3 12v2.4c0 2.4 4 4.4 9 4.4s9-2 9-4.4V12" fill="#e7e5e4" stroke="#57534e" strokeWidth="1" />
    </>
  ),
  rams: (
    <>
      {/* El palmó trenat, amb el llaç. */}
      <path d="M12 2.5c1.6 2 1.8 6 1.4 10.5L12 22l-1.4-9C10.2 8.5 10.4 4.5 12 2.5Z" fill="#fde68a" stroke="#a16207" strokeWidth="0.9" />
      <path d="M11 6.5l2 1.2M10.8 9.5l2.4 1.2M10.8 12.5l2.4 1.2M11 15.5l2 1.2" stroke="#ca8a04" strokeWidth="0.8" />
      <path d="M12 14.5c-2-1-3.6-.6-4 1 1.6.6 3 .4 4-1Zm0 0c2-1 3.6-.6 4 1-1.6.6-3 .4-4-1Z" fill="#dc2626" stroke="#991b1b" strokeWidth="0.6" />
    </>
  ),
  pasqua: (
    <>
      {/* L'ou de Pasqua pintat. */}
      <path d="M12 2.5c4 0 7 6 7 10.5a7 7 0 0 1-14 0C5 8.5 8 2.5 12 2.5Z" fill="#a5f3fc" stroke="#0e7490" strokeWidth="1" />
      <path d="M5.4 10.5c2.2 1.4 4.4-1 6.6 0s4.4 1.4 6.6 0" stroke="#f43f5e" strokeWidth="1.4" fill="none" />
      <path d="M5.2 15c2.2 1.4 4.6-1 6.8 0s4.6 1.4 6.8 0" stroke="#facc15" strokeWidth="1.4" fill="none" />
      <circle cx="9" cy="7" r="0.9" fill="#8b5cf6" stroke="none" />
      <circle cx="15" cy="7" r="0.9" fill="#8b5cf6" stroke="none" />
    </>
  ),
  mona: (
    <>
      {/* La mona: el pastís amb ous de xocolata i plomes. */}
      <rect x="3.5" y="12" width="17" height="7.5" rx="1.6" fill="#fcd34d" stroke="#92400e" strokeWidth="1" />
      <path d="M3.5 14.5h17" stroke="#fef3c7" strokeWidth="1.4" />
      <ellipse cx="9" cy="10" rx="2" ry="2.5" fill="#78350f" stroke="#451a03" strokeWidth="0.7" />
      <ellipse cx="15" cy="10" rx="2" ry="2.5" fill="#78350f" stroke="#451a03" strokeWidth="0.7" />
      <path d="M12 11.5c-.8-2.6-.4-5 1.4-7.4M6 12c-1.6-1.6-2.2-3.4-1.6-5.4M18 12c1.6-1.6 2.2-3.4 1.6-5.4" stroke="#f472b6" strokeWidth="1.3" fill="none" />
    </>
  ),
  jordi: (
    <>
      {/* La rosa i el llibre de Sant Jordi. */}
      <path d="M3 16.5 11.5 14l9 2.5V21l-9-2.5L3 21Z" fill="#dbeafe" stroke="#1e3a8a" strokeWidth="1" />
      <path d="M11.5 14v4.5" stroke="#1e3a8a" strokeWidth="0.8" />
      <path d="M12 12.5V7" stroke="#15803d" strokeWidth="1.3" />
      <path d="M12 9.5c1.4-.4 2.4 0 3 1-1.4.6-2.4.2-3-1Z" fill="#22c55e" stroke="none" />
      <circle cx="12" cy="5.5" r="3.2" fill="#e11d48" stroke="#9f1239" strokeWidth="0.9" />
      <path d="M10.6 5.2c.8-1 2-1 2.8 0M11.2 6.6c.6.4 1.2.4 1.8 0" stroke="#fecdd3" strokeWidth="0.7" fill="none" />
    </>
  ),
  corpus: (
    <>
      {/* L'ou com balla damunt el brollador, entre flors. */}
      <ellipse cx="12" cy="5.5" rx="2.2" ry="2.8" fill="#fff7ed" stroke="#9a3412" strokeWidth="0.9" />
      <path d="M12 9v5M9.5 10c1 1.4 1.6 2.6 1.8 4M14.5 10c-1 1.4-1.6 2.6-1.8 4" stroke="#38bdf8" strokeWidth="1.1" fill="none" />
      <path d="M4 15h16l-2 5H6Z" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
      <circle cx="6" cy="14.5" r="1.4" fill="#f472b6" stroke="none" />
      <circle cx="18" cy="14.5" r="1.4" fill="#facc15" stroke="none" />
      <circle cx="9" cy="14.6" r="1.1" fill="#a78bfa" stroke="none" />
      <circle cx="15" cy="14.6" r="1.1" fill="#fb7185" stroke="none" />
    </>
  ),
  revetlla: (
    <>
      {/* El petard que esclata a la nit de Sant Joan. */}
      <rect x="9.5" y="11" width="5" height="10.5" rx="1" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1" />
      <path d="M9.5 14h5M9.5 18h5" stroke="#fde68a" strokeWidth="0.9" />
      <path d="M12 11c0-2 1-3 2-4" stroke="#57534e" strokeWidth="0.9" fill="none" />
      <path d="M14.5 6.5 16 2.5M14.5 6.5l4-1M14.5 6.5l3.5 2.6M14.5 6.5l-1-4M14.5 6.5 11 4" stroke="#f59e0b" strokeWidth="1.2" />
      <circle cx="14.5" cy="6.5" r="1.3" fill="#fde047" stroke="none" />
    </>
  ),
  joan: (
    <>
      {/* La coca de Sant Joan, amb fruita confitada i pinyons. */}
      <path d="M2.5 13c0-2.6 4.2-4.5 9.5-4.5s9.5 1.9 9.5 4.5-4.2 4.5-9.5 4.5S2.5 15.6 2.5 13Z" fill="#fcd34d" stroke="#92400e" strokeWidth="1" />
      <path d="M5 13.5c4.4 1.6 9.6 1.6 14 0" stroke="#fef3c7" strokeWidth="0.9" fill="none" />
      <rect x="6.5" y="11" width="2" height="1.4" rx="0.4" fill="#ef4444" stroke="none" />
      <rect x="15" y="11" width="2" height="1.4" rx="0.4" fill="#22c55e" stroke="none" />
      <rect x="11" y="10" width="2" height="1.4" rx="0.4" fill="#f97316" stroke="none" />
      {[[9.5, 13.4], [13, 13.8], [16.5, 13.2], [7.5, 14.2]].map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx="0.9" ry="0.45" fill="#fffbeb" stroke="none" />
      ))}
    </>
  ),
  pere: (
    <>
      {/* La clau de Sant Pere. */}
      <circle cx="7" cy="7" r="4.2" fill="none" stroke="#a16207" strokeWidth="2.4" />
      <circle cx="7" cy="7" r="4.2" fill="none" stroke="#facc15" strokeWidth="1" />
      <path d="M10 10l10 10M15.5 15.5l2-2M18 18l2-2" stroke="#a16207" strokeWidth="2.2" />
      <path d="M10 10l10 10" stroke="#facc15" strokeWidth="0.9" />
    </>
  ),
  agost: (
    <>
      {/* El cap del drac de foc del correfoc. */}
      <path d="M3 15c1-5 5-9 10-9 4 0 7 2.4 8 5l-3 1 2 2-4 .4-1 2.6c-2 1.4-5 2-8 1.4-2-.4-3.6-1.6-4-3.4Z" fill="#16a34a" stroke="#14532d" strokeWidth="1" />
      <circle cx="15" cy="9.5" r="1.1" fill="#fde047" stroke="#713f12" strokeWidth="0.5" />
      <path d="M7 7l-1-3 3 2M11 6l.4-3 2 2.6" fill="#15803d" stroke="#14532d" strokeWidth="0.7" />
      <path d="M20.5 13.5c1 1 1.6 2.4 1 4M19 17c.8 1.2.8 2.6 0 4" stroke="#f97316" strokeWidth="1.3" fill="none" />
    </>
  ),
  diada: (
    <>
      {/* La senyera que oneja. */}
      <path d="M4 3v19" stroke="#57534e" strokeWidth="1.4" />
      <path d="M4.6 4c4-1.4 8 1.4 15 0v10c-7 1.4-11-1.4-15 0Z" fill="#facc15" stroke="#a16207" strokeWidth="0.9" />
      <path d="M4.6 6.2c4-1.4 8 1.4 15 0M4.6 8.4c4-1.4 8 1.4 15 0M4.6 10.6c4-1.4 8 1.4 15 0M4.6 12.8c4-1.4 8 1.4 15 0" stroke="#dc2626" strokeWidth="1.1" fill="none" />
    </>
  ),
  merce: (
    <>
      {/* Un castell de tres pisos amb l'enxaneta. */}
      {[[6, 19], [10, 19], [14, 19], [18, 19], [8, 14], [12, 14], [16, 14], [10, 9], [14, 9]].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y - 2.4} r="1.1" fill="#fcd34d" stroke="none" />
          <rect x={x - 1.3} y={y - 1.3} width="2.6" height="3.4" rx="0.6" fill={y === 19 ? '#dc2626' : y === 14 ? '#2563eb' : '#16a34a'} stroke="none" />
        </g>
      ))}
      <circle cx="12" cy="2.6" r="1" fill="#fcd34d" stroke="none" />
      <path d="M12 3.6v2.6M10.6 4.2 12 5l1.4-.8" stroke="#f8fafc" strokeWidth="0.9" />
    </>
  ),
  castanyada: (
    <>
      {/* La paperina de castanyes torrades. */}
      <path d="M5 8h14l-7 14Z" fill="#fef3c7" stroke="#92400e" strokeWidth="1" />
      <path d="M8 8l4 8M16 8l-4 8" stroke="#d6d3d1" strokeWidth="0.8" />
      {[[8, 6.5], [12, 5.5], [16, 6.5], [10, 3.8], [14, 3.8]].map(([x, y], i) => (
        <g key={i}>
          <path d={`M${x} ${y - 2}c1.6 0 2.4 1.2 2.4 2.2 0 .8-1 1.4-2.4 1.4s-2.4-.6-2.4-1.4c0-1 .8-2.2 2.4-2.2Z`} fill="#78350f" stroke="#451a03" strokeWidth="0.6" />
          <path d={`M${x - 1.4} ${y + .6}h2.8`} stroke="#fde68a" strokeWidth="0.6" />
        </g>
      ))}
    </>
  ),
  totsants: (
    <>
      {/* Quatre panellets de pinyons. */}
      {[[7.5, 9.5], [16.5, 9.5], [7.5, 17], [16.5, 17]].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="3.6" fill="#fde68a" stroke="#a16207" strokeWidth="0.9" />
          {[[-1.4, -1], [0, -1.8], [1.4, -1], [-1.2, 0.6], [0.2, 0], [1.4, 0.8], [-0.2, 1.6]].map(([dx, dy], j) => (
            <ellipse key={j} cx={x + dx!} cy={y + dy!} rx="0.7" ry="0.35" fill="#fffbeb" stroke="#ca8a04" strokeWidth="0.3" />
          ))}
        </g>
      ))}
    </>
  ),
  marti: (
    <>
      {/* La bóta de vi nou. */}
      <ellipse cx="12" cy="13" rx="8.5" ry="7" fill="#b45309" stroke="#78350f" strokeWidth="1" />
      <path d="M6 7.5v11M12 6v14M18 7.5v11" stroke="#92400e" strokeWidth="0.8" />
      <path d="M4.6 9.5c4.6 1.6 10.2 1.6 14.8 0M4.6 16.5c4.6-1.6 10.2-1.6 14.8 0" stroke="#57534e" strokeWidth="1.3" fill="none" />
      <circle cx="12" cy="13" r="1.5" fill="#7f1d1d" stroke="#450a0a" strokeWidth="0.6" />
      <path d="M12 14.5c.4 1.6.2 3-.6 4.6" stroke="#9f1239" strokeWidth="1.1" fill="none" />
    </>
  ),
  cecilia: (
    <>
      {/* Dues corxeres, la nota de Santa Cecília. */}
      <ellipse cx="7" cy="18" rx="3" ry="2.2" fill="#1e293b" stroke="none" transform="rotate(-20 7 18)" />
      <ellipse cx="17" cy="16" rx="3" ry="2.2" fill="#1e293b" stroke="none" transform="rotate(-20 17 16)" />
      <path d="M9.6 17.4V5l10-2.2v12.6" stroke="#1e293b" strokeWidth="1.5" fill="none" />
      <path d="M9.6 5l10-2.2v3L9.6 8Z" fill="#1e293b" stroke="none" />
    </>
  ),
  andreu: (
    <>
      {/* El primer torró de la temporada, amb ametlles. */}
      <path d="M3 10.5 15 6.5l6 3-12 4Z" fill="#fef9c3" stroke="#a16207" strokeWidth="0.9" />
      <path d="M3 10.5l6 3v6l-6-3Z" fill="#fde68a" stroke="#a16207" strokeWidth="0.9" />
      <path d="M9 13.5l12-4v6l-12 4Z" fill="#fcd34d" stroke="#a16207" strokeWidth="0.9" />
      {[[12, 15], [15.5, 13.8], [18.5, 12.8], [5, 13.5]].map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx="1.1" ry="0.7" fill="#b45309" stroke="none" />
      ))}
    </>
  ),
};

/** El dibuix d'una festa (a la targeta de la festa i al rètol). */
export function FestaArt({ id, className }: { id: FestaId; className?: string }) {
  return (
    <svg className={className ?? 'rc-festa-art'} viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {FESTA_ART[id]}
    </svg>
  );
}

/** El rètol de la festa del dia (a l'entrada del nivell): el dibuix, el nom, què és i què fa la fitxa. */
export function FestaBanner({ id, compact }: { id: FestaId; compact?: boolean }) {
  const f = FESTA[id];
  return (
    <div className={compact ? 'rc-festa rc-festa-compacta' : 'rc-festa'} role="note" aria-label={`Avui és ${f.name}`}>
      <FestaArt id={id} />
      <div>
        <strong>Avui és {f.name}!</strong>
        {!compact && <small>{f.text}</small>}
        <small>
          <b>{f.piece}:</b> {f.how}
        </small>
      </div>
    </div>
  );
}

/** La icona de la fitxa de festa: un medalló daurat a la cantonada, amb el dibuix de la festa. */
function FestaMark({ id }: { id?: FestaId }) {
  if (!id) return null;
  return <FestaArt id={id} className="rc-marca rc-marca-festa" />;
}

function SpecialMark({ special }: { special: Special }) {
  const path = MARKS[special];
  if (!path) return null;
  return (
    <svg
      className={`rc-marca rc-marca-${special}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {path}
    </svg>
  );
}

/** La bombeta de l'arbre: vidre del color de la fitxa, amb la rosca daurada. */
function Bulb() {
  return (
    <svg className="rc-bombeta-svg" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9.2 4.2h5.6v3.4H9.2z" fill="#fcd34d" stroke="#92400e" strokeWidth="0.9" />
      <path d="M9.2 5.4h5.6M9.2 6.6h5.6" stroke="#b45309" strokeWidth="0.7" />
      <defs>
        {/* L'ombra que dona volum a la bola: clara a dalt a l'esquerra, fosca a baix. */}
        <radialGradient id="rc-volum" cx="0.36" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.45" />
        </radialGradient>
      </defs>
      <path d="M12 7.4c-4.3 0-6.4 3.6-6.4 7.1 0 3.8 2.8 6.6 6.4 6.6s6.4-2.8 6.4-6.6c0-3.5-2.1-7.1-6.4-7.1Z" className="rc-vidre" />
      <path d="M12 7.4c-4.3 0-6.4 3.6-6.4 7.1 0 3.8 2.8 6.6 6.4 6.6s6.4-2.8 6.4-6.6c0-3.5-2.1-7.1-6.4-7.1Z" fill="url(#rc-volum)" />
      {/* El reflex: un punt blanc. */}
      <circle cx="9.5" cy="11.6" r="1.35" fill="#fff" />
      <circle cx="8.6" cy="13.9" r="0.5" fill="#fff" opacity="0.7" />
    </svg>
  );
}

/**
 * La llufa dels Innocents: un ninot de paper retallat, del color de la fitxa, amb l'agulla d'enganxar a dalt.
 * També és la llufa que vola cap a les fitxes que penja (`RemiCrackScreen`).
 */
export function LlufaArt({ className = 'rc-llufa-svg' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      {/* L'agulla de cap, travessada a dalt. */}
      <path d="M6.5 3.2 17.8 1.6" stroke="#94a3b8" strokeWidth="0.9" strokeLinecap="round" />
      <circle cx="6.3" cy="3.25" r="1.25" fill="#fbbf24" stroke="#92400e" strokeWidth="0.4" />
      {/* El ninot: cap, braços oberts, cos i cames, amb la vora retallada en zig-zag. */}
      <g className="rc-llufa-ninot">
        <circle cx="12" cy="6.4" r="3" />
        <path d="M12 9.2c-1.4 0-2.4.6-2.9 1.4L4 9.4l-.6 1.2.6.6-.5.8 1 .5L9 13.4v3.2l-2.6 5 .7.5.5-.6.7.6 2.8-4.7h1.8l2.8 4.7.7-.6.5.6.7-.5-2.6-5v-3.2l5-1.4 1-.5-.5-.8.6-.6-.6-1.2-5.1 1.2c-.5-.8-1.5-1.4-2.9-1.4Z" />
      </g>
      {/* La cara, rient (és una broma). */}
      <circle cx="10.9" cy="6" r="0.45" fill="#fff" />
      <circle cx="13.1" cy="6" r="0.45" fill="#fff" />
      <path d="M10.6 7.4c.8.9 2 .9 2.8 0" stroke="#fff" strokeWidth="0.55" fill="none" strokeLinecap="round" />
      {/* Els botons del vestit. */}
      <circle cx="12" cy="11.6" r="0.5" fill="#fff" opacity="0.85" />
      <circle cx="12" cy="13.6" r="0.5" fill="#fff" opacity="0.85" />
    </svg>
  );
}

/** El confeti de Carnestoltes: papers de colors que salten, amb una serpentina; el color de la fitxa, el del grapat. */
export function ConfetiArt({ className = 'rc-confeti-svg' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <g className="rc-confeti-grapat">
        <rect x="4" y="5" width="3.4" height="2.2" rx="0.4" transform="rotate(-25 5.7 6.1)" />
        <rect x="15.5" y="3.5" width="3.4" height="2.2" rx="0.4" transform="rotate(30 17.2 4.6)" />
        <rect x="9.5" y="15.5" width="3.4" height="2.2" rx="0.4" transform="rotate(15 11.2 16.6)" />
        <circle cx="18" cy="15" r="1.6" />
        <circle cx="6" cy="17.5" r="1.4" />
        <path d="M11 4.5 12.6 7 14.6 5.2" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <path d="M3.5 12c2-2 3.5 1.8 5.5 0s3.5 1.8 5.5 0 3.5 1.8 5.5 0" fill="none" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="12" cy="11.5" r="0.9" fill="#fde047" />
      <circle cx="20.5" cy="8.5" r="0.8" fill="#f472b6" />
      <circle cx="3" cy="8" r="0.8" fill="#38bdf8" />
    </svg>
  );
}

/** El cor de Sant Valentí: vermell, amb brillantor i un cor petit al costat. */
export function CorArt() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <radialGradient id="rc-cor-vermell" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fda4af" />
          <stop offset="0.45" stopColor="#ef4444" />
          <stop offset="1" stopColor="#991b1b" />
        </radialGradient>
      </defs>
      <path d="M12 21.2 3.6 12.9A5.1 5.1 0 0 1 12 6.2a5.1 5.1 0 0 1 8.4 6.7Z" fill="url(#rc-cor-vermell)" stroke="#7f1d1d" strokeWidth="0.8" />
      <path d="M7 9.2c.8-1.2 2.2-1.6 3.4-1" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <path d="M19.6 3.2l-1 1-1-1a.8.8 0 0 0-1.1 1.1l2.1 2.1 2.1-2.1a.8.8 0 0 0-1.1-1.1Z" fill="#f9a8d4" stroke="#be185d" strokeWidth="0.4" />
    </svg>
  );
}

/**
 * El tortell de Reis vist de dalt: la rosca daurada amb sucre, fruita confitada (cirera, meló, taronja) i la
 * corona de paper daurat. També és el dibuix gran quan esclata (`RemiCrackScreen`).
 */
export function TortellArt() {
  return (
    <>
      <defs>
        <radialGradient id="rc-tortell-massa" cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#f6c47a" />
          <stop offset="0.55" stopColor="#d98f3a" />
          <stop offset="1" stopColor="#9a5418" />
        </radialGradient>
        <linearGradient id="rc-tortell-or" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff7c2" />
          <stop offset="0.5" stopColor="#facc15" />
          <stop offset="1" stopColor="#d97706" />
        </linearGradient>
      </defs>
      {/* La rosca: un anell gruixut amb el forat al mig. */}
      <circle cx="12" cy="13" r="6.6" fill="none" stroke="#7c3f12" strokeWidth="6.4" />
      <circle cx="12" cy="13" r="6.6" fill="none" stroke="url(#rc-tortell-massa)" strokeWidth="5.4" />
      <circle cx="12" cy="13" r="6.9" fill="none" stroke="#fde9c4" strokeOpacity="0.55" strokeWidth="1" strokeDasharray="1.2 2.2" />
      {/* La fruita confitada. */}
      <ellipse cx="6.6" cy="10.6" rx="1.5" ry="1" fill="#e11d48" stroke="#9f1239" strokeWidth="0.4" transform="rotate(-30 6.6 10.6)" />
      <ellipse cx="17.6" cy="11" rx="1.6" ry="0.95" fill="#22c55e" stroke="#15803d" strokeWidth="0.4" transform="rotate(35 17.6 11)" />
      <ellipse cx="15.6" cy="18.4" rx="1.5" ry="1" fill="#f97316" stroke="#c2410c" strokeWidth="0.4" transform="rotate(-20 15.6 18.4)" />
      <ellipse cx="8" cy="18" rx="1.4" ry="0.95" fill="#e11d48" stroke="#9f1239" strokeWidth="0.4" transform="rotate(25 8 18)" />
      <circle cx="12" cy="19.9" r="0.9" fill="#22c55e" stroke="#15803d" strokeWidth="0.35" />
      {/* El sucre. */}
      {[
        [9.4, 8.2],
        [14.4, 8],
        [5.8, 14.2],
        [18.3, 14.6],
        [10.4, 19.6],
        [13.9, 20],
      ].map(([x, y]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r="0.45" fill="#fff" />
      ))}
      {/* La corona de paper daurat, a dalt. */}
      <path d="M8.2 7.4 8.7 2.6 10.5 4.9 12 1.6 13.5 4.9 15.3 2.6 15.8 7.4Z" fill="url(#rc-tortell-or)" stroke="#92400e" strokeWidth="0.7" strokeLinejoin="round" />
      <circle cx="12" cy="5.6" r="0.8" fill="#e11d48" />
      <circle cx="9.8" cy="6.2" r="0.55" fill="#2563eb" />
      <circle cx="14.2" cy="6.2" r="0.55" fill="#16a34a" />
    </>
  );
}

/** Les peces que no són fitxes ni daus: dibuixades amb SVG, en el mateix estil. */
function ObstacleView({ piece }: { piece: Exclude<Piece, { kind: 'tile' } | { kind: 'die' }> }) {
  const hp = piece.hp ?? 1;
  const draw: Record<typeof piece.kind, React.ReactNode> = {
    bloc: (
      <>
        <path d="M7 4.5 10 9l-2.5 3.5M10 9l4.5-1.5M17 14l-3.5 1.5-1 4" />
        <path d="M5 17.5l3-1.5" />
      </>
    ),
    molsa: null,
    caixa:
      hp > 1 ? (
        <>
          {/* Els reforços de ferro: bandes i cantoneres reblonades. */}
          <path d="M3.5 8.5h17M3.5 15.5h17" stroke="#4b5563" strokeWidth="3" />
          <path d="M3.5 3.5h5M3.5 3.5v5M20.5 3.5h-5M20.5 3.5v5M3.5 20.5h5M3.5 20.5v-5M20.5 20.5h-5M20.5 20.5v-5" stroke="#374151" strokeWidth="3" />
          <circle cx="7" cy="8.5" r="0.9" fill="#d1d5db" stroke="none" />
          <circle cx="17" cy="8.5" r="0.9" fill="#d1d5db" stroke="none" />
          <circle cx="7" cy="15.5" r="0.9" fill="#d1d5db" stroke="none" />
          <circle cx="17" cy="15.5" r="0.9" fill="#d1d5db" stroke="none" />
        </>
      ) : (
        <path d="M5 5l14 14M19 5 5 19" />
      ),
    ou: hp > 1 ? null : <path d="M7 11l2.5 2 2-3 2.5 2.5 2.5-2" />,
    cofre: (
      <>
        <path d="M4 10h16v9.5H4z" fill="#92400e" />
        <path d="M4 10a8 5 0 0 1 16 0" fill="#b45309" />
        <path d="M4 13h16" stroke="#fcd34d" />
        <rect x="10.2" y="11.6" width="3.6" height="4.2" rx="0.8" fill="#fcd34d" stroke="#78350f" strokeWidth="1" />
      </>
    ),
    gerro: (
      <>
        <path d="M9 3.5h6M10 3.5v3c-3.5 1.5-5 4.5-5 7.5 0 3.5 3 6.5 7 6.5s7-3 7-6.5c0-3-1.5-6-5-7.5v-3" fill="#fff" fillOpacity="0.35" />
        <path d="M7.2 12.5c3 1.5 6.6 1.5 9.6 0M6.8 16c3.4 1.6 7 1.6 10.4 0" />
      </>
    ),
    clau: (
      <>
        <circle cx="8" cy="8" r="4" />
        <path d="M11 11l8.5 8.5M16 16l2-2M18.5 18.5l2-2" />
      </>
    ),
    cadenat: (
      <>
        <rect x="5" y="10.5" width="14" height="10" rx="2" fill="currentColor" fillOpacity="0.25" />
        <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
        <path d="M12 14.5v2.5" />
      </>
    ),
    neu: (
      <>
        {/* Un pilot de neu tova amb volves que brillen. */}
        <path d="M1.5 17.5c1.5-3 3.5-4.2 5.6-3.6 1-3.3 3.6-5 6.4-4.4 2.4.5 3.6 2.4 3.8 4.3 2.4-.4 4.4 1.1 5.2 3.7v5H1.5Z" fill="#fff" stroke="#bfdbfe" strokeWidth="1" />
        <path d="M5 19.5c2.5-1 5-1.2 7.5-.6M13.5 16.5c1.6-.6 3-.5 4.3.2" stroke="#93c5fd" strokeWidth="0.9" />
        <path d="M6 4.5v3M4.5 6h3M17.5 3v2.6M16.2 4.3h2.6M12 6.5v1.8M11.1 7.4h1.8" stroke="#fff" strokeWidth="1.1" />
      </>
    ),
    glac: (
      <>
        {/* Una placa de glaç gruixut: reflexos i, després del primer cop, esquerdes. */}
        <path d="M5 6.5l5-2.5M4.5 11l9-5.5M14 19l5.5-3.5" stroke="#fff" strokeOpacity="0.9" strokeWidth="1.4" />
        {hp < 2 && <path d="M12 12 8 7.5M12 12l5-3M12 12l-1.5 6M12 12l6.5 3.5M12 12 5 14.5" stroke="#1e3a8a" strokeOpacity="0.55" strokeWidth="1" />}
      </>
    ),
    bassal: (
      <>
        {/* Un bassal de pluja: gotes que hi cauen i les rodones a l'aigua. */}
        <ellipse cx="12" cy="16" rx="8" ry="3.2" stroke="#e0f2fe" strokeWidth="1" />
        <ellipse cx="12" cy="16" rx="4.2" ry="1.6" stroke="#e0f2fe" strokeOpacity="0.8" strokeWidth="0.9" />
        <path d="M7 3.5c-1 1.6-1.4 2.6-1.4 3.2a1.4 1.4 0 0 0 2.8 0c0-.6-.4-1.6-1.4-3.2ZM16.5 5c-1 1.6-1.4 2.6-1.4 3.2a1.4 1.4 0 0 0 2.8 0c0-.6-.4-1.6-1.4-3.2Z" fill="#f0f9ff" stroke="#bae6fd" strokeWidth="0.6" />
      </>
    ),
    boira: (
      <>
        {/* La boira: tres franges blanques que s'esfilagarsen. */}
        <path d="M3 8.5c3-1.4 5.5-1.4 8.5 0s6 1.4 9.5 0M2.5 13c3.4-1.4 6.2-1.4 9.2 0s5.8 1.4 9.8 0M4 17.5c2.8-1.2 5.2-1.2 8 0s5.2 1.2 8 0" stroke="#fff" strokeOpacity="0.9" strokeWidth="1.8" />
      </>
    ),
    sorra: (
      <>
        {/* Una duna de sorra calenta, amb el sol a sobre; amb un cop, s'escola. */}
        <circle cx="17" cy="6" r="2.6" fill="#fde047" stroke="#f59e0b" strokeWidth="0.8" />
        <path d="M1.5 17c3.5-4 7-5 10.5-3s6.5 1.6 10.5-1v9H1.5Z" fill="#fcd34d" stroke="#d97706" strokeWidth="0.8" />
        <path d="M5 18.5h1M9 19.5h1M14 18h1M18 19.2h1" stroke="#b45309" strokeWidth="1" />
        {hp < 2 && <path d="M3 12l2 2M20 10l-2 2.5" stroke="#b45309" strokeWidth="1" />}
      </>
    ),
    fulles: (
      <>
        {/* Fulles de tardor: un roure taronja i un plàtan vermell. */}
        <path d="M6 18c-1.5-4 0-9 6-11-1 5-2.5 9-6 11Z" fill="#f97316" stroke="#9a3412" strokeWidth="0.8" />
        <path d="M6 18 10 9" stroke="#9a3412" strokeWidth="0.7" />
        <path d="M18.5 19.5c-4 .5-7-2-7.5-6.5 4.5 0 7.5 2.5 7.5 6.5Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.8" />
        <path d="M18.5 19.5 13 14" stroke="#7f1d1d" strokeWidth="0.7" />
        <path d="M15 4.5c2.5-.2 4 1.2 4.2 3.6-2.4.2-4-1.2-4.2-3.6Z" fill="#facc15" stroke="#a16207" strokeWidth="0.7" />
      </>
    ),
    ninot: (
      <>
        {/* El ninot de neu: dues boles, barret, bufanda vermella i nas de pastanaga. */}
        <circle cx="12" cy="16" r="6" fill="#fff" stroke="#93c5fd" strokeWidth="1" />
        <circle cx="12" cy="8.2" r="4.2" fill="#fff" stroke="#93c5fd" strokeWidth="1" />
        <path d="M8.3 4.6h7.4M9.6 4.6V1.4h4.8v3.2" fill="#1f2937" stroke="#1f2937" strokeWidth="1.2" />
        <path d="M8 11.6c2.6 1.2 5.4 1.2 8 0l.4 1.6-1.8.3.4 3-1.6.2-.3-3c-1.4.2-2.8.2-4.4-.3Z" fill="#dc2626" stroke="#991b1b" strokeWidth="0.6" />
        <circle cx="10.6" cy="7.6" r="0.7" fill="#1f2937" stroke="none" />
        <circle cx="13.4" cy="7.6" r="0.7" fill="#1f2937" stroke="none" />
        <path d="M12 8.8l3.2 1-3.2.6Z" fill="#f97316" stroke="#c2410c" strokeWidth="0.5" />
        <circle cx="12" cy="15.6" r="0.6" fill="#1f2937" stroke="none" />
        <circle cx="12" cy="18" r="0.6" fill="#1f2937" stroke="none" />
        {hp < 2 && <path d="M7 19.5c1.5.8 3 1 5 1s3.5-.3 5-1" stroke="#60a5fa" strokeWidth="1.2" />}
      </>
    ),
    tortell: <TortellArt />,
    cor: <CorArt />,
    estrella: (
      <>
        <path
          d="M12 1.8l2.9 6.4 7 .7-5.2 4.7 1.5 6.9L12 17l-6.2 3.5 1.5-6.9L2.1 8.9l7-.7Z"
          fill="url(#rc-or)"
          stroke="#92400e"
          strokeWidth="1.1"
        />
        <path d="M12 5.5l1.6 3.6 3.9.4" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.2" />
      </>
    ),
  };
  return (
    <span
      className={`rc-obstacle rc-${piece.kind}`}
      data-cops={piece.kind === 'cofre' || piece.kind === 'caixa' || piece.kind === 'ou' || piece.kind === 'glac' || piece.kind === 'sorra' || piece.kind === 'ninot' ? hp : undefined}
    >
      {draw[piece.kind] && (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {piece.kind === 'estrella' && (
            <defs>
              <linearGradient id="rc-or" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff7c2" />
                <stop offset="0.45" stopColor="#facc15" />
                <stop offset="1" stopColor="#d97706" />
              </linearGradient>
            </defs>
          )}
          {draw[piece.kind]}
        </svg>
      )}
      {piece.kind === 'cofre' && <span className="rc-cops">{hp}</span>}
    </span>
  );
}

/** La cadena: baules metàl·liques en diagonal per sobre de la fitxa. */
function Chain() {
  return (
    <svg className="rc-cadena-svg" viewBox="0 0 24 24" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={`a${i}`} x={1.5 + i * 4.4} y={1.5 + i * 4.4} width="5.4" height="3.4" rx="1.7" transform={`rotate(45 ${4.2 + i * 4.4} ${3.2 + i * 4.4})`} />
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={`b${i}`} x={17.1 - i * 4.4} y={1.5 + i * 4.4} width="5.4" height="3.4" rx="1.7" transform={`rotate(-45 ${19.8 - i * 4.4} ${3.2 + i * 4.4})`} />
      ))}
    </svg>
  );
}

/** Una fitxa del Remigi amb el fons del seu color, el número gran en blanc i el símbol a la cantonada; i els daus i els elements. */
export const PieceView = memo(function PieceView({ piece }: { piece: Piece }) {
  if (piece.kind === 'die') return <DieFace face={piece.face} className={piece.trucat ? 'rc-trucat' : undefined} />;
  if (piece.kind !== 'tile') return <ObstacleView piece={piece} />;
  if (piece.hidden)
    return (
      <span className="rc-fitxa rc-tapada">
        <span className="rc-num">?</span>
      </span>
    );
  const wild = piece.special === 'comodi';
  const bulb = piece.special === 'bombeta';
  const llufa = piece.special === 'llufa';
  const confeti = piece.special === 'confeti';
  const helper = piece.special && !['comodi', 'camaleo', 'compte', 'bombeta', 'llufa', 'confeti', 'festa'].includes(piece.special);
  const cls = [
    'rc-fitxa',
    wild ? 'rc-comodi' : `rc-${piece.color}`,
    piece.special && `rc-esp-${piece.special}`,
    helper && 'rc-especial',
    piece.guard && `rc-${piece.guard}`,
  ]
    .filter(Boolean)
    .join(' ');
  // El to de la fitxa (1 clar, 2 mig, 3 ple): vegeu `styles.css`.
  const tone = !wild && piece.value >= 1 && piece.value <= 3 ? piece.value : undefined;
  return (
    <span className={cls} data-n={tone}>
      {!wild && !bulb && !llufa && !confeti && <Ratlles value={piece.value} />}
      {bulb ? <Bulb /> : llufa ? <LlufaArt /> : confeti ? <ConfetiArt /> : <span className="rc-num">{wild ? '✦' : piece.value}</span>}
      {!wild && <ColorShape color={piece.color} />}
      {piece.special === 'festa' ? <FestaMark id={piece.festa} /> : piece.special && <SpecialMark special={piece.special} />}
      {piece.special === 'compte' && <span className="rc-compte">{piece.count}</span>}
      {piece.guard === 'cadena' && <Chain />}
    </span>
  );
}, ({ piece: a }, { piece: b }) => {
  // El motor copia les peces en cada pas. Compareu els camps visuals, no la
  // referència: una fitxa que no ha canviat conserva el mateix arbre SVG/DOM.
  if (a.id !== b.id || a.kind !== b.kind) return false;
  if (a.kind === 'tile' && b.kind === 'tile') {
    return a.color === b.color && a.value === b.value && a.special === b.special
      && a.count === b.count && a.guard === b.guard && a.hidden === b.hidden && a.festa === b.festa;
  }
  if (a.kind === 'die' && b.kind === 'die') return a.face === b.face && a.trucat === b.trucat;
  if (a.kind !== 'tile' && a.kind !== 'die' && b.kind !== 'tile' && b.kind !== 'die') {
    return a.hp === b.hp && a.under === b.under && a.n === b.n;
  }
  return false;
});

const COLOR_NAMES = { red: 'vermell', blue: 'blau', black: 'negre', orange: 'groc' } as const;
const OBSTACLE_NAMES = {
  bloc: 'Bloc gris',
  caixa: 'Caixa',
  molsa: 'Molsa',
  ou: 'Ou',
  cofre: 'Cofre',
  gerro: 'Gerro',
  clau: 'Clau',
  cadenat: 'Cadenat',
  estrella: 'Estrella de Nadal',
  tortell: 'Tortell de Reis',
  cor: 'Cor de Sant Valentí',
  neu: 'Neu',
  glac: 'Glaç',
  bassal: 'Bassal',
  boira: 'Boira',
  sorra: 'Sorra',
  fulles: 'Fulles',
  ninot: 'Ninot de neu',
} as const;
const SPECIAL_NAMES: Record<Special, string> = {
  comodi: 'comodí',
  bomba: 'bomba',
  fletxaH: 'fletxa de fila',
  fletxaV: 'fletxa de columna',
  llamp: 'llamp',
  numero: 'número daurat',
  pinzell: 'pinzell',
  remoli: 'remolí',
  doble: '×2',
  clepsidra: 'clepsidra',
  camaleo: 'camaleó',
  compte: 'compte enrere',
  bombeta: 'bombeta',
  llufa: 'llufa',
  confeti: 'confeti de Carnestoltes',
  pala: 'pala de neu',
  festa: 'festa',
};

export const ELEMENT_CELL_NAMES: Record<Cell['kind'], string> = {
  daurada: 'casella daurada',
  bruta: 'rajola bruta',
  mirall: 'mirall',
  portal: 'portal',
  cinta: 'cinta',
  font: 'font de daus',
  teranyina: 'teranyina',
};

/** El nom d'una casella per als lectors de pantalla. */
export function label(piece: Piece | null, cell?: Cell | null): string {
  const where = cell ? ` (${ELEMENT_CELL_NAMES[cell.kind]})` : '';
  if (!piece) return `Buida${where}`;
  if (piece.kind === 'die') return `Dau ${piece.face}${piece.trucat ? ' trucat' : ''}${where}`;
  if (piece.kind !== 'tile') return `${OBSTACLE_NAMES[piece.kind]}${where}`;
  if (piece.hidden) return `Fitxa tapada${where}`;
  if (piece.special === 'comodi') return `Comodí${where}`;
  if (piece.special === 'bombeta') return `Bombeta ${COLOR_NAMES[piece.color]}${piece.guard ? `, ${piece.guard}` : ''}${where}`;
  if (piece.special === 'festa' && piece.festa) return `${piece.value} ${COLOR_NAMES[piece.color]}, ${FESTA[piece.festa].piece}${where}`;
  if (piece.special === 'llufa') return `Llufa ${COLOR_NAMES[piece.color]}${piece.guard ? `, ${piece.guard}` : ''}${where}`;
  if (piece.special === 'confeti') return `Confeti ${COLOR_NAMES[piece.color]}${piece.guard ? `, ${piece.guard}` : ''}${where}`;
  const extra = [piece.special && SPECIAL_NAMES[piece.special], piece.special === 'compte' && `${piece.count}`, piece.guard].filter(Boolean);
  return `${piece.value} ${COLOR_NAMES[piece.color]}${extra.length ? `, ${extra.join(', ')}` : ''}${where}`;
}

/** La mostra d'un element (a l'entrada del nivell, a l'ajuda i a la presentació). */
const SAMPLE: Record<ElementId, { piece?: Piece; cell?: Cell['kind'] }> = {
  bloc: { piece: { id: 's', kind: 'bloc' } },
  caixa: { piece: { id: 's', kind: 'caixa', hp: 1 } },
  caixa2: { piece: { id: 's', kind: 'caixa', hp: 2 } },
  gel: { piece: { id: 's', kind: 'tile', color: 'blue', value: 3, guard: 'gel' } },
  cadena: { piece: { id: 's', kind: 'tile', color: 'red', value: 1, guard: 'cadena' } },
  molsa: { piece: { id: 's', kind: 'molsa' } },
  teranyina: { piece: { id: 's', kind: 'tile', color: 'black', value: 2 }, cell: 'teranyina' },
  compte: { piece: { id: 's', kind: 'tile', color: 'orange', value: 2, special: 'compte', count: 9 } },
  tapada: { piece: { id: 's', kind: 'tile', color: 'red', value: 1, hidden: true } },
  camaleo: { piece: { id: 's', kind: 'tile', color: 'blue', value: 2, special: 'camaleo' } },
  comodi: { piece: { id: 's', kind: 'tile', color: 'red', value: 1, special: 'comodi' } },
  bomba: { piece: { id: 's', kind: 'tile', color: 'black', value: 3, special: 'bomba' } },
  fletxa: { piece: { id: 's', kind: 'tile', color: 'orange', value: 1, special: 'fletxaH' } },
  llamp: { piece: { id: 's', kind: 'tile', color: 'blue', value: 3, special: 'llamp' } },
  numero: { piece: { id: 's', kind: 'tile', color: 'red', value: 2, special: 'numero' } },
  pinzell: { piece: { id: 's', kind: 'tile', color: 'orange', value: 2, special: 'pinzell' } },
  remoli: { piece: { id: 's', kind: 'tile', color: 'black', value: 1, special: 'remoli' } },
  doble: { piece: { id: 's', kind: 'tile', color: 'blue', value: 1, special: 'doble' } },
  trucat: { piece: { id: 's', kind: 'die', face: 3, trucat: true } },
  ou: { piece: { id: 's', kind: 'ou', hp: 2 } },
  daurada: { piece: { id: 's', kind: 'tile', color: 'red', value: 3 }, cell: 'daurada' },
  bruta: { piece: { id: 's', kind: 'tile', color: 'blue', value: 1 }, cell: 'bruta' },
  mirall: { cell: 'mirall' },
  portal: { cell: 'portal' },
  cinta: { piece: { id: 's', kind: 'tile', color: 'black', value: 3 }, cell: 'cinta' },
  font: { piece: { id: 's', kind: 'tile', color: 'orange', value: 2 }, cell: 'font' },
  clepsidra: { piece: { id: 's', kind: 'tile', color: 'orange', value: 3, special: 'clepsidra' } },
  gerro: { piece: { id: 's', kind: 'gerro' } },
  clau: { piece: { id: 's', kind: 'clau' } },
  cofre: { piece: { id: 's', kind: 'cofre', hp: 3 } },
  neu: { piece: { id: 's', kind: 'neu', hp: 1 } },
  glac: { piece: { id: 's', kind: 'glac', hp: 2 } },
  bassal: { piece: { id: 's', kind: 'bassal', hp: 1 } },
  boira: { piece: { id: 's', kind: 'boira', hp: 1 } },
  sorra: { piece: { id: 's', kind: 'sorra', hp: 2 } },
  fulles: { piece: { id: 's', kind: 'fulles', hp: 1 } },
  bombeta: { piece: { id: 's', kind: 'tile', color: 'red', value: 1, special: 'bombeta' } },
  estrella: { piece: { id: 's', kind: 'estrella' } },
  llufa: { piece: { id: 's', kind: 'tile', color: 'red', value: 1, special: 'llufa' } },
  tortell: { piece: { id: 's', kind: 'tortell' } },
  confeti: { piece: { id: 's', kind: 'tile', color: 'blue', value: 1, special: 'confeti' } },
  cor: { piece: { id: 's', kind: 'cor' } },
  ninot: { piece: { id: 's', kind: 'ninot', hp: 2 } },
  pala: { piece: { id: 's', kind: 'tile', color: 'blue', value: 2, special: 'pala' } },
};

export function ElementSample({ id, big }: { id: ElementId; big?: boolean }) {
  const { piece, cell } = SAMPLE[id];
  return (
    <span className={big ? 'rc-mostra rc-mostra-gran' : 'rc-mostra'} aria-hidden="true">
      {piece && <PieceView piece={piece} />}
      {cell && <span className={`rc-casella rc-casella-${cell}`} data-n={cell === 'font' ? 4 : undefined} />}
    </span>
  );
}

/** Les quatre bombetes (o les quatre llufes), una de cada color (a la presentació). */
function Bulbs({ special = 'bombeta' }: { special?: 'bombeta' | 'llufa' | 'confeti' }) {
  return (
    <span className="rc-mostra-fila" aria-hidden="true">
      {(['red', 'blue', 'orange', 'black'] as const).map((color) => (
        <span key={color} className="rc-mostra">
          <PieceView piece={{ id: color, kind: 'tile', color, value: 1, special }} />
        </span>
      ))}
    </span>
  );
}

/** Els elements d'un nivell, en xips: es poden tocar per veure'n la presentació. */
export function ElementList({ ids, intro, onOpen, full }: { ids: readonly ElementId[]; intro: ElementId | null; onOpen?(id: ElementId): void; full?: boolean }) {
  if (!ids.length) return null;
  return (
    <ul className="rc-elements">
      {ids.map((id) => {
        const body = (
          <>
            <ElementSample id={id} />
            <span>
              <strong>
                {ELEMENTS[id].name}
                {id === intro && <em> · Nou!</em>}
              </strong>
              {full && <small>{ELEMENTS[id].text} {ELEMENTS[id].how}</small>}
            </span>
          </>
        );
        return (
          <li key={id} className={[id === intro && 'rc-nou', `rc-grup-${ELEMENTS[id].group}`].filter(Boolean).join(' ')}>
            {onOpen ? (
              <button type="button" className="rc-element-boto" onClick={() => onOpen(id)} aria-label={`${ELEMENTS[id].name}: com funciona`}>
                {body}
              </button>
            ) : (
              body
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * La presentació d'un element: la peça en gran, el grup, què és, com
 * funciona i un consell. Surt la primera vegada que apareix a un nivell i
 * sempre que es toca a l'entrada o a l'ajuda.
 */
export function ElementCard({ id, isNew }: { id: ElementId; isNew?: boolean }) {
  const info = ELEMENTS[id];
  return (
    <article className={`rc-presentacio rc-grup-${info.group}`} aria-label={info.name}>
      <div className="rc-presentacio-cap">
        {id === 'bombeta' || id === 'llufa' || id === 'confeti' ? <Bulbs special={id} /> : <ElementSample id={id} big />}
        <div>
          <span className="rc-grup">{isNew ? `${GROUP_NAMES[info.group]} · Nou!` : GROUP_NAMES[info.group]}</span>
          <h3>{info.name}</h3>
        </div>
      </div>
      <dl>
        <div>
          <dt>Què és</dt>
          <dd>{info.text}</dd>
        </div>
        <div>
          <dt>Com funciona</dt>
          <dd>{info.how}</dd>
        </div>
        <div className="rc-consell">
          <dt>Consell</dt>
          <dd>{info.tip}</dd>
        </div>
      </dl>
    </article>
  );
}
