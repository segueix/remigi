import { clockText, skyAt } from '../remicrack/sol';

/** La corba (una paràbola de la sortida a la posta) en el punt `t` (0–1). */
const A = { x: 16, y: 50 };
const C = { x: 150, y: -36 };
const B = { x: 284, y: 50 };
const at = (t: number) => ({
  x: (1 - t) ** 2 * A.x + 2 * (1 - t) * t * C.x + t ** 2 * B.x,
  y: (1 - t) ** 2 * A.y + 2 * (1 - t) * t * C.y + t ** 2 * B.y,
});

/**
 * La corba del sol, a dalt del camí: de dia, el sol fa el seu camí de la
 * sortida a la posta; de nit, la lluna. Les hores dels extrems, les del dia
 * (`remicrack/sol.ts`). Es mou amb el rellotge del mapa (cada minut).
 */
export function RemiCrackSol({ clock }: { clock: Date }) {
  const sky = skyAt(clock);
  const sun = sky.body === 'sol';
  const p = at(sky.progress);
  // La part del camí ja feta, més clara.
  const steps = Array.from({ length: 25 }, (_, i) => at((sky.progress * i) / 24));
  const done = steps.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('');
  const [from, to] = sun ? [sky.rise, sky.set] : [sky.set, sky.rise];
  const label = sun
    ? `El sol: ha sortit a les ${clockText(sky.rise)} i es pon a les ${clockText(sky.set)}`
    : `La lluna: el sol s'ha post a les ${clockText(sky.set)} i surt a les ${clockText(sky.rise)}`;
  return (
    <div className="rc-sol" data-astre={sky.body} role="img" aria-label={label}>
      <svg viewBox="0 0 300 62" aria-hidden="true">
        <path d="M6 50 H294" className="rc-sol-horitzo" />
        <path d={`M${A.x} ${A.y} Q${C.x} ${C.y} ${B.x} ${B.y}`} className="rc-sol-corba" />
        <path d={done} className="rc-sol-fet" />
        {!sun &&
          [
            [60, 14],
            [96, 30],
            [212, 10],
            [246, 26],
            [140, 40],
          ].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r="1.2" className="rc-sol-estel" />)}
        <g transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`} className="rc-sol-astre">
          {sun ? (
            <>
              <circle r="13" className="rc-sol-halo" />
              {Array.from({ length: 8 }, (_, i) => (
                <path key={i} d="M0 -12 V-9" transform={`rotate(${i * 45})`} className="rc-sol-raig" />
              ))}
              <circle r="7" className="rc-sol-disc" />
            </>
          ) : (
            <>
              <circle r="11" className="rc-lluna-halo" />
              <path d="M2.5 -7.5 A7.5 7.5 0 1 0 7.5 4 A6 6 0 1 1 2.5 -7.5Z" className="rc-lluna" />
            </>
          )}
        </g>
        <text x={A.x} y="61" textAnchor="start" className="rc-sol-hora">
          {sun ? '↑' : '↓'} {clockText(from)}
        </text>
        <text x={B.x} y="61" textAnchor="end" className="rc-sol-hora">
          {clockText(to)} {sun ? '↓' : '↑'}
        </text>
      </svg>
    </div>
  );
}
