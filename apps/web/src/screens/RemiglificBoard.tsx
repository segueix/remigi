import { useMiniGameRanking } from '../cloud/miniGameSync';
import { useEffect, useState } from 'react';
import { RankingInfo, RankingTable, type RankLoad } from '../components/RankingTable';
import { fetchOwnRemiglific, fetchRemiglificRanking } from '../cloud/firebase';
import { RANKING_SIZE } from '../cloud/ranking';
import { useCloudContext } from '../cloud/useCloud';
import { previousDay } from '../dia/daily';
import { formatDuration, type Result } from '../remiglific/desat';
import { remiglificTopRanking, type RemiglificEntry } from '../remiglific/ranking';
import { formatTime } from '../remidoku/diari';

interface Props {
  /** El dia de la classificació (AAAA-MM-DD). */
  day: string;
  today: string;
  alias: string;
  /** El teu resultat d'aquell dia en aquest aparell, si n'hi ha. */
  result?: Result | null;
}

/**
 * La classificació del RemiGlífic d'un dia: menys pistes, després menys
 * moviments i després menys temps. Amb Google es publica automàticament. Es
 * pot fer el mateix dia o l'endemà (si el repte es va acabar després de
 * mitjanit). Si la connexió falla, el resultat es queda al dispositiu i es
 * torna a provar en tornar-hi; la transacció no el duplica mai.
 */
export function RemiglificBoard({ day, today, alias, result = null }: Props) {
  const cloud = useCloudContext();
  const uid = cloud?.user?.uid ?? null;
  const [load, setLoad] = useState<RankLoad<RemiglificEntry>>({ state: 'carregant' });
  const [version, retry] = useMiniGameRanking('remiglific');
  const [mine] = useState(result);
  const canPublish = mine !== null && (day === today || day === previousDay(today));

  useEffect(() => {
    let cancelled = false;
    setLoad({ state: 'carregant' });
    void (async () => {
      try {
        const rows = await fetchRemiglificRanking(day);
        const own = uid && !rows.some((row) => row.id === uid) ? await fetchOwnRemiglific(uid, day).catch(() => null) : null;
        const ranked = remiglificTopRanking(rows, uid, mine, alias, RANKING_SIZE, own);
        if (cancelled) return;
        setLoad({ state: 'fet', rows: ranked });
      } catch {
        if (!cancelled) setLoad({ state: 'error' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [day, today, uid, alias, mine, version]);

  const isToday = day === today;
  return (
    <>
      <RankingTable
        load={load}
        empty={
          isToday
            ? 'Encara no hi ha cap resultat publicat del RemiGlífic d’avui. Resol-lo i sigues el primer!'
            : 'Aquell dia no hi va haver cap resultat publicat del RemiGlífic.'
        }
        columns={[
          { label: 'Pistes', value: (e) => String(e.hints) },
          { label: 'Mov.', value: (e) => String(e.moves) },
          { label: 'Temps', value: (e) => formatTime(e.seconds) },
        ]}
        label={(e) =>
          `${e.hints} ${e.hints === 1 ? 'pista' : 'pistes'}, ${e.moves} moviments i ${formatDuration(e.seconds)}`
        }
        onRetry={retry}
      />
      {canPublish && !uid && cloud && !cloud.checking && (
        <p className="muted small rk-avis">Entra amb Google a dalt de l’inici per sortir al rànquing.</p>
      )}
      <RankingInfo>
        🧩 {isToday ? 'El RemiGlífic d’avui' : 'El RemiGlífic d’aquell dia'}, el mateix repte per a tothom. Passa davant
        qui ha fet servir menys pistes; després, qui ha fet menys moviments, i després, qui ha trigat menys. Si coincideixen
        les tres coses, comparteixen posició. Amb sessió de Google, el resultat es publica automàticament.
      </RankingInfo>
    </>
  );
}
