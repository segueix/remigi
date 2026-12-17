import { BackIcon, NextIcon, ReplayIcon } from '../components/icons';
import type { Mask } from '../remicrack/remicrack';
import { RANDOM_REWARD_EVERY, RANDOM_REWARDS_PER_DAY, randomBoardsLeft, type PrizeId, type RandomDay } from '../remicrack/desat';
import { RANDOM_BOARD } from '../remicrack/nivells';
import { missingText, type Objective } from '../remicrack/objectius';
import { fmt } from '../remicrack/partida';
import { DausIcon, HELP_INFO, RemiCrackHelpIcon } from './RemiCrackAjudes';
import { EstrellesFinal, Silueta } from './RemiCrackPanells';

interface Props {
  pixels?: React.ReactNode;
  phase: 'won' | 'lost';
  stars: number;
  /** Un tauler a l'atzar (els daus del camí). */
  free: boolean;
  objective?: Objective;
  objectiveDone: number;
  score: number;
  target: number;
  /** Les ajudes guanyades en aquest final. */
  won: readonly PrizeId[];
  /** Els taulers a l'atzar d'avui (només en un tauler a l'atzar). */
  random: RandomDay | null;
  /** El capítol de la quinzena: el nom i quants taulers se n'han fet (de 15). */
  quinzena?: { name: string; done: number; shapes?: string[]; elements?: string[] } | null;
  /** El nivell que toca ara al camí i la seva forma (després d'una victòria). */
  next: { level: number; mask: Mask } | null;
  onContinue(): void;
  onMap(): void;
  onReplay(): void;
  onAnother(): void;
}

/** Què diu el final d'un tauler a l'atzar sobre la propera ajuda. */
function randomText(day: RandomDay): string {
  const left = randomBoardsLeft(day);
  if (left === 0) return `Avui ja has guanyat les ${RANDOM_REWARDS_PER_DAY} ajudes dels taulers a l’atzar. Demà, més.`;
  return `Cada ${RANDOM_REWARD_EVERY} taulers guanyats, una ajuda: ${left === 1 ? 'en falta 1' : `en falten ${left}`}.`;
}

/**
 * El final d'una partida: les estrelles, què ha faltat o les ajudes guanyades,
 * i els botons per seguir. En un tauler a l'atzar, el compte per a la propera
 * ajuda (una cada 3 guanyats, fins a 2 al dia) i «Un altre tauler».
 */
export function RemiCrackFinal({ pixels, phase, stars, free, objective, objectiveDone, score, target, won, random, quinzena, next, onContinue, onMap, onReplay, onAnother }: Props) {
  const label = free ? (phase === 'won' ? 'Tauler superat' : 'Tauler no superat') : phase === 'won' ? 'Nivell superat' : 'Nivell no superat';
  const prize = phase === 'won' && (!free || won.length > 0);
  return (
    <div className="remicrack-capa rc-capa-final" role="dialog" aria-label={label}>
      <div className="rc-final">
        <EstrellesFinal stars={phase === 'won' ? stars : 0} />
        {phase === 'lost' && (
          <p className="rc-final-falta">
            {objective && objectiveDone < objective.amount
              ? `T’ha faltat: ${missingText(objective, objective.amount - objectiveDone)}`
              : `T’han faltat ${fmt(Math.max(0, target - score))} punts`}
          </p>
        )}
        {free && (
          <p className="rc-final-atzar">
            {quinzena
              ? quinzena.done >= 15
                ? `Has acabat «${quinzena.name}», el capítol de la quinzena!`
                : `«${quinzena.name}»: ${quinzena.done} de 15 taulers fets. No compta per al camí.`
              : `${RANDOM_BOARD}: no compta per al camí.${random && won.length === 0 ? ` ${randomText(random)}` : ''}`}
          </p>
        )}
        {prize && (
          <div className="rc-final-premi" role="group" aria-label="Ajudes guanyades">
            <p>
              {won.length === 0
                ? 'Aquest cop no hi ha ajudes noves (ja tenies aquestes estrelles)'
                : quinzena
                  ? `Capítol acabat: has guanyat ${won.length} ajudes`
                  : free
                  ? `Has guanyat una ajuda per ${RANDOM_REWARD_EVERY} taulers a l’atzar`
                  : won.length === 1
                    ? 'Has guanyat una ajuda'
                    : `Has guanyat ${won.length} ajudes`}
            </p>
            {won.length > 0 && (
              <ul>
                {won.map((id, i) => (
                  <li key={id} data-ajuda={id} style={{ '--i': i } as React.CSSProperties}>
                    <span className="rc-final-premi-cercle">
                      <RemiCrackHelpIcon id={id} />
                      <b>+1</b>
                    </span>
                    <span>{HELP_INFO[id].name}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {pixels}
        {quinzena && (quinzena.shapes?.length || quinzena.elements?.length) ? (
          <div className="rc-final-novetats" role="group" aria-label="Novetats desbloquejades">
            <p>Desbloquejat: des d’ara poden sortir als taulers a l’atzar</p>
            <ul>
              {quinzena.shapes?.map((n) => (
                <li key={`f${n}`}>
                  <small>Forma nova</small>
                  {n}
                </li>
              ))}
              {quinzena.elements?.map((n) => (
                <li key={`e${n}`}>
                  <small>Fitxa especial</small>
                  {n}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="rc-final-botons">
          {free && (
            <>
              <button type="button" className="rc-boto-gran rc-boto-blanc" onClick={onMap}>
                <BackIcon />
                Camí
              </button>
              {quinzena ? (
                quinzena.done < 15 && (
                  <button type="button" className="rc-boto-gran rc-repeteix rc-atzar" onClick={onAnother}>
                    {phase === 'won' ? 'Tauler següent' : 'Torna-hi'}
                  </button>
                )
              ) : (
                <button type="button" className="rc-boto-gran rc-repeteix rc-atzar" onClick={onAnother}>
                  <DausIcon />
                  Un altre tauler
                </button>
              )}
            </>
          )}
          {!free && phase === 'won' && next && (
            <button type="button" className="rc-boto-gran rc-seguent" onClick={onContinue}>
              <Silueta mask={next.mask} className="rc-silueta-boto" />
              <span>Camí: nivell {next.level}</span>
              <NextIcon />
            </button>
          )}
          {!free && phase === 'lost' && (
            <button type="button" className="rc-boto-gran rc-boto-blanc" onClick={onMap}>
              <BackIcon />
              Camí
            </button>
          )}
          {!free && (
            <button type="button" className={phase === 'won' ? 'rc-boto-gran rc-repeteix rc-boto-blanc' : 'rc-boto-gran rc-repeteix'} onClick={onReplay}>
              <ReplayIcon />
              Torna a jugar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
