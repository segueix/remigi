import { puzzleFor, type GameSpec } from './modes';

// El tauler només depèn de l'especificació. El fil de la interfície queda
// lliure per pintar i per cancel·lar la generació dels taulers grans.
self.onmessage = ({ data }: MessageEvent<GameSpec>) => {
  try {
    self.postMessage(puzzleFor(data));
  } catch {
    self.postMessage(null);
  }
};
