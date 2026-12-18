# RemiCrack del dia

**En proves.** Un repte diari independent del camí del RemiCrack: el mateix tauler per a tothom cada dia, 15 jugades per fer tants punts com es pugui i el faristol compacte de tres fitxes obert des de la primera jugada. No té estrelles, mínim de punts, vides ni objectius de campanya.

- **Accés**: l’enllaç discret «RemiCrack del dia» al peu de l’inici, a la seva línia, just sota «RemiCodi» i amb el mateix estil. Obre el tauler del dia directament.
- **Ruta pròpia**: `/remicrack-del-dia/` (sota la ruta base de l’app: `https://eltauler.cat/remigi/remicrack-del-dia/`). Mentre és en proves, la pàgina porta `noindex` i no és al `sitemap.xml`.
- **Codi**:
  - `apps/web/src/remicrackdia/`: el motor pur (`motor.ts`), els paràmetres (`regles.ts`), el repte de cada dia (`diari.ts`), el desat (`desat.ts`), la classificació (`ranking.ts`) i el so (`so.ts`).
  - `apps/web/src/screens/RemicrackDia*`: la pantalla, «Com es juga» i la classificació.
  - Del RemiCrack del mapa es reutilitzen les peces (`TilePiece`, `PieceView`), la graella de 9 × 9 amb la màscara de la forma (`familyLayout`), la gravetat per trams (`applyGravity`), l’atzar amb estat (`createRng`), els gestos (`useGridSwipe`), el faristol (`Faristol` amb `compact`, `toRack`) i els botons de les ajudes. No es toca res del mapa, ni el comptador de partides d’aprenentatge del faristol.

## Regles

### Durada i intents

- **15 jugades**: 12 d’inicials i el +3 de tothom, ja sumats des del principi. El marcador mostra sempre les que queden. Amb 3 o menys, un avís discret: «Últimes 3 jugades». Mai no se’n donen 3 més.
- **Un sol intent puntuable al dia** (hora de Barcelona, `Europe/Madrid`). La partida es desa després de cada acció i es reprèn exactament; recarregar o tornar a l’inici no dona cap altre intent.
- La darrera jugada resol tota la cadena abans de tancar els punts.

### Taulers

- **Formes**: les set grans del RemiCrack, de 52 a 64 caselles dins de 8 × 8: quadrat, octàgon, cercle, copa, arc, pont i rellotge. Giren en voltes de set dies (cada volta, una barreja de les set) i mai no es repeteix la forma dos dies seguits.
- **Fitxes**: només l’1, el 2 i el 3, en vermell, blau, groc i negre, i el comodí. Cap dau, bola de Nadal, casella especial, obstacle, potenciador ni element de temporada, ni en començar ni a les reposicions.
- **Determinisme**: la data i la versió de les regles (`RULES_VERSION`) donen el tauler, el faristol inicial, les reposicions i els ajustos. Les mateixes accions donen el mateix resultat a qualsevol aparell. No hi ha cap ajust segons el jugador, el nivell del mapa o els intents previs.
  - Tauler i reposicions: la llavor `FNV-1a("rcd-1:tauler:AAAA-MM-DD")`.
  - Faristol: una llavor independent, `FNV-1a("rcd-1:faristol:AAAA-MM-DD")`.
  - Ajustos: un atzar a part (`aux`), per als comodins nous, el desbloqueig i «Canvia-les totes».
- **Tauler inicial**: sense combinacions fetes, almenys 8 jugades vàlides entre veïnes, 2 o més de dobles, i almenys una baixada vàlida del faristol (comptada a part, sense revelar-la). Si cap dels 400 intents del generador ho compleix, es queda el millor.
- **Després de cada jugada** hi ha d’haver joc, però els dobles surten quan surten.
  - Si cal, s’ajusten només les fitxes que encara no s’han vist (les que no eren a la previsió).
  - Si no n’hi ha prou, el tauler es torna a repartir, de franc i de manera reproduïble.

### Comodins

- El comodí del Remigi: l’estrella ★ de cinc puntes amb el lila de les fitxes (`tile-joker`, #7c3aed), amb el relleu del tauler. Sense número, sense cap altre símbol i sense cap efecte explosiu. L’efecte del comodí del mapa (esborrar la diagonal) no hi és.
- **2 en començar**, en quadrants diferents i a 4 caselles o més l’un de l’altre.
- **1 de reserva cada 48 fitxes de reposició** que entren de debò al tauler, cascades incloses. No compten el repartiment inicial, les previsions, els intents interns del generador ni «Canvia-les totes».
- **Com a molt 2 alhora** entre el tauler i el faristol, i 1 de pendent. Amb dos presents, la reserva espera que hi hagi lloc; no se n’acumulen.
- Quan s’acaba la cascada, si queda alguna jugada, una de les fitxes noves d’aquella jugada que hagi sobreviscut i que no s’hagués anunciat a la previsió es converteix en comodí. La posició es tria de manera reproduïble entre les que no fan cap combinació immediata. Si no n’hi ha cap, la reserva passa a la jugada següent.
- El comodí fa del número (1 a 3) i del color que falten. Un per combinació com a molt. En una creu, cada línia es mira a part i la fitxa compartida puntua un cop.
  - Entre un 1 i un 3 del mateix color, completa l’escala.
  - Al costat de dos 2 del mateix color, no fa trio.
  - Mai no fa de 0 ni de 4.
- Els valors 2, 48 i 2 són a `JOKERS` (`regles.ts`).

### Jugades i combinacions

- **Intercanvi**: arrossegar o tocar l’origen i després el destí. Dues fitxes del tauler només s’intercanvien si són veïnes en horitzontal o en vertical. Si no combinen, tornen al lloc i no gasten cap jugada ni toquen l’atzar.
- **Trio**: 3 seguides, el mateix número, tres colors diferents.
- **Quartet**: 4 seguides, el mateix número, els quatre colors. Compta com un sol quartet encara que el motor hi vegi dos trios o dues finestres de quatre que es trepitgen.
- **Escala**: 1-2-3 o 3-2-1 del mateix color.
- **Doble o múltiple**: un intercanvi que completa dues línies o més.
- Una combinació horitzontal s’emporta tota la fila activa; una vertical, tota la columna activa.
  - Un buit de la forma talla la combinació, però s’esborra tota la línia, també a l’altra banda del buit.
  - Si les línies es creuen, s’esborra la unió, sense cap casella veïna de més.
- Les fitxes cauen dins de cada tram vertical, les noves entren per dalt i les combinacions que es fan soles es resolen en cadena.
- **Previsió**: damunt de cada columna es veu, petita, la primera fitxa que hi entrarà, i sempre es respecta. Si una columna no rep cap fitxa, conserva la previsió.
- Des de `rcd-4`, les fitxes que entren conserven el valor i el color del sorteig encara que tanquin una combinació. Les partides ja començades mantenen la reposició i els punts de `rcd-3`.

### El faristol

- Just sota el tauler i damunt de les ajudes: el faristol compacte de fusta del RemiCrack (`Faristol` amb `compact`), centrat, amb la mateixa mida, relleu, colors, espai i gest de triar.
  - Sempre obert, també en reprendre.
  - Només la fusta i les tres fitxes: cap text, capçalera, cadenat, tutorial automàtic, marques daurades ni mínim de punts.
  - Els noms accessibles es mantenen («Fitxa del faristol: 2 blau», «Faristol (obert)»). L’explicació és només a «Com es juga».
- **Faristol inicial**: un 1, un 2 i un 3 de tres colors diferents, sense comodins; la data en tria els colors.
- **Cada torn**: o s’intercanvien dues veïnes del tauler o es baixa una fitxa del faristol.
- **Baixar una fitxa**:
  - Es toca una de les tres fitxes i després qualsevol fitxa del tauler (o s’hi arrossega). Tornar a tocar la triada la deixa anar; tocar-ne una altra canvia la tria.
  - La fitxa que entra ha de formar part d’un trio, un quartet o una escala de seguida. Arriba a qualsevol casella ocupada, sense cap restricció de veïnatge.
  - Si val, la fitxa del tauler passa al mateix lloc del faristol, abans d’esborrar les línies, amb una animació breu. No puntua en aquella jugada.
  - El faristol sempre té tres fitxes i mai no se’n roba cap; els números i els colors es poden repetir. Un comodí recuperat conserva la funció i compta per al límit de dos.
  - Les baixades no són reposicions; les fitxes que cauen després, sí.
  - Gasta una de les 15 jugades i té els mateixos punts, bonificacions i cascades que una jugada normal. No té límit propi ni gasta cap ajuda.
- Si la fitxa no combina, el gest es cancel·la o es deixa fora del tauler, no canvia res: fitxes, punts, jugades, ajudes, previsions, comptador de comodins i atzar.
- No hi ha premi ni penalització pel que queda al faristol al final.

### Punts

- Les fitxes valen cinc vegades el número. El comodí val 10. Cada línia aporta 40 punts i cada fitxa compta una sola vegada per pas.
- La jugada directa aplica els multiplicadors del mapa al total de fitxes i línies. Dues línies donen ×2, tres ×3,5 i quatre ×5. Cada línia addicional incrementa el factor en 1,5. Després se sumen 20 punts per quartet diferent.
- Les cascades apliquen ×2, ×3, ×4 i finalment ×5 a partir de la quarta. L’ajuda duplica aquests factors.

### Ajudes del dia

Les mateixes per a tothom i independents de l’inventari del mapa. El +3 ja és dins de les 15 jugades. Sota el faristol, quatre botons indiquen els usos disponibles.

- «Pista» ×1 assenyala la jugada amb més punts incloent-hi les cascades.

- **«Canvia-les totes» ×1**: torna a repartir les fitxes numerades del tauler. No canvia la forma, els comodins, les tres fitxes del faristol, el comptador de reposicions, la reserva ni les previsions. Deixa un tauler amb joc i sense combinacions fetes.
- **«Intercanvi lliure» ×3**: es tria el botó i després dues fitxes veïnes, que s’intercanvien sense combinar. Si l’intercanvi ja combina, és una jugada normal i l’ajuda es conserva. Cancel·lar o un destí que no val no gasta res.
- **«Cadenes ×2» ×1**: durant les 4 jugades vàlides següents, només els punts de les cascades es dupliquen. El botó diu quantes jugades potenciades queden. Si en queden menys de quatre, ho avisa abans d’activar-la.
- Les ajudes no gasten jugades ni puntuen. No hi ha pistes automàtiques, martells, compres ni premis del mapa.

### Presentació i so

- Fitxes amb volum i números grans, sense símbols geomètrics. El tauler ocupa tant d’espai com pot, i els punts i les jugades que queden es veuen sempre.
- **Cada eliminació**:
  1. Les fitxes de la combinació brillen del seu color; el comodí conserva l’estrella.
  2. La resta de la fila o la columna fa un pols blanc suau amb el número en negre. En una intersecció mana la combinació.
  3. Surten els punts, s’esborra tot alhora i les fitxes noves cauen amb una acceleració natural.
  4. Cada pas de la cadena repeteix l’efecte amb una nota una mica més alta.
- **So**: suau i curt, diferent per a files (sinus) i columnes (campana). Sense explosions, sacsejades, flaixos ni partícules.
- Es respecta el so apagat i el moviment reduït (`prefers-reduced-motion`). Durant les caigudes no s’accepta cap gest (el tauler porta `aria-busy`).

### Resultat, classificació i entrenament

- **Finestra de resultat**: la comuna de les seccions (`ResultWindow`), centrada, amb els punts totals destacats, la millor jugada, els quartets, els dobles i la cadena més llarga. Botons «Classificació», «Comparteix», «Partida a l’atzar» i «Inici». Els dos daus de «Partida a l’atzar» només són la icona del botó.
- **Classificació pròpia**: «Avui», «Ahir» i «Setmana», per punts de més a menys. Els empats comparteixen posició, sense desempat per temps. La setmana suma un resultat diari per jugador, de dilluns a diumenge (hora de Barcelona). És a part de la classificació de nivells i estrelles del mapa. Firebase: [FIREBASE.md](FIREBASE.md#el-remicrack-del-dia).
- Es juga sense compte. Publicar és voluntari, com al RemiCodi: amb Google, el mateix dia i un sol cop (sense duplicats ni sobreescriptures).
- **Entrenament**: després del repte, partides il·limitades amb altres taulers (llavor a l’atzar i una de les set formes). Tenen les seves ajudes i no toquen el resultat del dia, les ajudes de la partida oficial ni la classificació.

## Desat i historial

- `localStorage`, clau `remigi:remicrack-dia:v1`.
- La partida es desa com la seva especificació (dia, llavors i forma) i la llista d’accions. En tornar, es reprodueix des del principi. Un desat del dia amb unes llavors que no són les del dia es reprèn amb les del dia.
- El resultat del dia, un cop desat, no se sobreescriu mai. La partida d’un altre dia a mitges no es reprèn.
- **Historial exportable** en JSON (botó a «Com es juga»):
  - la versió, la llavor, la forma i el faristol inicial;
  - cada jugada: el tipus, les caselles, la posició del faristol i les dues fitxes de cada baixada, els punts directes i de cadena, les línies, els quartets, els passos de cadena i el comodí nou, si n’hi ha;
  - les ajudes, amb la jugada;
  - els comodins inicials i els que entren;
  - els punts directes, de cadena i finals.

## Paràmetres

Tots a `apps/web/src/remicrackdia/regles.ts`. Canviar-ne un que afecti el tauler, les reposicions o la puntuació obliga a pujar `RULES_VERSION`.

| Paràmetre | Valor |
|---|---|
| Jugades | 12 + 3 = 15 |
| Comodins (`JOKERS`) | 2 en començar, 1 cada 48 reposicions, 2 com a molt, 1 de pendent |
| Ajudes (`HELPS`) | «Pista» 1, «Canvia-les totes» 1, «Intercanvi lliure» 3, «Cadenes ×2» 1 (4 jugades, ×2) |
| Punts (`POINTS`) | número ×5, comodí 10, quartet +20, línia +40 |
| Tauler inicial (`START_BOARD`) | 8 jugades, 2 dobles; 400 intents del generador |

## Simulació

[`tools/remicrack-dia-simulacio.ts`](../tools/remicrack-dia-simulacio.ts) juga els reptes de 42 dies amb dos jugadors automàtics (a l’atzar i la millor jugada visible) i un comodí cada 32, 48 i 64 reposicions. Els resultats són a [REMICRACK-DIA-SIMULACIO.md](REMICRACK-DIA-SIMULACIO.md).

## Proves

- **Unitàries** (`apps/web/src/remicrackdia/*.test.ts`):
  - les combinacions i els comodins, les escales als extrems, el buit que talla, els quartets que es trepitgen i les interseccions;
  - els punts (16 × 5 + 40 + 20 = 140) i el comodí escombrat;
  - el faristol: el repartiment, la baixada al mateix lloc sense puntuar, una baixada que no val, baixades seguides fins a l’última jugada i el comodí recuperat;
  - els comodins: els inicials, el pas de 47 a 48 reposicions, la reserva amb dos comodins (també al faristol), la conversió i el límit;
  - les previsions, la darrera cascada, les quatre ajudes, el determinisme (reproduir dona el mateix) i les set formes;
  - la rotació de formes, el desat i la represa, un sol intent, el canvi de dia, l’entrenament, la classificació i els empats.
- **Navegador** (`apps/web/e2e/remicrack-dia.spec.ts`, escriptori i mòbil):
  - l’enllaç de l’inici i la ruta `noindex`;
  - el faristol compacte i actiu en un perfil nou, la primera jugada des del faristol amb bonificació de línia, la fitxa al mateix lloc, una baixada que no val, tocar i arrossegar;
  - l’intercanvi lliscant, un intercanvi que no combina i la represa exacta;
  - les ajudes;
  - una partida sencera (també la darrera jugada des del faristol), el resultat, la recàrrega sense un altre intent i l’entrenament;
  - les quatre mides sense desplaçar la pàgina.
- **Regles de Firestore**: [`tools/remicrack-dia-regles.mjs`](../tools/remicrack-dia-regles.mjs) amb l’emulador.

## Limitacions i pendents

- **Firebase**: les regles noves són al repositori i provades amb l’emulador, però **no s’han publicat a la consola**. Fins aleshores, publicar i llegir la classificació dona `permission-denied` (el joc funciona igual).
- **Un intent per dia**: el límit és local (el desat de l’aparell) i, a la classificació, un document per compte i dia. Qui esborri les dades del navegador pot tornar a jugar el repte del dia a l’aparell, però no tornar a publicar.
- La classificació llegeix els 50 primers. Qui hi ha publicat però queda més avall surt a sota amb el seu resultat, sense posició.
- **Pendent abans de publicar-lo**: les proves de joc amb persones, treure el `noindex`, afegir la ruta al `sitemap.xml` i publicar les regles.
