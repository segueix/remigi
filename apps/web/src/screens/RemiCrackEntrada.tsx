import { useEffect, useRef, type CSSProperties } from 'react';

// La durada del desmuntatge i del fade-out comparteixen un únic valor.
const ENTRADA_MS = 3200;

/** Dues meitats d'un faristol gegant, amb les quatre formes geomètriques
 * pròpies de les fitxes del Remigi. Il·lustració original, dibuixada amb SVG. */
function Door({ right = false }: { right?: boolean }) {
  const id = right ? 'dreta' : 'esquerra';
  const colors = ['#b52e35', '#2456a5', '#252b33', '#c46b25'];
  const numbers = right ? [6, 7, 8, 9] : [2, 3, 4, 5];
  return (
    <svg viewBox="0 0 300 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`rc-faristol-${id}`} x2="1" y2="1">
          <stop stopColor="#284f59" /><stop offset=".52" stopColor="#173942" /><stop offset="1" stopColor="#102932" />
        </linearGradient>
        <linearGradient id={`rc-os-${id}`} x2="0" y2="1">
          <stop stopColor="#fffdf3" /><stop offset=".84" stopColor="#f4e8cc" /><stop offset="1" stopColor="#d7c6a4" />
        </linearGradient>
        <pattern id={`rc-trama-${id}`} width="84" height="84" patternUnits="userSpaceOnUse">
          <path d="M42 4 80 42 42 80 4 42Z M42 24 60 42 42 60 24 42Z" fill="none" stroke="#90b5ad" strokeWidth="1.3" opacity=".27" />
          <circle cx="42" cy="42" r="3" fill="#dbc59b" opacity=".4" />
        </pattern>
      </defs>
      <rect width="300" height="600" fill={`url(#rc-faristol-${id})`} />
      <rect width="300" height="600" fill={`url(#rc-trama-${id})`} />
      <rect x="14" y="12" width="272" height="576" rx="14" stroke="#bca987" strokeWidth="3" fill="none" />
      <rect x="23" y="21" width="254" height="558" rx="10" stroke="#7ea69f" strokeWidth="1" fill="none" />
      {[148, 452].map((y, row) => (
        <g key={y} transform={`translate(150 ${y})`}>
          <rect x="-112" y="-49" width="224" height="100" rx="13" fill="#0c2530" stroke="#7ea69f" strokeWidth="2" />
          <path d="M-104 42H104" stroke="#c3a97b" strokeWidth="7" strokeLinecap="round" />
          {[0, 1].map(col => {
            const i = row * 2 + col;
            const symbol = right ? 3 - i : i;
            return (
              <g key={col} transform={`translate(${col === 0 ? -51 : 51} -2) rotate(${col === 0 ? -4 : 4})`}>
                <rect x="-36" y="-42" width="72" height="84" rx="10" fill={`url(#rc-os-${id})`} stroke="#bca987" strokeWidth="2.5" />
                <path d="M-28 33H28" stroke="#c5b495" strokeWidth="3" />
                <text y="15" textAnchor="middle" fill={colors[symbol]} fontSize="39" fontWeight="900">{numbers[i]}</text>
                <g transform="translate(22 -29)" fill={colors[symbol]}>
                  {symbol === 0 && <path d="M0 -6 6 5H-6Z" />}
                  {symbol === 1 && <circle r="5.5" />}
                  {symbol === 2 && <rect x="-5" y="-5" width="10" height="10" rx="1" />}
                  {symbol === 3 && <path d="M0 -7 7 0 0 7 -7 0Z" />}
                </g>
              </g>
            );
          })}
        </g>
      ))}
      <g transform={`translate(${right ? 38 : 262} 300)`}>
        <rect x="-13" y="-25" width="26" height="50" rx="9" fill="#d4b88c" stroke="#65553d" strokeWidth="2" />
        <path d="M0 -11V11" stroke="#fff1d2" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function RemiCrackEntrada({ onDone }: { onDone(): void }) {
  const done = useRef(onDone);
  useEffect(() => {
    const t = window.setTimeout(() => done.current(), ENTRADA_MS);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div className="rc-portada" data-testid="rc-portada" style={{ '--rc-portada-durada': `${ENTRADA_MS}ms` } as CSSProperties}>
      <div className="rc-porta rc-porta-esq"><Door /></div>
      <div className="rc-porta rc-porta-dreta"><Door right /></div>
      <div className="rc-portada-llum" aria-hidden="true" />
      <div className="rc-portada-placa" aria-hidden="true">
        <div className="rc-portada-fitxes"><i>1<sup>▲</sup></i><i>2<sup>●</sup></i><i>3<sup>■</sup></i><i>4<sup>◆</sup></i></div>
        <strong>Remi<span>Crack</span></strong>
        <small>El camí de les fitxes</small>
      </div>
      <button type="button" className="rc-portada-salta" onClick={onDone}>Entra</button>
    </div>
  );
}
