import type { GameState } from '@remigi/core';
import { useEffect, useRef } from 'react';
import { safeStorage } from '../musica/useMusicPrefs';
import {
  addToHistory,
  loadRecording,
  recordStep,
  recordingFor,
  saveRecording,
  type GameLog,
  type LogMode,
} from './gameLog';

/**
 * Enregistra la partida que s'està jugant perquè després es pugui tornar a
 * veure a Remigi TV. Mira com canvia l'estat del motor d'un render a l'altre
 * i en dedueix el moviment (vegeu `inferMove`): no cal tocar el joc. La
 * gravació a mitges es desa per mode, com la partida, i quan la partida
 * s'acaba passa a l'historial de la TV.
 */
export function useGameRecorder(game: GameState, mode: LogMode): void {
  const previous = useRef<GameState | null>(null);
  const log = useRef<GameLog | null>(null);

  useEffect(() => {
    const store = safeStorage();
    const before = previous.current;
    previous.current = game;
    if (before === null) {
      log.current = recordingFor(loadRecording(store, mode), game, mode);
    } else {
      log.current = recordStep(log.current, before, game, mode);
    }
    if (game.status === 'finished') {
      if (log.current && log.current.moves.length > 0) addToHistory(store, log.current);
      log.current = null;
      saveRecording(store, mode, null);
    } else if (before !== game || before === null) {
      saveRecording(store, mode, log.current);
    }
  }, [game, mode]);
}
