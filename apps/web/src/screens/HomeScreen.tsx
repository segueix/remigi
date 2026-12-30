import { useEffect, useMemo, useRef, useState } from 'react';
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
import { RepteBanner, reptes } from './RemidokuBanner';
import { dailyPlan, readChallenges, statusOf } from '../state/todayChallenges';
import { TvBanner } from './TvBanner';
import {
  ArrowIcon,
  CheckIcon,
  BookIcon,
  FallingIcon,
  FlameIcon,
  HistoryIcon,
  LeagueIcon,
  RankingIcon,
  SettingsIcon,
} from '../components/icons';
import { TutorialBanner } from '../components/Tutorial';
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
import { LeagueBanner } from '../components/LeagueBanner';
import type { LeagueState } from '../lliga/league';
import { challengeTotal, describeChallenge, isDone, type ChallengeState } from '../repte/challenge';
import type { FreePlayPrefs } from '../state/freePlay';
import type { SavedGame } from '../state/savedGame';
import { signed } from '../ui/format';
import { safeStorage } from '../musica/useMusicPrefs';
import { loadArchive } from '../tv/archive';
import { loadStars } from '../tv/stars';
import { tvSummary } from '../tv/banner';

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
  /** Obre la configuració general (la roda de dalt a la dreta). */
  onSettings(): void;
  /** Obre el tutorial de com es juga (el bàner). */
  onTutorial(): void;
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
  /** Obre el RemiDoku des de la graella de reptes. */
  onRemidoku(): void;
  /** La classificació del RemiDoku d'avui (a la pantalla de les classificacions). */
  onRemidokuRanking?(): void;
  /** Obre el RemiQuatre des de la graella de reptes. */
  onRemiquatre(): void;
  onRemiponts(): void;
  /** Obre el RemiCrack del dia des d’Altres jocs. */
  onRemicrackDia(): void;
  onRemicodi(): void;
  onRemisospita(): void;
  onRemigraons(): void;
  onTogans(): void;
  onRemisalts(): void;
  onRemicolles(): void;
  onRemipiles(): void;
  onRemivent(): void;
  onRemipinya(): void;
  onRemisardana(): void;
  onRemitruita(): void;
  onRemieruga(): void;
  onRemimoll(): void;
  onRemihort(): void;
  onRemiplec(): void;
  /** Obre el RemiGlífic des de la graella de reptes. */
  onRemiglific(): void;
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

function jumpTo(element: HTMLElement | null) {
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: 'start' });
}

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
  onSettings,
  onTutorial,
  onTv,
  onTretigis,
  onTretigisRanking,
  onRemiCrack,
  onRemidoku,
  onRemidokuRanking,
  onRemiquatre,
  onRemiponts,
  onRemicrackDia,
  onRemicodi,
  onRemisospita,
  onRemigraons,
  onTogans,
  onRemisalts,
  onRemicolles,
  onRemipiles,
  onRemivent,
  onRemipinya,
  onRemisardana,
  onRemitruita,
  onRemieruga,
  onRemimoll,
  onRemihort,
  onRemiplec,
  onRemiglific,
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
      : 'Suma punts en 3, 5 o 10 partides';

  /* Partida del dia: si ja està feta, com ha anat; si no, la ratxa que t'hi jugues. */
  const todayResult = resultFor(daily, today);
  const todayHeading = useRef<HTMLHeadingElement>(null);
  const gamesHeading = useRef<HTMLHeadingElement>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const refresh = () => setRevision(n => n + 1);
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, []);
  const { doku, quatre, glific, ponts, crack, codi, sospita, stairs, togans, salts, colles, piles, vent, pinya, sardana, truita, eruga, moll, hort, plec } = useMemo(() => readChallenges(today), [today, revision]);
  const { plan, score, streak: dokuStreak, best: dokuBest, result } = doku.summary;
  const dokuLabel = `${plan.weekday} · ${plan.label.split(' · ')[1]} · ${plan.size}×${plan.size}`;
  const dokuDetail = score !== undefined ? `${score} punts · Ratxa ${dokuStreak}`
    : result ? `${result.moves} moviments` : dokuLabel;
  const games = [
    { name: 'Partida del dia', status: statusOf(!!todayResult, savedDia), open: onDaily },
    { name: reptes.doku[0], status: doku.status, open: onRemidoku },
    { name: reptes.quatre[0], status: quatre.status, open: onRemiquatre },
    { name: reptes.glific[0], status: glific.status, open: onRemiglific },
    { name: reptes.colles[0], status: colles.status, open: onRemicolles },
  ];
  const { completed, next } = dailyPlan(games);
  const action = next ? (next.status === 'started' ? 'Continua' : 'Comença') : 'Progrés';
  const streak = currentStreak(daily, today);
  const best = bestStreak(daily);
  const played = playedStreak(daily, today);
  const [infoOpen, setInfoOpen] = useState(false);
  /* La Remigi TV: les revisions de partides teves, les pendents, la darrera i les estrelles. */
  const [tv] = useState(() => {
    const store = safeStorage();
    return tvSummary(loadArchive(store), loadStars(store).stars);
  });
  const tvActive = tv.revisions > 0;
  /* El tutorial complet va just sota els reptes fins que es comença a jugar. */
  const newbie = profile.gamesPlayed === 0 && !league.season && !challenge.current;
  const [leagueInfoOpen, setLeagueInfoOpen] = useState(false);
  const difficulty = dailyDifficulty(today);
  const nextIn = countdownText(msUntilNextDay());
  const dailyStatus = todayResult
    ? resultText(todayResult)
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
         * A l'esquerra, el compte en una sola píndola: l'avatar (amb la «G»
         * si està sincronitzat), el nom, l'habilitat i el rellotge de
         * l'historial. Tota la píndola obre el perfil amb l'historial.
         */}
        <div className={cloud.user ? 'inici-compte amb-google' : 'inici-compte'}>
          <button
            type="button"
            className="inici-jugador"
            onClick={onHistory}
            aria-label="Historial"
            aria-description="Obre el perfil, les medalles i l’evolució de tots els jocs"
            title={cloud.user ? 'El teu perfil i historial · Google Drive' : 'El teu perfil i historial'}
          >
            <span className="inici-avatar">
              <PlayerAvatar name={profile.name} config={false} />
              {cloud.user && (
                <span className="avatar-google" title="Sessió de Google iniciada">
                  <GoogleMark />
                </span>
              )}
            </span>
            <span className="inici-jugador-text">
              <strong>{profile.name}</strong>
              <span className="small">Perfil · {calibrating ? 'calibrant' : `habilitat ${profile.rating}`}</span>
            </span>
            <span className="inici-jugador-historial" aria-hidden="true">
              <HistoryIcon />
            </span>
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
            <button type="button" className="home-learn" onClick={onTutorial}>
              <BookIcon /> {newbie ? 'Aprèn a jugar' : 'Com es juga'}
            </button>
          </div>
        </div>

        {/* A la dreta, les eines: «Entra amb Google» (sense compte), la roda de la configuració i El Tauler, l'app d'escacs germana. */}
        <div className="inici-dreta">
          <GoogleHeaderButton cloud={cloud} />
          <button type="button" className="inici-dock-boto" onClick={onSettings} aria-label="Configuració" title="Configuració">
            <SettingsIcon />
          </button>
        <a className="inici-tauler" href={TARGET_URL} aria-label={`Obre ${TARGET_NAME}, els escacs`} title={`${TARGET_NAME} · escacs`}>
          <img src={`${import.meta.env.BASE_URL}eltauler-192.png`} alt="" width="44" height="44" />
        </a>
        </div>
      </div>

      <div className="inici-taula home-board">
        <div className="home-heading">
          <h2 tabIndex={-1} ref={todayHeading}>Avui</h2>
          <button type="button" onClick={() => jumpTo(gamesHeading.current)}>Els meus jocs <ArrowIcon /></button>
        </div>
        <div className="home-progress" data-complete={!next}>
          <div className="home-ring" aria-hidden="true">
            <svg viewBox="0 0 64 64">
              <circle cx="32" cy="32" r="28" />
              <circle cx="32" cy="32" r="28" pathLength="5" strokeDasharray={`${completed} 5`} />
            </svg>
            <b>{completed}<small>/{games.length}</small></b>
          </div>
          <div className="home-summary" role="status">
            <span>{next ? `${completed} de ${games.length} reptes completats` : 'Has completat els 5 reptes!'}</span>
            <strong>{next ? next.name : 'Nous reptes en ' + nextIn}</strong>
          </div>
          <button type="button" className="home-next" onClick={next?.open ?? onHistory}
            aria-label={next ? action + ' · ' + next.name : 'Progrés del jugador'}>
            {action}
            <ArrowIcon />
          </button>
        </div>
        <div className="inici-destacats">
        <div className="dia-boto mode-dia">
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
              {todayResult && (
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
        </div>
        <nav className="reptes-dia" aria-label="Reptes del dia">
          <div className="home-pair">
            <RepteBanner mode="doku" onPlay={onRemidoku} onRanking={onRemidokuRanking}
              progress={doku.status} detail={dokuDetail} status={`${dokuLabel} · Ratxa ${dokuStreak} · Rècord ${dokuBest}`} />
            <RepteBanner mode="quatre" onPlay={onRemiquatre} progress={quatre.status} detail={quatre.detail} />
          </div>
          <div className="home-pair">
            <RepteBanner mode="glific" onPlay={onRemiglific} progress={glific.status} detail={glific.detail} />
            <RepteBanner mode="colles" onPlay={onRemicolles} progress={colles.status} detail={colles.detail} />
          </div>
        </nav>
        <div className="mode-card-embolcall">
          <LeagueBanner league={league} saved={savedLliga} onOpen={onLeague} />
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
        {newbie && <TutorialBanner onOpen={onTutorial} />}
        <div className="home-heading home-games">
          <h2 tabIndex={-1} ref={gamesHeading}>Els meus jocs</h2>
          <button type="button" onClick={() => jumpTo(todayHeading.current)}>Avui <ArrowIcon /></button>
        </div>
        <div className="inici-modes">
          <button type="button" className="mode-card mode-lliure" onClick={onFree} aria-label="Joc lliure">
            <ModeArtwork />
            <strong className="mode-titol">Joc lliure</strong>
            <span className="mode-estat">{freeStatus}</span>
            <span className="mode-cta" aria-hidden="true">
              <span>{savedFree ? 'Continua' : 'Juga'}</span>
              <ArrowIcon />
            </span>
          </button>

          <button type="button" className="mode-card mode-repte" onClick={onChallenge} aria-label="Repte">
            <ModeArtwork challenge />
            <strong className="mode-titol">Repte</strong>
            <span className="mode-estat">{challengeStatus}</span>
            <span className="mode-cta" aria-hidden="true">
              <span>{current && !isDone(current) ? (savedRepte ? 'Continua' : 'Segueix') : 'Comença'}</span>
              <ArrowIcon />
            </span>
          </button>
        </div>
        {/*
          * La Remigi TV, sota les maneres de jugar quan ja té partides teves per
          * tornar a veure: és la continuació del que acabes de jugar. Mentre no
          * s'ha activat, baixa a peu de la taula (vegeu més avall).
          */}
        {tvActive && <TvBanner summary={tv} onOpen={onTv} />}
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
            Fes trios i escales abans que s’ompli el tauler.
          </span>
          <span className="tretigis-banner-meta">
            <span className="tretigis-banner-record">
              <span aria-hidden="true"><LeagueIcon /></span>{' '}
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
        {/* La TV encara apagada: a baix de tot, fins que acabis la primera partida. */}
        {!tvActive && <TvBanner summary={tv} onOpen={onTv} />}
        {!newbie && <TutorialBanner onOpen={onTutorial} />}
        <span className="marca-taula" aria-hidden="true">
          Remigi
        </span>
      </div>




      {/* Les regles completes, en text (també per als cercadors): el tutorial n'és la versió tocant fitxes. */}
      <ComEsJuga />
      <details className="home-more" onToggle={event => {
        if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: 'nearest' });
      }}>
        <summary>Altres jocs <span aria-hidden="true">⌄</span></summary>
        <nav className="home-more-grid" aria-label="Altres jocs">
          <RepteBanner mode="plec" onPlay={onRemiplec} progress={plec.status} detail={plec.detail} />
          <RepteBanner mode="hort" onPlay={onRemihort} progress={hort.status} detail={hort.detail} />
          <RepteBanner mode="moll" onPlay={onRemimoll} progress={moll.status} detail={moll.detail} />
          <RepteBanner mode="eruga" onPlay={onRemieruga} progress={eruga.status} detail={eruga.detail} />
          <RepteBanner mode="truita" onPlay={onRemitruita} progress={truita.status} detail={truita.detail} />
          <RepteBanner mode="sardana" onPlay={onRemisardana} progress={sardana.status} detail={sardana.detail} />
          <RepteBanner mode="pinya" onPlay={onRemipinya} progress={pinya.status} detail={pinya.detail} />
          <RepteBanner mode="vent" onPlay={onRemivent} progress={vent.status} detail={vent.detail} />
          <RepteBanner mode="crack" onPlay={onRemicrackDia} progress={crack.status} detail={crack.detail} />
          <RepteBanner mode="codi" onPlay={onRemicodi} progress={codi.status} detail={codi.detail} />
          <RepteBanner mode="sospita" onPlay={onRemisospita} progress={sospita.status} detail={sospita.detail} />
          <RepteBanner mode="salts" onPlay={onRemisalts} progress={salts.status} detail={salts.detail} />
          <RepteBanner mode="ponts" onPlay={onRemiponts} progress={ponts.status} detail={ponts.detail} />
          <RepteBanner mode="piles" onPlay={onRemipiles} progress={piles.status} detail={piles.detail} />
          <RepteBanner mode="stairs" onPlay={onRemigraons} progress={stairs.status} detail={stairs.detail} />
          <RepteBanner mode="togans" onPlay={onTogans} progress={togans.status} detail={togans.detail} />
        </nav>
      </details>



    </section>
  );
}

function ModeArtwork({ challenge = false }: { challenge?: boolean }) {
  return (
    <svg className="mode-art" viewBox="0 0 160 88" aria-hidden="true">
      <path fill="#ffe895" d="M22 17l2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM140 51l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" />
      {challenge ? (
        <g>
          <circle cx="76" cy="48" r="36" fill="#ad5f1a" />
          <circle cx="76" cy="44" r="36" fill="#ffe283" />
          <circle cx="76" cy="44" r="32" fill="#fff9e3" stroke="#b37c30" />
          <circle cx="76" cy="44" r="25" fill="#ea4443" />
          <circle cx="76" cy="44" r="17" fill="#fff9e3" />
          <circle cx="76" cy="44" r="9" fill="#da292d" />
          <path d="M76 45L122 12" stroke="#462439" strokeWidth="6" strokeLinecap="round" />
          <path d="M76 43L122 10" stroke="#fff4b1" strokeWidth="4" strokeLinecap="round" />
          <path d="M102 24L105 13L123 1L121 11L135 13L117 26Z" fill="#ffb02c" />
          <path d="M102 24L105 13L123 1L121 11Z" fill="#ffed8b" />
        </g>
      ) : (
        [-1, 1, 0].map(side => (
          <g key={side} transform={`translate(${80 + 34 * side} ${side ? 48 : 38}) rotate(${side * 17})`}>
            <rect x="-21" y="-28" width="42" height="60" rx="7" fill="#c19762" />
            <rect x="-21" y="-29" width="42" height="57" rx="7" fill="#fff8e0" stroke="#fff" strokeWidth="2" />
            <path d="M-10 -12H11L-3 13" fill="none" stroke={['#1664bf', '#db3038', '#188363'][side + 1]}
              strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
            <path d="M-7 20H7" stroke="#dac6a0" strokeWidth="2" strokeLinecap="round" />
          </g>
        ))
      )}
    </svg>
  );
}
