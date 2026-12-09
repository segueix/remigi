/**
 * El faristol, entre el tauler i les ajudes: les tres fitxes del jugador. Es
 * pot fer servir sempre (cada baixada gasta un moviment). A les dues primeres
 * partides amb faristol porta les normes (les dues maneres de jugar i la
 * sortida de 30); a partir de la tercera, és només un suport de fusta petit i
 * net amb les tres fitxes.
 */
import { OPENING_VALUE } from '../remicrack/objectius';
import { COLOR_NAMES } from '../remicrack/objectius';
import type { Rack } from '../remicrack/faristol';
import { PieceView } from './RemiCrackPeces';

interface Props {
  rack: Rack;
  /** La fitxa triada (0–2) o cap. */
  pick: number | null;
  /** Encara no s'ha fet cap jugada en aquest nivell (es mostren les dues maneres de començar). */
  fresh: boolean;
  /** Ja s'han jugat prou partides amb faristol: sense normes, només les fitxes. */
  compact: boolean;
  onPick(slot: number): void;
}

const tileName = (t: Rack['tiles'][number]) => (t.special === 'comodi' ? 'comodí' : `${t.value} ${COLOR_NAMES[t.color].one}`);

export function Faristol({ rack, pick, fresh, compact, onPick }: Props) {
  const text =
    pick !== null
      ? rack.opened
        ? 'Toca la fitxa del tauler que vols canviar'
        : `Les daurades sumen ${OPENING_VALUE} o més: toca on la vols baixar`
      : rack.opened
        ? 'Intercanvia al tauler o baixa una fitxa'
        : fresh
          ? `Comença intercanviant dues fitxes del tauler o surt del faristol amb ${OPENING_VALUE}`
          : `Per baixar fitxes, primer surt amb ${OPENING_VALUE}`;
  const tiles = (
    <div className="rc-faristol-fitxes">
      {rack.tiles.map((tile, i) => (
        <button
          key={tile.id}
          type="button"
          className={pick === i ? 'rc-faristol-fitxa triada' : 'rc-faristol-fitxa'}
          aria-label={`Fitxa del faristol: ${tileName(tile)}`}
          aria-pressed={pick === i}
          onClick={() => onPick(i)}
        >
          <PieceView piece={tile} />
        </button>
      ))}
    </div>
  );
  if (compact)
    return (
      <div
        className="rc-faristol"
        data-net=""
        data-obert={rack.opened ? '' : undefined}
        role="group"
        aria-label={rack.opened ? 'Faristol (obert)' : `Faristol (surt amb ${OPENING_VALUE})`}
      >
        {tiles}
      </div>
    );
  return (
    <div className="rc-faristol" data-obert={rack.opened ? '' : undefined} role="group" aria-label="Faristol">
      <div className="rc-faristol-cap">
        <strong>
          {!rack.opened && (
            <span className="rc-faristol-cadenat" aria-hidden="true">
              🔒
            </span>
          )}
          Faristol
        </strong>
        <span className="rc-faristol-compte">{rack.opened ? 'obert' : `surt amb ${OPENING_VALUE}`}</span>
        <small className="rc-faristol-text" role="status">
          {text}
        </small>
      </div>
      {tiles}
    </div>
  );
}
