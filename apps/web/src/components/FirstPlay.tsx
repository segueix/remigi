import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { CheckIcon } from './icons';
import { joins } from '../remiponts/game';
import './FirstPlay.css';

const rules = {
  remidoku: {
    title: 'RemiDoku', tiles: [0, 1, 2],
    goal: 'Col·loca totes les fitxes del faristol.',
    lines: ['Cada tira de tres o quatre caselles forma un grup de números iguals de colors diferents o una escala del mateix color.',
      'Les escales creixen cap a la dreta o cap avall. Als encreuaments, la fitxa ha de servir per a totes dues tires.',
      'Respecta les pistes. Toca una fitxa i el seu destí o arrossega-la.'],
  },
  remicodi: {
    title: 'RemiCodi', tiles: [0, 5, 10, 12],
    goal: 'Endevina les quatre fitxes amagades i en quin ordre estan.',
    lines: ['Tria quatre fitxes del faristol i confirma la jugada. Tens vuit intents.',
      'El marc verd indica que la fitxa és al seu lloc. El blau vol dir que hi és però va en una altra posició. El vermell la descarta.',
      'Conserva les verdes i canvia de lloc les blaves. Quan en coneguis tres, en pots apartar una per provar dues fitxes noves.'],
  },
  remigraons: {
    title: 'RemiGraons', tiles: [0, 1, 2, 3, 4],
    goal: 'Omple el tauler amb una escala de cada color. Dedueix on acaba cadascuna.',
    lines: ['En un tauler de 5 × 5 vas de l’1 al 5. En els més grans arribes al 6 o al 7. El marc blanc indica les fitxes fixes.',
      'Toca un 1 i arrossega el dit o toca les caselles una a una. Pots girar, sense diagonals ni encreuaments. Si veus el final de l’escala, també pots començar per allà i baixar.',
      'Els interrogants indiquen les arribades ocultes. Amb «Prova» pots assajar un camí i després conservar-lo o descartar-lo.'],
  },
  togans: {
    title: 'Togans', tiles: [5, 6, 6, 5, 4, 3, 3, 4, 1, 2, 2, 1],
    goal: 'Omple les 36 caselles amb sis camins de colors, cadascun del 6 a l’1.',
    lines: ['Els sisos amb marc blanc són fixos. Toca’n un i arrossega el dit o toca les caselles una a una. Els números baixen d’un en un.',
      'Avança en horitzontal o vertical. Pots girar, però els camins no es poden creuar ni compartir caselles.',
      'Si dubtes entre dos camins, prem «Prova». Després podràs conservar la jugada o descartar-la.'],
  },
  remisalts: {
    title: 'RemiSalts', tiles: [0, 1, 5, 6],
    goal: 'Salta de fitxa en fitxa fins que només en quedi una.',
    lines: ['Surts de la fitxa amb la corona. Salta en horitzontal o vertical a la primera fitxa que trobis en aquella direcció.',
      'Has de saltar a una fitxa amb el mateix número o al número anterior o següent del mateix color. A l’exemple, 1 i 2 blaus, 2 vermell i 3 vermell.',
      'La fitxa que deixes desapareix i obre camí. Si et quedes sense salts, desfés i prova un altre ordre.'],
  },
  remicolles: {
    title: 'RemiColles', tiles: [2, 6, 10],
    goal: 'Reparteix totes les fitxes en grups i escales. No se’n pot quedar cap de sola.',
    lines: ['Ressegueix amb el dit tres fitxes o més que es toquin en horitzontal o vertical. Pots girar.',
      'Una colla és un grup del mateix número en colors diferents, com a l’exemple, o una escala del mateix color resseguida per ordre.',
      'Hi ha una única manera de repartir-les totes. Si et sobren fitxes, toca una colla per desfer-la. A la classificació compten les pistes i, després, el temps.'],
  },
  remipiles: {
    title: 'RemiPiles', tiles: [2, 6, 10, 14],
    goal: 'Endreça les fitxes fins que cada pila sigui un grup o una escala.',
    lines: ['Només pots moure la fitxa de dalt de cada pila. Toca-la i toca on la vols deixar, o arrossega-la.',
      'Deixa-la en un lloc buit o damunt d’una fitxa amb el mateix número, o amb l’anterior o la següent del mateix color. A cada pila n’hi caben quatre.',
      'Un grup té el mateix número en colors diferents, com a l’exemple. Una escala va per ordre, pujant o baixant. Procura guardar un lloc buit.'],
  },
  remivent: {
    title: 'RemiVent', tiles: [4, 5, 6],
    goal: 'Fes bufar el vent fins que no quedi cap fitxa al tauler.',
    lines: ['Llisca el dit pel tauler o toca una fletxa. El vent empeny totes les fitxes alhora fins que topen amb la vora, una pedra o una altra fitxa.',
      'Quan tres fitxes o més queden de costat en línia recta i fan un grup o una escala, marxen. Un grup té el mateix número en colors diferents. L’escala, com la de l’exemple, és d’un sol color.',
      'No facis marxar una fitxa que et faci falta després. Si en sobra alguna, desfés i prova un altre vent.'],
  },
  remipinya: {
    title: 'RemiPinya', tiles: [1, 5, 9],
    goal: 'Desfulla la pinya fitxa a fitxa fins que no en quedi cap.',
    lines: ['Toca una fitxa que no en tingui cap a sobre. Les que pots agafar es veuen il·luminades.',
      'La fitxa va al faristol. Quan n’hi ha tres o més que fan un grup, com a l’exemple, o una escala del mateix color, marxen soles. No cal que estiguin de costat.',
      'El faristol té pocs llocs. Si s’omple, desfés i prova un altre ordre.'],
  },
  remisardana: {
    title: 'RemiSardana', tiles: [5, 6, 7],
    goal: 'Treu fitxes de la rotllana fins que no en quedi cap.',
    lines: ['Ressegueix tres fitxes o més de costat, o toca la primera i l’última. Han de fer una escala d’un color, com a l’exemple, o un grup del mateix número.',
      'Quan marxen, la rotllana es tanca i les fitxes del costat es donen la mà. Així surten grups i escales nous.',
      'L’ordre ho és tot. Si et quedes sense combinacions, desfés i prova un altre ordre.'],
  },
  remiplec: {
    title: 'RemiPlec', tiles: [2, 6, 8, 9],
    goal: 'Plega el full fins que quedi en blanc.',
    lines: ['Toca una ratlla per plegar. La part petita gira i cau damunt de l’altra.',
      'Les fitxes que es troben a la mateixa casella han de ser del mateix número o del mateix color. Si no, per allà no es pot plegar.',
      'Quan fan un grup o una escala, marxen. Mantén el dit sobre una ratlla per veure com quedaria.'],
  },
  remihort: {
    title: 'RemiHort', tiles: [12, 1, 5, 9],
    goal: 'Cull totes les fitxes de l’hort fent grups i escales.',
    lines: ['Toca un solc per sembrar-lo. A cada solc de la dreta hi cau una fitxa, començant per la de baix.',
      'Quan totes les fitxes d’un solc fan un grup o una escala, les culls. No n’hi pot haver cap de més.',
      'Les fitxes no tornen mai cap a l’esquerra. Mantén el dit sobre un solc per veure on cauran.'],
  },
  remimoll: {
    title: 'RemiMoll', tiles: [6, 14, 2],
    goal: 'Omple cada vaixell amb un grup o una escala fins que no quedi cap fitxa.',
    lines: ['Les fitxes arriben per ordre. Toca un vaixell per carregar-hi la primera, o toca el moll per guardar-la.',
      'Els vaixells són de tres o de quatre places. Quan un és ple, salpa i n’arriba un altre.',
      'Una fitxa carregada ja no es pot baixar i al moll n’hi caben poques. Mira quines vindran.'],
  },
  remieruga: {
    title: 'RemiEruga', tiles: [6, 5, 4],
    goal: 'L’eruga ha de menjar i pair totes les fitxes per ser papallona.',
    lines: ['Toca una fitxa perquè l’eruga hi vagi, o arrossega-la pel camí que vulguis. Cada fitxa li queda just darrere el cap.',
      'Quan les tres últimes fan una escala d’un color, com a l’exemple, o un grup del mateix número, les paeix i s’escurça.',
      'No pot passar pels bolets ni per sobre d’ella mateixa. Pensa l’ordre i deixa’t lloc per girar.'],
  },
  remitruita: {
    title: 'RemiTruita', tiles: [7, 0, 6, 5],
    goal: 'Gira la truita fins que no quedi cap fitxa a la paella.',
    lines: ['Toca una fitxa per posar-hi la pala a sota. Aquella i totes les de sobre queden capgirades.',
      'Quan hi ha tres fitxes o més de seguides que fan una escala d’un color, com a l’exemple, o un grup del mateix número, marxen cap al plat.',
      'Tens els girs comptats. Abans de girar, mira quina fitxa quedarà a dalt.'],
  },
  remisospita: {
    title: 'RemiSospita', tiles: [0, 1, 2, 3],
    goal: 'Completa el tauler i descobreix quina de les sis sumes és falsa.',
    lines: ['Posa els números de l’1 al 4 una sola vegada per fila, per columna i per color. La fitxa amb el diamant és fixa.',
      'Cada suma correspon a les dues caselles que toca. Si hi poses un 1 i un 3, la suma correcta és 4.',
      'Amb «Prova una hipòtesi» pots fer un assaig. Per acabar, toca la suma falsa per ratllar-la.'],
  },
  remiquatre: {
    title: 'RemiQuatre', tiles: [0, 6, 9, 15],
    goal: 'Omple el tauler sense repetir cap color ni cap número a la mateixa fila o columna.',
    lines: ['Les tres fitxes amb marc blanc són fixes. Utilitza una sola vegada cadascuna de les altres tretze.',
      'Tria una fitxa i toca una casella. Amb dos tocs la tornes al faristol.',
      'Hi ha dues solucions vàlides. Prem «Comprova» per saber si encara hi ha sortida.'],
  },
  remiponts: {
    title: 'RemiPonts', tiles: [1, 5, 7, 14],
    goal: 'Omple les 16 caselles. Les fitxes amb marc blanc són fixes.',
    lines: ['Amb pont, les fitxes comparteixen número o color. Al primer pont coincideix el número 2. Al segon, el 2 i el 4 són vermells. No cal que siguin consecutius.',
      'Sense pont, el color i el número han de ser diferents, com en el 4 vermell i el 3 negre. Les diagonals no compten.',
      'Toca o arrossega una fitxa. Amb «Prova» pots assajar una idea i després conservar-la o descartar-la.'],
  },
  remiglific: {
    title: 'RemiGlífic', tiles: [2, 6, 10],
    goal: 'Troba quines dues fitxes del faristol encaixen al tauler.',
    lines: ['Reorganitza la taula per formar grups del mateix número en colors diferents o escales ascendents del mateix color.',
      'Cada combinació ha de tenir almenys tres fitxes. Només pots tornar al faristol les fitxes que acabes de baixar.',
      'Quan hagis afegit dues fitxes i totes les combinacions siguin vàlides, prem «Confirma».'],
  },
  remicrackdia: {
    title: 'RemiCrack del dia', tiles: [1, 5, 9],
    goal: 'Fes combinacions i suma punts abans d’esgotar les 15 jugades.',
    lines: ['Intercanvia dues fitxes veïnes o substitueix-ne una per una del faristol.',
      'Forma una escala del mateix color o ajunta tres o quatre números iguals de colors diferents. Desapareix tota la fila o columna.',
      'Encadena combinacions per multiplicar els punts. Cada nivell del mapa té un objectiu. El repte del dia només es pot jugar un cop.'],
  },
  remicrack: {
    title: 'RemiCrack', tiles: [4, 5, 6],
    goal: 'Tria un nivell del mapa i supera’n l’objectiu abans d’esgotar les jugades.',
    lines: ['Toca dues fitxes veïnes o llisca’n una per intercanviar-les.',
      'Alinea tres números iguals de colors diferents o tres números seguits del mateix color.',
      'Les fitxes que cauen poden crear noves combinacions. Aprofita les cadenes i les ajudes.'],
  },
  tretigis: {
    title: 'Tretigis', tiles: [0, 4, 8],
    goal: 'Evita que les fitxes arribin a dalt de tot.',
    lines: ['Mou la fitxa que cau cap als costats. Per deixar-la anar, toca ▼ o prem la barra espaiadora.',
      'Forma trios del mateix número de tres colors diferents o escales del mateix color per eliminar línies.',
      'També pots intercanviar dues fitxes veïnes que ja han caigut. Toca-les una rere l’altra.'],
  },
};

type Game = keyof typeof rules;
export function TileExample({ game }: { game: Game }) {
  const { tiles } = rules[game];
  if (game === 'togans') return <div className="first-tiles togans-example" aria-hidden="true">
    {tiles.map((n, i) => <span key={i} data-color={i % 4 < 2 ? 0 : 2}
      data-fixed={n === 6 ? '' : undefined}>{n}</span>)}
  </div>;
  if (game === 'remigraons') return <div className="first-tiles stairs-example" aria-hidden="true">
    {tiles.map(t => <span key={t}>{t + 1}</span>)}
  </div>;
  if (game === 'remiplec') return <div className="first-tiles plec-example" aria-hidden="true">
    <i />
    {tiles.map(t => <span key={t} data-color={t >> 2}>{1 + t % 4}</span>)}
    <svg viewBox="0 0 220 150"><path className="plec-line" d="M110 36v112" /><path d="M184 32Q112-20 40 30m2-20-4 21 21 2" /></svg>
  </div>;
  if (game === 'remihort') return <div className="first-tiles hort-example" aria-hidden="true">
    <i /><i /><i />
    {tiles.map(t => <span key={t} data-color={t >> 2}>{1 + t % 4}</span>)}
    <svg viewBox="0 0 220 150"><path d="M58 118h26m-9-8 10 8-10 8M44 40Q108-14 172 32m-19-8 20 9 2-21" /></svg>
  </div>;
  if (game === 'remimoll') return <div className="first-tiles moll-example" aria-hidden="true">
    {tiles.map(t => <span key={t} data-color={t >> 2}>{1 + t % 4}</span>)}
    <svg viewBox="0 0 200 74"><path d="M6 8h188q-5 42-28 58H34Q11 50 6 8z" /><path d="M12 24h176" /><circle cx="66" cy="44" r="7" /><circle cx="100" cy="44" r="7" /><circle cx="134" cy="44" r="7" /></svg>
  </div>;
  if (game === 'remieruga') return <div className="first-tiles eruga-example" aria-hidden="true">
    {tiles.map((t, i) => <i key={t} data-next={!i || undefined}><span data-color={t >> 2}>{1 + t % 4}</span></i>)}
  </div>;
  if (game === 'remitruita') return <div className="first-tiles truita-example" aria-hidden="true">
    {[tiles, [...tiles.slice(0, 2).reverse(), ...tiles.slice(2)]].map((pile, after) => <div key={after}>
      {pile.map((t, i) => <span key={t} data-color={t >> 2} data-served={(after && i > 0) || undefined}>{1 + t % 4}</span>)}
    </div>)}
  </div>;
  const ponts = game === 'remiponts';
  return <div className="first-tiles" data-ponts={ponts || undefined} aria-hidden="true">
    {tiles.map((t, i) => <span key={t} data-color={t >> 2}
      data-bridge={ponts && i + 1 < tiles.length && joins(t, tiles[i + 1])}>{game === 'remicodi' ? '?' : 1 + t % 4}</span>)}
  </div>;
}

const seen = new Set<Game>();
function wasRead(game: Game) {
  try { return localStorage.getItem('remigi:instruccions:' + game) === '1'; }
  catch { return seen.has(game); }
}

// El tauler es munta després de la lectura. Així no s’activen ni el temps ni el gest inicial.
export function FirstPlay({ game, children }: { game: Game; children: ReactNode }) {
  const [ready, setReady] = useState(() => wasRead(game));
  const box = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = box.current;
    if (!ready) dialog?.showModal();
    return () => dialog?.close();
  }, [ready]);

  if (ready) return <>{children}</>;
  const { title, goal, lines } = rules[game];
  function dismiss() {
    try { localStorage.setItem('remigi:instruccions:' + game, '1'); }
    catch { seen.add(game); }
    setReady(true);
  }
  return <div className="first-play" data-no-app-swipe>
    <dialog ref={box} aria-labelledby="first-title" onCancel={dismiss}>
      <h2 id="first-title">Com es juga al {title}</h2>
      <TileExample game={game} />
      <p>{goal}</p>
      <ol>{lines.map(line => <li key={line}>{line}</li>)}</ol>
      <button type="button" onClick={dismiss}><CheckIcon /> Entesos</button>
    </dialog>
  </div>;
}
