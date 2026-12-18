# RemiCodi · Endevina el faristol de l’oponent

[Obre el joc](https://eltauler.cat/remigi/remicodi/). Un joc de deducció amb les fitxes del Remigi: l’oponent amaga quatre fitxes al seu faristol i cal endevinar quines són i en quin ordre. Hi ha un sol repte al dia, igual per a tothom, que és l’únic que puntua, i després partides a l’atzar amb el dau. Una partida dura de 3 a 6 minuts.

## Regles del repte diari

Des del dia `RULES_V3_FROM` (el **17 de desembre de 2026**) el repte és de **15 fitxes amb la regla de les descobertes** (regles de la versió 3). Fins al dia abans, el repte continua sent el de 10 fitxes (versió 2, [més avall](#les-regles-de-10-fitxes-versió-2)). Tothom canvia a la mateixa mitjanit de Barcelona.

- El joc té **15 fitxes**: els quatre colors del Remigi (vermell, blau, groc i negre) i el **lila**, de l’**1 al 3**.
- El faristol de l’oponent té **4 fitxes amagades i ordenades**, sense cap de repetida: 15 · 14 · 13 · 12 = **32.760** faristols possibles.
- Hi ha **8 intents**. Cada intent és una fila de quatre fitxes diferents.
- Després de validar, **cada fitxa rep un marc**:
  - **verd** (traç continu): és al seu lloc;
  - **blau** (traç de guions): l’oponent la té, però en un altre lloc;
  - **vermell** (traç de punts): l’oponent no la té.

  El traç també els distingeix, per a qui no distingeix els colors.
- Es guanya amb quatre verdes. Si la vuitena fila no les té, el faristol es revela.
- No es pot validar una fila incompleta, una fila que no compleix la regla ni una combinació ja provada: es rebutja amb un missatge i **no gasta cap intent**. Mai no es valida sola. Els intents validats no es poden tocar.

### La regla de les descobertes

Una fitxa **descoberta** és la que ha tingut marc verd o blau en alguna fila validada. Cada fitxa compta una sola vegada, encara que passi de blava a verda. La fila següent les ha de portar:

| Descobertes | La fila següent |
| --- | --- |
| 0 | Sense obligació. |
| 1 | La descoberta i tres fitxes noves. |
| 2 | Les dues i dues fitxes noves. |
| 3 | Dues descobertes i dues de noves, **o** les tres i una de nova. Si només queda una fitxa nova, les tres i aquella. |
| 4 | Les quatre, en l’ordre bo. |

- Una **fitxa nova** és una que encara no s’ha provat mai. Les **vermelles** queden descartades: no es poden tornar a jugar.
- **L’excepció de les tres**: amb tres descobertes se’n pot deixar fora qualsevol, fins i tot una verda, per provar dues fitxes noves. L’omesa continua descoberta, i l’obligació es torna a calcular amb tot l’historial (si l’intent d’exploració en descobreix una altra, ja en són quatre i cal tornar-les a fer servir totes).
- Una **verda**, si es fa servir, va a la seva casella. Una **blava** no pot tornar a cap casella on ja ha estat blava (quan es torna verda, mana la casella verda).
- Una fila d’exploració que compleix la regla **s’accepta encara que no pugui ser la solució** (per exemple, apartar una verda per provar una fitxa nova a la seva casella). La regla només mira els intents validats i els seus marcs: mai el faristol amagat. Amb les mateixes pistes, les accions permeses són les mateixes sigui quin sigui el faristol (ho comprova una prova).

Exemple (faristol 1 vermell, 2 blau, 3 groc i 1 negre): «1 vermell, 2 blau, 3 groc, 1 lila» dona tres verdes. Llavors «1 vermell, 2 blau, 2 lila, 1 negre» és legal (aparta el 3 groc i prova dues fitxes noves) i «1 vermell, 2 blau, 3 groc, 1 negre» guanya. Si es comença amb «2 blau, 1 vermell, 1 lila, 2 negre», a la fila següent el 2 blau no pot anar a la casella 1 ni l’1 vermell a la 2.

Les regles són funcions pures compartides (`apps/web/src/remicodi/regles.ts`): les fan servir la pantalla, la restauració de partides, les proves i el simulador.

### Les regles de 10 fitxes (versió 2)

El 16 de desembre de 2026 (el dia abans de `RULES_V3_FROM`): **10 fitxes** (els cinc colors, amb l’1 i el 2), 4 amagades (**5.040** faristols), 8 intents, un marc per fitxa i **cap obligació**. Abans del 16 de desembre es podia triar 8, 10 o 12 fitxes; aquell dia també es van provar i descartar les pistes agrupades. Cada partida porta la versió de les regles amb què es va començar (`spec.rules`) i no es reinterpreta mai: una partida de 10 fitxes es reprèn, es mostra i es valida amb les seves regles.

## Pantalla

Tota la pantalla, sense desplaçament vertical (el tauler agafa l’espai que queda i les fitxes s’hi adapten amb unitats de contenidor):

1. **Capçalera**: tornar a l’inici, el nom «RemiCodi» amb el subtítol «Endevina el faristol de l’oponent», «Com es juga», les estadístiques i l’historial, i el so.
2. **Barra**: el mode (repte del dia, amb la data, o partida a l’atzar), l’interruptor «Color» de l’aspecte de les fitxes, el dau (quan el repte del dia ja és acabat), el comptador d’intents i un rellotge discret.
3. **El faristol de l’oponent**, de fusta i en perspectiva, amb les quatre fitxes del revés: de crema, amb «Remi» i «Codi» en dues línies (com el títol) i un filet daurat. En acabar, giren una rere l’altra amb una animació 3D (`rotateY`). Si s’ha endevinat, una llum daurada fa de pany que s’obre. Les fitxes no són a la pàgina fins que es giren.
4. **El tauler** (feltre verd amb detalls daurats): les vuit files, l’activa ressaltada amb el filet daurat, i les fitxes dels intents validats amb el seu marc. Els marcs apareixen d’un en un, d’esquerra a dreta. A la dreta de la fila activa, quan ja hi ha alguna fitxa amb marc verd, hi ha el **botó ✓** (amb forma de casella i marc verd); les altres files hi guarden un espai buit de la mateixa mida.
5. **El missatge**: què fer, què demana la regla per a la fila activa («Fes servir la descoberta i tres fitxes noves»), per què no es pot fer una acció, o el recompte dels marcs de l’últim intent dit en paraules. La primera vegada que se’n descobreixen tres: «Ja en saps tres. Pots deixar-ne una fora per provar dues fitxes noves.»
6. **El teu faristol**, de fusta com el del Remigi, amb les 15 fitxes en **tres files de cinc** (els uns, els dosos i els tresos) i una columna per color, en l’ordre vermell, blau, groc, negre i lila (amb les regles de 10 fitxes, dues files). Senyals que no depenen només del color, a la cantonada de baix a l’esquerra:
   - **✓** sobre un cercle verd: verda (ja saps on va);
   - **↔** sobre un cercle blau, i la fitxa ressaltada amb una llum blava: blava (s’ha de tornar a jugar, en una casella nova);
   - un **punt** blanc: nova (encara no l’has provada);
   - enfosquida i **ratllada**: vermella (no es pot jugar; el toc explica per què);
   - a la fila activa: atenuada i amb una ratlla daurada a sota.

   Les anotacions del jugador (✕ i ★) van a la cantonada de dalt a la dreta i no es barregen amb aquests senyals. A la fila activa, les verdes porten un ✓ (de traç continu si són fixes, de guions si es poden retirar).
7. **Botons**: «Desfés», «Buida», «Anota» i «Valida».

Les fitxes són les del Remigi, amb gruix, dibuixades amb CSS i sense les formes geomètriques del racó. El lila és el del dau (`#8b5cf6`), i amb les fitxes de crema el número és lila fosc (`#7b3fc4`). L’interruptor «Color» de la barra canvia a l’instant entre fitxes **de color amb el número blanc** (el groc, amb el número gairebé negre), com a la resta de l’app, i fitxes **de crema amb el número del color**. La bola de l’interruptor és una fitxa petita que mostra l’aspecte triat. És la mateixa preferència de la configuració general (`remigi:fitxes`): canviar-la aquí la canvia a tota l’app.

El fons de la pantalla és blau petroli amb siluetes de fitxes molt suaus (només el contorn, sense números ni colors).

**A l’ordinador** (amplada de 900 px o més), la columna de l’esquerra porta la barra, el faristol de l’oponent, el missatge i el teu faristol amb els botons; el tauler ocupa tota l’alçada de la dreta. Al tauler gran, l’espai entre fitxes i entre files creix amb la mida de les fitxes perquè els marcs no es toquin.

## Interacció

| Gest | Què fa |
| --- | --- |
| Tocar una fitxa del faristol | La posa a la primera casella lliure on pot anar (una verda, a la seva; o a la casella triada abans). Si ja és a la fila, la treu. |
| Tocar una casella buida | La tria (o deixa de triar-la) per a la fitxa següent. |
| Tocar una fitxa de la fila | La retorna al faristol. |
| Arrossegar del faristol a una casella | La hi posa (la que hi havia torna al faristol). |
| Arrossegar entre caselles de la fila | Les intercanvia (o la mou, si l’altra és buida). |
| Arrossegar de la fila al faristol | La retorna al faristol. |
| Tocar un intent validat | El **copia** a la fila activa, en el mateix ordre, per canviar-ne només les fitxes que calgui. Les que no poden tornar a la mateixa casella (vermelles i blaves) es queden fora, i el missatge ho diu. Es pot desfer. |
| Botó ✓ (a la dreta de la fila activa) | Hi posa **només les fitxes que ja han tingut marc verd**, de tots els intents, cadascuna a la seva casella, i deixa buides les altres. No diu res que els marcs no hagin dit. Es pot desfer; queda apagat si la fila ja les té. |
| Fletxes ← → sobre una fitxa de la fila | La canvia de lloc amb la del costat (teclat). |
| Mantenir premuda una fitxa del faristol, o botó dret | Anotació: sense marca → descartada (✕) → probable (★) → sense marca. |
| «Anota» | El mateix amb un toc normal (l’alternativa accessible a la pulsació llarga). |
| «Desfés» | Recula l’últim canvi de la fila activa (es desa, també en recarregar). |
| «Buida» | Retorna les fitxes de la fila al faristol (les verdes fixes es queden al seu lloc). |

**Totes les accions respecten la regla** (tocar, arrossegar, intercanviar, copiar, ✓, buidar i desfer): si una acció no es pot fer, la fila no canvia i un missatge breu diu per què. En validar, la fila següent ja porta les verdes al seu lloc. Amb una, dues o quatre descobertes, les verdes són **fixes**; amb tres, es poden retirar (tocant-les o arrossegant-les) i tornar a posar. El joc no col·loca mai les blaves sol ni enumera les solucions possibles.

Les anotacions no bloquegen cap fitxa ni canvien les regles. El joc no descarta res sol: les anotacions són del jugador, es conserven tota la partida (també en copiar un intent) i es desen amb ella.

### Quan en tens tres al lloc

Amb les regles de 15 fitxes, això és l’excepció de les tres (vegeu la regla): es pot apartar una descoberta, fins i tot una verda, i provar dues fitxes noves alhora. «Com es juga» ho mostra amb un exemple animat. Amb les regles de 10 fitxes, el consell de «Com es juga» continua sent apartar les verdes i jugar quatre fitxes noves alhora.

## Repte del dia

- Hi ha **un sol repte puntuable al dia**, el mateix per a tothom i sense servidor. El faristol surt de la data de Barcelona (`dayKey`): les combinacions es barregen un cop amb una llavor fixa (`dailyCodeOrder`) i cada dia en pren la següent. Les 15 fitxes tenen una llavor nova (`remicodi:faristols:v3`, 32.760 faristols, comptats des de `RULES_V3_FROM`); les 10 fitxes conserven la `v2` (5.040 faristols, des del 15 de desembre de 2026), de manera que els reptes d’abans no canvien (una prova ho fixa). Cap faristol no es repeteix fins que s’acaba la llista, i dos dies seguits no comparteixen mai més de dues fitxes al mateix lloc.
- Les regles del repte depenen del dia (`dailyRulesVersion`): no hi ha selector de dificultat i no es pot tenir un segon resultat del mateix dia.
- Es desa després de cada acció a `localStorage` (`remigi:remicodi:v3`): intents, fila, anotacions, «Desfés», temps i la versió de les regles de cada partida (`spec.rules`). En tornar es reprèn exactament on era, amb la fila passada per la regla (una verda apartada amb l’excepció de les tres continua fora). No es pot reiniciar. Un desat amb intents que la regla no permet es descarta, i un repte a mitges amb unes regles que no són les del seu dia no es reprèn.
- **El desat v2** (`remigi:remicodi:v2`, sense `rules`) es llegeix sencer amb les regles de 10 fitxes si encara no hi ha el v3, i a partir d’aquí es desa a `v3`. El v2 no es toca.
- El rellotge comença amb la primera acció i s’atura quan la pantalla queda amagada.
- El resultat es veu fins al canvi de dia (mitjanit de Barcelona, també amb l’app oberta).
- Ratxa: dies seguits amb el faristol endevinat. Una derrota o un dia sense jugar la tornen a zero.
- **Les regles d’abans** (`remigi:remicodi:v1`, amb 8, 10 o 12 fitxes i un marc per fitxa): del desat vell només es conserven el so i el resultat del repte de cada dia (`previous`), perquè la ratxa i les estadístiques continuïn. Les partides a mitges, les partides a l’atzar i l’historial eren d’unes altres regles i no es passen al desat nou. El desat vell no es toca.

## Partides a l’atzar

Acabat el repte diari, el dau obre partides il·limitades, sense classificació ni ratxa. Si hi ha una partida a mitges, el dau del repte la reprèn. Tirar el dau des d’una partida a l’atzar en comença una altra. Les partides antigues conserven la llavor i les regles originals. Les noves partides del dau de 15 fitxes fan servir les regles 4 i es desen al dispositiu. La classificació i les regles de Firebase es mantenen igual.

### Una parella possible

Hi ha vuit intents. L’oponent amaga quatre fitxes diferents o bé dues d’iguals i dues de diferents. El joc no revela quina de les dues possibilitats ha sortit. De les 49.140 combinacions ordenades de `diceCodeAt`, 32.760 no tenen cap repetició i 16.380 tenen una parella (15 × 14 × 13 × 6). Això dona una probabilitat d’un terç de trobar una parella.

- Per provar una segona còpia, torna a tocar la mateixa fitxa del faristol o arrossega-la a una altra casella. El signe + indica que en pots afegir una altra i ×2 que ja n’has posat dues. Toca una còpia a la fila per treure-la.
- Cada còpia amagada dona com a màxim un encert. Primer s’assignen els marcs verds i després els blaus, d’esquerra a dreta. Un marc vermell al costat d’un encert de la mateixa fitxa descarta només la còpia de més. Dos marcs vermells descarten la fitxa.
- Dos encerts de la mateixa fitxa en un intent confirmen la parella. Cada còpia descoberta compta una vegada. Amb tres descobertes es manté l’excepció de deixar-ne una fora per fer dues proves quan sigui possible. Les dues verdes de la mateixa fitxa es conserven a les caselles respectives.

### Calibratge del dau

Executa `npx tsx tools/remicodi-parelles.ts` per recórrer tots els secrets amb dues estratègies. Totes dues comencen amb els quatre primers uns. La de referència minimitza la mida esperada del grup de solucions restants entre les files que avalua. L’altra tria a l’atzar una solució compatible amb totes les pistes, amb llavor fixa.

| Estratègia | Repte sense parelles en 8 intents | Dau en 8 intents |
| --- | ---: | ---: |
| Referència | 32.760 de 32.760 | 48.828 de 49.140 |
| Candidat a l’atzar | 29.400 de 32.760 | 38.059 de 49.140 |

Amb el dau, la primera estratègia necessita un novè intent en 312 casos. És el resultat d’una estratègia concreta. El simulador continua després del vuitè intent per mesurar la dificultat, mentre que el joc s’acaba al vuitè.

## Provar les regles noves abans de l’activació

`/remicodi/?regles=15` obre el **mode de prova**: una partida a l’atzar amb les regles de 15 fitxes (la barra diu «Prova de 15 fitxes · Regles noves · sense classificació»), i el dau en tira més amb les mateixes regles. El mode dura tota la sessió del navegador (`sessionStorage`, `remigi:remicodi:prova`) i `?regles=10` el tanca. El repte del dia, la ratxa, la classificació i el núvol no canvien: el repte continua sent el de 10 fitxes fins a `RULES_V3_FROM`. Les partides de prova compten a les estadístiques de les partides a l’atzar d’aquest aparell. Un cop activades les regles, el paràmetre no fa res. «Com es juga» de les regles noves surt sol una vegada (`remigi:remicodi:ajuda:v3`).

## Resultat i compartir

La finestra de resultats comuna (`ResultWindow`, secció `remicodi`, sempre centrada) mostra el faristol revelat, els intents, el temps, la ratxa i la millor ratxa, el percentatge de victòries i la distribució dels intents de les victòries. Botons: Classificació (només el repte del dia), Partida a l’atzar, Inici i Comparteix. «Mira el tauler» la tanca per veure les files; «Resultat» la torna a obrir.

El text per compartir porta el marc de cada fitxa de cada intent, en ordre, sense cap fitxa:

```
🔐 RemiCodi · 16/12/2026
🎯 5/8 · 3 min 42 s

🟥🟦🟥🟦
🟦🟩🟥🟦
🟩🟩🟥🟦
🟩🟩🟩🟥
🟩🟩🟩🟩

🔥 6 dies seguits
Em superes? https://eltauler.cat/remigi/remicodi/
```

L’enllaç surt de `modeShareUrl(gameUrl(), 'remicodi')`, el sistema central d’adreces: quan el joc es publiqui a remigi.cat, només cal canviar l’adreça pública a `ui/gameUrl.ts`.

## Classificació

A la pantalla de les classificacions hi ha la pestanya RemiCodi (Avui i Ahir). Ordre: faristol endevinat, menys intents i, amb els mateixos, menys temps; quatre intents sempre van davant de cinc. Les derrotes només compten a les estadístiques personals. Com que hi ha un sol repte al dia, tothom juga el mateix faristol i amb les mateixes regles. Els documents dels dies de 15 fitxes porten `rules: 3` i la classificació només llegeix els de les regles del dia (`remicodiRanking(rows, rules)`), de manera que mai no es barregen reptes de 10 i de 15 fitxes. Un resultat propi només es publica si és de les regles del dia. Cal publicar les regles noves de Firestore abans de `RULES_V3_FROM` (vegeu FIREBASE.md). Amb sessió de Google es publica automàticament com al RemiDoku. Hi ha un document per compte i dia, cap escriptura durant la partida i una sola consulta de 50 files (desada 10 minuts). Detalls i canvis de la consola a [FIREBASE.md](FIREBASE.md#el-document-del-remicodi).

## Calibratge

El simulador és `tools/remicodi-calibratge.ts` (no va al paquet del jugador) i escriu [REMICODI-CALIBRATGE.md](REMICODI-CALIBRATGE.md), amb els resultats complets:

```bash
npx tsx tools/remicodi-calibratge.ts
```

Juga els **32.760 faristols** fora del navegador amb el motor de regles del joc, i comprova cada intent amb el validador (`isLegalRow`): si un jugador automàtic fes una fila il·legal, l’script s’aturaria.

- **Referència** (la de l’especificació): comença amb 1 vermell, 1 blau, 1 groc i 1 negre; tria l’intent que minimitza la suma dels quadrats dels grups de candidats, i amb tres descobertes considera també files d’exploració (dues descobertes i dues fitxes noves). Dona exactament la distribució esperada: **1, 44, 491, 2.571, 8.126, 15.259, 6.268 i 0** partides resoltes en 1 a 8 intents, **mitjana 5,73584** i màxim 7.
- **Intermedi**: tria un candidat a l’atzar (un candidat sempre compleix la regla).
- **Principiant**: només recorda les pistes dels dos últims intents i tria a l’atzar una fila que hi encaixi i que el joc accepti.

| Configuració | Referència | Intermedi | Principiant |
| --- | ---: | ---: | ---: |
| **El joc**: 15 fitxes amb la regla (32.760 faristols) | 5,74 intents (100 % amb 8, màxim 7) | 6,22 (89,8 %) | 6,23 (89,8 %) |
| 15 fitxes amb la regla però sense l’excepció de les tres | 6,22 (89,7 %, màxim 12) | — | — |
| 15 fitxes sense la regla | — | — | 9,81 (41,4 %) |
| El joc d’abans: 10 fitxes sense la regla (5.040 faristols) | — | 4,28 (100 %) | 5,46 (88,0 %) |

**Lectura.** El repte de 15 fitxes és clarament més difícil que el de 10: l’intermedi passa de 4,28 a 6,22 intents de mitjana i d’endevinar-los tots a perdre’n un de cada deu. La regla ajuda qui juga de pressa (el principiant passa d’un 41,4 % a un 89,8 % de victòries) i l’excepció de les tres és el que separa la referència (5,74, sempre en 7 o menys) de jugar només entre candidats (6,22 i un màxim de 12). Es pot perdre amb jugades legals (el principiant no resol el 10,2 % dels faristols). La regla, però, deixa poc marge: amb alguns faristols, triar sempre la primera fila legal en ordre lexicogràfic porta a la solució abans del vuitè intent. Per això la prova de navegador de la derrota fa servir un dia en què aquest recorregut falla vuit vegades. Són jugadors automàtics: una persona amb les anotacions i els senyals del faristol pot fer-ho diferent, i cal mirar les dades reals després de l’activació.

## Arquitectura

| Fitxer | Què hi ha |
| --- | --- |
| `apps/web/src/remicodi/codi.ts` | El motor pur: les versions de les regles (`RULES`, `RULES_V3_FROM`, `dailyRulesVersion`), les 15 fitxes (`CODE_NUMBERS = 3`, `TILE_COUNT` derivat), els marcs (`tileHints`, `feedback`), combinacions, faristol de cada dia i de cada llavor, la fila activa, validar, anotacions i índex. `CODE_LENGTH = 4` i `MAX_TRIES = 8`. |
| `apps/web/src/remicodi/regles.ts` | La regla de les descobertes, pura: què se sap de les pistes (`knowledgeOf`), on pot anar cada fitxa (`placementIssue`), què demana la fila (`rowIssue`, `validationError`), la fila nova amb les verdes (`startRow`), la fila passada per la regla (`sanitizeRow`), l’estat de cada fitxa (`tileState`) i els missatges. |
| `apps/web/src/remicodi/desat.ts` | Desat local (`v3`, la lectura del `v2` i el pas del `v1`), estadístiques, ratxa, text per compartir i historial (JSON, amb les regles de cada versió). |
| `apps/web/src/remicodi/ranking.ts` | El document de la classificació (amb `rules: 3` els dies de 15 fitxes) i l’ordre. |
| `apps/web/src/remicodi/so.ts` | Els sons, sintetitzats amb Web Audio. |
| `apps/web/src/screens/RemicodiScreen.tsx` | La pantalla (es baixa a part, amb `lazy`). |
| `apps/web/src/screens/RemicodiPeces.tsx`, `RemicodiAjuda.tsx` | Les fitxes, els marcs, «Com es juga» i les estadístiques. |
| `apps/web/src/screens/useRemicodiPointer.ts` | Tocar, arrossegar i mantenir premut. |
| `apps/web/src/screens/RemicodiBoard.tsx` | La classificació (a la pantalla de les classificacions). |
| `apps/web/remicodi/index.html` | L’entrada directa `/remicodi/` amb el títol, la descripció i l’Open Graph propis. |

Cada partida es descriu amb un `GameSpec` (`{ kind, day, seed, rules }`) i el faristol en surt sempre d’aquí (`secretOf`). És el punt d’entrada pensat per a les llavors compartides i els desafiaments entre amics.

## Animacions i so

Toc de fusta en posar i treure, el clac mecànic d’un pany en validar, els marcs que apareixen d’un en un amb notes d’un acord (més encerts, acord més ple), el pany que s’obre i una cadència curta en endevinar-lo, i una baixada suau en perdre. Tot va amb transformacions CSS i cap animació no bloqueja el joc. Amb «moviment reduït», les animacions es redueixen a l’instant. El so es pot apagar a la capçalera i es recorda.

## Millores futures

- **Llavors compartides i desafiaments entre amics**: un enllaç `/remicodi/?llavor=…` que obri la partida de `seedCode(llavor)` per comparar intents amb els amics (el `GameSpec` ja ho permet; falta el tipus `repte` i l’enllaç).
- **Lliga privada i puntuació combinada** amb els altres reptes diaris (RemiDoku i partida del dia). No s’ha implementat cap infraestructura nova per això.
- **Bàner a la portada**: descartat expressament; només hi ha l’enllaç discret.
- **Imatge pròpia per compartir** (Open Graph) quan hi hagi la il·lustració del RemiCodi.
- **Ajustar la dificultat** amb les dades reals del repte de 15 fitxes (vegeu el calibratge).
