/**
 * L'avatar del jugador: la seva inicial. A la partida porta la roda de
 * configuració enganxada a la vora (`config`), perquè tocar el jugador obre
 * el menú amb la configuració de la partida. A l'inici, al perfil i a la
 * configuració va sense: allà la roda és un botó propi.
 */
export function PlayerAvatar({ name, className, config = true }: { name: string; className?: string; config?: boolean }) {
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  return (
    <span className={['player-color', config && 'amb-config', className].filter(Boolean).join(' ')} aria-hidden="true">
      {initial}
    </span>
  );
}
