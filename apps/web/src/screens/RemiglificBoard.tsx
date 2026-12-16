import { useCallback, useEffect, useState } from 'react';
import { RankingInfo, RankingTable, type RankLoad } from '../components/RankingTable';
import { fetchOwnRemiglific, fetchRemiglificRanking, publishRemiglific } from '../cloud/firebase';
import { RANKING_SIZE, cleanAlias } from '../cloud/ranking';
import { useCloudContext } from '../cloud/useCloud';
import { previousDay } from '../dia/daily';
import { formatDuration, loadStore, saveStore, type Result } from '../remiglific/desat';
import { remiglificEntry, remiglificTopRanking, type RemiglificEntry } from '../remiglific/ranking';
import { formatTime } from '../remidoku/diari';

interface Props {
  /** El dia de la classificació (AAAA-MM-DD). */
  day: string;
  today: string;
  alias: string;
  /** El teu resultat d'aquell dia en aquest aparell, si n'hi ha. */
  result?: Result | null;
}

/** Desa al dispositiu com ha anat la publicació (per no repetir-la i per tornar-la a provar). */
function markResult(today: string, day: string, patch: Partial<Result>) {
  const store = loadStore(today);
  const result = store.results[day];
  if (!result) return;
  const next = { ...result, ...patch };
  if (!patch.pendingPublish) delete next.pendingPublish;
  saveStore({ ...store, results: { ...store.results, [day]: next } });
}

/**
 * La classificació del RemiGlífic d'un dia: menys pistes, després menys
 * moviments i després menys temps. Publicar-hi és voluntari (amb Google). Es
 * pot fer el mateix dia o l'endemà (si el repte es va acabar després de
 * mitjanit). Si la connexió falla, el resultat es queda al dispositiu i es
 * torna a provar en tornar-hi; la transacció no el duplica mai.
 */
export function RemiglificBoard({ day, today, alias, result = null }: Props) {
  const cloud = useCloudContext();
  const uid = cloud?.user?.uid ?? null;
  const [load, setLoad] = useState<RankLoad<RemiglificEntry>>({ state: 'carregant' });
  const [published, setPublished] = useState<boolean | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [mine] = useState(result);
  const canPublish = mine !== null && (day === today || day === previousDay(today));

  useEffect(() => {
    let cancelled = false;
    setLoad({ state: 'carregant' });
    setPublished(null);
    void (async () => {
      try {
        const rows = await fetchRemiglificRanking(day);
        const own = uid && !rows.some((row) => row.id === uid) ? await fetchOwnRemiglific(uid, day).catch(() => null) : null;
        const isPublished = uid !== null && (own !== null || rows.some((row) => row.id === uid));
        const ranked = remiglificTopRanking(rows, uid, mine, alias, RANKING_SIZE, own);
        if (cancelled) return;
        setLoad({ state: 'fet', rows: ranked });
        setPublished(isPublished);
        if (isPublished && mine && !mine.published) markResult(today, day, { published: true });
      } catch {
        if (!cancelled) setLoad({ state: 'error' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [day, today, uid, alias, mine, version]);

  const publish = useCallback(() => {
    if (!uid || !mine || !canPublish) return;
    setNote('Un moment…');
    void publishRemiglific(uid, day, remiglificEntry(alias, mine))
      .then((created) => {
        markResult(today, day, { published: true });
        setNote(created ? 'Resultat publicat.' : 'Ja havies publicat aquest resultat.');
        setVersion((v) => v + 1);
      })
      .catch(() => {
        markResult(today, day, { pendingPublish: true });
        setNote('No s’ha pogut publicar. El resultat es queda desat i es tornarà a provar.');
      });
  }, [uid, mine, canPublish, day, alias, today]);

  // Una publicació que va fallar es torna a provar sola en tornar-hi (sense duplicar: la transacció només crea).
  useEffect(() => {
    if (published === false && mine?.pendingPublish && uid && canPublish) publish();
    // Només un cop per càrrega.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [published]);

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
        onRetry={() => setVersion((v) => v + 1)}
      />
      {canPublish && (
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
        🧩 {isToday ? 'El RemiGlífic d’avui' : 'El RemiGlífic d’aquell dia'}, el mateix repte per a tothom. Passa davant
        qui ha fet servir menys pistes; després, qui ha fet menys moviments, i després, qui ha trigat menys. Si coincideixen
        les tres coses, comparteixen posició. Per sortir-hi cal entrar amb Google i publicar el resultat.
      </RankingInfo>
    </>
  );
}
