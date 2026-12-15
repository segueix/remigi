import { DayPlace } from '../components/DayPlace';
import { ResultShare, ResultWindow, type ResultHero } from '../components/ResultWindow';
import { dailyDifficulty } from '../dia/plan';
import { DailyIcon } from '../components/icons';
import { gameUrl } from '../ui/gameUrl';
import {
  dayNumber,
  previousDay,
  resultFor,
  resultText,
  shareText,
  type DailyResult,
  type DailyState,
} from '../dia/daily';
import { DiaRanking, type RankingTab } from './DiaRanking';

interface Props {
  state: DailyState;
  today: string;
  playerName: string;
  /** Canvia quan s'ha pujat un resultat: els rànquings es tornen a carregar. */
  rankingVersion: number;
  onPlay(): void;
  onHome(): void;
  /** La pestanya del rànquing que s'obre (des del Tretigis, la seva). */
  rankingTab?: RankingTab;
}

/**
 * La partida del dia, un cop jugada: a dalt, la teva posició al rànquing; el
 * teu resultat amb el botó de compartir-lo («Em superes?»); i el rànquing.
 * (Per jugar-la, el bàner de l'inici porta directament a la partida.)
 */
export function DiaScreen({ state, today, playerName, rankingVersion, onPlay, onHome, rankingTab }: Props) {
  const todayResult = resultFor(state, today);

  return (
    <section className="card pantalla-mode dia">
      <div className="franja-fitxes" aria-hidden="true" />
      <div className="row mode-cap">
        <h2>Partida del dia #{dayNumber(today)}</h2>
        <button type="button" className="secondary" onClick={onHome}>
          ← Inici
        </button>
      </div>

      {todayResult ? (
        <>
          <DailyResultCard state={state} result={todayResult} />
          <p className="muted small">Demà, a mitjanit (hora de Barcelona), hi ha una partida nova.</p>
        </>
      ) : (
        <>
          <div className="row">
            <button type="button" onClick={onPlay}>
              Juga la partida del dia
            </button>
          </div>
        </>
      )}

      <DiaRanking
        today={today}
        alias={playerName}
        mine={todayResult}
        mineYesterday={resultFor(state, previousDay(today))}
        version={rankingVersion}
        initialTab={rankingTab}
      />
    </section>
  );
}

/** «12 de novembre», per al capçal de la finestra. */
function shortDay(day: string): string {
  const [, m, d] = day.split('-').map(Number);
  const months = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre'];
  const month = months[m - 1] ?? '';
  return `${d} ${/^[aeiou]/.test(month) ? 'd’' : 'de '}${month}`;
}

/**
 * Com ha anat la partida del dia, per a la finestra de resultats: la xifra
 * que compta dins d'una fitxa del Remigi (blava si has guanyat: jugades;
 * vermella si no: punts a la mà) i el titular. És la mateixa al final de la
 * partida i a la pantalla del dia.
 */
export function dailyHero(result: DailyResult): ResultHero {
  const difficulty = dailyDifficulty(result.day);
  return {
    title: `#${dayNumber(result.day)} · ${shortDay(result.day)}`,
    subtitle: `${difficulty.dayName} · ${difficulty.label}`,
    figure: result.won ? result.moves : result.points,
    unit: result.won ? (result.moves === 1 ? 'jugada' : 'jugades') : result.points === 1 ? 'punt' : 'punts',
    figureColor: result.won ? 'blava' : 'vermella',
    tone: result.won ? 'guanya' : 'perd',
    headline: <span className="dia-resultat">{result.won ? '🏆 Has guanyat!' : 'No ha pogut ser'}</span>,
    detail: result.won ? `en ${result.moves === 1 ? '1 jugada' : `${result.moves} jugades`}` : resultText(result),
    /*
     * Els punts que s'han quedat els rivals: si guanyes, el desempat (com més,
     * millor); si perds, també es diuen, per saber com ha anat.
     */
    extra:
      result.rivals !== undefined ? (
        <span className="dia-targeta-rivals">
          <strong>+{result.rivals}</strong> punts dels rivals
        </span>
      ) : undefined,
  };
}

/**
 * El resultat de la partida del dia a la pantalla del dia: la finestra de
 * resultats comuna, amb la teva posició al rànquing i el botó per reptar la gent.
 */
export function DailyResultCard({ state, result }: { state: DailyState; result: DailyResult }) {
  const hero = dailyHero(result);
  return (
    <ResultWindow
      section="dia"
      className="dia-targeta"
      icon={<DailyIcon />}
      kicker="Partida del dia"
      {...hero}
      share={<ShareButton state={state} result={result} />}
    >
      <DayPlace result={result} />
    </ResultWindow>
  );
}

/**
 * Compartir el resultat i reptar: «Em superes?». El menú de compartir del
 * mòbil (WhatsApp, Telegram…) o, a l'ordinador, WhatsApp. L'enllaç obre
 * directament la partida del dia.
 */
export function ShareButton({ state, result }: { state: DailyState; result: DailyResult }) {
  const difficulty = dailyDifficulty(result.day);
  const text = shareText(state, result, gameUrl(), `${difficulty.dayName} (${difficulty.label})`);
  return (
    <ResultShare text={text} title="Partida del dia · Remigi" fallback="whatsapp">
      Comparteix <span className="dia-compartir-repte">· Em superes?</span>
    </ResultShare>
  );
}
