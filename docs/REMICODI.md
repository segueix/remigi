# RemiCodi · Endevina el faristol de l’oponent

[Obre el joc](https://eltauler.cat/remigi/remicodi/). Un joc de deducció amb les fitxes del Remigi: l’oponent amaga quatre fitxes al seu faristol i cal endevinar quines són i en quin ordre. Hi ha un repte al dia, igual per a tothom, i després partides a l’atzar amb el dau. Una partida dura de 2 a 4 minuts.

## Regles

- El faristol de l’oponent té **4 fitxes ordenades** d’entre les del joc, sense cap de repetida. Abans de començar cada partida es tria la mida:
  - **8 fitxes** (per defecte): els quatre colors del Remigi (vermell, blau, groc i negre) amb l’1 i el 2. Hi ha 8 · 7 · 6 · 5 = **1.680** faristols possibles.
  - **10 fitxes**: a més, el 3 vermell i el 3 blau. **5.040** faristols.
  - **12 fitxes**: els quatre colors amb l’1, el 2 i el 3. **11.880** faristols.

  El selector («Fitxes 8 · 10 · 12») ocupa el lloc del missatge fins a la primera acció. Després la mida queda fixada fins a la partida següent, i la tria es recorda per a les partides noves. Cada mida té el seu faristol del dia (el de 8 és el mateix d’abans) i la mida es veu a la barra.
- Hi ha **8 intents**. Cada intent és una fila de quatre fitxes diferents.
- Després de validar, **cada fitxa de l’intent rep un marc**:
  - **verd** (traç continu): la fitxa és al seu lloc;
  - **blau** (traç de guions): l’oponent la té, però en un altre lloc;
  - **vermell** (traç de punts): l’oponent no la té.
  El traç també els distingeix, per a qui no distingeix els colors. Una línia fosca per dins separa el marc de la fitxa encara que siguin del mateix color.
- La partida s’acaba amb quatre marcs verds (faristol endevinat) o quan s’esgoten els intents.
- No es pot validar una fila incompleta. Una combinació ja provada es rebutja amb un avís i **no gasta cap intent**. Mai no es valida sola en posar la quarta fitxa. Els intents validats no es poden tocar.

## Pantalla

Tota la pantalla, sense desplaçament vertical (el tauler agafa l’espai que queda i les fitxes s’hi adapten amb unitats de contenidor):

1. **Capçalera**: tornar a l’inici, el nom «RemiCodi» amb el subtítol «Endevina el faristol de l’oponent», «Com es juga», les estadístiques i l’historial, i el so.
2. **Barra**: el mode (repte del dia o partida a l’atzar), l’interruptor «Color» de l’aspecte de les fitxes, el dau (quan el repte del dia ja és acabat), el comptador d’intents i un rellotge discret.
3. **El faristol de l’oponent**, de fusta i en perspectiva, amb les quatre fitxes del revés: de crema, amb «Remi» i «Codi» en dues línies (com el títol) i un filet daurat. En acabar, giren una rere l’altra amb una animació 3D (`rotateY`). Si s’ha endevinat, una llum daurada fa de pany que s’obre. Les fitxes no són a la pàgina fins que es giren.
4. **El tauler** (feltre verd amb detalls daurats): les vuit files, l’activa ressaltada amb el filet daurat, i el marc de cada fitxa dels intents validats. Els marcs apareixen d’un en un, d’esquerra a dreta.
5. **El missatge**: què fer, o el recompte dels marcs de l’últim intent dit en paraules.
6. **El teu faristol**, de fusta com el del Remigi, amb les 8 fitxes en dues files de quatre (els 1 a dalt i els 2 a baix, cada fila en l’ordre dels colors). Les que són a la fila queden atenuades.
7. **Botons**: «Desfés», «Buida», «Anota» i «Valida».

Les fitxes són les del Remigi, amb gruix, dibuixades amb CSS i sense les formes geomètriques del racó. L’interruptor «Color» de la barra canvia a l’instant entre fitxes **de color amb el número blanc** (el groc, amb el número gairebé negre), com a la resta de l’app, i fitxes **de crema amb el número del color**. La bola de l’interruptor és una fitxa petita que mostra l’aspecte triat. És la mateixa preferència de la configuració general (`remigi:fitxes`): canviar-la aquí la canvia a tota l’app.

El fons de la pantalla és blau petroli amb siluetes de fitxes molt suaus (només el contorn, sense números ni colors).

**A l’ordinador** (amplada de 900 px o més), la columna de l’esquerra porta la barra, el faristol de l’oponent, el missatge i el teu faristol amb els botons; el tauler ocupa tota l’alçada de la dreta. A 1280 × 800, cada casella dels intents fa 60 × 77 px (abans, 32 × 41 al mòbil i 45 × 58 a l’escriptori).

## Interacció

| Gest | Què fa |
| --- | --- |
| Tocar una fitxa del faristol | La posa a la primera casella lliure (o a la casella triada abans). Si ja és a la fila, la treu. |
| Tocar una casella buida | La tria (o deixa de triar-la) per a la fitxa següent. |
| Tocar una fitxa de la fila | La retorna al faristol. |
| Arrossegar del faristol a una casella | La hi posa (la que hi havia torna al faristol). |
| Arrossegar entre caselles de la fila | Les intercanvia (o la mou, si l’altra és buida). |
| Arrossegar de la fila al faristol | La retorna al faristol. |
| Fletxes ← → sobre una fitxa de la fila | La canvia de lloc amb la del costat (teclat). |
| Mantenir premuda una fitxa del faristol, o botó dret | Anotació: sense marca → descartada (✕) → probable (★) → sense marca. |
| «Anota» | El mateix amb un toc normal (l’alternativa accessible a la pulsació llarga). |
| «Desfés» | Recula l’últim canvi de la fila activa (es desa, també en recarregar). |
| «Buida» | Retorna totes les fitxes de la fila al faristol. |

Les anotacions no bloquegen cap fitxa ni canvien les regles. El joc no descarta res sol: les anotacions són del jugador.

## Repte del dia

- El faristol surt de la data de Barcelona (`dayKey`), el mateix per a tothom i sense servidor: les 1.680 combinacions es barregen un cop amb una llavor fixa (`dailyCodeOrder`) i cada dia en pren la següent. Cap faristol no es repeteix fins al cap de 1.680 dies, i dos dies seguits no comparteixen mai més de dues fitxes al mateix lloc.
- Es desa després de cada acció a `localStorage` (`remigi:remicodi:v1`): intents, fila, anotacions, «Desfés» i temps. En tornar es reprèn exactament on era. No es pot reiniciar.
- El rellotge comença amb la primera acció i s’atura quan la pantalla queda amagada.
- El resultat es veu fins al canvi de dia (mitjanit de Barcelona, també amb l’app oberta).
- Ratxa: dies seguits amb el faristol endevinat. Una derrota o un dia sense jugar la tornen a zero.

## Partides a l’atzar

Acabat el repte del dia, el dau (el mateix botó rodó i lila del RemiDoku i del RemiCrack) obre partides il·limitades amb una llavor a l’atzar (`seedCode`). Tenen les mateixes regles, no compten per a la classificació ni per a la ratxa i tenen estadístiques a part. «Repte del dia» hi torna.

## Resultat i compartir

La finestra de resultats comuna (`ResultWindow`, secció `remicodi`, sempre centrada) mostra el faristol revelat, els intents, el temps, la ratxa i la millor ratxa, el percentatge de victòries i la distribució dels intents de les victòries. Botons: Classificació (només el repte del dia), Partida a l’atzar, Inici i Comparteix. «Mira el tauler» la tanca per veure les files; «Resultat» la torna a obrir.

El text per compartir porta el marc de cada fitxa en ordre, però no revela cap fitxa:

```
🔐 RemiCodi · 15/12/2026
🎯 4/8 · 1 min 42 s

🟥🟦🟦🟥
🟩🟦🟥🟦
🟩🟩🟦🟦
🟩🟩🟩🟩

🔥 6 dies seguits
Em superes? https://eltauler.cat/remigi/remicodi/
```

L’enllaç surt de `modeShareUrl(gameUrl(), 'remicodi')`, el sistema central d’adreces: quan el joc es publiqui a remigi.cat, només cal canviar l’adreça pública a `ui/gameUrl.ts`.

## Classificació

A la pantalla de les classificacions hi ha la pestanya RemiCodi (Avui i Ahir). Ordre: faristol endevinat, menys intents i, amb els mateixos, menys temps; quatre intents sempre van davant de cinc. Les derrotes només compten a les estadístiques personals. Només s’hi pot publicar el repte de **8 fitxes**: els de 10 i 12 són per provar les mides i no es barregen amb els altres (el document de Firestore no canvia). Publicar és voluntari, amb Google, i segueix el model del RemiDoku: un document per compte i dia, cap escriptura durant la partida i una sola consulta de 50 files (desada 10 minuts). Detalls i canvis de la consola a [FIREBASE.md](FIREBASE.md#el-document-del-remicodi).

## Calibratge

El simulador és `tools/remicodi-calibratge.ts` (no va al paquet del jugador) i escriu [REMICODI-CALIBRATGE.md](REMICODI-CALIBRATGE.md):

```bash
npx tsx tools/remicodi-calibratge.ts
```

Tres jugadors automàtics juguen tots els faristols possibles, sense límit d’intents (així es veu què passaria amb 6, 7, 8 o 10):

- **Principiant** (elemental): només recorda els marcs dels dos últims intents i tria a l’atzar un faristol que hi encaixi.
- **Intermedi**: descarta totes les combinacions incompatibles i en tria una de les que queden.
- **Avançat**: tria l’intent que dona més informació (entropia dels marcs).

Amb els marcs per fitxa (des del 16 de desembre de 2026). La taula completa de les tres mides, amb 10 fitxes inclosa, és a [REMICODI-CALIBRATGE.md](REMICODI-CALIBRATGE.md):

| 8 fitxes (1.680 faristols) | Mitjana | Victòries amb 8 | En ≤ 4 | En ≤ 5 | En ≤ 6 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Principiant | 3,89 | 99,9 % | 78,7 % | 88,2 % | 94,5 % |
| Intermedi | 3,55 | 100 % | 93,0 % | 100 % | 100 % |
| Avançat | 3,40 | 100 % | 99,7 % | 100 % | 100 % |

| 10 fitxes (5.040 faristols) | Mitjana | Victòries amb 8 | En ≤ 4 | En ≤ 5 | En ≤ 6 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Principiant | 5,43 | 88,1 % | 46,4 % | 60,4 % | 69,6 % |
| Intermedi | 4,28 | 100 % | 64,8 % | 89,8 % | 98,0 % |
| Avançat | 3,83 | 100 % | 90,8 % | 100 % | 100 % |

| 12 fitxes (11.880 faristols) | Mitjana | Victòries amb 8 | En ≤ 4 | En ≤ 5 | En ≤ 6 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Principiant | 7,15 | 65,7 % | 24,1 % | 38,1 % | 48,0 % |
| Intermedi | 5,02 | 99,2 % | 34,6 % | 71,1 % | 88,2 % |
| Avançat | 4,30 | 100 % | 63,4 % | 99,7 % | 100 % |

Amb les pistes agrupades d’abans, amb 8 fitxes, el principiant necessitava 9,29 intents (55,4 % de victòries), l’intermedi 4,88 i l’avançat 4,70.

**Lectura.** Saber a quina fitxa correspon cada marc dona molta més informació: amb 8 fitxes gairebé tothom guanya (fins i tot el principiant, el 99,9 %) i la partida es resol en 3 o 4 intents. Per decidir-ho jugant, el joc deixa triar 8, 10 o 12 fitxes, i les estadístiques («Per mida») comparen les partides, les victòries i la mitjana d’intents i de temps de cada mida. Amb 10 fitxes, el principiant en guanya el 88 % i l’intermedi resol en 4,3 intents. Si es vol recuperar el repte, l’opció que les simulacions justifiquen és **12 fitxes (els números de l’1 al 3) amb 8 intents**: l’intermedi resol en uns 5 intents (99,2 %), el principiant en guanya dos de cada tres i la diferència entre estratègies torna a premiar la deducció. Reduir els intents amb 8 fitxes (per exemple, a 6) gairebé no canvia res: el principiant encara en guanyaria el 94,5 %.

## Arquitectura

| Fitxer | Què hi ha |
| --- | --- |
| `apps/web/src/remicodi/codi.ts` | El motor pur: fitxes, marcs de cada fitxa, combinacions, faristol de cada dia i de cada llavor, la fila activa, validar, anotacions i índex. |
| `apps/web/src/remicodi/desat.ts` | Desat local, estadístiques, ratxa, text per compartir i historial (JSON). |
| `apps/web/src/remicodi/ranking.ts` | El document de la classificació i l’ordre. |
| `apps/web/src/remicodi/so.ts` | Els sons, sintetitzats amb Web Audio. |
| `apps/web/src/screens/RemicodiScreen.tsx` | La pantalla (es baixa a part, amb `lazy`). |
| `apps/web/src/screens/RemicodiPeces.tsx`, `RemicodiAjuda.tsx` | Les fitxes, els marcs, «Com es juga» i les estadístiques. |
| `apps/web/src/screens/useRemicodiPointer.ts` | Tocar, arrossegar i mantenir premut. |
| `apps/web/src/screens/RemicodiBoard.tsx` | La classificació (a la pantalla de les classificacions). |
| `apps/web/remicodi/index.html` | L’entrada directa `/remicodi/` amb el títol, la descripció i l’Open Graph propis. |

Cada partida es descriu amb un `GameSpec` (`{ kind, day, seed }`) i el faristol en surt sempre d’aquí (`secretOf`). És el punt d’entrada pensat per a les llavors compartides i els desafiaments entre amics.

## Animacions i so

Toc de fusta en posar i treure, el clac mecànic d’un pany en validar, els marcs que apareixen un per un amb notes d’un acord (més encerts, acord més ple), el pany que s’obre i una cadència curta en endevinar-lo, i una baixada suau en perdre. Tot va amb transformacions CSS i cap animació no bloqueja el joc. Amb «moviment reduït», les animacions es redueixen a l’instant. El so es pot apagar a la capçalera i es recorda.

## Millores futures

- **Llavors compartides i desafiaments entre amics**: un enllaç `/remicodi/?llavor=…` que obri la partida de `seedCode(llavor)` per comparar intents amb els amics (el `GameSpec` ja ho permet; falta el tipus `repte` i l’enllaç).
- **Lliga privada i puntuació combinada** amb els altres reptes diaris (RemiDoku i partida del dia). No s’ha implementat cap infraestructura nova per això.
- **Bàner a la portada**: descartat expressament; només hi ha l’enllaç discret.
- **Imatge pròpia per compartir** (Open Graph) quan hi hagi la il·lustració del RemiCodi.
- **Dificultat opcional** (12 fitxes, 9–10 intents) si les dades reals mostren que el repte és massa fàcil.
