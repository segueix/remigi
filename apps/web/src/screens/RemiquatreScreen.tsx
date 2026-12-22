import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { queueDailyResult } from '../cloud/miniGameSync';
import { TileExample } from '../components/FirstPlay';
import { GestureGuide } from '../components/GestureGuide';
import { CheckIcon, RemiquatreIcon, RemipontsIcon, SwapIcon } from '../components/icons';
import { ResultShare, ResultWindow } from '../components/ResultWindow';
import { dayKey } from '../dia/daily';
import { useToday } from '../dia/useToday';
import { usePianoMusic } from '../piano/usePianoMusic';
import { holdUpdates } from '../pwa/updates';
import { formatTime, scoreFor } from '../remidoku/diari';
import { createRemidokuSound } from '../remidoku/so';
import { bridgeSeries, bridgeStore } from '../remiponts/desat';
import { bridges, solution, mistakes, difficulties, neighbors, joins } from '../remiponts/game';
import { fourDice, fourStore, type LevelPlay, type Store } from '../remiquatre/desat';
import { cells, change, color, label, numberOf, solutions, type Move, type Play, type Source } from '../remiquatre/game';
import { DiceBar, DiceButton, DiceWin } from '../series/Dice';
import { Clock, GameTop, Head, HelpDialog, LevelBar, LevelWin, NextLevel, Tools, type InfoProps } from '../series/Frame';
import type { Effort } from '../series/progress';
import { useDice, usePath } from '../series/usePath';
import type { TileStyle } from '../state/useTileStyle';
import { plural } from '../ui/format';
import { gameUrl } from '../ui/gameUrl';
import { modeShareUrl } from '../ui/shareUrl';
import './Remiquatre.css';

interface Props {
  ponts?: boolean;
  onHome(): void;
  /** El RemiPonts és a Altres jocs i no té classificació. */
  onRanking?(): void;
  tileStyle: TileStyle;
  onTileStyle(style: TileStyle): void;
}

function Tile({ tile }: { tile: number }) {
  return <span aria-hidden="true" className="rq-tile" data-ink={color(tile)}>{numberOf(tile)}</span>;
}

interface Drag {
  id: number;
  from: Source;
  tile: number;
  x: number;
  y: number;
  active: boolean;
}

/** A la classificació del RemiQuatre no hi ha columna de pistes. Cada pista hi suma tres moviments. */
const HINT_MOVES = 3;

export function RemiquatreScreen(props: Props) {
  useEffect(() => holdUpdates(), []);
  usePianoMusic('remidoku');
  return props.ponts ? <Bridges {...props} /> : <Four {...props} />;
}

/** El tauler obert: un nivell, un dels daus o, amb `null`, el repte del dia. */
function useBoard(open: (index: number) => void, first: number | null) {
  const day = useToday();
  const visit = useRef(false);
  const [index, setIndex] = useState(first);
  // Cada cop que s’obre un tauler, comença net.
  const [round, setRound] = useState(0);
  return { day, visit, index, id: index === null ? day : round, onDaily: () => setIndex(null),
    onOpen: (next: number) => { open(next); setIndex(next); setRound(n => n + 1); } };
}

/** El RemiQuatre és un repte d’Avui: el tauler del dia i, després, els daus. */
function Four(props: Props) {
  const path = useDice(fourDice);
  const { id, ...board } = useBoard(path.open, null);
  const { index, onOpen, onDaily } = board;
  return <Game {...props} {...board} key={id} path={path}
    bar={(info, today) => <DiceBar {...info} path={path} index={index} onOpen={onOpen} today={{ ...today, open: onDaily }} />}
    next={<DiceButton path={path} index={index} onOpen={onOpen}>Partida a l’atzar</DiceButton>}
    win={result => index !== null && <DiceWin {...result} path={path} index={index} onOpen={onOpen} onToday={onDaily} onHome={props.onHome} />} />;
}

/** El RemiPonts té circuit, i també repte del dia. */
function Bridges(props: Props) {
  const path = usePath(bridgeSeries);
  const map = useRef<HTMLDialogElement>(null);
  const { id, ...board } = useBoard(path.open, path.current);
  const { index, onOpen, onDaily } = board;
  const way = { path, map, onOpen, onHome: props.onHome };
  return <Game {...props} {...board} key={id} path={path}
    bar={(info, today) => <LevelBar {...info} {...way} index={index} today={{ ...today, open: onDaily }} />}
    next={<NextLevel path={path} onOpen={onOpen} />}
    win={result => index !== null && <LevelWin {...result} {...way} index={index} />} />;
}

interface GameProps extends Props {
  day: string;
  visit: React.RefObject<boolean>;
  path: Pick<ReturnType<typeof usePath<LevelPlay>>, 'plays' | 'save'> & { finish(index: number, effort: Effort, tiles: number): unknown };
  /** El nivell obert, o `null` al repte del dia. */
  index: number | null;
  bar(info: InfoProps, today: { day: string; done: boolean }): ReactNode;
  /** El botó que continua després del repte del dia. */
  next: ReactNode;
  win(result: { title: string; effort: Effort; third: string }): ReactNode;
}

function Game({ day, visit, path, index, bar, next, win, ponts, onHome, onRanking, tileStyle, onTileStyle }: GameProps) {
  const { loadStore, saveStore, record, dailyId, puzzle, solved, hint, minimum: minimumOf, levelPlay } = ponts ? bridgeStore : fourStore;
  const mode = ponts ? 'remiponts' : 'remiquatre';
  const name = ponts ? 'RemiPonts' : 'RemiQuatre';
  /** La casella de la pista i la fitxa que hi va, o -1 si sobra la que hi ha. */
  const [mark, setMark] = useState<{ index: number; tile: number } | null>(null);
  const [store, setStore] = useState(() => loadStore(day));
  const saved = useRef(store);
  const [choice, setChoice] = useState<Source | null>(null);
  const [notice, setNotice] = useState('');
  const [showResult, setShowResult] = useState(true);
  const [sound] = useState(() => createRemidokuSound(store.sound));
  const drag = useRef<Drag | null>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const suppress = useRef(false);
  const help = useRef<HTMLDialogElement>(null);
  const daily = index === null;
  const result = daily ? store.daily[day] : undefined;
  const [play, setPlay] = useState<Play>(() => {
    if (!daily) return levelPlay(index, path.plays[index]);
    const id = dailyId(day);
    return result ? { id, board: result.board, history: [], hints: result.hints, moves: result.moves, elapsedMs: result.seconds * 1000 }
      : store.play ?? { id, board: puzzle(id), history: [], moves: 0, elapsedMs: 0 };
  });
  const live = useRef(play);
  const { board, moves, history } = play;
  const start = puzzle(play.id);
  const count = board.filter(t => t >= 0).length;
  const done = solved(board, play.id);
  const answer = ponts ? solution(play.id) : [];
  const [errors, setErrors] = useState<number[]>(() => ponts && count === 16 ? mistakes(board, answer) : []);
  const returning = errors.length > 0;
  const minimum = minimumOf(play.id);
  const links = ponts ? bridges(answer) : [];
  const row = (i: number) => 1 + (i >> 2);
  const column = (i: number) => 1 + i % 4;
  function describeLinks(i: number) {
    if (!ponts) return '';
    const adjacent = neighbors[i].filter(j => joins(answer[i], answer[j]));
    return '. Ponts ' + adjacent.map(j => j < i ? i-j === 4 ? 'a dalt' : 'a l’esquerra' : j-i === 4 ? 'a baix' : 'a la dreta').join(', ');
  }
  const selected = choice && 'cell' in choice ? choice.cell : -1;
  const removable = selected >= 0 && board[selected] >= 0;
  const clock = useRef<number | null>(null);
  const seconds = Math.max(1, Math.ceil(play.elapsedMs / 1000));
  const date = day.split('-').reverse().join('/');
  const effort = { hints: play.hints ?? 0, undos: Math.max(0, moves - minimum), elapsed: play.elapsedMs };

  function update(next: Store) {
    saved.current = next;
    saveStore(next);
    setStore(next);
  }
  function keep(next: Play) {
    live.current = next;
    setPlay(next);
    if (daily) update(record(saved.current, day, next));
    else if (solved(next.board, next.id)) path.finish(index, { hints: next.hints ?? 0, undos: next.moves - minimum, elapsed: next.elapsedMs }, minimum);
    else path.save(index, { ...next, hints: next.hints ?? 0, undos: Math.max(0, next.moves - minimum), elapsed: next.elapsedMs });
  }
  useEffect(() => {
    sound.setEnabled(store.sound);
    return () => sound.setEnabled(false);
  }, [sound, store.sound]);

  // El rellotge comença en col·locar la primera fitxa i es pausa en sortir de la vista.
  useEffect(() => {
    if (done || !moves) return;
    function pause() {
      const current = live.current;
      if (clock.current !== null && !solved(current.board, current.id)) {
        keep({ ...current, elapsedMs: current.elapsedMs + Math.round(performance.now() - clock.current) });
      }
      clock.current = null;
    }
    function resume() {
      if (document.hidden) pause();
      else clock.current ??= performance.now();
    }
    resume();
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('pagehide', pause);
    window.addEventListener('pageshow', resume);
    return () => {
      pause();
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('pagehide', pause);
      window.removeEventListener('pageshow', resume);
    };
  }, [done, !!moves]);

  // Un sol retorn per comprovació, sense sumar moviments. Desfés recupera el grup sencer.
  useEffect(() => {
    if (!errors.length) return;
    const timer = window.setTimeout(() => {
      const current = live.current;
      setErrors([]);
      if (current.board !== board || (daily && dayKey() !== day)) return;
      keep({
        ...current,
        board: board.map((tile, i) => errors.includes(i) ? -1 : tile),
        history: [...current.history.slice(-79), board],
      });
      setNotice(errors.length === 1 ? 'La fitxa ha tornat al faristol.' : 'Les ' + errors.length + ' fitxes han tornat al faristol.');
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [errors, board, day]);

  function select(src: Source | null) {
    setMark(null);
    setChoice(src);
    setNotice('');
  }
  function edit(changes: Partial<Play>) {
    keep({ ...live.current, ...changes });
    select(null);
  }
  function trial(accept?: boolean) {
    if (play.trial) {
      edit({ ...(accept ? { history: [...play.trial.history, ...history].slice(-80) } : play.trial), trial: undefined });
      setNotice(accept ? 'Has conservat les jugades.' : 'Has recuperat el tauler anterior.');
    } else {
      edit({ trial: { board, history }, history: [] });
      setNotice('Prova una hipòtesi. Les fitxes noves tenen un punt lila.');
    }
  }
  function suggest() {
    if (mark !== null) {
      const wrong = mark.tile < 0;
      setChoice(wrong ? { cell: mark.index } : { rack: mark.tile });
      setNotice(wrong ? 'Prem «Retorna» per recuperar la fitxa.' : 'Fila ' + row(mark.index) + ', columna ' + column(mark.index) + ' · ' + label(mark.tile));
      return;
    }
    const tip = hint(board, play.id);
    edit({ hints: (play.hints ?? 0) + 1, ...daily && !ponts && { moves: moves + HINT_MOVES } });
    setMark(tip);
    setNotice(tip.text);
  }
  function apply(move: Move) {
    if (done || returning || (daily && dayKey() !== day)) return;
    const current = live.current;
    const next = change(current, move, ponts ? start : undefined);
    if (typeof next === 'string') { setNotice(next); return; }
    if (next === current) return;
    const now = performance.now();
    if (clock.current !== null) next.elapsedMs += Math.round(now - clock.current);
    const complete = solved(next.board, next.id);
    if (complete) next.trial = undefined;
    clock.current = complete ? null : now;
    keep(next);
    select(null);
    if (ponts && !complete && move !== 'undo' && !next.board.includes(-1)) {
      setErrors(mistakes(next.board, answer));
    }
    sound.unlock();
    if (complete) {
      sound.solved();
      setShowResult(false);
      window.setTimeout(() => setShowResult(true), 450);
      if (daily && !ponts) queueDailyResult('remiquatre', day);
    } else sound.place();
  }
  function tap(src: Source) {
    if (returning) return;
    if (suppress.current) { suppress.current = false; return; }
    if ('rack' in src) {
      if (selected >= 0) apply({ from: src, to: selected });
      else select(choice && 'rack' in choice && choice.rack === src.rack ? null : src);
      return;
    }
    const i = src.cell;
    if (start[i] >= 0) { setNotice('Les fitxes amb marc blanc són fixes.'); return; }
    if (!choice) select(src);
    else if (i === selected) removable ? apply({ from: src, to: null }) : select(null);
    else if ('rack' in choice || removable) apply({ from: choice, to: i });
    else if (board[i] >= 0) apply({ from: src, to: selected });
    else select(src);
  }
  function begin(e: PointerEvent<HTMLButtonElement>, from: Source) {
    suppress.current = false;
    if (!e.isPrimary || e.button !== 0 || done || returning) return;
    const tile = 'rack' in from ? from.rack : start[from.cell] >= 0 ? -1 : board[from.cell];
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { from, tile, id: e.pointerId, x: e.clientX, y: e.clientY, active: false };
  }
  function track(e: PointerEvent) {
    const d = drag.current, el = ghost.current;
    if (!d || d.id !== e.pointerId || d.tile < 0 || !el) return;
    if (!d.active) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return;
      d.active = true;
      el.hidden = false;
      el.dataset.ink = String(color(d.tile));
      el.textContent = String(numberOf(d.tile));
    }
    el.style.left = e.clientX + 'px';
    el.style.top = e.clientY + 'px';
  }
  function cancelDrag() {
    drag.current = null;
    if (ghost.current) ghost.current.hidden = true;
  }
  function drop(e: PointerEvent) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    cancelDrag();
    if (!d.active) {
      // Android pot ometre el clic just després d'arrossegar. Un toc compta una sola vegada.
      if (e.pointerType === 'touch') {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) tap(d.from);
        suppress.current = true;
      }
      return;
    }
    suppress.current = true;
    select(null);
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const cell = hit?.closest<HTMLElement>('[data-rq-cell]');
    if (cell) apply({ from: d.from, to: Number(cell.dataset.rqCell) });
    else if (hit?.closest('.rq-rack') && 'cell' in d.from) apply({ from: d.from, to: null });
  }
  function check() {
    if (ponts) {
      cancelDrag();
      select(null);
      const wrong = mistakes(board, answer);
      setErrors(wrong);
      if (!wrong.length) setNotice('Vas bé! Totes les fitxes col·locades encaixen.');
      return;
    }
    const n = solutions(board).length;
    setNotice(n === 0 ? 'Aquesta posició no té solució. Desfés una jugada.' :
      n === 1 ? 'Queda una solució possible.' : 'Encara hi ha dues solucions possibles.');
  }
  const rack = [...cells];
  if (store.sortByNumber) rack.sort((a,b) => numberOf(a) - numberOf(b));
  const detail = choice && 'rack' in choice ? 'Toca una casella per col·locar-hi ' + (numberOf(choice.rack) === 1 ? 'l’' : 'el ') + label(choice.rack) + '.' :
    removable ? 'Mou la fitxa o torna-la al faristol amb «Retorna».' :
    selected >= 0 ? 'Tria una fitxa del faristol.' : 'Tria una fitxa i toca una casella buida.';

  return (
    <section className={'rq rq-' + tileStyle + (ponts ? ' rp' : '')} data-no-app-swipe onPointerMove={track} onPointerUp={drop} onPointerCancel={cancelDrag}
      onKeyDown={e => {
        suppress.current = false;
        if (returning || document.querySelector('dialog[open]')) return;
        if (e.key === 'Escape') { select(null); setShowResult(false); }
        if (e.key === 'Delete' && removable) apply({ from: { cell: selected }, to: null });
        if (e.key.toLowerCase() === 'z' && !e.metaKey && !e.ctrlKey) apply('undo');
      }}>
      <div className="rq-wrap">
        <Head>
          <GameTop name={name} onHome={onHome} onRanking={onRanking} sound={store.sound}
            onSound={() => update({ ...saved.current, sound: !store.sound })} onHelp={() => help.current?.showModal()} />
          {bar({
            detail: ponts ? difficulties[play.id % 4] : daily ? <Clock elapsed={() => done || clock.current === null ? live.current.elapsedMs : live.current.elapsedMs + performance.now() - clock.current} /> : undefined,
            left: count + ' de 16', ratio: count / 16,
          }, { day, done: !!store.daily[day] })}
        </Head>
        {ponts ? <div className="rq-rule rp-rule">
          <span><b>Amb pont</b> · Mateix color o número</span>
          <span><b>Sense pont</b> · Color i número diferents</span>
        </div> : <p className="rq-rule">Omple cada fila i columna sense repetir <strong>cap color ni cap número.</strong></p>}
        <div className="rq-play">
          <div className="rq-frame">
            <div className="rq-board" role="group" aria-label="Tauler de quatre per quatre">
              {links.map(({ i, j }) => <i key={i + '-' + j} aria-hidden="true" className={'rp-link' + (j-i === 4 ? ' vertical' : '')}
                style={{ left: (50 + ((column(i)+column(j))/2 - 2.5)*25.2) + '%', top: (50 + ((row(i)+row(j))/2 - 2.5)*25.2) + '%' }} />)}
              {board.map((tile, i) => (
                <button key={i} data-rq-cell={i}
                  data-error={errors.includes(i) || undefined} data-suggest={mark?.index === i || undefined}
                  data-trial={play.trial && play.trial.board[i] !== tile && tile >= 0 || undefined}
                  data-fixed={start[i] >= 0 ? '' : undefined} disabled={done || returning}
                  aria-label={`Fila ${1+(i>>2)}, columna ${1+i%4}, ${tile < 0 ? 'buida' : label(tile)}${start[i]>=0 ? ', pista fixa' : ''}${describeLinks(i)}${errors.includes(i) ? ', incorrecta' : ''}`}
                  aria-pressed={selected === i} onClick={() => tap({ cell: i })} onPointerDown={e => begin(e, { cell: i })}>
                  {tile >= 0 && <Tile tile={tile} />}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="rq-panel">
          {done ? daily && <div className="mj mj-tools"><button className="mj-gold" onClick={() => setShowResult(true)}>Mostra el resultat</button></div> : <>
            <div className="rq-row">
              <strong>Faristol</strong>
              <button className="rq-sort" onClick={() => update({ ...saved.current, sortByNumber: !store.sortByNumber })}>
                <SwapIcon />{store.sortByNumber ? 'Per número' : 'Per color'}
              </button>
            </div>
            <div className="rq-rack" role="group" aria-label="Faristol">
              {rack.map(t => <button key={t} data-rq-tile={t} data-number={numberOf(t)} disabled={returning || board.includes(t)}
                aria-pressed={!!choice && 'rack' in choice && choice.rack === t} aria-label={label(t)}
                onClick={() => tap({ rack: t })} onPointerDown={e => begin(e, { rack: t })}>
                {!board.includes(t) && <Tile tile={t} />}
              </button>)}
            </div>
            <p className="rq-notice" role="status">{returning
              ? (errors.length === 1 ? 'La fitxa marcada tornarà al faristol.' : 'Les ' + errors.length + ' fitxes marcades tornaran al faristol.')
              : notice || detail}</p>
            <Tools onUndo={() => apply('undo')} onHint={suggest} onReset={() => apply('reset')}
              canUndo={!returning && !!history.length} canHint={!returning} canReset={!returning && count > 16 - minimum}
              hint={mark ? 'Mostra' : 'Pista'}>
              <button disabled={returning || !removable} onClick={() => apply({ from: { cell: selected }, to: null })}>Retorna</button>
              {ponts && <button disabled={returning} onClick={() => trial(false)}>{play.trial ? 'Descarta' : 'Prova'}</button>}
              <button className="mj-gold" disabled={returning} onClick={play.trial ? () => trial(true) : check}><CheckIcon />{play.trial ? 'Conserva' : 'Comprova'}</button>
            </Tools>
          </>}
        </div>
      </div>
      <span className="rq-tile rq-ghost" ref={ghost} hidden aria-hidden="true" />
      {moves === 0 && !done && <GestureGuide visit={visit} game={mode} gestures={second => {
        const example = ponts ? answer : solutions(board)[Number(second)];
        return cells.filter(i=>board[i]<0).map(i => ({
          from: '[data-rq-tile="' + example[i] + '"]', to: '[data-rq-cell="' + i + '"]', piece: <Tile tile={example[i]} />,
        }));
      }} />}
      <HelpDialog box={help} music dice={!ponts} third="sense moviments de més"
        extra={<button onClick={() => onTileStyle(tileStyle === 'classic' ? 'invers' : 'classic')}>Fitxes {tileStyle === 'classic' ? 'de color' : 'clàssiques'}</button>}>
        {ponts ? <>
          <TileExample game="remiponts" />
          <p>Omple el tauler. Les fitxes amb marc blanc són fixes. Compara les veïnes en horitzontal i vertical.</p>
          <p><b>Amb pont</b> comparteixen número o color. El 2 i el 4 vermells s’uneixen tot i que no són consecutius.</p>
          <p><b>Sense pont</b> canvien tant el número com el color, com passa amb el 4 vermell i el 3 negre.</p>
          <p>Toca o arrossega una fitxa. Dos tocs la tornen al faristol. «Comprova» marca els errors en vermell durant dos segons i torna les fitxes al faristol.</p>
          <p>«Prova» permet assajar una jugada. «Pista» indica la casella i «Mostra» la fitxa. L’índex compta el temps i els moviments.</p>
        </> : <>
        <p>Les fitxes amb <b>marc blanc</b> són fixes. Col·loca les altres. Cada fila i cada columna ha de tenir els quatre colors i els números de l’1 al 4.</p>
        <p>Arrossega una fitxa o toca-la i tria una casella. Per tornar-la al faristol, toca-la dues vegades. També pots intercanviar dues fitxes.</p>
        <p>El repte del dia té dues solucions i les partides a l’atzar, una. «Comprova» et diu si encara hi ha sortida.</p>
        <p>«Pista» marca una casella i «Mostra» la fitxa. L’índex té en compte el temps i els moviments, i cada pista hi suma {HINT_MOVES} moviments. Tornar a començar no els esborra.</p>
        </>}
      </HelpDialog>
      {!daily && done && win({ title: 'Ben jugat!', effort,
        third: effort.undos ? plural(effort.undos, 'moviment de més', 'moviments de més') : 'sense moviments de més' })}
      {daily && done && showResult && <div className="mj-overlay">
        <ResultWindow section={mode} tone="guanya" icon={ponts ? <RemipontsIcon /> : <RemiquatreIcon />} kicker={name}
          dialog={'Resultat del ' + name} title="Repte del dia" subtitle={date}
          figure={moves} unit="moviments" headline="Ben jugat!" detail={ponts ? 'Totes les fitxes encaixen amb els ponts.' : 'Has completat les quatre files i les quatre columnes.'}
          stats={[{label:'Temps',value:formatTime(seconds)},{label:'Índex',value:scoreFor({ moves, seconds, minimum, hints:play.hints ?? 0 })}]}
          actions={<>
            {next}
            {onRanking && <button onClick={onRanking}>Classificació</button>}
            <button onClick={() => setShowResult(false)}>Mira el tauler</button>
            <button onClick={onHome}>Inici</button>
          </>}
          share={<ResultShare title={name} text={`${name} · ${date}\n${moves} moviments en ${formatTime(seconds)}\n${modeShareUrl(gameUrl(), mode)}`} />} />
      </div>}
    </section>
  );
}
