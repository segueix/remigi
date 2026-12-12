/**
 * Les ratlles de les fitxes altes de RemiCrack: el 4 en porta 2, el 5 en porta
 * 3 i el 6 en porta 4, en diagonal (de dalt a la dreta cap a baix a l'esquerra)
 * i del mateix color, més clar (`--rc-ratlla`, a `styles.css`). Així el 4, el 5
 * i el 6 es distingeixen d'un cop d'ull i es poden ordenar a la vista.
 */
export function Ratlles({ value }: { value: number }) {
  if (value < 4 || value > 6) return null;
  const n = value - 2;
  return (
    <svg className="rc-ratlles" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: n }, (_, k) => {
        const s = (200 * (k + 1)) / (n + 1);
        return <line key={k} x1={s + 20} y1={-20} x2={s - 120} y2={120} />;
      })}
    </svg>
  );
}
