import type { TileColor } from '@remigi/core';
import { ColorShape } from '../components/TileView';
import { FlameIcon, LeafIcon, NextIcon } from '../components/icons';
import { HELP_IDS, type Helps } from '../remicrack/desat';
import type { ElementId } from '../remicrack/elements';
import { chapterName, type Layout } from '../remicrack/nivells';
import type { Rhythm } from '../remicrack/dificultat';
import { HELP_INFO, RemiCrackHelpIcon } from './RemiCrackAjudes';
import { RemiCrackFons } from './RemiCrackFons';
import { levelTiles, tileColor } from './RemiCrackMapa';
import { ElementList } from './RemiCrackPeces';

/**
 * La finestra que s'obre abans de jugar un nivell, en tres propostes de
 * disseny (per triar-ne una):
 *
 * 1. «Neó»: arcade de nit, lila i fosc, amb un sol de raigs, el número del
 *    nivell gegant en lletres de llaminadura i la forma en neó.
 * 2. «Cinta i estrelles»: joc casual lluminós, amb tres estrelles grans a dalt,
 *    una cinta de nivell que sobresurt i la forma feta de fitxes de colors.
 * 3. «Pòster del capítol»: el paisatge real del nivell com a capçalera, amb el
 *    número fet de fitxes del Remigi damunt i la barra de les tres estrelles.
 */
export type Proposta = 1 | 2 | 3;

export interface NivellInfo {
  level: number;
  layout: Layout;
  target: number;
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
}

interface Props {
  proposta: Proposta;
  info: NivellInfo;
  helps: Helps;
  onClose(): void;
  onPlay(): void;
  onRestart(): void;
  onElement(id: ElementId): void;
}

const fmt = (n: number) => n.toLocaleString('ca');

/** Els tres llindars de les estrelles (vegeu `starsFor`): l'objectiu, 1,5 vegades i el doble. */
const thresholds = (target: number) => [target, Math.round(target * 1.5), target * 2];

/** Color de cada casella de la forma, sempre el mateix per al mateix nivell. */
const COLORS: readonly TileColor[] = ['red', 'blue', 'orange', 'black'];
function cellColor(level: number, r: number, c: number): TileColor {
  let h = Math.imul(level, 374761393) + Math.imul(r + 1, 668265263) + Math.imul(c + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return COLORS[(h >>> 0) % COLORS.length]!;
}

/** La forma del tauler, amb cada casella activa com una fitxa (proposta 2) o una llum (1 i 3). */
function Forma({ info, tiles }: { info: NivellInfo; tiles?: boolean }) {
  const { mask } = info.layout;
  let size = 0;
  mask.forEach((row, r) => row.forEach((on, c) => { if (on) size = Math.max(size, r + 1, c + 1); }));
  return (
    <span className={`rcn-forma${tiles ? ' rcn-forma-fitxes' : ''}`} style={{ '--n': size } as React.CSSProperties} aria-hidden="true">
      {mask.slice(0, size).flatMap((row, r) =>
        row.slice(0, size).map((on, c) => (
          <i key={`${r},${c}`} className={on ? (tiles ? `on rc-${cellColor(info.level, r, c)}` : 'on') : undefined}
            style={{ '--d': `${(r + c) * 22}ms` } as React.CSSProperties} />
        )),
      )}
    </span>
  );
}

function Ritme({ info }: { info: NivellInfo }) {
  if (!info.showRhythm || info.rhythm === 'normal') return null;
  const hard = info.rhythm === 'dificil';
  return (
    <p className={`rcn-ritme rcn-ritme-${info.rhythm}`}>
      {hard ? <FlameIcon /> : <LeafIcon />}
      {hard ? 'Nivell difícil' : 'Nivell de descans'}
    </p>
  );
}

function Ajudes({ helps }: { helps: Helps }) {
  return (
    <div className="rcn-ajudes" role="group" aria-label="Ajudes disponibles">
      {HELP_IDS.map((id) => (
        <div className="rcn-ajuda" data-ajuda={id} key={id} aria-label={`${HELP_INFO[id].name}: ${helps[id]}`}>
          <span className="rcn-ajuda-icona"><RemiCrackHelpIcon id={id} /></span>
          <span className="rcn-ajuda-nom">{HELP_INFO[id].short}</span>
          <b>{helps[id]}</b>
        </div>
      ))}
    </div>
  );
}

function Detall({ info }: { info: NivellInfo }) {
  const hints = info.hintsLeft > 0 ? (info.hintsLeft === 1 ? '1 pista' : `${info.hintsLeft} pistes`) : 'sense pistes';
  return (
    <p className="rcn-detall">
      Fitxes de l’1 al {info.layout.numbers} · {hints}
      {info.done ? ' · nivell ja superat' : ''}
    </p>
  );
}

/** Les tres estrelles amb el que cal per a cada una; plenes les que ja s'han guanyat. */
function Llindars({ info }: { info: NivellInfo }) {
  return (
    <ol className="rcn-llindars" aria-label="Punts per a cada estrella">
      {thresholds(info.target).map((points, i) => (
        <li key={i} className={i < info.bestStars ? 'guanyada' : undefined}>
          <span aria-hidden="true">{'★'.repeat(i + 1)}</span>
          <b>{fmt(points)}</b>
        </li>
      ))}
    </ol>
  );
}

function Botons({ info, onPlay, onRestart, label }: { info: NivellInfo; onPlay(): void; onRestart(): void; label: string }) {
  return (
    <>
      <button type="button" className="rcn-juga" onClick={onPlay}>
        <span>{info.paused ? 'Continua' : label}</span>
        <NextIcon />
      </button>
      {info.paused && (
        <button type="button" className="rcn-reinici" onClick={onRestart}>
          Torna a començar
        </button>
      )}
    </>
  );
}

export function RemiCrackNivell({ proposta, info, helps, onClose, onPlay, onRestart, onElement }: Props) {
  const capitol = `Capítol ${info.layout.chapter} · ${chapterName(info.layout.chapter)}`;
  const close = (
    <button type="button" className="rcn-tanca" aria-label="Tanca" onClick={onClose}>
      ×
    </button>
  );
  const elements = <ElementList ids={info.layout.elements} intro={info.layout.intro} onOpen={onElement} />;
  const desada = info.paused && (
    <p className="rcn-desada">
      Partida desada · {fmt(info.score)} punts · {info.movesLeft} moviments
    </p>
  );

  if (proposta === 1) {
    return (
      <div className="rcn rcn-neo rc-capa-entrada">
        <span className="rcn-sol" aria-hidden="true" />
        {close}
        <p className="rcn-capitol">{capitol}</p>
        <div className="rcn-numero">
          <small>Nivell</small>
          <strong className="rc-logo" aria-label={`Nivell ${info.level}`}>
            {[...String(info.level)].map((ch, i) => (
              <span key={i} aria-hidden="true" style={{ '--i': i + 2 } as React.CSSProperties}>{ch}</span>
            ))}
          </strong>
        </div>
        <h3 className="rcn-nom">{info.layout.name}</h3>
        <Ritme info={info} />
        {desada}
        <div className="rcn-panell">
          <Forma info={info} />
          <div className="rcn-xifres">
            <p><small>Objectiu</small><strong>{fmt(info.target)}</strong><small>punts</small></p>
            <p><small>Moviments</small><strong>{info.movesLeft}</strong></p>
          </div>
        </div>
        <Llindars info={info} />
        <Detall info={info} />
        {elements}
        <Ajudes helps={helps} />
        <Botons info={info} onPlay={onPlay} onRestart={onRestart} label="Juga!" />
      </div>
    );
  }

  if (proposta === 2) {
    return (
      <div className="rcn rcn-casual rc-capa-entrada">
        <span className="rcn-raigs" aria-hidden="true" />
        {close}
        <div className="rcn-estrelles-grans" aria-label={`${info.bestStars} de 3 estrelles guanyades`}>
          {[0, 1, 2].map((i) => (
            <span key={i} className={i < info.bestStars ? 'plena' : undefined} aria-hidden="true">★</span>
          ))}
        </div>
        <div className="rcn-cinta">
          <span>Nivell {info.level}</span>
        </div>
        <div className="rcn-casual-cos">
          <h3 className="rcn-nom">{info.layout.name}</h3>
          <p className="rcn-capitol">{capitol}</p>
          <Ritme info={info} />
          {desada}
          <div className="rcn-casual-tauler">
            <Forma info={info} tiles />
          </div>
          <div className="rcn-pindoles">
            <p className="rcn-pindola-objectiu"><span aria-hidden="true">🎯</span><strong>{fmt(info.target)}</strong><small>punts</small></p>
            <p className="rcn-pindola-moviments"><span aria-hidden="true">👆</span><strong>{info.movesLeft}</strong><small>moviments</small></p>
          </div>
          <Detall info={info} />
          {elements}
          <Ajudes helps={helps} />
          <Botons info={info} onPlay={onPlay} onRestart={onRestart} label="Juga" />
        </div>
      </div>
    );
  }

  const tiles = levelTiles(info.level);
  const [one, two, three] = thresholds(info.target);
  return (
    <div className="rcn rcn-poster rc-capa-entrada">
      <div className="rcn-heroi" style={{ '--fitxes': tiles.length } as React.CSSProperties}>
        <RemiCrackFons level={info.level} />
        {close}
        <p className="rcn-capitol">{capitol}</p>
        <h3 className="rcn-nom">{info.layout.name}</h3>
        <span className="rcn-fitxes-nivell" aria-label={`Nivell ${info.level}`}>
          {tiles.map((v, i) => (
            <span key={i} className={`rc-fitxa rc-${tileColor(v)}`} style={{ '--i': i } as React.CSSProperties} aria-hidden="true">
              <span className="rc-num">{v}</span>
              <ColorShape color={tileColor(v)} />
            </span>
          ))}
        </span>
      </div>
      <div className="rcn-poster-cos">
        <Ritme info={info} />
        {desada}
        <div className="rcn-poster-dades">
          <div className="rcn-poster-objectiu">
            <small>Objectiu</small>
            <strong>{fmt(info.target)}</strong>
            <small>punts en {info.movesLeft} moviments</small>
          </div>
          <Forma info={info} />
        </div>
        <div className="rcn-barra" aria-label={`Estrelles: ${fmt(one)}, ${fmt(two)} i ${fmt(three)} punts`}>
          <span className="rcn-barra-pista" />
          {[one, two, three].map((points, i) => (
            <span key={i} className={`rcn-barra-marca${i < info.bestStars ? ' guanyada' : ''}`} style={{ '--x': `${(points / three) * 100}%` } as React.CSSProperties}>
              <i aria-hidden="true">★</i>
              <small>{fmt(points)}</small>
            </span>
          ))}
        </div>
        <Detall info={info} />
        {elements}
        <Ajudes helps={helps} />
        <Botons info={info} onPlay={onPlay} onRestart={onRestart} label="Juga" />
      </div>
    </div>
  );
}
