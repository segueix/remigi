import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { queueDailyResult } from '../cloud/miniGameSync';
import { TileExample } from '../components/FirstPlay';
import { GestureGuide } from '../components/GestureGuide';
import { BackIcon, CheckIcon, DailyIcon, DausIcon, HelpIcon, RankingIcon, RemiquatreIcon, RemipontsIcon, HintIcon, ResetIcon, SwapIcon, UndoIcon } from '../components/icons';
import { ResultShare, ResultWindow } from '../components/ResultWindow';
import { SoundToggle } from '../components/SoundToggle';
import { dayKey, msUntilNextDay } from '../dia/daily';
import { useMusicPrefs } from '../musica/useMusicPrefs';
import { usePianoMusic } from '../piano/usePianoMusic';
import { holdUpdates } from '../pwa/updates';
import { formatTime, scoreFor } from '../remidoku/diari';
import { createRemidokuSound } from '../remidoku/so';
import { bridgeStore } from '../remiponts/desat';
import { bridges, solution, mistakes, difficulties, hint, neighbors, joins } from '../remiponts/game';
import { fourStore, type Store } from '../remiquatre/desat';
import { cells, change, color, label, newPlay, numberOf, randomId, solutions, type Move, type Play, type Source } from '../remiquatre/game';
import type { TileStyle } from '../state/useTileStyle';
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

export function RemiquatreScreen(props: Props) {
  const [day, setDay] = useState(dayKey);
  const visit = useRef(false);
  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      setDay(dayKey());
      timer = window.setTimeout(refresh, msUntilNextDay() + 100);
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);
  useEffect(() => holdUpdates(), []);
  usePianoMusic('remidoku');
  return <Game {...props} key={day + String(props.ponts)} day={day} visit={visit} />;
}

function Game({ day, visit, ponts, onHome, onRanking, tileStyle, onTileStyle }: Props & { day: string; visit: React.RefObject<boolean> }) {
  const { loadStore, saveStore, record, dailyId, puzzle, solved, count: size } = ponts ? bridgeStore : fourStore;
  const mode = ponts ? 'remiponts' : 'remiquatre';
  const name = ponts ? 'RemiPonts' : 'RemiQuatre';
  const [mark, setMark] = useState<number | null>(null);
  const [store, setStore] = useState(() => loadStore(day));
  const saved = useRef(store);
  const [practice, setPractice] = useState(false);
  const [choice, setChoice] = useState<Source | null>(null);
  const [notice, setNotice] = useState('');
  const [showResult, setShowResult] = useState(true);
  const [music, setMusic] = useMusicPrefs();
  const [sound] = useState(() => createRemidokuSound(store.sound));
  const drag = useRef<Drag | null>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const suppress = useRef(false);
  const help = useRef<HTMLDialogElement>(null);
  const confirm = useRef<HTMLDialogElement>(null);
  const [prompt, setPrompt] = useState<'roll' | 'reset'>('reset');
  const id = dailyId(day);
  const result = store.daily[day];
  const fresh = (n: number) => newPlay(n, puzzle(n));
  const play: Play = practice && store.random ? store.random : result
    ? { id, board: result.board, history: [], hints: result.hints, moves: result.moves, elapsedMs: result.seconds * 1000 }
    : store.play ?? fresh(id);
  const { board, moves, history } = play;
  const start = puzzle(play.id);
  const count = board.filter(t => t >= 0).length;
  const done = solved(board, play.id);
  const answer = ponts ? solution(play.id) : [];
  const [errors, setErrors] = useState<number[]>(() => ponts && count === 16 ? mistakes(board, answer) : []);
  const returning = errors.length > 0;
  const minimum = start.filter(t => t < 0).length;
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
  const target = practice ? 'random' : 'play';
  const clock = useRef<number | null>(null);
  const seconds = Math.max(1, Math.ceil(play.elapsedMs / 1000));
  const date = day.split('-').reverse().join('/');
  const title = practice ? 'Partida a l’atzar' : 'Repte del dia';

  function update(next: Store) {
    saved.current = next;
    saveStore(next);
    setStore(next);
  }
  useEffect(() => {
    sound.setEnabled(store.sound);
    return () => sound.setEnabled(false);
  }, [sound, store.sound]);

  // El rellotge comença en col·locar la primera fitxa i es pausa en sortir de la vista.
  useEffect(() => {
    if (done || !moves) return;
    function pause() {
      const current = saved.current[target];
      if (clock.current !== null && current && !solved(current.board, current.id)) {
        const elapsedMs = current.elapsedMs + Math.round(performance.now() - clock.current);
        saved.current = { ...saved.current, [target]: { ...current, elapsedMs } };
        saveStore(saved.current);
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
  }, [target, done, !!moves, play.id]);

  // Un sol retorn per comprovació, sense sumar moviments. Desfés recupera el grup sencer.
  useEffect(() => {
    if (!errors.length) return;
    const timer = window.setTimeout(() => {
      const current = saved.current[target];
      setErrors([]);
      if (!current || current.board !== board || dayKey() !== day) return;
      const next = {
        ...current,
        board: board.map((tile, i) => errors.includes(i) ? -1 : tile),
        history: [...current.history.slice(-79), board],
      };
      update({ ...saved.current, [target]: next });
      setNotice(errors.length === 1 ? 'La fitxa ha tornat al faristol.' : 'Les ' + errors.length + ' fitxes han tornat al faristol.');
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [errors, board, target, day]);

  function select(src: Source | null) {
    setMark(null);
    setChoice(src);
    setNotice('');
  }
  function edit(changes: Partial<Play>) {
    const current = saved.current[target] ?? play;
    update({ ...saved.current, [target]: { ...current, ...changes } });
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
      const wrong = board[mark] >= 0;
      setChoice(wrong ? { cell: mark } : { rack: answer[mark] });
      setNotice(wrong ? 'Prem «Retorna» per recuperar la fitxa.' : 'Fila ' + row(mark) + ', columna ' + column(mark) + ' · ' + label(answer[mark]));
      return;
    }
    const tip = hint(board, answer);
    edit({ hints: (play.hints ?? 0) + 1 });
    setMark(tip.index);
    setNotice(tip.text);
  }
  function apply(move: Move) {
    if (done || returning || dayKey() !== day) return;
    const current = saved.current[target] ?? play;
    const next = change(current, move, ponts ? start : undefined);
    if (typeof next === 'string') { setNotice(next); return; }
    if (next === current) return;
    const now = performance.now();
    if (clock.current !== null) next.elapsedMs += Math.round(now - clock.current);
    const complete = solved(next.board, next.id);
    if (complete) next.trial = undefined;
    clock.current = complete ? null : now;
    update(record(saved.current, day, next, practice));
    select(null);
    if (ponts && !complete && move !== 'undo' && !next.board.includes(-1)) {
      setErrors(mistakes(next.board, answer));
    }
    sound.unlock();
    if (complete) {
      sound.solved();
      setShowResult(true);
      if (!practice && !ponts) queueDailyResult('remiquatre', day);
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
    if (start[i] >= 0) { setNotice(ponts ? 'Les fitxes amb marc blanc són fixes.' : 'Les tres fitxes amb marc blanc són fixes.'); return; }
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
  function roll() {
    const prev = saved.current.random;
    if (practice || !prev || solved(prev.board, prev.id)) {
      if (practice) clock.current = null;
      update({ ...saved.current, random: fresh(randomId(id, prev?.id, size)) });
    }
    setPractice(true);
    setShowResult(true);
    select(null);
  }
  function ask(kind: 'reset' | 'roll') {
    if (kind === 'roll' && (!practice || !moves || done)) { roll(); return; }
    setPrompt(kind);
    confirm.current?.showModal();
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
        if (returning || help.current?.open || confirm.current?.open) return;
        if (e.key === 'Escape') { select(null); setShowResult(false); }
        if (e.key === 'Delete' && removable) apply({ from: { cell: selected }, to: null });
        if (e.key.toLowerCase() === 'z' && !e.metaKey && !e.ctrlKey) apply('undo');
      }}>
      <div className="rq-wrap">
        <header className="rq-header">
          <button aria-label="Torna a l’inici" onClick={onHome}><BackIcon /></button>
          <h1><span>Remi</span>{ponts ? 'Ponts' : 'Quatre'}</h1>
          {onRanking && <button aria-label={'Classificació del ' + name} onClick={onRanking}><RankingIcon /></button>}
          <button aria-label="Com es juga" onClick={() => help.current?.showModal()}><HelpIcon /></button>
          <button className="rq-dice" disabled={returning} aria-label="Partida a l’atzar" onClick={() => ask('roll')}><DausIcon /></button>
        </header>
        {ponts ? <div className="rq-rule rp-rule">
          <span><b>Amb pont</b> · Mateix color o número</span>
          <span><b>Sense pont</b> · Color i número diferents</span>
        </div> : <p className="rq-rule">Omple cada fila i columna sense repetir <strong>cap color ni cap número.</strong></p>}
        <div className="rq-play">
          <div className="rq-row">
            {practice ? <button className="rq-day" disabled={returning} onClick={() => { select(null); setPractice(false); setShowResult(true); }}><DailyIcon />Torna al repte del dia</button>
              : <strong>Avui · {date.slice(0,5)}</strong>}
            {ponts && <span className="rp-tier">{difficulties[play.id % 4]}</span>}
            <span className="rq-meter"><span style={{ width: count * 6.25 + '%' }} /></span>
            <b>{count} de 16</b>
          </div>
          <div className="rq-frame">
            <div className="rq-board" role="group" aria-label="Tauler de quatre per quatre">
              {links.map(({ i, j }) => <i key={i + '-' + j} aria-hidden="true" className={'rp-link' + (j-i === 4 ? ' vertical' : '')}
                style={{ left: (50 + ((column(i)+column(j))/2 - 2.5)*25.2) + '%', top: (50 + ((row(i)+row(j))/2 - 2.5)*25.2) + '%' }} />)}
              {board.map((tile, i) => (
                <button key={i} data-rq-cell={i}
                  data-error={errors.includes(i) || undefined} data-suggest={mark === i || undefined}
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
          {done ? <button className="rq-gold" onClick={() => setShowResult(true)}>Mostra el resultat</button> : <>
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
            <div className="rq-actions">
              <button disabled={returning || !history.length} onClick={() => apply('undo')}><UndoIcon />Desfés</button>
              <button disabled={!removable} onClick={() => apply({ from: { cell: selected }, to: null })}>Retorna</button>
              {ponts ? <button disabled={returning} onClick={suggest}><HintIcon />{mark === null ? 'Pista' : 'Mostra'}</button>
                : <button className="rq-gold" onClick={check}><CheckIcon />Comprova</button>}
              <button disabled={returning || (!history.length && !play.trial)} aria-label="Torna a començar" onClick={() => ask('reset')}><ResetIcon /></button>
            </div>
            {ponts && <div className="rp-actions">
              <button disabled={returning} onClick={() => trial(false)}>{play.trial ? 'Descarta' : 'Prova'}</button>
              <button className="rq-gold" disabled={returning} onClick={play.trial ? () => trial(true) : check}><CheckIcon />{play.trial ? 'Conserva' : 'Comprova'}</button>
            </div>}
            <p className="rq-notice" role="status">{returning
              ? (errors.length === 1 ? 'La fitxa marcada tornarà al faristol.' : 'Les ' + errors.length + ' fitxes marcades tornaran al faristol.')
              : notice || detail}</p>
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
      <dialog className="rq-dialog" ref={help} aria-label="Com es juga">
        <h2>Com es juga</h2>
        {ponts ? <>
          <TileExample game="remiponts" />
          <p>Omple el tauler. Les fitxes amb marc blanc són fixes. Compara les veïnes en horitzontal i vertical.</p>
          <p><b>Amb pont</b> comparteixen número o color. El 2 i el 4 vermells s’uneixen tot i que no són consecutius.</p>
          <p><b>Sense pont</b> canvien tant el número com el color, com passa amb el 4 vermell i el 3 negre.</p>
          <p>Toca o arrossega una fitxa. Dos tocs la tornen al faristol. «Comprova» marca els errors en vermell durant dos segons i torna les fitxes al faristol.</p>
          <p>«Prova» permet assajar una jugada. «Pista» indica la casella i «Mostra» la fitxa. L’índex compta el temps i els moviments.</p>
        </> : <>
        <p>Les tres fitxes amb <b>marc blanc</b> són fixes. Col·loca les altres tretze. Cada fila i cada columna ha de tenir els quatre colors i els números de l’1 al 4.</p>
        <p>Arrossega una fitxa o toca-la i tria una casella. Per tornar-la al faristol, toca-la dues vegades. També pots intercanviar dues fitxes.</p>
        <p>Hi ha dues solucions vàlides. «Comprova» et diu si encara hi ha sortida. L’índex té en compte el temps i els moviments, fins i tot si tornes a començar.</p>
        </>}
        <p>El dau obre una partida a l’atzar i conserva el repte del dia.</p>
        <div className="rq-tools">
          <SoundToggle kind="music" on={music.on && music.volume > 0} onToggle={() => setMusic({ ...music, on: !music.on, volume: music.volume || 60 })} />
          <SoundToggle kind="effects" on={store.sound} onToggle={() => update({ ...saved.current, sound: !store.sound })} />
          <button onClick={() => onTileStyle(tileStyle === 'classic' ? 'invers' : 'classic')}>Fitxes {tileStyle === 'classic' ? 'de color' : 'clàssiques'}</button>
        </div>
        <button className="rq-gold" onClick={() => help.current?.close()}>Entesos</button>
      </dialog>
      <dialog className="rq-dialog" ref={confirm}>
        <h2>{prompt === 'reset' ? 'Tornem a començar?' : 'Partida nova?'}</h2>
        <p>{prompt === 'reset' ? 'Es conservaran les fitxes fixes, el temps i els moviments.' : 'Es deixarà la partida a l’atzar actual.'}</p>
        <div className="rq-tools">
          <button onClick={() => confirm.current?.close()}>Cancel·la</button>
          <button className="rq-gold" onClick={() => { confirm.current?.close(); prompt === 'roll' ? roll() : apply('reset'); }}>Continua</button>
        </div>
      </dialog>
      {done && showResult && <div className="rq-overlay">
        <ResultWindow section={mode} tone="guanya" icon={ponts ? <RemipontsIcon /> : <RemiquatreIcon />} kicker={name}
          dialog={'Resultat del ' + name} title={title} subtitle={practice ? undefined : date}
          figure={moves} unit="moviments" headline="Ben jugat!" detail={ponts ? 'Totes les fitxes encaixen amb els ponts.' : 'Has completat les quatre files i les quatre columnes.'}
          stats={[{label:'Temps',value:formatTime(seconds)},{label:'Índex',value:scoreFor({ moves, seconds, minimum, hints:play.hints ?? 0 })}]}
          actions={<>
            <button onClick={() => setShowResult(false)}>Veure el tauler</button>
            {!practice && onRanking && <button onClick={onRanking}>Classificació</button>}
            <button onClick={roll}><DausIcon />Partida a l’atzar</button>
            <button onClick={onHome}>Inici</button>
          </>}
          share={!practice && <ResultShare title={name} text={`${name} · ${date}\n${moves} moviments en ${formatTime(seconds)}\n${modeShareUrl(gameUrl(), mode)}`} />} />
      </div>}
    </section>
  );
}
