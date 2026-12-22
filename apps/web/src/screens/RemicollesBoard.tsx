import { useEffect, useState } from 'react';
import { fetchOwnRemiglific, fetchRemiglificRanking } from '../cloud/firebase';
import { useMiniGameRanking } from '../cloud/miniGameSync';
import { RANKING_SIZE } from '../cloud/ranking';
import { useCloudContext } from '../cloud/useCloud';
import { RankingInfo, RankingTable, type RankLoad } from '../components/RankingTable';
import type { Result } from '../remicolles/diari';
import { remicollesTopRanking, type RemicollesEntry } from '../remicolles/ranking';
import { formatTime } from '../remidoku/diari';
import { plural } from '../ui/format';

interface Props {
  /** El dia de la classificació (AAAA-MM-DD). */
  day: string;
  today: string;
  alias: string;
  /** El teu resultat d'aquell dia en aquest aparell, si n'hi ha. */
  result?: Result | null;
}

/** La classificació del RemiColles d'un dia: menys pistes i, després, menys temps. */
export function RemicollesBoard({ day, today, alias, result = null }: Props) {
  const cloud = useCloudContext();
  const uid = cloud?.user?.uid ?? null;
  const [load, setLoad] = useState<RankLoad<RemicollesEntry>>({ state: 'carregant' });
  const [version, retry] = useMiniGameRanking('remicolles');
  const [mine] = useState(result);
  const isToday = day === today;

  useEffect(() => {
    let cancelled = false;
    setLoad({ state: 'carregant' });
    void (async () => {
      try {
        const rows = await fetchRemiglificRanking(day, 'remicolles');
        const own = uid && !rows.some((row) => row.id === uid) ? await fetchOwnRemiglific(uid, day, 'remicolles').catch(() => null) : null;
        if (!cancelled) setLoad({ state: 'fet', rows: remicollesTopRanking(rows, uid, mine, alias, RANKING_SIZE, own) });
      } catch {
        if (!cancelled) setLoad({ state: 'error' });
      }
    })();
    return () => { cancelled = true; };
  }, [day, uid, alias, mine, version]);

  return (
    <>
      <RankingTable
        load={load}
        empty={isToday
          ? 'Encara no hi ha cap resultat publicat del RemiColles d’avui. Resol-lo i sigues el primer!'
          : 'Aquell dia no hi va haver cap resultat publicat del RemiColles.'}
        columns={[
          { label: 'Pistes', value: (e) => String(e.hints) },
          { label: 'Temps', value: (e) => formatTime(e.seconds) },
        ]}
        label={(e) => `${plural(e.hints, 'pista', 'pistes')} i ${formatTime(e.seconds)}`}
        onRetry={retry}
      />
      {isToday && mine && !uid && cloud && !cloud.checking && (
        <p className="muted small rk-avis">Entra amb Google a dalt de l’inici per sortir al rànquing.</p>
      )}
      <RankingInfo>
        🧩 El RemiColles {isToday ? 'd’avui' : 'd’aquell dia'}, el mateix tauler per a tothom. Passa davant qui ha fet
        servir menys pistes i, després, qui ha trigat menys. Si coincideixen, comparteixen posició. Amb sessió de
        Google, el resultat es publica automàticament.
      </RankingInfo>
    </>
  );
}
