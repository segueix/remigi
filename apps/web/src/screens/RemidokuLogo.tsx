import './RemidokuLogo.css';

const LETTERS = [
  ['D', 'vermella'],
  ['o', 'blava'],
  ['k', 'groga'],
  ['u', 'negra'],
] as const;

/**
 * El nom del joc amb l'estil del seu tauler: «Remi» daurat, com el marc del
 * feltre, i «Doku» en quatre fitxes dels colors del Remigi, posades una mica
 * tortes com si s'acabessin de deixar a les caselles. És decoratiu: el nom
 * accessible el posa qui el fa servir.
 */
export function RemidokuLogo({ className }: { className?: string }) {
  return (
    <span className={['rd-logo', className].filter(Boolean).join(' ')} aria-hidden="true">
      <span className="rd-logo-remi">Remi</span>
      <span className="rd-logo-doku">
        {LETTERS.map(([letter, color]) => (
          <span key={letter} className={`rd-logo-fitxa ${color}`}>
            {letter}
          </span>
        ))}
      </span>
    </span>
  );
}
