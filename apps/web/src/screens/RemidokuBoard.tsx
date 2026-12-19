import { useMiniGameRanking } from '../cloud/miniGameSync';
import { useEffect, useState } from 'react';
import { RankingInfo, RankingTable, type RankLoad } from '../components/RankingTable';
import { fetchOwnRemidoku, fetchRemidokuRanking } from '../cloud/firebase';
import { RANKING_SIZE } from '../cloud/ranking';
import { useCloudContext } from '../cloud/useCloud';
import type { DailyResult } from '../remidoku/diari';
import { formatTime, remidokuTopRanking, type RemidokuEntry } from '../remidoku/ranking';

interface Props {
  game?: 'remidoku' | 'remiquatre' | 'remiponts';
  /** El dia de la classificació (AAAA-MM-DD). */
  day: string;
  /** Avui: només el resultat d'avui es pot publicar. */
  today: string;
  /** L'àlies amb què surts. */
  alias: string;
  /** El teu resultat d'aquell dia en aquest aparell, si n'hi ha. */
  result?: DailyResult | null;
}

/**
 * La classificació del RemiDoku d'un dia: la mateixa a la pantalla de
 * classificacions, a la finestra del resultat i dins del joc. Índex (que
 * compta moviments i temps), moviments i temps; les pistes, al costat del nom.
 * Amb Google es publica automàticament el mateix dia.
 */
export function RemidokuBoard({ game = 'remidoku', day, today, alias, result = null }: Props) {
  const cloud = useCloudContext();
  const uid = cloud?.user?.uid ?? null;
  const [load, setLoad] = useState<RankLoad<RemidokuEntry>>({ state: 'carregant' });
  const [version, retry] = useMiniGameRanking(game);
  const [mine] = useState(result);
  const solved = mine?.seconds !== undefined;

  useEffect(() => {
    let cancelled = false;
    setLoad({ state: 'carregant' });
    void (async () => {
      try {
        const rows = await fetchRemidokuRanking(day, game);
        // Si no surts entre els 50 primers, es mira si ja l'havies publicat.
        const own = uid && !rows.some((row) => row.id === uid) ? await fetchOwnRemidoku(uid, day, game).catch(() => null) : null;
        const ranked = remidokuTopRanking(rows, uid, mine, alias, RANKING_SIZE, own);
        if (cancelled) return;
        setLoad({ state: 'fet', rows: ranked });
      } catch {
        if (!cancelled) setLoad({ state: 'error' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [day, uid, alias, mine, version, game]);

  const name = game === 'remiponts' ? 'RemiPonts' : game === 'remiquatre' ? 'RemiQuatre' : 'RemiDoku';
  const isToday = day === today;
  return (
    <>
      <RankingTable
        load={load}
        empty={
          isToday
            ? 'Encara no hi ha cap resultat publicat del ' + name + ' d’avui. Resol-lo i sigues el primer!'
            : 'Aquell dia no hi va haver cap resultat publicat del ' + name + '.'
        }
        columns={[
          { label: 'Índex', value: (e) => e.score.toLocaleString('ca') },
          { label: 'Mov.', value: (e) => String(e.moves) },
          { label: 'Temps', value: (e) => formatTime(e.seconds) },
        ]}
        label={(e) =>
          `Índex ${e.score}: ${e.moves} moviments en ${formatTime(e.seconds)}${e.hints > 0 ? `, ${e.hints} ${e.hints === 1 ? 'pista' : 'pistes'}` : ''}`
        }
        note={(e) => (e.hints > 0 ? `${e.hints} ${e.hints === 1 ? 'pista' : 'pistes'}` : null)}
        onRetry={retry}
      />
      {isToday && solved && !uid && cloud && !cloud.checking && (
        <p className="muted small rk-avis">Entra amb Google a dalt de l’inici per sortir al rànquing.</p>
      )}
      <RankingInfo>
        🧩 El {name} {isToday ? 'd’avui' : 'd’aquell dia'}, el mateix tauler per a tothom. Com més alt és
        l’índex, millor: compta els moviments i el temps (un moviment equival a 10 segons). {game === 'remiquatre'
          ? 'Les tres pistes són fixes i les dues solucions són vàlides.'
          : 'Les pistes no resten, però surten al costat del nom.'} Amb sessió de Google, el resultat es publica automàticament.
      </RankingInfo>
    </>
  );
}
