import { createContext, useContext } from 'react';
import { ArrowIcon, CheckIcon, RankingIcon } from '../components/icons';
import type { ChallengeStatus } from '../state/todayChallenges';
import type { ResultSection } from '../components/ResultWindow';
import './RemidokuBanner.css';

export const reptes = {
  doku: ['RemiDoku', 'Completa el tauler'],
  glific: ['RemiGlífic', 'Troba la parella'],
  quatre: ['RemiQuatre', 'Quatre colors, sense repetir'],
  ponts: ['RemiPonts', 'Connecta les fitxes'],
  codi: ['RemiCodi', 'Endevina el codi'],
  stairs: ['RemiGraons', 'Troba les arribades'],
  togans: ['Togans', 'Baixa del 6 a l’1'],
  salts: ['RemiSalts', 'Salta i buida el tauler'],
  colles: ['RemiColles', 'Cap fitxa sola'],
  piles: ['RemiPiles', 'Endreça les fitxes'],
  vent: ['RemiVent', 'Empeny les fitxes'],
  pinya: ['RemiPinya', 'Desfulla la pinya'],
  sardana: ['RemiSardana', 'Buida la rotllana'],
  truita: ['RemiTruita', 'Gira i buida la paella'],
  eruga: ['RemiEruga', 'Menja’t les fitxes'],
  moll: ['RemiMoll', 'Carrega els vaixells'],
  hort: ['RemiHort', 'Sembra i cull'],
  plec: ['RemiPlec', 'Plega el full'],
  sospita: ['RemiSospita', 'Troba la suma falsa'],
  crack: ['RemiCrack del dia', 'Encadena línies'],
} as const;
type Mode = keyof typeof reptes;

function Miniatura({ mode }: { mode: Mode }) {
  if (mode === 'togans') {
    return <span className="repte-art" aria-hidden="true">
      {[5, 6, 6, 5, 4, 3, 3, 4].map((n, i) => <span key={i}
        className={'repte-fitxa tile-' + (i % 4 < 2 ? 'blue' : 'orange')}
        data-fixed={n === 6 ? '' : undefined}>{n}</span>)}
    </span>;
  }
  if (mode === 'salts') {
    return <span className="repte-art" aria-hidden="true">
      <span className="repte-fitxa tile-blue">3</span><i />
      <span className="repte-fitxa tile-blue">4</span>
      <i /><i />
      <span className="repte-fitxa tile-red">4</span>
    </span>;
  }
  if (mode === 'colles') {
    return <span className="repte-art" aria-hidden="true">
      {(['blue', 'red', 'orange'] as const).map(color => <span key={color} className={'repte-fitxa tile-' + color}>3</span>)}
      {[4, 5, 6].map(n => <span key={n} className="repte-fitxa tile-black">{n}</span>)}
    </span>;
  }
  if (mode === 'piles') {
    return <span className="repte-art" aria-hidden="true">
      {([['orange', 'red', 'blue'], ['black', 'black'], ['black']] as const).map((pile, i) => <span key={i} className="repte-pila">
        {pile.map((color, n) => <span key={n} className={'repte-fitxa tile-' + color}>{i ? 7 - i - n : 7}</span>)}
      </span>)}
    </span>;
  }
  if (mode === 'pinya') {
    return <span className="repte-art" aria-hidden="true">
      {([['black', 'red'], ['orange', 'blue', 'red'], ['black', 'orange']] as const).map((row, i) => <span key={i} className="repte-escames">
        {row.map((color, n) => <span key={n} className={'repte-fitxa tile-' + color}>{[[8, 5], [6, 4, 6], [6, 2]][i][n]}</span>)}
      </span>)}
    </span>;
  }
  if (mode === 'sardana') {
    // Deu fitxes en rotllana, en el sentit del rellotge.
    return <span className="repte-art" aria-hidden="true">
      {([[9, 'blue'], [4, 'red'], [5, 'red'], [6, 'red'], [1, 'black'], [2, 'blue'], [2, 'orange'], [2, 'black'], [8, 'orange'], [3, 'blue']] as const).map(([n, color], i) =>
        <span key={i} className={'repte-fitxa tile-' + color}>{n}</span>)}
    </span>;
  }
  if (mode === 'plec') {
    // Un full a mig plegar: el 7 de la dreta cau damunt dels altres dos.
    return <span className="repte-art" aria-hidden="true">
      <i /><i />
      {(['blue', 'red', 'black'] as const).map(color => <span key={color} className={'repte-fitxa tile-' + color}>7</span>)}
      <svg viewBox="0 0 240 190"><path d="M206 28Q150-22 78 26m6-26-8 27 28 3" /></svg>
    </span>;
  }
  if (mode === 'hort') {
    // Un solc que se sembra: la fitxa de dalt va al solc on ja n'hi ha dues com ella.
    return <span className="repte-art" aria-hidden="true">
      <i /><i /><i />
      {([['black', 2], ['blue', 6], ['red', 6], ['orange', 6]] as const).map(([color, n]) => <span key={color} className={'repte-fitxa tile-' + color}>{n}</span>)}
      <svg viewBox="0 0 240 190"><path d="M50 34Q118-26 188 34m-22-8 22 10 4-24" /></svg>
    </span>;
  }
  if (mode === 'moll') {
    // Un vaixell amb dues fitxes i la que li falta, encara al moll.
    return <span className="repte-art" aria-hidden="true">
      {(['blue', 'orange', 'black'] as const).map(color => <span key={color} className={'repte-fitxa tile-' + color}>7</span>)}
      <svg viewBox="0 0 160 60"><path d="M4 8h152q-4 34-22 44H26Q8 42 4 8z" /><path d="M10 20h140" /><circle cx="54" cy="36" r="6" /><circle cx="80" cy="36" r="6" /><circle cx="106" cy="36" r="6" /></svg>
      <i />
    </span>;
  }
  if (mode === 'eruga') {
    // L'eruga amb dues fitxes al cos, a punt de menjar-se la tercera.
    return <span className="repte-art" aria-hidden="true">
      <i /><i />
      {[3, 4, 5].map(n => <span key={n} className="repte-fitxa tile-red">{n}</span>)}
      <svg viewBox="0 0 100 100"><path d="M38 24Q34 6 22 5M62 24Q66 6 78 5" /><circle cx="50" cy="54" r="38" /><circle cx="42" cy="46" r="9" /><circle cx="68" cy="46" r="9" /></svg>
    </span>;
  }
  if (mode === 'truita') {
    // La pala, sota les dues de dalt d'una pila.
    return <span className="repte-art" aria-hidden="true">
      {([[6, 'red'], [2, 'blue'], [5, 'red'], [4, 'red']] as const).map(([n, color]) => <span key={n} className={'repte-fitxa tile-' + color}>{n}</span>)}
      <i /><i />
    </span>;
  }
  if (mode === 'vent') {
    return <span className="repte-art" aria-hidden="true">
      {[3, 4, 5].map(n => <span key={n} className="repte-ratxa"><i /><span className="repte-fitxa tile-red">{n}</span><i /></span>)}
    </span>;
  }
  if (mode === 'stairs') {
    return <span className="repte-art" aria-hidden="true">
      {['1','2','3','4','?'].map(n => <span key={n} className="repte-fitxa tile-blue">{n}</span>)}
    </span>;
  }
  if (mode === 'sospita') {
    return <span className="repte-art" aria-hidden="true">
      <span className="repte-fitxa tile-red">1</span>
      <span className="repte-suma">4</span>
      <span className="repte-fitxa tile-blue">3</span>
    </span>;
  }
  if (mode === 'ponts') {
    return <span className="repte-art" aria-hidden="true">
      <span className="repte-fitxa tile-blue">2</span>
      <span className="repte-fitxa tile-red">2</span>
      <span className="repte-fitxa tile-black">4</span>
      <span className="repte-fitxa tile-red">4</span>
    </span>;
  }
  if (mode === 'quatre') {
    // Una partida real a mig fer. Les tres pistes tenen un marc blanc.
    const tiles = [0, 5, -1, 15, -1, 3, 12, 9, 11, 14, 1, -1, 13, -1, 7, 2];
    return (
      <span className="repte-art" aria-hidden="true">
        {tiles.map((id, i) => id < 0 ? <span key={i} className="repte-buit" /> :
          <span key={i} className={`repte-fitxa tile-${['blue', 'red', 'orange', 'black'][id >> 2]}`}
            data-fixed={[0, 7, 9].includes(i) ? '' : undefined}>{id % 4 + 1}</span>)}
      </span>
    );
  }
  const values = {
    codi: ['1', '2', '3', '1'],
    doku: ['1', '2', '3', '1', '2', '3', '1', '2', '3'],
    glific: ['7', '?', '7'],
    crack: ['1', '2', '1', '3', '3', '3', '2', '1', '2'],
  }[mode];
  const colors = {
    codi: ['red', 'blue', 'orange', 'black'],
    doku: ['blue', 'blue', 'blue', 'red', 'red', 'red', 'orange', 'orange', 'orange'],
    glific: ['blue', 'black', 'red'],
    crack: ['black', 'orange', 'blue', 'red', 'blue', 'orange', 'blue', 'red', 'black'],
  }[mode];
  return (
    <span className="repte-art" aria-hidden="true">
      {mode === 'codi' && values.map((_, i) => <span key={i} className="repte-secret">?</span>)}
      {values.map((n, i) => (
        <span key={i} className={`repte-fitxa tile-${colors[i]}`}
          data-trio={mode === 'crack' && i >= 3 && i <= 5 ? '' : undefined}>{n}</span>
      ))}
    </span>
  );
}

interface BannerProps {
  mode: Mode;
  onPlay(): void;
  onRanking?(): void;
  progress: ChallengeStatus;
  detail?: string;
  status?: string;
}

export function RepteBanner({ mode, onPlay, onRanking, progress, detail, status }: BannerProps) {
  const action = progress === 'done' ? 'Resultat' : progress === 'started' ? 'Continua' : 'Juga';
  const [name, hint] = reptes[mode];
  const label = mode === 'doku' ? 'RemiDoku del dia' : name;
  return (
    <div className={`repte-card repte-${mode}${mode === 'doku' ? ' rd-banner' : ''}`} title={status} data-progress={progress}>
      <strong>{name}</strong>
      <span className="repte-detall">{detail ?? hint}</span>
      <Miniatura mode={mode} />
      <div className="repte-peu">
        {onRanking && (
          <button type="button" className="repte-ranking" aria-label="Classificació del RemiDoku" onClick={onRanking}>
            <RankingIcon />
          </button>
        )}
        <button type="button" className="repte-juga" aria-label={label} aria-description={[action, detail ?? hint].join(' · ')} onClick={onPlay}>
          <span>{progress === 'done' ? <CheckIcon /> : null}{action}{progress !== 'done' && <ArrowIcon />}</span>
        </button>
      </div>
    </div>
  );
}

// La continuació depèn del resultat visible, també si s'ha entrat per un enllaç o pel dau.
type Destination = 'remidoku' | 'remiquatre' | 'remiglific' | 'remicolles';
const nextChallenge: Partial<Record<ResultSection, { view: Destination; mode: Mode }>> = {
  dia: { view: 'remidoku', mode: 'doku' },
  remidoku: { view: 'remiquatre', mode: 'quatre' },
  remiquatre: { view: 'remiglific', mode: 'glific' },
  remiglific: { view: 'remicolles', mode: 'colles' },
};

export const ChallengeNavigation = createContext<((view: Destination) => void) | null>(null);

export function NextChallengeBanner({ section }: { section: ResultSection }) {
  const navigate = useContext(ChallengeNavigation);
  const next = nextChallenge[section];
  if (!next || !navigate) return null;
  return (
    <button type="button" className={`repte-seguent repte-${next.mode}`} onClick={() => navigate(next.view)}>
      <span className="repte-mini"><Miniatura mode={next.mode} /></span>
      <span className="repte-nom">
        <small>Següent repte</small>
        <strong>{reptes[next.mode][0]}</strong>
      </span>
      <span className="repte-fletxa" aria-hidden="true"><ArrowIcon /></span>
    </button>
  );
}
