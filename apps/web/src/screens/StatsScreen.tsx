import { DrivePanel } from '../cloud/Drive';
import { LeagueBanner } from '../components/LeagueBanner';
import { DIFFICULTIES, STARTING_RATING, adaptiveLevelLabel, difficultyByRating, type GameRecord } from '@remigi/core';
import { useCloudContext } from '../cloud/useCloud';
import { useEffect, useState } from 'react';
import { CloseButton, useEscapeToClose } from '../components/CloseButton';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { SettingsIcon, TvIcon } from '../components/icons';
import type { ProfileHandle } from '../state/useProfile';
import { MODE_NAMES, loadGameLog, type LoggedGame } from '../state/gameLog';
import { safeStorage } from '../musica/useMusicPrefs';
import { suggestTv } from '../tv/accuracy';
import { loadArchive } from '../tv/archive';
import { loadStars } from '../tv/stars';
import { StarsPanel } from '../components/StarsPanel';

import { Comparison, PlayerJourney } from '../components/PlayerJourney';
import type { Journey } from '../state/playerReport';

interface Props extends Pick<Journey, 'today' | 'daily' | 'league' | 'challenge'> {
  onOpenLeague(): void;
  onPlayLeague(): void;
  hasSavedLeague: boolean;
  handle: ProfileHandle;
  /** Tornar on s'era (la partida o la pantalla d'inici). */
  onBack(): void;
  /** Nom del botó de tancar (on es torna). */
  backLabel?: string;
  /** Obre la partida gravada `id` a la Remigi TV. */
  onWatchTv?(id: string): void;
  /** Obre la configuració general (la roda de dalt). */
  onSettings?(): void;
}

export function StatsScreen({
  handle,
  today, daily, league, challenge, onOpenLeague, onPlayLeague, hasSavedLeague,
  onBack,
  backLabel = 'Tanca i torna a la partida',
  onWatchTv,
  onSettings,
}: Props) {
  useEscapeToClose(onBack);
  useEffect(() => { window.scrollTo(0, 0); }, []);
  /* Totes les partides acabades (de tots els modes) i les que encara són a l'arxiu de la TV. */
  const [log] = useState(() => loadGameLog(safeStorage()));
  const [archive] = useState(() => loadArchive(safeStorage()));
  const recorded = new Set(archive.map((entry) => entry.id));
  const reviewed = new Set(archive.filter((entry) => entry.reviewed !== undefined).map((entry) => entry.id));
  const [stars] = useState(() => loadStars(safeStorage()));
  const cloud = useCloudContext();
  const profile = handle.profile;
  const [name, setName] = useState(profile?.name ?? '');
  if (!profile) return <p className="muted">Encara no hi ha cap perfil.</p>;

  const calibrating = profile.adaptiveCalibrating === true;
  const winRate = profile.gamesPlayed
    ? Math.round((100 * profile.wins) / profile.gamesPlayed)
    : null;

  return (
    <section className="card player-profile">
      <div className="franja-fitxes" aria-hidden="true" />
      <div className="row stats-header">
        <div className="stats-titol">
          <PlayerAvatar name={profile.name} config={false} />
          <h2>Perfil de {profile.name}</h2>
        </div>
        <div className="row stats-cap-botons">
          {onSettings && (
            <button type="button" className="secondary boto-rodo" onClick={onSettings} aria-label="Configuració" title="Configuració">
              <SettingsIcon />
            </button>
          )}
          <CloseButton onClose={onBack} label={backLabel} />
        </div>
      </div>
      {league && <LeagueBanner league={league} saved={hasSavedLeague} onOpen={onOpenLeague} onPlay={onPlayLeague} />}
      <div className="journey-actions">
        {league?.season && <button type="button" className="secondary" onClick={onOpenLeague}>Classificació de la Lliga</button>}
        <button type="button" className="secondary" onClick={() => document.getElementById('profile-remigi')?.scrollIntoView()}>
          Historial del Remigi ↓
        </button>
      </div>
      <DrivePanel />
      <details className="stats-edita">
        <summary>Edita el perfil</summary>
        <form className="cfg-nom-camp" onSubmit={event => {
          event.preventDefault();
          void handle.setName(name.trim());
        }}>
          <input aria-label="El teu nom" value={name} maxLength={24} onChange={event => setName(event.target.value)} />
          <button type="submit" disabled={!name.trim() || name.trim() === profile.name}>Desa</button>
        </form>
        {cloud?.user && (
          <button type="button" className="secondary" onClick={() => {
            if (window.confirm('Vols sortir del compte de Google? Les dades d’aquest aparell es conservaran.')) cloud.signOut();
          }}>Surt del compte de Google</button>
        )}
      </details>
      <PlayerJourney profile={profile} today={today} daily={daily} league={league} challenge={challenge} stars={stars} />
      <h3 id="profile-remigi">Remigi · Joc lliure</h3>
      <dl className="stats">
        <div className="stat-habilitat">
          <dt>
            <span aria-hidden="true">📈</span> Nivell
          </dt>
          <dd className={calibrating ? 'stat-text' : undefined}>
            {calibrating ? 'Calibrant…' : adaptiveLevelLabel(profile)}
          </dd>
          {!calibrating && <small className="muted">Habilitat {profile.rating}</small>}
        </div>
        <div className="stat-partides">
          <dt>
            <span aria-hidden="true">🎲</span> Partides
          </dt>
          <dd>{profile.gamesPlayed}</dd>
        </div>
        <div className="stat-victories">
          <dt>
            <span aria-hidden="true">🏆</span> Victòries
          </dt>
          <dd>{profile.wins}</dd>
        </div>
        <div className="stat-percentatge">
          <dt>
            <span aria-hidden="true">🎯</span> Percentatge
          </dt>
          <dd>{winRate === null ? '—' : `${winRate}%`}</dd>
        </div>
      </dl>

      <Comparison label="Victòries en joc lliure (%)" values={[...profile.history].reverse().map(r => r.won ? 100 : 0)} />
      {!calibrating && profile.history.length > 1 && <RatingChart history={profile.history} />}

      {/* Les estrelles dels jeroglífics de la Remigi TV, amb el rècord de ratxa i les insígnies. */}
      <h3>Remigi TV</h3>
      <StarsPanel stars={stars} />

      {profile.history.length === 0 && log.length === 0 ? (
        <p className="notice">
          Encara no hi ha partides de Remigi a l’historial. Quan en juguis, aquí veuràs com evoluciona
          la teva habilitat i contra quins rivals has jugat.
        </p>
      ) : (
        <>
          {calibrating && (
            <p className="notice">
              Encara estem buscant el teu nivell. El número d’habilitat apareixerà quan
              acabi la calibració.
            </p>
          )}
          <HistoryList
            history={profile.history}
            log={log}
            showRating={!calibrating}
            canWatch={(id) => recorded.has(id)}
            isReviewed={(id) => reviewed.has(id)}
            onWatchTv={onWatchTv}
          />
        </>
      )}

      <div className="stats-tanca-final">
        <CloseButton onClose={onBack} label="Tanca" />
      </div>
    </section>
  );
}

/* ---------- Evolució de l'habilitat ---------- */

const W = 600;
const H = 190;
const PAD = { top: 18, right: 46, bottom: 26, left: 44 };

/**
 * Una sola sèrie (l'habilitat després de cada partida), així que no cal
 * llegenda: el títol ja diu què s'hi ensenya. La línia de referència marca amb
 * quina habilitat es va començar, que és el que dona sentit a la pujada o la
 * baixada. Els detalls de cada punt es llegeixen a sota en passar-hi per sobre
 * (o amb el tabulador), i l'historial complet fa de versió en text.
 */
function RatingChart({ history }: { history: GameRecord[] }) {
  const [hovered, setHovered] = useState<number | null>(null);

  // Amb una sola partida no hi ha cap línia a dibuixar: el número ja ho diu tot.
  if (history.length < 2) return null;

  const ratings = history.map((record) => record.ratingAfter);
  const values = [STARTING_RATING, ...ratings];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const margin = Math.max(20, (max - min) * 0.2);
  const lo = min - margin;
  const hi = max + margin;

  const x = (index: number) =>
    PAD.left + (index / (history.length - 1)) * (W - PAD.left - PAD.right);
  const y = (value: number) =>
    PAD.top + (1 - (value - lo) / (hi - lo)) * (H - PAD.top - PAD.bottom);

  const path = ratings.map((rating, i) => `${i ? 'L' : 'M'}${x(i)} ${y(rating)}`).join(' ');
  const last = ratings.length - 1;
  const area = `${path} L${x(last)} ${H - PAD.bottom} L${x(0)} ${H - PAD.bottom} Z`;
  const active = hovered ?? last;
  const step = (W - PAD.left - PAD.right) / Math.max(1, history.length - 1);

  return (
    <figure className="chart">
      <figcaption>Evolució de la teva habilitat</figcaption>
      <p className="muted small">Últimes {history.length} partides desades · Màxim {Math.max(...ratings)}</p>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Habilitat després de cada partida">
        {/* Referència: amb quina habilitat es va començar. */}
        <line className="chart-baseline" x1={PAD.left} x2={W - PAD.right} y1={y(STARTING_RATING)} y2={y(STARTING_RATING)} />
        <text className="chart-axis" x={PAD.left - 6} y={y(STARTING_RATING)} textAnchor="end" dominantBaseline="middle">
          {STARTING_RATING}
        </text>

        <path className="chart-area" d={area} />
        <path className="chart-line" d={path} />

        {/* Punt final amb etiqueta directa: el valor d'ara. */}
        <circle className="chart-ring" cx={x(last)} cy={y(ratings[last])} r={6} />
        <circle className="chart-dot" cx={x(last)} cy={y(ratings[last])} r={4} />
        <text className="chart-value" x={x(last) + 10} y={y(ratings[last])} dominantBaseline="middle">
          {ratings[last]}
        </text>

        {active !== last && (
          <>
            <circle className="chart-ring" cx={x(active)} cy={y(ratings[active])} r={6} />
            <circle className="chart-dot" cx={x(active)} cy={y(ratings[active])} r={4} />
          </>
        )}

        {/* Zones de contacte més amples que els punts, i accessibles amb teclat. */}
        {history.map((record, i) => (
          <rect
            key={i}
            x={i === 0 ? x(0) : x(i) - step / 2}
            y={PAD.top}
            width={i === 0 || i === last ? step / 2 : step}
            height={H - PAD.top - PAD.bottom}
            fill="transparent"
            tabIndex={0}
            role="button"
            aria-label={describeRecord(record, i)}
            onClick={() => setHovered(i)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setHovered(i); }
            }}
            onMouseEnter={() => setHovered(i)}
            onMouseLeave={() => setHovered(null)}
            onFocus={() => setHovered(i)}
            onBlur={() => setHovered(null)}
          />
        ))}

        <text className="chart-axis" x={PAD.left} y={H - 8}>
          partida 1
        </text>
        <text className="chart-axis" x={W - PAD.right} y={H - 8} textAnchor="end">
          partida {history.length}
        </text>
      </svg>
      <p className="chart-readout">{describeRecord(history[active], active)}</p>
    </figure>
  );
}

function describeRecord(record: GameRecord, index: number, showRating = true): string {
  const rivals = record.opponents.map((key, i) => {
                const rating = record.opponentRatings?.[i];
                return rating === undefined ? DIFFICULTIES[key].label : `${difficultyByRating(rating).label} (${rating})`;
              }).join(', ');
  const base = `Partida ${index + 1} · ${record.won ? 'guanyada' : 'perduda'} contra ${rivals}`;
  return showRating ? `${base} · habilitat ${record.ratingAfter}` : base;
}

/* ---------- Historial ---------- */

function rivalsOf(record: GameRecord): string {
  return record.opponents
    .map((key, i) => {
      const rating = record.opponentRatings?.[i];
      return rating === undefined ? DIFFICULTIES[key].label : `${difficultyByRating(rating).label} (${rating})`;
    })
    .join(', ');
}

/**
 * L'historial: totes les partides acabades de l'aparell (de qualsevol mode,
 * amb el tipus i la precisió; vegeu `state/gameLog.ts`) i, a sota, les
 * partides lliures del perfil d'abans que existís aquest registre. Amb
 * prou errades, el botó per mirar-la comentada a la Remigi TV.
 */
function HistoryList({
  history,
  log,
  showRating,
  canWatch,
  isReviewed,
  onWatchTv,
}: {
  history: GameRecord[];
  log: LoggedGame[];
  showRating: boolean;
  canWatch(id: string): boolean;
  isReviewed(id: string): boolean;
  onWatchTv?(id: string): void;
}) {
  const [filter, setFilter] = useState('all');
  const games = log.filter(g => filter === 'all' || filter === g.mode);
  const accuracies = games.flatMap(g => typeof g.accuracy === 'number' && g.accuracy >= 0 && g.accuracy <= 100 ? [g.accuracy] : []);
  const oldest = log.length > 0 ? Math.min(...log.map((game) => game.at)) : Infinity;
  const legacy = [...history].reverse().filter((record) => {
    if (filter !== 'all' && filter !== 'lliure') return false;
    const at = new Date(record.date).getTime();
    return !Number.isFinite(at) || at < oldest - 60_000;
  });
  return (
    <>
      <div className="journey-top">
        <h3 className="history-title">Historial</h3>
        <select aria-label="Filtra les partides" value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="all">Totes les partides</option>
          {Object.entries(MODE_NAMES).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
        </select>
      </div>
      {games.length + legacy.length === 0 && <p className="muted">Cap partida desada en aquesta modalitat.</p>}
      <Comparison label="Precisió (%)" values={accuracies} />
      <ul className="history">
        {games.map((game) => (
          <li key={game.id} className={game.won ? 'partida-guanyada' : 'partida-perduda'}>
            <span className={game.won ? 'result-won' : 'result-lost'}>{game.won ? 'Guanyada' : 'Perduda'}</span>
            <span className="history-mode">{MODE_NAMES[game.mode]}</span>
            <span className="muted history-rivals">{game.rivals.join(', ')}</span>
            <span className="muted history-date">{formatDate(new Date(game.at).toISOString())}</span>
            <span
              className="history-precisio"
              title={
                game.accuracy === undefined
                  ? 'Precisió pendent de calcular'
                  : `${game.errors ?? 0} errades en ${game.decisions ?? 0} torns amb jugada`
              }
            >
              {game.accuracy === undefined ? '🎯 —' : `🎯 ${game.accuracy}%`}
            </span>
            {showRating && game.mode === 'lliure' && game.rating !== undefined && (
              <span className="history-rating">{game.rating}</span>
            )}
            {isReviewed(game.id) && (
              <span className="partida-revisada" title="Ja n’has mirat la revisió a la Remigi TV">
                ✓ Revisada
              </span>
            )}
            {onWatchTv && suggestTv(game.accuracy) && canWatch(game.id) && (
              <button type="button" className="secondary history-tv tv-revisio" onClick={() => onWatchTv(game.id)}>
                <TvIcon /> {isReviewed(game.id) ? 'Torna-la a mirar' : 'Mira-la a la Remigi TV'}
              </button>
            )}
          </li>
        ))}
        {legacy.map((record, i) => (
          <li key={`perfil-${legacy.length - i}`} className={record.won ? 'partida-guanyada' : 'partida-perduda'}>
            <span className={record.won ? 'result-won' : 'result-lost'}>
              {record.won ? 'Guanyada' : 'Perduda'}
            </span>
            <span className="history-mode">{MODE_NAMES.lliure}</span>
            <span className="muted history-rivals">{rivalsOf(record)}</span>
            <span className="muted history-date">{formatDate(record.date)}</span>
            {showRating && <span className="history-rating">{record.ratingAfter}</span>}
          </li>
        ))}
      </ul>
    </>
  );
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('ca-ES', { day: 'numeric', month: 'short' });
}
