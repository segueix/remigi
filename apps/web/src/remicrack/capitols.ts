/**
 * Els capítols de RemiCrack: un capítol cada **15 nivells** (tres dies, a 5
 * nivells per dia), cadascun amb el seu títol i el seu paisatge:
 *
 * - `ground`: el terra del camí (`cami.ts`, `ART`);
 * - `props`: d'on surten els objectes del costat del camí (una o dues terres);
 * - `kit`: la decoració pròpia del capítol (la capsa, els comodins, les
 *   escales…; `cami.ts`, `KITS`);
 * - `themes`: el fons de la partida (`fons.ts`).
 *
 * **La història** (`STORY`, capítols 1–10, els 30 primers dies): el Remi es
 * desperta a la capsa del joc, escampada al prat, i va trobant els companys
 * (el comodí, les escales, els trios, els daus, el faristol…) fins a la gran
 * partida del Remigi, la nit de Reis.
 *
 * **Mode automàtic** (a partir del capítol 11, sense fi): títols del catàleg
 * de llocs (`TITLES`, 100), remenats a cada volta, sense repetir el terra de
 * dos capítols seguits, i amb una decoració de la història a l'atzar en
 * alguns. Tot és reproduïble a partir del número de capítol.
 *
 * El mateix títol surt al camí, a la finestra del nivell i a la partida.
 */
import type { LandId } from './cami';
import type { ThemeId } from './fons';

/** Nivells per capítol: 15 (tres dies de 5 nivells). */
export const CHAPTER_LENGTH = 15;

/** El capítol d'un nivell (1, 2, 3…). */
export const chapterOfLevel = (level: number) => Math.max(1, Math.ceil(level / CHAPTER_LENGTH));

/** Les decoracions pròpies de la història (es dibuixen a `cami.ts`). */
export type KitId = 'capsa' | 'comodins' | 'escales' | 'trios' | 'daus' | 'fitxes' | 'faristols' | 'llufes' | 'estels' | 'festa';
export const KIT_IDS: readonly KitId[] = ['capsa', 'comodins', 'escales', 'trios', 'daus', 'fitxes', 'faristols', 'llufes', 'estels', 'festa'];

export interface ChapterTitle {
  name: string;
  ground: LandId;
  props: LandId[];
  themes: ThemeId[];
  kit?: KitId;
  /** Una frase de la història (només els capítols de la història). */
  tale?: string;
}

const t = (name: string, ground: LandId, props: LandId[], themes: ThemeId[]): ChapterTitle => ({ name, ground, props, themes });

/** La història del Remi: els 10 primers capítols (nivells 1–150). */
export const STORY: readonly ChapterTitle[] = [
  { name: 'La capsa del Remi', ground: 'prat', props: ['prat'], themes: ['paisatge'], kit: 'capsa', tale: 'La capsa del joc ha bolcat al prat i les fitxes s’han escampat. El Remi surt a buscar-les.' },
  { name: 'La riera dels comodins', ground: 'prat', props: ['prat', 'illes'], themes: ['paisatge'], kit: 'comodins', tale: 'Per creuar la riera, el Remi salta de comodí en comodí. Un d’ells s’hi apunta!' },
  { name: 'El bosc de les escales', ground: 'bosc', props: ['bosc'], themes: ['bosc'], kit: 'escales', tale: 'Les fitxes del bosc s’enfilen 1, 2, 3 pels arbres: el Remi aprèn a fer escales.' },
  { name: 'El poble dels trios', ground: 'poble', props: ['poble'], themes: ['ciutat'], kit: 'trios', tale: 'Al poble, les cases van de tres en tres, de tres colors: és la festa dels trios.' },
  { name: 'L’oasi dels daus', ground: 'desert', props: ['desert'], themes: ['desert'], kit: 'daus', tale: 'Una caravana de daus travessa les dunes. Quina cara sortirà?' },
  { name: 'L’arxipèlag de les fitxes', ground: 'illes', props: ['illes'], themes: ['mar', 'submari'], kit: 'fitxes', tale: 'Les fitxes perdudes naveguen en rais. El Remi les va recollint d’illa en illa.' },
  { name: 'Els cims del faristol', ground: 'cims', props: ['cims'], themes: ['neu'], kit: 'faristols', tale: 'Dalt dels cims, cada refugi guarda un faristol: el Remi hi desa les fitxes trobades.' },
  { name: 'La fira de les llufes', ground: 'poble', props: ['poble', 'taula'], themes: ['ciutat'], kit: 'llufes', tale: 'És la fira dels Innocents: compte, que al Remi li han penjat una llufa!' },
  { name: 'La nit dels estels', ground: 'bosc', props: ['bosc', 'cims'], themes: ['espai', 'aurora'], kit: 'estels', tale: 'Un estel ensenya el camí: la gran partida és a prop.' },
  { name: 'La gran partida del Remigi', ground: 'taula', props: ['taula'], themes: ['ciutat'], kit: 'festa', tale: 'Totes les fitxes tornen a ser a taula. Que comenci la partida de Reis!' },
];

/** El catàleg del mode automàtic (a partir del capítol 11): llocs i paisatges de les terres de parla catalana. */
export const TITLES: readonly ChapterTitle[] = [
  t('El prat de la riera', 'prat', ['prat'], ['paisatge']),
  t('La taula de joc', 'taula', ['taula'], ['ciutat']),
  t('L’arxipèlag', 'illes', ['illes'], ['mar', 'submari']),
  t('El bosc de les lluernes', 'bosc', ['bosc'], ['bosc', 'aurora']),
  t('El poble del Remigi', 'poble', ['poble'], ['ciutat', 'paisatge']),
  t('L’oasi', 'desert', ['desert'], ['desert']),
  t('Els cims', 'cims', ['cims'], ['neu']),
  t('Les vinyes del Penedès', 'vinya', ['vinya', 'poble'], ['paisatge']),
  t('El delta de l’Ebre', 'illes', ['illes', 'prat'], ['mar']),
  t('La fageda d’en Jordà', 'bosc', ['bosc'], ['bosc']),
  t('Els volcans de la Garrotxa', 'cims', ['cims', 'bosc'], ['volcans']),
  t('El cap de Creus', 'illes', ['illes', 'cims'], ['mar']),
  t('Montserrat', 'cims', ['cims', 'poble'], ['paisatge']),
  t('El Priorat', 'vinya', ['vinya', 'cims'], ['paisatge', 'desert']),
  t('La Vall d’Aran', 'cims', ['cims', 'poble'], ['neu']),
  t('Les illes Medes', 'illes', ['illes'], ['submari', 'mar']),
  t('El Montseny', 'bosc', ['bosc', 'cims'], ['bosc', 'neu']),
  t('El desert de les Palmes', 'desert', ['desert', 'cims'], ['desert']),
  t('L’observatori del Montsec', 'cims', ['cims'], ['espai']),
  t('La Barceloneta', 'poble', ['poble', 'illes'], ['ciutat', 'mar']),
  t('El Pedraforca', 'cims', ['cims', 'bosc'], ['neu', 'paisatge']),
  t('Els aiguamolls de l’Empordà', 'prat', ['prat', 'illes'], ['paisatge', 'mar']),
  t('El casal de jocs', 'taula', ['taula', 'poble'], ['ciutat']),
  t('La Cerdanya', 'prat', ['prat', 'cims'], ['paisatge', 'neu']),
  t('Els secans de les Garrigues', 'desert', ['desert', 'vinya'], ['desert']),
  t('La Costa Brava', 'illes', ['illes', 'poble'], ['mar']),
  t('El parc de la Ciutadella', 'poble', ['poble', 'prat'], ['ciutat']),
  t('Sant Llorenç del Munt', 'cims', ['cims', 'bosc'], ['paisatge']),
  t('Els boscos del Lluçanès', 'bosc', ['bosc', 'prat'], ['bosc']),
  t('El Canigó', 'cims', ['cims'], ['neu', 'aurora']),
  t('La Ribera d’Ebre', 'prat', ['prat', 'vinya'], ['paisatge']),
  t('Les coves del Drac', 'illes', ['illes'], ['submari']),
  t('La serra de Tramuntana', 'cims', ['cims', 'illes'], ['paisatge', 'mar']),
  t('Cadaqués', 'poble', ['poble', 'illes'], ['mar']),
  t('Els llacs del Pallars', 'cims', ['cims', 'bosc'], ['neu', 'paisatge']),
  t('Menorca', 'illes', ['illes', 'prat'], ['mar']),
  t('La Plana de Vic', 'prat', ['prat', 'poble'], ['paisatge']),
  t('La muntanya de sal de Cardona', 'desert', ['desert', 'cims'], ['desert']),
  t('El cafè de les partides', 'taula', ['taula'], ['ciutat']),
  t('La Vall de Núria', 'cims', ['cims', 'prat'], ['neu']),
  t('L’Albufera', 'illes', ['illes', 'prat'], ['mar']),
  t('El Montsant', 'cims', ['cims', 'vinya'], ['paisatge']),
  t('La fira de Santa Llúcia', 'poble', ['poble', 'taula'], ['ciutat']),
  t('Les Gavarres', 'bosc', ['bosc'], ['bosc']),
  t('Eivissa', 'illes', ['illes', 'desert'], ['mar', 'submari']),
  t('El Port de la Selva', 'poble', ['poble', 'illes'], ['mar']),
  t('Els Ports de Beseit', 'cims', ['cims', 'bosc'], ['paisatge']),
  t('El Solsonès', 'bosc', ['bosc', 'prat'], ['bosc']),
  t('Les Alberes', 'cims', ['cims', 'vinya'], ['paisatge']),
  t('El Maresme', 'prat', ['prat', 'illes'], ['mar', 'paisatge']),
  t('La Seu d’Urgell', 'poble', ['poble', 'cims'], ['paisatge']),
  t('L’Empordà de la tramuntana', 'vinya', ['vinya', 'prat'], ['paisatge']),
  t('El Garraf', 'desert', ['desert', 'illes'], ['desert', 'mar']),
  t('Les estrelles del Pirineu', 'cims', ['cims'], ['espai', 'aurora']),
  t('Tarragona romana', 'poble', ['poble', 'desert'], ['ciutat']),
  t('El Ripollès', 'bosc', ['bosc', 'poble'], ['bosc', 'neu']),
  t('Les illes Columbretes', 'illes', ['illes'], ['submari']),
  t('El Moianès', 'prat', ['prat', 'bosc'], ['paisatge']),
  t('La sala dels escacs', 'taula', ['taula'], ['ciutat']),
  t('La Ribagorça', 'cims', ['cims', 'prat'], ['neu']),
  t('El delta del Llobregat', 'illes', ['illes', 'prat'], ['mar']),
  t('El Berguedà', 'cims', ['cims', 'bosc'], ['paisatge']),
  t('La Conca de Barberà', 'vinya', ['vinya', 'poble'], ['paisatge']),
  t('Les cales de l’Ametlla', 'illes', ['illes', 'poble'], ['mar']),
  t('El Bages', 'prat', ['prat', 'vinya'], ['paisatge']),
  t('La Noguera', 'desert', ['desert', 'prat'], ['desert']),
  t('L’Anoia', 'prat', ['prat', 'poble'], ['paisatge']),
  t('Formentera', 'illes', ['illes', 'desert'], ['mar', 'submari']),
  t('El Tibidabo', 'poble', ['poble', 'cims'], ['ciutat']),
  t('Les dunes del Montgrí', 'desert', ['desert', 'cims'], ['desert']),
  t('La Vall de Boí', 'cims', ['cims', 'poble'], ['neu']),
  t('La Terra Alta', 'vinya', ['vinya', 'desert'], ['paisatge']),
  t('Les Guilleries', 'bosc', ['bosc'], ['bosc']),
  t('L’Alguer', 'illes', ['illes', 'poble'], ['mar']),
  t('La Rambla', 'poble', ['poble', 'taula'], ['ciutat']),
  t('El Vallès', 'prat', ['prat', 'poble'], ['paisatge']),
  t('El Port del Comte', 'cims', ['cims'], ['neu']),
  t('Les coves de Sant Josep', 'illes', ['illes', 'cims'], ['submari']),
  t('L’Alt Urgell', 'cims', ['cims', 'prat'], ['paisatge']),
  t('El Camp de Tarragona', 'vinya', ['vinya', 'illes'], ['paisatge']),
  t('La Selva', 'bosc', ['bosc', 'poble'], ['bosc']),
  t('L’estany de Banyoles', 'prat', ['prat', 'illes'], ['paisatge']),
  t('L’Empordanet', 'poble', ['poble', 'vinya'], ['paisatge']),
  t('El volcà del Croscat', 'cims', ['cims', 'bosc'], ['volcans']),
  t('Sitges', 'poble', ['poble', 'illes'], ['mar']),
  t('Les nits del Pirineu', 'cims', ['cims'], ['aurora', 'espai']),
  t('El Matarranya', 'prat', ['prat', 'desert'], ['paisatge']),
  t('El bosc de Virós', 'bosc', ['bosc', 'cims'], ['bosc', 'neu']),
  t('El Segrià', 'desert', ['desert', 'prat'], ['desert']),
  t('Collserola', 'bosc', ['bosc', 'poble'], ['bosc']),
  t('Mallorca', 'illes', ['illes', 'cims'], ['mar']),
  t('La Marina', 'poble', ['poble', 'illes'], ['mar']),
  t('El Montnegre', 'bosc', ['bosc'], ['bosc']),
  t('La Vall de Ribes', 'cims', ['cims', 'poble'], ['neu']),
  t('Els Tres Tombs', 'poble', ['poble', 'prat'], ['ciutat']),
  t('El Taga', 'cims', ['cims'], ['neu', 'paisatge']),
  t('Les platges del Baix Empordà', 'illes', ['illes', 'bosc'], ['mar']),
  t('El Lluçanès', 'prat', ['prat', 'bosc'], ['paisatge']),
  t('Els volcans d’Olot', 'cims', ['cims', 'poble'], ['volcans']),
  t('Les illes Formigues', 'illes', ['illes'], ['submari', 'mar']),
];

function rand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const rounds = new Map<number, number[]>();

/** L'ordre del catàleg a cada volta del mode automàtic: remenat, sense repetir mai el terra del capítol d'abans. */
function roundOrder(round: number): number[] {
  const known = rounds.get(round);
  if (known) return known;
  const previous = round > 0 ? roundOrder(round - 1) : null;
  let last: LandId | null = previous ? TITLES[previous[previous.length - 1]!]!.ground : STORY[STORY.length - 1]!.ground;
  const R = rand(0x7171 + round * 7919);
  const left = TITLES.map((_, i) => i);
  const order: number[] = [];
  while (left.length) {
    const counts = new Map<LandId, number>();
    for (const i of left) counts.set(TITLES[i]!.ground, (counts.get(TITLES[i]!.ground) ?? 0) + 1);
    // Si un terra en té més que tots els altres junts, toca ell (si no, al final no hi cabria).
    const [big, most] = [...counts].sort((x, y) => y[1] - x[1])[0]!;
    const forced: LandId | null = big !== last && most > left.length - most ? big : null;
    let options: number[] = left.filter((i) => (forced ? TITLES[i]!.ground === forced : TITLES[i]!.ground !== last));
    if (!options.length) options = left;
    const pick: number = options[Math.floor(R() * options.length)]!;
    left.splice(left.indexOf(pick), 1);
    order.push(pick);
    last = TITLES[pick]!.ground;
  }
  rounds.set(round, order);
  return order;
}

/** El títol d'un capítol (1, 2, 3…), sense fi: la història i després el mode automàtic. */
export function titleOf(chapter: number): ChapterTitle {
  const c = Math.max(1, Math.floor(chapter));
  if (c <= STORY.length) return STORY[c - 1]!;
  const i = c - STORY.length - 1;
  const base = TITLES[roundOrder(Math.floor(i / TITLES.length))[i % TITLES.length]!]!;
  // En alguns capítols, una decoració de la història, a l'atzar.
  const R = rand(0x6b17 + c * 104729);
  return R() < 0.4 ? { ...base, kit: KIT_IDS[Math.floor(R() * KIT_IDS.length)]! } : base;
}

/** El fons de la partida d'un capítol: el del títol (els del mode automàtic, amb dos temes, van alternant). */
export function chapterTheme(chapter: number): ThemeId {
  const { themes } = titleOf(chapter);
  return chapter <= STORY.length ? themes[0]! : themes[chapter % themes.length]!;
}
