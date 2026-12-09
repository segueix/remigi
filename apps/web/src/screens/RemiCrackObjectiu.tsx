/**
 * L'objectiu del Remigi d'un nivell, a la pantalla: una icona feta amb fitxes
 * del joc (un trio de colors diferents, una escala del mateix color, una
 * fitxa del color que cal baixar, la sortida de 30, un comodí, un gerro o una
 * rajola bruta), el text i quant en queda.
 */
import type { Piece } from '../remicrack/remicrack';
import { OBJECTIVE_INFO, OPENING_VALUE, objectiveText, type Objective } from '../remicrack/objectius';
import { ElementSample, PieceView } from './RemiCrackPeces';

const tile = (id: string, color: 'red' | 'blue' | 'black' | 'orange', value: number): Piece => ({ id, kind: 'tile', color, value });

/** Les fitxes de mostra de cada objectiu del Remigi. */
function samplePieces(o: Objective): Piece[] {
  switch (o.kind) {
    case 'trios':
      return [tile('a', 'red', 2), tile('b', 'blue', 2), tile('c', 'black', 2)];
    case 'escales':
      return [tile('a', 'orange', 1), tile('b', 'orange', 2), tile('c', 'orange', 3)];
    case 'color':
      return [tile('a', o.color ?? 'red', 1), tile('b', o.color ?? 'red', 3)];
    default:
      return [];
  }
}

export function ObjectiveIcon({ objective }: { objective: Objective }) {
  if (objective.kind === 'comodins') return <ElementSample id="comodi" />;
  if (objective.kind === 'gerros') return <ElementSample id="gerro" />;
  if (objective.kind === 'rajoles') return <ElementSample id="bruta" />;
  if (objective.kind === 'sortida')
    return (
      <span className="rc-repte-sortida" aria-hidden="true">
        {OPENING_VALUE}
      </span>
    );
  return (
    <span className="rc-mostra-fila rc-repte-fitxes" aria-hidden="true">
      {samplePieces(objective).map((p) => (
        <span key={p.id} className="rc-mostra">
          <PieceView piece={p} />
        </span>
      ))}
    </span>
  );
}

/** La franja de l'objectiu sobre el tauler: la icona, què cal fer i quant se n'ha fet. */
export function ObjectiveBar({ objective, done }: { objective: Objective; done: number }) {
  const complete = done >= objective.amount;
  return (
    <div className="rc-repte" data-fet={complete ? '' : undefined} data-objectiu={objective.kind}>
      <ObjectiveIcon objective={objective} />
      <span className="rc-repte-text">{complete ? 'Objectiu complert ★' : objectiveText(objective)}</span>
      <strong className="rc-repte-compte" data-fet-n={Math.min(done, objective.amount)}>
        {complete ? '✓' : `${done}/${objective.amount}`}
      </strong>
    </div>
  );
}

/** L'objectiu explicat (a l'entrada del nivell i a la finestra del camí). */
export function ObjectiveCard({ objective }: { objective: Objective }) {
  return (
    <div className="rc-repte-targeta" data-objectiu={objective.kind}>
      <ObjectiveIcon objective={objective} />
      <span>
        <strong>{objectiveText(objective)}</strong>
        <small>{OBJECTIVE_INFO[objective.kind].how}</small>
      </span>
    </div>
  );
}
