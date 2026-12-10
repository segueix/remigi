# Tretigis

Joc a banda (sense rivals) amb les fitxes del Remigi. S'obre des del bàner
**Tretigis** de la part de baix de l'inici, sota les maneres de jugar, que
mostra el teu rècord i porta també a la classificació.

Al bàner hi ha una graella en miniatura animada (`HomeScreen.tsx`,
`.tretigis-mini`), que es repeteix cada 6 segons:

1. Un 5 negre cau sobre un 2 taronja.
2. Un dit translúcid amb la vora blanca (`.tretigis-mini-dit`, el mateix dibuix
   del gest de la primera partida) el prem i l'arrossega cap avall: les dues
   fitxes s'intercanvien.
3. El 5 negre fa un trio amb el 5 vermell i el 5 blau, que s'encén i
   desapareix.
4. El 2 torna a caure.

Així es veu que les fitxes es poden moure. Amb «reduir el moviment», tot queda
quiet i el dit es veu damunt del 5 negre.

## Com es juga

- Les fitxes cauen d'una en una per una graella de **6 columnes × 10 files**.
  Mentre cau, es tria a quina columna va.
- Quan en una fila o en una columna hi ha tres fitxes seguides que fan un
  **trio** (el mateix número en tres colors diferents) o una **escala** (tres
  números seguits del mateix color, pujant o baixant), desapareixen i les de
  dalt cauen. Un trio de quatre colors o una escala de quatre o més també
  desapareixen sencers.
- Les fitxes ja posades es poden moure **d'una casella** cap a dalt, baix,
  dreta o esquerra: s'intercanvien amb la del costat (o hi passen i cauen, si
  és buida). La fitxa moguda queda triada i es pot continuar movent.
- **Comodins (★)**: fan de qualsevol fitxa, en un trio o en una escala (en
  una escala, del número que toca al seu lloc, sempre de l'1 al 6). Es mouen
  com les altres i, quan formen part d'una combinació, desapareixen sols amb
  la resta. Surten en la proporció del sac del Remigi comptant només les
  fitxes que hi ha al Tretigis: 48 fitxes de l'1 al 6 (dues de cada) i 2
  comodins, és a dir, **2 de cada 50 (4 %)**, un cada 25 fitxes de mitjana.
- Si quan surt una fitxa nova la casella de dalt ja és plena, s'acaba.

## Controls

| | Ordinador | Mòbil |
|---|---|---|
| Moure la fitxa que cau | ← → | botons ◀ ▶ de sota |
| Baixar-la | ↓ (una fila) · espai o ↑ (de cop) | botó ▼ |
| Deixar-ne anar diverses | espai dos o tres cops seguits | ▼ dos o tres tocs seguits |
| Intercanviar fitxes posades | clic a una i clic a la del costat (o arrossegar-la) | tocar-ne una i la del costat, o lliscar-la (es mou tan bon punt el dit avança; `ui/useGridSwipe.ts`) |
| Pausa | P o botó «Pausa» | botó «Pausa» (també en canviar d'app) |
| Desfer la tria | Esc | tornar a tocar la fitxa |

## Deixar anar fitxes de cop

Cada clic (▼, espai o ↑) és una fitxa, en ordre:

- **Un clic** deixa anar només la fitxa que cau ara. Mantenir premut el botó
  o la tecla no compta més cops, i mantenir ↓ premuda baixa la fitxa que cau
  però no passa a la següent.
- **Clics seguits** (menys de 0,4 s entre l'un i l'altre) deixen anar també
  les següents, una per clic, a mesura que surten: doble clic, dues fitxes;
  triple clic, tres... Si la fitxa següent triga més de 2,5 s a sortir (una
  cadena llarga), els clics que quedaven es descarten.

## Punts i ritme

- 10 punts per fitxa eliminada; cada pas d'una cadena (fitxes que cauen i
  fan una combinació nova) multiplica: ×2, ×3...
- **Línia de quatre**: el mateix número en els quatre colors, o una escala de
  quatre, dona 50 punts més (també multiplicats per la cadena).
- 1 punt per fila baixada a mà i 2 per fila deixant-la anar de cop.
- Un nivell nou cada 15 fitxes eliminades (només és un indicador: el ritme
  canvia a cada fitxa, vegeu «Ritme»).
- El rècord es desa al navegador (`remigi:tretigis:record`) i, amb el compte
  de Google, a la classificació.

## Ritme: com s'accelera

L'interval entre fila i fila (`fallInterval` a `tretigis.ts`) es calcula a
cada pas amb dues coses:

1. **El progrés: les fitxes eliminades.** Només t'accelera el que
   aconsegueixes. Col·locar fitxes sense fer combinacions no fa anar més de
   pressa, i qui comença o té un mal moment no es veu empès.
   L'interval va d'1 s cap a 0,3 s en corba exponencial
   (`300 + 700 · e^(−eliminades/90)` ms): cada fitxa eliminada l'escurça una
   mica, i com més ràpid va, menys s'accelera. No hi ha salts de nivell.

   | Eliminades | 0 | 15 | 30 | 60 | 90 | 150 | 200 | 300 |
   |---|---|---|---|---|---|---|---|---|
   | ms per fila | 1000 | 893 | 802 | 659 | 558 | 432 | 376 | 325 |

2. **L'alçada de la pila.** Fins a mitja graella no hi compta. A partir d'aquí,
   cada fila de més alenteix el ritme un 12 %, fins a un 60 % més lent amb la
   graella plena: un mal moment es pot redreçar. Quan la graella es buida,
   torna sol el ritme que t'havies guanyat. Amb 90 eliminades: 558 ms amb la
   pila baixa, 691 ms amb 7 files i 892 ms amb la graella plena.

Moure la fitxa que cau no reinicia el compte de la caiguda, per no poder-la
aturar movent-la. Baixar-la a mà (↓, espai o ▼) sempre és decisió del jugador
i dona punts.

## Trios de tres, i no grups de quatre

Els trios són de **tres** fitxes del mateix número i colors diferents, com les
escales. Exigir els quatre colors en línia faria el joc gairebé injugable:
quatre fitxes a l'atzar en línia són un grup complet el 0,04 % de les vegades
(25 vegades menys que un trio, 1,04 %), en una graella de només sis columnes,
i els grups serien més difícils que les escales. En comptes d'això, el grup
complet de quatre colors (i l'escala de quatre) **dona una bonificació**: hi
ha un incentiu per buscar-lo sense que sigui obligatori.

## Classificació

A la pantalla de rànquings (la de la partida del dia) hi ha la pestanya
**Tretigis**: la millor puntuació que ha fet mai cada jugador amb compte de
Google. S'hi arriba des del bàner de l'inici, des de la pantalla del joc o
des de la mateixa pantalla de rànquings.

- `tretigis/{uid}` a Firestore: `{ alias, best, at }`. Les regles
  (`firestore.rules`) només deixen pujar `best`: una partida pitjor no el
  pot rebaixar.
- `cloud/tretigisSync.ts` ajunta el rècord de l'aparell amb el del compte (es
  queda el més alt) en obrir el joc, en acabar una partida amb rècord i en
  mirar la classificació. Una pujada que falla es torna a provar sola.
- **Les regles s'han de publicar a mà** a la consola de Firebase (Firestore
  Database → Regles → Publicar); fins aleshores la pestanya diu que no es pot
  carregar i el rècord només queda a l'aparell.

## Per què fitxes de l'1 al 6

Amb 4 colors i números de l'1 al 6 hi ha 24 fitxes diferents. Tres fitxes a
l'atzar en línia fan combinació l'1,3 % de les vegades (trio 1,0 %, escala
0,2 %); amb l'1 al 5 seria l'1,8 %, i amb l'1 al 8, el 0,7 %. Com que les
fitxes posades es poden moure, el 6 deixa prou marge per buscar-les sense que
cada fitxa encaixi a tot arreu. És `MAX_NUMBER` a
`apps/web/src/tretigis/tretigis.ts`, per si s'ha d'ajustar.

## D'on surten les fitxes

Les fitxes surten d'un **sac barrejat** amb exactament les fitxes del Remigi
de l'1 al 6 (dues de cada número i color, 48) i els 2 comodins: 50 fitxes.
Quan s'acaba, se n'omple un de nou. Així, a cada tanda de 50 cada color surt
exactament 12 vegades i cada número 8, i cap color no queda enrere per mala
sort (abans cada fitxa es triava a l'atzar per separat: de mitjana era igual,
però hi podia haver ratxes d'un color que gairebé no sortia).

## Mida del tauler

A l'ordinador la graella s'adapta a la pantalla: cada casella fa
`min(6,5rem, (ample − 16rem) / 6, (alt − 6,5rem − 14px) / 10)`, és a dir,
gairebé tota l'alçada, amb el marcador al costat. Al mòbil, la fórmula de
sempre.

A la tauleta (pantalla tàctil més ampla de 40rem), la graella queda
exactament al centre de la pantalla, amb el marcador a la dreta. Els botons
◀ ▼ ▶ van just a sota de la graella, centrats amb ella, i la graella i els
botons, junts, es centren a l'alçada que queda sota la capçalera (desembre
del 2026; abans els botons eren fixos a la part de baix i a l'iPad quedava
una franja buida de més de 100 px entre el tauler i els botons). Cada
casella fa `min(6,5rem, (ample − 19rem − 14px) / 6, (alt − 11rem − 14px) / 10)`,
perquè hi càpiga un marcador a cada costat: sense aquest lloc, la pàgina
sobresortia i el centre quedava desplaçat.

## Fons de l'ordinador

A l'ordinador (pantalla ampla i ratolí), darrere del tauler hi ha un mosaic de
fitxes grans del Remigi, inclinades, difuminades i apagades: es reconeixen,
però no es llegeixen ni distreuen. Sempre el mateix dibuix, quiet. Al mòbil
no hi és.

## Si l'app es tanca a mitja partida

- **La partida es desa** a l'aparell (`tretigis/partida.ts`,
  `remigi:tretigis:partida`) cada vegada que una fitxa toca a baix, en
  amagar-se la pàgina i en sortir. En tornar-hi, surt «Partida desada» en
  pausa: «Continua» o «Partida nova».
- **El rècord es desa tan bon punt se supera**, no només en acabar.
- **Les publicacions noves no recarreguen la pàgina** durant una partida ni a
  la pantalla final (`holdUpdates`): abans, una actualització tancava el joc
  de cop, i en acabar la partida la pàgina es recarregava i tornava a l'inici
  sense deixar veure el resultat.
- **Fi de la partida**: a tota la pantalla, amb els punts en gran al centre,
  les fitxes eliminades, el rècord, «↻ Torna a jugar», «← Inici», l'enllaç a la
  classificació i «Comparteix».
- **Menys memòria al so**: només les 11 gravacions de dinàmica mitjana del
  piano, descodificades directament, sense còpies.

## Música i efectes

- **Música**: piano sense fi, composta en directe compàs a compàs
  (`tretigis/musica.ts`). És música pròpia, generada a partir d'una llavor:
  un baix que salta d'octava a corxeres (el motor que empeny), un acord suau
  als temps forts i una melodia en mode menor harmònic que repeteix i varia
  un motiu (frases A A B A). Cada 16 compassos canvia de to (La, Re, Mi, Sol
  o Do menor) i de progressió; la primera secció sempre és en La menor. El
  tempo segueix el ritme de caiguda: de 112 a 168 negres per minut.
  Sona amb les gravacions del piano de la Remigi TV (`public/tv/piano/`); fins
  que arriben, amb un so de campaneta. S'atura en pausa i en acabar.
- **Efectes** (`tretigis/so.ts`): un cop greu i sec en deixar anar una fitxa
  de cop, un «blip» que puja en intercanviar dues fitxes i un arpegi de piano
  quan desapareix un trio o una escala (més agut com més llarga és la cadena,
  i més llarg amb una línia de quatre).
- A la capçalera, ♫ apaga o engega la música i 🔊 els efectes; es recorda a
  l'aparell (`remigi:tretigis:so`).

## Compartir

«Comparteix» (a la capçalera i en acabar la partida) obre el menú de compartir
del mòbil o, a l'ordinador, WhatsApp, amb el rècord o els punts («Em
superes?») i l'enllaç `https://eltauler.cat/remigi/?partida=tretigis`, que obre
directament el Tretigis. El Tretigis també surt a la configuració, entre les
maneres de jugar.

## Icona i cercadors

El Tretigis té icona pròpia: un tauler blau marí on cau un 7 i, a baix, una
escala 4-5-6, amb l'estil de la imatge per compartir. La genera
`tools/icones-tretigis.mjs` (`public/tretigis/`: `icona.svg`, PNG de 192 i 512
i `apple-touch-icon.png`). `tretigis/index.html` la fa servir a la pestanya i a
l'iPhone, i porta el títol i la descripció per als cercadors, `robots` amb
imatge gran, les dades del joc en JSON-LD (`VideoGame`, amb la icona com a
imatge principal) i un text amb el logo abans que carregui l'app. Surt al
`sitemap.xml` (amb les imatges), a la pàgina principal i a `rummy-en-catala/`.
Per instal·lar-lo com a app es fa servir el manifest del Remigi.

## Codi

- `apps/web/src/tretigis/tretigis.ts`: regles pures (combinacions, gravetat,
  intercanvis, cadenes, nivell i ritme), amb proves a `tretigis.test.ts`.
- `apps/web/src/screens/TretigisScreen.tsx`: la pantalla (temps, tecles,
  clic i tacte).
- `apps/web/src/tretigis/record.ts`: el rècord a l'aparell.
- `apps/web/src/tretigis/musica.ts` (pur, amb proves a `musica.test.ts`) i
  `tretigis/so.ts` (Web Audio): la música i els efectes.
- `apps/web/src/cloud/tretigisSync.ts` i `cloud/ranking.ts`
  (`tretigisRanking`): la classificació.
- `apps/web/e2e/tretigis.spec.ts`: proves de navegador a l'escriptori i al mòbil.
