import { useEffect, useState } from 'react';
import { RankingInfo, RankingTable, type RankLoad } from '../components/RankingTable';
import { fetchOwnRemicodi, fetchRemicodiRanking, publishRemicodi } from '../cloud/firebase';
import { RANKING_SIZE, cleanAlias } from '../cloud/ranking';
import { useCloudContext } from '../cloud/useCloud';
import { MAX_TRIES, formatDuration } from '../remicodi/codi';
import type { Result } from '../remicodi/desat';
import { remicodiEntry, remicodiTopRanking, type RemicodiEntry } from '../remicodi/ranking';
import { formatTime } from '../remidoku/diari';

interface Props {
  /** El dia de la classificació (AAAA-MM-DD). */
  day: string;
  /** Avui: només el resultat d'avui es pot publicar. */
  today: string;
  alias: string;
  /** El teu resultat d'aquell dia en aquest aparell, si n'hi ha. */
  result?: Result | null;
}

/**
 * La classificació del RemiCodi d'un dia, a la pantalla de les
 * classificacions: primer qui ha fet menys intents i, amb els mateixos, qui
 * ha trigat menys. Només hi surten els faristols endevinats; publicar-hi és
 * voluntari (amb Google) i només es pot fer el mateix dia.
 */
export function RemicodiBoard({ day, today, alias, result = null }: Props) {
  const cloud = useCloudContext();
  const uid = cloud?.user?.uid ?? null;
  const [load, setLoad] = useState<RankLoad<RemicodiEntry>>({ state: 'carregant' });
  const [published, setPublished] = useState<boolean | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [mine] = useState(result);

  useEffect(() => {
    let cancelled = false;
    setLoad({ state: 'carregant' });
    setPublished(null);
    void (async () => {
      try {
        const rows = await fetchRemicodiRanking(day);
        const own = uid && !rows.some((row) => row.id === uid) ? await fetchOwnRemicodi(uid, day).catch(() => null) : null;
        const isPublished = uid !== null && (own !== null || rows.some((row) => row.id === uid));
        const ranked = remicodiTopRanking(rows, uid, mine, alias, RANKING_SIZE, own);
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
    if (!uid || !mine?.solved) return;
    setNote('Un moment…');
    void publishRemicodi(uid, day, remicodiEntry(alias, mine))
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
            ? 'Encara no hi ha cap resultat publicat del RemiCodi d’avui. Endevina el faristol i sigues el primer!'
            : 'Aquell dia no hi va haver cap resultat publicat del RemiCodi.'
        }
        columns={[
          { label: 'Intents', value: (e) => `${e.tries}/${MAX_TRIES}` },
          { label: 'Temps', value: (e) => formatTime(e.seconds) },
        ]}
        label={(e) => `${e.tries} ${e.tries === 1 ? 'intent' : 'intents'} en ${formatDuration(e.seconds)}`}
        onRetry={() => setVersion((v) => v + 1)}
      />
      {isToday && mine?.solved && (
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
        🔐 {isToday ? 'El RemiCodi d’avui' : 'El RemiCodi d’aquell dia'}, el mateix faristol per a tothom. Passa davant qui
        l’endevina en menys intents i, amb els mateixos, en menys temps. Les partides perdudes i les de l’atzar no hi
        compten, ni les dels reptes de 10 i 12 fitxes: només el de 8. Per sortir-hi cal entrar amb Google i publicar el
        resultat.
      </RankingInfo>
    </>
  );
}
