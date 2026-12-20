import { dayKey } from '../dia/daily';
import * as stairs from './progress';
import * as togans from '../togans/progress';
import { FIRST, FEATURED } from '../togans/catalog';
type Board = number[][];
interface Snapshot {
  rows: Board;
  history: Board[];
}
interface Play extends Snapshot {
  trial: Snapshot | null;
  elapsed: number;
  hints: number;
  steps: number;
}
interface Selection {
  c: number;
  d: number;
}
interface Target extends Selection {
  k: number;
  from: number;
  other: number;
}
interface Hint extends Target {
  x: number;
  paths: number[];
  free: number;
}
const numberOrZero = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0;
function load(key: string, previousSound?: () => { sound: boolean }): {
  plays: Record<number, Play>;
  sound: boolean;
} {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (!data && previousSound) return { plays: {}, ...previousSound() };
    return { plays: data?.plays && typeof data.plays === 'object' && !Array.isArray(data.plays) ? data.plays : {}, sound: data?.sound !== false };
  }
  catch {
    return { plays: {}, sound: true };
  }
}
// Cada fila guarda les caselles en ordre de recorregut. Un -1 és una casella pendent.
export function mountGame(
  root: ShadowRoot,
  onHome: () => void,
  mode: 'remigraons' | 'togans',
  levelsData: { paths: Board; visible: number[] }[],
) {
  const descending = mode === 'togans';
  const name = descending ? 'Togans' : 'RemiGraons';
  const total = levelsData.length;
  const { STORE_KEY, readProgress, saveProgress, recordFinish } = descending ? togans : stairs;
  const numberOf = (i: number) => i + (descending ? FIRST : 1);
  const featured = (i: number) => descending && FEATURED.has(numberOf(i));
  const star = (i: number) => featured(i) ? '<span aria-hidden="true" class="star">★</span>' : '';
  if (descending) {
    const brand = root.querySelector<HTMLElement>('.brand')!;
    brand.setAttribute('aria-label', name);
    brand.innerHTML = `<svg class="logo" viewBox="0 0 54 46" aria-hidden="true">
      <path d="M5 8h20v15h20v16" stroke="#99f7eb" stroke-width="8"/>
      <g fill="#12afa9" stroke="#cffdf7" stroke-width="1.5">
        <rect x="1" y="1" width="17" height="17" rx="4"/><rect x="18" y="14" width="17" height="17" rx="4"/>
        <rect x="35" y="27" width="17" height="17" rx="4" fill="#ffc143" stroke="#fff1bc"/>
      </g>
      <g font-size="13" fill="white" text-anchor="middle" font-weight="900">
        <text x="9.5" y="14">6</text><text x="26.5" y="27">5</text><text x="43.5" y="40" fill="#55310e">4</text>
      </g></svg>To<span>gans</span>`;
  }
  const $ = (id: string) => root.getElementById(id)!;
  const button = (id: string) => root.querySelector<HTMLButtonElement>('#' + id)!;
  const colors = ['blau', 'vermell', 'groc', 'negre', 'lila', 'verd', 'taronja'], names = descending ? ['Expert'] : ['Difícil', 'Expert', 'Mestre'];
  const icon = (id: string) => '<svg aria-hidden="true"><use href="#i-' + id + '"/></svg>';
  root.querySelectorAll<HTMLElement>('[data-i]').forEach(x => x.insertAdjacentHTML('afterbegin', icon(x.dataset.i!)));
  const board = $('board'), modal = root.querySelector('dialog')!;
  const copy = (a: Board) => a.map(r => r.slice());
  const pad = (x: number) => String(x).padStart(2, '0');
  const fmt = (t: number) => pad(Math.floor(t / 60)) + ':' + pad(t % 60);
  const progress = readProgress();
  const db = load(STORE_KEY, descending ? togans.previousSound : undefined);
  let level: number, n: number, goal: Board, rows: Board;
  let historyStack: Board[] = [], trial: Snapshot | null = null;
  let sel: Selection | null = null, tip: Hint | null = null;
  let errors: number[] = [], drag: {
    id: number;
    x: number;
  } | null = null;
  let elapsed = 0, hints = 0, tick = 0, clockStart = 0, steps = 0, finished = false;
  let audio: AudioContext | undefined;
  const listeners = new AbortController();
  const { signal } = listeners;
  const freq = [262, 294, 330, 349, 392, 440, 494, 523, 659];
  function tone(i = 1) {
    if (signal.aborted || !db.sound)
      return;
    try {
      audio ??= new AudioContext();
      if (audio.state === 'suspended')
        audio.resume();
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
      o.frequency.value = freq[i];
      g.gain.setValueAtTime(.055, t);
      g.gain.exponentialRampToValueAtTime(.0001, t + .32);
      o.connect(g);
      g.connect(audio.destination);
      o.start();
      o.stop(t + .34);
    }
    catch { }
  }
  function soundIcon() {
    $('sound').innerHTML = icon(db.sound ? 'sound' : 'mute');
    $('sound').setAttribute('aria-label', db.sound ? 'Silencia el so' : 'Activa el so');
  }
  function persist() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); }
    catch { /* La partida continua en memòria. */ }
  }
  function seconds() { return Math.floor((elapsed + (clockStart ? performance.now() - clockStart : 0)) / 1000); }
  function clock() {
    const run = !document.hidden && !modal.open && !finished && (steps > 0 || !!sel || hints > 0);
    if (!run && clockStart) {
      elapsed += performance.now() - clockStart;
      clockStart = 0;
    }
    if (run && !clockStart)
      clockStart = performance.now();
    $('time').textContent = fmt(seconds());
  }
  function save() {
    progress.current = level;
    progress.started = !finished && (steps > 0 || hints > 0);
    saveProgress(progress);
    // Un cop guanyat el tauler ja no cal conservar els passos per desfer.
    db.plays[level] = {
      rows: trial ? trial.rows : rows,
      history: finished ? [] : trial ? trial.history : historyStack,
      trial: trial ? { rows, history: historyStack } : null,
      elapsed: elapsed + (clockStart ? performance.now() - clockStart : 0),
      hints, steps,
    };
    persist();
  }
  function value(k: number) { return descending ? n - k : k + 1; }
  function shown(c: number) { return levelsData[level].visible.includes(c); }
  function fixedAt(c: number, k: number) { return k === 0 || k === n - 1 && shown(c); }
  function empty() { return goal.map((p, c) => p.map((x, k) => fixedAt(c, k) ? x : -1)); }
  function directions(c: number) { return shown(c) ? [1, -1] : [1]; }
  function hasMoves(p: number[], c: number) { return p.some((x, k) => x >= 0 && !fixedAt(c, k)); }
  function intro() {
    if (descending) return 'Comença en un 6 i baixa fins a l’1. Omple les 36 caselles.';
    const v = levelsData[level].visible.length;
    return v ? 'Hi ha ' + (n - v) + ' arribades ocultes. Traça cada escala de l’1 al ' + n + '.' : 'Totes les arribades són ocultes. Traça cada escala de l’1 al ' + n + '.';
  }
  const dist = (a: number, b: number) => Math.abs(a % n - b % n) + Math.abs(Math.floor(a / n) - Math.floor(b / n));
  const near = (a: number, b: number) => a >= 0 && b >= 0 && dist(a, b) === 1;
  function valid(mat: Board | undefined): mat is Board {
    if (!Array.isArray(mat) || mat.length !== n)
      return false;
    const seen = new Set();
    return mat.every((p, c) => Array.isArray(p) && p.length === n && p[0] === goal[c][0] && (!shown(c) || p[n - 1] === goal[c][n - 1]) &&
      (shown(c) ? /^1+0*1*$/ : /^1+0*$/).test(p.map(x => +(x !== -1)).join('')) && p.every((x, j) => x === -1 || (Number.isInteger(x) && x >= 0 && x < n * n && !seen.has(x) && seen.add(x) && (!j || p[j - 1] === -1 || near(x, p[j - 1])))));
  }
  function openLevel(i: number, fresh = false) {
    clearTimeout(tick);
    level = i;
    goal = levelsData[i].paths;
    n = goal.length;
    const saved = fresh ? undefined : db.plays[i];
    const s = saved && valid(saved.rows) ? saved : undefined;
    rows = s ? copy(s.rows) : empty();
    historyStack = s && Array.isArray(s.history) ? s.history.filter(valid) : [];
    steps = numberOrZero(s?.steps);
    elapsed = numberOrZero(s?.elapsed);
    hints = numberOrZero(s?.hints);
    clockStart = 0;
    sel = tip = trial = drag = null;
    errors = [];
    if (s?.trial && valid(s.trial.rows)) {
      trial = { rows, history: historyStack };
      rows = copy(s.trial.rows);
      historyStack = Array.isArray(s.trial.history) ? s.trial.history.filter(valid) : [];
    }
    finished = !trial && rows.every(p => !p.includes(-1));
    $('level').innerHTML = 'Repte ' + pad(numberOf(i)) + (descending ? star(i) : ' / ' + total);
    $('size').textContent = names[descending ? 0 : n - 5] + ' · ' + n + '×' + n;
    board.style.setProperty('--n', String(n));
    board.style.gridTemplateRows = 'repeat(' + n + ',1fr)';
    board.innerHTML = Array.from({ length: n * n }, (_, j) => '<button class="slot" data-x="' + j + '"></button>').join('');
    closeDialog();
    paint();
    save();
  }
  const at = (x: number) => { for (let c = 0; c < n; c++) {
    let k = rows[c].indexOf(x);
    if (k !== -1)
      return { c, k };
  } return null; };
  const done = (c: number) => !rows[c].includes(-1);
  function target(s = sel) {
    if (!s || done(s.c) || !shown(s.c) && s.d === -1)
      return null;
    const { c, d } = s, r = rows[c], k = d === 1 ? r.indexOf(-1) : r.lastIndexOf(-1);
    return { c, d, k, from: r[k - d], other: r[k + d] ?? -1 };
  }
  function choices(x: number, s = sel) {
    const t = target(s);
    return t && !at(x) && near(t.from, x) && (t.other === -1 || near(t.other, x));
  }
  function message(txt = '', type = '') {
    const t = target();
    $('msg').className = type;
    $('msg').textContent = txt || (finished ? 'Has completat totes les escales!' : t ? (value(t.k) === 1 ? 'Posa l’' : 'Posa el ') + value(t.k) + ' ' + colors[t.c] + ' en una casella veïna.' : sel ? 'Escala completa. Tria un altre color o prem «Esborra».' : trial ? 'Estàs fent una prova. Pots conservar-la o descartar-la.' : intro());
  }
  function paint(txt = '', type = '', last = -1) {
    const t = target(), filled = new Map<number, {
      c: number;
      k: number;
    }>();
    rows.forEach((p, c) => p.forEach((x, k) => { if (x >= 0)
      filled.set(x, { c, k }); }));
    for (let x = 0; x < n * n; x++) {
      const el = board.children[x] as HTMLButtonElement, item = filled.get(x), coord = 'ABCDEFG'[x % n] + (Math.floor(x / n) + 1);
      let html = '', label = coord, cls = 'slot', col;
      if (item) {
        const { c, k } = item, r = rows[c], fixed = fixedAt(c, k);
        col = c;
        label += ', ' + value(k) + ' ' + colors[c] + (fixed ? ', fix' : '');
        if (fixed)
          cls += ' fixed';
        if (t?.from === x)
          cls += ' sel';
        if (trial && trial.rows[c][k] !== x)
          cls += ' trialtile';
        if (errors.includes(x))
          cls += ' bad';
        if (last === x)
          cls += ' new';
        for (const y of [r[k - 1], r[k + 1]])
          if (y > x && near(x, y))
            html += '<span class="line ' + (y - x === n ? 'down' : '') + '"></span>';
        html += '<span class="tile">' + value(k) + '<small><svg aria-hidden="true"><use href="#s' + c + '"/></svg></small></span>';
      }
      else {
        label += ', buida';
        if (tip?.x === x) {
          cls += ' hint';
          col = tip.c;
          el.dataset.next = String(value(tip.k));
        }
      }
      if (col !== undefined)
        el.dataset.c = String(col);
      else
        delete el.dataset.c;
      el.setAttribute('aria-label', label);
      el.className = cls;
      el.innerHTML = html;
    }
    const count = rows.filter(p => !p.includes(-1)).length;
    $('progress').textContent = (descending ? 'Camins  ' : 'Escales  ') + count + ' / ' + n;
    if (descending) {
      $('meter').innerHTML = rows.map((p, c) => {
        const lastValue = done(c) ? 1 : value(p.indexOf(-1) - 1);
        return '<button data-color="' + c + '" data-c="' + c + '" aria-pressed="' + (sel?.c === c) +
          '" aria-label="Camí ' + colors[c] + (done(c) ? ' complet' : ', fins al ' + lastValue) + '">' +
          (done(c) ? icon('check') : lastValue) + '</button>';
      }).join('');
    } else $('meter').innerHTML = rows.map((p, c) => '<i data-c="' + c + '" class="' + (done(c) ? 'ok' : '') + '">' + (done(c) ? icon('check') : shown(c) ? n : '?') + '</i>').join('');
    $('frame').classList.toggle('trial', !!trial);
    for (const id of ['trial', 'check'])
      $(id).hidden = !!trial;
    for (const id of ['discard', 'keep'])
      $(id).hidden = !trial;
    const lock = errors.length > 0;
    button('undo').disabled = lock || finished || !historyStack.length;
    button('erase').disabled = lock || finished || !rows.some(hasMoves);
    button('hint').disabled = lock || finished;
    for (const id of ['choose', 'reset', 'random', 'help', 'trial', 'check', 'discard', 'keep'])
      button(id).disabled = lock;
    button('trial').disabled = lock || finished;
    $('check').innerHTML = finished ? icon('go') + 'Següent' : icon('check') + 'Comprova';
    $('hint').innerHTML = icon('hint') + (tip ? 'Posa-la' : 'Pista');
    message(txt, type);
    clock();
  }
  function remember() {
    historyStack.push(copy(rows));
    if (historyStack.length > 80)
      historyStack.shift();
    steps++;
    tip = null;
  }
  function loseSelection() { tip = sel = null; }
  function chooseColor(c: number, k: number) {
    tip = null;
    const r = rows[c], d = !shown(c) ? 1 : done(c) ? (k === n - 1 ? -1 : 1) : k < r.indexOf(-1) ? 1 : -1;
    sel = { c, d };
    tone(descending ? n - k : k);
    paint();
  }
  if (descending) $('meter').onclick = e => {
    const btn = (e.target as Element).closest<HTMLElement>('[data-color]');
    if (!btn || finished || errors.length) return;
    const c = Number(btn.dataset.color);
    chooseColor(c, 0);
  };
  function move(x: number) {
    const t = target();
    if (!t || !choices(x))
      return false;
    remember();
    rows[t.c][t.k] = x;
    tone(descending ? n - t.k : t.k);
    const full = done(t.c);
    if (full) {
      sel = null;
      setTimeout(() => tone(descending ? 0 : n), 105);
    }
    paint(full ? 'Escala acabada! Tria un altre color.' : '', full ? 'notice' : '', x);
    if (rows.every((p, c) => done(c))) {
      if (trial)
        message('Tot encaixa. Prem «Conserva» per acabar.', 'notice');
      else
        win();
    }
    save();
    return true;
  }
  function touch(x: number) {
    if (finished || errors.length)
      return;
    const item = at(x);
    if (item) {
      chooseColor(item.c, item.k);
      return;
    }
    if (move(x))
      return;
    if (!target())
      message(descending ? 'Toca un 6 per començar el camí.' : 'Comença per una fitxa amb marc blanc.', 'notice');
    else
      message(near(target()!.from, x) ? 'L’últim espai ha de tocar els dos trams de l’escala.' : 'Toca una casella al costat del graó seleccionat, sense diagonals.', 'notice');
  }
  function slide(x: number) {
    if (finished || errors.length || !sel)
      return;
    const t = target();
    if (!t)
      return;
    const r = rows[t.c], prev = t.k - 2 * t.d;
    if (prev >= 0 && prev < n && x === r[prev]) {
      remember();
      r[t.k - t.d] = -1;
      tone(prev);
      paint();
      save();
      return;
    }
    move(x);
  }
  function indexAt(e: PointerEvent) {
    const b = board.getBoundingClientRect(), col = Math.floor((e.clientX - b.left) * n / b.width), row = Math.floor((e.clientY - b.top) * n / b.height);
    return col < 0 || col >= n || row < 0 || row >= n ? -1 : col + row * n;
  }
  board.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || finished || errors.length)
      return;
    const x = indexAt(e);
    if (x < 0)
      return;
    e.preventDefault();
    board.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x };
    touch(x);
  };
  board.onpointermove = e => {
    if (!drag || drag.id !== e.pointerId)
      return;
    const x = indexAt(e);
    if (x < 0 || x === drag.x)
      return;
    const last = drag.x;
    drag.x = x;
    if (x % n === last % n || Math.floor(x / n) === Math.floor(last / n)) {
      const jump = Math.sign(x - last) * (x % n === last % n ? n : 1);
      for (let y = last + jump; y !== x; y += jump)
        slide(y);
    }
    slide(x);
  };
  board.onpointerup = board.onpointercancel = board.onlostpointercapture = () => drag = null;
  // Un toc ja es processa a pointerdown. Reservem el clic per al teclat
  // i les tecnologies de suport, inclòs quan el navegador envia detail=0.
  board.onclick = e => { if (e.detail === 0 && !(e instanceof PointerEvent && e.pointerType)) {
    const el = (e.target as Element).closest('button');
    if (el)
      touch(Number(el.dataset.x));
  } };
  board.onkeydown = e => {
    const x = Number((e.target as HTMLElement).dataset.x), delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[e.key];
    if (delta) {
      e.preventDefault();
      if (near(x, x + delta))
        (board.children[x + delta] as HTMLElement)?.focus();
    }
  };
  function resetColor(c: number) {
    remember();
    rows[c] = empty()[c];
    loseSelection();
    paint('Ja pots tornar a traçar l’escala.');
    save();
  }
  $('erase').onclick = () => {
    if (sel && hasMoves(rows[sel.c], sel.c)) {
      resetColor(sel.c);
      return;
    }
    const options = rows.flatMap((p, c) => hasMoves(p, c) ? ['<button data-act="clear-' + c + '" class="btn" data-c="' + c + '" style="border-color:var(--lit);color:var(--lit)">Escala del color ' + colors[c] + '</button>'] : []);
    dialog('Esborra una escala', options.join(''));
  };
  $('undo').onclick = () => {
    if (!historyStack.length)
      return;
    const was = rows;
    rows = historyStack.pop()!;
    loseSelection();
    for (let c = 0; c < n; c++) {
      const k = rows[c].findIndex((x, k) => x < 0 && was[c][k] >= 0);
      if (k >= 0) {
        sel = { c, d: k === rows[c].indexOf(-1) ? 1 : -1 };
        break;
      }
    }
    steps++;
    paint('Jugada desfeta.');
    save();
  };
  $('trial').onclick = () => {
    trial = { rows: copy(rows), history: historyStack };
    historyStack = [];
    tip = null;
    paint('Fes una prova. Les fitxes noves tindran un marc discontinu.', 'notice');
    save();
  };
  $('discard').onclick = () => {
    if (!trial)
      return;
    rows = trial.rows;
    historyStack = trial.history;
    trial = null;
    loseSelection();
    paint('Has recuperat el tauler anterior.');
    save();
  };
  $('keep').onclick = () => {
    if (!trial)
      return;
    const previous = trial;
    historyStack = previous.history;
    trial = null;
    if (JSON.stringify(previous.rows) !== JSON.stringify(rows))
      historyStack.push(previous.rows);
    loseSelection();
    paint('Has conservat la jugada.', 'notice');
    if (rows.every((p, c) => done(c)))
      win();
    save();
  };
  function wrong() {
    const list: number[] = [];
    rows.forEach((p, c) => p.forEach((x, k) => { if (x >= 0 && x !== goal[c][k])
      list.push(x); }));
    return list;
  }
  function check() {
    if (finished) {
      next();
      return;
    }
    loseSelection();
    errors = wrong();
    if (!errors.length) {
      paint(rows.some(hasMoves) ? 'Tot el que has posat és correcte.' : 'Traça el primer graó per començar.', 'notice');
      return;
    }
    paint('Els graons marcats en vermell es retiraran en dos segons.', 'error');
    tick = window.setTimeout(() => {
      remember();
      rows.forEach((p, c) => {
        for (const d of directions(c)) {
          let cut = false;
          for (let k = d === 1 ? 1 : n - 2; k >= 0 && k < n && !fixedAt(c, k) && p[k] >= 0; k += d) {
            if (p[k] !== goal[c][k])
              cut = true;
            if (cut)
              p[k] = -1;
          }
        }
      });
      errors = [];
      paint('Continua des dels trams correctes. Pots desfer la correcció.', 'notice');
      save();
    }, 2000);
  }
  $('check').onclick = check;
  function neighbors(x: number) { return [x - 1, x + 1, x - n, x + n].filter(y => y >= 0 && y < n * n && near(x, y)); }
  // Primers passos que deixen espai per completar aquesta escala sense trepitjar les altres.
  function possible(t: Target) {
    const p = rows[t.c], last = t.d === 1 ? p.lastIndexOf(-1) + 1 : p.indexOf(-1) - 1;
    const hidden = !shown(t.c), stop = p[last], left = hidden ? n - t.k : Math.abs(last - t.k) + 1, used = new Set(rows.flat()), out = new Set<number>();
    function visit(x: number, l: number, first: number | null) {
      if (hidden) {
        if (!l) {
          out.add(first!);
          return;
        }
      }
      else {
        if (dist(x, stop) > l)
          return;
        if (l === 1) {
          if (near(x, stop))
            out.add(first!);
          return;
        }
      }
      for (const y of neighbors(x))
        if (!used.has(y)) {
          used.add(y);
          visit(y, l - 1, first ?? y);
          used.delete(y);
        }
    }
    visit(t.from, left, null);
    return [...out];
  }
  $('hint').onclick = () => {
    if (tip) {
      move(tip.x);
      return;
    }
    if (wrong().length) {
      paint('Hi ha un graó mal posat. Revisa el tauler o desfés la darrera jugada.', 'error');
      return;
    }
    const options = [];
    for (let c = 0; c < n; c++)
      if (!done(c))
        for (const d of directions(c)) {
          const t = target({ c, d })!, paths = possible(t);
          options.push({ ...t, x: goal[c][t.k], paths, free: neighbors(t.from).filter(y => !at(y)).length });
        }
    if (!options.length) {
      message('Les escales estan acabades. Conserva la prova.');
      return;
    }
    options.sort((a, b) => a.paths.length - b.paths.length || Number(b.c === sel?.c) - Number(a.c === sel?.c) || a.free - b.free);
    tip = options[0];
    sel = { c: tip.c, d: tip.d };
    hints++;
    const label = (value(tip.k) === 1 ? 'L’' : 'El ') + value(tip.k) + ' ' + colors[tip.c];
    paint(tip.free === 1 ? label + ' va a l’única casella lliure al costat ' + (value(tip.k - tip.d) === 1 ? 'de l’' : 'del ') + value(tip.k - tip.d) + '.' : tip.paths.length === 1 ? label + ' només pot anar aquí per completar l’escala amb els passos justos.' : label + ' va aquí per deixar pas a les altres escales.', 'notice');
    save();
  };
  function win() {
    if (finished)
      return;
    finished = true;
    clock();
    loseSelection();
    const time = seconds();
    recordFinish(progress, { day: dayKey(), level, seconds: time, hints, tiles: n * (n - 1) - levelsData[level].visible.length });
    paint();
    save();
    [2, 4, 6, 8].forEach((v, i) => setTimeout(() => tone(v), i * 105));
    dialog('Tauler complet!', '<div class="award">' + icon('trophy') + '</div><p class="center">Has encaixat les ' + n + ' escales' + (hints ? '!' : ' sense cap pista!') + '</p><div class="summary"><div>Temps<b>' + fmt(time) + '</b></div><div>Pistes<b>' + hints + '</b></div><div>Resolts<b>' + Object.keys(progress.best).length + ' / ' + total + '</b></div></div>' + action('next', Object.keys(progress.best).length === total ? 'Tria un repte' : 'Següent repte', 'go') + action('close', 'Mira el tauler', '', 'btn') + action('home', 'Inici', '', 'btn'), 'Repte ' + pad(numberOf(level)));
  }
  function action(id: string, text: string, sym = '', css = 'btn primary') { return '<button class="' + css + '" data-act="' + id + '">' + (sym ? icon(sym) : '') + text + '</button>'; }
  function closeDialog() {
    if (modal.open) modal.close();
    clock();
  }
  // L'última fitxa es posa en prémer. En aixecar el dit el navegador pot
  // enviar el clic al botó que acaba d'aparèixer sota el dit.
  let openedFromBoard = false;
  modal.onpointerdown = () => { openedFromBoard = false; };
  function dialog(title: string, content: string, top = name) {
    openedFromBoard = drag !== null;
    drag = null;
    modal.innerHTML = '<div class="eyebrow">' + top + '</div><h2 id="heading">' + title + '</h2>' + content + '<button class="round" data-act="close" aria-label="Tanca">' + icon('close') + '</button>';
    if (!modal.open)
      modal.showModal();
    modal.scrollTop = 0;
    clock();
  }
  function help() {
    const path = n === 5 ? [0, 1, 5, 6, 7] : n === 6 ? [0, 1, 2, 6, 7, 3] : [0, 1, 2, 3, 7, 6, 5];
    const demo = Array.from({ length: n }, (_, i) => '<div class="slot ' + (i === 0 ? 'fixed' : '') + '" data-c="0" style="grid-area:' + (1 + Math.floor(path[i] / 4)) + '/' + (path[i] % 4 + 1) + ';--delay:' + i * .24 + 's">' + [path[i - 1], path[i + 1]].filter(y => y > path[i]).map(y => '<span class="line ' + (y - path[i] === 4 ? 'down' : '') + '"></span>').join('') + '<span class="tile">' + value(i) + '</span></div>').join('');
    if (descending) {
      dialog('Del 6 a l’1', '<p class="center">Sis colors, sis camins. Troba on acaba cadascun.</p>' +
        '<div class="demo" aria-label="Camí blau del 6 a l’1">' + demo + '</div>' +
        '<ul><li>' + icon('tile') + '<span>Toca un <b>6 amb marc blanc</b>. Dibuixa un camí del mateix color fins a l’<b>1</b>. Els números baixen sols.</span></li>' +
        '<li>' + icon('move') + '<span>Arrossega el dit o toca les caselles veïnes. Pots girar i anar amunt o avall. Omple les <b>36 caselles</b> sense diagonals ni encreuaments.</span></li>' +
        '<li>' + icon('flask') + '<span>Amb <b>Prova</b> pots explorar un camí i descartar-lo si et barra el pas.</span></li></ul>' +
        action('close', 'Juga al repte ' + numberOf(level), 'go'), 'Togans · Expert');
      return;
    }
    const back = levelsData[level].visible.length ? ' Si veus un ' + n + ' amb marc blanc, també pots començar per aquest extrem i baixar.' : '';
    dialog('On acaba cada escala?', '<p class="center">Omple el tauler de l’<b>1</b> al <b>' + n + '</b> amb cada color. Dedueix on acaba cada escala.</p><div class="demo" aria-label="Una escala blava de l’1 al ' + n + ' amb arribada oculta">' + demo + '</div><ul><li>' + icon('tile') + '<span>Comença per un <b>1</b> i col·loca els números seguits.' + back + '</span></li><li>' + icon('move') + '<span>Arrossega el dit o toca les caselles una a una. Pots girar, però mai en diagonal ni passant per sobre d’una altra fitxa.</span></li><li>' + icon('flask') + '<span>Amb <b>Prova</b> pots assajar un camí i després conservar-lo o descartar-lo.</span></li></ul>' + action('close', 'Entesos', 'check'), 'RemiGraons');
  }
  function pick(i: number) {
    return '<button class="pick" data-act="go-' + i + '" ' + (i === level ? 'aria-current="true"' : '') + ' aria-label="Repte ' + numberOf(i) + (featured(i) ? ', destacat' : '') + (descending ? '' : ', arribades visibles ' + levelsData[i].visible.length) + (progress.best[i] ? ', resolt' : '') + '">' + pad(numberOf(i)) + star(i) + (descending ? '' : '<small>' + levelsData[i].visible.length + '</small>') + (progress.best[i] ? '<i></i>' : '') + '</button>';
  }
  function levels() {
    const solved = Object.keys(progress.best).length + ' de ' + total + ' resolts';
    if (descending) {
      // Una graella de quatre files al mòbil. Canviar de pàgina no obre
      // cap partida ni modifica les jugades o la prova en curs.
      const size = 20;
      const pages = Math.ceil(total / size);
      const ranges = Array.from({ length: pages }, (_, p) =>
        '<option>' + numberOf(p * size) + ' – ' + numberOf(Math.min(total, (p + 1) * size) - 1) + '</option>');
      dialog('Tria un repte',
        '<div class="pager">' +
        '<button class="tag" id="prevPage" aria-label="Pàgina anterior">' + icon('go') + '</button>' +
        '<label><select id="range" aria-label="Interval de reptes">' + ranges.join('') + '</select>' + icon('down') + '</label>' +
        '<button class="tag" id="nextPage" aria-label="Pàgina següent">' + icon('go') + '</button></div>' +
        '<div class="bar" aria-live="polite"><span id="series"></span><span id="pageCount"></span></div>' +
        '<div class="list" id="choices"></div>' +
        '<p class="legend"><span><span class="star" aria-hidden="true">★</span> Més difícil</span><span><i></i> Resolt</span></p>' +
        '<p class="key">Del 61 al 216, la dificultat augmenta.</p>', solved);
      const range = modal.querySelector<HTMLSelectElement>('#range')!;
      const prev = button('prevPage'), nextPage = button('nextPage');
      function showPage(page: number) {
        const first = page * size;
        const count = Math.min(total - first, size);
        range.selectedIndex = page;
        prev.disabled = page === 0;
        nextPage.disabled = page === pages - 1;
        $('series').textContent = page === 0 ? 'Experts originals' : 'Nous reptes experts';
        $('pageCount').textContent = 'Pàgina ' + (page + 1) + ' de ' + pages;
        $('choices').innerHTML = Array.from({ length: count }, (_, i) => pick(first + i)).join('');
      }
      range.onchange = () => showPage(range.selectedIndex);
      prev.onclick = () => showPage(range.selectedIndex - 1);
      nextPage.onclick = () => showPage(range.selectedIndex + 1);
      showPage(Math.floor(level / size));
      range.focus({ preventScroll: true });
      return;
    }
    let html = '<div class="key">La xifra petita indica quantes arribades es veuen.</div>';
    const perGroup = total / names.length;
    for (let group = 0; group < names.length; group++) {
      const num = group + 5;
      html += '<div class="bar"><span>' + names[group] + '</span><span>' + num + ' × ' + num + '</span></div><div class="list">';
      for (let i = group * perGroup; i < (group + 1) * perGroup; i++) html += pick(i);
      html += '</div>';
    }
    dialog('Tria un repte', html, solved);
    modal.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }
  function next() {
    for (let offset = 1; offset <= total; offset++) {
      const i = (level + offset) % total;
      if (!progress.best[i]) {
        openLevel(i);
        return;
      }
    }
    levels();
  }
  function go(i: number) {
    if (trial && i !== level) {
      dialog('Canvia de repte', '<p>Es conservarà la partida que tenies abans de començar la prova. Vols descartar la prova i canviar de repte?</p>' + action('leave-' + i, 'Descarta i canvia') + action('close', 'Continua la prova', '', 'btn'));
      return;
    }
    if (i === level)
      closeDialog();
    else
      openLevel(i);
  }
  modal.onclick = e => {
    if (openedFromBoard && (e.detail || (e instanceof PointerEvent && e.pointerType))) return;
    const btn = (e.target as Element).closest('button');
    if (!btn?.dataset.act)
      return;
    const [act, num] = btn.dataset.act.split('-');
    if (act === 'home')
      onHome();
    if (act === 'close')
      closeDialog();
    if (act === 'go')
      go(+num);
    if (act === 'leave') {
      if (!trial)
        return;
      rows = trial.rows;
      historyStack = trial.history;
      trial = null;
      save();
      openLevel(+num);
    }
    if (act === 'next')
      next();
    if (act === 'restart')
      openLevel(level, true);
    if (act === 'clear') {
      closeDialog();
      resetColor(+num);
    }
  };
  modal.onclose = () => { if (!signal.aborted) {
    clock();
    save();
  } };
  $('choose').onclick = levels;
  $('help').onclick = help;
  $('reset').onclick = () => dialog('Torna a començar', '<p class="center">Vols esborrar els graons del repte ' + pad(numberOf(level)) + '? Conservaràs els rècords que ja tens.</p>' + action('restart', 'Reinicia', 'reset') + action('close', 'Cancel·la', '', 'btn'));
  $('random').onclick = () => {
    const other = levelsData.map((_, i) => i).filter(i => level !== i);
    let options = other.filter(i => !progress.best[i] && !db.plays[i]?.steps);
    if (!options.length)
      options = other.filter(i => !progress.best[i]);
    if (!options.length)
      options = other;
    go(options[Math.floor(Math.random() * options.length)]);
  };
  $('sound').onclick = () => { db.sound = !db.sound; soundIcon(); tone(3); persist(); };
  $('home').onclick = onHome;
  document.addEventListener('keydown', e => {
    if (!modal.open && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      $('undo').click();
    }
  }, { signal });
  document.addEventListener('visibilitychange', () => { clock(); save(); }, { signal });
  window.addEventListener('pagehide', save, { signal });
  const timer = window.setInterval(clock, 500);
  soundIcon();
  openLevel(progress.current);
  return () => {
    save();
    listeners.abort();
    clearInterval(timer);
    clearTimeout(tick);
    modal.close();
    void audio?.close();
  };
}
