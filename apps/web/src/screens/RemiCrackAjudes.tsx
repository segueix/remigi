import { HintIcon } from '../components/icons';
import { CHAIN_HELP_MOVES, EXTRA_MOVES, type PrizeId } from '../remicrack/desat';

/** Identitat compartida entre el tauler, el mapa, el regal i les regles.
 * La clau històrica martell es conserva per no perdre cap ajuda desada.
 */
export const HELP_INFO = {
  martell: { name: 'Fitxa fora', short: 'Fitxa fora', text: 'Toca la peça que vols treure' },
  canvi: { name: 'Intercanvi lliure', short: 'Intercanvi', text: 'Toca una peça i després una de les marcades en blanc: es canvien encara que no combinin' },
  moviments: { name: `+${EXTRA_MOVES} moviments`, short: 'Moviments', text: '' },
  noves: { name: 'Fitxes noves', short: 'Noves', text: '' },
  cadenes: { name: 'Cadenes potenciades', short: 'Cadenes', text: `Les cadenes de les ${CHAIN_HELP_MOVES} jugades següents valen el doble` },
  pista: { name: 'Pista', short: 'Pista', text: '' },
} satisfies Record<PrizeId, { name: string; short: string; text: string }>;

export function RemiCrackHelpIcon({ id }: { id: PrizeId }) {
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
      ) : id === 'cadenes' ? (
        <>
          {/* Cadenes potenciades: dues baules d'or i un ×2 que brilla. */}
          <rect x="2" y="9" width="15" height="9" rx="4.5" fill="none" stroke="#f59e0b" strokeWidth="3" transform="rotate(-20 9.5 13.5)" />
          <rect x="10" y="13" width="15" height="9" rx="4.5" fill="none" stroke="#fde68a" strokeWidth="3" transform="rotate(-20 17.5 17.5)" />
          <circle cx="24" cy="23" r="7" fill="#7c2d12" stroke="#fff5df" strokeWidth="1.5" />
          <text x="24" y="26.5" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="900">×2</text>
        </>
      ) : id === 'noves' ? (
        <>
          {/* Fitxes noves: les fitxes es tornen a sortejar (la fletxa que gira). */}
          <rect x="2.5" y="7" width="12" height="17" rx="2.5" fill="#fff5df" stroke="#6d28d9" strokeWidth="1.4" transform="rotate(-10 8.5 15.5)" />
          <rect x="15" y="3.5" width="12" height="17" rx="2.5" fill="#fff5df" stroke="#6d28d9" strokeWidth="1.4" transform="rotate(8 21 12)" />
          <text x="8.5" y="19.5" textAnchor="middle" fill="#b91c1c" fontSize="10" fontWeight="900" transform="rotate(-10 8.5 15.5)">1</text>
          <text x="21" y="16" textAnchor="middle" fill="#1d4ed8" fontSize="10" fontWeight="900" transform="rotate(8 21 12)">3</text>
          <circle cx="21" cy="24" r="7" fill="#7c3aed" stroke="#fff5df" strokeWidth="1.5" />
          <path d="M24.2 22.2a3.6 3.6 0 1 0 .3 3" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M25 19.6v3h-3" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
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

/** Què fa cada ajuda i com es fa servir: el requadre que s'obre en tocar-ne una al mapa. */
export const HELP_GUIDE: Record<PrizeId, { what: string; how: string }> = {
  martell: {
    what: 'Treu del tauler la peça que toquis: la fitxa sencera, encara que tingui gel o cadena.',
    how: 'A la partida, toca «Fitxa fora» i després la peça que vols treure. No gasta moviment.',
  },
  canvi: {
    what: 'Canvia dues peces veïnes encara que no combinin.',
    how: 'A la partida, toca «Intercanvi», una peça i després una de les marcades en blanc. No gasta moviment.',
  },
  moviments: {
    what: `Afegeix ${EXTRA_MOVES} moviments al nivell que estàs jugant.`,
    how: 'Fes-la servir quan et quedin pocs moviments i et falti poc per a l’objectiu.',
  },
  noves: {
    what: 'Torna a repartir les fitxes normals que es poden moure. Les especials, els daus, el gel, la neu i les que no es poden moure es queden on són.',
    how: 'Fes-la servir quan el tauler no et deixi bones jugades. No gasta moviment.',
  },
  cadenes: {
    what: `A les ${CHAIN_HELP_MOVES} jugades següents, cada pas de la reacció en cadena val el doble (la jugada que fas, no).`,
    how: 'Fes-la servir quan el tauler estigui a punt per encadenar. Si acabes un nivell sense ★★★, el primer intent nou te’n regala una.',
  },
  pista: {
    what: 'Marca al tauler una jugada que fa punts.',
    how: 'Cada nivell en porta algunes (menys com més difícil); quan s’acaben, es gasten les guardades.',
  },
};

/** El requadre d'una ajuda: què és, com es fa servir i quantes en tens. Es tanca tocant fora o amb «Entesos». */
export function RemiCrackAjudaInfo({ id, count, onClose }: { id: PrizeId; count: number; onClose: () => void }) {
  const guide = HELP_GUIDE[id];
  return (
    <div className="remicrack-capa rc-capa-presentacio rc-capa-ajuda-info" role="dialog" aria-label={`${HELP_INFO[id].name}: com funciona`} onClick={onClose}>
      <div className="rc-targeta rc-targeta-presentacio" onClick={(e) => e.stopPropagation()}>
        <div className="rc-presentacio rc-ajuda-info" data-ajuda={id}>
          <div className="rc-presentacio-cap">
            <span className="rc-ajuda-info-icona">
              <RemiCrackHelpIcon id={id} />
            </span>
            <div>
              <span className="rc-grup">Ajuda · en tens {count}</span>
              <h3>{HELP_INFO[id].name}</h3>
            </div>
          </div>
          <dl>
            <div>
              <dt>Què fa</dt>
              <dd>{guide.what}</dd>
            </div>
            <div>
              <dt>Com es fa servir</dt>
              <dd>{guide.how}</dd>
            </div>
            <div className="rc-consell">
              <dt>Com se’n guanyen</dt>
              <dd>Als cofres del camí, en superar nivells i amb el regal de cada dia.</dd>
            </div>
          </dl>
        </div>
        <button type="button" className="rc-boto-gran" onClick={onClose}>
          Entesos
        </button>
      </div>
    </div>
  );
}

/** Dos daus: el tauler a l'atzar del camí (quan ja no queden nivells oberts). */
export function DausIcon() {
  return (
    <svg className="rc-daus-icona" viewBox="0 0 32 32" aria-hidden="true">
      <g transform="rotate(-12 11 18)">
        <rect x="2.5" y="9.5" width="15" height="15" rx="3.6" fill="#fff" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="6.6" cy="13.6" r="1.5" fill="currentColor" />
        <circle cx="10" cy="17" r="1.5" fill="currentColor" />
        <circle cx="13.4" cy="20.4" r="1.5" fill="currentColor" />
      </g>
      <g transform="rotate(14 22 13)">
        <rect x="14.5" y="5.5" width="15" height="15" rx="3.6" fill="#fff" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="18.6" cy="9.6" r="1.5" fill="currentColor" />
        <circle cx="25.4" cy="9.6" r="1.5" fill="currentColor" />
        <circle cx="18.6" cy="16.4" r="1.5" fill="currentColor" />
        <circle cx="25.4" cy="16.4" r="1.5" fill="currentColor" />
      </g>
    </svg>
  );
}

/** La marca dels nivells Supercrack: una fitxa esquerdada per un llamp. */
export function SupercrackIcon() {
  return (
    <svg className="rc-super-icona" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="2" width="18" height="20" rx="4" fill="#fff5df" stroke="#7f1d1d" strokeWidth="1.6" />
      <path d="M13.5 3 9 12h4l-3.5 9 7-11h-4.2L15 3z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}
