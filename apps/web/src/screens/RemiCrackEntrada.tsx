import { useEffect, useRef } from 'react';

/** Una única il·lustració vectorial, sense paisatge nou ni recursos externs.
 * Les dues portes s'obren sobre el mapa que ja és muntat al darrere. */
function Door({ right = false }: { right?: boolean }) {
  const id = right ? 'dreta' : 'esquerra';
  return (
    <svg viewBox="0 0 300 600" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`rc-fusta-${id}`} x2="1" y2=".6">
          <stop stopColor="#663714" /><stop offset=".48" stopColor="#b87537" /><stop offset="1" stopColor="#794019" />
        </linearGradient>
        <linearGradient id={`rc-metall-${id}`} x2="0" y2="1">
          <stop stopColor="#ffedaa" /><stop offset=".5" stopColor="#bd772a" /><stop offset="1" stopColor="#75401b" />
        </linearGradient>
      </defs>
      <rect width="300" height="600" fill={`url(#rc-fusta-${id})`} />
      {[0, 1, 2, 3, 4, 5].map(i => <g key={i}>
        <path d={`M${i * 60} 0v600`} stroke="#47240e" strokeWidth="4" opacity=".8" />
        <path d={`M${i * 60 + 12} 4q-9 150 0 295t0 297`} stroke="#eab67c" strokeWidth="2" opacity=".22" fill="none" />
      </g>)}
      <rect x="10" y="12" width="280" height="576" rx="8" fill="none" stroke="#43210e" strokeWidth="15" />
      <rect x="20" y="22" width="260" height="556" rx="6" fill="none" stroke="#d4a052" strokeWidth="3" />
      {[102, 465].map(y => <g key={y}>
        <path d={`M0 ${y}h300v37H0z`} fill="#403128" stroke="#241910" strokeWidth="3" />
        <path d={`M0 ${y + 6}h300`} stroke="#91806a" strokeWidth="2" />
        {[23, 80, 150, 220, 277].map(x => <circle key={x} cx={x} cy={y + 19} r="5" fill="#e1bd6e" stroke="#332413" strokeWidth="2" />)}
      </g>)}
      <g transform={`translate(${right ? 38 : 262} 316)`}>
        <circle r="27" fill="#4a2d18" stroke="#e6b958" strokeWidth="3" />
        <circle cy="10" r="20" fill="none" stroke={`url(#rc-metall-${id})`} strokeWidth="9" />
      </g>
      {(right ? [{ n: 9, x: 112, y: 170, rot: 9, c: '#b45309' }, { n: 13, x: 188, y: 400, rot: -12, c: '#1d4ed8' }] : [{ n: 7, x: 70, y: 180, rot: -10, c: '#1d4ed8' }, { n: 11, x: 152, y: 410, rot: 12, c: '#b91c1c' }]).map(t =>
        <g key={t.n} transform={`translate(${t.x} ${t.y}) rotate(${t.rot})`}>
          <rect x="-32" y="-39" width="64" height="78" rx="10" fill="#43210e" opacity=".5" transform="translate(2 5)" />
          <rect x="-32" y="-39" width="64" height="78" rx="10" fill="#fff5df" stroke="#c99751" strokeWidth="3" />
          <path d="M-25 30H25" stroke="#d4b68b" strokeWidth="4" />
          <text y="13" textAnchor="middle" fill={t.c} fontSize="39" fontWeight="900">{t.n}</text>
        </g>)}
    </svg>
  );
}

export function RemiCrackEntrada({ onDone }: { onDone(): void }) {
  const done = useRef(onDone);
  useEffect(() => {
    const t = window.setTimeout(() => done.current(), 1800);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div className="rc-portada" data-testid="rc-portada">
      <div className="rc-porta rc-porta-esq"><Door /></div>
      <div className="rc-porta rc-porta-dreta"><Door right /></div>
      <div className="rc-portada-llum" aria-hidden="true" />
      <div className="rc-portada-placa" aria-hidden="true">
        <div className="rc-portada-fitxes"><i>1</i><i>2</i><i>3</i></div>
        <strong>Remi<span>Crack</span></strong>
        <small>El camí de les fitxes</small>
      </div>
      <button type="button" className="rc-portada-salta" onClick={onDone}>Entra</button>
    </div>
  );
}
