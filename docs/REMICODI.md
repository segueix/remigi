# RemiCodi · Endevina el faristol de l’oponent

[Obre el joc](https://eltauler.cat/remigi/remicodi/). Un joc de deducció amb les fitxes del Remigi: l’oponent amaga quatre fitxes al seu faristol i cal endevinar quines són i en quin ordre. Hi ha un repte al dia, igual per a tothom, i després partides a l’atzar amb el dau. Una partida dura de 2 a 4 minuts.

## Regles

- El faristol de l’oponent té **4 fitxes ordenades** d’entre les **8** del joc: els quatre colors del Remigi (vermell, blau, groc i negre) amb l’1 i el 2. No n’hi ha cap de repetida: hi ha 8 · 7 · 6 · 5 = **1.680** faristols possibles.
- Hi ha **8 intents**. Cada intent és una fila de quatre fitxes diferents.
- Després de validar, l’oponent respon amb quatre pistes, **sempre agrupades** en aquest ordre i sense dir a quina fitxa corresponen:
  - **verda** (disc ple): fitxa i posició correctes;
  - **taronja** (anell): la fitxa hi és, en un altre lloc;
  - **grisa** (punt petit): la fitxa no hi és.
  La forma també les distingeix, per a qui no distingeix els colors.
- La partida s’acaba amb quatre verdes (faristol endevinat) o quan s’esgoten els intents.
- No es pot validar una fila incompleta. Una combinació ja provada es rebutja amb un avís i **no gasta cap intent**. Mai no es valida sola en posar la quarta fitxa. Els intents validats no es poden tocar.

## Pantalla

Tota la pantalla, sense desplaçament vertical (el tauler agafa l’espai que queda i les fitxes s’hi adapten amb unitats de contenidor):

1. **Capçalera**: tornar a l’inici, el nom «RemiCodi» amb el subtítol «Endevina el faristol de l’oponent», «Com es juga», les estadístiques i l’historial, i el so.
2. **Barra**: el mode (repte del dia o partida a l’atzar), el dau (quan el repte del dia ja és acabat), el comptador d’intents i un rellotge discret.
3. **El faristol de l’oponent**, de fusta i en perspectiva, amb les quatre fitxes del revés (violetes amb filet daurat). En acabar, giren una rere l’altra amb una animació 3D (`rotateY`). Si s’ha endevinat, una llum daurada fa de pany que s’obre. Les fitxes no són a la pàgina fins que es giren.
4. **El tauler** (blau de nit i violeta amb detalls daurats): les vuit files, l’activa ressaltada amb el filet daurat, i les pistes de cada intent en un quadre de 2 × 2.
5. **El missatge**: què fer, o les pistes de l’últim intent dites en paraules.
6. **El teu faristol**, de fusta com el del Remigi, amb les 8 fitxes en dues files de quatre (els 1 a dalt i els 2 a baix, cada fila en l’ordre dels colors). Les que són a la fila queden atenuades.
7. **Botons**: «Desfés», «Buida», «Anota» i «Valida».

Les fitxes són les del Remigi (crema, amb el número del color i gruix), dibuixades amb CSS i sense les formes geomètriques del racó. El fons és un mosaic de fitxes desenfocat.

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

Les anotacions no bloquegen cap fitxa ni canvien les regles. El joc no dona cap pista ni descarta res sol.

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

El text per compartir no revela cap fitxa:

```
🔐 RemiCodi · 15/12/2026
🎯 4/8 · 1 min 42 s

🟠🟠⚪⚪
🟢🟠🟠⚪
🟢🟢🟠🟠
🟢🟢🟢🟢

🔥 6 dies seguits
Em superes? https://eltauler.cat/remigi/remicodi/
```

L’enllaç surt de `modeShareUrl(gameUrl(), 'remicodi')`, el sistema central d’adreces: quan el joc es publiqui a remigi.cat, només cal canviar l’adreça pública a `ui/gameUrl.ts`.

## Classificació

A la pantalla de les classificacions hi ha la pestanya RemiCodi (Avui i Ahir). Ordre: faristol endevinat, menys intents i, amb els mateixos, menys temps; quatre intents sempre van davant de cinc. Les derrotes només compten a les estadístiques personals. Publicar és voluntari, amb Google, i segueix el model del RemiDoku: un document per compte i dia, cap escriptura durant la partida i una sola consulta de 50 files (desada 10 minuts). Detalls i canvis de la consola a [FIREBASE.md](FIREBASE.md#el-document-del-remicodi).

## Calibratge

El simulador és `tools/remicodi-calibratge.ts` (no va al paquet del jugador) i escriu [REMICODI-CALIBRATGE.md](REMICODI-CALIBRATGE.md):

```bash
npx tsx tools/remicodi-calibratge.ts
```

Tres jugadors automàtics juguen tots els faristols possibles, sense límit d’intents (així es veu què passaria amb 6, 7, 8 o 10):

- **Principiant** (elemental): només recorda les dues últimes pistes i tria a l’atzar un faristol que hi encaixi.
- **Intermedi**: descarta totes les combinacions incompatibles i en tria una de les que queden.
- **Avançat**: tria l’intent que dona més informació (entropia de les pistes).

| 8 fitxes (1.680 faristols) | Mitjana | Victòries amb 8 | En ≤ 6 | En ≤ 7 |
| --- | ---: | ---: | ---: | ---: |
| Principiant | 9,29 | 55,4 % | 36,2 % | 46,4 % |
| Intermedi | 4,88 | 100 % | 97,0 % | 99,9 % |
| Avançat | 4,70 | 100 % | 99,9 % | 100 % |

| 12 fitxes (11.880 faristols) | Mitjana | Victòries amb 8 | En ≤ 6 | En ≤ 7 |
| --- | ---: | ---: | ---: | ---: |
| Principiant | 16,81 | 19,3 % | 10,0 % | 14,4 % |
| Intermedi | 6,10 | 98,4 % | 64,8 % | 91,0 % |
| Avançat | 5,83 | 100 % | 82,2 % | 99,1 % |

**Recomanació: mantenir 8 fitxes i 8 intents.** Qui dedueix amb cura (intermedi) l’endevina sempre, en uns 5 intents (2–4 minuts); qui juga de manera elemental en guanya més de la meitat, i la diferència entre principiant i intermedi (4,4 intents) premia la deducció. Amb 12 fitxes la partida s’allarga més d’un intent, el principiant només en guanya una de cada cinc i, amb 8 intents, fins i tot l’intermedi en perd un 1,6 %: no és clarament millor per a un repte diari curt. La diferència petita entre l’intermedi i l’avançat (0,18 intents) fa que la classificació depengui sobretot de la deducció i després del temps. Si calgués més dificultat, l’opció natural seria 12 fitxes amb 9 o 10 intents (el 100 % de l’intermedi es resol en 10), però caldria proposar-ho abans de canviar-ho.

## Arquitectura

| Fitxer | Què hi ha |
| --- | --- |
| `apps/web/src/remicodi/codi.ts` | El motor pur: fitxes, pistes, combinacions, faristol de cada dia i de cada llavor, la fila activa, validar, anotacions i índex. |
| `apps/web/src/remicodi/desat.ts` | Desat local, estadístiques, ratxa, text per compartir i historial (JSON). |
| `apps/web/src/remicodi/ranking.ts` | El document de la classificació i l’ordre. |
| `apps/web/src/remicodi/so.ts` | Els sons, sintetitzats amb Web Audio. |
| `apps/web/src/screens/RemicodiScreen.tsx` | La pantalla (es baixa a part, amb `lazy`). |
| `apps/web/src/screens/RemicodiPeces.tsx`, `RemicodiAjuda.tsx` | Les fitxes, les pistes, «Com es juga» i les estadístiques. |
| `apps/web/src/screens/useRemicodiPointer.ts` | Tocar, arrossegar i mantenir premut. |
| `apps/web/src/screens/RemicodiBoard.tsx` | La classificació (a la pantalla de les classificacions). |
| `apps/web/remicodi/index.html` | L’entrada directa `/remicodi/` amb el títol, la descripció i l’Open Graph propis. |

Cada partida es descriu amb un `GameSpec` (`{ kind, day, seed }`) i el faristol en surt sempre d’aquí (`secretOf`). És el punt d’entrada pensat per a les llavors compartides i els desafiaments entre amics.

## Animacions i so

Toc de fusta en posar i treure, el clac mecànic d’un pany en validar, les pistes que apareixen una per una amb notes d’un acord (més encerts, acord més ple), el pany que s’obre i una cadència curta en endevinar-lo, i una baixada suau en perdre. Tot va amb transformacions CSS i cap animació no bloqueja el joc. Amb «moviment reduït», les animacions es redueixen a l’instant. El so es pot apagar a la capçalera i es recorda.

## Millores futures

- **Llavors compartides i desafiaments entre amics**: un enllaç `/remicodi/?llavor=…` que obri la partida de `seedCode(llavor)` per comparar intents amb els amics (el `GameSpec` ja ho permet; falta el tipus `repte` i l’enllaç).
- **Lliga privada i puntuació combinada** amb els altres reptes diaris (RemiDoku i partida del dia). No s’ha implementat cap infraestructura nova per això.
- **Bàner a la portada**: descartat expressament; només hi ha l’enllaç discret.
- **Imatge pròpia per compartir** (Open Graph) quan hi hagi la il·lustració del RemiCodi.
- **Dificultat opcional** (12 fitxes, 9–10 intents) si les dades reals mostren que el repte és massa fàcil.
