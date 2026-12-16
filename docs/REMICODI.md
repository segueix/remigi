# RemiCodi · Endevina el faristol de l’oponent

[Obre el joc](https://eltauler.cat/remigi/remicodi/). Un joc de deducció amb les fitxes del Remigi: l’oponent amaga quatre fitxes al seu faristol i cal endevinar quines són i en quin ordre. Hi ha un sol repte al dia, igual per a tothom, que és l’únic que puntua, i després partides a l’atzar amb el dau. Una partida dura de 3 a 6 minuts.

## Regles

Des del 16 de desembre de 2026 hi ha un sol joc (abans es podia triar 8, 10 o 12 fitxes). Aquell mateix dia es van provar les pistes agrupades (només el nombre de verds i de blaus, sense dir quines) i es van descartar: amb 10 fitxes eren massa difícils per a molta gent (vegeu el calibratge).

- El joc té **10 fitxes**: els quatre colors del Remigi (vermell, blau, groc i negre) i el **lila**, amb l’1 i el 2.
- El faristol de l’oponent té **4 fitxes amagades i ordenades**, sense cap de repetida. Hi ha 10 · 9 · 8 · 7 = **5.040** faristols possibles.
- Hi ha **8 intents**. Cada intent és una fila de quatre fitxes diferents.
- Després de validar, **cada fitxa rep un marc**:
  - **verd** (traç continu): és al seu lloc;
  - **blau** (traç de guions): l’oponent la té, però en un altre lloc;
  - **vermell** (traç de punts): l’oponent no la té.

  El traç també els distingeix, per a qui no distingeix els colors.
- La partida s’acaba amb 4 al lloc (faristol endevinat) o quan s’esgoten els intents.
- No es pot validar una fila incompleta. Una combinació ja provada es rebutja amb un avís i **no gasta cap intent**. Mai no es valida sola en posar la quarta fitxa. Els intents validats no es poden tocar.

## Pantalla

Tota la pantalla, sense desplaçament vertical (el tauler agafa l’espai que queda i les fitxes s’hi adapten amb unitats de contenidor):

1. **Capçalera**: tornar a l’inici, el nom «RemiCodi» amb el subtítol «Endevina el faristol de l’oponent», «Com es juga», les estadístiques i l’historial, i el so.
2. **Barra**: el mode (repte del dia, amb la data, o partida a l’atzar), l’interruptor «Color» de l’aspecte de les fitxes, el dau (quan el repte del dia ja és acabat), el comptador d’intents i un rellotge discret.
3. **El faristol de l’oponent**, de fusta i en perspectiva, amb les quatre fitxes del revés: de crema, amb «Remi» i «Codi» en dues línies (com el títol) i un filet daurat. En acabar, giren una rere l’altra amb una animació 3D (`rotateY`). Si s’ha endevinat, una llum daurada fa de pany que s’obre. Les fitxes no són a la pàgina fins que es giren.
4. **El tauler** (feltre verd amb detalls daurats): les vuit files, l’activa ressaltada amb el filet daurat, i les fitxes dels intents validats amb el seu marc. Els marcs apareixen d’un en un, d’esquerra a dreta. A la dreta de la fila activa, quan ja hi ha alguna fitxa amb marc verd, hi ha el **botó ✓** (amb forma de casella i marc verd); les altres files hi guarden un espai buit de la mateixa mida.
5. **El missatge**: què fer, o el recompte dels marcs de l’últim intent dit en paraules.
6. **El teu faristol**, de fusta com el del Remigi, amb les 10 fitxes en dues files de cinc (els 1 a dalt i els 2 a baix, cada fila en l’ordre vermell, blau, groc, negre i lila). Les que són a la fila queden atenuades.
7. **Botons**: «Desfés», «Buida», «Anota» i «Valida».

Les fitxes són les del Remigi, amb gruix, dibuixades amb CSS i sense les formes geomètriques del racó. El lila és el del dau (`#8b5cf6`), i amb les fitxes de crema el número és lila fosc (`#7b3fc4`). L’interruptor «Color» de la barra canvia a l’instant entre fitxes **de color amb el número blanc** (el groc, amb el número gairebé negre), com a la resta de l’app, i fitxes **de crema amb el número del color**. La bola de l’interruptor és una fitxa petita que mostra l’aspecte triat. És la mateixa preferència de la configuració general (`remigi:fitxes`): canviar-la aquí la canvia a tota l’app.

El fons de la pantalla és blau petroli amb siluetes de fitxes molt suaus (només el contorn, sense números ni colors).

**A l’ordinador** (amplada de 900 px o més), la columna de l’esquerra porta la barra, el faristol de l’oponent, el missatge i el teu faristol amb els botons; el tauler ocupa tota l’alçada de la dreta. Al tauler gran, l’espai entre fitxes i entre files creix amb la mida de les fitxes perquè els marcs no es toquin.

## Interacció

| Gest | Què fa |
| --- | --- |
| Tocar una fitxa del faristol | La posa a la primera casella lliure (o a la casella triada abans). Si ja és a la fila, la treu. |
| Tocar una casella buida | La tria (o deixa de triar-la) per a la fitxa següent. |
| Tocar una fitxa de la fila | La retorna al faristol. |
| Arrossegar del faristol a una casella | La hi posa (la que hi havia torna al faristol). |
| Arrossegar entre caselles de la fila | Les intercanvia (o la mou, si l’altra és buida). |
| Arrossegar de la fila al faristol | La retorna al faristol. |
| Tocar un intent validat | El **copia** a la fila activa, en el mateix ordre, per canviar-ne només les fitxes que calgui. Es pot desfer. |
| Botó ✓ (a la dreta de la fila activa) | Hi posa **només les fitxes que ja han tingut marc verd**, de tots els intents, cadascuna a la seva casella, i deixa buides les altres. No diu res que els marcs no hagin dit. Es pot desfer; queda apagat si la fila ja les té. |
| Fletxes ← → sobre una fitxa de la fila | La canvia de lloc amb la del costat (teclat). |
| Mantenir premuda una fitxa del faristol, o botó dret | Anotació: sense marca → descartada (✕) → probable (★) → sense marca. |
| «Anota» | El mateix amb un toc normal (l’alternativa accessible a la pulsació llarga). |
| «Desfés» | Recula l’últim canvi de la fila activa (es desa, també en recarregar). |
| «Buida» | Retorna totes les fitxes de la fila al faristol. |

Les anotacions no bloquegen cap fitxa ni canvien les regles. El joc no descarta res sol: les anotacions són del jugador, es conserven tota la partida (també en copiar un intent) i es desen amb ella.

### Quan en tens tres al lloc

Amb tres fitxes al lloc, per a la casella que falta queden c candidates (les 10 menys les tres verdes i les que ja han sortit amb marc vermell; sovint unes 6). Provar-les d’una en una costa (c + 1) / 2 intents de mitjana i c en el pitjor cas: 3,5 i 6 amb sis candidates. Si s’aparten les verdes i es juguen quatre candidates alhora (una a la casella que falta i les altres tres en les altres caselles), la que surt amb marc verd o blau és la que falta: amb sis candidates costa 2 intents de mitjana i 3 en el pitjor cas (càlcul fet a mà, amb la casella que falta a l’atzar).

El joc no ho fa pel jugador: «Com es juga» ho explica (l’últim pas de l’exemple i una línia de les regles), el botó ✓ estalvia tornar a col·locar les verdes, i la classificació, que ordena per intents, premia qui ho fa. No es marquen soles les fitxes descartades ni hi ha cap pista extra: faria el repte més fàcil, i les anotacions són del jugador.

## Repte del dia

- Hi ha **un sol repte puntuable al dia**, el mateix per a tothom i sense servidor. El faristol surt de la data de Barcelona (`dayKey`): les 5.040 combinacions es barregen un cop amb una llavor fixa (`dailyCodeOrder`, llavor `remicodi:faristols:v2`) i cada dia en pren la següent. Cap faristol no es repeteix fins al cap de 5.040 dies, i dos dies seguits no comparteixen mai més de dues fitxes al mateix lloc.
- Es desa després de cada acció a `localStorage` (`remigi:remicodi:v2`): intents, fila, anotacions, «Desfés» i temps. En tornar es reprèn exactament on era. No es pot reiniciar.
- El rellotge comença amb la primera acció i s’atura quan la pantalla queda amagada.
- El resultat es veu fins al canvi de dia (mitjanit de Barcelona, també amb l’app oberta).
- Ratxa: dies seguits amb el faristol endevinat. Una derrota o un dia sense jugar la tornen a zero.
- **Les regles d’abans** (`remigi:remicodi:v1`, amb 8, 10 o 12 fitxes i un marc per fitxa): del desat vell només es conserven el so i el resultat del repte de cada dia (`previous`), perquè la ratxa i les estadístiques continuïn. Les partides a mitges, les partides a l’atzar i l’historial eren d’unes altres regles i no es passen al desat nou. El desat vell no es toca.

## Partides a l’atzar

Acabat el repte del dia, el dau (el mateix botó rodó i lila del RemiDoku i del RemiCrack) obre partides il·limitades amb una llavor a l’atzar (`seedCode`). Tenen les mateixes regles, no compten per a la classificació ni per a la ratxa i tenen estadístiques a part. «Repte del dia» hi torna.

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

A la pantalla de les classificacions hi ha la pestanya RemiCodi (Avui i Ahir). Ordre: faristol endevinat, menys intents i, amb els mateixos, menys temps; quatre intents sempre van davant de cinc. Les derrotes només compten a les estadístiques personals. Com que hi ha un sol repte al dia, tothom juga el mateix faristol i amb les mateixes regles. El document de Firestore i les regles no canvien. El dia del canvi de regles (el primer dia que s’obri la versió nova), qui ja hagués publicat el repte d’abans no pot publicar el nou (cada compte en té un per dia). Publicar és voluntari, amb Google, i segueix el model del RemiDoku: un document per compte i dia, cap escriptura durant la partida i una sola consulta de 50 files (desada 10 minuts). Detalls i canvis de la consola a [FIREBASE.md](FIREBASE.md#el-document-del-remicodi).

## Calibratge

El simulador és `tools/remicodi-calibratge.ts` (no va al paquet del jugador) i escriu [REMICODI-CALIBRATGE.md](REMICODI-CALIBRATGE.md):

```bash
npx tsx tools/remicodi-calibratge.ts
```

Tres jugadors automàtics juguen tots els faristols possibles, sense límit d’intents (així es veu què passaria amb 6, 7, 8 o 10):

- **Principiant** (elemental): només recorda les pistes dels dos últims intents i tria a l’atzar un faristol que hi encaixi.
- **Intermedi**: descarta totes les combinacions incompatibles i en tria una de les que queden.
- **Avançat**: tria l’intent que dona més informació (entropia de les pistes).

| Configuració | Principiant | Intermedi | Avançat |
| --- | ---: | ---: | ---: |
| **El joc**: 10 fitxes amb el lila, marc per fitxa | 5,43 intents (88,1 % amb 8) | 4,28 (100 %) | 3,83 (100 %) |
| 10 fitxes, pistes agrupades (provades i descartades) | 13,14 (33,2 %) | 5,44 (100 %) | 5,25 (100 %) |
| 8 fitxes, pistes agrupades (la primera versió) | 9,16 (55,9 %) | 4,86 (100 %) | 4,70 (100 %) |

**Lectura.** Amb el marc per fitxa, gairebé tothom endevina el faristol i el repte és fer-ho en pocs intents, com al Wordle: l’intermedi resol en 4,28 intents de mitjana (repartits entre 3 i 6) i la classificació, que ordena per intents i temps, continua separant. Amb les pistes agrupades i les mateixes 10 fitxes, qui només recorda les dues últimes pistes en guanyava un de cada tres, i la diferència entre l’intermedi i l’avançat gairebé desapareixia (0,19 intents). El principiant del simulador és pessimista: una persona amb les anotacions, la còpia d’intents i el botó ✓ ho fa millor.

Si calgués més dificultat, és millor treure intents que tornar a les pistes agrupades: amb el marc per fitxa, el principiant guanya el 79,1 % amb 7 intents i el 69,6 % amb 6, i l’intermedi, el 100 % i el 98,0 %.

## Arquitectura

| Fitxer | Què hi ha |
| --- | --- |
| `apps/web/src/remicodi/codi.ts` | El motor pur: les 10 fitxes amb el lila, els marcs (`tileHints`, `feedback`), les verdes conegudes (`knownGreens`), combinacions, faristol de cada dia i de cada llavor, la fila activa, validar, anotacions i índex. |
| `apps/web/src/remicodi/desat.ts` | Desat local (`v2`, i el pas del `v1`), estadístiques, ratxa, text per compartir i historial (JSON). |
| `apps/web/src/remicodi/ranking.ts` | El document de la classificació i l’ordre. |
| `apps/web/src/remicodi/so.ts` | Els sons, sintetitzats amb Web Audio. |
| `apps/web/src/screens/RemicodiScreen.tsx` | La pantalla (es baixa a part, amb `lazy`). |
| `apps/web/src/screens/RemicodiPeces.tsx`, `RemicodiAjuda.tsx` | Les fitxes, els marcs, «Com es juga» i les estadístiques. |
| `apps/web/src/screens/useRemicodiPointer.ts` | Tocar, arrossegar i mantenir premut. |
| `apps/web/src/screens/RemicodiBoard.tsx` | La classificació (a la pantalla de les classificacions). |
| `apps/web/remicodi/index.html` | L’entrada directa `/remicodi/` amb el títol, la descripció i l’Open Graph propis. |

Cada partida es descriu amb un `GameSpec` (`{ kind, day, seed }`) i el faristol en surt sempre d’aquí (`secretOf`). És el punt d’entrada pensat per a les llavors compartides i els desafiaments entre amics.

## Animacions i so

Toc de fusta en posar i treure, el clac mecànic d’un pany en validar, els marcs que apareixen d’un en un amb notes d’un acord (més encerts, acord més ple), el pany que s’obre i una cadència curta en endevinar-lo, i una baixada suau en perdre. Tot va amb transformacions CSS i cap animació no bloqueja el joc. Amb «moviment reduït», les animacions es redueixen a l’instant. El so es pot apagar a la capçalera i es recorda.

## Millores futures

- **Llavors compartides i desafiaments entre amics**: un enllaç `/remicodi/?llavor=…` que obri la partida de `seedCode(llavor)` per comparar intents amb els amics (el `GameSpec` ja ho permet; falta el tipus `repte` i l’enllaç).
- **Lliga privada i puntuació combinada** amb els altres reptes diaris (RemiDoku i partida del dia). No s’ha implementat cap infraestructura nova per això.
- **Bàner a la portada**: descartat expressament; només hi ha l’enllaç discret.
- **Imatge pròpia per compartir** (Open Graph) quan hi hagi la il·lustració del RemiCodi.
- **Ajustar la dificultat** amb les dades reals: si el repte resulta massa fàcil, 7 intents (vegeu el calibratge); si és massa difícil, 9.
