/**
 * Mateix gruix i color al tauler i al bàner. Girem les ratlles al voltant
 * del centre: dues ascendents al 4, tres horitzontals al 5 i quatre
 * descendents al 6. La xifra i el símbol no giren.
 */
export function Ratlles({ value }: { value: number }) {
  if (value < 4 || value > 6) return null;
  const n = value - 2;
  const angle = (value - 4) * 45;
  return (
    <svg className="rc-ratlles" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <g transform={`rotate(${angle} 50 50)`}>
        {Array.from({ length: n }, (_, k) => {
          const s = (200 * (k + 1)) / (n + 1);
          return <line key={k} x1={s + 20} y1={-20} x2={s - 120} y2={120} />;
        })}
      </g>
    </svg>
  );
}
