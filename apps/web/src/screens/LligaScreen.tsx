import { DIFFICULTIES } from '@remigi/core';
import { useEffect, useState } from 'react';
import { PinIcon, SettingsIcon } from '../components/icons';
import { botPersona } from '../game/bots';
import { isWorldChampion, markCelebrated, wasCelebrated } from '../lliga/champion';
import {
  GROUPS,
  LEAGUE_LEVELS,
  PLAYER_OPTIONS,
  RIVAL_SPREAD,
  TOP_TIER,
  YOU,
  difficultyForRating,
  isFinished,
  levelName,
  movementText,
  normalizeConfig,
  placeOf,
  rivalById,
  standings,
  tablePoints,
  tierGroup,
  tierLevel,
  tierName,
  tierRating,
  estimatedTier,
  needsPlacement,
  placementRating,
  PLACEMENT_ROUNDS,
  yourTable,
  zoneOf,
  zoneSize,
  type LeagueConfig,
  type LeagueLegs,
  type LeagueSeason,
  type LeagueState,
  type Movement,
  type SeasonRecord,
  type TableRivals,
} from '../lliga/league';
import { LocationDialog } from '../lliga/LocationDialog';
import type { LeagueHome } from '../lliga/localitats';
import { leaguePoints, ordinal, signed } from '../ui/format';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { ChampionCelebration } from './ChampionCelebration';

interface Props {
  state: LeagueState;
  playerName: string;
  /** Hi ha la jornada a mitges (per dir «continua»). */
  hasSavedGame: boolean;
  /** La localitat que el jugador té a la lliga d'escacs d'El Tauler, si n'hi ha. */
  elTaulerHome: LeagueHome | null;
  onStartSeason(config: LeagueConfig, local?: boolean): void;
  onPlayRound(): void;
  onAbandonSeason(): void;
  /** Desa on jugues (`null`: «Ara no»). */
  onSetHome(home: LeagueHome | null): void;
  onHome(): void;
  /** El perfil, amb la configuració (mode clar o fosc, temps per torn, fitxes). */
  onProfile(): void;
  /** Obre la configuració general (la roda). */
  onSettings?(): void;
}

/** Rival (força) en paraules: «Fàcil · 1010». */
function strengthLabel(rating: number): string {
  return `${DIFFICULTIES[difficultyForRating(rating)].label} · ${rating}`;
}

export function LligaScreen({
  state,
  playerName,
  hasSavedGame,
  elTaulerHome,
  onStartSeason,
  onPlayRound,
  onAbandonSeason,
  onSetHome,
  onHome,
  onProfile,
  onSettings,
}: Props) {
  const { career, season } = state;
  const [config, setConfig] = useState<LeagueConfig>(career.config);
  const [locationOpen, setLocationOpen] = useState(!career.home && !career.homeAsked);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  // La celebració del títol mundial: s'obre sola un cop i es pot tornar a veure.
  const [celebrating, setCelebrating] = useState<SeasonRecord | null>(null);
  const running = season !== null && !isFinished(season);
  const finished = season !== null && isFinished(season);
  const [local, setLocal] = useState(false);
  useEffect(() => { window.scrollTo(0, 0); }, [local, locationOpen, running]);
  const calibrating = needsPlacement(state);
  const results = career.placement?.results ?? [];
  const next = calibrating ? 0 : career.tier;
  const tier = running && season ? season.tier : next;
  const title = local ? tierName(0, career.home) : calibrating ? 'Calibratge de la Lliga'
    : running && season ? season.name : tierName(next, career.home);
  const lastRecord = career.seasons[0];
  const wonWorld = finished && isWorldChampion(lastRecord) ? lastRecord : null;

  // Acabada la temporada amb el títol de la Mundial A: confeti i diploma, un sol cop per títol.
  const wonAt = wonWorld?.finishedAt;
  useEffect(() => {
    if (!wonWorld) return;
    let storage: Storage | null = null;
    try {
      storage = window.localStorage;
    } catch {
      storage = null;
    }
    if (wasCelebrated(wonWorld, storage)) return;
    markCelebrated(wonWorld, storage);
    setCelebrating(wonWorld);
    // Només canvia quan hi ha un títol nou.
  }, [wonAt]);

  return (
    <section className="card pantalla-mode lliga">
      <div className="franja-fitxes" aria-hidden="true" />
      <div className="row mode-cap">
        <h2>{title}</h2>
        <div className="row mode-cap-accions">
          <button type="button" className="secondary mode-perfil" onClick={onProfile} aria-label="El teu perfil i l’historial">
            <PlayerAvatar name={playerName} config={false} />
            <span>Perfil</span>
          </button>
          {onSettings && (
            <button type="button" className="secondary boto-rodo" onClick={onSettings} aria-label="Configuració" title="Configuració">
              <SettingsIcon />
            </button>
          )}
          <button type="button" className="secondary" onClick={onHome}>
            ← Inici
          </button>
        </div>
      </div>

      {calibrating && !local && (
        <div className="league-entry">
          <h3>Descobreix el teu nivell</h3>
          <p className="lliga-colocacio">
            Juga tres partides contra dos rivals que s’adapten als resultats.
            Començaràs una lliga per sota del teu nivell, com a mínim a la divisió C local.
          </p>
          <ol className="league-steps">
            {Array.from({ length: PLACEMENT_ROUNDS }, (_, i) => (
              <li key={i} aria-current={i === results.length ? 'step' : undefined}>
                Partida {i + 1}
                <strong>{i < results.length ? leaguePoints(results[i]) + ' / 2' : i === results.length ? 'Ara' : '—'}</strong>
              </li>
            ))}
          </ol>
          <p className="small">Rivals de la partida següent · {strengthLabel(placementRating(results))}</p>
          <button type="button" onClick={onPlayRound}>
            {hasSavedGame ? 'Continua' : 'Juga'} el calibratge {results.length + 1}/{PLACEMENT_ROUNDS}
          </button>
          <button type="button" className="secondary" onClick={() => setLocal(true)}>
            Comença des de zero a la lliga local
          </button>
        </div>
      )}
      {!calibrating && career.placement && !local && (
        <div className="league-entry">
          <h3>Calibratge complet</h3>
          <p>Nivell estimat · {tierName(estimatedTier(results), career.home)}</p>
          <p>Començaràs a la <strong>{tierName(next, career.home)}</strong>.</p>
        </div>
      )}
      {running && season && !local && (
        <RoundCard season={season} home={career.home} hasSavedGame={hasSavedGame} onPlay={onPlayRound} />
      )}
      {finished && season && !local && (
        <SeasonReview
          season={season}
          state={state}
          playerName={playerName}
          onCelebrate={wonWorld ? () => setCelebrating(wonWorld) : undefined}
        />
      )}

      {!calibrating && !local && (running || next > 0) && (
        <button type="button" className="secondary" onClick={() => setLocal(true)}>
          Torna a començar a la lliga local
        </button>
      )}
      {(local || (!running && !calibrating)) && (
        <>
          {local && (
            <div className="league-entry">
              <strong>Comença a la {tierName(0, career.home)}</strong>
              {running && <p>En confirmar, perdràs la temporada en curs i la partida a mitges. Conservaràs el palmarès.</p>}
              {calibrating && career.placement && <p>En confirmar, deixaràs el calibratge a mitges.</p>}
              <button type="button" className="secondary" onClick={() => setLocal(false)}>Cancel·la</button>
            </div>
          )}
          <SeasonSetup
            config={config}
            onChange={setConfig}
            nextName={tierName(local ? 0 : next, career.home)}
            onStart={() => {
              onStartSeason(config, local);
              setLocal(false);
              setConfirmAbandon(false);
            }}
            restart={local && (running || !calibrating || !!career.placement)}
            finished={finished && !local}
          />
        </>
      )}

      <Ladder
        tier={calibrating && !local ? null : local ? 0 : tier}
        best={career.bestTier}
        start={Math.min(tier, ...career.seasons.map((record) => record.tier))}
        home={career.home}
      />
      <p className="muted small escala-nota">
        Cada lliga té tres divisions. Es puja d’una en una: de la <strong>Divisió C</strong> a la{' '}
        <strong>B</strong>, de la B a la <strong>A</strong>, i de la A a la C de la lliga següent.
        Pugen els primers i baixen els últims (una quarta part de la lliga).
      </p>

      {/*
        * On jugues i, a sota, el nivell dels rivals: en una sola fila el text
        * del nivell quedava tallat al mòbil («Rivals d’aquesta lliga: Mit…»).
        */}
      <div className="lliga-ubicacio">
        <button type="button" className="link" onClick={() => setLocationOpen(true)}>
          <PinIcon />
          {career.home
            ? [career.home.municipi, career.home.comarca].filter(Boolean).join(' · ')
            : 'Tria on jugues'}
        </button>
        {(!calibrating || local) && <p className="muted small lliga-nivell-rivals">
          Rivals d’aquesta lliga: <strong>{strengthLabel(tierRating(local ? 0 : tier))}</strong> (±{RIVAL_SPREAD})
        </p>}
      </div>

      {running && season && !local && (
        <>
          <StandingsTable season={season} home={career.home} playerName={playerName} />
          <YourRounds season={season} />
          <div className="row">
            {confirmAbandon ? (
              <>
                <span className="muted small">La temporada no comptarà per a res.</span>
                <button type="button" className="secondary" onClick={onAbandonSeason}>
                  Sí, abandona-la
                </button>
                <button type="button" className="secondary" onClick={() => setConfirmAbandon(false)}>
                  No
                </button>
              </>
            ) : (
              <button type="button" className="secondary" onClick={() => setConfirmAbandon(true)}>
                Abandona la temporada
              </button>
            )}
          </div>
        </>
      )}

      {career.seasons.length > 0 && (
        <details className="lliga-palmares">
          <summary>Palmarès ({career.seasons.length} {career.seasons.length === 1 ? 'temporada' : 'temporades'})</summary>
          <ul>
            {career.seasons.slice(0, 10).map((record) => (
              <li key={record.finishedAt} className={`moviment-${record.movement}`}>
                <span>{record.name}</span>
                {isWorldChampion(record) && (
                  <button type="button" className="secondary lliga-palmares-diploma" onClick={() => setCelebrating(record)}>
                    Diploma
                  </button>
                )}
                <span className="lliga-palmares-pos">
                  {ordinal(record.rank)} de {record.players}{' '}
                  <span aria-hidden="true">
                    {record.movement === 'up' ? '↑' : record.movement === 'down' ? '↓' : record.movement === 'champion' ? '🏆' : '='}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}


      {celebrating && (
        <ChampionCelebration
          record={celebrating}
          playerName={playerName}
          home={career.home}
          onClose={() => setCelebrating(null)}
        />
      )}

      {locationOpen && (
        <LocationDialog
          initial={career.home ?? elTaulerHome}
          fromElTauler={!career.home && elTaulerHome !== null}
          onSave={(home) => {
            onSetHome(home);
            setLocationOpen(false);
          }}
          onSkip={() => {
            if (!career.home) onSetHome(null);
            setLocationOpen(false);
          }}
        />
      )}
    </section>
  );
}

/**
 * L'escalada, en vertical i com una escala de debò: la mundial a dalt de tot i
 * la local a baix. Cada fila porta el nom sencer de la lliga i les seves tres
 * divisions en l'ordre en què es juguen, C → B → A, cadascuna amb la força dels
 * rivals. Els graons fets en verd, l'actual en el color de la lliga i el millor
 * que s'ha arribat amb vora daurada. Durant el calibratge encara no hi ha graó
 * actual. Els graons per sota del primer jugat (`start`) no es pinten com a fets.
 */
function Ladder({ tier, best, start, home }: { tier: number | null; best: number; start: number; home: LeagueHome | null }) {
  return (
    <ol
      className="escala"
      aria-label={tier === null ? 'Les set lligues i les seves divisions' : `L’escalada de lligues: ets a la ${tierName(tier, home)}. Es puja de la C a la B, de la B a la A i de la A a la C de la lliga següent.`}
    >
      {LEAGUE_LEVELS.map((level, index) => ({ level, index }))
        .reverse()
        .map(({ level, index }) => (
        <li key={level.id} className={tier !== null && tierLevel(tier) === index ? 'escala-nivell actual' : 'escala-nivell'}>
          <span className="escala-num" aria-hidden="true">
            {index + 1}
          </span>
          <span className="escala-nom">{levelName(index, home)}</span>
          <span className="escala-graons">
            {GROUPS.map((group, g) => {
              const step = index * 3 + g;
              const classes = ['escala-grao'];
              if (tier !== null && step < tier && step >= start) classes.push('fet');
              if (step === tier) classes.push('actual');
              if (tier !== null && step === best && best > tier) classes.push('millor');
              return (
                <span
                  key={group}
                  className={classes.join(' ')}
                  aria-current={step === tier ? 'step' : undefined}
                  title={`Divisió ${group}: rivals de ${tierRating(step)}`}
                >
                  <strong>{group}</strong>
                  <small>{tierRating(step)}</small>
                </span>
              );
            })}
          </span>
        </li>
      ))}
    </ol>
  );
}

function SeasonSetup({
  config,
  onChange,
  nextName,
  restart,
  onStart,
  finished,
}: {
  config: LeagueConfig;
  onChange(config: LeagueConfig): void;
  nextName: string;
  restart: boolean;
  onStart(): void;
  finished: boolean;
}) {
  return (
    <div className="lliga-config">
      <h3>{finished ? 'La temporada següent' : 'Nova temporada'}</h3>
      <p className="muted small">
        Jugaràs a la <strong>{nextName}</strong>. A cada jornada jugues una partida amb els rivals que et
        toquen; la resta de taules es juguen alhora. Cada partida és un enfrontament contra cada rival de
        la taula: 1 punt per cada un que acabi per sota teu.
      </p>
      <fieldset className="tria">
        <legend>Rivals per partida</legend>
        {([2, 3] as TableRivals[]).map((opponents) => (
          <button
            key={opponents}
            type="button"
            className={config.opponents === opponents ? '' : 'secondary'}
            aria-pressed={config.opponents === opponents}
            onClick={() => onChange(normalizeConfig({ ...config, opponents }))}
          >
            {opponents}
          </button>
        ))}
      </fieldset>
      <fieldset className="tria">
        <legend>Jugadors a la lliga</legend>
        {PLAYER_OPTIONS[config.opponents].map((players) => (
          <button
            key={players}
            type="button"
            className={config.players === players ? '' : 'secondary'}
            aria-pressed={config.players === players}
            onClick={() => onChange(normalizeConfig({ ...config, players }))}
          >
            {players}
          </button>
        ))}
      </fieldset>
      <fieldset className="tria tria-voltes">
        <legend>Voltes</legend>
        {([1, 2] as LeagueLegs[]).map((legs) => (
          <button
            key={legs}
            type="button"
            className={config.legs === legs ? '' : 'secondary'}
            aria-pressed={config.legs === legs}
            onClick={() => onChange(normalizeConfig({ ...config, legs }))}
          >
            {legs === 1 ? 'Una volta' : 'Anada i tornada'}
          </button>
        ))}
      </fieldset>
      <p className="muted small lliga-jornades">
        Seran <strong>{config.rounds} jornades</strong>: les que calen per trobar-te amb tots els rivals
        {config.legs === 2 ? ' dos cops (anada i tornada)' : ''}. Pugen els {zoneSize(config.players)}{' '}
        primers i baixen els {zoneSize(config.players)} últims.
      </p>
      <div className="row">
        <button type="button" onClick={onStart}>
          {restart ? 'Confirma l’inici a la lliga local' : 'Comença la temporada'}
        </button>
      </div>
    </div>
  );
}

function Avatar({ name, you }: { name: string; you?: boolean }) {
  const persona = you ? null : botPersona(name);
  return (
    <span
      className="player-color lliga-avatar"
      aria-hidden="true"
      style={persona ? { background: `linear-gradient(135deg, ${persona.colors[0]}, ${persona.colors[1]})` } : undefined}
    >
      {persona ? persona.emoji : name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}

function RoundCard({
  season,
  home,
  hasSavedGame,
  onPlay,
}: {
  season: LeagueSeason;
  home: LeagueHome | null;
  hasSavedGame: boolean;
  onPlay(): void;
}) {
  const rivals = yourTable(season);
  const round = season.played + 1;
  return (
    <div className="lliga-jornada">
      <p className="lliga-jornada-cap">
        <span className="lliga-jornada-num">
          Jornada {round}
          <small>/{season.config.rounds}</small>
        </span>
        <span className="muted small">Els teus rivals</span>
      </p>
      <ul className="lliga-rivals">
        {rivals.map((rival) => (
          <li key={rival.id}>
            <Avatar name={rival.name} />
            <span>
              <strong>{rival.name}</strong>
              <span className="muted small">
                {placeOf(season, rival.id, home) ? `${placeOf(season, rival.id, home)} · ` : ''}
                {strengthLabel(rival.rating)}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onPlay}>
        {hasSavedGame ? 'Continua' : 'Juga'} la jornada {round}
      </button>
    </div>
  );
}

function StandingsTable({
  season,
  home,
  playerName,
}: {
  season: LeagueSeason;
  home: LeagueHome | null;
  playerName: string;
}) {
  const rows = standings(season, playerName);
  const players = season.config.players;
  return (
    <div className="lliga-taula-embolcall">
      <table className="lliga-taula">
        <caption>Classificació</caption>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Jugador</th>
            <th scope="col" title="Partides jugades" className="col-pj">
              PJ
            </th>
            <th scope="col" title="Punts de lliga">
              Pts
            </th>
            <th scope="col" title="Victòries">
              V
            </th>
            <th scope="col" title="Diferència de punts de partida">
              Dif
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const zone = zoneOf(season.tier, index + 1, players);
            const classes = [row.id === YOU ? 'tu' : '', zone === 'up' || zone === 'champion' ? 'zona-puja' : zone === 'down' ? 'zona-baixa' : '']
              .filter(Boolean)
              .join(' ');
            const rival = rivalById(season, row.id);
            // D'on és cadascú: la població i la part de la lliga que hi representa.
            const place = placeOf(season, row.id, home);
            return (
              <tr key={row.id} className={classes || undefined}>
                <td className="pos">{index + 1}</td>
                <td className="jugador">
                  <Avatar name={row.name} you={row.id === YOU} />
                  <span>
                    {row.name}
                    {rival && <span className="muted small"> · {rival.rating}</span>}
                    {place && <span className="lliga-lloc">{place}</span>}
                  </span>
                </td>
                <td className="col-pj">{row.played}</td>
                <td className="pts">{leaguePoints(row.points)}</td>
                <td>{row.wins}</td>
                <td className={row.diff >= 0 ? 'points-positive' : 'points-negative'}>{signed(row.diff)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="muted small lliga-llegenda">
        {season.tier < TOP_TIER && <span className="llegenda-puja">pugen</span>}
        {season.tier > 0 && <span className="llegenda-baixa">baixen</span>}
        Pts: 1 per cada rival que acaba per sota teu a la taula · V: victòries · Dif: punts de les partides.
        L’ordre és per punts; si hi ha empat, per victòries, i després per diferència.
      </p>
    </div>
  );
}

function YourRounds({ season }: { season: LeagueSeason }) {
  const mine = season.results.filter((result) => result.ids.includes(YOU));
  if (mine.length === 0) return null;
  return (
    <details className="lliga-jornades">
      <summary>Les teves jornades ({mine.length})</summary>
      <ol>
        {mine.map((result) => {
          const me = result.ids.indexOf(YOU);
          const points = tablePoints(result.scores)[me];
          const place = [...result.scores].sort((a, b) => b - a).indexOf(result.scores[me]) + 1;
          return (
            <li key={result.round}>
              <span>
                <strong>Jornada {result.round + 1}</strong> · {ordinal(place)} de {result.ids.length} ·{' '}
                {result.ids
                  .filter((id) => id !== YOU)
                  .map((id) => rivalById(season, id)?.name ?? id)
                  .join(', ')}
              </span>
              <span className="lliga-jornades-punts">
                +{leaguePoints(points)} pts ·{' '}
                <span className={result.scores[me] >= 0 ? 'points-positive' : 'points-negative'}>
                  {signed(result.scores[me])}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </details>
  );
}

function SeasonReview({
  season,
  state,
  playerName,
  onCelebrate,
}: {
  season: LeagueSeason;
  state: LeagueState;
  playerName: string;
  /** Hi ha títol mundial: tornar a veure la celebració i el diploma. */
  onCelebrate?(): void;
}) {
  const rows = standings(season, playerName);
  const rank = rows.findIndex((row) => row.id === YOU) + 1;
  const me = rows[rank - 1];
  const record = state.career.seasons[0];
  const movement: Movement = record?.movement ?? zoneOf(season.tier, rank, season.config.players);
  const next = record?.nextTier ?? season.tier;
  const medal = rank === 1 ? 'or' : rank === 2 ? 'plata' : rank === 3 ? 'bronze' : movement === 'down' ? 'descens' : 'mig';
  return (
    <div className={`lliga-final moviment-${movement}`}>
      <div className={`lliga-final-pos ${medal}`}>
        <span className="lliga-final-num">{ordinal(rank)}</span>
        <span className="small">de {season.config.players}</span>
      </div>
      <div>
        <h3>{rank === 1 ? 'Campió de la lliga!' : 'Temporada acabada'}</h3>
        <p>
          {leaguePoints(me?.points ?? 0)} punts · {me?.wins ?? 0} {me?.wins === 1 ? 'victòria' : 'victòries'} ·{' '}
          {signed(me?.diff ?? 0)}
        </p>
        <p className="lliga-final-moviment">
          <strong>{movementText(season.tier, next, movement, state.career.home)}</strong>
        </p>
        {onCelebrate && (
          <button type="button" className="lliga-final-diploma" onClick={onCelebrate}>
            🏆 Diploma de Millor jugador del món
          </button>
        )}
      </div>
      <StandingsTable season={season} home={state.career.home} playerName={playerName} />
    </div>
  );
}
