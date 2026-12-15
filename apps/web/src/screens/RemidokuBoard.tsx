import { useEffect, useState } from 'react';
import { RankingInfo, RankingTable, type RankLoad } from '../components/RankingTable';
import { fetchOwnRemidoku, fetchRemidokuRanking, publishRemidoku } from '../cloud/firebase';
import { RANKING_SIZE, cleanAlias } from '../cloud/ranking';
import { useCloudContext } from '../cloud/useCloud';
import type { DailyResult } from '../remidoku/diari';
import { dailyEntry, formatTime, remidokuTopRanking, type RemidokuEntry } from '../remidoku/ranking';

interface Props {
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
 * Publicar és voluntari i només es pot fer el mateix dia.
 */
export function RemidokuBoard({ day, today, alias, result = null }: Props) {
  const cloud = useCloudContext();
  const uid = cloud?.user?.uid ?? null;
  const [load, setLoad] = useState<RankLoad<RemidokuEntry>>({ state: 'carregant' });
  const [published, setPublished] = useState<boolean | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [mine] = useState(result);
  const solved = mine?.seconds !== undefined;

  useEffect(() => {
    let cancelled = false;
    setLoad({ state: 'carregant' });
    setPublished(null);
    void (async () => {
      try {
        const rows = await fetchRemidokuRanking(day);
        // Si no surts entre els 50 primers, es mira si ja l'havies publicat.
        const own = uid && !rows.some((row) => row.id === uid) ? await fetchOwnRemidoku(uid, day).catch(() => null) : null;
        const isPublished = uid !== null && (own !== null || rows.some((row) => row.id === uid));
        const ranked = remidokuTopRanking(rows, uid, mine, alias, RANKING_SIZE, own);
        if (cancelled) return;
        setLoad({ state: 'fet', rows: ranked });
        setPublished(isPublished);
      } catch {
        if (!cancelled) setLoad({ state: 'error' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [day, uid, alias, mine, version]);

  const publish = () => {
    if (!uid || !mine) return;
    setNote('Un moment…');
    void publishRemidoku(uid, day, dailyEntry(alias, mine))
      .then((created) => {
        setNote(created ? 'Resultat publicat.' : 'Ja havies publicat aquest resultat.');
        setVersion((v) => v + 1);
      })
      .catch(() => setNote('No s’ha pogut publicar. Torna-ho a provar més tard.'));
  };

  const isToday = day === today;
  return (
    <>
      <RankingTable
        load={load}
        empty={
          isToday
            ? 'Encara no hi ha cap resultat publicat del RemiDoku d’avui. Resol-lo i sigues el primer!'
            : 'Aquell dia no hi va haver cap resultat publicat del RemiDoku.'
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
        onRetry={() => setVersion((v) => v + 1)}
      />
      {isToday && solved && (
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
        🧩 {isToday ? 'El RemiDoku d’avui' : 'El RemiDoku d’aquell dia'}, el mateix tauler per a tothom. Com més alt és
        l’índex, millor: compta els moviments i el temps (un moviment equival a 10 segons). Les pistes no resten, però
        surten al costat del nom. Per sortir-hi cal entrar amb Google i publicar el resultat.
      </RankingInfo>
    </>
  );
}
