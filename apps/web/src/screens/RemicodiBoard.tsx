import { useMiniGameRanking } from '../cloud/miniGameSync';
import { useEffect, useState } from 'react';
import { RankingInfo, RankingTable, type RankLoad } from '../components/RankingTable';
import { fetchOwnRemicodi, fetchRemicodiRanking } from '../cloud/firebase';
import { RANKING_SIZE } from '../cloud/ranking';
import { useCloudContext } from '../cloud/useCloud';
import { MAX_TRIES, dailyRulesVersion, formatDuration } from '../remicodi/codi';
import type { Result } from '../remicodi/desat';
import { remicodiTopRanking, type RemicodiEntry } from '../remicodi/ranking';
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
 * ha trigat menys. Només hi surten els faristols endevinats; amb Google es
 * publiquen automàticament el mateix dia.
 */
export function RemicodiBoard({ day, today, alias, result = null }: Props) {
  const cloud = useCloudContext();
  const uid = cloud?.user?.uid ?? null;
  const [load, setLoad] = useState<RankLoad<RemicodiEntry>>({ state: 'carregant' });
  const [version, retry] = useMiniGameRanking('remicodi');
  const [mine] = useState(result);
  const rules = dailyRulesVersion(day);

  useEffect(() => {
    let cancelled = false;
    setLoad({ state: 'carregant' });
    void (async () => {
      try {
        const rows = await fetchRemicodiRanking(day);
        const own = uid && !rows.some((row) => row.id === uid) ? await fetchOwnRemicodi(uid, day).catch(() => null) : null;
        const ranked = remicodiTopRanking(rows, uid, mine, alias, RANKING_SIZE, own, rules);
        if (cancelled) return;
        setLoad({ state: 'fet', rows: ranked });
      } catch {
        if (!cancelled) setLoad({ state: 'error' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [day, uid, alias, mine, version, rules]);

  /** Només es pot publicar un resultat jugat amb les regles del dia (no un de 10 fitxes en un dia de 15). */
  const canPublish = !!mine?.solved && mine.spec.rules === rules;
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
        onRetry={retry}
      />
      {isToday && canPublish && !uid && cloud && !cloud.checking && (
        <p className="muted small rk-avis">Entra amb Google a dalt de l’inici per sortir al rànquing.</p>
      )}
      <RankingInfo>
        🔐 {isToday ? 'El RemiCodi d’avui' : 'El RemiCodi d’aquell dia'}, el mateix faristol per a tothom
        ({rules === 3 ? '15 fitxes' : '10 fitxes'}). Passa davant qui l’endevina en menys intents i, amb els mateixos, en
        menys temps. Les partides perdudes i les de l’atzar no hi compten. Amb sessió de Google, el resultat es publica automàticament.
      </RankingInfo>
    </>
  );
}
