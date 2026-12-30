import { FirstPlay } from './components/FirstPlay';
import { finalScores, rackPoints, randomSeed, type GameState } from '@remigi/core';
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { GameMode, GameSetup } from './game/useGame';
import { readElTaulerHome } from './lliga/elTaulerHome';
import {
  YOU,
  closeSeason,
  createSeason,
  placementRating,
  difficultyForRating,
  needsPlacement,
  placementSession,
  PLACEMENT_ROUNDS,
  recordPlacement,
  tierName,
  isFinished,
  parseLeagueState,
  rankOf,
  recordRound,
  tablePoints,
  tableScoreboard,
  movementText,
  yourTable,
  type LeagueConfig,
  type LeagueSeason,
  type LeagueState,
} from './lliga/league';
import type { LeagueHome } from './lliga/localitats';
import { forgetComposedMusic } from './musica/musica';
import { useMusicPrefs } from './musica/useMusicPrefs';
import { updateThemeColor } from './state/theme';
import {
  abandonChallenge,
  addGame,
  challengeTotal,
  isDone,
  parseChallengeState,
  startChallenge,
  withRivals,
  type Challenge,
  type ChallengeConfig,
  type ChallengeState,
} from './repte/challenge';
import { pickPersonas } from './game/bots';
import {
  dayKey,
  dayNumber,
  dayRng,
  firstPlayerOf,
  humanMoves,
  isDayKey,
  parseDailyState,
  EMPTY_DAILY,
  recordResult,
  resultFor,
  resultText,
  type DailyResult,
  type DailyState,
} from './dia/daily';
import { ChallengeNavigation } from './screens/RemidokuBanner';
import { dailyHero, DiaScreen, ShareButton } from './screens/DiaScreen';
import { DayPlace } from './components/DayPlace';
import { dailyDifficulty, dailyPlan, difficultyKeyOf } from './dia/plan';
import { clearRankingCache } from './cloud/cache';
import { CloudContext, useCloud } from './cloud/useCloud';
import { NameDialog } from './components/NameDialog';
import { useMiniGameSync } from './cloud/miniGameSync';
import { useCloudSync } from './cloud/useCloudSync';
import { DriveProvider } from './cloud/Drive';
import { GameScreen, type ModeFinish } from './screens/GameScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LeagueInterlude } from './screens/LeagueInterlude';
import { LeagueScoreboard } from './screens/LeagueScoreboard';
import { RepteInterlude, type LastGame } from './screens/RepteInterlude';
import { RepteCarousel } from './screens/RepteCarousel';
import { LligaScreen } from './screens/LligaScreen';
import { TretigisScreen } from './screens/TretigisScreen';
import { modeFromSharePath, type SharedMode } from './ui/shareUrl';
import { ClassificacionsScreen, type RankingTab } from './screens/Classificacions';
import { readRecord as readTretigisRecord } from './tretigis/record';
import { isInstalledRemiCrack } from './pwa/install';
import { RepteScreen } from './screens/RepteScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { StatsScreen } from './screens/StatsScreen';
import { Tutorial } from './components/Tutorial';
import { TvScreen } from './screens/TvScreen';
import {
  DEFAULT_FREE_PLAY,
  FREE_PLAY_KEY,
  parseFreePlay,
  prefsFromSetup,
  setupFromPrefs,
  type FreePlayPrefs,
} from './state/freePlay';
import { humanWon } from './state/gameOutcome';
import {
  parseProfileTransferUrl,
  stripProfileTransferParams,
  type ProfileProgress,
} from './state/profileTransfer';
import { withOpponentNames, type SavedGame } from './state/savedGame';
import { usePersisted } from './state/usePersisted';
import { useProfile } from './state/useProfile';
import { useSavedGames } from './state/useSavedGame';
import { useTileStyle } from './state/useTileStyle';
import { leaguePoints, ordinal, signed } from './ui/format';

/**
 * El RemiCrack és el joc més gros (codi i estils): va en un tros a part que
 * només es baixa quan s'obre, perquè l'inici del Remigi carregui de pressa.
 * `prefetchRemiCrack` el demana quan el navegador està lliure, i així el
 * service worker el desa i també funciona sense connexió.
 */
const loadRemiCrack = () => import('./screens/RemiCrackScreen');
const RemiCrackScreen = lazy(() => loadRemiCrack().then((m) => ({ default: m.RemiCrackScreen })));
/* El Remidoku (en proves) també va en un tros a part: només es baixa si s'obre. */
const RemidokuScreen = lazy(() => import('./screens/RemidokuScreen').then((m) => ({ default: m.RemidokuScreen })));
/* El RemiQuatre, igual: el motor i la pantalla només es baixen si s'obre. */
const RemiquatreScreen = lazy(() => import('./screens/RemiquatreScreen').then((m) => ({ default: m.RemiquatreScreen })));
/* Les pantalles d’«Altres jocs» es carreguen quan s’obren. */
const RemicodiScreen = lazy(() => import('./screens/RemicodiScreen').then((m) => ({ default: m.RemicodiScreen })));
const RemisospitaScreen = lazy(() => import('./screens/RemisospitaScreen').then((m) => ({ default: m.RemisospitaScreen })));
const RemisaltsScreen = lazy(() => import('./screens/RemisaltsScreen').then((m) => ({ default: m.RemisaltsScreen })));
const RemicollesScreen = lazy(() => import('./screens/RemicollesScreen').then((m) => ({ default: m.RemicollesScreen })));
const RemipilesScreen = lazy(() => import('./screens/RemipilesScreen').then((m) => ({ default: m.RemipilesScreen })));
const RemiventScreen = lazy(() => import('./screens/RemiventScreen').then((m) => ({ default: m.RemiventScreen })));
const RemipinyaScreen = lazy(() => import('./screens/RemipinyaScreen').then((m) => ({ default: m.RemipinyaScreen })));
const RemierugaScreen = lazy(() => import('./screens/RemierugaScreen').then((m) => ({ default: m.RemierugaScreen })));
const RemiplecScreen = lazy(() => import('./screens/RemiplecScreen').then((m) => ({ default: m.RemiplecScreen })));
const RemihortScreen = lazy(() => import('./screens/RemihortScreen').then((m) => ({ default: m.RemihortScreen })));
const RemimollScreen = lazy(() => import('./screens/RemimollScreen').then((m) => ({ default: m.RemimollScreen })));
const RemitruitaScreen = lazy(() => import('./screens/RemitruitaScreen').then((m) => ({ default: m.RemitruitaScreen })));
const RemisardanaScreen = lazy(() => import('./screens/RemisardanaScreen').then((m) => ({ default: m.RemisardanaScreen })));
const RemigraonsScreen = lazy(() => import('./screens/RemigraonsScreen').then((m) => ({ default: m.RemigraonsScreen })));
const RemicrackDiaScreen = lazy(() => import('./screens/RemicrackDiaScreen').then((m) => ({ default: m.RemicrackDiaScreen })));
/* El RemiGlífic (en proves), també a part: la pantalla i el catàleg de partides només es baixen si s'obre. */
const RemiglificScreen = lazy(() => import('./screens/RemiglificScreen').then((m) => ({ default: m.RemiglificScreen })));
function prefetchRemiCrack() {
  const go = () => void loadRemiCrack().catch(() => undefined);
  if ('requestIdleCallback' in window) window.requestIdleCallback(go, { timeout: 5000 });
  else setTimeout(go, 2500);
}

/** Pantalles: l'inici amb les tres maneres de jugar, la partida i les del repte, la lliga, la partida del dia i les classificacions. */
export type View =
  | 'home'
  | 'game'
  | 'repte'
  | 'lliga'
  | 'dia'
  | 'classificacions'
  | 'tv'
  | 'tretigis'
  | 'remicrack'
  | 'remidoku'
  | 'remiquatre'
  | 'remiponts'
  | 'remicodi'
  | 'remisospita'
  | 'remigraons'
  | 'togans'
  | 'remisalts'
  | 'remicolles'
  | 'remipiles'
  | 'remivent'
  | 'remipinya'
  | 'remisardana'
  | 'remitruita'
  | 'remieruga'
  | 'remimoll'
  | 'remihort'
  | 'remiplec'
  | 'remicrackdia'
  | 'remiglific';

export const CHALLENGE_KEY = 'remigi:repte';
export const LEAGUE_KEY = 'remigi:lliga';
export const DAILY_KEY = 'remigi:dia';

/**
 * Versió de la competició diària: canviar-la reinicia, un cop a cada aparell,
 * els resultats i les ratxes de la partida del dia (vegeu l'efecte de l'App).
 * '2': 2026-11-20, començar de zero amb el desempat i la dificultat setmanal.
 */
const DAILY_RESET_KEY = 'remigi:dia:reinici';
const DAILY_RESET = '2';

/** Els rivals de la partida del dia: els mateixos noms a tots els aparells. */
function dailyRivals(day: string, count: number): string[] {
  return pickPersonas(count, dayRng(day)).map((persona) => persona.name);
}

/** La partida que es juga ara: es torna a muntar (clau nova) a cada partida que comença. */
interface Play {
  key: number;
  mode: GameMode;
  setup: GameSetup;
  saved: SavedGame | null;
  /** Què diu a dalt a la dreta durant el repte i la lliga. */
  label?: string;
}

/*
 * Es desa dins d'un embolcall (`{ prefs }`) perquè `null` vol dir «encara no
 * se n'ha triat cap» i no es pot confondre amb «carregant».
 */
const parseFreePlayBox = (raw: string | null): { prefs: FreePlayPrefs | null } => {
  try {
    const value: unknown = raw ? JSON.parse(raw) : null;
    if (typeof value !== 'object' || value === null || !('prefs' in value)) return { prefs: null };
    const prefs = (value as { prefs: unknown }).prefs;
    return { prefs: prefs ? parseFreePlay(JSON.stringify(prefs)) : null };
  } catch {
    return { prefs: null };
  }
};

const challengeSession = (challenge: Challenge) => `${challenge.startedAt}#${challenge.games.length}`;
const leagueSession = (season: LeagueSeason) => `${season.seed}#${season.played}`;

/** Ja s'ha preguntat el nom a aquest compte de Google en aquest aparell. */
function wasNameAsked(uid: string): boolean {
  try {
    return localStorage.getItem(`remigi:nom-google:${uid}`) === '1';
  } catch {
    return false;
  }
}

function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Com t'ha anat una partida acabada: punts, si l'has guanyada i en quina posició has quedat. */
function lastGameOf(game: GameState): LastGame {
  const scores = finalScores(game);
  const mine = scores.find((score) => score.playerId === game.players[0]?.id)?.points ?? 0;
  const place = [...scores].sort((a, b) => b.points - a.points).findIndex((score) => score.points === mine) + 1;
  // Per cadires: tu primer i després els rivals, en l'ordre de la partida.
  const byId = new Map(scores.map((score) => [score.playerId, score.points]));
  const winner = Math.max(0, game.players.findIndex((player) => player.id === game.winnerId));
  return {
    points: mine,
    won: humanWon(game),
    place: Math.max(1, place),
    players: scores.length,
    scores: game.players.map((player) => byId.get(player.id) ?? 0),
    tilesLeft: game.players.map((player) => player.rack.length),
    winner,
    blocked: (game.players[winner]?.rack.length ?? 0) > 0,
    turns: game.turn,
  };
}

/**
 * En obrir l'app surten les tres maneres de jugar: a l'esquerra el joc lliure
 * (la partida de sempre), al mig el repte i a la dreta la lliga. Cada mode té
 * la seva partida a mitges, i es reprèn en tornar-hi.
 */
/**
 * L'enllaç nou porta el mode a la ruta. Els enllaços antics amb
 * `?partida=<quina>` també funcionen i es treuen de l'adreça en obrir-se.
 */
function takeSharedLink(which: SharedMode): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const url = new URL(window.location.href);
    const mode = modeFromSharePath(url.pathname);
    if (mode) return mode === which;
    const key = url.searchParams.get('partida');
    if (key !== which && !(which === 'remicodi' && key === 'remicode')) return false;
    url.searchParams.delete('partida');
    window.history.replaceState(null, '', url.toString());
    return true;
  } catch {
    return false;
  }
}

export function App() {
  /* Les peces de música no es desen: s'esborren les que s'havien desat abans. */
  useEffect(() => {
    try {
      forgetComposedMusic(window.localStorage);
    } catch {
      // Sense emmagatzematge no hi ha res a esborrar.
    }
  }, []);
  /* Els enllaços compartits obren directament la modalitat que indiquen. */
  const [view, setView] = useState<View>(() =>
    takeSharedLink('tretigis') ? 'tretigis' : takeSharedLink('remicrack') ? 'remicrack' : takeSharedLink('remidoku') ? 'remidoku' : takeSharedLink('remiponts') ? 'remiponts' : takeSharedLink('remiquatre') ? 'remiquatre' : takeSharedLink('remicodi') ? 'remicodi' : takeSharedLink('remisospita') ? 'remisospita' : takeSharedLink('remigraons') ? 'remigraons' : takeSharedLink('togans') ? 'togans' : takeSharedLink('remisalts') ? 'remisalts' : takeSharedLink('remicolles') ? 'remicolles' : takeSharedLink('remipiles') ? 'remipiles' : takeSharedLink('remivent') ? 'remivent' : takeSharedLink('remipinya') ? 'remipinya' : takeSharedLink('remisardana') ? 'remisardana' : takeSharedLink('remitruita') ? 'remitruita' : takeSharedLink('remieruga') ? 'remieruga' : takeSharedLink('remimoll') ? 'remimoll' : takeSharedLink('remihort') ? 'remihort' : takeSharedLink('remiplec') ? 'remiplec' : takeSharedLink('remicrackdia') ? 'remicrackdia' : takeSharedLink('remiglific') ? 'remiglific' : 'home',
  );
  const [glyphToday, setGlyphToday] = useState(false);
  // L'Aventura té el seu propi mapa, tauler i colors. El RemiCrack del dia sí que segueix el perfil.
  const [music] = useMusicPrefs();
  const perfil = view === 'remicrack' ? undefined : music.edat;
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (perfil) root.dataset.perfil = perfil;
    updateThemeColor();
    return () => {
      delete root.dataset.perfil;
    };
  }, [perfil]);
  const [openDaily, setOpenDaily] = useState(() => takeSharedLink('dia'));
  const [statsOpen, setStatsOpen] = useState(false);
  /* La configuració general (la roda): es pinta a sobre, com l'historial. */
  const [settingsOpen, setSettingsOpen] = useState(false);
  /* El tutorial de com es juga (una finestra a sobre de l'inici). */
  const [tutorialOpen, setTutorialOpen] = useState(false);
  /* La partida gravada que s'ha d'obrir en entrar a la Remigi TV (des del final de partida o l'historial). */
  const [tvEntry, setTvEntry] = useState<string | null>(null);
  /* La pestanya del rànquing que s'obre a la pantalla del dia (des del Tretigis, la seva). */
  const [rankingTab, setRankingTab] = useState<RankingTab>('avui');
  const [play, setPlay] = useState<Play | null>(null);
  const [finish, setFinish] = useState<ModeFinish | null>(null);
  /* La comprovació del resultat del dia al compte (vegeu `useCloudSync`). */
  const checkDailyRef = useRef<() => Promise<boolean>>(() => Promise.resolve(false));
  const playKey = useRef(0);
  const profile = useProfile();
  const savedGames = useSavedGames();
  const [tileStyle, setTileStyle] = useTileStyle();
  const freePlay = usePersisted(FREE_PLAY_KEY, parseFreePlayBox);
  const challenge = usePersisted(CHALLENGE_KEY, parseChallengeState);
  const league = usePersisted(LEAGUE_KEY, parseLeagueState);
  const daily = usePersisted(DAILY_KEY, parseDailyState);
  // A l'inici també: Firebase s'ha de tenir carregat abans de tocar «Entra»
  // (Safari a l'iPhone només obre la finestra de Google dins del mateix toc).
  const cloud = useCloud(
    view === 'home' || view === 'remidoku' || view === 'remicolles' || view === 'remiquatre' || view === 'remiglific' || view === 'dia' || view === 'classificacions' || play?.mode === 'dia',
  );
  const [rankingVersion, setRankingVersion] = useState(0);
  /* El RemiCrack es baixa en segon pla un cop l'inici ja és a la pantalla (vegeu `prefetchRemiCrack`). */
  useEffect(() => {
    if (import.meta.env.PROD) prefetchRemiCrack();
  }, []);

  /*
   * Reinici de la competició diària per a tothom (un sol cop per aparell,
   * `DAILY_RESET`): fora els resultats, les ratxes, la partida del dia a
   * mitges, el pla del dia i els rànquings desats. El nivell i la lliga no es
   * toquen. Va de la mà d'esborrar `dia` i `jugadors` a Firestore.
   */
  const dailyLoadedOnce = daily.value !== null && !savedGames.loading;
  const clearSavedGame = savedGames.clear;
  useEffect(() => {
    if (!dailyLoadedOnce) return;
    try {
      if (localStorage.getItem(DAILY_RESET_KEY) === DAILY_RESET) return;
      localStorage.setItem(DAILY_RESET_KEY, DAILY_RESET);
      localStorage.removeItem('remigi:dia:pla');
      localStorage.removeItem('remigi:rellotge:dia');
    } catch {
      return;
    }
    daily.update(() => EMPTY_DAILY);
    clearSavedGame('dia');
    clearRankingCache();
  }, [dailyLoadedOnce, daily, clearSavedGame]);

  /*
   * A l'inici i a la pantalla del dia, un repintat cada mig minut: el compte
   * enrere avança i, a mitjanit de Barcelona, surt sola la partida nova.
   */
  const [, setClockTick] = useState(0);
  const showsDay = view === 'home' || view === 'dia';
  useEffect(() => {
    if (!showsDay) return;
    const timer = setInterval(() => setClockTick((n) => n + 1), 30_000);
    return () => clearInterval(timer);
  }, [showsDay]);
  const elTaulerHome = useMemo(() => (typeof window === 'undefined' ? null : readElTaulerHome(safeLocalStorage())), []);
  const [pendingProgress, setPendingProgress] = useState<ProfileProgress | null>(() =>
    typeof window === 'undefined' ? null : parseProfileTransferUrl(window.location.href),
  );

  /*
   * El perfil es crea sol la primera vegada, amb un nom de casa. El nom es
   * canvia quan es vulgui des del menú del jugador.
   */
  const { loading: profileLoading, profile: loadedProfile, setName } = profile;
  useEffect(() => {
    if (!profileLoading && !loadedProfile) void setName('Jugador');
  }, [profileLoading, loadedProfile, setName]);

  /*
   * Les preferències del joc lliure. Si no se n'han desat mai però hi ha una
   * partida lliure a mitges (d'abans que existissin), es dedueixen d'aquella.
   */
  const freePrefs: FreePlayPrefs =
    freePlay.value?.prefs ??
    (savedGames.saved.lliure ? prefsFromSetup(savedGames.saved.lliure.setup) : DEFAULT_FREE_PLAY);

  const launch = useCallback((mode: GameMode, setup: GameSetup, saved: SavedGame | null, label?: string) => {
    playKey.current += 1;
    setPlay({ key: playKey.current, mode, setup, saved, label });
    setFinish(null);
    setStatsOpen(false);
    setSettingsOpen(false);
    setTutorialOpen(false);
    setView('game');
  }, []);

  const goTo = useCallback(
    (next: Exclude<View, 'game'>) => {
      setPlay(null);
      setFinish(null);
      setStatsOpen(false);
      setSettingsOpen(false);
      setTutorialOpen(false);
      setGlyphToday(false);
      savedGames.refresh();
      setView(next);
    },
    [savedGames],
  );

  /** Obre les classificacions de tots els jocs per la del joc d'on es ve. */
  const openRanking = useCallback((tab: RankingTab) => {
    setRankingTab(tab);
    setView('classificacions');
  }, []);

  /** Obre la Remigi TV directament amb una partida gravada. */
  const watchOnTv = useCallback(
    (id: string) => {
      setTvEntry(id);
      goTo('tv');
    },
    [goTo],
  );

  /* ---------- Joc lliure ---------- */

  const saveFreeSetup = useCallback(
    (setup: GameSetup) => {
      freePlay.update({ prefs: prefsFromSetup(setup) });
    },
    [freePlay],
  );

  const startFree = useCallback(async () => {
    const current = profile.profile;
    if (!current) return;
    const saved = await savedGames.load('lliure');
    /*
     * Sempre amb els rivals i el nivell que el jugador havia triat: la partida
     * a mitges, si n'hi ha, i si no una de nova amb les seves preferències (en
     * automàtic, al nivell on el va deixar l'última partida lliure).
     */
    const setup = saved ? { ...saved.setup, mode: 'lliure' as const } : setupFromPrefs(freePrefs, current);
    saveFreeSetup(setup);
    launch('lliure', setup, saved);
  }, [profile.profile, savedGames, freePrefs, saveFreeSetup, launch]);

  /* ---------- Repte ---------- */

  const playChallenge = useCallback(async () => {
    const current = challenge.get()?.current;
    const player = profile.profile;
    if (!current || isDone(current) || !player) return;
    const session = challengeSession(current);
    const label = `Repte · partida ${current.games.length + 1} de ${current.config.games} · ${signed(challengeTotal(current))} punts`;
    const saved = await savedGames.load('repte');
    if (saved && saved.setup.session === session) {
      launch('repte', saved.setup, saved, label);
      return;
    }
    const { level, opponents } = current.config;
    // Els rivals del repte són sempre els mateixos (els d'abans no en tenien: se'ls tria ara).
    let rivals = current.rivals;
    if (rivals.length !== opponents) {
      const names = pickPersonas(opponents).map((persona) => persona.name);
      rivals = challenge.update((state) => withRivals(state, names))?.current?.rivals ?? names;
    }
    launch(
      'repte',
      {
        mode: 'repte',
        playerName: player.name,
        opponents: Array.from({ length: opponents }, () => level),
        opponentNames: rivals,
        auto: false,
        session,
      },
      null,
      label,
    );
  }, [challenge, profile.profile, savedGames, launch]);

  const beginChallenge = useCallback(
    (config: ChallengeConfig) => {
      // Els rivals del repte es trien ara i són els mateixos a totes les partides.
      const rivals = pickPersonas(config.opponents).map((persona) => persona.name);
      challenge.update((state) => startChallenge(state, config, new Date(), rivals));
      savedGames.clear('repte');
      void playChallenge();
    },
    [challenge, savedGames, playChallenge],
  );

  const quitChallenge = useCallback(() => {
    challenge.update(abandonChallenge);
    savedGames.clear('repte');
  }, [challenge, savedGames]);

  const challengeFinish = useCallback(
    (state: ChallengeState, lastGame?: LastGame): ModeFinish | null => {
      const current = state.current;
      if (!current || current.games.length === 0) return null;
      const done = isDone(current);
      return {
        body: (
          <div className="final-repte">
            <p className="final-mode-titol">
              Repte · partida {current.games.length} de {current.config.games}
            </p>
            <RepteCarousel challenge={current} playerName={profile.profile?.name ?? 'Tu'} history={state.history} />
          </div>
        ),
        primary: done
          ? { label: 'Resultat del repte', run: () => goTo('repte') }
          : {
              label: `Següent partida (${current.games.length + 1} de ${current.config.games})`,
              run: () => void playChallenge(),
            },
        /*
         * Com a la lliga: entre partida i partida, 30 segons de relax amb
         * música i la següent comença sola. L'última partida acaba amb el
         * resum de sempre i el resultat del repte.
         */
        interlude:
          done || !lastGame ? undefined : (
            <RepteInterlude
              state={state}
              playerName={profile.profile?.name ?? 'Tu'}
              onPlayNow={() => void playChallenge()}
              onChallenge={() => goTo('repte')}
              onHome={() => goTo('home')}
            />
          ),
      };
    },
    [goTo, playChallenge, profile.profile],
  );

  /* ---------- Lliga ---------- */

  const playRound = useCallback(async () => {
    const state = league.get();
    const player = profile.profile;
    if (!state || !player) return;
    if (needsPlacement(state)) {
      const placement = state.career.placement ?? { seed: randomSeed(), results: [] };
      if (!state.career.placement) league.update({ ...state, career: { ...state.career, placement } });
      const session = placementSession(placement);
      const label = `Calibratge · partida ${placement.results.length + 1}/${PLACEMENT_ROUNDS}`;
      const saved = await savedGames.load('lliga');
      if (saved && saved.setup.session === session) {
        launch('lliga', saved.setup, saved, label);
        return;
      }
      const rating = placementRating(placement.results);
      const level = difficultyForRating(rating);
      launch('lliga', {
        mode: 'lliga', playerName: player.name, opponents: [level, level],
        opponentRatings: [rating, rating], auto: false, session,
      }, null, label);
      return;
    }
    const season = state.season;
    if (!season || isFinished(season)) return;
    const session = leagueSession(season);
    const label = `${season.name} · jornada ${season.played + 1}/${season.config.rounds}`;
    const saved = await savedGames.load('lliga');
    const rivals = yourTable(season);
    if (saved && saved.setup.session === session) {
      // Els rivals amb els noms d'ara: una jornada desada abans que la lliga
      // en canviés els noms (castellans → catalans) duu els d'abans.
      const current = withOpponentNames(saved, rivals.map((rival) => rival.name));
      launch('lliga', current.setup, current, label);
      return;
    }
    launch(
      'lliga',
      {
        mode: 'lliga',
        playerName: player.name,
        opponents: rivals.map((rival) => difficultyForRating(rival.rating)),
        opponentRatings: rivals.map((rival) => rival.rating),
        opponentNames: rivals.map((rival) => rival.name),
        auto: false,
        session,
      },
      null,
      label,
    );
  }, [league, profile.profile, savedGames, launch]);

  const startSeason = useCallback(
    (config: LeagueConfig, local = false) => {
      league.update((state) => {
        const tier = local ? 0 : state.career.tier;
        const { placement, ...previous } = state.career;
        const reset = local && (!needsPlacement(state) || !!placement);
        return {
          career: {
            ...previous, entered: true, config, tier, bestTier: Math.max(previous.bestTier, tier),
            ...(reset ? { restarts: (previous.restarts ?? 0) + 1 } : {}),
          },
          season: createSeason({
            tier,
            config,
            home: state.career.home,
            seed: randomSeed(),
            exclude: state.career.recentNames,
          }),
        };
      });
      savedGames.clear('lliga');
    },
    [league, savedGames],
  );

  const abandonSeason = useCallback(() => {
    league.update((state) => ({ career: { ...state.career, entered: true }, season: null }));
    savedGames.clear('lliga');
  }, [league, savedGames]);

  const setHome = useCallback(
    (home: LeagueHome | null) => {
      league.update((state) => {
        const career = { ...state.career, home: home ?? state.career.home, homeAsked: true };
        let season = state.season;
        /*
         * Una temporada que encara no ha començat es torna a sortejar amb el
         * lloc nou: noms de la lliga i dels rivals del lloc on jugues.
         */
        if (home && season && season.played === 0 && savedGames.saved.lliga?.setup.session !== leagueSession(season)) {
          season = createSeason({
            tier: season.tier,
            config: season.config,
            home,
            seed: randomSeed(),
            exclude: state.career.recentNames,
          });
          savedGames.clear('lliga');
        }
        return { career, season };
      });
    },
    [league, savedGames],
  );

  const leagueFinish = useCallback(
    (state: LeagueState): ModeFinish | null => {
      const season = state.season;
      if (!season || season.played === 0) return null;
      const result = season.results.find((r) => r.round === season.played - 1 && r.ids.includes(YOU));
      if (!result) return null;
      const me = result.ids.indexOf(YOU);
      const place = [...result.scores].sort((a, b) => b - a).indexOf(result.scores[me]) + 1;
      const done = isFinished(season);
      const record = done ? state.career.seasons[0] : undefined;
      return {
        body: (
          <div className="final-lliga">
            <p className="final-mode-titol">
              {season.name} · jornada {season.played} de {season.config.rounds}
            </p>
            <p>
              Has quedat <strong>{ordinal(place)}</strong> de {result.ids.length} a la taula:{' '}
              {tablePoints(result.scores)[me] > 0 ? (
                <>
                  <strong>+{leaguePoints(tablePoints(result.scores)[me])} punts</strong> de lliga.
                </>
              ) : (
                <>cap punt de lliga.</>
              )}
            </p>
            <p>
              Classificació: <strong>{ordinal(rankOf(season))}</strong> de {season.config.players}
              {done ? ' · temporada acabada' : ''}.
            </p>
            {/* La teva taula amb l'acumulat de la temporada (des de la segona jornada). */}
            <LeagueScoreboard
              rows={tableScoreboard(season, season.played - 1, profile.profile?.name ?? 'Tu')}
              round={season.played}
            />
            {record && (
              <p className="final-lliga-moviment">
                {movementText(record.tier, record.nextTier, record.movement, state.career.home)}
              </p>
            )}
          </div>
        ),
        primary: {
          label: done ? 'Veure el final de la temporada' : 'Veure la classificació',
          run: () => goTo('lliga'),
        },
        /*
         * Entre jornada i jornada, 30 segons de relax amb música i la següent
         * comença sola. L'última jornada acaba amb el resum de sempre i el
         * final de la temporada.
         */
        interlude: done ? undefined : (
          <LeagueInterlude
            season={season}
            playerName={profile.profile?.name ?? 'Tu'}
            home={state.career.home}
            onPlayNow={() => void playRound()}
            onStandings={() => goTo('lliga')}
            onHome={() => goTo('home')}
          />
        ),
      };
    },
    [goTo, playRound, profile.profile],
  );

  /* ---------- Partida del dia ---------- */

  const playDaily = useCallback(async () => {
    const player = profile.profile;
    if (!player || !daily.get()) return;
    const today = dayKey();
    /*
     * Amb compte de Google, abans de jugar es mira si avui ja s'ha jugat en
     * un altre aparell: llavors es porta el resultat i no es torna a jugar.
     */
    if (!resultFor(daily.get() ?? EMPTY_DAILY, today)) await checkDailyRef.current();
    const state = daily.get();
    if (!state) return;
    // Només es juga un cop al dia: si ja està feta, es veu el resultat.
    if (resultFor(state, today)) {
      goTo('dia');
      return;
    }
    const label = `Partida del dia #${dayNumber(today)} · ${dailyDifficulty(today).dayName} · ${dailyDifficulty(today).label}`;
    const saved = await savedGames.load('dia');
    if (saved && saved.setup.session === today) {
      launch('dia', saved.setup, saved, label);
      return;
    }
    /*
     * La dificultat del dia de la setmana, i la barreja triada perquè sempre
     * es pugui obrir (vegeu `dia/plan.ts`).
     */
    const plan = dailyPlan(today);
    const { difficulty } = plan;
    const rivals = dailyRivals(today, difficulty.opponents);
    launch(
      'dia',
      {
        mode: 'dia',
        playerName: player.name,
        opponents: rivals.map(() => difficultyKeyOf(difficulty)),
        opponentRatings: rivals.map(() => difficulty.rating),
        opponentNames: rivals,
        auto: false,
        session: today,
        seed: plan.seed,
      },
      null,
      label,
    );
  }, [daily, profile.profile, savedGames, launch, goTo]);

  /* L'enllaç compartit de la partida del dia: en acabar de carregar, a jugar. */
  const dailyLoaded = daily.value !== null && profile.profile !== null && !savedGames.loading;
  useEffect(() => {
    if (!openDaily || !dailyLoaded) return;
    setOpenDaily(false);
    void playDaily();
  }, [openDaily, dailyLoaded, playDaily]);

  const dailyFinish = useCallback(
    (state: DailyState, result: DailyResult): ModeFinish => {
      return {
        body: (
          <div className="final-dia">
            <DayPlace result={result} />
          </div>
        ),
        hero: dailyHero(result),
        share: <ShareButton state={state} result={result} />,
        primary: { label: 'Veure el rànquing', run: () => goTo('dia') },
      };
    },
    [goTo],
  );

  /*
   * Firebase publica els rànquings. El progrés privat és opcional i va al Drive del jugador.
   */
  const clearSaved = savedGames.clear;
  const [nameAskedFor, setNameAskedFor] = useState<string | null>(null);
  const markNameAsked = useCallback((uid: string) => {
    setNameAskedFor(uid);
    try {
      localStorage.setItem(`remigi:nom-google:${uid}`, '1');
    } catch {
      // Sense emmagatzematge, es tornarà a preguntar la propera vegada.
    }
  }, []);
  /*
   * El resultat del dia ha arribat d'un altre aparell: si aquí la partida
   * d'aquell dia era oberta (o a mitges), es tanca i es mostra el resultat.
   */
  const playRef = useRef(play);
  playRef.current = play;
  const finishRef = useRef(finish);
  finishRef.current = finish;
  const onDailyAdopted = useCallback(
    (day: string) => {
      const current = playRef.current;
      if (current?.mode === 'dia' && current.setup.session === day) {
        if (!finishRef.current) {
          goTo('dia');
          return;
        }
        // Acabada aquí just després que a l'altre aparell: compta la d'allà.
        const state = daily.get();
        const result = state ? resultFor(state, day) : null;
        if (state && result) setFinish(dailyFinish(state, result));
      } else if (savedGames.saved.dia?.setup.session === day) clearSaved('dia');
    },
    [goTo, clearSaved, savedGames.saved.dia, daily, dailyFinish],
  );
  const { ready: cloudReady, checkDaily } = useCloudSync({
    uid: cloud.user?.uid ?? null,
    profile: profile.profile,
    daily,
    onRankingChange: useCallback(() => setRankingVersion((v) => v + 1), []),
    onDailyAdopted,
  });
  useMiniGameSync(cloudReady ? cloud.user?.uid ?? null : null, profile.profile?.name);
  checkDailyRef.current = checkDaily;

  /*
   * La partida del dia a mitges d'un dia que ja té resultat (jugada en un
   * altre aparell) ja no serveix: fora, un cop no és a la pantalla.
   */
  const savedDiaSession = savedGames.saved.dia?.setup.session;
  useEffect(() => {
    if (view === 'game' || !savedDiaSession || !daily.value) return;
    if (resultFor(daily.value, savedDiaSession)) clearSaved('dia');
  }, [view, savedDiaSession, daily.value, clearSaved]);

  /* ---------- Final de partida ---------- */

  /*
   * Cada partida acabada del repte o la lliga s'apunta un sol cop: la sessió
   * de la partida ha de ser la partida o la jornada que toca ara mateix.
   */
  const onFinished = useCallback(
    (game: GameState, setup: GameSetup) => {
      if (setup.mode === 'repte') {
        const current = challenge.get()?.current;
        if (!current || isDone(current) || setup.session !== challengeSession(current)) return;
        const last = lastGameOf(game);
        // La puntuació de tothom només si la partida és dels rivals del repte.
        const sameRivals =
          current.rivals.length > 0 &&
          game.players.length === current.rivals.length + 1 &&
          current.rivals.every((name, i) => game.players[i + 1]?.name === name);
        const extra = sameRivals
          ? { scores: last.scores, tilesLeft: last.tilesLeft, winner: last.winner, blocked: last.blocked, turns: last.turns }
          : {};
        const next = challenge.update((state) => addGame(state, { points: last.points, won: last.won, ...extra }));
        if (next) setFinish(challengeFinish(next, last));
      } else if (setup.mode === 'lliga') {
        const state = league.get();
        const season = state?.season;
        if (!state) return;
        const byId = new Map(finalScores(game).map((score) => [score.playerId, score.points]));
        const scores = game.players.map((player) => byId.get(player.id) ?? 0);
        if (needsPlacement(state)) {
          const next = recordPlacement(state, setup.session, scores);
          if (next === state || !next.career.placement) return;
          league.update(next);
          const results = next.career.placement.results;
          const done = results.length === PLACEMENT_ROUNDS;
          setFinish({
            body: (
              <div className="final-calibratge">
                <p className="final-mode-titol">Calibratge · partida {results.length} de {PLACEMENT_ROUNDS}</p>
                <p>Has sumat {leaguePoints(results[results.length - 1])} de 2 punts possibles.</p>
                {done && <strong>Començaràs a la {tierName(next.career.tier, next.career.home)}</strong>}
              </div>
            ),
            primary: {
              label: done ? 'Veure la lliga inicial' : 'Següent partida de calibratge',
              run: () => done ? goTo('lliga') : void playRound(),
            },
          });
          return;
        }
        if (!season || isFinished(season) || setup.session !== leagueSession(season)) return;
        const played = recordRound(season, scores);
        const career = isFinished(played) ? closeSeason(state.career, played) : state.career;
        const next = league.update({ career, season: played });
        if (next) setFinish(leagueFinish(next));
      } else if (setup.mode === 'dia') {
        /*
         * La partida compta per al dia en què es va començar, un sol cop: la
         * primera que s'acaba. Jugades: els teus torns; punts: els que et
         * quedaven a la mà.
         */
        const day = setup.session;
        const state = daily.get();
        if (!state || !isDayKey(day)) return;
        const existing = resultFor(state, day);
        if (existing) {
          setFinish(dailyFinish(state, existing));
          return;
        }
        const players = game.players.length;
        const result: DailyResult = {
          day,
          won: humanWon(game),
          moves: humanMoves(game.turn, players, firstPlayerOf(game.turn, game.currentPlayer, players)),
          points: rackPoints(game.players[0]?.rack ?? []),
          // El desempat: el que els quedava als rivals.
          rivals: game.players.slice(1).reduce((sum, player) => sum + rackPoints(player.rack), 0),
        };
        const next = daily.update((current) => recordResult(current, result));
        if (next) setFinish(dailyFinish(next, result));
      }
    },
    [challenge, league, daily, challengeFinish, leagueFinish, dailyFinish, goTo, playRound],
  );

  if (
    profile.loading ||
    savedGames.loading ||
    !profile.profile ||
    !freePlay.value ||
    !challenge.value ||
    !league.value ||
    !daily.value
  ) {
    return (
      <main className="app">
        <p className="muted">Carregant…</p>
      </main>
    );
  }

  /*
   * En entrar amb Google amb el nom de casa («Jugador»), es demana un cop amb
   * quin nom vol jugar, i es proposa el nom de pila del compte.
   */
  const showNameDialog =
    cloudReady &&
    cloud.user !== null &&
    profile.profile.name === 'Jugador' &&
    nameAskedFor !== cloud.user.uid &&
    !wasNameAsked(cloud.user.uid);

  const { season, career } = league.value;
  const session = season ? leagueSession(season) : career.placement && placementSession(career.placement);
  const hasSavedLeague = !!session && savedGames.saved.lliga?.setup.session === session;
  const liveLeague = play?.mode === 'lliga' && !finish && play.setup.session === session;
  const inGame = view === 'game' && play !== null;
  const today = dayKey();
  /* L'historial o la configuració, a sobre de la pantalla d'on es ve (que no es desmunta si és la partida). */
  const overlay = statsOpen || settingsOpen;
  const openSettings = () => {
    setStatsOpen(false);
    setSettingsOpen(true);
  };
  const openHistory = () => {
    setSettingsOpen(false);
    setStatsOpen(true);
  };
  const classes = [(inGame || view === 'remiglific') && !overlay ? 'app app-joc' : view === 'tv' && !overlay ? 'app app-tv' : 'app'];
  if (settingsOpen) classes.push('app-configuracio');
  if (tileStyle === 'invers') classes.push('fitxes-inverses');

  function clearTransferUrl() {
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', stripProfileTransferParams(window.location.href));
    }
    setPendingProgress(null);
  }

  async function importProgress() {
    if (!pendingProgress) return;
    await profile.setProgress(pendingProgress);
    clearTransferUrl();
  }

  return (
    <CloudContext.Provider value={cloud}>
      <DriveProvider uid={cloud.user?.uid ?? null} safe={!play && !overlay && view === 'home'}>
    <ChallengeNavigation.Provider value={goTo}>
    <main className={classes.join(' ')}>
      {/*
       * La partida no es desmunta en anar a l'historial: es continua veient
       * exactament on era en tornar. Per això l'historial es pinta a sobre.
       */}
      {inGame && play && (
        <div style={{ display: overlay ? 'none' : 'contents' }}>
          <GameScreen
            key={play.key}
            setup={play.setup}
            resume={play.saved?.game}
            resumeOwners={play.saved?.owners}
            resumeMisses={play.saved?.misses}
            resumeRackOrder={play.saved?.rackOrder}
            resumeRackSortBy={play.saved?.rackSortBy}
            resumeDraft={play.saved?.draft}
            resumeDrawnTileId={play.saved?.drawnTileId}
            resumeTv={play.saved?.tv}
            profile={profile}
            savedGame={savedGames.forMode(play.mode)}
            onHistory={() => setStatsOpen(true)}
            tileStyle={tileStyle}
            onTileStyle={setTileStyle}
            mode={play.mode}
            onHome={() => goTo('home')}
            onFinished={onFinished}
            finish={finish}
            modeLabel={play.label}
            onFreeSetup={saveFreeSetup}
            onWatchTv={watchOnTv}
          />
        </div>
      )}

      {!overlay && view === 'home' && (
        <HomeScreen
          profile={profile.profile}
          freePrefs={freePrefs}
          savedFree={savedGames.saved.lliure}
          savedRepte={savedGames.saved.repte !== null}
          savedLliga={hasSavedLeague}
          challenge={challenge.value}
          league={league.value}
          daily={daily.value}
          today={today}
          savedDia={savedGames.saved.dia !== null && savedGames.saved.dia.setup.session === today}
          onDaily={() => void playDaily()}
          onDailyRanking={() => openRanking('avui')}
          cloud={cloud}
          onFree={() => void startFree()}
          onChallenge={() => setView('repte')}
          onLeague={() => setView('lliga')}
          onHistory={openHistory}
          onSettings={openSettings}
          onTutorial={() => setTutorialOpen(true)}
          onTv={() => {
            setTvEntry(null);
            setView('tv');
          }}
          onTretigis={() => setView('tretigis')}
          onTretigisRanking={() => openRanking('tretigis')}
          tretigisRecord={readTretigisRecord()}
          onRemiCrack={() => setView('remicrack')}
          onRemidoku={() => setView('remidoku')}
          onRemidokuRanking={() => openRanking('remidoku')}
          onRemiponts={() => setView('remiponts')}
          onRemiquatre={() => setView('remiquatre')}
          onRemicodi={() => setView('remicodi')}
          onRemisospita={() => setView('remisospita')}
          onRemigraons={() => setView('remigraons')}
          onTogans={() => setView('togans')}
          onRemisalts={() => setView('remisalts')}
          onRemicolles={() => setView('remicolles')}
          onRemipiles={() => setView('remipiles')}
          onRemivent={() => setView('remivent')}
          onRemipinya={() => setView('remipinya')}
          onRemisardana={() => setView('remisardana')}
          onRemitruita={() => setView('remitruita')}
          onRemieruga={() => setView('remieruga')}
          onRemimoll={() => setView('remimoll')}
          onRemihort={() => setView('remihort')}
          onRemiplec={() => setView('remiplec')}
          onRemicrackDia={() => setView('remicrackdia')}
          onRemiglific={() => { setGlyphToday(true); setView('remiglific'); }}
        />
      )}

      {!overlay && view === 'tretigis' && (
        <FirstPlay game="tretigis">
          <TretigisScreen
            playerName={profile.profile?.name ?? ''}
            onHome={() => goTo('home')}
            onRanking={() => openRanking('tretigis')}
          />
        </FirstPlay>
      )}

      {/* A l'app RemiCrack instal·lada, el joc és tota l'app: no hi ha tornada a l'inici del Remigi. */}
      {!overlay && view === 'remicrack' && (
        <FirstPlay game="remicrack">
          <Suspense fallback={<div className="rc-carrega" role="status" aria-label="Carregant el RemiCrack" />}>
            <RemiCrackScreen
              onHome={isInstalledRemiCrack() ? undefined : () => goTo('home')}
              playerName={profile.profile?.name ?? ''}
            />
          </Suspense>
        </FirstPlay>
      )}

      {!overlay && view === 'remidoku' && (
        <FirstPlay game="remidoku">
          <Suspense fallback={<div className="rd-carrega" role="status" aria-label="Carregant el Remidoku" />}>
            <RemidokuScreen onHome={() => goTo('home')} onRanking={() => openRanking('remidoku')} />
          </Suspense>
        </FirstPlay>
      )}

      {!overlay && view === 'remicodi' && (
        <FirstPlay game="remicodi">
          <Suspense fallback={<div className="rrq-carrega" role="status" aria-label="Carregant el RemiCodi" />}>
            <RemicodiScreen onHome={() => goTo('home')} tileStyle={tileStyle} onTileStyle={setTileStyle} />
          </Suspense>
        </FirstPlay>
      )}

      {!overlay && view === 'remisospita' && (
        <FirstPlay game="remisospita">
          <Suspense fallback={<div className="rrq-carrega" role="status" aria-label="Carregant el RemiSospita" />}>
            <RemisospitaScreen onHome={() => goTo('home')} />
          </Suspense>
        </FirstPlay>
      )}

      {!overlay && view === 'remigraons' && (
        <FirstPlay game="remigraons">
          <Suspense fallback={<div className="rrq-carrega" role="status" aria-label="Carregant el RemiGraons" />}>
            <RemigraonsScreen onHome={() => goTo('home')} />
          </Suspense>
        </FirstPlay>
      )}

      {!overlay && view === 'togans' && (
        <FirstPlay game="togans">
          <Suspense fallback={<div className="rrq-carrega" role="status" aria-label="Carregant Togans" />}>
            <RemigraonsScreen mode="togans" onHome={() => goTo('home')} />
          </Suspense>
        </FirstPlay>
      )}

      {!overlay && view === 'remisalts' && (
        <FirstPlay game="remisalts">
          <Suspense fallback={<div className="rrq-carrega" role="status" aria-label="Carregant el RemiSalts" />}>
            <RemisaltsScreen onHome={() => goTo('home')} />
          </Suspense>
        </FirstPlay>
      )}

      {!overlay && view === 'remicolles' && (
        <FirstPlay game="remicolles">
          <Suspense fallback={<div className="rrq-carrega" role="status" aria-label="Carregant el RemiColles" />}>
            <RemicollesScreen onHome={() => goTo('home')} onRanking={() => openRanking('remicolles')} />
          </Suspense>
        </FirstPlay>
      )}

      {!overlay && view === 'remipiles' && (
        <FirstPlay game="remipiles">
          <Suspense fallback={<div className="rrq-carrega" role="status" aria-label="Carregant el RemiPiles" />}>
            <RemipilesScreen onHome={() => goTo('home')} />
          </Suspense>
        </FirstPlay>
      )}

      {!overlay && view === 'remivent' && (
        <FirstPlay game="remivent">
          <Suspense fallback={<div className="rrq-carrega" role="status" aria-label="Carregant el RemiVent" />}>
            <RemiventScreen onHome={() => goTo('home')} />
          </Suspense>
        </FirstPlay>
      )}

      {!overlay && view === 'remipinya' && (
        <FirstPlay game="remipinya">
          <Suspense fallback={<div className="rrq-carrega" role="status" aria-label="Carregant el RemiPinya" />}>
            <RemipinyaScreen onHome={() => goTo('home')} />
          </Suspense>
        </FirstPlay>
      )}
      {!overlay && view === 'remiplec' && (
        <FirstPlay game="remiplec">
          <Suspense fallback={<div className="rrq-carrega" role="status" aria-label="Carregant el RemiPlec" />}>
            <RemiplecScreen onHome={() => goTo('home')} />
          </Suspense>
        </FirstPlay>
      )}
      {!overlay && view === 'remihort' && (
        <FirstPlay game="remihort">
          <Suspense fallback={<div className="rrq-carrega" role="status" aria-label="Carregant el RemiHort" />}>
            <RemihortScreen onHome={() => goTo('home')} />
          </Suspense>
        </FirstPlay>
      )}
      {!overlay && view === 'remimoll' && (
        <FirstPlay game="remimoll">
          <Suspense fallback={<div className="rrq-carrega" role="status" aria-label="Carregant el RemiMoll" />}>
            <RemimollScreen onHome={() => goTo('home')} />
          </Suspense>
        </FirstPlay>
      )}
      {!overlay && view === 'remieruga' && (
        <FirstPlay game="remieruga">
          <Suspense fallback={<div className="rrq-carrega" role="status" aria-label="Carregant el RemiEruga" />}>
            <RemierugaScreen onHome={() => goTo('home')} />
          </Suspense>
        </FirstPlay>
      )}
      {!overlay && view === 'remitruita' && (
        <FirstPlay game="remitruita">
          <Suspense fallback={<div className="rrq-carrega" role="status" aria-label="Carregant el RemiTruita" />}>
            <RemitruitaScreen onHome={() => goTo('home')} />
          </Suspense>
        </FirstPlay>
      )}
      {!overlay && view === 'remisardana' && (
        <FirstPlay game="remisardana">
          <Suspense fallback={<div className="rrq-carrega" role="status" aria-label="Carregant el RemiSardana" />}>
            <RemisardanaScreen onHome={() => goTo('home')} />
          </Suspense>
        </FirstPlay>
      )}

      {!overlay && view === 'remicrackdia' && (
        <FirstPlay game="remicrackdia">
          <Suspense fallback={<div className="rrq-carrega" role="status" aria-label="Carregant el RemiCrack del dia" />}>
            <RemicrackDiaScreen onHome={() => goTo('home')} />
          </Suspense>
        </FirstPlay>
      )}

      {!overlay && view === 'remiglific' && (
        <FirstPlay game="remiglific">
          <Suspense fallback={<div className="rg-carrega" role="status" aria-label="Carregant el RemiGlífic" />}>
            <RemiglificScreen preferToday={glyphToday} onHome={() => goTo('home')} onRanking={() => openRanking('remiglific')} />
          </Suspense>
        </FirstPlay>
      )}

      {!overlay && view === 'remiquatre' && (
        <FirstPlay game="remiquatre">
          <Suspense fallback={<div className="rq-carrega" role="status" aria-label="Carregant el RemiQuatre" />}>
            <RemiquatreScreen onHome={() => goTo('home')} onRanking={() => openRanking('remiquatre')} tileStyle={tileStyle} onTileStyle={setTileStyle} />
          </Suspense>
        </FirstPlay>
      )}

      {!overlay && view === 'remiponts' && (
        <FirstPlay game="remiponts">
          <Suspense fallback={<div className="rq-carrega" role="status" aria-label="Carregant el RemiPonts" />}>
            <RemiquatreScreen ponts onHome={() => goTo('home')} tileStyle={tileStyle} onTileStyle={setTileStyle} />
          </Suspense>
        </FirstPlay>
      )}

      {!overlay && view === 'tv' && (
        <TvScreen
          key={tvEntry ?? 'tv'}
          openId={tvEntry}
          playerName={profile.profile?.name ?? ''}
          onHome={() => goTo('home')}
        />
      )}

      {!overlay && view === 'dia' && (
        <DiaScreen
          state={daily.value}
          today={today}
          playerName={profile.profile.name}
          rankingVersion={rankingVersion}
          onPlay={() => void playDaily()}
          onHome={() => goTo('home')}
          onAllRankings={() => openRanking('avui')}
        />
      )}

      {!overlay && view === 'classificacions' && (
        <ClassificacionsScreen
          key={rankingTab}
          initialTab={rankingTab}
          state={daily.value}
          today={today}
          playerName={profile.profile.name}
          rankingVersion={rankingVersion}
          onHome={() => goTo('home')}
        />
      )}

      {!overlay && view === 'repte' && (
        <RepteScreen
          state={challenge.value}
          hasSavedGame={
            savedGames.saved.repte !== null &&
            challenge.value.current !== null &&
            savedGames.saved.repte.setup.session === challengeSession(challenge.value.current)
          }
          onStart={beginChallenge}
          onPlay={() => void playChallenge()}
          onAbandon={quitChallenge}
          onHome={() => goTo('home')}
          onProfile={openHistory}
          onSettings={openSettings}
          playerName={profile.profile.name}
        />
      )}

      {!overlay && view === 'lliga' && (
        <LligaScreen
          state={league.value}
          playerName={profile.profile.name}
          hasSavedGame={hasSavedLeague}
          elTaulerHome={elTaulerHome}
          onStartSeason={startSeason}
          onPlayRound={() => void playRound()}
          onAbandonSeason={abandonSeason}
          onSetHome={setHome}
          onHome={() => goTo('home')}
          onProfile={openHistory}
          onSettings={openSettings}
        />
      )}

      {statsOpen && (
        <StatsScreen
          daily={daily.value}
          today={today}
          league={league.value}
          challenge={challenge.value}
          handle={profile}
          onBack={() => setStatsOpen(false)}
          backLabel={inGame ? 'Tanca i torna a la partida' : 'Tanca el perfil'}
          onOpenLeague={() => goTo('lliga')}
          onPlayLeague={() => liveLeague ? setStatsOpen(false) : void playRound()}
          hasSavedLeague={hasSavedLeague || liveLeague}
          onWatchTv={watchOnTv}
          onSettings={openSettings}
        />
      )}

      {settingsOpen && (
        <SettingsScreen
          handle={profile}
          onBack={() => setSettingsOpen(false)}
          tileStyle={tileStyle}
          onTileStyle={setTileStyle}
        />
      )}

      {tutorialOpen && (
        <Tutorial
          onClose={() => setTutorialOpen(false)}
          onMode={(mode) => {
            setTutorialOpen(false);
            if (mode === 'dia') void playDaily();
            else if (mode === 'lliure') void startFree();
            else goTo(mode);
          }}
        />
      )}

      {pendingProgress && (
        <>
          <div className="menu-fons importa-nivell-fons" aria-hidden="true" />
          <section
            className="importa-nivell"
            role="dialog"
            aria-modal="true"
            aria-labelledby="importa-nivell-titol"
          >
            <h2 id="importa-nivell-titol">Importa aquest nivell de Remigi?</h2>
            <p>
              {pendingProgress.adaptiveCalibrating ? (
                <strong>Calibració del nivell en curs</strong>
              ) : (
                <>
                  Habilitat <strong>{pendingProgress.rating}</strong>
                </>
              )}{' '}
              · <strong>{pendingProgress.gamesPlayed}</strong>{' '}
              {pendingProgress.gamesPlayed === 1 ? 'partida' : 'partides'} ·{' '}
              <strong>{pendingProgress.wins}</strong>{' '}
              {pendingProgress.wins === 1 ? 'victòria' : 'victòries'}
            </p>
            <p className="muted small">
              Substitueix aquests totals en aquest aparell. L’historial detallat no viatja
              dins de l’enllaç.
            </p>
            <div className="row importa-nivell-accions">
              <button type="button" onClick={() => void importProgress()}>
                Importa nivell
              </button>
              <button type="button" className="secondary" onClick={clearTransferUrl}>
                Cancel·la
              </button>
            </div>
          </section>
        </>
      )}

      {showNameDialog && cloud.user && (
        <NameDialog
          suggestion={cloud.user.firstName}
          onSave={(name) => {
            void profile.setName(name);
            markNameAsked(cloud.user!.uid);
          }}
          onSkip={() => markNameAsked(cloud.user!.uid)}
        />
      )}
    </main>
    </ChallengeNavigation.Provider>
    </DriveProvider>
    </CloudContext.Provider>
  );
}
