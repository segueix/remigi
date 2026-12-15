import { RankingIcon } from '../components/icons';
import type { DailyResult } from '../remidoku/desat';
import { RemidokuBoard } from './RemidokuBoard';

interface Props {
  day: string;
  result?: DailyResult;
  playerName: string;
}

/**
 * La classificació del RemiDoku del dia dins del joc: la mateixa taula que a
 * la pantalla de classificacions (podi, la teva fila i publicar el resultat).
 * El resultat local i la ratxa funcionen igualment sense sessió o sense xarxa.
 */
export function DailyRanking({ day, result, playerName }: Props) {
  return (
    <section className="rd-classificacio" aria-label="Classificació del dia">
      <h3>
        <RankingIcon /> Classificació del dia
      </h3>
      <RemidokuBoard day={day} today={day} alias={playerName} result={result ?? null} />
    </section>
  );
}
