/**
 * El faristol, entre el tauler i les ajudes: les tres fitxes del jugador i
 * les dues maneres de jugar ben clares (intercanviar dues fitxes del tauler o
 * baixar-ne una del faristol). Abans d'obrir, el cadenat i «Surt amb 30».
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
  disabled: boolean;
  onPick(slot: number): void;
}

const tileName = (t: Rack['tiles'][number]) => (t.special === 'comodi' ? 'comodí' : `${t.value} ${COLOR_NAMES[t.color].one}`);

export function Faristol({ rack, pick, fresh, disabled, onPick }: Props) {
  const empty = rack.usesLeft <= 0;
  const text =
    pick !== null
      ? rack.opened
        ? 'Toca la fitxa del tauler que vols canviar'
        : `Toca una casella daurada: la jugada suma ${OPENING_VALUE} o més`
      : empty
        ? 'Ja no queden baixades en aquest nivell'
        : rack.opened
          ? 'Intercanvia al tauler o baixa una fitxa'
          : fresh
            ? `Comença intercanviant dues fitxes del tauler o surt del faristol amb ${OPENING_VALUE}`
            : `Per baixar fitxes, primer surt amb ${OPENING_VALUE}`;
  return (
    <div className="rc-faristol" data-obert={rack.opened ? '' : undefined} data-buit={empty ? '' : undefined} role="group" aria-label="Faristol">
      <div className="rc-faristol-cap">
        <strong>
          {!rack.opened && (
            <span className="rc-faristol-cadenat" aria-hidden="true">
              🔒
            </span>
          )}
          Faristol
        </strong>
        <span className="rc-faristol-compte">
          {rack.opened ? 'obert' : `surt amb ${OPENING_VALUE}`} · {rack.usesLeft === 1 ? '1 baixada' : `${rack.usesLeft} baixades`}
        </span>
        <small className="rc-faristol-text" role="status">
          {text}
        </small>
      </div>
      <div className="rc-faristol-fitxes">
        {rack.tiles.map((tile, i) => (
          <button
            key={tile.id}
            type="button"
            className={pick === i ? 'rc-faristol-fitxa triada' : 'rc-faristol-fitxa'}
            aria-label={`Fitxa del faristol: ${tileName(tile)}`}
            aria-pressed={pick === i}
            disabled={disabled || empty}
            onClick={() => onPick(i)}
          >
            <PieceView piece={tile} />
          </button>
        ))}
      </div>
    </div>
  );
}
