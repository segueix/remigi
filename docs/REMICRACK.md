# RemiCrack

Joc de combinar fitxes del Remigi en una graella de com a molt 9×9 (en proves:
s'obre des de l'enllaç petit «RemiCrack» a baix de tot de l'inici). Cada nivell
té una forma pròpia (vegeu *Nivells i formes*).

## Peces

- **Fitxes** en els quatre colors, a l'atzar, de l'1 al 3 a totes les formes: fons del seu color amb relleu, número gran en blanc (el
  groc, vorejat de fosc) i el símbol petit del color a la cantonada.
- **Daus** blancs amb punts liles grans i vora lila, amb tantes cares com
  números té el tauler (tres), perquè sempre puguin
  combinar amb les fitxes (5 en
  començar al quadrat sencer, proporcionalment menys en formes petites i com a
  mínim 2; com a molt 8 alhora; un 4 % de les peces noves).

## Regles

1. S'intercanvien dues peces veïnes (clic i clic, o lliscar el dit: es mou
   tan bon punt el dit avança, sense esperar a aixecar-lo; `ui/useGridSwipe.ts`). Dues
   fitxes només s'intercanvien si fan una combinació; si no, tornen al seu lloc
   i no gasten moviment.
2. **Trio** (mateix número, colors diferents) o **escala** (tres números
   seguits del mateix color; no fa la volta, 5-6-1 no ho és): desapareix tota
   la **fila** (si és horitzontal) o la **columna** (si és vertical).
3. **Daus d'una línia esborrada**: esclaten i esborren la línia perpendicular
   que hi passa (la seva columna si la línia era una fila, la seva fila si era
   una columna). En cadena: cada dau esclata una vegada.
4. **Construcció**: una escala i un trio que comparteixen casella esborren la
   fila i la columna (en creu) i les caselles veïnes de la figura.
5. **Daus**: es mouen sempre (gasten un moviment encara que no combinin) i, a
   cada moviment, la cara puja un número (de la més alta passa a l'1: del 5 o
   del 4, segons el tauler; els daus de partides desades d'abans, del 6). Dins d'una
   combinació compten pel número de la cara i fan de qualsevol color.
6. **Dos daus junts** (moure'n un damunt de l'altre): desapareixen i
   s'emporten a l'atzar tantes fitxes com sumen les cares.
7. **Jugades dobles**: la jugada que fa el jugador, si esborra dues línies o
   més alhora (cada fitxa combina pel seu costat, una creu, un dau que
   travessa), multiplica els punts del pas: 2 línies ×2, 3 línies ×3,5,
   4 línies ×5 i 1,5 més per cada línia de més (`lineMultiplier`).
8. Les peces cauen, n'entren de noves per dalt i les combinacions que es formen
   soles esclaten en cadena: cada pas de cadena multiplica els seus punts per
   ×1,5, ×2, ×2,5 i, com a molt, ×3 (`chainMultiplier`), però no per les
   línies (la cadena depèn de les peces que cauen: és sort). Després de cada
   pas de cadena, les peces noves porten més daus (6 % en lloc del 4 %; el
   límit de 8 daus al tauler no canvia).
9. **Mai no es barreja**: si després d'una jugada no quedés cap jugada que
   combini, es tornen a sortejar només les peces que acaben d'entrar (encara no
   s'han vist). Si en acabar el moviment no n'ha entrat cap (la molsa que
   creix…), les fitxes que han entrat abans en el mateix moviment.

### Taulers rics i jugades a la vista (desembre del 2026)

Abans, sovint costava trobar una combinació i se'n trobava una de sola: la
puntuació depenia de la sort de la cadena (la cadena multiplicava fins a ×13
i també per les línies). Ara depèn més de l'habilitat:

- **Taulers rics**: el tauler de l'inici té com a mínim **8 jugades** i
  **2 dobles** (`enrichBoard`: canvia fitxes normals d'una en una sense fer
  cap combinació, ni tocar daus, elements o caselles). Després de cada
  jugada, si queden menys de 7 jugades o menys de 2 dobles, es tornen a
  sortejar (fins a 40 vegades) les peces que acaben d'entrar i es queda la tirada que
  en deixa més (`improveFresh`; mai no es toca el que ja s'ha vist). Només
  es tornen a sortejar les fitxes i els daus normals: els elements es queden
  com han sortit (abans, cada sorteig era una altra oportunitat de fer entrar
  una clepsidra).
- **Peces noves calmades** (`refill`, `CALM_TRIES`): una fitxa nova que faria
  una combinació en entrar es torna a sortejar una vegada. Amb l'1–3 a totes
  les formes, sense això, una jugada al quadrat esborrava unes 270 peces en
  cascada (el tauler en té 64) i el jugador hàbil feia només 1,17 vegades els
  punts del que juga a l'atzar: decidia la sort. Ara encara hi ha cascades
  (1,45 passos per jugada, unes 18 peces) i l'hàbil fa entre 1,8 i 2,2
  vegades els punts del de l'atzar (amb l'1–4, 1,65). Després de cada
  moviment queden unes 25 jugades al quadrat, 17 a l'embut i 11 a l'escala.
- **El tauler no diu on moure** (13 de desembre del 2026): en triar una
  fitxa, les veïnes no es marquen; en assenyalar un destí no es
  previsualitza res; no hi ha llum a les fitxes que combinen ni pista
  automàtica. Les jugades les ha de trobar el jugador; l'única ajuda és el
  botó «Pista». Abans hi havia el marc verd i «×2» en triar una fitxa
  (`comboTargets`), la previsualització «Doble! ×2» del destí (`previewSwap`),
  una llum subliminal a les jugades i la pista automàtica (`easyMove`); les
  funcions del motor es queden (proves i jugadors automàtics).
- **Jugades senzilles** (desembre del 2026, `classifyMoves`): les jugades es
  classifiquen en *senzilles* (dues fitxes normals veïnes, sense especials ni
  coses tapades, que fan un trio o una escala de fitxes normals), *especials*
  (daus, comodins, bombetes, portals…) i *dobles* (dues línies o més d'entrada).
  El generador vol, a l'inici i després de cada jugada (només sorteja les
  peces noves abans que es vegin), **com a mínim 2 jugades senzilles** a
  zones diferents (a 3 caselles o més: `spreadOut`), per damunt de les
  jugades i les dobles (`SIMPLE_GOAL`, `simpleLevel`). Amb els mateixos
  límits d'intents; si no hi arriba (formes estretes o plenes d'obstacles),
  es queda la millor tirada i ho compta (`generatorStats`), i l'historial de
  partides ho desa.
- Amb les jugades senzilles (simulació de 22 nivells reals × 3 graus × 3
  jugadors automàtics, 8 partides cadascun, mateixes llavors abans i
  després): els moments de decidir **sense cap jugada senzilla** passen de
  l'0,7–1,4 % a cap; amb només una, del 2–3 % a l'0,1–1 %; amb dues a zones
  diferents, del 91–95 % al 99–100 %. Generar un tauler triga uns 5 ms més
  (~40 ms) i cada jugada, ~0,5 ms més (~10 ms amb el jugador automàtic).
- Mesurat en 600 taulers dels nivells 1–60: a l'inici, 12,2 jugades de
  mitjana (mínim 8) i 2,2 dobles (abans 9,8 jugades, el 31 % dels taulers
  amb 6 o menys, i 0,7 dobles: només el 40 % en tenia alguna). Després de
  cada jugada, 9,1 jugades i el 82 % dels taulers amb alguna doble.
  Generar un tauler triga uns 30 ms de mitjana; cada jugada, uns 6 ms.

## Nivells i formes

El tauler és de **8×8** (el motor treballa en una graella de 9×9 amb la
darrera fila i la darrera columna sempre buides; la pantalla només en mostra
8×8). Una **màscara** de caselles actives, independent de les peces
(`remicrack/nivells.ts`), dona la forma de cada nivell. Del número de nivell i
de la versió del generador (`GENERATOR_VERSION`, ara 4) surten, de manera
reproduïble, la forma, la variant i el rang de números. Les fitxes tenen la
mateixa mida en totes les formes.

- **Nivells 1–18**: les 18 formes en ordre: el quadrat, l'octàgon, el cercle,
  la piràmide, el rectangle, el rombe, la creu, la copa, el marc, el pont,
  l'embut, l'arc, les finestres, la te, el rellotge, la ziga-zaga, l'escaire i
  l'escala.
- **A partir del 19**: cada volta de 18 nivells remena les 18 formes (a
  l'atzar, però reproduïble); la primera d'una volta mai no és la darrera de
  l'anterior, de manera que **la forma canvia a cada nivell**. Algunes surten
  en mirall (50 %) o capgirades (25 %); en les formes simètriques no canvia
  res. En 120 nivells surten 22 siluetes diferents.
- **Formes noves de cada mes** (`SHAPE_RELEASES`, `since` a `SHAPES`): cada mes
  n'entren dues a la baralla de l'aleatori el dia 1, amb una versió nova del
  generador (`generatorVersionAt(data)`). Gener del 2027 (versió 4): **la
  corona** i **la campana**; des de llavors, cada volta és de 20 formes. Els
  nivells 1–18 i les partides desades no canvien. Com es fa cada mes:
  `docs/REMICRACK-MES.md`.
- **Capítols de quinze nivells** (tres dies de joc, a 5 nivells per dia;
  `CHAPTER_LENGTH = 15`, `remicrack/capitols.ts`), cadascun amb el seu títol,
  la seva terra al camí, les seves decoracions i el seu tema de fons. Vegeu
  «Capítols i història del Remi».
- **Validació**: forma connectada, prou gran, cada casella activa dins d'un tram
  de 3 o més i trams de 3 en les dues direccions. Si no ho és, s'hi proven
  altres variants i, si no, la **forma de reserva** (el quadrat). El tauler
  inicial es genera amb 300 intents com a molt; si no n'hi ha cap de vàlid,
  també es fa servir la forma de reserva.
- **Reintentar** un nivell conserva la silueta i reparteix les peces de nou.
  **Reprendre** recupera exactament el tauler i l'estat aleatori desats.

### Rang de números i objectiu per forma

Cada forma defineix de l'1 a quin número van les fitxes (les inicials i les
que entren; els daus tenen les mateixes cares) i un factor de l'objectiu. Hi ha
un sol rang: **1–3** a totes les formes (desembre del 2026; abans, 1–5 i 1–4,
i després 1–4 a les amples i 1–3 a les estretes: hi havia poques opcions).
Amb menys números surten moltes més combinacions. Mesurat en 288 taulers reals
dels nivells 1–36: a l'inici, 17,7 jugades (mínim 8) i 2,8 dobles; després de
cada jugada, 16,5 jugades i 2,4 dobles (amb 1–5 i 1–4, unes 9,1; amb 1–4 i
1–3, unes 13), i el 85 % de les vegades queden 7 jugades i 2 dobles o més
(només l'1 % en queden 5 o menys). Que l'estratègia compti es comprova amb la
corba (més avall): el jugador hàbil passa molts més nivells que el que tria a
l'atzar. El factor de l'objectiu de cada forma (la mediana
de punts sense ajuda, en vegades la del quadrat de 9×9 de referència) es
calcula sol: és a `docs/REMICRACK-CALIBRATGE.md`.

| Forma | Números | Abans | Jugades a l'inici amb l'1–5 · 1–4 (a l'atzar) |
|---|---|---|---|
| Quadrat 9×9 (referència) | 1–6 | 1–6 | 14,4 |
| Quadrat | 1–3 | 1–4 | 14,5 · 20,3 |
| Octàgon | 1–3 | 1–4 | 13,8 · 19,2 |
| Cercle | 1–3 | 1–4 | 10,9 · 14,9 |
| Piràmide | 1–3 | 1–4 | 9,1 · 12,9 |
| Rectangle | 1–3 | 1–4 | 10,1 · 13,9 |
| Rombe | 1–3 | 1–3 | 7,1 · 10,1 |
| Creu | 1–3 | 1–4 | 9,4 · 13,5 |
| Copa | 1–3 | 1–4 | 9,8 · 14,0 |
| Marc | 1–3 | 1–3 | 6,3 · 8,3 |
| Pont | 1–3 | 1–3 | 8,1 · 11,2 |
| Embut | 1–3 | 1–4 | 9,0 · 12,6 |
| Arc | 1–3 | 1–4 | 9,9 · 13,7 |
| Finestres | 1–3 | 1–3 | 5,5 · 7,5 |
| Te | 1–3 | 1–3 | 8,2 · 11,6 |
| Rellotge | 1–3 | 1–4 | 9,3 · 13,2 |
| Ziga-zaga | 1–3 | 1–3 | 6,7 · 8,9 |
| Escaire | 1–3 | 1–3 | 6,2 · 8,4 |
| Escala | 1–3 | 1–3 | 5,6 · 7,6 |

Abans (fins al desembre del 2026) el quadrat, l'octàgon i el cercle anaven de
l'1 al 6 (11,3, 10,2 i 8,3 jugades a l'inici: costava trobar combinacions als
tres primers nivells), el rellotge era de l'1 al 4 i els daus sempre tenien sis
cares: en una forma de l'1 al 4, un dau amb el 6 no podia combinar amb cap
fitxa. Amb els daus dins del rang, totes les formes fan més punts (el pont,
de 32.200 a 52.900 de mediana), i els factors s'han tornat a calcular.

Comprovació amb els factors d'abans dels taulers rics (sostre, sense ajuda, 60
partides per forma i jugador, desembre del 2026): cada forma es passa entre el 62 % i el 88 % de les
vegades, com el 9×9 de referència (67–73 %), i fa ★★★ entre el 15 % i el 48 %;
amb els factors d'abans, el rellotge es passava el 18 % de les vegades i el
quadrat, el 100 %. Cap bloqueig. Els jugadors automàtics no aprofiten les
pistes ni l'ajuda discreta; el 75–80 % de victòries d'una persona el busca
l'ajust adaptatiu (moviments i grau).

Les partides desades d'abans de les formes de 8×8 es reprenen amb la màscara
desada (o el quadrat de 9×9 amb l'1–6 si no en tenien), amb el nivell, el
rècord, les pistes i els moviments desats.

## Formes i regles

- Un **buit permanent** talla l'adjacència: no admet peces, tocs, pistes ni
  combinacions que el travessin.
- La **gravetat** actua dins de cada tram vertical continu de caselles actives,
  i les peces noves entren per la capçalera de cada tram.
- Quan una jugada esborra una fila o columna, el **raig** afecta totes les
  caselles actives de la línia, també a l'altra banda d'un buit; es dibuixa
  només damunt dels trams actius i la línia compta una sola vegada. La
  construcció, els dos daus junts i les cascades també respecten la màscara.
- Cada inici queda sense combinacions fetes i amb almenys tres jugades que
  puntuen; després de reomplir i resoldre les cascades queda almenys una jugada
  que puntua (si no, es tornen a sortejar només les peces que acaben d'entrar).

## Punts i nivells

| Acció | Punts |
|---|---|
| Cada peça eliminada | 10 |
| Cada línia esborrada | +40 |
| Cada dau que esclata | +60 |
| Construcció | +150 |
| Dos daus junts | suma de les cares × 20 |
| Jugada que fa 2, 3 o 4 línies alhora (doble) | ×2, ×3,5, ×5 (+1,5 cada línia de més) |
| Pas de cadena | ×1,5, ×2, ×2,5, ×3 (no multiplica les línies) |
| Moviment que sobra en passar el nivell | +100 |

Cada nivell: un objectiu de punts en 20 moviments (l'objectiu del grau per
el factor de la família). **Arribar a l'objectiu no
acaba el nivell**: es continuen jugant els moviments, sense cap pregunta, per
a més estrelles. El nivell s'acaba quan es gasten tots els moviments, o abans
si s'arriba a les 3 estrelles (×1,6 l'objectiu): llavors cada moviment
que queda suma 100. Abans el nivell s'acabava de cop en arribar a l'objectiu,
i no s'entenia per què. Estrelles: 1 a l'objectiu (100 %), 2 al 125 % i 3 al
160 % (`STAR_FACTORS`, `starThresholds`: el motor, la barra, els textos, la
finestra del nivell, la pantalla final, el calibratge i les simulacions fan
servir aquests mateixos factors). Fins al desembre del 2026 eren el 150 % i
el 200 %; les estrelles ja guanyades es conserven (es desa la millor) i
l'objectiu no ha canviat. **Sense cap estrella no es passa de nivell**: cal
tornar-lo a jugar (`afterLevel` no avança si no hi ha almenys una estrella). Cada partida genera un tauler nou a l'atzar (sense
combinacions fetes i amb jugades).

Des del desembre del 2026, molts nivells porten un **objectiu del Remigi** en
lloc de l'objectiu de punts: llavors ★ és complir-lo, i ★★ i ★★★ van pels
punts (secció següent).

## Objectius dels nivells (el món del Remigi)

`remicrack/objectius.ts`. Perquè no tots els nivells siguin «fes N punts», la
majoria demanen una cosa del Remigi:

| Objectiu | Text | Què compta | S'estrena |
|---|---|---|---|
| Trios | «Fes 15 trios» | Cada trio (grup: mateix número, colors diferents) que s'esborra, també en les reaccions en cadena. | Nivell 3 |
| Escales | «Fes 4 escales» | Cada escala (números seguits del mateix color). | Nivell 5 |
| Color | «Baixa 40 fitxes grogues» | Cada fitxa d'aquell color que desapareix (jugada, cadena, raig, martell). | Nivell 8 |
| Sortida de 30 | «Fes 2 sortides de 30» | Com per obrir al Remigi: una jugada que d'entrada (el primer pas, sense la cadena) esborra fitxes que sumen 30 o més (daus: la cara; bombeta: 1). Les ajudes no fan sortides. | Nivell 11 |
| Comodins | «Recupera 2 comodins» | Cada comodí (el joker) que s'esborra. | Des del 14, si el nivell en té |
| Neteja la taula | «Neteja 9 rajoles brutes» | Cada rajola bruta que es neteja: totes les del tauler. | Des del 56 |
| Gerros | «Baixa 2 gerros» | Cada gerro que surt per baix: tots els del tauler. | Des del 41 |

- **Quins nivells**: els dos primers no (s'aprèn a jugar); de cada sis, el
  primer (nivell 7, 13, 19…) i el de descans (múltiples de 6) són de punts; la
  resta, dos de cada tres, porten objectiu (`hasObjective`). El tipus és
  reproduïble per nivell (`objectiveKindFor`): el nivell on s'estrena un tipus
  el porta; si el nivell té comodins, gerros o rajoles, un 60 % de vegades el
  seu; si no, un del Remigi a l'atzar, mai el mateix que el nivell anterior.
  Cap sortida de 30 a l'escala i la ziga-zaga (amb fitxes de l'1 al 3 i formes
  estretes gairebé no en surten). Si el tauler no té les peces d'un objectiu
  d'element, és de trios.
- **Quantitat**: el que fa per moviment el jugador automàtic a l'atzar a cada
  forma (`OBJECTIVE_RATE`, mesurat: trios 1,3–1,8; escales 0,26–0,39; d'un
  color 2–5,5; sortides 0,17–0,33) × els moviments × la fracció del grau
  (`objectiveShare`: la mateixa corba que els punts, 50 %→90 %, amb el ritme i
  els intents fallats) × `OBJECTIVE_SHARE` (0,85 per a trios i colors; 0,6
  per a escales i 0,7 per a sortides, que són comptes petits i varien més).
  Per Nadal les bombetes fan més trios i escales i moltes menys sortides
  (`CHRISTMAS_RATE`). Mínims: 2, 6 fitxes d'un color, 1 sortida. Comodins: els
  del tauler (com a molt 3); gerros i rajoles: tots.
- **Estrelles**: ★ = objectiu complert (`starsWithObjective`); ★★ i ★★★, els
  llindars de punts de sempre sobre un objectiu de punts del 90 %
  (`OBJECTIVE_POINTS`), perquè els moviments també van a l'objectiu. Sense
  complir l'objectiu, cap estrella encara que es facin molts punts. Complir-lo
  no acaba el nivell (com abans amb els punts); s'acaba abans només amb ★★★.
- **Pantalla**: una franja sota el marcador amb una icona feta de fitxes (un
  trio, una escala, fitxes del color, el «30» daurat, el comodí, el gerro o la
  rajola), el text i el compte (`3/15`); en complir-lo es torna verda i el
  rètol diu «★ Objectiu complert!». La barra de punts només porta ★★ i ★★★.
  A la finestra del nivell, l'objectiu en lloc dels punts i «★ objectiu» als
  llindars; al final d'un nivell perdut, què ha faltat («T'ha faltat: 2
  trios»). L'ajuda explica l'objectiu del nivell.
- **Recompte**: el motor anota a cada pas les jugades del Remigi
  (`ClearStep.melds`, `countMelds`: una escala de cinc són tres finestres de
  tres però una sola escala); la resta es compta comparant el tauler d'abans i
  de després de cada pas (les peces conserven l'identificador en caure). Els
  efectes de final de moviment (la font, el compte enrere) no compten; el
  martell, sí.
- **Desat i historial**: la partida desada porta `objective` i
  `objectiveDone`; l'historial, `objectiu` (tipus, quantitat, color), el que
  avança cada acció i `resultat.objectiuFet`. L'analitzador ho separa per
  objectiu. `RULES_VERSION` 2026-12-11.

Validació (jugadors automàtics «atzar» i «senzill», nivells 3–82 amb
objectiu, graus 0, 12 i 24, Nadal): passen el nivell trios 87–100 %, color
84–100 %, escales 88–100 %, sortida 79–100 %; els mateixos nivells sense
objectiu, 86–100 %. Fora de Nadal, 89–100 %. Un jugador que busca l'objectiu
(prova 30 jugades i tria la que més hi avança) passa el 100 %: una persona que
el persegueix ho té més fàcil que els robots, que juguen a cegues.

## Faristol (prototip, desembre del 2026)

`remicrack/faristol.ts`, `screens/RemiCrackFaristol.tsx`. Com al Remigi, el
jugador té el seu faristol: tres fitxes, en un suport de fusta entre el tauler
i les ajudes. Des del nivell 1 (`RACK_FROM`; fins al 9 de desembre del 2026, des del 9), a cada jugada hi ha **dues
maneres de jugar**. A les dues primeres partides amb faristol, el faristol ho
diu («Comença intercanviant dues fitxes del tauler o surt del faristol amb
30»); a partir de la tercera (`RACK_RULES_GAMES`, comptades a
`remigi:remicrack:faristol-partides`), és **petit i net**: només les tres
fitxes, centrades, recolzades en una lleixa de fusta que sobresurt una mica
pels dos costats (amb el respatller al darrere), sense normes; tampoc la
finestra del nivell ni l'entrada no la repeteixen:

1. Intercanviar dues fitxes veïnes del tauler, com sempre.
2. Baixar una fitxa del faristol: es toca la fitxa i després la fitxa del
   tauler on es vol posar. Ha de fer trio o escala; la fitxa del tauler va al
   mateix lloc del faristol (un intercanvi: sempre n'hi ha tres). Si és un
   comodí, va al faristol com a comodí (com recuperar el joker de la mesa).

- **Sortir amb 30**: com per obrir al Remigi, mentre el faristol està tancat
  (cadenat, «surt amb 30») la primera baixada ha de sumar 30 o més d'entrada:
  les fitxes de les línies que s'esborren i els daus (la mateixa suma que
  l'objectiu de sortida, `rackPlacement`). Després n'hi ha prou que faci
  combinació. Mai no bloqueja la partida: sempre es pot jugar al tauler.
- **On es pot posar, només fins a sortir**: mentre el faristol està tancat,
  cada vegada que es tria una fitxa del faristol el tauler marca on combina,
  amb el que sumaria la jugada d'entrada a sota (`rackTargets`). Les que
  arriben a 30 són daurades i la que més suma, encara més brillant i
  bategant (`faristol-millor`); les altres, grises i ratllades. Un cop s'ha
  sortit, ja no es marca res (el tauler no dona pistes d'on moure). Si la
  casella no val, el rètol diu per què, sense gastar res: «Aquí no fa trio ni
  escala» o «Per sortir cal 30 (fas 24)».
- **Sempre a punt**: el faristol no s'apaga mai (tampoc durant les
  animacions: els tocs s'ignoren, però les fitxes no es desactiven) i **no hi
  ha límit de baixades** (abans, 3 per nivell, `RACK_USES`). Cada baixada
  gasta un moviment. Només se substitueixen fitxes normals o comodins (no
  daus, fitxes especials, amb gel o cadena, ni tapades).
- **Fitxes inicials**: tres colors diferents i números a l'atzar, amb un atzar
  propi a partir de la llavor (el tauler és el mateix amb faristol o sense).
- **Mida**: tres, perquè gairebé qualsevol fitxa troba lloc (el 98 % dels
  tipus, 6,5 caselles de mitjana en 300 taulers): amb més, massa opcions al
  mòbil. Una sortida de 30 d'entrada és possible en el 80 % dels taulers amples
  i el 25 % dels estrets, i durant el nivell n'apareixen més.
- **Desat i historial**: la partida desada porta `rack`; l'historial, el
  faristol inicial i cada baixada (`tipus: 'faristol'`: fitxa, suma, si era la
  sortida i la ranura). Les partides desades amb `usesLeft` (el límit d'abans)
  es llegeixen igual. `RULES_VERSION` 2026-12-13.

Validació (nivells 9–60, fora de Nadal, robots «atzar» i «senzill» que baixen
del faristol quan poden sortir o, un cop obert, quan fan una doble): obren el
faristol en el 95–98 % de les partides i en fan servir 2,8–2,9 baixades. Passen
el nivell entre 0 i 6 punts més sovint que sense faristol (grau 24: atzar 83 %
contra 82 %, senzill 90 % contra 84 %) i fan un 3–5 % més de punts. L'efecte
és moderat. Sense el límit de baixades ajuda una mica més; si amb partides
reals resulta massa fàcil, el primer ajust és tornar a posar-ne un.

## Dificultat adaptativa

Un grau de dificultat (`remicrack/dificultat.ts`) mou l'objectiu, l'ajuda de
les peces noves (la probabilitat que una peça nova s'assembli a una veïna) i,
al final, els moviments. L'objectiu és que el jugador guanyi al voltant del
75–80 % de les vegades i sempre tingui ganes de fer el nivell següent:

- **Guanyar** puja el grau segons les estrelles: ★ +0,5, ★★ +0,6, ★★★ +0,7
  (`STEP_UP`). **Perdre** el baixa 1,4.
- **La tendència pesa més que una partida** (desembre del 2026): amb les
  darreres 5 partides (a partir de 4), si n'has guanyat més del 85 %, cada
  victòria puja a més 0,15 per la mitjana d'estrelles d'aquestes partides
  (`TREND_STEP`): una partida excepcional sola puja com a molt 0,7, i el que
  fa pujar més és jugar bé de manera seguida. Si n'has guanyat menys del
  60 %, cada derrota baixa 0,4 més. Abans, ★★★ pujava 1,4 + 0,4. Amb les
  estrelles més fàcils, el grau puja **més a poc a poc** que abans (simulació
  de 40 nivells amb 6 llavors: el jugador automàtic «senzill» arriba al
  grau ~34 a la partida 40, abans ~44; salt mitjà 0,97, abans 1,26).
- **Dents de serra**: de cada sis nivells, el cinquè és difícil (objectiu
  ×1,1, «Nivell difícil» amb una flama a l'entrada) i el sisè, de descans (×0,85,
  «Nivell de descans», amb una fulla).
- **Nivells Supercrack, amb més números** (`isSupercrack`, `nivells.ts`;
  desembre del 2026): un de cada cinc nivells a partir del 15 (15, 20, 25…:
  després del primer capítol) té fitxes de més números. Quants, a l'atzar
  (sempre els mateixos per a cada nivell) segons la mida del tauler
  (`boardSizeOf`): els **petits** (fins a 45 caselles: rombe, te, ziga-zaga,
  escaire, escala, campana), l'**1–4**; els **mitjans** (46–55), l'1–4 o
  l'1–5; els **grans** (56 o més: quadrat, octàgon, copa, arc), de l'1–4 a
  l'1–6. Hi ha més números per combinar i és més difícil fer cadenes:
  l'objectiu (i el del Remigi: fitxes a baixar, trios…) es multiplica pel
  factor mesurat amb els robots per a la mida i els números
  (`numbersFactor`, claus `petit4`, `mitja5`, `gran6`…, que el recalibratge
  torna a mesurar). Un Supercrack no és mai de descans (si li tocava, és
  normal); si li tocava ser difícil, també té el ×1,1.
  - **Al camí**, el nivell té un halo vermell i una pastilla a sota amb una
    fitxa esquerdada per un llamp i els números («1–5»). A la finestra del
    nivell i a l'entrada: «Nivell Supercrack · fitxes de l’1 al 5».
  - Les ajudes i l'impuls per a les ★★★ hi funcionen igual.
  - Primer recalibratge per mida (`docs/REMICRACK-CALIBRATGE.md`): petit
    1–4 ×0,90; mitjà 1–4 ×0,80, 1–5 ×0,75; gran 1–4 ×0,80, 1–5 ×0,70, 1–6
    ×0,70. Als taulers petits, l'1–4 fa perdre pocs punts als robots (0,92).
  - Abans (la primera versió, el mateix dia) era un cada 30 nivells (29:
    1–4, 59: 1–5, 89: 1–6) i mai en una forma estreta.
  - Mesura prèvia a les formes amples (bots, mitjana de punts respecte de
    l'1–3; cap partida encallada):

    | Números | Atzar | Hàbil |
    |---|---|---|
    | 1–4 | ×0,85 | ×0,84 |
    | 1–5 | ×0,80 | ×0,77 |
    | 1–6 | ×0,74 | ×0,71 |
- **Ningú no s'encalla**: dos intents fallats seguits donen 3 moviments de
  més; el tercer, a més, un objectiu un 20 % més baix.
- **L'habilitat compta** (desembre del 2026): l'objectiu és una fracció de
  la mitjana del jugador automàtic que tria a l'atzar, per a l'ajuda d'aquell
  grau (`BOT_MEAN`): el **50 %** al grau 0 i fins al **90 %** al grau 24,
  per el factor de la forma i el dels elements del nivell. L'ajuda de les
  peces noves baixa del 10 % (grau 0) a cap (grau 20). L'objectiu no baixa
  mai en pujar de grau. Abans era el 32–55 % d'una mitjana inflada per les
  cadenes (fins a ×13): passar depenia sobretot de la sort.
- **Sense replà**: a partir del grau 24, un moviment menys cada 6 graus, fins
  a 16.
- Pistes: 2 als graus 0–3, 1 als graus 4–7 i cap a partir del 8.
- Corba mesurada als **nivells reals** (desembre del 2026: 22 nivells entre
  l'1 i el 40, amb la seva forma, els seus elements i els de Nadal; 16
  partides per nivell, grau i jugador). «Atzar» tria a l'atzar entre les
  jugades que combinen; «hàbil», la que esborra més línies (les dobles):

  | Grau | Passa: atzar / hàbil | ★★★: atzar / hàbil |
  |---|---|---|
  | 0 | 100 % / 100 % | 86 % / 100 % |
  | 8 | 98 % / 100 % | 51 % / 100 % |
  | 16 | 95 % / 100 % | 19 % / 97 % |
  | 24 | 83 % / 100 % | 3 % / 80 % |
  | 30 | 80 % / 100 % | 3 % / 75 % |

  Qui tria bé passa sempre i la diferència són les ★★★. El marc és la forma
  més dura (al grau 24, l'atzar en passa el 25–56 %). Amb el 115 % d'abans,
  des del grau 16 el de l'atzar passava del 0 al 70 % segons el nivell,
  l'hàbil gairebé no feia ★★★ i al marc ni l'hàbil arribava sempre a
  l'objectiu (25–50 %): una persona, entremig, costava que fes una estrella.
- Ajuda discreta: a partir de mitja partida, si vas per sota del 80 % del
  ritme necessari, les peces noves encaixen una mica més.
- Repetir un nivell ja superat no canvia res, només el rècord.
- **Impuls per a les ★★★** (`remicrack/impuls.ts`, desembre del 2026): un
  nivell acabat sense ★★★ (perdut, o guanyat amb ★ o ★★) dona un impuls al
  proper intent d'aquell nivell:
  - **1r intent nou**: una **Cadenes potenciades** de regal (l'ajuda de la
    barra, «Regal: Cadenes potenciades» en començar), que el jugador fa
    servir quan vol. Només un cop per nivell (`gifted`), i només quan es
    torna a jugar de debò (en començar la partida, `takeChainGift`).
  - **Des del 2n**: comodins de regal al tauler d'inici (`giftJokers`),
    segons la distància a ★★★ (el millor intent, en fracció dels punts de
    ★★★): 1 si s'hi ha quedat a prop (menys del 10 %), 2 a mitja distància,
    3 si queda lluny, i un més per cada intent de més, fins a 3 (2 si
    l'objectiu ja és un 20 % més baix pels intents fallats).
  - Es veu a la finestra del nivell i a l'entrada («Impuls per a les ★★★:
    Cadenes potenciades de regal» o «2 comodins de regal») i a l'historial
    (`impuls`). S'oblida amb ★★★; es recorden els 12 darrers nivells provats
    (`remigi:remicrack:impuls`).
  - Abans (primera versió, el mateix dia) el 1r intent nou feia valer les
    cadenes un 10–30 % més tot el nivell, de manera automàtica: el jugador
    gairebé no ho notava. Ara és una ajuda que decideix ell.
  - Mesurat amb els robots (`gameReport(..., boost)`, 3 formes, 24 partides
    per variant; augment de la mitjana de punts, atzar / hàbil):

    | Impuls | Atzar | Hàbil |
    |---|---|---|
    | cadenes ×2 durant 3 jugades | +10 % | +6 % |
    | cadenes ×2 durant 4 jugades | +12 % | +7 % |
    | cadenes ×2 durant 5 jugades | +15 % | +9 % |
    | 2 comodins | +7 % | +14 % |
    | 3 comodins | +16 % | +18 % |
    | cadenes ×2 durant 4 jugades i 2 comodins | +24 % | +24 % |

    El moment de les jugades potenciades és a l'atzar: una persona que la fa
    servir quan el tauler està a punt d'encadenar en treu més. Cap impuls sol
    tanca els 37,5 % que van de ★ a ★★★: les ★★★ s'han de guanyar, però cada
    intent queda més a prop.

### Calibratge de les formes de 9×9 (generador v1, històric)

Aquestes formes ja no surten (el generador v2 fa servir les 18 formes de 8×8
de la taula de dalt), però el quadrat de 9×9 continua sent la referència del
grau.

`src/remicrack/calibratge.test.ts` (lent; `RC_CALIBRATGE=1 npx vitest run
src/remicrack/calibratge.test.ts`). Referència, al quadrat de 9×9, 400 inicis
per variant, ajuda del nivell 1 i primera jugada a l'atzar entre les que
puntuen (l'enunciat donava 14/18/23 jugades i 14,5/28,3/45,5 %):

| Números | Jugades inicials | ★★★ al 1r moviment |
|---|---|---|
| 1–6 | 14,4 | 17,5 % |
| 1–5 | 18,2 | 23,0 % |
| 1–4 | 24,2 | 44,0 % |

La mateixa comparació sobre cada silueta dels nivells 1–100 (objectiu 6.000):

| Família | 1–6 | 1–5 | 1–4 | Triat |
|---|---|---|---|---|
| Cantonades | 12,4 · 10,2 % | 15,7 · 19,7 % | 20,5 · 31,6 % | 6 |
| Terrasses | 12,1 · 10,8 % | 15,4 · 18,4 % | 20,2 · 37,1 % | 5 |
| Corona | 11,2 · 11,0 % | 14,3 · 14,8 % | 18,5 · 30,5 % | 5 |
| Finestres | 9,1 · 4,8 % | 11,6 · 19,5 % | 15,1 · 33,5 % | 5 |
| Rellotge | 8,2 · 3,0 % | 10,3 · 10,5 % | 13,7 · 20,3 % | 5 |
| Pont | 6,6 · 2,0 % | 8,3 · 5,0 % | 10,5 · 11,7 % | 4 |
| Copa | 7,1 · 2,0 % | 8,9 · 3,7 % | 11,5 · 10,0 % | 4 |
| Creu | 7,1 · 1,2 % | 8,8 · 4,7 % | 11,4 · 11,7 % | 4 |
| Passadís | 6,4 · 1,0 % | 7,8 · 4,5 % | 10,5 · 6,0 % | 4 |

(jugades inicials de mitjana · ★★★ al primer moviment). Criteri: al voltant de
10 jugades o més per triar, i victòries automàtiques per sota del quadrat obert.

Partides de 20 moviments sense ajuda (el cas més difícil), objectiu del
sostre (20.400) pel factor, 80 partides per família. Dos jugadors: un que
tria a l'atzar entre les jugades que puntuen i un que prioritza les línies i
els daus que es veuen abans de moure. Es fa servir la **mediana**: una cascada
excepcional dispara la mitjana. El factor surt de la mediana de cada família
respecte del quadrat obert, arrodonit i acotat entre ×0,85 i ×1,1 perquè no hi
hagi salts bruscos entre nivells veïns (que alternen formes obertes i
estretes; abans d'ajustar-lo, el percentatge de victòries anava del 65 % de
les cantonades al 95 % de la corona).

| Família | Mediana (atzar · línies) | Passa (atzar · línies) |
|---|---|---|
| Obert | 49.950 · 40.460 | 89 % · 90 % |
| Cantonades | 38.203 · 39.226 | 77 % · 77 % |
| Terrasses | 68.169 · 53.005 | 90 % · 86 % |
| Corona | 62.088 · 63.348 | 85 % · 89 % |
| Finestres | 54.737 · 53.028 | 85 % · 83 % |
| Pont | 46.142 · 45.768 | 83 % · 83 % |
| Passadís | 36.611 · 33.908 | 79 % · 79 % |
| Creu | 49.168 · 47.281 | 85 % · 83 % |
| Rellotge | 43.090 · 37.938 | 78 % · 81 % |
| Copa | 57.933 · 54.990 | 75 % · 84 % |

Cap bloqueig en cap partida. Curiosament, el jugador que prioritza les línies
visibles no fa més punts que el de l'atzar: les cascades, que no es veuen,
pesen més.

### Recalibratge automàtic

El flux `desplega.yml` agrupa les fusions a `main` durant 60 segons.
Només continua la versió vigent. El pas `Publica` de la darrera execució
reeixida de GitHub Pages marca el punt de comparació. Així, si arriba un
mapa després d’un canvi de regles, el canvi de regles compta igualment.

La llista de fitxers del motor és a `tools/pla-publicacio.sh`. Si s’extreu
lògica de joc a un mòdul nou, cal afegir-lo a la llista i executar
`bash tools/pla-publicacio.test.sh`. Els canvis exclusivament visuals,
musicals i de proves s’estalvien la simulació. Sense una referència vàlida
es recalibra per precaució. La drecera manual `recalibra-remicrack.yml`
demana el mateix flux amb el recalibratge forçat.

Quan correspon, abans de compilar el lloc, el flux fa jugar
els dos jugadors automàtics (`tools/recalibra-remicrack.ts`, `npm run
recalibra`, uns 12 minuts amb 4 nuclis) i torna a calcular:

- `botMean`: la mitjana del de l'atzar al 9×9 de referència per a cada ajuda
  (60 partides);
- `familyFactor`: el factor de cada forma (medianes sense ajuda, 60
  partides per jugador);
- `targetEffect`: el factor de cada element, també els de Nadal, la neu i el
  glaç (al quadrat, grau 12, 30 partides per jugador; relació^0,85 si fa
  baixar els punts i ^0,5 si els fa pujar).

Els valors van a `apps/web/src/remicrack/calibrat.ts` (generat: no s'edita a
mà) i les taules, a `docs/REMICRACK-CALIBRATGE.md`. Les llavors són fixes:
amb el mateix codi surt el mateix, i si els números no canvien no es desa
res. Si canvien, es comproven els tipus i les proves, es compila i es
desen els valors a main amb el testimoni de GitHub Actions. Es publica una
sola vegada. Si falla el recalibratge, la validació o el desat, es manté
la versió publicada anterior. Un
element o una forma nous fan servir 1 i 0,6 fins que es recalibren. La
fracció de l'objectiu (50 %–90 %) i la corba no són automàtiques: es
comproven amb `RC_PART=corba` (`calibratge.test.ts`). Les taules d'aquest
document són les de la darrera revisió a mà; les vigents, les de l'informe.

### Calibratge dels taulers rics i les jugades dobles (desembre del 2026)

Quadrat de 9×9 de referència, 20 moviments, 60–80 partides per valor.
Mitjana del jugador a l'atzar: 30.500 sense ajuda, 34.900 (5 %), 39.800
(10 %), 43.000 (15 %); el que tria les dobles, uns 50.000 sense ajuda (un
60 % més). Abans (cadena fins a ×13, també per línies): 58.400–139.400, i
amb ajuda el de l'atzar fins i tot superava el «bo».

D'on surten els punts de cada moviment (sense ajuda): la jugada que es
tria fa 940 punts a l'atzar i 1.840 triant les dobles (el 95 % de les
jugades d'aquest jugador són dobles, el 43 % de les de l'atzar); la cadena,
uns 650. Abans, la cadena en feia 3.100 (×13 i per línies) i ofegava la
diferència.

Sense ajuda, percentils de punts en 20 moviments: atzar p10 16.500, mediana
30.000, p90 42.500; hàbil p10 30.100, mediana 47.400, p90 70.600.

## Elements (generador v3)

Trenta elements, més els de temporada (dos per Nadal i dos per al gener; `remicrack/elements.ts`), que fan que cada nivell sigui
diferent. Les regles generals no canvien: un element especial només actua
quan forma part del trio o l'escala (o, si no combina, quan el toca un raig o
una combinació al costat).

| Grup | Element | Què fa |
|---|---|---|
| Obstacle | Bloc gris | No cau, no es mou ni combina. Només el trenca un raig. |
| Obstacle | Caixa | Cau i no combina. Es trenca amb una combinació al costat o un raig. |
| Obstacle | Caixa reforçada | Com la caixa, però li calen dos cops. |
| Obstacle | Gel | La fitxa combina però no es pot moure. El primer raig trenca el gel. |
| Obstacle | Cadena | La fitxa no es mou ni cau. S'allibera amb una combinació al costat o un raig. |
| Obstacle | Molsa | Si en un moviment no la toques, s'escampa a una fitxa veïna. |
| Obstacle | Teranyina | La peça que hi és queda enganxada fins que l'esborres. |
| Obstacle | Compte enrere | Si arriba a zero, esclata i perds 3 moviments. |
| Obstacle | Fitxa tapada | No se'n veu el color ni el número fins que hi ha una combinació al costat. |
| Obstacle | Camaleó | Canvia de color a cada moviment. |
| Ajuda | Comodí | Fa de qualsevol color i número; en una combinació esborra les dues diagonals. |
| Ajuda | Bomba | En una combinació, esborra el quadrat de 3×3. |
| Ajuda | Fletxa | En una combinació, esborra tota la fila (↔) o la columna (↕). |
| Ajuda | Llamp de color | En una combinació, esborra totes les fitxes del seu color. |
| Ajuda | Número daurat | En una combinació, esborra totes les fitxes amb el seu número. |
| Ajuda | Pinzell | En una combinació, pinta del seu color les fitxes veïnes. |
| Ajuda | Remolí | En una combinació, barreja les peces del voltant. |
| Ajuda | Fitxa ×2 | En una combinació, dobla els punts d'aquell pas. |
| Ajuda | Dau trucat | Quan esclata, esborra la fila i la columna, en creu. |
| Ajuda | Ou | No combina; amb dos cops es trenca i en surt un comodí. |
| Casella | Casella daurada | Les combinacions que hi passen valen el doble. |
| Casella | Rajola bruta | Es neteja esborrant-hi una peça: +100 punts. |
| Casella | Mirall | Un raig que hi passa esborra també la perpendicular. |
| Casella | Portals | Les peces dels dos portals es poden intercanviar com si fossin veïnes. |
| Casella | Cinta transportadora | A cada moviment, les peces de la fila avancen una casella. |
| Casella | Font de daus | Cada 4 moviments, la fitxa que hi ha es converteix en un dau. |
| Objectiu | Clepsidra | Si l'esborres, +2 moviments, com a molt +2 per jugada (en una cascada en podien caure diverses). Com a molt una al tauler alhora, i n'entren poques (0,2 % de les peces noves): amb els taulers rics i l'1–4, se n'esborraven tantes que la partida guanyava més moviments dels que gastava (mediana d'1,2 milions de punts). |
| Objectiu | Gerro | No combina; fes-lo baixar fins a baix de tot: +500 punts. |
| Objectiu | Clau i cadenats | Fes baixar la clau fins a baix: obre tots els cadenats (+100 cada un). |
| Objectiu | Cofre | Amb tres cops s'obre: en surten un comodí i dos daus. |
| Nadal | Bombeta de l'arbre | Vermella, blava, groga o negra: fa de qualsevol fitxa del seu color (qualsevol número, només aquell color). |
| Nadal | Estrella de Nadal | No combina ni té cap altra utilitat; si un raig de fila o columna hi passa, esclata tot el tauler. Una per partida. |
| Gener | Llufa dels Innocents | Vermella, blava, groga o negra: fa de qualsevol fitxa del seu color. Quan s'esborra, penja totes les fitxes del seu color de la seva fila i la seva columna (+75 cada una), en cadena. |
| Gener | Tortell de Reis | Com l'estrella: un raig el desperta i esclata tot el tauler (valor ×50); després hi deixa tres comodins (els tres Reis). Un per partida. |
| Febrer | Confeti de Carnestoltes | Vermella, blava, groga o negra: fa de qualsevol fitxa del seu color. Quan s'esborra, el confeti s'escampa per les dues diagonals i s'emporta les fitxes del seu color (+75 cada una), en cadena. |
| Febrer | Cor de Sant Valentí | Com l'estrella: un raig el desperta i esclata tot el tauler (valor ×50); després hi deixa dues fitxes ×2. Un per partida. |
| Clima (març–novembre) | Bassal, boira, fulles | Tapen la fitxa de sota (no combina) fins que un cop els treu (combinació al costat o raig). |
| Clima (maig–agost) | Sorra | Com el glaç: dos cops (al primer s'esquerda). |
| Gener 2027 (després, a l'aleatori) | Ninot de neu | Obstacle fix (1–2 a les files de dalt). Cada 3 moviments tira una bola de neu a una fitxa de prop, que queda tapada de neu. Es fon amb dos cops (combinació al costat o raig). |
| Gener 2027 (després, a l'aleatori) | Pala de neu | En una combinació, treu un cop a tots els obstacles de la seva fila i la seva columna (+40 cada un; destapa les tapades; no toca estrelles, gerros, claus ni cadenats). |
| Festa del dia | Fitxa de festa | Una sola, el dia de la festa, al primer nivell nou que es juga. En una combinació fa l'efecte de la festa i suma +300 (vegeu «Festes del dia»). |

Simplificacions respecte de la proposta: els portals no teletransporten
peces, només fan veïnes les dues caselles; la clau i el cofre donen punts en
lloc de ser obligatoris. Els gerros i les rajoles brutes són obligatoris
només als nivells que en porten l'objectiu (secció «Objectius dels nivells»).

### Calendari de temporades (cada any)

La base dels elements de cada mes és `SEASON_CALENDAR` (`elements.ts`): una
entrada per mes, amb dos elements principals, que tornen cada any sense
tocar res.

| Mes | Temporada | Element gran (`star`) | Element comú (`bulb`) | Peu del camí |
|---|---|---|---|---|
| Desembre | `nadal` | Estrella de Nadal | Bombeta de l'arbre | «Nadal» |
| Gener | `gener` | Tortell de Reis | Llufa dels Innocents | «Reis i llufes» |
| Febrer | `febrer` | Cor de Sant Valentí | Confeti de Carnestoltes | «Carnestoltes i Sant Valentí» |

- **L'element gran**: un de sol per partida, a les tres primeres files; no
  combina; un raig de fila o columna el desperta i fa esclatar tot el
  tauler, amb el valor de cada fitxa per 50 (`isStar`).
- **L'element comú**: surt en lloc dels daus (`dicedAsBulbs`), d'un dels
  quatre colors, i fa de qualsevol número del seu color (`isBulb`); quan
  s'esborra fa el seu efecte, que dona punts.
- `seasonOf(date)` diu la temporada d'una data (la del mes al calendari, o
  cap); `withSeason` hi afegeix els dos elements a tots els nivells;
  `seasonOfPieces` reconeix la temporada d'una partida desada, que es queda
  amb els seus elements encara que canviï el mes.
- **Per afegir un mes**: un `SeasonId` nou, els dos elements a `ELEMENTS`
  (amb el grup de la temporada, `GROUP_NAMES`), el dibuix
  (`RemiCrackPeces.tsx`), el so (`so.ts`), l'efecte al motor si és nou, i la
  línia del calendari. Fins que el recalibratge automàtic els mesuri, el
  factor de l'objectiu és el del bessó (`TWIN` a `elements.ts`).

### Gener: la llufa dels Innocents i el tortell de Reis

Tot el gener (`seasonOf` = `gener`), en lloc dels de Nadal:

- **Llufa dels Innocents** (`special: 'llufa'`): un ninot de paper retallat
  del color de la fitxa, penjat d'una agulla, sobre paper de llibreta. Surt
  com la bombeta (3–4 en començar, les que serien daus i un 2 % de les
  noves) i fa de qualsevol número del seu color. Quan s'esborra (en un trio,
  una escala o tocada per un raig) **s'enganxa** a totes les fitxes del seu
  color de la seva fila i la seva columna (no als comodins ni a les tapades),
  que se'n van amb ella; si alguna és una altra llufa, fa el mateix, en
  cadena (`clearSet`, `Burst.hooks`). Cada fitxa penjada suma
  `POINTS.llufa` = 75 punts, fora del multiplicador, amb el rètol «N fitxes
  penjades per les llufes (+…)». A la pantalla, de la llufa en surten
  llufes petites que volen en arc cap a cada fitxa penjada, que desapareix
  quan li arriba (`.rc-llufa-vol`); sona a paper i a la tonada de burla
  (`sfx.llufa`). Amb «reduir el moviment», les llufes surten quietes damunt
  de les fitxes.
- **Tortell de Reis** (peça `tortell`): fa com l'estrella (un per partida, el
  desperta un raig, esclata tot el tauler amb el valor ×50; el tortell gran
  creix i es dissol), però en acabar **hi deixa tres comodins** (els tres
  Reis, `POINTS.reis`) en fitxes normals a l'atzar del tauler nou
  (`ClearStep.reis`); el rètol ho diu. Sona una fanfàrria en sol major.
- Sense nadala: sona la melodia del capítol. Factors de l'objectiu: els del bessó (bombeta i
  estrella) fins al proper recalibratge automàtic, que ja els inclou.

### Febrer: el confeti de Carnestoltes i el cor de Sant Valentí

Tot el febrer (`seasonOf` = `febrer`):

- **Confeti de Carnestoltes** (`special: 'confeti'`): una fitxa del seu color
  amb serpentines i paperets que volen. Surt com la llufa (3–4 en començar,
  les que serien daus i un 2 % de les noves) i fa de qualsevol número del seu
  color. Quan s'esborra, el confeti s'escampa per les **dues diagonals** i
  s'emporta totes les fitxes del seu color que hi troba (no comodins ni
  tapades; si n'hi ha una altra de confeti, en cadena). Cada fitxa
  enconfetiada suma `POINTS.llufa` = 75, amb el rètol «N fitxes
  enconfetiades (+…)».
- **Cor de Sant Valentí** (peça `cor`): com l'estrella (un per partida, el
  desperta un raig, esclata tot el tauler amb el valor ×50, i el cor gran
  batega i es dissol), però en acabar **hi deixa dues fitxes ×2**
  (`POINTS.cors`, `ClearStep.cors`, `special: 'doble'`).
- Factors de l'objectiu: els del bessó (bombeta i estrella) fins al
  recalibratge. Proves: `febrer.test.ts`.

### El clima del mes

`WEATHER_CALENDAR` (`elements.ts`) diu quins elements de clima tapen part del
tauler cada mes (`withCover`: el primer al nivell 2 i cada 5, el segon al 5 i
cada 5). Les cobertes (`COVER_HP` a `remicrack.ts`) tapen la fitxa de sota,
que no combina fins que s'esborra la coberta amb els cops que calguin (una
combinació al costat o un raig):

| Mes | Clima | | Mes | Clima |
|---|---|---|---|---|
| Gener | neu, glaç | | Juliol | sorra, bassal |
| Febrer | glaç, boira | | Agost | sorra, bassal |
| Març | bassal, boira | | Setembre | fulles, bassal |
| Abril | bassal, boira | | Octubre | fulles, boira |
| Maig | bassal, sorra | | Novembre | fulles, boira |
| Juny | sorra, bassal | | Desembre | neu, glaç |

- **Bassal** (1 cop): aigua de pluja amb gotes que fan rodones.
- **Boira** (1 cop): un vel gris que difumina la fitxa.
- **Sorra** (2 cops): una duna; al primer cop s'esquerda.
- **Fulles** (1 cop): un pilot de fulles de tardor.
- **Neu** (1 cop) i **glaç** (2 cops): vegeu «Neu i glaç».

Les partides desades es queden amb el seu clima. Les propostes de clima amb
mecànica pròpia (vent, sol, tempesta…) són a `docs/REMICRACK-MES.md`.

### Elements nous de cada mes

Cada mes n'estrena dos (`MONTHLY_ELEMENTS`, `withMonthly`): **durant el seu
mes**, cada nivell des del 4 (`MONTHLY_FROM_LEVEL`) en porta un, alternant; **a
partir del mes següent**, entren a l'aleatori: un de cada tres nivells, més o
menys, en porta un de tots els dels mesos anteriors. Gener del 2027: el
**ninot de neu** i la **pala de neu** (taula d'elements). El factor de
l'objectiu és 1 fins que el recalibratge automàtic els mesuri.

### Festes del dia

`remicrack/festes.ts`: el calendari de festes (`FESTES`), que torna cada any.
Les de data fixa (`md`) i les mòbils, comptades des de Pasqua (`easter`,
algorisme de Meeus). Tot l'any (si una mòbil cau el dia d'una de data fixa,
passa la fixa):

| Festa | Data | Peça | Efecte |
|---|---|---|---|
| Santa Llúcia | 13-12 | Espelma de Santa Llúcia | color |
| Nit de Nadal | 24-12 | El tió | 8 campanades |
| Nadal | 25-12 | L'escudella | esclat (5×5) |
| Sant Esteve | 26-12 | Els canelons | creu (fila i columna) |
| Sants Innocents | 28-12 | La innocentada | 6 campanades |
| Cap d'Any | 31-12 | Els dotze grans de raïm | 12 campanades |
| Any Nou | 01-01 | El cava | esclat (5×5) |
| Cavalcada de Reis | 05-01 | El fanalet | creu |
| Reis | 06-01 | La corona dels Reis | color |
| Sant Antoni | 17-01 | La ferradura dels Tres Tombs | creu |
| La Candelera | 02-02 | L'espelma de la Candelera | color |
| Dijous Gras | Pasqua −52 | La botifarra d'ou | esclat (5×5) |
| Carnestoltes | Pasqua −50 (4 dies) | La màscara de Carnestoltes | 10 campanades |
| Dimecres de Cendra | Pasqua −46 | La sardina | creu |
| Santa Eulàlia | 12-02 | La creu de Santa Eulàlia | creu |
| Sant Valentí | 14-02 | La carta d'amor | color |
| Sant Josep | 19-03 | La crema catalana | esclat (5×5) |
| Diumenge de Rams | Pasqua −7 | El palmó | creu |
| Pasqua | Pasqua | L'ou de Pasqua | 10 campanades |
| Dilluns de Pasqua | Pasqua +1 | La mona de Pasqua | esclat (5×5) |
| Sant Jordi | 23-04 | La rosa i el llibre | creu |
| Corpus | Pasqua +60 | L'ou com balla | 8 campanades |
| Revetlla de Sant Joan | 23-06 | El petard | esclat (5×5) |
| Sant Joan | 24-06 | La coca de Sant Joan | creu |
| Sant Pere | 29-06 | La clau de Sant Pere | color |
| Festa Major d'Agost | 15-08 | El drac de foc | 12 campanades |
| Diada Nacional de Catalunya | 11-09 | La senyera | creu |
| La Mercè | 24-09 | El castell | esclat (5×5) |
| La Castanyada | 31-10 | La paperina de castanyes | 10 campanades |
| Tots Sants | 01-11 | El panellet | color |
| Sant Martí | 11-11 | El vi nou | creu |
| Santa Cecília | 22-11 | La nota musical | 8 campanades |
| Sant Andreu | 30-11 | El primer torró | esclat (5×5) |

- **Un nivell per dia**: el primer nivell **nou** que es comença el dia de la
  festa porta una fitxa de festa (`special: 'festa'`, amb un medalló daurat i
  el dibuix de la festa) i, a la finestra del nivell i a la partida, el nom de
  la festa («Avui és Sant Antoni!»). Si es torna a provar el mateix nivell
  aquell dia, la torna a portar; els altres nivells del dia, no. Si aquell dia
  no es juga, no es guarda (`festaForLevel`, marca a
  `remigi:remicrack:festa`). La partida desada la conserva (`SavedGame.festa`).
- En una combinació, la fitxa fa l'efecte de la festa (`campanades`: N fitxes
  a l'atzar reproduïble; `creu`: fila i columna; `esclat`: un quadrat;
  `color`: totes les del seu color), +300 punts, amb rètol i so de campanes.
- Al peu del camí, «Avui, …» el dia de la festa.

### Nadal (tot el desembre)

Per Nadal (`isChristmasDate`: tot el desembre), **tots els
nivells** porten els dos elements de Nadal, a més dels seus (`withSeason`,
`CHRISTMAS_ELEMENTS`), i **les bombetes surten en lloc dels daus**: els daus
de l'inici i els que entrarien (`Spawn.bulbs`, `BoardOptions.bulbs`,
`dicedAsBulbs`). Només hi ha daus si els fa un element (font, cofre, dau
trucat) o en l'últim recurs d'un tauler sense jugades.

- **Bombetes de l'arbre** (3–4 en començar, més les que serien daus, i un 2 %
  de les peces noves): una
  fitxa amb una bombeta del seu color en lloc del número. En un trio fa de
  qualsevol número (i compta pel seu color); en una escala, del número que
  falti del seu color. No es pinta (pinzell) ni l'esborra el número daurat.
  Es col·loquen on no facin cap combinació.
  **Esclata** (13 de desembre del 2026) quan s'esborra en un trio o una
  escala o la toca un raig (de combinació, de dau, de fletxa o de mirall):
  trenca totes les peces del voltant (les 8 veïnes, com la bomba), i les
  bombetes veïnes esclaten també, en cadena (`clearSet`). Amb gel o cadena
  només perd la protecció i no esclata. A la pantalla, una ona de llum del
  color de la bombeta (blanca la negra) s'obre sobre les nou caselles i les
  veïnes es trenquen una mica després; sona a vidre que es trenca i un cop
  sord (`sfx.bulb`). El pas ho porta a `ClearStep.bulbs`.
- **Estrella de Nadal**: una sola per partida, a les tres primeres files, i
  no n'entra cap més. Cau com una peça, però no es mou ni combina. Només la
  desperta un **raig** de fila o columna (el d'una combinació, el d'un dau,
  una fletxa o un mirall): llavors esclata tot el tauler (les fitxes amb gel
  o cadena, senceres; les caixes, també; l'ou i el cofre perden un cop). Una
  bomba, les diagonals del comodí o la creu no la desperten.
  A més dels punts de la jugada, l'estrella suma el **valor de totes les
  fitxes que esborra, per 50** (`POINTS.starValue`, `removedValue`: el número
  de cada fitxa, el de sota la neu i el glaç, la cara dels daus i 3 per
  bombeta), després del multiplicador de cadena: uns 8.000 punts amb el
  tauler ple de l'1 al 3 (abans, per 5: uns 900, que gairebé no es notaven;
  per 25 amb l'1–5, uns 4.500). Sobre el tauler surt un rètol daurat i gran:
  «★ +8.200 · Estrella de Nadal».
  L'esclat (`clearTimeline`, `.rc-estrella-gran`): quan el raig la toca i
  passa una pausa (`STAR_PAUSE_MS`), una estrella daurada surt de la seva
  casella i creix fins als costats del tauler (`STAR_GROW_MS`); després
  s'encongeix girant mentre es dissol (`STAR_SHRINK_MS`) i, darrere seu,
  desapareixen totes les peces alhora (amb un ressò curt d'anell a anell). Amb
  «reduir el moviment», l'estrella gran surt quieta i mig transparent.
- Calibratge (quadrat, grau 12, 40 partides per jugador), amb les bombetes
  en lloc dels daus i els taulers rics: bombetes ×0,45 de punts (sense els
  daus que travessen es fan molts menys punts), estrella ×1,13, totes dues
  ×0,54. Factors de l'objectiu: bombeta 0,5 i estrella 1,1 (×0,55; abans,
  0,57 i 1,05). Des que les bombetes esclaten (13 de desembre del 2026), fan
  més punts: el recalibratge automàtic va mesurar un factor de Nadal d'1,27
  (abans 0,69), i l'objectiu dels nivells de Nadal puja. El factor de Nadal es
  multiplica fora del límit de 0,75–2,5 dels altres elements
  (`elementsFactor`).
- Comprovació del recalibratge del 9 de desembre del 2026 (bombeta 0,6 → 1,1;
  estrella 1,15): 10 nivells reals (del 3 al 30), graus 4 i 10, els dos
  jugadors automàtics, cada nivell amb i sense els elements de Nadal. La
  mediana de punts en vegades l'objectiu surt igual amb Nadal i sense: 2,95
  contra 3,07 al grau 4, i 2,40 contra 2,49 al grau 10 (Nadal, un 4 % més
  difícil). Amb el factor d'abans (0,69), els nivells de Nadal haurien estat
  gairebé el doble de fàcils. La resta del calibratge (`botMean`, formes i
  altres elements) no va canviar: les llavors són fixes i el motor només havia
  canviat per a les bombetes.
- **La nadala**: una melodia de piano pròpia (`nadala.ts`), en sol major i a
  ritme de vals, sona en bucle al camí i a les partides. El botó de la nota
  musical (a dalt, al camí i a la partida) la silencia; es recorda
  (`remigi:remicrack:musica`). S'atura amb l'app amagada.
- Una partida desada amb bombetes o l'estrella les conserva encara que
  s'acabi el desembre.

### Neu i glaç

Alguns nivells tenen una part del tauler tapada (`levelCover`, `withCover`):
**neu** al nivell 2 i cada 5 (2, 7, 12…) i **glaç** al 5 i cada 5 (5, 10,
15…). És una placa de caselles seguides (dues o tres files, a la meitat de
baix) on no es veu la fitxa: cada casella és una peça `neu` o `glac` que
guarda la fitxa de sota (`under`). No es mouen ni cauen (fan de terra). Una
combinació just al costat o un raig de fila o columna hi fan un cop: la neu
es trenca amb un, el glaç amb dos (el primer l'esquerda); llavors la fitxa
de sota queda al seu lloc i ja pot combinar. El martell i l'estrella les
treuen senceres. Calibratge (amb els taulers rics): neu ×0,95 i glaç ×0,92
de punts; factors 0,95 i 0,95 (abans, glaç ×0,82 i factor 0,85).

### Elements al camí

Al camí, al costat del nivell on surt per primera vegada cada element hi ha
la seva peça amb el nom (`debutsAt`): en temporada, els seus dos elements al
nivell 1 (per Nadal, la bombeta i l'estrella; al gener, la llufa i el tortell); la neu al 2, el glaç al 5 i cada element de la llista al nivell que
l'introdueix (4, 7, 10…). En tocar-la, se n'obre la targeta (què és, com
funciona i un consell).

### Presentació de cada element

La primera vegada que un element surt en un nivell, abans de l'entrada es
presenta en una targeta a pantalla completa: la peça en gran, el grup
(obstacle, ajuda, casella, objectiu o Nadal), **què és**, **com funciona** i
un **consell** (`ELEMENTS[id].text`, `how` i `tip`). Si un nivell en porta
uns quants de nous, surten un rere l'altre. Els ja presentats es desen
(`remigi:remicrack:vistos`). A l'entrada, cada element es pot tocar per
tornar a veure'n la targeta; l'ajuda (?) mostra les targetes dels elements
del nivell i la llista dels altres que ja coneixes.

### Disseny

Les fitxes que ajuden porten un medalló blanc amb la icona (del color de la
fitxa) i una vora daurada amb un reflex que les travessa. Obstacles: bloc de
pedra esquerdat, caixa de taulons, caixa reforçada amb bandes i cantoneres de
ferro, cadena de baules d'acer en aspa, gel translúcid. Camaleó amb un ull i
la vora que canvia de color; portal amb un remolí que gira; mirall amb marc
platejat; gerro i clau amb una fletxa avall. Bombeta: el vidre del seu color
que s'encén i s'apaga sobre verd d'avet; estrella daurada sobre un cel de nit
que fa pampallugues, i quan esclata, tot el tauler s'il·lumina de daurat.

### Com apareixen

- **Introducció** (nivells 4–93): el nivell 4 introdueix el primer element i,
  a partir d'allà, un de nou cada 3 nivells (el darrer, el cofre, al 91).
  L'ordre alterna els que costen i els que ajuden. El nivell que l'introdueix
  el porta **sol** (amb el mínim de peces i la targeta «Nou!» a l'entrada);
  els dos següents hi afegeixen un i dos dels ja coneguts, triats a l'atzar.
- **Quan ja hi són tots** (a partir del nivell 94): una **baralla** de les 30
  remenada a cada volta de 10 nivells, 3 per nivell. Tots surten igual de
  sovint, cap no es repeteix dins d'una volta ni entre el darrer nivell d'una
  volta i el primer de la següent. Amb 18 formes en voltes remenades, les
  variants i les posicions a l'atzar de cada partida, una mateixa combinació
  de forma i elements no torna gairebé mai.
- **Màxims**: 3 elements per nivell i 14 peces especials al tauler alhora
  (`MAX_ELEMENTS`); les que entren per dalt durant la partida (comodí, bomba,
  caixa…) tenen probabilitats petites i respecten el límit.
- Tot és reproduïble a partir del número de nivell i de la versió del
  generador (v3); les formes segueixen la seqüència de la v2. Si un element
  no hi cap (60 intents), el nivell es juga sense.
- L'entrada del nivell mostra els elements amb la seva icona; l'ajuda (?) en
  té la llista completa.

### Calibratge dels elements (desembre del 2026)

Cada element sol, al quadrat del nivell 1 i al grau 12, 30 partides per
jugador automàtic (recalculat amb els taulers rics i les jugades dobles):
la mediana de punts en vegades la del nivell sense elements (36.858; abans,
amb 50 partides i la cadena fins a ×13, 28.111 i el mirall ×2,91). L'objectiu
del nivell es multiplica per aquesta relació esmorteïda (relació^0,85 si
fa baixar els punts i ^0,5 si els fa pujar, perquè a les formes estretes
les peces que ajuden ajuden menys que al quadrat; arrodonida a 0,05; entre 0,96 i 1,06, 1; `TARGET_EFFECT`), i el producte
dels elements d'un nivell queda entre 0,75 i 2,5.

| Element | Relació | Factor | | Element | Relació | Factor |
|---|---|---|---|---|---|---|
| mirall | 2,26 | 2 | portal | 1,13 | 1,1 |
| clepsidra | 1,77 | 1,6 | font | 1,11 | 1,1 |
| comodí | 1,74 | 1,6 | cofre | 1,11 | 1,1 |
| trucat | 1,47 | 1,4 | bruta | 1,08 | 1,05 |
| daurada | 1,39 | 1,3 | cadena | 1,07 | 1,05 |
| ou | 1,32 | 1,25 | gerro | 1,07 | 1,05 |
| cinta | 1,31 | 1,25 | caixa2 | 0,95 | 0,95 |
| fletxa | 1,26 | 1,2 | molsa | 0,95 | 0,95 |
| llamp | 1,24 | 1,2 | pinzell | 0,95 | 0,95 |
| número | 1,23 | 1,2 | caixa | 0,94 | 0,95 |
| teranyina | 1,14 | 1,1 | la resta | 0,97–1,06 | 1 |

## Pantalla i pistes

- El tauler aprofita l'espai real que queda després de disposar els controls.
  En vertical, el faristol i les ajudes queden a sota. En horitzontal, a partir
  de 560 px d'amplada amb lletra estàndard, els controls passen a l'esquerra.
  La safata i les fitxes comparteixen la mateixa mida de casella en girar la
  pantalla. En navegadors sense unitats de contenidor es manté la columna original.

- El tauler mana. A dalt, una capçalera compacta: ← inici, «Nivell 12 · El
  pont» amb les deu posicions del capítol i el seu nom, ? (l'ajuda, amb
  l'explicació llarga de les regles) i el so. Sota, els moviments que queden
  (vermells i bategant quan en queden 3 o menys) i els punts amb una sola barra
  fins a ★★★, amb cada estrella al seu llindar real (62,5 %, 78 % i 100 % de la
  barra) i el valor a sota. A 360 px d'amplada es veuen alhora el tauler
  sencer, els moviments i l'objectiu.
- A dalt de tot, una **franja amb tots els tipus de fitxes especials** (els
  elements del grup «ajuda»: comodí, bomba, fletxa, llamp…; per Nadal, la
  bombeta i l'estrella). En tocar-ne una, surt la targeta que l'explica. Si
  no hi caben, la franja llisca de costat.
- El tauler és una **safata** que ressegueix les caselles actives: una capa
  quieta sota les peces, amb escaquer i contorn clar. En mode lleuger i a
  les pantalles tàctils només es perfilen les vores exteriors.
- Icones de l'aplicació (`components/icons.tsx`), no emojis: tornar, ajuda,
  altaveu (ratllat sense so), pista, dades, nivell següent, tornar a jugar,
  començar de zero, flama i fulla.
- A baix, a l'abast del polze: «Dades» (les sis estadístiques, desplegables)
  i la **Pista**.
- **Entrada del nivell**: «Nivell 12 · El pont», el capítol, la silueta,
  l'objectiu, els moviments, el rang de números i les pistes.
- **Fons** (`remicrack/fons.ts`, `screens/RemiCrackFons.tsx`): un generador
  d'escenes en SVG, amb les capes llunyanes més difuminades i una vinyeta.
  - **Un tema per capítol de 15 nivells** (`chapterTheme`): el que diu la
    història del Remi per als 10 primers (el prat amb valls, el bosc, la
    ciutat, les dunes, el mar, els cims nevats, l'espai…) i, després, un dels
    temes del títol del catàleg. El nom del capítol és el seu títol
    (`themeName`).
  - **Una escena diferent a cada nivell**: cada bloc de 10 nivells
    té un moment diferent per nivell (alba, matí, migdia, tarda, posta, capvespre, nit,
    boira, tempesta i hora daurada), en un ordre remenat per capítol (el
    nivell 1, sempre de matí), i el dibuix (serralades, illes, pins, dunes,
    edificis amb finestres enceses de nit, planetes, algues i bombolles,
    volcans, bandes d'aurora, núvols i estrelles) es genera a l'atzar a partir
    del número de nivell. El mateix nivell fa sempre la mateixa escena.
  - La safata i l'accent es posen a joc amb el tema (la safata, sempre fosca).
  - L'SVG és de 200×200 i ancorat a baix (`xMidYMax slice`): el que importa és
    a la franja central i a la meitat de baix, que es veu al mòbil i a
    l'escriptori. En canviar de nivell, el fons es fon (0,9 s).
- **El tauler respira**: cada peça té una brillantor molt suau que puja i baixa
  (4,2 s, només l'opacitat d'una capa), en una onada en diagonal. No ho fa amb
  «reduir el moviment».
- **Pista automàtica**: retirada el 13 de desembre del 2026 (el tauler no
  dona pistes d'on moure). En començar de zero s'esborra la preferència que
  en quedés (`remigi:remicrack:pista-auto`).
- **Pistes**: el joc no en dona mai sol. El botó «Pista» marca una jugada
  que combina; n'hi ha 2 per nivell als graus 0–3, 1 als graus 4–7 i cap a
  partir del grau 8 (`hintsFor`). Les que queden es
  desen amb la partida. A més, hi ha **pistes guardades** (`pista` a
  `remigi:remicrack:ajudes`, de 0 a 9, cap en començar) que es guanyen com
  una ajuda més (cofres i premis dels nivells). El botó compta les del nivell
  més les guardades i gasta primer les del nivell; quan s'acaben, les
  guardades. La finestra del nivell ho diu: «sense pistes (+2 guardades)».

## Animacions, estrelles i so

- **Intercanvi**: les fitxes llisquen fins a la casella veïna; el dau **roda**
  com un cub (gira 90° en la direcció del moviment i queda al davant la cara
  nova, un número més). Dos daus junts xoquen. Una jugada que no val fa
  tremolar les dues peces. Des del 16 de desembre del 2026, el càlcul de la
  jugada espera que s'hagi pintat l'inici del lliscament, i les peces només
  canvien de casella quan el lliscament s'ha acabat de debò (no quan ha passat
  el temps previst): a les tauletes, el càlcul aturava el navegador i el motiu
  començava amb les peces a mig camí. Després, un respir de 0,12 s abans del
  motiu.
- **Ordre de cada pas**: primer parpellegen les peces que han fet la jugada,
  després el raig de la línia surt de la combinació cap als dos costats i,
  quan ja s'ha netejat, surt del dau el raig perpendicular (lila). En una
  cadena, el rètol «Cadena N · punts ×M» és lila i més gran.
- **Motiu**: abans d'esborrar cada pas, les peces del trio o l'escala (o els
  dos daus junts) **s'aixequen una mica i s'il·luminen** (marc clar i el reflex
  de la fitxa que s'encén i s'apaga a poc a poc), sense perdre el color ni el
  número, totes al mateix ritme (cada 0,5 s): 1 s en el primer pas i 2 s en cada pas de
  **reacció en cadena**, amb el rètol «Reacció en cadena: pas N, punts ×M». Fins al
  16 de desembre del 2026 parpellejaven de cop entre el blanc i un fons buit
  (una variable de color que no existia): semblava que les peces desapareixien
  i, a la pantalla gran de la tauleta, el blanc enlluernava. Després el raig
  recorre la línia i les peces esclaten; els daus fan una explosió més gran.
  Des del 13 de desembre del 2026, una mica més lent perquè es vegi: cada
  peça esclata en 0,68 s (abans 0,52) amb un anell d'espurnes que s'obre al
  voltant de la casella, el raig avança 55 ms per casella (abans 45), els
  daus en cadena es separen 300 ms (abans 260) i les peces noves cauen en
  0,52 s (abans 0,42). L'esclat de cada peça sona a «poc» rodó amb un espetec
  petit; el dau, amb un cop sord i trossos que cauen; la bombeta, a vidre que
  es trenca. En mode lleuger i amb menys moviment, sense espurnes.
  Des del 16 de desembre del 2026:
  - Tot el ritme visual va un 13 % més lent (`FX_TIME` 1,3, abans 1,15).
  - Entre la caiguda d'un pas i el motiu del següent hi ha 0,16 s més.
  - La llum de les peces que esclaten (i de les que rep l'impacte) és el seu
    reflex que s'encén, no un filtre de brillantor, que costava de pintar a les
    tauletes.
  - Els raigs són més suaus (centre blanc al 68 %, abans al 90 %, i menys halo).
  Des del 24 de desembre del 2026, cada fitxa **es trenca en trossos del seu
  color** que giren i cauen, amb espurnes que deixen estela i una ona de xoc
  (`remicrack/espurnes.ts`, el càlcul, i `screens/RemiCrackEspurnes.tsx`, el
  dibuix). La neu i la sorra només fan pols. No dura més que abans
  (`VIDA_MAX`) i manté el límit de partícules (`MAX_PARTICULES`). El Tretigis
  el comparteix. En mode lleuger i amb menys moviment, no es dibuixa.
- **Estrelles**: la barra va fins a les 3 estrelles (×1,6 l'objectiu), amb
  una marca a cada llindar i els valors a sota (★ objectiu, ★★ ×1,25, ★★★
  ×1,6), marcats quan s'assoleixen. Una línia
  explica quan s'acaba el nivell i què val cada moviment que quedi. En
  acabar, el desglossament: punts de les jugades, moviments sobrants × 100,
  total, i què ha faltat per a cada estrella.
- **Final del nivell**, al mig del tauler, en un plafó daurat: només les
  estrelles, com als jeroglífics (cauen girant una rere l'altra, al compàs del
  so), i dos botons: «Nivell N ▶» amb la miniatura de la forma següent i
  «↻ Torna a jugar». Cap altra informació: els punts i les dades són a la
  barra i a «Dades».
- **Començar de zero**, a l'ajuda: amb confirmació, esborra el nivell, la
  dificultat, el rècord, la partida, la preferència de so i el recompte de partides amb faristol (l'historial de partides, no).
- **La cadena, la creu i l'estrella sonen amb làmines de marimba** des del 24
  de desembre del 2026 (`bar`: la nota, el parcial agut i un cop de brillantor),
  dins d'una sala petita que comparteixen (`createHall`, 0,7 s). La cadena puja
  amb cada pas i a partir del tercer porta un baix. En mode lleuger, les
  mateixes notes sense sala.
- **So** (`remicrack/so.ts`, sintetitzat amb Web Audio, es pot apagar amb el
  botó de l'altaveu): triar, intercanviar, rodar el dau, xoc de daus, jugada
  no vàlida, cada parpelleig del motiu (més agut com més llarga la cadena),
  cadena, raig de cada línia, cada peça que esclata, explosió de dau, creu,
  peces que cauen, punts, estrella nova, pista, començar, moviments sobrants,
  guanyar i perdre. A més:
  - **Cada element té el seu so quan s'activa** (`ELEMENT_SFX`): el motor
    anota a cada pas quins elements s'hi han activat (`ClearStep.events`) i la
    pantalla els fa sonar quan surt el raig, com a molt 4 per pas, un rere
    l'altre. Els que ajuden sonen brillants i cap amunt (arpegi del comodí,
    explosió de la bomba, xiulet de la fletxa, espurnes del llamp, campana del
    número daurat…); els obstacles, sords o metàl·lics (pedra del bloc, fusta
    de la caixa, vidre del gel, cadena, molsa…); les caselles i els objectius,
    amb caràcter propi (mirall, portal, cinta, font, rellotge de sorra,
    gerro, clau, cofre). Alguns en tenen dos: l'ou i el cofre (cop i
    obertura), el compte enrere (tic i alarma) i la molsa (trencar-la i
    escampar-se).
  - Una fanfàrria en començar un nivell que estrena un element, un acord en
    començar un capítol (tema de fons nou) i un batec quan queden 3, 2 i 1
    moviments.

## Ajudes

Cinc ajudes (`remigi:remicrack:ajudes`), a sota del tauler al costat de la
pista, amb les que queden en un globus; les sis, en una sola fila. Com a premi
hi ha també la **pista guardada** (`PRIZE_IDS`: les cinc i `pista`; groc ambre), que es
gasta amb el botó «Pista» quan el nivell ja no en té:

El martell i l'intercanvi s'apliquen **directament al tauler**: en triar-los,
el botó queda marcat i el tauler no canvia de lloc ni porta cap marc o rètol
al damunt (l'explicació, només per als lectors de pantalla).

- **Martell**: treu la peça que toquis (la fitxa sencera, encara que tingui
  gel o cadena; la caixa, l'ou i el cofre perden un cop). No pica el gerro,
  la clau, el cadenat ni l'estrella. Les de sobre cauen i les combinacions que
  surtin esclaten en cadena (`hammer`).
- **Intercanvi lliure**: dues peces veïnes que es poden moure canvien de lloc
  encara que no combinin (`freeSwap`). En tocar una fitxa, les que s'hi poden
  canviar porten un **marc blanc** (`freeSwapTargets`: les veïnes que es poden
  moure, o els altres portals); només tocant-ne una es fa l'intercanvi. Tocar
  una altra fitxa la tria en lloc de la primera.
- **+3 moviments** per al nivell.
- **Fitxes noves**: es tornen a sortejar totes les fitxes normals que es
  poden moure (`renewTiles`), sense combinacions fetes i amb jugades. Es
  queden on són les que no es poden moure, el gel, la cadena, la tapada, la
  neu i el glaç, les fitxes especials, els daus i els obstacles. Icona: dues
  fitxes (1 i 3) i una fletxa rodona lila.
- **Cadenes potenciades** (desembre del 2026; taronja, dues baules i un ×2):
  durant les **4 jugades següents** (`CHAIN_HELP_MOVES`), cada pas de la
  reacció en cadena val el doble (`Spawn.chainBoost` = `CHAIN_HELP_BOOST`, 1);
  la jugada del jugador, no. Mentre és activa, el botó queda marcat i diu
  «×2 · N» (les jugades que queden); no se'n pot gastar una altra fins que
  s'acaba. Es desa amb la partida (`chainCharge`). La decisió és el moment:
  fer-la servir quan el tauler està a punt d'encadenar. Mesurat amb els
  robots en un moment qualsevol: +12 % de punts (atzar) i +7 % (hàbil) en
  un nivell; ben triat, més. Els desats d'abans (també al compte) en tenen
  les 2 de sortida.

Cap ajuda gasta moviment ni fa córrer el que passa en acabar un moviment
(compte enrere, camaleó, cinta…). Se'n tenen **2 de cada** en començar, se'n
regala **una cada dia** la primera vegada que s'obre el camí (va canviant) i
**cada nivell superat en dona tantes com estrelles** (★ una, ★★ dues, ★★★
tres; `levelPrize`). Repetir un nivell ja fet només en dona per les estrelles
noves (de ★ a ★★★, dues), perquè no es puguin acumular repetint-lo. Cada una
és diferent: primer les que en tens menys (les que ja són al màxim, no), i
amb empat, una tanda que gira amb el nivell; entre els premis també hi pot
haver pistes. El resultat del nivell les mostra en cercles de colors («Has
guanyat 3 ajudes»). Com a molt, 9 de cada. També se'n guanyen als cofres del
camí. El regal de cada dia és sempre una de les quatre ajudes, no una pista.
Les pistes guardades es veuen amb les altres ajudes: al quadre del camí, a la
columna de l'esquerra i a la finestra del nivell (cinc en una fila).

## Cofres del camí

`remicrack/cofres.ts`, `RemiCrackCofre.tsx`, `RemiCrackCofreArt.ts`.

- Un cofre per cada tram de **5 nivells** (els nivells nous de cada dia), en
  un lloc del tram triat a l'atzar però sempre el mateix: entre el nivell
  `after` (del primer al quart del tram) i el següent (`chestOf`). Al mapa,
  al costat del camí cap al mig; si allà hi ha els elements nous d'algun
  dels dos nivells, a l'altre costat.
- Cinc estils, dibuixats en vector: el del pirata, el reial, el «crack», el
  de fitxes i el de caramel. A l'atzar, sense repetir el del tram d'abans.
- Estats: **tancat** (una mica apagat; en tocar-lo tremola i diu a quin nivell
  s'obre), **ple** quan ja s'ha superat el nivell d'abans (salta i brilla) i
  **gastat**, gris, un cop obert. Només s'obre **una vegada**: queda marcat en
  obrir-lo (`remigi:remicrack:cofres`), encara que es tanqui l'app a mig fer.
- En obrir-lo surt, damunt del camí, un **tauler de 5×5** amb fitxes de l'1 al
  3 dels quatre colors, sense fitxes especials ni daus, sense cap combinació
  feta i amb **4 jugades que combinen** com a mínim (`createChestBoard`).
- Hi ha **3 intents** (`CHEST_TRIES`): cada intercanvi de dues fitxes veïnes
  en gasta un, tocant-ne una i després l'altra o lliscant el dit (com al
  tauler del joc, `ui/useGridSwipe.ts`). Si fa un trio o una escala de tres, la combinació esclata,
  n'entren de noves (sense combinacions fetes) i es guanya **una ajuda a
  l'atzar** de les quatre, també «Fitxes noves», o **una pista** guardada
  (`chestPrize`, d'entre `PRIZE_IDS`). Si no combina,
  les fitxes tremolen i l'intent es perd. No es pot tancar fins a gastar els
  intents; llavors «Recull els premis».

## Nivells de cada dia

De sortida hi ha **10 nivells** oberts i cada dia se n'obren **5 més**
(`openLevels`, `remigi:remicrack:dies`: el dia que es va començar, els
nivells oberts aquell dia i els nivells de cada dia). Qui ja jugava conserva
els que tenia, arrodonits al múltiple de 5 de dalt. Fins al desembre del 2026
se n'obrien 10 cada dia: en canviar, es conserven els que ja eren oberts i els
5 diaris compten des d'aquell dia. Al camí, una tanca («Demà, 5 nivells nous»,
amb el temps que falta fins a mitjanit) separa els oberts dels de demà, que
queden enfosquits; si ja s'han superat tots, el botó diu «Torna demà».

**Taulers a l'atzar (els dos daus).** Al peu del camí, al costat del botó de
jugar, hi ha un botó rodó amb dos daus (`.rc-mapa-daus`). Mentre queden
nivells oberts per fer és gris i no es pot tocar. Quan s'han superat tots
(«Torna demà»), s'encén en lila i batega. En tocar-lo, s'obre la finestra d'un
**tauler a l'atzar** (`randomBoardLevel`, `RANDOM_BOARD` a `nivells.ts`): la
forma, els elements, l'objectiu i la dificultat d'un dels últims 45 nivells
superats (`RANDOM_BOARD_SPAN`), triat a l'atzar, amb un tauler nou. És per
jugar: no compta per al camí, no dona estrelles, i no toca la ratxa ni
l'impuls (`State.free`). Les ajudes que es gasten sí que es gasten. Es desa
com qualsevol partida (`SavedGame.free`): si es deixa a mitges, els daus la
reprenen. A l'historial porta `atzar: true`. En acabar, el final ofereix
«Camí» i «Un altre tauler».

**El premi dels taulers a l'atzar.** Cada 3 taulers a l'atzar guanyats el
mateix dia (`RANDOM_REWARD_EVERY`), una ajuda; com a molt 2 al dia
(`RANDOM_REWARDS_PER_DAY`). El compte és a `remigi:remicrack:atzar`
(`readRandomDay`, `recordRandomWin` a `desat.ts`) i torna a zero cada dia.
L'ajuda va rodant a partir del regal del dia (`giftOf`), així les dues del dia
són diferents. El final diu quants en falten per a la propera («Cada 3 taulers
guanyats, una ajuda: en falten N.»), o que avui ja s'han guanyat les dues; la
finestra del tauler ho explica en una línia. Proves a `atzar.test.ts`.

## Àlbum de postals

Les selfies del Remi s'obren des de la icona de l'àlbum del mapa, des de la columna «El teu camí» o tocant la miniatura del rètol. Cada postal té 600 píxels (30 × 20). Cada nivell del camí superat per primera vegada en revela 30 i cada cofre obert en revela 50, independentment de les ajudes del minijoc. La postal ampliada permet recuperar els cofres assolits que falten. Les repeticions només milloren les estrelles i el marc (bronze, plata a 25, or a 35 i diamant a 45). La quinzena i els taulers a l'atzar van a part.

El gir mostra el mateix text del rètol (`land.tale`). Les selfies acabades es desen o comparteixen en JPEG. Les imatges WebP es carreguen quan s'acosten a la vista. Per incorporar-ne una, afegeix `apps/web/src/remicrack/selfies/N.webp` (proporció 2 a 1, Remi lila a l'esquerra, reserva aquest color al personatge). Si no hi ha imatge, el joc combina el terreny del capítol amb l'avatar. La màscara del mosaic és reproduïble i no forma part del desat.

En actualitzar el joc, els capítols ja superats es conserven sencers amb el color de l'avatar i sense atribuir-los cap data. El primer cop es mostren fins a tres miniatures al mapa. El desat privat v1 conserva els segells de l'àlbum a `stars.album`, separats dels índexs numèrics d'estrelles, i en local a `remigi:remicrack:selfies`. Cada entrada conté el color i la data o bé `null` si falten cofres després del nivell quinze. En sincronitzar, preval la primera data coneguda i s'uneixen els cofres oberts.

## Capítols i història del Remi

Cada **15 nivells** (tres dies, a 5 per dia) comença un capítol amb el seu
títol (`remicrack/capitols.ts`, `titleOf`). Al camí, un rètol al primer
nivell del capítol en diu el nom i la història; a la partida i a la finestra
del nivell, el nom.

Els 21 primers capítols (315 nivells, 63 dies; 10 per mes, i l'agent dels dies
9 i 24 n'hi afegeix 10 cada mes, `docs/REMICRACK-MES.md`) fan la **història del
Remi** (`STORY`), amb la seva terra, el tema de fons, les decoracions i la
seva melodia:

| Capítol | Nivells | Títol | La història |
|---|---|---|---|
| 1 | 1–15 | La capsa del Remi | La capsa del joc ha bolcat al prat i les fitxes s'han escampat. El Remi surt a buscar-les. |
| 2 | 16–30 | La riera dels comodins | Per creuar la riera, el Remi salta de comodí en comodí. |
| 3 | 31–45 | El bosc de les escales | Les fitxes del bosc s'enfilen 1, 2, 3 pels arbres: el Remi aprèn a fer escales. |
| 4 | 46–60 | El poble dels trios | Les cases van de tres en tres, de tres colors. |
| 5 | 61–75 | L'oasi dels daus | Una caravana de daus travessa les dunes. |
| 6 | 76–90 | L'arxipèlag de les fitxes | Les fitxes perdudes naveguen en rais. |
| 7 | 91–105 | Els cims del faristol | Cada refugi guarda un faristol. |
| 8 | 106–120 | La fira de les llufes | La fira dels Innocents: al Remi li han penjat una llufa! |
| 9 | 121–135 | La nit dels estels | Un estel ensenya el camí. |
| 10 | 136–150 | La gran partida del Remigi | Totes les fitxes tornen a ser a taula: la partida de Reis. |
| 11 | 151–165 | L'hivern del Pirineu | Una ventada s'endú les fitxes al Pirineu: el Remi hi puja en trineu. |
| 12 | 166–180 | Els estanys glaçats | Patinant, el Remi desencalla les fitxes glaçades. |
| 13 | 181–195 | La fageda nevada | La neu tapa els camins: el Remi s'enfila a les escales. |
| 14 | 196–210 | La terra dels volcans | Les fitxes fan de pedres per passar per damunt de la lava. |
| 15 | 211–225 | El cràter de les brases | Dins del cràter, les brases brillen com estels. |
| 16 | 226–240 | Les illetes de la costa | D'illeta en illeta, amb els rais. |
| 17 | 241–255 | El far del cap | El far guia els velers carregats de fitxes. |
| 18 | 256–270 | Els arrossars del delta | Els flamencs guarden fitxes entre l'arròs. |
| 19 | 271–285 | La barraca del comodí | El comodí més vell del joc, entre el canyís. |
| 20 | 286–300 | El Carnestoltes de les fitxes | Les fitxes es disfressen: el Remi és el rei de la festa. |
| 21 | 301–315 | Els ametllers en flor | Encara plou confeti? No, són pètals: l'ametller vell guarda fitxes entre les branques. |

**Escenes fetes a mà** (`remicrack/escenes.ts`, `SCENES`): els capítols de la
història des de l'11 tenen una composició dibuixada a mà per al seu conte, que
es pinta damunt del terra de la seva terra; els objectes a l'atzar en són pocs
(`props`) i no entren als llocs dibuixats (`keep`). Cada escena té una idea
central a la franja del mòbil i un relleu que travessa el capítol:

| Capítol | L'escena |
|---|---|
| 11 | Massissos nevats, el telefèric de banda a banda amb cabines dels quatre colors, la pista de trineus i el refugi gran. |
| 12 | Tres estanys glaçats encadenats per un rierol, amb els dibuixos dels patins, la caseta dels patins, el pantalà i un ninot. |
| 13 | Els faigs de coure sota la neu, a banda i banda; el corriol de petjades i la talaia de fusta amb l'escala. |
| 14 | El Croscat amb la secció de la gredera, un volcà que fumeja i la colada de lava que baixa i travessa el camí; columnes de basalt. |
| 15 | Un cràter immens; les brases dibuixen el Carro i la W de Cassiopea; la fitxa daurada damunt d'una pedra. |
| 16 | L'arc de roca, l'illa en tres esglaons amb les casetes dels pescadors i el rai del Remi, amb una fitxa per vela; la ruta dels rais passa per sota de l'arc. El fons del mar, en capes. (Refeta el gener del 2027; abans d'aquell mes es veu la versió anterior, `illetesDesembre`.) |
| 17 | Un cap de roca que entra al mar on el camí passa més a l'esquerra, amb el far i la casa del faroner; el raig escombra el mar; la costa i el port. |
| 18 | El riu ample a dalt, la bassa dels flamencs voltada de canyís, la casa de bombes i els martinets. |
| 19 | Canals i canyissars; la passera de fusta que va del camí a la barraca gran amb la bandera del comodí. |
| 20 | El carrer de la rua amb cases i garlandes de banda a banda, la plaça empedrada amb confeti i la carrossa del Remi. |
| 21 | Cinc marges de pedra seca, el rec que baixa de la font a la bassa i l'ametller vell amb fitxes, fanalets i un gronxador; el confeti de la rua es torna pètals. |

`escenes.test.ts` comprova que cada capítol de la història en té una i que cap
lloc dibuixat tapa cap nivell.

**Canvis en un mapa que ja es pot jugar**: el context de l'escena porta `c.mes`
(el mes d'avui al joc). Una escena refeta torna la versió d'abans fins al seu mes,
i `pecesDelKit` fa el mateix amb les peces que completen un kit. `c.rebost(id, x, y)`
posa a mà una peça del rebost: l'atzar no la repeteix al capítol i no surt abans del
mes que l'estrena.

**Progressió de terres**: d'un capítol al següent, el camí passa a una terra
veïna (`LAND_NEIGHBOURS`, `nextLand`: prat ↔ bosc, poble, vinya, delta, illes;
bosc ↔ cims, Pirineu, volcans, poble; mar ↔ illes, delta, poble, desert,
volcans…) o es queda a la mateixa. Els salts de la història entre terres no
veïnes els explica el conte (`STORY_JUMPS`: capítol 10, l'estel guia el Remi
fins a la taula; capítol 11, la ventada se l'endú al Pirineu). Proves:
`progressio.test.ts`.

Terres del segon mes (`cami.ts`): **Pirineu** (neu amb carenes blaves,
avets nevats, refugis amb fum, estanys glaçats, traces d'esquí i trineus),
**volcans** (basalt fosc, una colada de lava que brilla de nit, cràters verds
o encesos, fumaroles i columnes de basalt), **mar amb illetes** (mar obert,
illetes de roca amb escuma —els nivells hi són a sobre—, velers, dofins,
gavines i fars) i **delta** (arrossars en feixes d'aigua i d'arròs, un canal,
flamencs, martinets, canyís i barraques). Decoracions noves: trineus, patins,
lava, fars, flamencs i carnaval.

**Terra del tercer mes** (febrer del 2027): els **ametllers** (feixes d'herba
clara amb pètals, marges de pedra seca, ametllers rosa i blancs). Decoració nova:
`petals`. Tema de fons nou de les partides: `flors` («Ametllers en flor»).

**Mode automàtic** (després de la història: del capítol 22 en endavant, sense fi): els títols surten
d'un catàleg de 100 llocs (`TITLES`), cadascun amb la seva terra i el seu
tema, en voltes remenades amb una llavor fixa, sense repetir mai la terra de
dos capítols seguits i passant a una terra veïna sempre que es pot (més del
90 % de les vegades; entre les veïnes, més sovint les que tenen més títols
pendents a la volta); un 40 % porta també un joc de decoracions a l'atzar.
El mateix capítol fa sempre el mateix títol i el mateix mapa.

### Melodies dels capítols

Cada títol de capítol té la seva melodia de piano (`remicrack/melodies.ts`),
que toca el piano de `nadala.ts` (Web Audio, sense fitxers): als capítols de
la història, escrites a mà (`STORY_TUNES`, 8 compassos, cadascuna amb el seu
to, mode, compàs, tempo i acompanyament: vals, passeig o arpegi); al mode
automàtic, generades a partir del nom del títol (`generatedTune`: el mode
segons el paisatge, notes de l'acord als temps forts i graus als febles,
acabant a la tònica), sempre la mateixa per al mateix títol. Sona a les
partides i al camí tot l'any; al camí, al desembre, la nadala. El botó
«Música» (a dalt) la silencia i ho recorda (`remigi:remicrack:musica`); el
rètol del botó diu què sona. El **volum** es tria a «Com es juga» (una barra
de 0 a 100, per defecte 60; `musicVolume`, `setMusicVolume`, es recorda a
`remigi:remicrack:volum` i canvia de seguida si sona); pujar-lo amb la música
apagada l'encén.

## El camí dels nivells

RemiCrack s'obre pel camí (`RemiCrackMapa.tsx`, `remicrack/cami.ts`): un mapa
que puja sense fi, del punt de sortida (un arbre gran amb regals; no es veu
mai el cel) cap amunt.

- Cada nivell és un número fet amb fitxes del Remigi, amb el color i el símbol
  de cada valor (vermell triangle, blau cercle, taronja rombe, negre quadrat).
  Es fan servir fitxes de l'1 al 13: 101 = 10 + 1; un 0 que no es pot enganxar
  va sol (100 = 10 + 0).
- Només es pot jugar el nivell que toca; els fets es poden repetir i els de
  més amunt surten apagats, amb un cadenat. Després de superar un nivell, el
  botó «Camí: nivell N» torna al mapa: les estrelles hi surten i el personatge
  camina fins al nivell nou. Les estrelles de cada nivell es desen.
- Terres: cada capítol (15 nivells) té la seva, segons el títol
  (`landOf` → `titleOf`): el terra, els objectes d'una o dues terres i, als
  capítols de la història, un **joc de decoracions** propi (`KITS`): capses i
  fitxes escampades, pedres-comodí i nenúfars, escales recolzades als
  arbres, trios de cases i banderetes, caravanes i torres de daus, rais amb
  fitxes, faristols als cims, llufes penjades, telescopis i estels fugaços,
  i corones, confeti i tortells. Hi ha vuit terres (el prat, la taula de joc,
  l'arxipèlag, el bosc, el poble, el desert, els cims i la vinya). Quan el
  terra canvia, el primer capítol comença amb una franja de l'anterior.
- Al costat del camí hi surten objectes de la terra (arbres, cartes, daus,
  barques, cases…). El [camí de fitxes](mapes/README.md) uneix els nivells amb
  peces de dòmino. El tram per jugar és gris. Els primers deu capítols
  tenen escenes pròpies i el corrent i els estels es mouen en mode complet
  quan no s’ha demanat moviment reduït.
- Nadal: tot el desembre, neu (i gel a l'aigua), un 42 % d'objectes nadalencs
  (avets, regals, bastons, ninots de neu, garlandes), cantells de colors nadalencs,
  barret al personatge i neu que cau.
- **La corba del sol** (`RemiCrackSol.tsx`, `remicrack/sol.ts`): a dalt (al
  mòbil, sota els botons i el logo; a l'ordinador, entre tots dos), un arc
  de l'horitzó d'una punta a l'altra amb el sol on és a aquella hora, entre
  la sortida i la posta de cada dia de l'any a Catalunya (aproximades:
  `sunTimes`, de 8:15–17:25 al desembre a 6:15–21:30 al juny). Quan es pon,
  hi surt la lluna (amb estels), que fa el camí de la nit fins a la sortida.
  Les hores de sortida i posta surten a les puntes; la part ja feta de l'arc,
  més clara.
  Sense pestanya de fons (desembre del 2026): la corba va directament sobre
  el paisatge, amb una ombra suau perquè es llegeixi, i passa per sota dels
  botons i l'inventari de la capçalera si es troben.
- La llum del camí segueix el sol (`lightHours` porta l'hora a un dia de
  referència segons la sortida i la posta d'avui, i `lightAt` en treu nit,
  alba, matí, migdia, tarda, posta o vespre) i es posa al dia cada minut; de
  nit s'encenen els fanals i es veuen les llumetes; de dia s'apaguen.
- A dalt a la dreta, «RemiCrack» en lletres blanques rodones; a l'ordinador es
  veu més terra als costats del camí.

### El Remi (l'avatar)

El personatge del jugador és el **Remi** (`RemiCrackAvatar.tsx`): una fitxa del
Remigi amb un 3 al front, cara, braços i cames (la proposta «Remi Fitxa»).

- De moment només es tria el **color**: vermell, blau, taronja, negre (els de
  les fitxes) i lila, el de sortida (`REMI_COLORS`, `readAvatar`,
  `saveAvatar`, `remigi:remicrack:avatar`; «Començar de zero» el torna lila).
- El cercle del Remi és a dalt a l'esquerra: a la tauleta i l'ordinador, el
  primer i gran (la columna de les ajudes comença sota seu); al mòbil, al final
  de la fila de botons. En tocar-lo s'obre la secció «El teu Remi»: el Remi
  gran, les estrelles acumulades i els cinc colors.
- El personatge que camina pel camí és el mateix Remi, del color triat (a
  Nadal, amb barret).
- Més endavant: pentinats, ulleres i altres complements que s'aniran
  desbloquejant amb les estrelles (per exemple, un cada 50).

### La finestra de nivell

A la tauleta (des de 600 px d'amplada), la finestra pot ser tan alta com la
pantalla (abans, com a molt 46 rem, i «Juga!» quedava tallat) i és més
compacta; si la pantalla fa menys de 720 px d'alçada, es redueix sencera
(`zoom`) perquè hi càpiga. Les quatre ajudes van en una sola fila.

En tocar un nivell s'obre la finestra «neó» (`screens/RemiCrackNivell.tsx`), d'arcade de nit:

- El fons, la vora i la llum prenen el color del capítol (`--rc-nivell-accent`, el de
  `THEMES[themeOf(capítol)].accent`): lila al prat, turquesa al mar, verd al bosc, blau a la neu…
- Un sol de raigs gira darrere el número del nivell, gros i amb lletres de llaminadura; a sota, el
  nom de la forma i, si toca, el ritme del nivell.
- Un tauler fosc amb la forma (les caselles s'encenen una rere l'altra), l'objectiu, els moviments
  i, en una partida desada, els punts que ja es tenen.
- Els punts de cada estrella (objectiu, ×1,25 i ×1,6), marcats si ja s'han guanyat; els elements del
  nivell (en tocar-los s'explica cadascun, amb el mateix fons del capítol) i les ajudes disponibles.
- «Juga!» (o «Continua») és lila clar a tots els capítols; amb una partida desada, també hi ha
  «Torna a començar».

- **L'arc de la sortida** (13 de desembre del 2026): fantàstic, com el bàner
  del RemiCrack. Un sol de raigs lila que gira al darrere, dues torres de
  fitxes de colors apilades (de l'1 al 3), l'arc fet de fitxes amb el comodí
  a la clau, daus a dalt de les torres, un portal de llum lila amb un remolí
  on neix el camí de fitxes, espurnes que parpellegen i la línia de sortida a
  quadres. Per Nadal, garlanda amb llums. El rètol «Sortida» va a dalt de tot.
  Amb menys moviment i en mode lleuger, quiet.

## Bàner de l'inici i app pròpia

- A l'inici, el bàner del RemiCrack és damunt del Tretigis (`screens/RemiCrackBanner.tsx`):
  lila amb un sol de raigs que gira, el logotip de llaminadura i un tauler en miniatura on
  una línia de tres 5 s'encén, la travessa un raig, esclata amb «CRACK!» i hi cauen fitxes
  noves (bucle de 4,8 s, sense salts). Mostra el nivell i les estrelles de qui ja hi juga;
  per Nadal, neva. Tot el bàner porta al joc; «Tingues-lo com a app» porta a l'entrada pròpia.
  El botó no canvia de mida (batega amb la llum) perquè no es mogui sota el dit.
- Entrada pròpia `remicrack/` (`apps/web/remicrack/index.html`), amb el manifest
  `public/remicrack/manifest.webmanifest`: nom «RemiCrack», `start_url` i `scope` a
  `remicrack/`, i icones pròpies. S'instal·la com una app a banda del Remigi (el navegador
  les distingeix per l'adreça d'inici) i s'obre directament al camí dels nivells.
- Les icones i la imatge per compartir (`public/compartir/remicrack-v2.jpg`: el logo i
  «Comença el teu camí · 5 nivells nous cada dia») surten d'un sol dibuix SVG:
  `node tools/icones-remicrack.mjs` les torna a generar. La imatge és també la de l'enllaç
  (`og:image` de `remicrack/index.html`).
- **Compartir** (`screens/RemiCrackComparteix.tsx`): al camí, a dalt a la dreta sota el
  logotip, un botó rodó amb la icona de compartir. Al mòbil obre el menú del sistema amb la
  imatge, el text «RemiCrack: comença el teu camí! 5 nivells nous cada dia.» i l'enllaç
  públic (`eltauler.cat/remigi/remicrack/`); on no hi ha aquest menú, una finestra amb la
  imatge, WhatsApp i «Copia l'enllaç».
- Instal·lar (`pwa/install.ts`, `screens/RemiCrackInstal.tsx`): només a l'entrada pròpia.
  A Chrome, Edge i Android, quan el navegador avisa (`beforeinstallprompt`), surt «Instal·la
  l'app» sota el logotip del camí i obre el diàleg del navegador; a l'iPhone i l'iPad, el
  botó explica com afegir-lo des de «Comparteix». Dins de l'app instal·lada no surt, i
  tampoc no hi ha el botó «Inici» del Remigi: el joc és tota l'app.
- El service worker també desa la pàgina `remicrack/` per jugar sense connexió.

## Columnes del camí (tauleta, ordinador i mòbil horitzontal)

A partir de 600 px d'amplada (i 480 px d'alçada), o amb el mòbil posat
horitzontal (des de 560 px d'amplada), el quadre petit de dalt a l'esquerra
del camí es reparteix en dues columnes als costats. Al mòbil dret no hi ha
lloc: el camí ocupa tota l'amplada i hi ha el quadre.

- **Mòbil dret** (desembre del 2026): les ajudes ja no són dins del quadre.
  Són sis cercles de colors (de 2,6 a 3 rem, amb el nombre en una medalla)
  en una fila que sura damunt del mapa, a dalt, entre els botons i la corba
  del sol. Al quadre només hi queden les estrelles i el rècord.
- **Les ajudes s'expliquen**: en tocar-ne una (els cercles del mòbil o els de
  la columna de l'esquerra), s'obre un requadre amb què fa, com es fa servir,
  com se'n guanyen i quantes en tens (`RemiCrackAjudaInfo`).

- **Tauletes estretes en vertical** (de 600 a 767 px): les columnes són més
  petites segons l'amplada (`100vw / 58`), perquè el camí del mig quedi lliure.
- **Mòbil horitzontal** (menys de 480 px d'alçada): no hi caben senceres, així
  que cada columna es pot fer córrer amunt i avall sense moure el camí.
- L'app RemiCrack instal·lada (`public/remicrack/manifest.webmanifest`) ja no
  es queda dreta: `orientation: any`, perquè també es pugui girar.

- **Esquerra, les ajudes**: un cercle de color per a cada una (vermell, blau,
  verd, lila i, per a les pistes guardades, groc ambre), amb la icona, el nombre en una medalla i el nom a sota. Si no
  en queda cap, el cercle es veu apagat. A sota, el regal de demà.
- **Dreta, el camí**: fitxes de colors com les dels nivells: nivell i
  capítol, estrelles (de les que es podien guanyar fins ara), rècord, temps
  jugat i ratxa de nivells superats seguits (amb la millor, si és més alta).
- Tot el de dins de les columnes es mida amb l'alçada de la pantalla: a les
  tauletes apaïsades baixes són més petites però caben senceres.
- El **temps jugat** només compta mentre es juga un nivell amb l'app a la
  vista (es va sumant cada 10 s). La **ratxa** creix amb cada nivell nou
  superat i torna a zero en perdre'n un; repetir nivells fets no la toca.
  Tots dos van al compte de Google amb la resta del progrés.

## Mòbils de gama baixa (mode lleuger)

`remicrack/rendiment.ts`. A **Com es juga → Gràfics**, es tria entre
**Automàtics** (per defecte), **Lleugers** i **Complets** sense sortir de la
partida. La tria es desa al dispositiu. Tornar a automàtic reinicia la mesura.

En automàtic, el mode lleuger s'activa en aquests casos:

- 2 GB de memòria o menys, 4 GB amb 4 nuclis o menys, 2 nuclis o menys si
  no se sap la memòria, o estalvi de dades activat.
- En dispositius tàctils es mesuren per separat el camí i les animacions
  de les jugades, excloent-ne el temps entre jugades. Es passa a lleuger si la
  mitjana supera 50 ms als primers 24 intervals o 28 ms als 150, descartant
  el 10 % més lent. Quatre intervals de 100 ms o més dins la mateixa mostra
  també activen el canvi. El tauler s'avalua de nou a cada bloc de 150 intervals.
  El resultat lent es recorda durant 14 dies.

A les pantalles tàctils, fins i tot en mode complet, les fitxes normals
tenen un reflex fix, el contorn de la safata es dibuixa sense encadenar nou
filtres i la capa d'espurnes té un límit de 560 píxels de costat. Les xifres
i les peces conserven la resolució de la pantalla.

En lleuger es marca `<html data-rc-lleuger>` i:

- Fora els desenfocaments (`backdrop-filter`, el fons de la partida sense
  `feGaussianBlur`) i les ombres fetes amb filtres.
- Quietes les animacions decoratives que no s'aturen: la brillantor que respira
  a cada fitxa, els reflexos dels especials, la neu i els llums del camí, el
  logo, els elements del camí, l'arc, el cofre que salta, el sol del bàner…
  Es queden les que diuen alguna cosa del joc: la pista, el motiu, els pocs
  moviments, les fitxes canviables i el nivell que toca (que batega escalant,
  sense ombra animada).
- Les explosions només escalen i s'esvaeixen; el dau llisca en lloc de rodar
  en 3D; sense les portes de l'entrada.
- Menys memòria: el camí dibuixa el capítol que es mira i els dos del costat (en
  complet, sis), amb la meitat de decoració al terra, i les memòries cau del
  camí i dels fons en guarden menys (6 capítols i 4 escenes). El mapa, però,
  arriba sempre fins a la sortida: en baixar, es dibuixen els capítols de sota
  i s'obliden els de dalt (`view` a `RemiCrackMapa.tsx`). Per dalt, arriba a un
  capítol més enllà del que toca (en complet, dos).
- Mesura (Chromium sense GPU, 360 px, CPU 6 vegades més lenta): el camí passa
  de ~5 a 60 fotogrames per segon i la partida, de ~44 a 60.


- `remigi:remicrack`: nivell, grau, intents fallats seguits, millor puntuació i
  les estrelles de les darreres 5 partides (0 si es va perdre).
- `remigi:remicrack:estrelles`: les estrelles de cada nivell superat (la
  millor vegada), per al camí.
- `remigi:remicrack:musica`: si sona la nadala (`no` si s'ha silenciat).
- `remigi:remicrack:pista-auto`: `no` si s'havia desactivat la pista automàtica (retirada; només s'esborra).
- `remigi:remicrack:faristol-partides`: quantes partides amb faristol s'han començat (des de la tercera, el faristol va sense normes).
- `remigi:remicrack:historial`: l'historial local de partides (a sota). No
  s'esborra amb «Començar de zero»: té el seu botó.
- `remigi:remicrack:rendiment`: el mode lleuger forçat, o quan els fotogrames van anar lents.
- `remigi:remicrack:dies`, `remigi:remicrack:ajudes`,
  `remigi:remicrack:vistos` i `remigi:remicrack:cofres`: els nivells oberts,
  les ajudes i el regal del dia, els elements ja presentats i els cofres ja
  oberts. «Començar de zero» també els esborra.
- `remigi:remicrack:partida`: la partida a mitges (es reprèn en pausa), amb la
  màscara (files de «1» i «0»), el rang de números, el nivell, la família, el
  nom, la versió del generador i les caselles especials (daurades, portals,
  cinta…). Si es tanca a mitja cascada, es desa el final
  de la jugada i l'estat aleatori d'aquell moment.
- `remigi:remicrack:marques`: el temps jugat, la ratxa i la millor ratxa.
- `remigi:remicrack:nuvol`: quan va canviar el progrés per darrer cop i quan es
  va començar de zero (per ajuntar-lo amb el del compte).
- Mentre es juga, una publicació nova no recarrega la pàgina.

### Al compte de Google

Amb la sessió de Google feta (a l'inici del Remigi o amb «Entra amb Google» a
«Com es juga»), el progrés també es desa a `remicrack/{uid}` (Firestore,
privat: només el jugador el llegeix): el nivell amb el grau, els intents
fallats i el rècord; les ajudes acumulades i el darrer regal del dia; les
estrelles de cada nivell; els cofres oberts; els nivells oberts, i el temps
jugat i la ratxa.

- **En obrir RemiCrack** amb la sessió feta, es llegeix el document i s'ajunta
  amb el de l'aparell (`mergeCrackSave`, `remicrack/nuvol.ts`): el nivell i
  les ajudes són del costat més avançat (el nivell més alt; amb el mateix
  nivell, el que ha canviat més tard), perquè les ajudes gastades no tornin ni
  les guanyades es dupliquin. Les estrelles (la millor), els cofres oberts, el
  rècord, els nivells oberts, el temps jugat i la millor ratxa s'ajunten. Si un costat ha començat de zero
  després del darrer canvi de l'altre, val aquell sencer.
- El regal del dia s'espera a aquesta primera lectura (6 s com a molt).
- **Després**, cada canvi (nivell acabat, ajuda gastada o guanyada, cofre) es
  puja al cap de 4 s, ajuntant els seguits, i en amagar l'app si en quedava
  un de pendent. Cada pujada torna a llegir el document primer.
- **En tornar a l'app** (estava en segon pla o en una altra pestanya) es torna
  a llegir el compte, com a molt cada 5 s, perquè arribi el que s'hagi jugat
  en un altre aparell.
- La regla és a `firestore.rules` (`match /remicrack/{uid}`) i s'ha de
  publicar a la consola de Firebase. Ha d'acceptar totes les claus que puja
  `toCloud` (ho comprova `remicrack/nuvolRegles.test.ts`): si en falta una,
  Firestore rebutja el document sencer. Mentre la consola tingui la regla
  d'abans de «Cadenes potenciades», el document es puja sense aquesta ajuda.

### Classificació del RemiCrack

A la pantalla de classificacions, el joc **RemiCrack**: el nivell on és cada jugador al camí (el que li toca jugar) i
les estrelles que porta; al mateix nivell, passa davant qui en té més. No hi
surt qui encara no ha superat cap nivell.

- `remicrackNivells/{uid}` a Firestore, públic: `{ alias, level, stars, at }`
  (`cloud/ranking.ts`: `remicrackEntry`, `remicrackRanking`). L'àlies és el nom
  del jugador a Remigi.
- El joc el puja després de cada sincronització amb el compte, amb el progrés
  ja ajuntat (`useRemiCrackSync`), només si el nivell, les estrelles o l'àlies
  han canviat. Després de «Començar de zero» també baixa.
- La classificació, abans de llegir el top, puja el de l'aparell si va més avançat
  que el del compte, però no el fa baixar mai (`cloud/remicrackRankSync.ts`).
- La regla és a `firestore.rules` (`match /remicrackNivells/{uid}`) i s'ha de
  publicar a la consola de Firebase; fins aleshores la classificació diu que
  no es pot carregar.

### Cercadors

`remicrack/index.html` porta el títol i la descripció per als cercadors,
`robots` amb imatge gran, les dades del joc en JSON-LD (`VideoGame`, amb la
icona com a imatge principal), la icona pròpia (`icona.svg`, PNG de 192 i 512 i
la de l'iPhone) i un text amb el logo abans que carregui l'app. Surt al
`sitemap.xml` (amb les imatges), a la pàgina principal i a `rummy-en-catala/`.

## Historial de partides i validació

- **Historial local** (`remicrack/historial.ts`, `remigi:remicrack:historial`):
  les darreres **50 partides** (acabades, abandonades o en curs, cadascuna amb
  el seu estat) en un JSON versionat (`versio: 1`), com a molt ~1,5 MB (si es
  passa, es treuen les més velles). Només a l'aparell: **no s'envia mai
  enlloc** i no porta dades personals (l'identificador és l'hora i un número a
  l'atzar). A «Com es juga» › Configuració › Diagnòstic: «Descarrega
  historial de partides» (`remicrack-historial-AAAAMMDD.json`) i «Esborra
  l'historial».
- Cada partida: les versions (publicació, `GENERATOR_VERSION`,
  `RULES_VERSION`, format), el nivell, la forma, els elements, el grau, els
  intents fallats, el ritme, els paràmetres efectius (objectiu, moviments,
  ajuda, pistes), els factors i els llindars de les estrelles, si la pista
  automàtica estava activada (i si es va canviar a mitja partida), el tauler
  de l'inici (compacte) amb les caselles i l'**estat de l'atzar** (i la
  llavor), el resultat (punts, estrelles, moviments usats i sobrants, bonus) i
  les vegades que el generador no va arribar a les jugades senzilles.
- Cada acció, en ordre: jugades, intents que no valien, ajudes (martell,
  intercanvi, fitxes noves, +3), pistes demanades i automàtiques (amb la
  fase). Amb el **temps actiu de decisió** (sense animacions, menús,
  explicacions ni l'app amagada), les jugades que hi havia (totes,
  senzilles, especials, dobles), la pista que es veia, els punts directes i
  de cascada (passos, línies i multiplicador del primer pas), els moviments
  guanyats, els canvis de l'ajuda adaptativa, i l'atzar i el tauler de
  després: **cada tauler es pot reconstruir** (`unpackGrid` i `playMove`; hi
  ha una prova que ho fa).
- L'escriptura no toca les animacions: les jugades classificades es calculen
  amb el tauler quiet (una vegada per tauler) i el desat es fa quan el
  navegador és lliure (`requestIdleCallback`) o en amagar la pàgina.
- **Analitzador**: `npx tsx tools/analitza-historial.ts fitxer.json [més…]`
  ajunta fitxers sense repetir partides i resumeix, per assistència (pista
  automàtica sí/no/canviada), per versió, per forma i per grau: partides,
  victòries, estrelles, abandonades, temps de decisió (mediana i p90),
  intents invàlids per jugada, pistes automàtiques (fase 1 i 2) i demanades
  per partida; i de les jugades, les dobles, les senzilles a la vista (cap,
  una), punts directes i de cascada, quantes es fan amb la pista
  automàtica a la vista i quantes la segueixen, l'ajuda adaptativa, el
  generador, els punts sobre l'objectiu i les partides acabades abans d'hora.
- **Validació abans/després** (desembre del 2026): mateixes llavors, 22
  nivells reals (1–40, amb els elements de Nadal), graus 0, 12 i 24, 8
  partides per nivell i jugador automàtic: «atzar», «línies» (la que esborra
  més línies) i «senzill» (com una persona que comença: el 80 % de les
  vegades una jugada senzilla qualsevol). Percentatge de partides amb
  0/1/2/3 estrelles:

  | Jugador · grau | Abans 0/1/2/3★ | Després 0/1/2/3★ | Fi amb ★★★ abans → després |
  |---|---|---|---|
  | atzar · 0 | 1/2/9/89 | 1/1/3/95 | 85 % → 93 % |
  | atzar · 12 | 0/23/44/34 | 3/8/27/62 | 30 % → 60 % |
  | atzar · 24 | 14/56/19/11 | 14/22/41/23 | 7 % → 20 % |
  | senzill · 0 | 0/1/3/96 | 0/1/2/97 | 96 % → 97 % |
  | senzill · 12 | 1/7/38/55 | 1/2/11/86 | 50 % → 80 % |
  | senzill · 24 | 4/47/39/11 | 5/15/40/40 | 9 % → 35 % |
  | línies · 24 | 0/2/18/81 | 0/1/1/98 | 78 % → 97 % |

  Les partides sense cap estrella no canvien (l'objectiu és el mateix); les
  ★★ i ★★★ arriben molt més sovint i, per això, el nivell s'acaba abans més
  sovint (al grau 12 el «senzill» fa 14,9 moviments de mitjana, abans 17,8).
  Els punts directes són el 43–65 % segons el jugador, igual que abans. Les
  carreres (40 nivells seguits, 6 llavors) guanyen el 95 % i el grau puja
  més a poc a poc (vegeu «Dificultat adaptativa»).
- **Què no diuen les simulacions**: els jugadors automàtics no s'equivoquen,
  no dubten ni es cansen, i no entenen ni malentenen res. Cal validar amb
  partides reals (l'historial): si la pista automàtica arriba massa d'hora o
  massa tard (temps de decisió), si les estrelles noves fan el joc massa
  curt (fi abans d'hora i premis: cada estrella nova dona una ajuda, així
  que ara se'n guanyen més), si el grau s'estabilitza al 75–80 % de
  victòries i si la previsualització es fa servir.

## Càrrega

El RemiCrack és un tros a part (`React.lazy` a `App.tsx`): el codi de la
pantalla i `RemiCrack.css` només es baixen quan s'obre el joc, i l'inici del
Remigi carrega menys (el JS inicial passa de 1.029 kB a 839 kB i el CSS de
248 kB a 141 kB, sense comprimir). Mentre arriba, una pantalla buida
(`.rc-carrega`). Un cop l'inici és a la pantalla, `prefetchRemiCrack` el demana
quan el navegador està lliure (`requestIdleCallback`): el service worker el
desa i el joc també s'obre sense connexió. Els estils es van separar amb una
comparació dels estils calculats de totes les pantalles abans i després, sense
cap diferència.

## Codi

- `apps/web/src/remicrack/remicrack.ts`: regles pures (combinacions, línies,
  daus, cadena, peces noves, tauler nou), amb proves a `remicrack.test.ts`.
- `apps/web/src/remicrack/fons.ts`: el generador de fons, amb proves a
  `fons.test.ts`; `screens/RemiCrackFons.tsx` el dibuixa.
- `apps/web/src/remicrack/cami.ts`: el camí (terres, objectes, fitxes, Nadal i
  llum de l'hora), amb proves a `cami.test.ts`; `screens/RemiCrackMapa.tsx` el
  dibuixa i fa els números amb fitxes.
- `apps/web/src/remicrack/so.ts`: els efectes sonors i el so de cada element.
- `apps/web/src/remicrack/nadala.ts`: el piano (cançons en bucle, la nadala);
  `melodies.ts`, les melodies dels capítols, amb proves a `melodies.test.ts`.
- `apps/web/src/remicrack/festes.ts`: el calendari de festes i la fitxa de
  festa d'un nivell per dia; proves (amb el ninot, la pala, els elements del
  mes i el clima) a `mes.test.ts`.
- `docs/REMICRACK-MES.md`: què ha de crear cada mes l'agent del dia 9.
- `apps/web/src/remicrack/nuvol.ts`: el desat al compte (llegir i ajuntar),
  amb proves a `nuvol.test.ts`; `cloud/remicrackSync.ts` i
  `cloud/useRemiCrackSync.ts` el llegeixen i el pugen.
- `apps/web/src/remicrack/elements.ts`: els 30 elements, la selecció per
  nivell, la col·locació i els factors de l'objectiu, amb proves a
  `elements.test.ts`.
- `apps/web/src/remicrack/nivells.ts`: famílies de formes, selecció per nivell,
  validació i reserva, amb proves a `nivells.test.ts` (generació reproduïble,
  gravetat per trams, raigs a través dels buits, represa durant una cascada,
  partides antigues i recorregut dels nivells 1–100).
- `apps/web/src/remicrack/calibratge.ts` i `calibratge.test.ts`: simulacions.
- `apps/web/src/remicrack/dificultat.ts` i `desat.ts`.
- `apps/web/src/remicrack/objectius.ts`: els objectius del Remigi (tipus per
  nivell, quantitat, recompte per pas, estrelles), amb proves a
  `objectius.test.ts`; `screens/RemiCrackObjectiu.tsx`, la franja i la icona.
- `apps/web/src/remicrack/faristol.ts`: el faristol (repartir, on es pot
  baixar i què suma, baixar amb l'intercanvi, desat), amb proves a
  `faristol.test.ts`; `screens/RemiCrackFaristol.tsx`, el suport i les fitxes.
- `apps/web/src/remicrack/historial.ts`: l'historial local de partides, amb
  proves a `historial.test.ts` (format, límit, abandonades i reconstrucció
  d'una partida); `tools/analitza-historial.ts`, l'analitzador.
- `apps/web/src/screens/RemiCrackScreen.tsx`: la pantalla (els estats, els
  efectes i el tauler); `remicrack/partida.ts`, la lògica de la partida que no
  dibuixa res (l'estat, `newGame`, les cronologies, els temps de les
  animacions, l'objectiu i els punts); `RemiCrackPanells.tsx`, els panells
  petits (silueta, capítol, safata, estrelles, regles, compte al núvol);
  `RemiCrackFinal.tsx`, el final de la partida; `RemiCrackAlbum.tsx`, l'àlbum
  de postals; `RemiCrackPeces.tsx`, com es dibuixa cada peça i la presentació
  dels elements.
- `apps/web/src/screens/RemiCrack.css`: els estils del joc. Van amb el tros a
  part (vegeu «Càrrega»); a `styles.css` només hi queden el bàner de l'inici,
  el logotip i els colors de les fitxes. Proves de Nadal, ajudes i nivells per dia a `nadal.test.ts`; de la neu, el glaç, les bombetes en lloc dels daus, el camí i la nadala, a `hivern.test.ts`.
- `apps/web/e2e/remicrack.spec.ts`: prova de navegador; `e2e/remicrack-app.spec.ts`, el bàner,
  l'entrada pròpia, el manifest i la instal·lació.
