import { useId } from 'react';
import { isFinished, needsPlacement, PLACEMENT_ROUNDS, standings, tierName, YOU, yourTable, type LeagueState } from '../lliga/league';
import { leaguePoints, ordinal } from '../ui/format';
import './LeagueBanner.css';

function WorldCup() {
  const id = useId();
  const gold = `url(#${id}-gold)`;
  return (
    <svg className="league-trophy" viewBox="0 0 160 148" aria-hidden="true">
      <defs>
        <linearGradient id={id + '-gold'}>
          <stop stopColor="#ad631f" /><stop offset=".27" stopColor="#fff5a8" />
          <stop offset=".6" stopColor="#ffc757" /><stop offset=".85" stopColor="#cc8123" />
          <stop offset="1" stopColor="#ffde7b" />
        </linearGradient>
        <radialGradient id={id + '-sea'} cx=".3" cy=".2" r=".83">
          <stop stopColor="#80faec" /><stop offset=".6" stopColor="#1286a9" /><stop offset="1" stopColor="#112956" />
        </radialGradient>
      </defs>
      <circle cx="80" cy="73" r="60" fill="none" stroke="#ffe59a" strokeOpacity=".36" />
      {[1, -1].map(side => (
        <g key={side} transform={`translate(80 0) scale(${side} 1)`} fill={gold}>
          <path d="M29 117Q59 99 60 65Q65 100 29 117M55 92Q72 74 71 65Q56 74 55 92M48 102Q66 97 70 85Q54 89 48 102M38 112Q60 111 64 102Q49 102 38 112M31 118Q48 126 55 117Q43 113 31 118" />
          <path d="M34 61H51Q54 84 21 91" stroke={gold} fill="none" strokeWidth="5" />
          <path d="M49 22L51 29L58 31L51 33L49 40L47 33L40 31L47 29Z" />
        </g>
      ))}
      <circle cx="80" cy="51" r="34" fill={`url(#${id}-sea)`} stroke={gold} strokeWidth="3" />
      <path d="M82 21L76 30L80 34L88 29L96 33L90 39L81 38L76 44L85 47L95 45L103 51L108 42L111 51L107 63L101 59L96 67L90 75L83 74L81 62L69 59L68 50L74 44L70 37L74 32L65 29L69 23ZM50 42L61 45L62 51L54 55L59 61L67 65L64 73Q47 61 50 42" fill={gold} />
      <path d="M43 69Q51 95 73 97L70 109L59 114H101L90 109L87 97Q109 95 117 69Q80 82 43 69" fill={gold} />
      <path d="M44 69Q80 80 116 69M63 113H97" fill="none" stroke="#fff3ac" strokeWidth="3" />
      <path d="M56 116H104L110 129H50Z" fill="#19273f" stroke={gold} strokeWidth="3" />
      <path d="M80 77L83 83L90 84L85 89L86 95L80 92L74 95L75 89L70 84L77 83Z" fill="#884410" />
      <path d="M63 117L65 123L71 125L65 127L63 133L61 127L55 125L61 123Z" fill="#fff9cd" />
    </svg>
  );
}

interface Props {
  league: LeagueState;
  saved: boolean;
  onOpen(): void;
  onPlay?(): void;
}

export function LeagueBanner({ league, saved, onOpen, onPlay }: Props) {
  const { career, season } = league;
  const active = season && !isFinished(season) ? season : null;
  const calibrating = needsPlacement(league);
  const completed = career.placement?.results.length ?? 0;
  const rows = active?.played ? standings(active) : [];
  const rank = rows.findIndex(row => row.id === YOU);
  const play = onPlay && (active || (calibrating && career.placement));
  const action = active ? `${saved ? 'Continua' : 'Juga'} la jornada ${active.played + 1}`
    : calibrating ? (career.placement ? 'Continua el calibratge' : 'Entra a la Lliga') : 'Prepara la temporada';
  return (
    <button type="button" className="league-banner" aria-label={onPlay ? action : 'Lliga'} onClick={play ? onPlay : onOpen}>
      <WorldCup />
      <span className="league-copy">
        <span className="league-kicker">Lliga · Del poble al món</span>
        {calibrating ? <strong>Seràs el millor del món?</strong> :
          <strong className="mode-lliga-nom">{active?.name ?? tierName(career.tier, career.home)}</strong>}
        <span className="mode-estat">
          {active ? `Jornada ${active.played + 1}/${active.config.rounds}`
            : calibrating ? (career.placement ? `Calibratge · ${completed}/${PLACEMENT_ROUNDS}` : '7 lligues · 21 divisions')
            : 'Proper repte · nova temporada'}
          {rank >= 0 && ` · ${ordinal(rank + 1)} de ${rows.length} · ${leaguePoints(rows[rank].points)} pts`}
        </span>
        {onPlay && active && <span className="league-opponents">Rivals · {yourTable(active).map(r => r.name).join(' · ')}</span>}
        <span className="league-action">{onPlay ? action : active ? 'Ves a la jornada' : action} <span aria-hidden="true">→</span></span>
      </span>
    </button>
  );
}
