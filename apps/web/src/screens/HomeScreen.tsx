import { useState } from 'react';
import { DIFFICULTIES, adaptiveLevelLabel, type PlayerProfile, type Tile, type TileColor } from '@remigi/core';
import { TARGET_NAME, TARGET_URL } from '../appSwitch/appSwitch';
import type { CloudHandle } from '../cloud/useCloud';
import { ComEsJuga } from '../components/ComEsJuga';
import { dailyDifficulty } from '../dia/plan';
import { snapshotHoursText } from '../cloud/snapshot';
import { GoogleHeaderButton, GoogleMark } from '../components/GoogleAccount';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { TileView } from '../components/TileView';
import { RemiCrackBanner } from './RemiCrackBanner';
import { RemidokuBanner } from './RemidokuBanner';
import {
  ArrowIcon,
  ChallengeIcon,
  CheckIcon,
  DailyIcon,
  FallingIcon,
  FlameIcon,
  FreePlayIcon,
  HistoryIcon,
  LeagueIcon,
  PlayIcon,
  RankingIcon,
  TvIcon,
} from '../components/icons';
import {
  bestStreak,
  countdownText,
  currentStreak,
  dayNumber,
  playedStreak,
  msUntilNextDay,
  resultFor,
  resultText,
  type DailyState,
} from '../dia/daily';
import {
  difficultyForRating,
  isFinished,
  placementRating,
  rankOf,
  tierName,
  tierRating,
  upcomingTier,
  type LeagueState,
} from '../lliga/league';
import { challengeTotal, describeChallenge, isDone, type ChallengeState } from '../repte/challenge';
import type { FreePlayPrefs } from '../state/freePlay';
import type { SavedGame } from '../state/savedGame';
import { ordinal, signed } from '../ui/format';
import { safeStorage } from '../musica/useMusicPrefs';
import { loadArchive } from '../tv/archive';
import { loadStars } from '../tv/stars';

interface Props {
  profile: PlayerProfile;
  freePrefs: FreePlayPrefs;
  /** Partides a mitges de cada mode, per dir «continua». */
  savedFree: SavedGame | null;
  savedRepte: boolean;
  savedLliga: boolean;
  challenge: ChallengeState;
  league: LeagueState;
  /** La partida del dia: el que portes fet i el dia d'avui. */
  daily: DailyState;
  today: string;
  /** La partida d'avui és a mitges. */
  savedDia: boolean;
  onDaily(): void;
  /** La classificació de la partida del dia (d'avui i d'ahir). */
  onDailyRanking(): void;
  /** El compte de Google: el botó d'entrar va al costat del jugador. */
  cloud: CloudHandle;
  onFree(): void;
  onChallenge(): void;
  onLeague(): void;
  onHistory(): void;
  /** Obre la Remigi TV: les revisions de les teves partides, amb comentaris. */
  onTv(): void;
  /** Obre el Tretigis: les fitxes cauen i s'han de fer trios i escales. */
  onTretigis(): void;
  /** La classificació del Tretigis (la millor partida de cada jugador). */
  onTretigisRanking(): void;
  /** El teu rècord al Tretigis en aquest aparell (0 si encara no hi has jugat). */
  tretigisRecord: number;
  /** Obre RemiCrack (el bàner de damunt del Tretigis). */
  onRemiCrack?(): void;
  /** Obre el RemiDoku del dia (el bàner del costat de la partida del dia). */
  onRemidoku?(): void;
  /** La classificació del RemiDoku d'avui (a la pantalla de les classificacions). */
  onRemidokuRanking?(): void;
}

/** Les fitxes en ventall del faristol de l'inici: un grup de tres 13, com al Rummikub. */
/**
 * La graella en miniatura del bàner del Tretigis: tres files de dalt a baix
 * (null, casella buida). El 5 negre cau sobre el 2 taronja; un dit translúcid
 * l'arrossega cap avall (s'intercanvien) i fa un trio amb el 5 vermell i el 5
 * blau, que desapareixen; el 2 torna a caure (en bucle). Així es veu que les
 * fitxes es poden moure.
 */
type MiniCell = { color: TileColor; value: number; trio?: boolean; puja?: boolean } | null;
const MINI_GRAELLA: MiniCell[][] = [
  [null, null, null, { color: 'red', value: 4 }],
  [{ color: 'orange', value: 3 }, null, null, { color: 'blue', value: 6 }],
  [{ color: 'red', value: 5, trio: true }, { color: 'blue', value: 5, trio: true }, { color: 'orange', value: 2, puja: true }, { color: 'orange', value: 6 }],
];

/** El mes del full de calendari del bàner de la partida del dia. */
const MONTHS = ['gen.', 'febr.', 'març', 'abr.', 'maig', 'juny', 'jul.', 'ag.', 'set.', 'oct.', 'nov.', 'des.'];

const VENTALL: Tile[] = (['red', 'blue', 'orange'] as const).map((color) => ({
  id: `inici-ventall-${color}`,
  kind: 'number',
  color,
  value: 13,
}));

/**
 * La pantalla d'inici, com quan comença una partida lliure: el jugador a dalt
 * a l'esquerra (i a la dreta, El Tauler, l'app germana d'escacs), la taula de
 * feltre buida amb les tres maneres de jugar al damunt, l'una al costat de
 * l'altra, i a sota el faristol de fusta amb el nom del joc.
 * A l'esquerra el joc lliure (la partida de sempre), al mig el repte (unes
 * quantes partides a un nivell fix i se sumen els punts) i a la dreta la
 * lliga (del poble al món, com a les lligues d'escacs d'El Tauler).
 */
export function HomeScreen({
  profile,
  freePrefs,
  savedFree,
  savedRepte,
  savedLliga,
  challenge,
  league,
  daily,
  today,
  savedDia,
  onDaily,
  onDailyRanking,
  cloud,
  onFree,
  onChallenge,
  onLeague,
  onHistory,
  onTv,
  onTretigis,
  onTretigisRanking,
  onRemiCrack,
  onRemidoku,
  onRemidokuRanking,
  tretigisRecord,
}: Props) {
  const calibrating = profile.adaptiveCalibrating === true;

  /* Joc lliure: com ho tens configurat, o la partida que tens a mitges. */
  const freeLevel =
    freePrefs.level === 'auto'
      ? `nivell automàtic (${adaptiveLevelLabel(profile)})`
      : `${DIFFICULTIES[freePrefs.level].label} (fixat)`;
  const freeStatus = savedFree
    ? `Partida a mitges · torn ${savedFree.game.turn}`
    : `${freePrefs.count} ${freePrefs.count === 1 ? 'rival' : 'rivals'} · ${freeLevel}`;

  /* Repte: el que hi ha en curs, o l'últim resultat. */
  const current = challenge.current;
  const challengeStatus = current && !isDone(current)
    ? `En curs: partida ${current.games.length + 1} de ${current.config.games} · ${signed(challengeTotal(current))} punts`
    : current
      ? `Últim: ${signed(challengeTotal(current))} punts (${describeChallenge(current.config)})`
      : 'Tria quantes partides i a quin nivell';

  /* Lliga: on ets i com vas. */
  const season = league.season;
  const nextTier = upcomingTier(league.career, placementRating(profile));
  const running = season !== null && !isFinished(season);
  /*
   * Amb la lliga començada, la targeta porta el nom de la lliga i la divisió
   * («Lliga Catalana · Divisió B») i, a sota, la jornada i la posició.
   */
  const leagueName = running && season ? season.name : null;
  const leagueStatus = running && season
    ? `Jornada ${season.played + 1}/${season.config.rounds}${season.played > 0 ? ` · ${ordinal(rankOf(season))}` : ''}`
    : `${tierName(nextTier, league.career.home)} · rivals ${DIFFICULTIES[difficultyForRating(tierRating(nextTier))].label}`;

  /* Partida del dia: si ja està feta, com ha anat; si no, la ratxa que t'hi jugues. */
  const todayResult = resultFor(daily, today);
  const streak = currentStreak(daily, today);
  const best = bestStreak(daily);
  const played = playedStreak(daily, today);
  const [infoOpen, setInfoOpen] = useState(false);
  /* La Remigi TV: quantes revisions de partides teves hi ha i les estrelles dels jeroglífics. */
  const [tv] = useState(() => {
    const store = safeStorage();
    const revisions = loadArchive(store).filter(
      (entry) => entry.origin !== 'directe' && entry.data.players.some((player) => player.k === 'human'),
    );
    return { revisions: revisions.length, stars: loadStars(store).stars };
  });
  const [leagueInfoOpen, setLeagueInfoOpen] = useState(false);
  const difficulty = dailyDifficulty(today);
  const nextIn = countdownText(msUntilNextDay());
  const dailyStatus = todayResult
    ? `${todayResult.won ? '' : '🧩 '}${resultText(todayResult)}`
    : savedDia
      ? 'A mitges: acaba-la avui'
      : 'Mateixes fitxes per a tothom';

  return (
    <section className="inici">
      <div className="franja-fitxes" aria-hidden="true" />
      {cloud.error && (
        <p className="small points-negative inici-google-error" role="alert">
          {cloud.error}
        </p>
      )}

      {/*
       * El faristol de fusta (el «dock»), en tres columnes: el compte i
       * l'historial a l'esquerra, el ventall i el nom del joc al mig i El
       * Tauler a la dreta. Tot en una peça: dalt de tot no queda cap franja buida.
       */}
      <div className="rack inici-faristol">
        {/*
         * A l'esquerra, el compte: el jugador (amb la «G» si està sincronitzat)
         * o «Entra amb Google» i, al costat (al mòbil, a sota), l'historial.
         */}
        <div className={cloud.user ? 'inici-compte amb-google' : 'inici-compte'}>
          <div className="inici-compte-fila">
            <button
              type="button"
              className="inici-jugador"
              onClick={onHistory}
              aria-label={cloud.user ? 'El teu historial (sincronitzat amb Google)' : 'El teu historial'}
            >
              {/* Amb compte de Google, la «G» sobre l'avatar: sincronitzat. */}
              <span className="inici-avatar">
                <PlayerAvatar name={profile.name} />
                {cloud.user && (
                  <span className="avatar-google" title="Sincronitzat amb Google">
                    <GoogleMark />
                  </span>
                )}
              </span>
              <span className="inici-jugador-text">
                <strong>{profile.name}</strong>
                <span className="small">{calibrating ? 'calibrant el nivell' : `habilitat ${profile.rating}`}</span>
              </span>
            </button>
            <GoogleHeaderButton cloud={cloud} />
          </div>
          <button type="button" className="inici-dock-boto" onClick={onHistory} aria-label="Historial" title="Historial">
            <HistoryIcon />
          </button>
        </div>

        {/* Al mig, les tres fitxes en ventall i el nom del joc. */}
        <div className="inici-marca">
          <span className="inici-ventall" aria-hidden="true">
            {VENTALL.map((tile) => (
              <TileView key={tile.id} tile={tile} />
            ))}
          </span>
          <div className="inici-nom">
            <h1>Remigi</h1>
            <p className="inici-inspirat">De la família del rummy</p>
            <p>Tria com vols jugar</p>
          </div>
        </div>

        {/* A la dreta, El Tauler, l'app d'escacs germana. */}
        <a className="inici-tauler" href={TARGET_URL} aria-label={`Obre ${TARGET_NAME}, els escacs`} title={`${TARGET_NAME} · escacs`}>
          <img src={`${import.meta.env.BASE_URL}eltauler-192.png`} alt="" width="44" height="44" />
        </a>
      </div>

      {/* La taula de joc: la partida del dia i, a sota, les tres maneres de jugar. */}
      <div className="inici-taula">
        {/*
          * La partida del dia, en un bàner damunt dels tres modes: una al dia, igual
          * per a tothom. Tot el bàner porta a la partida (el botó principal
          * s'estén per sobre); a sota, «Com funciona» i la classificació.
          */}
        <div className="inici-destacats">
        <div className="dia-boto mode-dia">
          <span className="bn-cap">
            <span className="bn-cap-icona" aria-hidden="true">
              <DailyIcon />
            </span>
            <span className="bn-kicker">Repte diari</span>
          </span>
          {/* Un full de calendari de taula: el mes, el dia i el dia de la setmana. */}
          <span className="dia-boto-calendari" aria-hidden="true">
            <span className="dia-boto-calendari-mes">{MONTHS[Number(today.slice(5, 7)) - 1]}</span>
            <strong className="dia-boto-calendari-dia">{Number(today.slice(8))}</strong>
            <span className="dia-boto-calendari-setmana">{difficulty.dayName}</span>
          </span>
          <span className="dia-boto-text">
            <strong className="dia-boto-titol">
              Partida del dia <span className="dia-boto-num">#{dayNumber(today)}</span>
            </strong>
            <span className="dia-boto-nivell" aria-label={`${difficulty.dayName}: ${difficulty.label}, dificultat ${difficulty.stars} de 5`}>
              {difficulty.label}{' '}
              <span className="dia-boto-punts" aria-hidden="true">
                {'●'.repeat(difficulty.stars)}
                <span className="apagats">{'●'.repeat(5 - difficulty.stars)}</span>
              </span>
            </span>
            <span className="dia-boto-estat">
              {todayResult?.won && (
                <span className="dia-boto-check" aria-hidden="true">
                  <CheckIcon />
                </span>
              )}
              {dailyStatus}
            </span>
            <span className="small dia-boto-rellotge">
              {todayResult ? 'Nova partida' : 'Acaba'} en {nextIn} · hora de Barcelona
            </span>
          </span>
          <span
            className={streak > 0 ? 'dia-boto-ratxa encesa' : 'dia-boto-ratxa'}
            aria-label={`La teva ratxa: ${streak} ${streak === 1 ? 'partida guanyada' : 'partides guanyades'} seguides; la millor, ${best}`}
          >
            <span className="dia-boto-ratxa-num">
              <span className="dia-boto-flama" aria-hidden="true">
                <FlameIcon />
              </span>{' '}
              {streak}
            </span>
            <span className="dia-boto-ratxa-etiqueta">{streak === 1 ? 'guanyada seguida' : 'guanyades seguides'}</span>
            <span className="dia-boto-ratxa-millor">
              Millor: {best}
              {played > 0 && <> · Jugades: {played}</>}
            </span>
          </span>
          <div className="dia-boto-accions">
            <button
              type="button"
              className="dia-boto-enllac"
              aria-expanded={infoOpen}
              aria-controls="dia-info"
              onClick={() => setInfoOpen((open) => !open)}
            >
              <span className="dia-boto-i" aria-hidden="true">i</span> Com funciona
            </button>
            <button type="button" className="dia-boto-enllac" onClick={onDailyRanking}>
              <span className="dia-boto-enllac-icona" aria-hidden="true">
                <RankingIcon />
              </span>{' '}
              Classificació
            </button>
          </div>
          <button type="button" className="dia-boto-cta" onClick={onDaily} aria-label="Partida del dia">
            <span>{todayResult ? 'Resultat' : savedDia ? 'Continua' : 'Juga'}</span>
            <ArrowIcon />
          </button>
          {infoOpen && (
            <div className="dia-boto-info" id="dia-info">
              <p>
                <strong>Cada dia a les 00 h</strong> (hora de Barcelona) hi ha una partida nova. Tothom té les{' '}
                <strong>mateixes fitxes inicials</strong>, la pila amb les fitxes <strong>en el mateix ordre</strong> i
                els mateixos rivals, que davant de la mateixa taula fan la mateixa jugada. Per això el resultat
                depèn només de com jugues tu.
              </p>
              <p>
                Es juga <strong>sense rellotge</strong> i un sol cop al dia. Guanya qui necessita menys jugades; si
                empaten, qui deixa els rivals amb més punts a la mà. La ratxa són les partides del dia que guanyes
                seguides. Sempre es pot fer la sortida com a molt al 3r torn. La classificació s’actualitza a les{' '}
                {snapshotHoursText()} h, i la primera del dia tanca la del dia anterior.
              </p>
            </div>
          )}
        </div>
        {/*
          * El RemiDoku del dia, al costat de la partida del dia (al mòbil, a
          * sota): el trencaclosques d'avui, igual per a tothom.
          */}
        {onRemidoku && <RemidokuBanner today={today} onPlay={onRemidoku} onRanking={onRemidokuRanking} />}
        </div>
        <p className="inici-modes-titol">Altres maneres de jugar</p>
        <div className="inici-modes">
          <button type="button" className="mode-card mode-lliure" onClick={onFree} aria-label="Joc lliure">
            <span className="mode-icona" aria-hidden="true">
              <FreePlayIcon />
            </span>
            <strong className="mode-titol">Joc lliure</strong>
            <span className="mode-sub">Partida normal</span>
            <span className="mode-estat">{freeStatus}</span>
            <span className="mode-cta" aria-hidden="true">
              <span>{savedFree ? 'Continua' : 'Juga'}</span>
              <ArrowIcon />
            </span>
          </button>

          <button type="button" className="mode-card mode-repte" onClick={onChallenge} aria-label="Repte">
            <span className="mode-icona" aria-hidden="true">
              <ChallengeIcon />
            </span>
            <strong className="mode-titol">Repte</strong>
            <span className="mode-sub">Juga unes partides i suma punts</span>
            <span className="mode-estat">{challengeStatus}</span>
            <span className="mode-cta" aria-hidden="true">
              <span>{current && !isDone(current) ? (savedRepte ? 'Continua' : 'Segueix') : 'Comença'}</span>
              <ArrowIcon />
            </span>
          </button>

          {/*
            * La lliga, amb una «i» a la cantonada (fora del botó de la targeta, que
            * no pot dur cap altre botó a dins) que explica com es compten els punts.
            */}
          <div className="mode-card-embolcall">
            <button type="button" className="mode-card mode-lliga" onClick={onLeague} aria-label="Lliga">
              <span className="mode-icona" aria-hidden="true">
                <LeagueIcon />
              </span>
              <strong className="mode-titol">Lliga</strong>
              {leagueName ? (
                <span className="mode-sub mode-lliga-nom">{leagueName}</span>
              ) : (
                <span className="mode-sub">Del poble al món, com a El Tauler</span>
              )}
              <span className="mode-estat">{leagueStatus}</span>
              <span className="mode-cta" aria-hidden="true">
                <span>{running ? (savedLliga ? 'Continua' : 'Segueix') : 'Obre'}</span>
                <ArrowIcon />
              </span>
            </button>
            <button
              type="button"
              className="mode-info"
              aria-label="Com es compten els punts de la lliga"
              aria-expanded={leagueInfoOpen}
              aria-controls="lliga-info"
              onClick={() => setLeagueInfoOpen((open) => !open)}
            >
              <span className="dia-boto-i" aria-hidden="true">i</span>
            </button>
          </div>
        </div>
        {leagueInfoOpen && (
          <div className="mode-info-panell mode-lliga" id="lliga-info">
            <p>
              <strong>Cada jornada és una partida</strong> a una taula de 3 o 4 jugadors. Qui es queda sense fitxes
              guanya i <strong>suma els punts que els altres tenen a la mà</strong>; cada perdedor{' '}
              <strong>resta els de les seves fitxes</strong> (el número de cada fitxa; un comodí, 30). Són els punts
              de la partida.
            </p>
            <p>
              Per als <strong>punts de lliga</strong> (Pts), la partida compta com un enfrontament contra cada rival
              de la taula: <strong>1 punt per cada jugador que acaba per sota teu</strong>, ½ si empateu i 0 si
              acaba per sobre. A una taula de quatre, guanyar dona 3 punts; quedar segon, 2, i tercer, 1.
            </p>
            <p>
              A la classificació mana Pts; si hi ha empat, les victòries (V) i després la diferència (Dif), que és
              la suma dels punts de totes les teves partides. En acabar la temporada, la quarta part de dalt puja de
              divisió i la de baix baixa.
            </p>
          </div>
        )}
        {/*
          * La Remigi TV, sota les maneres de jugar, en una franja: les revisions
          * de les teves partides amb comentaris, i els jeroglífics que donen
          * estrelles.
          */}
        <button type="button" className="tv-banner" onClick={onTv} aria-label="Obre la Remigi TV">
          <span className="bn-cap">
            <span className="bn-cap-icona" aria-hidden="true">
              <TvIcon />
            </span>
            <span className="bn-kicker">Repeticions</span>
          </span>
          <strong className="tv-banner-titol">Remigi TV</strong>
          <span className="tv-banner-text">
            {tv.revisions > 0
              ? 'Repassa les partides amb l’Èlia i en Grau. Resol els jeroglífics per guanyar estrelles.'
              : 'S’activarà quan acabis una partida: lliga, partida del dia, repte o lliure.'}
          </span>
          <span className="tv-banner-meta">
            <span className="tv-banner-estrelles" aria-label={`${tv.stars} estrelles`}>
              <span className="tv-banner-estrella" aria-hidden="true">★</span> {tv.stars}{' '}
              {tv.stars === 1 ? 'estrella' : 'estrelles'}
            </span>
            {tv.revisions > 0 && (
              <span className="tv-banner-revisions">
                {tv.revisions} {tv.revisions === 1 ? 'revisió' : 'revisions'}
              </span>
            )}
          </span>
          <span className="tv-banner-cta" aria-hidden="true">
            <PlayIcon />
            <span>{tv.revisions > 0 ? 'Mira' : 'Obre'}</span>
            <ArrowIcon />
          </span>
        </button>
        {/* RemiCrack, damunt del Tretigis: el bàner més cridaner de l'inici. */}
        {onRemiCrack && <RemiCrackBanner onPlay={onRemiCrack} />}
        {/*
          * El Tretigis, a baix de tot: un joc a banda, sense rivals. Tot el bàner
          * porta al joc (el botó principal s'estén per sobre); la classificació
          * va a part, damunt.
          */}
        <div className="tretigis-banner">
          <span className="bn-cap">
            <span className="bn-cap-icona" aria-hidden="true">
              <FallingIcon />
            </span>
            <span className="bn-kicker">Joc ràpid</span>
          </span>
          <strong className="tretigis-banner-titol">Tretigis</strong>
          <span className="tretigis-banner-text">
            Les fitxes cauen d’una en una: fes <strong>trios</strong> i <strong>escales</strong> en fila o en
            columna, i mou les que ja hi són abans que s’ompli la graella.
          </span>
          <span className="tretigis-banner-meta">
            <span className="tretigis-banner-record">
              <span aria-hidden="true">🏆</span>{' '}
              {tretigisRecord > 0 ? `El teu rècord: ${tretigisRecord.toLocaleString('ca')} punts` : 'Encara sense rècord'}
            </span>
            <button
              type="button"
              className="dia-boto-enllac tretigis-banner-classificacio"
              onClick={onTretigisRanking}
              aria-label="Classificació del Tretigis"
            >
              <span className="dia-boto-enllac-icona" aria-hidden="true">
                <RankingIcon />
              </span>{' '}
              Classificació
            </button>
          </span>
          <span className="tretigis-mini" aria-hidden="true">
            <span className="tretigis-mini-graella">
              {MINI_GRAELLA.map((row, r) =>
                row.map((cell, c) =>
                  cell ? (
                    <span
                      key={`${r}-${c}`}
                      className={`tile tile-${cell.color} tretigis-mini-fitxa${cell.trio ? ' trio' : ''}${cell.puja ? ' puja' : ''}`}
                      style={{ gridRow: r + 2, gridColumn: c + 1 }}
                    >
                      {cell.value}
                    </span>
                  ) : null,
                ),
              )}
              <span className="tile tile-black tretigis-mini-fitxa trio cau" style={{ gridRow: 3, gridColumn: 3 }}>
                5
              </span>
              {/* El dit: translúcid i amb la vora blanca, com el gest de la primera partida (`TretigisGest`). */}
              <svg className="tretigis-mini-dit" viewBox="-40 -12 100 120">
                <path
                  d="M-8 39V3a8 8 0 0 1 16 0v34l7-7a8 8 0 0 1 12 3 8 8 0 0 1 13 5 8 8 0 0 1 13 7v17c0 12-6 22-15 29v12H-5V91c-9-8-15-19-22-32l-7-13c-5-10 5-17 12-10l14 14z"
                  fill="rgba(255,255,255,.3)"
                  stroke="white"
                  strokeWidth="5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </span>
          <button type="button" className="tretigis-banner-cta" onClick={onTretigis} aria-label="Tretigis">
            <span>{tretigisRecord > 0 ? 'Supera’l' : 'Juga'}</span>
            <ArrowIcon />
          </button>
        </div>
        <span className="marca-taula" aria-hidden="true">
          Remigi
        </span>
      </div>


      <ComEsJuga obertPerDefecte={profile.gamesPlayed === 0 && !season && !current} />



    </section>
  );
}
