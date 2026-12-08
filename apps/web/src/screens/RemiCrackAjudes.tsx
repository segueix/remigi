import { HintIcon } from '../components/icons';
import { EXTRA_MOVES, type HelpId } from '../remicrack/desat';

/** Identitat compartida entre el tauler, el mapa, el regal i les regles.
 * La clau històrica martell es conserva per no perdre cap ajuda desada.
 */
export const HELP_INFO = {
  martell: { name: 'Fitxa fora', short: 'Fitxa fora', text: 'Toca la peça que vols treure' },
  canvi: { name: 'Intercanvi lliure', short: 'Intercanvi', text: 'Toca dues peces veïnes: es canvien encara que no combinin' },
  moviments: { name: `+${EXTRA_MOVES} moviments`, short: 'Moviments', text: '' },
} satisfies Record<HelpId, { name: string; short: string; text: string }>;

export function RemiCrackHelpIcon({ id }: { id: HelpId | 'pista' }) {
  if (id === 'pista') return <HintIcon />;
  return (
    <svg className="icona rc-ajuda-simbol" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      {id === 'martell' ? (
        <>
          <rect x="5" y="3" width="17" height="24" rx="3" fill="#fff5df" stroke="#9a3412" strokeWidth="1.5" />
          <path d="M7 25h13" stroke="#e1c49c" strokeWidth="2" />
          <text x="13.5" y="18" textAnchor="middle" fill="#b91c1c" fontSize="13" fontWeight="900">5</text>
          <circle cx="23" cy="23" r="7" fill="#b91c1c" stroke="#fff5df" strokeWidth="1.5" />
          <path d="M20 20l6 6m0-6-6 6" stroke="white" strokeWidth="2" strokeLinecap="round" />
        </>
      ) : id === 'canvi' ? (
        <>
          <rect x="2" y="5" width="12" height="18" rx="2.5" fill="#fff5df" stroke="#1e40af" strokeWidth="1.4" />
          <rect x="18" y="9" width="12" height="18" rx="2.5" fill="#fff5df" stroke="#1e40af" strokeWidth="1.4" />
          <text x="8" y="17" textAnchor="middle" fill="#b91c1c" fontSize="11" fontWeight="900">3</text>
          <text x="24" y="21" textAnchor="middle" fill="#1d4ed8" fontSize="11" fontWeight="900">4</text>
          <path d="M16 4h11l-3-3m-8 27H5l3 3" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <rect x="4" y="4" width="24" height="24" rx="5" fill="#fff5df" stroke="#166534" strokeWidth="1.5" />
          <path d="M6 25h20" stroke="#e1c49c" strokeWidth="2" />
          <text x="16" y="21" textAnchor="middle" fill="#166534" fontSize="15" fontWeight="900">+3</text>
        </>
      )}
    </svg>
  );
}
