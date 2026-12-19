import { useEffect, useState, type ReactNode } from 'react';
import {
  fetchDayView,
  fetchPeriodRecord,
  fetchPeriodView,
  fetchStarRanking,
  fetchStreakRanking,
  fetchStreakRecord,
  fetchRemiCrackRanking,
  fetchTretigisRanking,
  type DayView,
  type PeriodView,
} from '../cloud/firebase';
import { dayText, periodKey, periodTitle, recordPeriodText, type PeriodEntry, type PeriodRecord } from '../cloud/period';
import { snapshotHourText, snapshotHoursText } from '../cloud/snapshot';
import {
  RANKING_SIZE,
  dayEntry,
  remicrackRanking,
  starEntry,
  starRanking,
  streakRanking,
  tretigisEntry,
  tretigisRanking,
  type DayEntry,
  type PlayerEntry,
  type RemiCrackEntry,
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
import { previousDay, resultFor, type DailyResult, type DailyState } from '../dia/daily';
import { loadStore } from '../remidoku/diari';
import { RankingInfo, RankingTable, type RankLoad } from '../components/RankingTable';
import { ArrowIcon, BurstIcon, DailyIcon, FallingIcon, RankingIcon, RemipontsIcon, RemiquatreIcon, RemidokuIcon, RemiglificIcon, TvIcon } from '../components/icons';
import { loadStore as loadRemiponts } from '../remiponts/desat';
import { loadStore as loadRemiquatre } from '../remiquatre/desat';
import { RemiglificBoard } from './RemiglificBoard';
import { loadStore as loadRemiglific } from '../remiglific/desat';
import { RemicrackDiaBoard } from './RemicrackDiaBoard';
import { loadStore as loadRemicrackDia } from '../remicrackdia/desat';
import { RemidokuBoard } from './RemidokuBoard';
import './Classificacions.css';

/** Els jocs que tenen classificació. */
export type RankingGame = 'dia' | 'remidoku' | 'remiquatre' | 'remiponts' | 'remiglific' | 'remicrackdia' | 'tretigis' | 'remicrack' | 'tv';

/** Cada classificació: el joc i, a la partida del dia i al RemiDoku, el període. */
export type RankingTab =
  | 'avui'
  | 'ahir'
  | 'setmana'
  | 'mes'
  | 'ratxes'
  | 'remidoku'
  | 'remidoku-ahir'
  | 'remiquatre'
  | 'remiquatre-ahir'
  | 'remiglific'
  | 'remiglific-ahir'
  | 'remiponts'
  | 'remiponts-ahir'
  | 'rcd-avui'
  | 'rcd-ahir'
  | 'rcd-setmana'
  | 'tretigis'
  | 'remicrack'
  | 'estrelles';

interface GameInfo {
  key: RankingGame;
  label: string;
  icon: ReactNode;
  tabs: readonly (readonly [RankingTab, string])[];
}

/*
 * Primer la partida del dia i el RemiDoku del dia (els dos reptes diaris, com
 * a la fila de dalt de l'inici); després els jocs de rècord i la Remigi TV.
 */
const GAMES: readonly GameInfo[] = [
  {
    key: 'dia',
    label: 'Partida del dia',
    icon: <DailyIcon />,
    tabs: [
      ['avui', 'Avui'],
      ['ahir', 'Ahir'],
      ['setmana', 'Setmana'],
      ['mes', 'Mes'],
      ['ratxes', 'Ratxes'],
    ],
  },
  {
    key: 'remidoku',
    label: 'RemiDoku',
    icon: <RemidokuIcon />,
    tabs: [
      ['remidoku', 'Avui'],
      ['remidoku-ahir', 'Ahir'],
    ],
  },
  {
    key: 'remiquatre',
    label: 'RemiQuatre',
    icon: <RemiquatreIcon />,
    tabs: [
      ['remiquatre', 'Avui'],
      ['remiquatre-ahir', 'Ahir'],
    ],
  },
  {
    key: 'remiglific',
    label: 'RemiGlífic',
    icon: <RemiglificIcon />,
    tabs: [
      ['remiglific', 'Avui'],
      ['remiglific-ahir', 'Ahir'],
    ],
  },
  {
    key: 'remiponts',
    label: 'RemiPonts',
    icon: <RemipontsIcon />,
    tabs: [['remiponts', 'Avui'], ['remiponts-ahir', 'Ahir']],
  },
  {
    key: 'remicrackdia',
    label: 'RemiCrack del dia',
    icon: <BurstIcon />,
    tabs: [
      ['rcd-avui', 'Avui'],
      ['rcd-ahir', 'Ahir'],
      ['rcd-setmana', 'Setmana'],
    ],
  },
  { key: 'tretigis', label: 'Tretigis', icon: <FallingIcon />, tabs: [['tretigis', 'Rècords']] },
  { key: 'remicrack', label: 'RemiCrack', icon: <BurstIcon />, tabs: [['remicrack', 'Nivells']] },
  { key: 'tv', label: 'Remigi TV', icon: <TvIcon />, tabs: [['estrelles', 'Estrelles']] },
];

/** El joc de cada classificació. */
export function gameOf(tab: RankingTab): RankingGame {
  return GAMES.find((game) => game.tabs.some(([key]) => key === tab))!.key;
}

interface BoardProps {
  today: string;
  /** L'àlies amb què surts (el teu nom a Remigi). */
  alias: string;
  /** El teu resultat d'avui de la partida del dia: si no ets al top, la teva fila surt a sota. */
  mine?: DailyResult | null;
  /** El teu resultat d'ahir, per a «Ahir». */
  mineYesterday?: DailyResult | null;
  /** Canvia quan hi ha un resultat nou pujat: es torna a carregar. */
  version: number;
  /** La classificació que s'obre (per defecte, la d'avui de la partida del dia). */
  initialTab?: RankingTab;
  /** Només les d'un joc, sense triar el joc (a la pantalla de la partida del dia). */
  only?: RankingGame;
  /** Obre la pantalla amb totes les classificacions. */
  onAll?(): void;
}

/**
 * Totes les classificacions en un sol lloc: a dalt, el joc (amb la icona i el
 * color del seu bàner); a sota, el període quan n'hi ha més d'un; i la taula
 * comuna, amb el podi. Per sortir-hi cal entrar amb Google (a dalt de
 * l'inici); per mirar-les, no.
 */
export function RankingBoard({ today, alias, mine = null, mineYesterday = null, version, initialTab = 'avui', only, onAll }: BoardProps) {
  const cloud = useCloudContext();
  const uid = cloud?.user?.uid ?? null;
  const [tab, setTab] = useState<RankingTab>(only && gameOf(initialTab) !== only ? GAMES.find((g) => g.key === only)!.tabs[0][0] : initialTab);
  const [retry, setRetry] = useState(0);
  const game = GAMES.find((g) => g.key === gameOf(tab))!;

  const [day, setDay] = useState<RankLoad<DayEntry>>({ state: 'carregant' });
  const [meta, setMeta] = useState<DayView | null>(null);
  const [period, setPeriod] = useState<RankLoad<PeriodEntry>>({ state: 'carregant' });
  const [periodMeta, setPeriodMeta] = useState<PeriodView['meta']>(null);
  const [streaks, setStreaks] = useState<RankLoad<PlayerEntry>>({ state: 'carregant' });
  const [tretigis, setTretigis] = useState<RankLoad<TretigisEntry>>({ state: 'carregant' });
  const [remicrack, setRemicrack] = useState<RankLoad<RemiCrackEntry>>({ state: 'carregant' });
  const [stars, setStars] = useState<RankLoad<StarEntry>>({ state: 'carregant' });
  /** El rècord de la pestanya (setmana, mes o ratxes); null si no n'hi ha o no s'ha pogut llegir. */
  const [record, setRecord] = useState<RecordView | null>(null);
  /** Els RemiDoku d'avui i d'ahir jugats en aquest aparell. */
  const [remidokuMine] = useState(() => {
    const store = loadStore(today);
    return { today: store.daily[today] ?? null, yesterday: store.daily[previousDay(today)] ?? null };
  });

  /** Els RemiQuatre d'avui i d'ahir jugats en aquest aparell (només els del repte del dia). */
  const [remiquatreMine] = useState(() => {
    const store = loadRemiquatre(today);
    return { today: store.daily[today] ?? null, yesterday: store.daily[previousDay(today)] ?? null };
  });

  /** Els RemiPonts d'avui i d'ahir jugats en aquest aparell (només els del repte del dia). */
  const [remipontsMine] = useState(() => {
    const store = loadRemiponts(today);
    return { today: store.daily[today] ?? null, yesterday: store.daily[previousDay(today)] ?? null };
  });

  /** Els RemiGlífic d'avui i d'ahir resolts en aquest aparell. */
  const [remiglificMine] = useState(() => {
    const store = loadRemiglific(today);
    return { today: store.results[today] ?? null, yesterday: store.results[previousDay(today)] ?? null };
  });

  /** Els RemiCrack del dia d'avui i d'ahir jugats en aquest aparell (només el repte, no els entrenaments). */
  const [rcdMine] = useState(() => {
    const store = loadRemicrackDia(today);
    return { today: store.daily[today] ?? null, yesterday: store.daily[previousDay(today)] ?? null };
  });

  useEffect(() => {
    let cancelled = false;
    setRecord(null);
    if (tab === 'avui' || tab === 'ahir') {
      const date = tab === 'avui' ? today : previousDay(today);
      const own = tab === 'avui' ? mine : mineYesterday;
      setDay({ state: 'carregant' });
      setMeta(null);
      void (async () => {
        try {
          const ownEntry = own && own.day === date ? dayEntry(own, alias, 0) : null;
          const view = await fetchDayView(date, uid, uid ? ownEntry : null);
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
    } else if (tab === 'ratxes') {
      setStreaks({ state: 'carregant' });
      fetchStreakRecord(today)
        .then((r) => !cancelled && setRecord(r ? { kind: 'ratxa', record: r } : null))
        .catch(() => {});
      fetchStreakRanking(today, previousDay(today))
        .then((rows) => !cancelled && setStreaks({ state: 'fet', rows: streakRanking(rows, today, uid).slice(0, RANKING_SIZE) }))
        .catch(() => !cancelled && setStreaks({ state: 'error' }));
    } else if (tab === 'tretigis') {
      setTretigis({ state: 'carregant' });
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
    } else if (tab === 'remicrack') {
      setRemicrack({ state: 'carregant' });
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
    }
    return () => {
      cancelled = true;
    };
  }, [tab, today, uid, version, mine, mineYesterday, alias, retry]);

  const onRetry = () => setRetry((n) => n + 1);
  const chooseGame = (key: RankingGame) => {
    const next = GAMES.find((g) => g.key === key)!;
    if (next.key !== game.key) setTab(next.tabs[0][0]);
  };

  return (
    <section className={`rk-tauler rk-${game.key}`} aria-label="Classificacions">
      {!only && (
        <div className="rk-jocs" role="tablist" aria-label="Joc">
          {GAMES.map((g) => (
            <button
              key={g.key}
              type="button"
              role="tab"
              aria-selected={g.key === game.key}
              className={`rk-joc rk-joc-${g.key}`}
              onClick={() => chooseGame(g.key)}
            >
              <span className="rk-joc-icona" aria-hidden="true">
                {g.icon}
              </span>
              <span className="rk-joc-nom">{g.label}</span>
            </button>
          ))}
        </div>
      )}

      <div className="rk-cap">
        <h3 className="rk-titol">
          <span className="rk-titol-icona" aria-hidden="true">
            {only ? <RankingIcon /> : game.icon}
          </span>
          {only ? 'Classificació' : game.label}
        </h3>
        {game.tabs.length > 1 && (
          <div className="rk-periodes" role="tablist" aria-label="Període">
            {game.tabs.map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === 'avui' || tab === 'ahir' ? (
        <>
          <RankingTable
            load={day}
            empty={tab === 'avui' ? 'Encara no hi ha ningú al rànquing d’avui. Sigues el primer!' : 'Ahir no hi va jugar ningú.'}
            columns={[
              {
                label: 'Resultat',
                value: (e) => (e.won ? `${e.moves} ${e.moves === 1 ? 'jugada' : 'jugades'}` : `−${e.points} punts`),
                tone: (e) => (e.won ? undefined : 'dolent'),
              },
              { label: 'Rivals', value: (e) => (e.won && e.rivals > 0 ? `+${e.rivals}` : '—'), tone: (e) => (e.won && e.rivals > 0 ? 'bo' : undefined) },
            ]}
            label={(e) =>
              e.won
                ? `Guanyada en ${e.moves} ${e.moves === 1 ? 'jugada' : 'jugades'}${e.rivals > 0 ? `; rivals amb ${e.rivals} punts` : ''}`
                : `Perduda amb ${e.points} punts a la mà`
            }
            onRetry={onRetry}
          />
          <RankingInfo>
            Guanya qui acaba amb menys jugades; si empaten, qui deixa més punts a la mà dels rivals (en verd). Després
            van les derrotes, per menys punts a la mà. <RankingNote meta={meta} />
          </RankingInfo>
        </>
      ) : tab === 'setmana' || tab === 'mes' ? (
        <>
          {periodMeta && <p className="rk-periode">{periodTitle(periodMeta.kind, periodMeta.from, periodMeta.to)}</p>}
          {record?.kind === 'periode' && record.record.kind === tab && <RecordBanner view={record} uid={uid} />}
          <RankingTable
            load={period}
            empty={
              tab === 'setmana'
                ? 'Encara no hi ha la classificació de la setmana: es fa cada matí amb els dies ja acabats.'
                : 'Encara no hi ha la classificació del mes: es fa cada matí amb els dies ja acabats.'
            }
            columns={[
              { label: 'Punts', value: (e) => String(e.points) },
              { label: 'Dies', value: (e) => String(e.days) },
            ]}
            label={(e) => `${e.points} punts en ${e.days} ${e.days === 1 ? 'dia' : 'dies'}, ${e.wins} ${e.wins === 1 ? 'victòria' : 'victòries'}`}
            onRetry={onRetry}
          />
          <RankingInfo>
            <PeriodNote meta={periodMeta} today={today} />
          </RankingInfo>
        </>
      ) : tab === 'ratxes' ? (
        <>
          {record?.kind === 'ratxa' && <RecordBanner view={record} uid={uid} />}
          <RankingTable
            load={streaks}
            empty="Encara no hi ha cap ratxa en marxa."
            columns={[{ label: 'Dies', value: (e) => `🔥 ${e.streak}` }]}
            label={(e) => `${e.streak} ${e.streak === 1 ? 'dia' : 'dies'} de ratxa`}
            onRetry={onRetry}
          />
          <RankingInfo>Partides del dia guanyades seguides. Si un dia no hi jugues o la perds, la ratxa torna a zero.</RankingInfo>
        </>
      ) : tab === 'remidoku' || tab === 'remidoku-ahir' ? (
        <RemidokuBoard
          key={tab}
          day={tab === 'remidoku' ? today : previousDay(today)}
          today={today}
          alias={alias}
          result={tab === 'remidoku' ? remidokuMine.today : remidokuMine.yesterday}
        />
      ) : tab === 'remiquatre' || tab === 'remiquatre-ahir' ? (
        <RemidokuBoard game="remiquatre"
          key={tab}
          day={tab === 'remiquatre' ? today : previousDay(today)}
          today={today}
          alias={alias}
          result={tab === 'remiquatre' ? remiquatreMine.today : remiquatreMine.yesterday}
        />
      ) : tab === 'remiponts' || tab === 'remiponts-ahir' ? (
        <RemidokuBoard game="remiponts"
          key={tab}
          day={tab === 'remiponts' ? today : previousDay(today)}
          today={today}
          alias={alias}
          result={tab === 'remiponts' ? remipontsMine.today : remipontsMine.yesterday}
        />
      ) : tab === 'remiglific' || tab === 'remiglific-ahir' ? (
        <RemiglificBoard
          key={tab}
          day={tab === 'remiglific' ? today : previousDay(today)}
          today={today}
          alias={alias}
          result={tab === 'remiglific' ? remiglificMine.today : remiglificMine.yesterday}
        />
      ) : tab === 'rcd-avui' || tab === 'rcd-ahir' || tab === 'rcd-setmana' ? (
        <RemicrackDiaBoard
          key={tab}
          period={tab === 'rcd-avui' ? 'avui' : tab === 'rcd-ahir' ? 'ahir' : 'setmana'}
          day={tab === 'rcd-ahir' ? previousDay(today) : today}
          today={today}
          result={tab === 'rcd-ahir' ? rcdMine.yesterday : rcdMine.today}
        />
      ) : tab === 'tretigis' ? (
        <>
          <RankingTable
            load={tretigis}
            empty="Encara no hi ha ningú al Tretigis. Juga-hi des de l’inici i posa el primer rècord!"
            columns={[{ label: 'Punts', value: (e) => e.best.toLocaleString('ca') }]}
            label={(e) => `${e.best} punts al Tretigis`}
            onRetry={onRetry}
          />
          <RankingInfo>
            🧩 La millor partida de cada jugador al Tretigis. Només canvia quan en fas una de millor. Per sortir a la
            classificació cal entrar amb Google.
          </RankingInfo>
        </>
      ) : tab === 'remicrack' ? (
        <>
          <RankingTable
            load={remicrack}
            empty="Encara no hi ha ningú al RemiCrack. Juga-hi des de l’inici i supera el primer nivell!"
            columns={[
              { label: 'Nivell', value: (e) => String(e.level) },
              { label: 'Estrelles', value: (e) => `★ ${e.stars}` },
            ]}
            label={(e) => `Nivell ${e.level} del RemiCrack, ${e.stars} ${e.stars === 1 ? 'estrella' : 'estrelles'}`}
            onRetry={onRetry}
          />
          <RankingInfo>
            💥 El nivell on és cada jugador al camí del RemiCrack; al mateix nivell, passa davant qui porta més
            estrelles. Per sortir a la classificació cal entrar amb Google.
          </RankingInfo>
        </>
      ) : (
        <>
          <RankingTable
            load={stars}
            empty="Encara no hi ha ningú amb estrelles. Mira una partida teva a la Remigi TV i fes-ne els jeroglífics!"
            columns={[
              { label: 'Estrelles', value: (e) => `⭐ ${e.stars}` },
              { label: 'Perfectes', value: (e) => String(e.perfect) },
            ]}
            label={(e) => `${e.stars} estrelles, ${e.perfect} jeroglífics perfectes, rècord de ratxa ${e.bestStreak}`}
            onRetry={onRetry}
          />
          <RankingInfo>
            ⭐ Les estrelles s’obtenen fent els jeroglífics que surten dins de la revisió de les teves partides a la
            Remigi TV: 3 si el resols sense pistes, 2 amb una pista i 1 amb les dues. Per sortir a la classificació cal
            entrar amb Google.
          </RankingInfo>
        </>
      )}

      {onAll && (
        <button type="button" className="secondary rk-totes" onClick={onAll}>
          <RankingIcon /> Totes les classificacions
          <ArrowIcon />
        </button>
      )}
    </section>
  );
}

interface ScreenProps {
  state: DailyState;
  today: string;
  playerName: string;
  rankingVersion: number;
  initialTab: RankingTab;
  onHome(): void;
}

/** La pantalla de les classificacions de tots els jocs, des dels enllaços «Classificació» de l'inici i dels jocs. */
export function ClassificacionsScreen({ state, today, playerName, rankingVersion, initialTab, onHome }: ScreenProps) {
  return (
    <section className="card pantalla-mode classificacions">
      <div className="franja-fitxes" aria-hidden="true" />
      <div className="row mode-cap">
        <h2>Classificacions</h2>
        <button type="button" className="secondary" onClick={onHome}>
          ← Inici
        </button>
      </div>
      <RankingBoard
        today={today}
        alias={playerName}
        mine={resultFor(state, today)}
        mineYesterday={resultFor(state, previousDay(today))}
        version={rankingVersion}
        initialTab={initialTab}
      />
    </section>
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
  if (meta.source === 'directe') return <>Classificació en directe.</>;
  return (
    <>
      {meta.final ? 'Classificació final' : `Actualitzada a les ${snapshotHourText(meta.updatedAt ?? 0)}`} · s’actualitza a les{' '}
      {hours} h; la de les {first} h tanca la del dia anterior.
      {meta.provisional && ' La teva posició és provisional fins a la propera actualització.'}
    </>
  );
}

/** Fins a quin dia compta el període, i com es fan els punts. */
function PeriodNote({ meta, today }: { meta: PeriodView['meta']; today: string }) {
  const until = !meta
    ? null
    : meta.final
      ? 'Classificació final'
      : meta.until === previousDay(today)
        ? 'Compta fins ahir'
        : `Compta fins al ${dayText(meta.until)}`;
  return (
    <>
      {until && `${until} · `}s’actualitza cada matí. Cada dia dona fins a 100 punts segons la posició (el primer, 100)
      i es sumen tots els dies; desempat: més victòries i, després, menys jugades.
    </>
  );
}

type RecordView = { kind: 'periode'; record: PeriodRecord } | { kind: 'ratxa'; record: StreakRecord };

/**
 * El rècord de tots els temps de la pestanya, a sobre de la llista: la
 * puntuació (o els dies de ratxa) més alta i tots els que l'han feta.
 */
function RecordBanner({ view, uid }: { view: RecordView; uid: string | null }) {
  const title = view.kind === 'ratxa' ? 'Rècord de ratxa' : view.record.kind === 'setmana' ? 'Rècord setmanal' : 'Rècord mensual';
  const value = view.kind === 'ratxa' ? `🔥 ${view.record.days} ${view.record.days === 1 ? 'dia' : 'dies'}` : `${view.record.points} punts`;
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
    <div className="rk-record" role="note" aria-label={`${title}: ${value}`}>
      <div className="rk-record-cap">
        <span>🏆 {title}</span>
        <strong>{value}</strong>
      </div>
      <ul>
        {holders.map((h) => (
          <li key={h.key} className={h.you ? 'jo' : undefined}>
            {h.alias}
            {h.you && <span className="rk-tu">Tu</span>}
            {h.detail && <span className="muted small"> · {h.detail}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
