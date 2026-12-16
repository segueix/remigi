import { useEffect, useState } from 'react';
import { RankingInfo, RankingTable, type RankLoad } from '../components/RankingTable';
import { fetchOwnRemicrackDia, fetchRemicrackDiaRanking, fetchRemicrackDiaWeek, publishRemicrackDia } from '../cloud/firebase';
import { RANKING_SIZE, cleanAlias, type RankRow } from '../cloud/ranking';
import { useCloudContext } from '../cloud/useCloud';
import type { Result } from '../remicrackdia/desat';
import { dayRanking, parseEntry, topRows, weekRanking, weekStart, type RcdEntry, type RcdWeekEntry } from '../remicrackdia/ranking';

interface Props {
  /** «Avui», «Ahir» o «Setmana». */
  period: 'avui' | 'ahir' | 'setmana';
  /** El dia de la classificació (AAAA-MM-DD): avui o ahir; a la setmana, avui. */
  day: string;
  today: string;
  alias: string;
  /** El teu resultat d'aquell dia en aquest aparell, si n'hi ha. */
  result?: Result | null;
}

/**
 * La classificació del RemiCrack del dia, a part de la del mapa: per punts,
 * de més a menys, i els empats comparteixen posició (sense desempat per
 * temps). La setmana suma un resultat diari per jugador, de dilluns a
 * diumenge. Publicar és voluntari (amb Google) i només es pot fer el mateix
 * dia; un sol cop.
 */
export function RemicrackDiaBoard({ period, day, today, alias, result = null }: Props) {
  const cloud = useCloudContext();
  const uid = cloud?.user?.uid ?? null;
  const [load, setLoad] = useState<RankLoad<RcdEntry | RcdWeekEntry>>({ state: 'carregant' });
  const [published, setPublished] = useState<boolean | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [mine] = useState(result);
  const week = period === 'setmana';

  useEffect(() => {
    let cancelled = false;
    setLoad({ state: 'carregant' });
    setPublished(null);
    void (async () => {
      try {
        let rows: RankRow<RcdEntry | RcdWeekEntry>[];
        let isPublished = false;
        if (week) {
          rows = weekRanking(await fetchRemicrackDiaWeek(weekStart(day)), uid);
        } else {
          const raw = await fetchRemicrackDiaRanking(day);
          const own = uid && !raw.some((row) => row.id === uid) ? await fetchOwnRemicrackDia(uid, day).catch(() => null) : null;
          isPublished = uid !== null && (own !== null || raw.some((row) => row.id === uid));
          rows = dayRanking(raw, uid);
          // Publicat però fora dels 50 llegits: la teva fila, sense posició.
          const ownEntry = own ? parseEntry(own.data) : null;
          if (uid && ownEntry && !rows.some((r) => r.you)) rows = [...rows, { id: uid, place: 0, entry: ownEntry, you: true, gap: true }];
        }
        if (cancelled) return;
        setLoad({ state: 'fet', rows: topRows(rows, RANKING_SIZE) });
        setPublished(isPublished);
      } catch {
        if (!cancelled) setLoad({ state: 'error' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [day, uid, week, version]);

  const publish = () => {
    if (!uid || !mine) return;
    setNote('Un moment…');
    void publishRemicrackDia(uid, day, alias, mine.score)
      .then((created) => {
        setNote(created ? 'Resultat publicat.' : 'Ja havies publicat aquest resultat.');
        setVersion((v) => v + 1);
      })
      .catch(() => setNote('No s’ha pogut publicar. Torna-ho a provar més tard.'));
  };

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
        onRetry={() => setVersion((v) => v + 1)}
      />
      {isToday && mine && (
        <div className="rk-accions">
          {uid && published === false && (
            <button type="button" onClick={publish} disabled={note === 'Un moment…'}>
              Publica com a {cleanAlias(alias)}
            </button>
          )}
          {!uid && cloud && (
            <button type="button" className="secondary" disabled={cloud.checking} onClick={cloud.signIn}>
              Entra amb Google per sortir-hi
            </button>
          )}
        </div>
      )}
      {note && (
        <p className="muted small rk-avis" role="status">
          {note}
        </p>
      )}
      <RankingInfo>
        {week
          ? 'La setmana, de dilluns a diumenge: la suma dels punts del repte de cada dia publicat. Els empats comparteixen posició.'
          : 'El RemiCrack del dia, el mateix tauler per a tothom: passa davant qui fa més punts en 15 jugades. Els empats comparteixen posició. Els entrenaments no hi compten. Per sortir-hi cal entrar amb Google i publicar el resultat el mateix dia.'}
      </RankingInfo>
    </>
  );
}
