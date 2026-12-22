import { useCallback, useEffect, useRef } from 'react';
import { readSessions, saveSession, type Action, type Session } from '../remidoku/analysis';
import { saveStore, type DailyResult, type RemidokuStore, type SavedPlay } from '../remidoku/desat';
import type { GameSpec } from '../remidoku/modes';
import type { Puzzle } from '../remidoku/remidoku';
import { scoreFor } from '../remidoku/ranking';

interface Play extends SavedPlay { puzzle: Puzzle; finished: boolean }

/** El rellotge només avança amb el tauler visible. Cap repintat del joc per segon. */
export function useRemidokuSession(game: Play | null, store: RemidokuStore, spec: GameSpec, mode: Session['mode'], saveLevel: (play: SavedPlay) => void) {
  const session = useRef<Session | null>(null);
  const clock = useRef({ ms: 0, since: null as number | null });
  const elapsed = useCallback(() => {
    const { ms, since } = clock.current;
    return Math.round(ms + (since === null ? 0 : performance.now() - since));
  }, []);
  // La mostra inicial no consumeix temps de resolució ni genera cap acció.
  const pauseForGuide = useCallback((showing: boolean) => {
    clock.current = { ms: elapsed(), since: showing || document.hidden ? null : performance.now() };
  }, [elapsed]);
  const record = (kind: Action['kind'], id?: number, to?: number) => {
    session.current?.actions.push({ ms: elapsed(), kind, id, to });
  };
  const latest = useRef({ game, store, saveLevel });
  useEffect(() => { latest.current = { game, store, saveLevel }; }, [game, store, saveLevel]);

  // L'exportació inclou els darrers tocs i el rellotge sense escriure ni desplaçar cap partida del desat.
  const snapshot = useCallback((): Session | null => {
    const s = session.current;
    const g = latest.current.game;
    if (!s || !g || g.finished || s.result) return s;
    const { moves, hints, placed } = g;
    return { ...s, progress: { moves, hints, placed, elapsedMs: elapsed() } };
  }, [elapsed]);

  const flush = useCallback((trace = true) => {
    const { game: g, store: s, saveLevel: save } = latest.current;
    if (!g || g.finished || session.current?.result) return;
    const { day, seed, placed, notes, moves, hints } = g;
    const elapsedMs = elapsed();
    const saved = { day, seed, placed, notes, moves, hints, elapsedMs };
    if (mode !== 'practice') saveStore({ ...s, games: { ...s.games, [day]: saved } });
    // Un nivell obert sense jugar no compta com a començat.
    else if (moves || hints || Object.keys(notes).length) save(saved);
    if (trace && session.current) {
      session.current.progress = { moves, hints, placed, elapsedMs };
      saveSession(session.current);
    }
  }, [elapsed, mode]);

  const finishSession = useCallback((g: Play, result: DailyResult) => {
    const s = session.current;
    if (!s) return;
    s.progress = { moves: g.moves, hints: g.hints, placed: g.placed, elapsedMs: elapsed() };
    s.result = { ...result, score: scoreFor(result) };
    saveSession(s);
  }, [elapsed]);

  const active = !!game && !game.finished;
  useEffect(() => {
    const g = latest.current.game;
    if (!active || !g) return;
    const { size, open, start, pool, clues } = g.puzzle;
    const previous = mode !== 'practice' && g.elapsedMs !== undefined
      ? readSessions().find(s => s.mode !== 'practice' && s.spec.day === spec.day && s.spec.seed === spec.seed && !s.result) : undefined;
    session.current = previous ? { ...previous, mode } : {
      spec, mode, started: new Date().toISOString(), board: { size, open, start, pool, clues },
      actions: [], progress: { moves: g.moves, hints: g.hints, placed: g.placed },
    };
    clock.current = { ms: g.elapsedMs ?? 0, since: document.hidden ? null : performance.now() };
    const pause = () => { clock.current = { ms: elapsed(), since: null }; flush(); };
    const resume = () => {
      if (document.hidden) pause();
      else if (clock.current.since === null) clock.current.since = performance.now();
    };
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('pagehide', pause);
    window.addEventListener('pageshow', resume);
    return () => {
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('pagehide', pause);
      window.removeEventListener('pageshow', resume);
      pause();
    };
  }, [active, elapsed, flush, mode, spec]);

  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => flush(false), 120);
    return () => window.clearTimeout(timer);
  }, [active, game, store, flush]);
  return { elapsed, record, flush, finishSession, snapshot, pauseForGuide };
}
