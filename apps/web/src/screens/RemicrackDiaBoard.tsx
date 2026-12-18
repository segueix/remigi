import { useMiniGameRanking } from '../cloud/miniGameSync';
import { useEffect, useState } from 'react';
import { RankingInfo, RankingTable, type RankLoad } from '../components/RankingTable';
import { fetchOwnRemicrackDia, fetchRemicrackDiaRanking, fetchRemicrackDiaWeek } from '../cloud/firebase';
import { RANKING_SIZE, type RankRow } from '../cloud/ranking';
import { useCloudContext } from '../cloud/useCloud';
import type { Result } from '../remicrackdia/desat';
import { dayRanking, parseEntry, topRows, weekRanking, weekStart, type RcdEntry, type RcdWeekEntry } from '../remicrackdia/ranking';

interface Props {
  /** «Avui», «Ahir» o «Setmana». */
  period: 'avui' | 'ahir' | 'setmana';
  /** El dia de la classificació (AAAA-MM-DD): avui o ahir; a la setmana, avui. */
  day: string;
  today: string;
  /** El teu resultat d'aquell dia en aquest aparell, si n'hi ha. */
  result?: Result | null;
}

/**
 * La classificació del RemiCrack del dia, a part de la del mapa: per punts,
 * de més a menys, i els empats comparteixen posició (sense desempat per
 * temps). La setmana suma un resultat diari per jugador, de dilluns a
 * diumenge. Amb Google es publica automàticament un sol cop el mateix dia.
 */
export function RemicrackDiaBoard({ period, day, today, result = null }: Props) {
  const cloud = useCloudContext();
  const uid = cloud?.user?.uid ?? null;
  const [load, setLoad] = useState<RankLoad<RcdEntry | RcdWeekEntry>>({ state: 'carregant' });
  const [version, retry] = useMiniGameRanking('remicrackdia');
  const [mine] = useState(result);
  const week = period === 'setmana';

  useEffect(() => {
    let cancelled = false;
    setLoad({ state: 'carregant' });
    void (async () => {
      try {
        let rows: RankRow<RcdEntry | RcdWeekEntry>[];
        if (week) {
          rows = weekRanking(await fetchRemicrackDiaWeek(weekStart(day)), uid);
        } else {
          const raw = await fetchRemicrackDiaRanking(day);
          const own = uid && !raw.some((row) => row.id === uid) ? await fetchOwnRemicrackDia(uid, day).catch(() => null) : null;
          rows = dayRanking(raw, uid);
          // Publicat però fora dels 50 llegits: la teva fila, sense posició.
          const ownEntry = own ? parseEntry(own.data) : null;
          if (uid && ownEntry && !rows.some((r) => r.you)) rows = [...rows, { id: uid, place: 0, entry: ownEntry, you: true, gap: true }];
        }
        if (cancelled) return;
        setLoad({ state: 'fet', rows: topRows(rows, RANKING_SIZE) });
      } catch {
        if (!cancelled) setLoad({ state: 'error' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [day, uid, week, version]);

  const isToday = day === today && !week;
  const points = (e: RcdEntry | RcdWeekEntry) => ('total' in e ? e.total : e.points);
  return (
    <>
      <RankingTable
        load={load}
        empty={
          week
            ? 'Aquesta setmana encara no hi ha cap resultat publicat.'
            : isToday
              ? 'Encara no hi ha cap resultat publicat del RemiCrack del dia d’avui. Sigues el primer!'
              : 'Aquell dia no hi va haver cap resultat publicat.'
        }
        columns={[
          { label: 'Punts', value: (e: RcdEntry | RcdWeekEntry) => points(e).toLocaleString('ca') },
          ...(week ? [{ label: 'Dies', value: (e: RcdEntry | RcdWeekEntry) => String('days' in e ? Object.keys(e.days).length : 1) }] : []),
        ]}
        label={(e) => `${points(e)} punts`}
        onRetry={retry}
      />
      {isToday && mine && !uid && cloud && !cloud.checking && (
        <p className="muted small rk-avis">Entra amb Google a dalt de l’inici per sortir al rànquing.</p>
      )}
      <RankingInfo>
        {week
          ? 'La setmana, de dilluns a diumenge: la suma dels punts del repte de cada dia publicat. Els empats comparteixen posició.'
          : 'El RemiCrack del dia, el mateix tauler per a tothom: passa davant qui fa més punts en 15 jugades. Els empats comparteixen posició. Els entrenaments no hi compten. Amb sessió de Google, el resultat es publica automàticament.'}
      </RankingInfo>
    </>
  );
}
