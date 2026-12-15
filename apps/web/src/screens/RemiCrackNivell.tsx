import { FlameIcon, LeafIcon } from '../components/icons';
import { PRIZE_IDS, RANDOM_REWARD_EVERY, RANDOM_REWARDS_PER_DAY, type Helps } from '../remicrack/desat';
import type { ElementId } from '../remicrack/elements';
import { RANDOM_BOARD, SUPERCRACK, chapterName, isSupercrack, type Layout } from '../remicrack/nivells';
import { DausIcon, SupercrackIcon } from './RemiCrackAjudes';
import type { Rhythm } from '../remicrack/dificultat';
import { starThresholds } from '../remicrack/remicrack';
import { HELP_INFO, RemiCrackHelpIcon } from './RemiCrackAjudes';
import { ElementList, FestaBanner } from './RemiCrackPeces';
import { ObjectiveIcon } from './RemiCrackObjectiu';
import { OBJECTIVE_INFO, OPENING_VALUE, objectiveText, type Objective } from '../remicrack/objectius';
import type { Rack } from '../remicrack/faristol';
import { impulsText, type Impuls } from '../remicrack/impuls';

/**
 * La finestra que s'obre abans de jugar un nivell, estil «neó»: arcade de nit
 * amb un sol de raigs que gira, el número del nivell gegant en lletres de
 * llaminadura, la forma del tauler en llums de neó, l'objectiu i els
 * moviments grans, els punts de cada estrella, els elements, les ajudes i
 * «Juga!» en lila clar. El fons, la vora i la llum prenen el color del
 * capítol (`--rc-nivell-accent`, posat a la finestra).
 */
export interface NivellInfo {
  level: number;
  layout: Layout;
  target: number;
  /** L'objectiu del Remigi del nivell (trios, escales…), si en té: ★ és complir-lo. */
  objective?: Objective;
  objectiveDone?: number;
  /** El faristol (des del nivell 9). */
  rack?: Rack;
  movesLeft: number;
  score: number;
  paused: boolean;
  rhythm: Rhythm;
  /** Es mostra el ritme (només als nivells nous). */
  showRhythm: boolean;
  hintsLeft: number;
  /** Ja s'havia superat (es repeteix). */
  done: boolean;
  /** Les estrelles que ja s'hi han guanyat (0 si no). */
  bestStars: number;
  /** L'impuls d'aquest intent (`impuls.ts`), si en porta. */
  impuls?: Impuls;
  /** Un tauler a l'atzar (els daus del camí): no compta per al camí ni dona ajudes. */
  free?: boolean;
  /** El capítol de la quinzena: quants taulers se n'han fet (de 15). */
  quinzena?: { done: number };
}

interface Props {
  welcome?: React.ReactNode;
  info: NivellInfo;
  helps: Helps;
  onClose(): void;
  onPlay(): void;
  onRestart(): void;
  onElement(id: ElementId): void;
}

const fmt = (n: number) => n.toLocaleString('ca');

/** Els tres llindars de les estrelles (`STAR_FACTORS`, els mateixos que fa servir el motor). */
const thresholds = starThresholds;

/** La forma del tauler en llums: les caselles actives s'encenen una rere l'altra en obrir. */
function Forma({ layout }: { layout: Layout }) {
  const { mask } = layout;
  let size = 0;
  mask.forEach((row, r) =>
    row.forEach((on, c) => {
      if (on) size = Math.max(size, r + 1, c + 1);
    }),
  );
  return (
    <span className="rcn-forma" style={{ '--n': size } as React.CSSProperties} aria-hidden="true">
      {mask.slice(0, size).flatMap((row, r) =>
        row
          .slice(0, size)
          .map((on, c) => (
            <i key={`${r},${c}`} className={on ? 'on' : undefined} style={{ '--d': `${(r + c) * 22}ms` } as React.CSSProperties} />
          )),
      )}
    </span>
  );
}

export function RemiCrackNivell({ welcome, info, helps, onClose, onPlay, onRestart, onElement }: Props) {
  const { layout } = info;
  const level = info.hintsLeft > 0 ? (info.hintsLeft === 1 ? '1 pista' : `${info.hintsLeft} pistes`) : 'sense pistes';
  // Les pistes guardades (guanyades) es gasten quan s'acaben les del nivell.
  const hints = helps.pista > 0 ? `${level} (+${helps.pista} ${helps.pista === 1 ? 'guardada' : 'guardades'})` : level;
  const hard = info.rhythm === 'dificil';
  // Els nivells Supercrack (un de cada cinc) porten més números: es diu sempre (també en repetir-lo).
  const playButton = (
      <button type="button" className="rcn-juga" aria-label={info.paused ? 'Continua' : 'Juga'} onClick={onPlay}>
        <span>{info.paused ? 'Continua' : welcome ? 'Comença a jugar' : 'Juga!'}</span>
      </button>
  );
  const very = isSupercrack(info.level) && layout.numbers > 3 ? layout.numbers : null;
  return (
    <div className="rcn rcn-neo rc-capa-entrada">
      <span className="rcn-sol" aria-hidden="true" />
      <button type="button" className="rcn-tanca" aria-label="Tanca" onClick={onClose}>
        ×
      </button>
      <p className="rcn-capitol">
        Capítol {layout.chapter} · {chapterName(layout.chapter)}
      </p>
      {welcome && <>{welcome}{playButton}</>}
      {layout.festa && <FestaBanner id={layout.festa} compact />}
      <h3 className="rcn-titol" aria-label={`${info.quinzena ? `Capítol de la quinzena, tauler ${info.quinzena.done + 1} de 15` : info.free ? RANDOM_BOARD : `Nivell ${info.level}`} · ${layout.name}`}>
        {info.quinzena ? (
          <span className="rcn-numero rcn-atzar" aria-hidden="true">
            <small>Capítol de la quinzena</small>
            <strong>Tauler {info.quinzena.done + 1}/15</strong>
          </span>
        ) : info.free ? (
          <span className="rcn-numero rcn-atzar" aria-hidden="true">
            <DausIcon />
            <strong>{RANDOM_BOARD}</strong>
          </span>
        ) : (
        <span className="rcn-numero" aria-hidden="true">
          <small>Nivell</small>
          <strong className="rc-logo">
            {[...String(info.level)].map((ch, i) => (
              <span key={i} style={{ '--i': i + 2 } as React.CSSProperties}>
                {ch}
              </span>
            ))}
          </strong>
        </span>
        )}
        <span className="rcn-nom" aria-hidden="true">
          {layout.name}
        </span>
      </h3>
      {very ? (
        <p className="rcn-ritme rcn-ritme-dificil rcn-ritme-molt">
          <SupercrackIcon />
          <span className="rc-molt-text">
            <span>Nivell {SUPERCRACK}</span> <span>· fitxes de l’1 al {very}</span>
          </span>
        </p>
      ) : info.showRhythm && info.rhythm !== 'normal' && (
        <p className={`rcn-ritme rcn-ritme-${info.rhythm}`}>
          {hard ? <FlameIcon /> : <LeafIcon />}
          {hard ? 'Nivell difícil' : 'Nivell de descans'}
        </p>
      )}
      {info.paused && <h4 className="rcn-desada">Partida desada</h4>}
      <div className="rcn-panell">
        <Forma layout={layout} />
        <div className="rcn-xifres">
          {info.objective ? (
            <p className="rcn-repte" data-objectiu={info.objective.kind}>
              <small>Objectiu</small>
              <ObjectiveIcon objective={info.objective} />
              <strong>{objectiveText(info.objective)}</strong>
              {info.paused && <small>{Math.min(info.objectiveDone ?? 0, info.objective.amount)} fets</small>}
            </p>
          ) : (
            <p>
              <small>Objectiu</small>
              <strong>{fmt(info.target)}</strong> <small>punts</small>
            </p>
          )}
          <p>
            <small>Moviments{info.paused ? ' restants' : ''}</small>
            <strong>{info.movesLeft}</strong>
          </p>
          {info.paused && (
            <p className="rcn-actuals">
              <small>Punts actuals</small>
              <strong>{fmt(info.score)}</strong>
            </p>
          )}
        </div>
      </div>
      {info.done && info.bestStars > 0 && (
        <p className="rcn-record">Has aconseguit {info.bestStars} de 3 estrelles</p>
      )}
      <ol className="rcn-llindars" aria-label="Punts per a cada estrella">
        {thresholds(info.target).map((points, i) => {
          // Amb objectiu, ★ és complir-lo; ★★ i ★★★ van pels punts.
          const goal = info.objective && i === 0;
          return (
            <li
              key={i}
              className={i < info.bestStars ? 'guanyada' : undefined}
              aria-label={goal ? `1 estrella: ${objectiveText(info.objective!)}` : `${i + 1} ${i ? 'estrelles' : 'estrella'}: ${fmt(points)} punts`}
              title={goal ? OBJECTIVE_INFO[info.objective!.kind].how : undefined}
            >
              <span aria-hidden="true">{'★'.repeat(i + 1)}</span>
              <b aria-hidden="true">{goal ? 'objectiu' : fmt(points)}</b>
            </li>
          );
        })}
      </ol>
      <p className="rcn-detall">
        Fitxes de l’1 al {layout.numbers} · {hints}
        {info.quinzena ? ' · no compta per al camí' : info.free ? ` · no compta per al camí; cada ${RANDOM_REWARD_EVERY} guanyats, una ajuda (fins a ${RANDOM_REWARDS_PER_DAY} al dia)` : info.done ? ' · nivell ja superat' : ''}
      </p>
      {info.impuls && (
        <p className="rc-impuls rcn-impuls">
          <strong>Impuls per a les ★★★:</strong> {impulsText(info.impuls)}
        </p>
      )}
      {info.rack && (
        <p className="rcn-faristol">
          Faristol: comença intercanviant al tauler o baixa una fitxa teva que sumi {OPENING_VALUE}
        </p>
      )}
      <ElementList ids={layout.elements} intro={layout.intro} onOpen={onElement} />
      <div className="rcn-ajudes" role="group" aria-label="Ajudes disponibles">
        {PRIZE_IDS.map((id) => (
          <div className="rcn-ajuda" data-ajuda={id} key={id} aria-label={`${HELP_INFO[id].name}: ${helps[id]}`}>
            <span className="rcn-ajuda-icona">
              <RemiCrackHelpIcon id={id} />
            </span>
            <span className="rcn-ajuda-nom">{HELP_INFO[id].short}</span>
            <b>{helps[id]}</b>
          </div>
        ))}
      </div>
      {!welcome && playButton}
      {info.paused && (
        <button type="button" className="rcn-reinici" onClick={onRestart}>
          Torna a començar
        </button>
      )}
    </div>
  );
}
