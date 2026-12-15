import { useEffect, useState } from 'react';
import {
  fetchDayView,
  fetchPeriodRecord,
  fetchPeriodView,
  fetchStarRanking,
  fetchStreakRanking,
  fetchStreakRecord,
  fetchRemiCrackRanking,
  fetchOwnRemidoku,
  fetchRemidokuRanking,
  fetchTretigisRanking,
  publishRemidoku,
  type DayView,
  type PeriodView,
} from '../cloud/firebase';
import {
  dayText,
  periodKey,
  periodTitle,
  recordPeriodText,
  type PeriodEntry,
  type PeriodRecord,
} from '../cloud/period';
import { snapshotHourText, snapshotHoursText } from '../cloud/snapshot';
import {
  RANKING_SIZE,
  dayEntry,
  dayRanking,
  remicrackRanking,
  starEntry,
  starRanking,
  streakRanking,
  tretigisEntry,
  tretigisRanking,
  type DayEntry,
  type RemiCrackEntry,
  type PlayerEntry,
  type RankRow,
  type StarEntry,
  type StreakRecord,
  type TretigisEntry,
} from '../cloud/ranking';
import { safeStorage } from '../musica/useMusicPrefs';
import { loadStars, saveStars } from '../tv/stars';
import { syncStars } from '../cloud/starSync';
import { syncTretigis } from '../cloud/tretigisSync';
import { localRemiCrackEntry, syncRemiCrackRank } from '../cloud/remicrackRankSync';
import { readRecord, saveRecord } from '../tretigis/record';
import { useCloudContext } from '../cloud/useCloud';
import { previousDay, resultText, type DailyResult } from '../dia/daily';
import { loadStore } from '../remidoku/diari';
import { dailyEntry, formatTime, remidokuTopRanking, type RemidokuEntry } from '../remidoku/ranking';

export type RankingTab =
  | 'avui'
  | 'ahir'
  | 'remidoku'
  | 'setmana'
  | 'mes'
  | 'ratxes'
  | 'estrelles'
  | 'tretigis'
  | 'remicrack';
type Tab = RankingTab;

type Load<T> = { state: 'carregant' } | { state: 'error' } | { state: 'fet'; rows: RankRow<T>[] };

interface Props {
  today: string;
  /** L'àlies amb què surts (el teu nom a Remigi). */
  alias: string;
  /** El teu resultat d'avui: si no ets al top, la teva fila surt a sota. */
  mine?: DailyResult | null;
  /** El teu resultat d'ahir, per a la pestanya «Ahir». */
  mineYesterday?: DailyResult | null;
  /** Canvia quan hi ha un resultat nou pujat: es torna a carregar. */
  version: number;
  /** La pestanya que s'obre (per defecte, la d'avui). */
  initialTab?: RankingTab;
}

/**
 * Els rànquings de la partida del dia: el d'avui i el d'ahir (victòries per
 * menys jugades i després derrotes per menys punts a la mà; només el dia
 * anterior, sense històric), el de la setmana i el del mes (punts del dia
 * sumats, fins ahir; vegeu `cloud/period.ts`) i el de ratxes de partides
 * guanyades seguides.
 * Per sortir-hi cal entrar amb Google (a dalt de l'inici); per mirar-los, no.
 */
export function DiaRanking({ today, alias, mine = null, mineYesterday = null, version, initialTab = 'avui' }: Props) {
  const cloud = useCloudContext();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [tretigis, setTretigis] = useState<Load<TretigisEntry>>({ state: 'carregant' });
  const [remicrack, setRemicrack] = useState<Load<RemiCrackEntry>>({ state: 'carregant' });
  const [remidoku, setRemidoku] = useState<Load<RemidokuEntry>>({ state: 'carregant' });
  /** El RemiDoku d'avui jugat en aquest aparell (per sortir-hi i publicar-lo). */
  const [remidokuMine] = useState(() => loadStore(today).daily[today] ?? null);
  const [remidokuNote, setRemidokuNote] = useState<string | null>(null);
  const [remidokuVersion, setRemidokuVersion] = useState(0);
  const [remidokuPublished, setRemidokuPublished] = useState<boolean | null>(null);
  const [day, setDay] = useState<Load<DayEntry>>({ state: 'carregant' });
  const [streaks, setStreaks] = useState<Load<PlayerEntry>>({ state: 'carregant' });
  const [stars, setStars] = useState<Load<StarEntry>>({ state: 'carregant' });
  const [period, setPeriod] = useState<Load<PeriodEntry>>({ state: 'carregant' });
  const [periodMeta, setPeriodMeta] = useState<PeriodView['meta']>(null);
  const [meta, setMeta] = useState<DayView | null>(null);
  /** El rècord de la pestanya (setmana, mes o ratxes); null si no n'hi ha o no s'ha pogut llegir. */
  const [record, setRecord] = useState<RecordView | null>(null);
  const uid = cloud?.user?.uid ?? null;

  useEffect(() => {
    let cancelled = false;
    if (tab === 'avui' || tab === 'ahir') {
      const day = tab === 'avui' ? today : previousDay(today);
      const own = tab === 'avui' ? mine : mineYesterday;
      setDay({ state: 'carregant' });
      setMeta(null);
      void (async () => {
        try {
          const ownEntry = own && own.day === day ? dayEntry(own, alias, 0) : null;
          const view = await fetchDayView(day, uid, uid ? ownEntry : null);
          if (cancelled) return;
          setDay({ state: 'fet', rows: view.rows });
          setMeta(view);
        } catch {
          if (!cancelled) setDay({ state: 'error' });
        }
      })();
    } else if (tab === 'setmana' || tab === 'mes') {
      // El període que compta fins ahir: el dilluns, la setmana passada; el dia 1, el mes passat.
      const key = periodKey(tab, previousDay(today));
      setPeriod({ state: 'carregant' });
      setPeriodMeta(null);
      setRecord(null);
      fetchPeriodRecord(tab)
        .then((r) => !cancelled && setRecord(r ? { kind: 'periode', record: r } : null))
        .catch(() => {});
      fetchPeriodView(tab, key, uid)
        .then((view) => {
          if (cancelled) return;
          setPeriod({ state: 'fet', rows: view.rows });
          setPeriodMeta(view.meta);
        })
        .catch(() => !cancelled && setPeriod({ state: 'error' }));
    } else if (tab === 'tretigis') {
      setTretigis({ state: 'carregant' });
      setRecord(null);
      const local = readRecord();
      // Amb el compte, primer s'hi puja el rècord pendent (si falla, es mira igual).
      (uid ? syncTretigis(uid, alias, local).catch(() => local) : Promise.resolve(local))
        .then(async (best) => {
          saveRecord(best);
          const rows = await fetchTretigisRanking();
          return tretigisRanking(rows, uid, uid ? tretigisEntry(best, alias) : null);
        })
        .then((rows) => !cancelled && setTretigis({ state: 'fet', rows }))
        .catch(() => !cancelled && setTretigis({ state: 'error' }));
    } else if (tab === 'remidoku') {
      setRemidoku({ state: 'carregant' });
      setRemidokuPublished(null);
      setRecord(null);
      void (async () => {
        try {
          const rows = await fetchRemidokuRanking(today);
          // Si no surts entre els 50 primers, es mira si ja l'havies publicat.
          const own = uid && !rows.some((row) => row.id === uid) ? await fetchOwnRemidoku(uid, today).catch(() => null) : null;
          const published = uid !== null && (own !== null || rows.some((row) => row.id === uid));
          const ranked = remidokuTopRanking(rows, uid, remidokuMine, alias, RANKING_SIZE, own);
          if (cancelled) return;
          setRemidoku({ state: 'fet', rows: ranked });
          setRemidokuPublished(published);
        } catch {
          if (!cancelled) setRemidoku({ state: 'error' });
        }
      })();
    } else if (tab === 'remicrack') {
      setRemicrack({ state: 'carregant' });
      setRecord(null);
      const local = localRemiCrackEntry(alias);
      // Amb el compte, primer s'hi puja el nivell si el de l'aparell va més avançat (si falla, es mira igual).
      (uid ? syncRemiCrackRank(uid, alias).catch(() => local) : Promise.resolve(local))
        .then(async (mineEntry) => {
          const rows = await fetchRemiCrackRanking();
          return remicrackRanking(rows, uid, uid ? mineEntry : null);
        })
        .then((rows) => !cancelled && setRemicrack({ state: 'fet', rows }))
        .catch(() => !cancelled && setRemicrack({ state: 'error' }));
    } else if (tab === 'estrelles') {
      setStars({ state: 'carregant' });
      setRecord(null);
      const local = loadStars(safeStorage());
      // Amb el compte, primer s'hi pugen les estrelles pendents (si falla, es mira igual).
      (uid ? syncStars(uid, alias, local).catch(() => local) : Promise.resolve(local))
        .then(async (merged) => {
          if (merged !== local) saveStars(safeStorage(), merged);
          const rows = await fetchStarRanking();
          return starRanking(rows, uid, uid ? starEntry(merged, alias) : null);
        })
        .then((rows) => !cancelled && setStars({ state: 'fet', rows }))
        .catch(() => !cancelled && setStars({ state: 'error' }));
    } else {
      setStreaks({ state: 'carregant' });
      setRecord(null);
      fetchStreakRecord(today)
        .then((r) => !cancelled && setRecord(r ? { kind: 'ratxa', record: r } : null))
        .catch(() => {});
      fetchStreakRanking(today, previousDay(today))
        .then(
          (rows) =>
            !cancelled && setStreaks({ state: 'fet', rows: streakRanking(rows, today, uid).slice(0, RANKING_SIZE) }),
        )
        .catch(() => !cancelled && setStreaks({ state: 'error' }));
    }
    return () => {
      cancelled = true;
    };
  }, [tab, today, uid, version, mine, mineYesterday, alias, remidokuMine, remidokuVersion]);

  /* Publicar el RemiDoku d'avui és voluntari, com dins del joc: es fa un sol cop. */
  const remidokuUnpublished =
    tab === 'remidoku' &&
    uid !== null &&
    remidokuMine?.seconds !== undefined &&
    remidokuPublished === false;
  const publishRemidokuResult = () => {
    if (!uid || !remidokuMine) return;
    setRemidokuNote('Un moment…');
    void publishRemidoku(uid, today, dailyEntry(alias, remidokuMine))
      .then((created) => {
        setRemidokuNote(created ? 'Resultat publicat.' : 'Ja havies publicat el resultat d’avui.');
        setRemidokuVersion((v) => v + 1);
      })
      .catch(() => setRemidokuNote('No s’ha pogut publicar. Torna-ho a provar més tard.'));
  };

  return (
    <section className="dia-ranking" aria-label="Rànquing">
      <div className="dia-ranking-cap">
        <h3>Rànquing</h3>
        <div className="dia-ranking-pestanyes" role="tablist">
          {(
            [
              ['avui', 'Avui'],
              ['ahir', 'Ahir'],
              ['remidoku', 'RemiDoku'],
              ['setmana', 'Setmana'],
              ['mes', 'Mes'],
              ['ratxes', 'Ratxes'],
              ['estrelles', 'Estrelles'],
              ['tretigis', 'Tretigis'],
              ['remicrack', 'RemiCrack'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={tab === key ? '' : 'secondary'}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'setmana' || tab === 'mes' ? (
        <>
          {periodMeta && <p className="small dia-ranking-periode">{periodTitle(periodMeta.kind, periodMeta.from, periodMeta.to)}</p>}
          {record?.kind === 'periode' && record.record.kind === tab && <RecordBanner view={record} uid={uid} />}
          <RankList
            load={period}
            empty={
              tab === 'setmana'
                ? 'Encara no hi ha la classificació de la setmana: es fa cada matí amb els dies ja acabats.'
                : 'Encara no hi ha la classificació del mes: es fa cada matí amb els dies ja acabats.'
            }
            column="Punts"
            value={(e) => String(e.points)}
            extraColumn="Dies"
            extra={(e) => String(e.days)}
            extraNeutral
            label={(e) =>
              `${e.points} punts en ${e.days} ${e.days === 1 ? 'dia' : 'dies'}, ${e.wins} ${e.wins === 1 ? 'victòria' : 'victòries'}`
            }
            good={() => true}
          />
          <PeriodNote meta={periodMeta} today={today} />
        </>
      ) : tab === 'tretigis' ? (
        <>
          <p className="muted small dia-ranking-nota" role="note">
            🧩 La millor partida de cada jugador al Tretigis. Només canvia quan en fas una de millor. Per sortir a la
            classificació cal entrar amb Google.
          </p>
          <RankList
            load={tretigis}
            empty="Encara no hi ha ningú al Tretigis. Juga-hi des de l’inici i posa el primer rècord!"
            column="Punts"
            value={(e) => e.best.toLocaleString('ca')}
            label={(e) => `${e.best} punts al Tretigis`}
            good={() => true}
          />
        </>
      ) : tab === 'remidoku' ? (
        <>
          <p className="muted small dia-ranking-nota" role="note">
            🧩 El RemiDoku d’avui, el mateix tauler per a tothom. Com més alt és l’índex, millor: compta els
            moviments i el temps (un moviment equival a 10 segons). Per sortir-hi cal entrar amb Google i publicar
            el resultat.
          </p>
          <RankList
            load={remidoku}
            empty="Encara no hi ha cap resultat publicat del RemiDoku d’avui. Resol-lo i sigues el primer!"
            column="Índex"
            value={(e) => e.score.toLocaleString('ca')}
            extraColumn="Mov."
            extra={(e) => String(e.moves)}
            extraNeutral
            label={(e) =>
              `Índex ${e.score}: ${e.moves} moviments en ${formatTime(e.seconds)}${e.hints > 0 ? `, ${e.hints} ${e.hints === 1 ? 'pista' : 'pistes'}` : ''}`
            }
            good={() => true}
          />
          {remidokuUnpublished && (
            <p className="dia-ranking-publica">
              <button type="button" onClick={publishRemidokuResult} disabled={remidokuNote === 'Un moment…'}>
                Publica el teu resultat
              </button>
            </p>
          )}
          {remidokuNote && (
            <p className="muted small" role="status">
              {remidokuNote}
            </p>
          )}
        </>
      ) : tab === 'remicrack' ? (
        <>
          <p className="muted small dia-ranking-nota" role="note">
            💥 El nivell on és cada jugador al camí del RemiCrack; al mateix nivell, passa davant qui porta més
            estrelles. Per sortir a la classificació cal entrar amb Google.
          </p>
          <RankList
            load={remicrack}
            empty="Encara no hi ha ningú al RemiCrack. Juga-hi des de l’inici i supera el primer nivell!"
            column="Nivell"
            value={(e) => String(e.level)}
            extraColumn="Estrelles"
            extra={(e) => `★ ${e.stars}`}
            extraNeutral
            label={(e) => `Nivell ${e.level} del RemiCrack, ${e.stars} ${e.stars === 1 ? 'estrella' : 'estrelles'}`}
            good={() => true}
          />
        </>
      ) : tab === 'estrelles' ? (
        <>
          <p className="muted small dia-ranking-nota" role="note">
            ⭐ Les estrelles s’obtenen fent els jeroglífics que surten dins de la revisió de les teves partides a la
            Remigi TV: 3 si el resols sense pistes, 2 amb una pista i 1 amb les dues. Per sortir a la classificació
            cal entrar amb Google.
          </p>
          <RankList
            load={stars}
            empty="Encara no hi ha ningú amb estrelles. Mira una partida teva a la Remigi TV i fes-ne els jeroglífics!"
            column="Estrelles"
            value={(e) => `⭐ ${e.stars}`}
            extraColumn="Perfectes"
            extra={(e) => String(e.perfect)}
            extraNeutral
            label={(e) => `${e.stars} estrelles, ${e.perfect} jeroglífics perfectes, rècord de ratxa ${e.bestStreak}`}
            good={() => true}
          />
        </>
      ) : tab !== 'ratxes' ? (
        <RankList
          load={day}
          empty={tab === 'avui' ? 'Encara no hi ha ningú al rànquing d’avui. Sigues el primer!' : 'Ahir no hi va jugar ningú.'}
          column="Jugades"
          value={(e) => (e.won ? String(e.moves) : `−${e.points}`)}
          extraColumn="Rivals"
          extra={(e) => (e.won ? (e.rivals > 0 ? `+${e.rivals}` : '—') : '')}
          label={(e) => (e.won && e.rivals > 0 ? `${resultText(e)}; rivals amb ${e.rivals} punts` : resultText(e))}
          good={(e) => e.won}
        />
      ) : (
        <>
        {record?.kind === 'ratxa' && <RecordBanner view={record} uid={uid} />}
        <RankList
          load={streaks}
          empty="Encara no hi ha cap ratxa en marxa."
          column="Dies"
          value={(e) => `🔥 ${e.streak}`}
          label={(e) => `${e.streak} ${e.streak === 1 ? 'dia' : 'dies'} de ratxa`}
          good={() => true}
        />
        </>
      )}

      {(tab === 'avui' || tab === 'ahir') && <RankingNote meta={meta} />}

    </section>
  );
}

function RankList<T extends { alias: string }>({
  load,
  empty,
  column,
  value,
  extraColumn,
  extra,
  extraNeutral = false,
  label,
  good,
}: {
  load: Load<T>;
  empty: string;
  /** Capçalera de la columna del resultat («Jugades», «Dies»): la paraula surt un sol cop. */
  column: string;
  /** El resultat curt de cada fila: el número de jugades, o «−punts» si ha perdut. */
  value(entry: T): string;
  /**
   * Segona columna, si n'hi ha: al rànquing d'avui, el desempat (els punts que
   * s'han quedat els rivals, en verd: com més, millor).
   */
  extraColumn?: string;
  extra?(entry: T): string;
  /** La segona columna és un recompte (dies jugats), no un desempat: sense verd. */
  extraNeutral?: boolean;
  /** El resultat sencer, per als lectors de pantalla. */
  label(entry: T): string;
  good(entry: T): boolean;
}) {
  if (load.state === 'carregant') return <p className="muted small">Carregant el rànquing…</p>;
  if (load.state === 'error') return <p className="muted small">No s’ha pogut carregar el rànquing. Torna-ho a provar més tard.</p>;
  if (load.rows.length === 0) return <p className="muted small">{empty}</p>;
  return (
    <ol className={['dia-ranking-llista', extra && 'amb-extra', extraNeutral && 'neutre'].filter(Boolean).join(' ')}>
      <li className="dia-ranking-capcalera" aria-hidden="true">
        <span>#</span>
        <span>Jugador</span>
        <span className="dia-ranking-valor">{column}</span>
        {extraColumn && <span className="dia-ranking-extra">{extraColumn}</span>}
      </li>
      {load.rows.map((row, i) => (
        <li
          key={row.id}
          className={
            [row.you && 'jo', row.gap && 'salt'].filter(Boolean).join(' ') ||
            undefined
          }
        >
          <span className="dia-ranking-pos">
            {row.place === 0 ? '·' : row.place <= 3 ? ['🥇', '🥈', '🥉'][row.place - 1] : row.place}
          </span>
          <span className="dia-ranking-nom">
            {row.entry.alias}
            {row.you && <span className="muted"> (tu)</span>}
          </span>
          <span
            className={good(row.entry) ? 'dia-ranking-valor' : 'dia-ranking-valor perd'}
            aria-label={label(row.entry)}
          >
            {value(row.entry)}
          </span>
          {extra && <span className="dia-ranking-extra" aria-hidden="true">{extra(row.entry)}</span>}
        </li>
      ))}
    </ol>
  );
}

/**
 * Com d'actual és la classificació: en directe (pocs jugadors) o la fotografia
 * de les 9, 15 i 22 h, una hora més tard a l'estiu (la primera tanca la del
 * dia anterior).
 */
function RankingNote({ meta }: { meta: DayView | null }) {
  if (!meta) return null;
  const hours = snapshotHoursText();
  const first = hours.split(',')[0];
  if (meta.source === 'directe') {
    return <p className="muted small dia-ranking-nota">Classificació en directe.</p>;
  }
  return (
    <p className="muted small dia-ranking-nota">
      {meta.final ? 'Classificació final' : `Actualitzada a les ${snapshotHourText(meta.updatedAt ?? 0)}`} · s’actualitza a les{' '}
      {hours} h; la de les {first} h tanca la del dia anterior.
      {meta.provisional && ' La teva posició és provisional fins a la propera actualització.'}
    </p>
  );
}

/** Fins a quin dia compta el període, i com es fan els punts. */
function PeriodNote({ meta, today }: { meta: PeriodView['meta']; today: string }) {
  if (!meta) return null;
  const until = meta.final
    ? 'Classificació final'
    : meta.until === previousDay(today)
      ? 'Compta fins ahir'
      : `Compta fins al ${dayText(meta.until)}`;
  return (
    <p className="muted small dia-ranking-nota">
      {until} · s’actualitza cada matí. Cada dia dona fins a 100 punts segons la posició (el primer, 100) i es sumen
      tots els dies; desempat: més victòries i, després, menys jugades.
    </p>
  );
}

type RecordView = { kind: 'periode'; record: PeriodRecord } | { kind: 'ratxa'; record: StreakRecord };

/**
 * El rècord de tots els temps de la pestanya, a sobre de la llista: la
 * puntuació (o els dies de ratxa) més alta i tots els que l'han feta.
 */
function RecordBanner({ view, uid }: { view: RecordView; uid: string | null }) {
  const title =
    view.kind === 'ratxa'
      ? 'Rècord de ratxa'
      : view.record.kind === 'setmana'
        ? 'Rècord setmanal'
        : 'Rècord mensual';
  const value =
    view.kind === 'ratxa'
      ? `🔥 ${view.record.days} ${view.record.days === 1 ? 'dia' : 'dies'}`
      : `${view.record.points} punts`;
  const holders =
    view.kind === 'ratxa'
      ? view.record.holders.map((h) => ({ key: h.id, alias: h.alias, you: h.id === uid, detail: h.live ? 'encara en marxa' : null }))
      : view.record.holders.map((h) => ({
          key: `${h.id}:${h.from}`,
          alias: h.alias,
          you: h.id === uid,
          detail: `${recordPeriodText(view.record.kind, h.from, h.to)}${h.final ? '' : ', en curs'}`,
        }));
  return (
    <div className="dia-ranking-record" role="note" aria-label={`${title}: ${value}`}>
      <div className="dia-ranking-record-cap">
        <span>🏆 {title}</span>
        <strong>{value}</strong>
      </div>
      <ul>
        {holders.map((h) => (
          <li key={h.key} className={h.you ? 'jo' : undefined}>
            {h.alias}
            {h.you && <span className="muted"> (tu)</span>}
            {h.detail && <span className="muted small"> · {h.detail}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
