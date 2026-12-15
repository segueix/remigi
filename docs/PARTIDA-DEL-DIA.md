# La partida del dia

Cada dia hi ha **una partida igual per a tothom**, a dalt de la taula de l'inici
(«Partida del dia #N», en un bàner a dalt de tot, al costat del RemiDoku del dia). Codi: `apps/web/src/dia/daily.ts` (lògica pura),
`apps/web/src/screens/DiaScreen.tsx` i `App.tsx`.

## Igual per a tothom

- El dia és el de **Barcelona** (`Europe/Madrid`, `dayKey`): la partida canvia
  a mitjanit de Barcelona per a tothom, sigui on sigui. L'inici en mostra el
  compte enrere (`msUntilNextDay`).
- La llavor surt d'aquesta data (`daySeed`, FNV-1a de `remigi:dia:AAAA-MM-DD`).
- No cal cap servidor ni cap acció diària: cada aparell calcula la llavor pel
  seu compte i el generador amb llavor (mulberry32) barreja el sac igual.
- Amb la llavor, el motor reparteix: la teva mà de 14 fitxes i **la resta del
  sac en el mateix ordre** són iguals a tots els aparells.
- Rivals: 2, de nivell Mitjà, amb noms triats amb la mateixa llavor.
- Comença sempre el jugador.
- Els rivals juguen amb una llavor per torn (`turnSeed`): davant de la mateixa
  taula, la mateixa jugada. Si dos jugadors fan les mateixes jugades, la
  partida és idèntica.

## Puntuació

| Resultat | Què compta | Millor |
|---|---|---|
| Guanyes (número 1 de la taula) | Les teves jugades (torns teus, robar inclòs) | Menys |
| No guanyes | Punts que et queden a la mà (joker, 30) | Menys |

Qualsevol victòria és millor que qualsevol derrota (`compareResults`).

Es juga **un sol cop al dia**: compta el primer resultat. Una partida a mitges
es desa (`remigi:game:dia`) i es reprèn; si s'acaba un altre dia, compta per al
dia en què es va començar.

Amb compte de Google, l'«un sol cop» val per a tots els aparells: el resultat
el desa el primer aparell que acaba (`dia/{dia}/resultats/{uid}`, que només es
pot crear un cop), i els altres el porten cap a ells (`adoptResult`) en entrar
al compte, en tornar a l'app (com a molt cada 15 s) i abans de començar la
partida. Si en un aparell hi havia la partida d'aquell dia oberta o a mitges,
es tanca i es mostra el resultat; si s'acaba en dos aparells alhora, compta el
del compte.

## Ratxa

- **Ratxa**: dies seguits que has quedat número 1. Si avui encara no has jugat,
  la d'ahir continua viva fins que s'acaba el dia.
- **Millor ratxa** i quadrets dels últims 7 dies (🟩 número 1, 🟥 no, ⬜ no
  jugada).
- El resultat es comparteix (menú del mòbil o WhatsApp) amb el número del dia,
  el resultat, la ratxa, els quadrets i l'enllaç.

No mou l'habilitat del joc lliure. Es desa a `remigi:dia` (els últims 400 dies).

## Rànquings amb el compte de Google

Projecte de Firebase `remigi-c37ac` (pla Spark, gratuït). Codi:
`apps/web/src/cloud/` (`firebase.ts` connexió, `ranking.ts` lògica pura,
`useCloud.ts` sessió), `apps/web/src/screens/Classificacions.tsx` (la pantalla)
i `apps/web/src/components/RankingTable.tsx` (la taula comuna).

### La pantalla de classificacions

Totes les classificacions són en una sola pantalla, «Classificacions», que
s'obre des de cada enllaç «Classificació» de l'inici (partida del dia,
RemiDoku i Tretigis) i des del Tretigis, cadascun pel seu joc:

- **A dalt, el joc**: Partida del dia, RemiDoku, Tretigis, RemiCrack i Remigi
  TV, cada un amb la seva icona i el color del seu bàner. Primer els dos
  reptes diaris, com a la fila de dalt de l'inici.
- **A sota, el període**, només si n'hi ha més d'un: Avui, Ahir, Setmana, Mes
  i Ratxes a la partida del dia; Avui i Ahir al RemiDoku.
- **La taula comuna**: els tres primers en un **podi** (el primer al mig) i la
  resta en files amb la posició, el nom i les xifres. La capçalera diu un sol
  cop què és cada columna; a la partida del dia, «Resultat» (jugades, o
  «−punts» en vermell si ha perdut) i «Rivals» (el desempat, en verd). La teva
  fila porta l'etiqueta «Tu», va amb el color del joc i, si queda per sota de
  la pantalla, es queda enganxada a baix.
- Mentre carrega, unes files grises; si falla, «Torna-ho a provar». Les
  explicacions de com es compta van plegades a sota («Com es compta»).
- La pantalla de la partida del dia (en acabar-la o des de «Resultat») mostra
  només les de la partida del dia i l'enllaç «Totes les classificacions».

- **Entrar amb Google** és opcional i es fa des de la pantalla de la partida
  del dia. Sense compte tot funciona igual; els rànquings es poden mirar.
- Al rànquing només surt l'**àlies** (el nom del jugador a Remigi), mai el nom
  ni el correu de Google.
- El SDK de Firebase es baixa a demanda: només si s'obre la partida del dia o
  si en aquest aparell ja s'havia entrat amb Google.
- **Rànquing d'avui** (`dia/{dia}/resultats/{uid}`): ordenat per `score`
  (victòria: jugades; derrota: 1000 + punts a la mà). Es crea un sol cop.
- **Rànquing de ratxes** (`jugadors/{uid}`): àlies, ratxa, millor ratxa i
  últim dia jugat. Una ratxa només compta si s'ha jugat avui o ahir.
- **Rànquings de la setmana i del mes** (`setmana/{AAAA-Www}`,
  `mes/{AAAA-MM}`): els punts del dia sumats, fins ahir. Vegeu
  [Setmana i mes](#setmana-i-mes).
- En acabar la partida del dia (o en entrar amb Google després), el resultat
  d'avui o d'ahir i la ratxa pugen sols.

### Què es desa al compte de Google

Només això, i res més (cap historial de partides, temporades acabades ni
reptes):

| On | Què | Qui ho llegeix |
|---|---|---|
| `perfils/{uid}` | Nom; nivell (habilitat, partides, victòries, calibratge); lliga en curs: escala, localitat, configuració i la temporada d'ara amb els rivals (nom, població, força), el calendari i la classificació; quantes temporades acabades | Només el jugador |
| `jugadors/{uid}` | Àlies i ratxa (rànquing de ratxes) | Tothom |
| `remicrack/{uid}` | RemiCrack: nivell (grau, intents fallats, rècord), ajudes acumulades, estrelles de cada nivell, cofres oberts, nivells oberts, temps jugat i ratxa (vegeu `docs/REMICRACK.md`) | Només el jugador |
| `remicrackNivells/{uid}` | Classificació del RemiCrack: àlies, nivell on és i estrelles | Tothom |
| `dia/{dia}/resultats/{uid}` | Resultat de la partida del dia | Tothom |

- **En entrar** en un aparell: de cada part es queda la més avançada (nivell:
  més partides; lliga: més temporades i jornades). L'historial de l'aparell es
  conserva. La ratxa de la partida del dia es recupera de `jugadors/{uid}`.
- **Després**, cada canvi del nivell o la lliga es puja (ajuntant els canvis
  en 2 s). No es puja res fins que s'ha llegit el compte, perquè un aparell
  nou no esborri el que hi havia.
- Firestore no accepta llistes dins de llistes: el calendari es desa com un
  text per jornada (`a,b,c|d,e,f`).
- Codi: `cloud/cloudSave.ts` (pur) i `cloud/useCloudSync.ts`. Es pot entrar
  amb Google des de la pantalla del dia o des del perfil.

### Configuració de Firebase (es fa a la consola)

1. Authentication → Método de acceso → **Google** habilitat.
2. Authentication → Configuración → **Dominios autorizados**:
   `segueix.github.io` i `eltauler.cat` (i `localhost`).
3. Firestore Database creada (modo producción, `eur3`).
4. Firestore Database → **Reglas**: enganxar [`firestore.rules`](../firestore.rules)
   i **Publicar**. Sense aquestes regles, els rànquings no carreguen
   (`permission-denied`).

### Límits

La partida es juga al navegador: qui en sàpiga pot enviar un resultat fals.
Les regles només deixen escriure el propi resultat, un cop per dia i amb
valors coherents. Com que la partida del dia és determinista, es podria
verificar reproduint les jugades amb Cloud Functions (pla Blaze).

## Com es juga i es comparteix

- El bàner de l'inici porta **directament a la partida**. Si ja s'ha jugat
  avui, porta al resultat i al rànquing.
- En acabar, a dalt hi ha la **posició al rànquing d'avui** («Ets el 3r de
  25», `fetchDayPlace`) i un sol botó: **«📣 Comparteix: em superes?»**, amb el
  resultat, els quadrets i un enllaç `…/remigi/?partida=dia` que obre
  directament la partida del dia.
- **Entrar amb Google** només es fa a dalt de l'inici. En entrar amb el nom de
  casa («Jugador»), es demana un sol cop amb quin nom vols jugar, i es proposa
  el nom de pila del compte.

## Quota gratuïta de Firestore (pla Spark)

Límits diaris: 50.000 lectures i 20.000 escriptures. Per arribar al màxim de
gent sense pagar:

| Què | Cost per jugador |
|---|---|
| Obrir l'app amb sessió (llegir el compte i la ratxa) | 2 lectures |
| Rànquing d'avui: top 10 (`RANKING_SIZE`), desat 10 min a l'aparell (`cloud/cache.ts`) | ≤ 10 lectures |
| Rànquing de ratxes: top 10 de les vives, filtrat a Firestore | ≤ 10 lectures |
| Rànquings de la setmana i del mes: un document cadascun, desat 10 min | 2 lectures |
| Rècords de la setmana, del mes i de ratxa, desats 10 min | ≤ 12 lectures |
| Posició al rànquing: dos recomptes amb la puntuació que l'app ja sap | 2 lectures |
| Pujar el resultat del dia (sense llegir-lo abans) i la ratxa | 2 escriptures |
| Nivell i lliga: com a molt cada 30 min, i en tancar o amagar l'app | ~1–3 escriptures |

Uns 25 lectures i 4 escriptures al dia per jugador: uns 2.000–3.000
jugadors diaris dins de la quota gratuïta. Els rànquings desats s'esborren
quan puges el teu resultat, perquè et vegis de seguida.

El rànquing de ratxes demana l'índex compost de `firestore.indexes.json`
(`jugadors`: `lastDay` ↑, `streak` ↓). Mentre no hi sigui, funciona igual però
llegeix més files (30) i les filtra a l'aparell.

## Desempat

El rànquing del dia ordena per un sol camp, `score` (menys, millor):

- **Victòria:** `jugades × 1000 + (999 − punts dels rivals)`. Primer menys
  jugades; amb les mateixes, qui deixa els rivals amb més punts a la mà
  (guanyar «més fort»).
- **Derrota:** `1.000.000 + punts a la mà × 1000 + jugades`. Sempre per sota de
  qualsevol victòria.

El resultat porta el camp `rivals` (punts que els quedaven als rivals). Els
resultats d'abans no en porten: compten com a 0 i l'app els torna a puntuar en
llegir-los. Si les regles publicades encara són les d'abans, l'app desa el
format antic (sense `rivals`) perquè el resultat no es perdi.

## Setmana i mes

`apps/web/src/cloud/period.ts` (pur) i el pas `--periodes` de
`tools/jugadors-automatics/publica.ts`.

El `score` del dia no es pot sumar: una derrota val més d'un milió, i les
jugades d'un dilluns (fàcil) no valen el que les d'un dissabte. Per això cada
dia es converteix en **punts del dia** segons la posició a la classificació
final d'aquell dia:

    punts = round(100 × (N − posició + 1) / N)

amb N jugadors aquell dia (els empats comparteixen posició i punts). El primer
en treu 100 i l'últim una mica més de 0, hi jugui la gent que hi jugui. Per
exemple, quedar 4t de 40 val 93 punts, sigui el dia que sigui.

- **Setmana:** de dilluns a diumenge (setmana ISO), el cicle sencer de
  dificultats. **Mes:** el mes natural.
- Es **sumen tots els dies** jugats del període; qui no juga un dia no en suma.
- **Desempat:** més victòries i, després, menys jugades sumades a les
  victòries.
- Els **jugadors automàtics hi compten**, com al rànquing del dia.
- Compta **fins ahir**: la tasca programada, en tancar la classificació d'ahir
  (a partir de les 6 h), refà `setmana/{clau}` i `mes/{clau}` llegint les
  classificacions finals dels dies del període (com a molt 7 + 31 lectures,
  un cop al dia). Si a un dia li falta la fotografia final, en llegeix els
  resultats. La classificació mostra el període que conté ahir: el dilluns, la
  setmana passada (ja final); el dia 1, el mes passat.
- Qui el mira llegeix **un sol document** (desat 10 minuts a l'aparell): les
  deu primeres files i, a sota, la teva si no hi ets.
- Cal publicar les regles de [`firestore.rules`](../firestore.rules) amb
  `setmana/{id}` i `mes/{id}` (lectura per a tothom, escriptura només amb la
  clau de servei); sense elles, la Setmana i el Mes diuen que no s'ha pogut
  carregar.

### Rècords

A sobre de la llista de la Setmana, el Mes i les Ratxes surt el **rècord
de tots els temps** i **tots els que l'han fet** (empats inclosos):

- **Setmana i mes**: la puntuació més alta de qualsevol setmana (o mes), amb
  cada jugador i període que l'ha feta; si el període encara no s'ha acabat,
  hi diu «en curs». La tasca programada, cada cop que refà un període (o si
  encara no hi ha cap rècord), el torna a calcular de zero llegint tots els
  documents de la col·lecció (unes 52 lectures l'any per a les setmanes) i el
  desa a `setmana/record` i `mes/record`. Les regles ja el deixen llegir:
  és dins de `setmana/{id}` i `mes/{id}`. Qui el mira, una lectura més.
- **Ratxes**: la `bestStreak` més alta de `jugadors` (consulta amb l'índex
  simple que Firestore fa sol, ≤ 10 lectures, desada 10 min); hi surten tots
  els que la tenen i, si la ratxa encara dura, «encara en marxa».

## Dificultat de la setmana i sortida garantida

`apps/web/src/dia/plan.ts`. Igual per a tothom, segons el dia de la setmana a
Barcelona (sense Expert, per no trencar la ratxa de tothom cada setmana):

| Dia | Rivals | Força | Etiqueta |
|---|---|---|---|
| Dilluns | 2 | 1000 | Fàcil ● |
| Dimarts | 2 | 1100 | Suau ●● |
| Dimecres | 2 | 1200 | Mitjà ●●● |
| Dijous | 2 | 1250 | Mitjà+ ●●● |
| Divendres | 2 | 1300 | Exigent ●●●● |
| Dissabte | 2 | 1400 | Avançat ●●●●● |
| Diumenge | 3 | 1350 | Taula de 4 ●●●● |

**Sempre es pot obrir.** Abans de la sortida inicial només es pot obrir o
robar, i els rivals juguen sempre igual davant de la mateixa taula: el camí fins
a la sortida és el mateix per a tothom. L'app prova fins a 12 barreges del dia
(`candidateSeed`) i es queda amb la primera amb què la sortida de 30 punts és
possible com a molt al **3r torn** del jugador (`openingTurn`). No ha de ser al
primer: es pot obrir, però no ve regalat. El càlcul és determinista (cerca
limitada per passos, no per temps) i dona la mateixa barreja a tots els
aparells; es desa al mòbil (`remigi:dia:pla`, lligat a la versió del motor).

En 300 dies simulats, sense el filtre 122 (41 %) no permetien obrir fins passat
el 3r torn; amb el filtre, cap.

El bàner porta un full de calendari amb el mes, el dia i el dia de la setmana,
diu la dificultat («Exigent ●●●●○»), i la ratxa porta també els dies jugats
seguits (`playedStreak`).

En acabar la partida (i a la pantalla del dia) el resultat surt a la finestra
de resultats comuna de Remigi (`components/ResultWindow.tsx`): les jugades o
els punts a la mà dins d'una fitxa, la posició al rànquing i «Comparteix · Em
superes?».

## Entrar amb Google a l'iPhone

- **Safari només obre la finestra de Google dins del mateix toc.** Per això,
  a l'inici Firebase es carrega per endavant (el botó «Entra» surt quan ja és
  a punt) i `signInWithGoogle` obre la finestra sense cap espera abans.
- **Navegadors integrats d'apps** (Instagram, Facebook, Messenger, TikTok,
  LinkedIn…): Google no hi deixa entrar («403: disallowed_useragent»). L'app
  ho detecta (`cloud/browser.ts`) i diu que s'obri l'enllaç a Safari o Chrome.
- **Redirecció**: si la finestra no es pot obrir, es prova la redirecció; si
  en tornar no hi ha sessió, l'app ho diu (`checkRedirect`).
- Pendent si encara falla a l'app instal·lada de l'iPhone: servir els fitxers
  d'inici de sessió de Firebase des del mateix domini (`eltauler.cat/__/auth/`)
  i fer servir aquest domini com a `authDomain`.
