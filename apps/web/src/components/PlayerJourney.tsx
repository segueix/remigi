import { useMemo, useState } from 'react';
import { RemigraonsIcon, TogansIcon, RemisaltsIcon, RemicollesIcon, RemipilesIcon, RemiventIcon, RemipinyaIcon, RemisardanaIcon, RemitruitaIcon, RemierugaIcon, RemimollIcon, RemihortIcon, RemiplecIcon, RemicodiIcon, RemisospitaIcon, BurstIcon, ChallengeIcon, DailyIcon, FallingIcon, FlameIcon, LeagueIcon, RankingIcon, RemiquatreIcon, RemipontsIcon, RemidokuIcon, RemiglificIcon, StatsIcon } from './icons';
import { metals, periodActivity, recentComparison, SEASON_GOAL } from '../state/playerProgress';
import { numberText, playerReport, readGames, type Journey, type GameSummary } from '../state/playerReport';
import './PlayerJourney.css';

type Report = ReturnType<typeof playerReport>;
const shortDate = new Intl.DateTimeFormat('ca-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat('ca-ES', { dateStyle: 'long', timeZone: 'UTC' });

export function PlayerJourney(props: Journey) {
  const games = useMemo(() => readGames(props.today), [props.today]);
  const { activity, awards, summaries } = playerReport(props, games);
  const { count, level, medals, closest } = awards;
  return (
    <div className="journey">
      <section className="journey-level" aria-label="Nivell global">
        <div className="journey-seal" aria-hidden="true">{level}</div>
        <div>
          <h3>Nivell global {level}</h3>
          <span>{count} de {medals.length * 3} medalles</span>
          <progress aria-label="Progrés fins al nivell següent" max={3} value={closest ? count % 3 : 3} />
          <small>{!closest ? 'Has aconseguit totes les medalles!' :
            (count % 3 === 2 ? 'Et falta una medalla' : 'Et falten ' + (3 - count % 3) + ' medalles') + ' per al nivell ' + (level + 1)}</small>
        </div>
      </section>
      <details className="journey-medals">
        <summary><RankingIcon />Medalles i insígnies
          {activity.badges.length > 0 && <span className="journey-earned" aria-label="Insígnies de temporada">★ {activity.badges.length}</span>}
        </summary>
        <p>Cada tres medalles puges un nivell global. La dificultat dels rivals depèn només de la teva habilitat al Remigi.</p>
        <div className="journey-goals">
          {medals.map(m => (
            <div key={m.game}>
              <strong>{m.game}</strong>
              <span>{m.metric} · {numberText(m.value)}</span>
              <div className="journey-coins">
                {metals.map((metal, i) => (
                  <span key={metal} data-earned={i < m.earned} title={metal + ' · ' + numberText(m.targets[i])}>
                    <b>{i < m.earned ? '✓ ' : ''}{metal}</b> {numberText(m.targets[i])}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        <h4>Insígnies de temporada</h4>
        <p>Acaba almenys un repte diari en {SEASON_GOAL} dies diferents de la mateixa estació.</p>
        <strong>{activity.current} · {Math.min(activity.seasonDays, SEASON_GOAL)} de {SEASON_GOAL} dies</strong>
        <div className="journey-pins">{activity.badges.map(b => <span key={b}>★ {b}</span>)}</div>
      </details>
      {closest && <div className="journey-next">
        <small>Propera medalla · {metals[closest.earned]}</small>
        <strong>{closest.game}</strong>
        <span>{closest.metric} · {numberText(closest.value)} de {numberText(closest.target)}</span>
      </div>}
      <Activity today={props.today} activity={activity} />
      <Games summaries={summaries} />
      <p className="muted small">El resum es calcula amb les dades disponibles en aquest aparell. Els entrenaments i l’arxiu no compten per als reptes diaris.</p>
    </div>
  );
}

function Activity({ today, activity }: { today: string; activity: Report['activity'] }) {
  const [length, setLength] = useState(7);
  const [selected, setSelected] = useState(today);
  const { period, total, previous } = periodActivity(activity.days, today, length);
  const results = activity.days.get(selected) ?? [];
  const firstDay = new Date(period[0].day);
  return (
    <section className="journey-activity" aria-label="Activitat dels reptes diaris">
      <div className="journey-top">
        <h3>Reptes diaris</h3>
        <div className="segmentat" role="group" aria-label="Període">
          {[7, 28].map(n => <button key={n} type="button" aria-pressed={n === length}
            onClick={() => { setLength(n); setSelected(today); }}>{n} dies</button>)}
        </div>
      </div>
      <div className="journey-figures">
        <span><b>{activity.total}</b>Acabats</span>
        <span><b>{activity.streak}</b>Dies seguits</span>
        <span><b>{activity.best}</b>Millor ratxa</span>
        <span><b>{activity.full}</b>Dies amb 5/5</span>
      </div>
      <p><strong>{total} de {length * 5}</strong> els últims {length} dies · {previous} els {length} anteriors</p>
      <p className="muted journey-range">{shortDate.format(firstDay)} – {shortDate.format(new Date(today))}</p>
      <div className="journey-days">
        {period.map(({ day, results }) => (
          <button key={day} type="button" data-count={results.length} aria-pressed={day === selected}
            aria-label={longDate.format(new Date(day)) + ' · ' + results.length + ' de 5 reptes acabats'}
            onClick={() => setSelected(day)}>
            <span>{Number(day.slice(-2))}</span>
            <i aria-hidden="true">{Array.from({ length: 5 }, (_, i) => <b data-on={i < results.length} key={i} />)}</i>
          </button>
        ))}
      </div>
      <div className="journey-day" aria-live="polite">
        <strong>{selected === today ? 'Avui' : shortDate.format(new Date(selected))} · {results.length} de 5</strong>
        {results.length ? results.map(row => <span key={row}>{row}</span>) :
          <span>{selected === today ? 'Encara no has acabat cap repte avui.' : 'Sense resultats desats aquest dia.'}</span>}
      </div>
    </section>
  );
}

export function Comparison({ label, values }: { label: string; values: number[] }) {
  const comparison = recentComparison(values);
  if (!comparison) return null;
  const { now, before } = comparison;
  return <p className="journey-comparison"><StatsIcon /> <span>{label} · Mitjana de les últimes 5 <strong>{numberText(now)}</strong>
    {before !== null && <> · 5 anteriors <strong>{numberText(before)}</strong></>}</span></p>;
}

// La partida més recent és a la dreta. El cursor es pot moure amb el dit o amb les fletxes.
function Trend({ label, values, lower, notes }: NonNullable<GameSummary['trend']>) {
  const [offset, setOffset] = useState(0);
  const recent = values.slice(0, 14).reverse();
  if (!recent.length) return <p className="muted">Encara no hi ha dades per mostrar l’evolució.</p>;
  const last = recent.length - 1;
  const index = Math.max(0, last - offset);
  const low = Math.min(...recent), high = Math.max(...recent);
  const points = recent.map((value, i) => ({
    x: last ? 8 + 284 * i / last : 150,
    y: high === low ? 39 : 69 - 60 * (value - low) / (high - low),
  }));
  const value = numberText(Math.round(recent[index] * 10) / 10);
  return (
    <figure className="journey-trend">
      <figcaption>{label} <strong>{value}</strong></figcaption>
      <div className="journey-plot">
        <svg viewBox="0 0 300 78" role="img" aria-label={label + ' · ' + recent.map(v => numberText(Math.round(v * 10) / 10)).join(' → ')}>
          <path d="M8 9H292 M8 39H292 M8 69H292" stroke="var(--line)" strokeDasharray="3 4" />
          <polyline points={points.map(p => p.x + ',' + p.y).join(' ')} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
          {points.map(({ x, y }, i) => <circle key={i} cx={x} cy={y} r={i === index ? 5 : 3}
            fill={i === index ? 'var(--text)' : 'currentColor'} stroke="var(--wash)" />)}
        </svg>
        {last > 0 && <input type="range" min={0} max={last} value={index} aria-label={'Partida · ' + label}
          aria-valuetext={(index + 1) + ' de ' + recent.length + ' · ' + value}
          onChange={event => setOffset(last - Number(event.target.value))} />}
      </div>
      <small>{notes?.[last - index] ?? ('Partida ' + (index + 1) + ' de ' + recent.length)}</small>
      <small>{last ? 'Últimes ' + recent.length + ' partides · ' + (lower ? 'Menys és millor' : 'Més és millor') :
        'Amb un segon resultat veuràs la corba.'}</small>
    </figure>
  );
}

const icons: Record<string, typeof DailyIcon> = {
  'Partida del dia': DailyIcon, RemiDoku: RemidokuIcon, RemiQuatre: RemiquatreIcon, 'RemiGlífic': RemiglificIcon,
  RemiColles: RemicollesIcon, RemiPonts: RemipontsIcon, 'RemiCrack del dia': BurstIcon, RemiCodi: RemicodiIcon,
  RemiSospita: RemisospitaIcon, RemiGraons: RemigraonsIcon, Togans: TogansIcon, RemiSalts: RemisaltsIcon,
  RemiPiles: RemipilesIcon, RemiVent: RemiventIcon, RemiPinya: RemipinyaIcon, RemiSardana: RemisardanaIcon, RemiTruita: RemitruitaIcon, RemiEruga: RemierugaIcon, RemiMoll: RemimollIcon, RemiHort: RemihortIcon, RemiPlec: RemiplecIcon, 'RemiCrack Aventura': FlameIcon, Tretigis: FallingIcon, Repte: ChallengeIcon, Lliga: LeagueIcon,
};

function Games({ summaries }: Pick<Report, 'summaries'>) {
  return (
    <section className="journey-games">
      <h3>Progrés per joc</h3>
      {summaries.map(({ name, highlight, details, trend }) => {
        // «RemiDoku · nivells» porta la icona del RemiDoku.
        const Icon = icons[name.split(' · ')[0]] ?? StatsIcon;
        return (
          <details key={name}>
            <summary><Icon /><strong>{name}</strong><span>{highlight}</span></summary>
            <dl>{details.map(([title, value]) => <div key={title}><dt>{title}</dt><dd>{value}</dd></div>)}</dl>
            {trend && <><Trend {...trend} /><Comparison {...trend} /></>}
          </details>
        );
      })}
    </section>
  );
}
