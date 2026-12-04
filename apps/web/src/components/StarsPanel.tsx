import { STAR_BADGES, badgesOf, type StarState } from '../tv/stars';

/**
 * L'indicador d'estrelles: les guanyades fent jeroglífics a la TV, la ratxa
 * de perfectes, el rècord i les insígnies (vegeu `tv/stars.ts`).
 */
export function StarsPanel({ stars }: { stars: StarState }) {
  const badges = badgesOf(stars);
  return (
    <div className="tv-estrelles" role="status" aria-label={`${stars.stars} estrelles`}>
      <span>
        <span aria-hidden="true">⭐</span> <strong>{stars.stars}</strong> {stars.stars === 1 ? 'estrella' : 'estrelles'}
      </span>
      <span className="muted small">
        {stars.perfect} {stars.perfect === 1 ? 'perfecte' : 'perfectes'} de {stars.puzzles}
      </span>
      <span className="muted small">
        Ratxa: {stars.streak} · rècord: {stars.bestStreak}
      </span>
      {badges.length > 0 && (
        <span className="tv-insignies" aria-label={`Insígnies: ${badges.join(', ')} perfectes`}>
          {badges.map((count) => (
            <span key={count} title={`${count} jeroglífics perfectes`}>
              {count >= STAR_BADGES[2] ? '🏆' : count >= STAR_BADGES[1] ? '🥇' : '🏅'}
              {count}
            </span>
          ))}
        </span>
      )}
      <span className="muted small">
        Les estrelles només es guanyen fent els jeroglífics que surten a les revisions de la TV: 3 sense pistes, 2
        amb una pista i 1 amb les dues.
      </span>
    </div>
  );
}
