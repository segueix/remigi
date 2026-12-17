# RemiGlífic

En proves. És un enigma diari, el mateix per a tothom: hi ha una taula plena i tres jugades per buidar el faristol. A cada jugada cal baixar exactament dues fitxes, i la parella que serveix és només una. Per trobar-la, sovint cal reorganitzar la taula.

- Adreça: `eltauler.cat/remigi/remiglific/` (porta `noindex` i no és al `sitemap.xml` mentre és en proves).
- A l'inici, només el nom «RemiGlífic» en lletra petita, centrat a baix de tot. Va al costat de «RemiCodi», o just a sota en pantalles estretes. No hi ha bàner ni targeta. L'enllaç obre directament el repte del dia, amb el faristol actiu. «Com es juga» només s'obre si es demana.
- El codi és a `apps/web/src/remiglific/` (lògica pura), a `apps/web/src/screens/Remiglific*.tsx` (pantalla, ajuda i classificació) i a `tools/remiglific-*.{ts,mjs}` (validador, generador i prova de regles).

## Regles

- Hi ha 32 fitxes úniques: de l'1 al 8 en vermell, blau, groc i negre. No hi ha comodins, sac, robar, passar ni mínim de 30. Tothom ja ha obert.
- A l'inici hi ha 20 fitxes a la taula, en 6 combinacions. El jugador té 6 fitxes al faristol i cada robot en té 3, tapades.
- Hi ha set intervencions: jugador, A, B, jugador, A, B i jugador.

| Després de | Taula | Jugador | A | B |
| --- | --- | --- | --- | --- |
| Inici | 20 | 6 | 3 | 3 |
| Jugada 1 | 22 | 4 | 3 | 3 |
| A | 23 | 4 | 2 | 3 |
| B | 24 | 4 | 2 | 2 |
| Jugada 2 | 26 | 2 | 2 | 2 |
| A | 27 | 2 | 1 | 2 |
| B | 28 | 2 | 1 | 1 |
| Jugada 3 | 30 | 0 | 1 | 1 |

- Es guanya en confirmar la tercera jugada. No hi ha manera de perdre.
- A cada torn s'han d'afegir exactament dues fitxes del faristol de l'inici d'aquell torn. La taula es pot reorganitzar lliurement.
- Des del catàleg 2 (18 de desembre de 2026), dues fitxes és el màxim que es pot baixar. El faristol no conté mai cap combinació sencera, i cap grup de tres fitxes o més no entra a la taula, encara que es reorganitzi. Al catàleg 1 no era així: en 269 de les 365 partides el faristol ja tenia una escala o un grup (a la primera, B1 B2 B3), i en 358 es podien baixar tres fitxes o més. Demanar-ne només dues semblava una limitació arbitrària.
- Un **grup** són 3 o 4 fitxes del mateix número, de colors diferents. Una **escala** són 3 o més números seguits del mateix color, en ordre creixent. El 8 i l'1 no són consecutius.
- Mentre es juga s'admeten combinacions incompletes, marcades en vermell.
- Al faristol només es poden tornar les fitxes baixades aquest torn. Si ja n'hi ha dues de baixades, no en pot baixar cap més. Per canviar la parella, primer cal tornar-ne una al faristol.
- «Desfés» recula pas a pas fins a l'inici del torn.
- «Confirma» («Acaba» a l'última jugada) exigeix tres coses: dues aportacions, totes les combinacions vàlides i les fitxes conservades exactament. Si no es compleixen, surt un avís breu, que no revela la parella, i el torn no es gasta.
- S'accepta qualsevol distribució vàlida, no només la del catàleg.

La lògica és a `partida.ts`: `applyMove`, `undo`, `checkConfirm`, `confirm` i `robotStep`. Reutilitza el `turnDraft` i l'`isValidMeld` del joc principal.

### Els robots

- Els robots no pensen: porten la taula a l'estat de referència del catàleg (`robotStep`), encara que el jugador hagi fet una distribució alternativa. Per exemple, al registre 1 es pot passar el V8 a V5V6V7, i el resultat V5V6V7V8 i B8G8N8 és vàlid. Després de la intervenció d'A, però, la taula torna a ser la de referència, i el segon repte és el mateix.
- No hi ha IA adaptativa. Els noms dels robots surten de la data i del seient (`rivalsFor`, amb el planter de personatges del Remigi), i són els mateixos per a tothom.
- Animació: només es mouen les combinacions que canvien (`transitionBoard`). La fitxa que entra queda destacada, hi ha pauses curtes (0,95 s després de confirmar, 1,5 s entre A i B) i els gestos queden bloquejats mentre els robots juguen.

## Pantalla

- La capçalera mostra «RemiGlífic» i «Jugada 1 de 3». Sota hi ha els dos rivals, amb les fitxes tapades que els queden i el marcatge de qui juga. A sobre del faristol hi ha un discret «0 de 2».
- Les fitxes es mouen arrossegant-les (amb el ratolí o el dit) o tocant la fitxa i després el destí. Tocar «+ Jugada nova» o deixar la fitxa en un espai buit de la taula crea una combinació. El faristol es pot ordenar.
- Cap ajuda automàtica revela la parella: no hi ha col·locació automàtica, ni ressaltat de les jugades possibles, ni comprovació en directe de la parella.
- Botons: «Desfés», «Pista», «Confirma» (o «Acaba») i «Com es juga».
- **Pistes**: n'hi ha dues de progressives per torn, i cada nivell compta un sol cop.
  1. La forma de la jugada amb requadres buits: on aniran les dues fitxes del faristol, però no quines són.
  2. Les fitxes de la taula que convé moure, amb marc daurat (`hintFor`, `tilesToMove`).
- **Resultat**: es mostra amb `ResultWindow` (secció `remiglific`).
  - Títol «Has guanyat!».
  - Dades: pistes, moviments, temps actiu, ratxa i millor ratxa.
  - Botons: «Classificació», «Mira el tauler», «Inici» i «Comparteix».
  - No hi ha estrelles ni punts.
  - El text compartit (`shareText`) porta un quadre de color per jugada, les pistes, els moviments, el temps, la ratxa i l'enllaç. No porta cap fitxa, color ni número de la solució.

### Comptadors

- **Moviment**: cada trasllat efectiu d'una fitxa (del faristol a la taula, d'una combinació a una altra, o de tornada al faristol) que encara hi és en confirmar. «Desfés» el resta. Endreçar el faristol no compta. La solució de referència del registre 1 fa 3 + 4 + 6 = 13 moviments.
- **Temps actiu**: comença amb la primera interacció (també demanar una pista). S'atura quan la pantalla no és visible i mentre juguen els robots.

## Desat local

La clau és `remigi:remiglific:v1` (`desat.ts`). S'hi desa una entrada per dia a cada acció, amb aquests camps:

- data, versió del catàleg i id;
- pas (0–7), tauler i faristols;
- historial per desfer el torn (l'esborrany actual n'és el darrer element);
- ordre del faristol, pistes per torn, moviments i temps.

En carregar-la, es valida contra les fitxes de referència del pas (`parsePlay`). Una partida manipulada o d'un altre catàleg es descarta.

- **Represa**: si es tanca l'app enmig del torn dels robots, en tornar es reprèn al mateix pas, sense repetir cap jugada.
- **Mitjanit**: el repte que s'ha començat es pot acabar i compta per al dia original. Si ahir va quedar a mitges i avui encara no s'ha començat, s'obre el d'ahir amb l'enllaç «Ves al d'avui». També funciona a l'inrevés, amb «Acaba'l».
- **Un resultat per dia**: el primer queda. Les partides a mitges de fa més de 7 dies s'esborren.
- **Ratxa**: dies seguits resolts, amb pistes o sense.

## Calendari i catàlegs

- El dia es calcula amb `dayKey` (zona `Europe/Madrid`).
- Cada catàleg té una data d'entrada en vigor, que és el seu dia 1 (`calendari.ts`). L'id del dia és la diferència en dies civils des d'aquella data, en mòdul positiu de la mida, més 1.
  - El 16 de desembre de 2026 és el dia 1 del catàleg 1, i el 17 és el 2. Són els únics dies que es juguen.
  - El 18 de desembre de 2026 és el dia 1 del catàleg 2 (`RemiGlific-v2.json`), i el 17 de desembre de 2027 és el 365.
  - Després del 365, el compte torna a l'1.
  - El canvi d'hora no hi influeix, perquè es compten dates i no hores.
- El catàleg es baixa a part, només en obrir el RemiGlífic (`import()` dinàmic): el paquet de l'inici no creix.

### Afegir un catàleg futur

1. Genera'l i valida'l (vegeu més avall). Desa'l a `apps/web/src/remiglific/cataleg/`, per exemple com a `RemiGlific-v3.json`, amb `"version": 3`, i amb els ids de l'1 a N sense salts.
2. A `apps/web/src/remiglific/cataleg.ts`, afegeix la versió nova a `KNOWN_VERSIONS` (ara hi ha l'1 i el 2).
3. Afegeix una entrada al final de `CALENDAR`, amb la data posterior a la de l'últim:

   ```ts
   { version: 3, from: '2027-12-18', size: 365, load: () => import('./cataleg/RemiGlific-v3.json').then((m) => m.default) },
   ```

4. Els dies anteriors al `from` continuen amb el catàleg que tenien. Els resultats s'identifiquen per la data, i una partida a mitges porta la versió i l'id: no canvia de repte si s'actualitza l'app.
5. Afegeix una prova a `remiglific.test.ts` (la del calendari ja en té una amb un catàleg fictici) i torna a passar `npm run remiglific:valida -- fitxer.json`.

### Format

```json
{ "version": 1, "games": [
  { "id": 1,
    "board": "V8B8G8N8 G1G2G3G4 V5V6V7 N3N4N5 B6G6N6 V1V2V3",
    "player": "B1N1B2B3B5G7", "botA": "N2V4B7", "botB": "G5B4N7",
    "steps": ["B1G1N1 G2G3G4", "N2N3N4N5", "G2G3G4G5", "B1B2B3 G1G2G3G4G5 N1N2N3N4N5", "V4V5V6V7", "B1B2B3B4", "B1B2B3 G1G2G3G4G5G6G7 N1N2N3N4N5N6 B4B5B6"] } ] }
```

- Cada fitxa són dos caràcters: V (vermell), B (blau), G (groc) o N (negre), seguit del número.
- Els robots juguen les fitxes per ordre: la primera a la primera ronda, la segona a la segona, i la tercera els queda.
- Cada pas diu només les combinacions noves o modificades. Les que no comparteixen cap fitxa amb el pas es queden, i les que en comparteixen alguna se substitueixen.

`reconstruct` refà els vuit estats i rebutja els catàlegs corruptes amb el registre i el pas («Registre 12, pas 4: les fitxes N5 desapareixen de la taula»). Rebutja fitxes que desapareixen o que es repeteixen, aportacions que no toquen o d'un altre faristol, combinacions il·legals, un final diferent de 30, 0, 1, 1, i ids o versions incorrectes.

## Validador

```bash
npm run remiglific:valida
```

```bash
npm run remiglific:valida -- camí/al/catàleg.json
```

Funciona fora del navegador (`tools/remiglific-valida.ts`). Reconstrueix cada partida i, amb el cercador exacte (`solver.ts`), prova totes les parelles de cada torn humà: 15, 6 i 1 per partida. Comprova que:

- només n'hi ha una de vàlida, i és la del catàleg;
- les dues fitxes no són aportacions independents (cadascuna jugable sola);
- la parella no es limita a allargar una sola combinació;
- es conserven les 32 fitxes i cada robot juga només les seves;
- el final és 30, 0, 1, 1;
- cap partida no és el mateix problema que una altra amb els colors intercanviats o la numeració invertida (48 transformacions, `canonicalKey`);
- des de la versió 2 (`STRICT_RACK_FROM_VERSION`), a l'inici de cada torn no es poden baixar tres fitxes o més: es proven tots els grups de 3, 4, 5 i 6 fitxes del faristol amb la taula (`playableBeyondPair`).

Si alguna cosa falla, diu el registre i el pas i acaba amb el codi 1.

El cercador enumera les 124 combinacions possibles (40 grups i 84 escales, fins a vuit fitxes). Pren sempre la fitxa més baixa i desa el resultat de cada conjunt en una memòria cau per màscara de 32 bits. El bit 31 (el N8) es tracta sense signe (`>>> 0`), i hi ha una prova que ho comprova.

### Resultat sobre el catàleg 1 (16 de desembre de 2026)

```
Versió 1 · 365 partides
Torns humans: 1.095 (esperats 1.095)
Intervencions automàtiques: 1.460 (esperades 1.460)
Parelles examinades: 8.030 (5475 + 2190 + 365; esperades 8.030)
Intervencions dels robots que només allarguen una combinació: 1460 de 1460
Conjunts resolts pel cercador: 1.908.507 · 1,4 s
✓ Totes les partides superen les comprovacions.
```

La mateixa verificació forma part de `npm test` (`remiglific.test.ts`).

## Generador

```bash
npm run remiglific:genera -- --llavor 104729 --partides 8 --sortida tros1.json --evita apps/web/src/remiglific/cataleg/RemiGlific-365.json --evita apps/web/src/remiglific/cataleg/RemiGlific-v2.json
```

Funciona fora del navegador (`tools/remiglific-genera.ts`). Amb la mateixa llavor i els mateixos `--evita` surt sempre el mateix fitxer. `--versio` diu la versió del catàleg (2 per defecte). El procediment és aquest:

1. Tria sis combinacions inicials disjuntes (dues de quatre i quatre de tres, amb dos, tres o quatre grups). Reparteix les dotze fitxes restants: sis al jugador i tres a cada robot.
2. Des de la versió 2, a l'inici dels torns 1 i 2 el jugador no pot baixar tres fitxes o més: primer es descarten els faristols que contenen una combinació, i després els que tenen algun grup de tres o més fitxes que entra a la taula.
3. A cada torn humà, el cercador exacte prova totes les parelles. N'hi ha d'haver una de sola, que no siguin dues aportacions independents ni una simple prolongació d'una combinació. Així, a les tres jugades cal modificar la taula.
4. Els robots juguen A, B, A, B. Cada intervenció afegeix la seva fitxa a una combinació existent, sense tocar-ne cap altra, i cada estat (també el de després d'A) es comprova per separat. La tercera fitxa de cada robot és diferent i li queda al faristol.
5. La solució de referència de cada pas conserva el màxim de combinacions intactes i, de tots els repartiments possibles, tria el que mou menys fitxes de la taula.
6. Dificultat creixent:
   - cada jugada toca almenys tantes combinacions com l'anterior, i la tercera més que la primera;
   - la solució de referència mou com a molt 2, 4 i 5 fitxes de la taula (`MAX_MOVED`), i la tercera en mou més que la primera;
   - de quatre candidats, es queda el que més reaprofita combinacions que acaben de canviar.
7. Descarta els problemes repetits, també amb els colors permutats o la numeració invertida, i els que ja són als catàlegs indicats amb `--evita` (es pot repetir). Cada partida passa pel mateix verificador que el validador abans de desar-se.

Amb el criteri de la versió 2, cada partida tarda d'1,5 a 3 minuts en un sol procés. Per això les sèries llargues es fan en fragments, en diversos processos alhora, i després s'uneixen:

```bash
npm run remiglific:uneix -- --partides 365 --sortida RemiGlific-v3.json tros1.json tros2.json …
```

`tools/remiglific-uneix.ts` pren les partides en l'ordre dels fitxers, descarta les que repeteixen un problema d'un fragment anterior, les renumera i talla a `--partides`. Si no n'hi ha prou, ho diu i acaba amb el codi 1.

Dues lliçons del catàleg 2:

- **Les llavors han d'estar separades.** Amb llavors consecutives (2027, 2028…), el generador d'atzar (mulberry32) dona sèries molt semblants: dos fragments de 93 partides en compartien unes 47. Amb llavors allunyades, unes 24.
- **Hi ha menys partides possibles.** Amb el criteri estricte i les condicions de dificultat, apareixen moltes repeticions. Cada fragment nou ha de portar `--evita` amb tots els anteriors, perquè no perdi temps tornant a trobar les mateixes partides.

### Com s'ha fet el catàleg 2 (17 de desembre de 2026)

- Quatre fragments de 93 partides amb les llavors 2027, 2028, 2029 i 2030 (uns 130 minuts cadascun, en paral·lel): 210 partides diferents.
- Fragments de 8 partides en quatre processos, amb la llavor `1000003 × w + 7919 × k + 500009` (procés `w` d'1 a 4, fragment `k` des de 0) i `--evita` amb el catàleg 1 i tots els fragments acabats en aquell moment.
- La unió dels 31 fragments en l'ordre anterior: 365 partides, després de descartar-ne 217 de repetides. En total, unes 5 hores de quatre processadors.
- Com que els `--evita` depenien de quins fragments havien acabat, el catàleg 2 no es pot reproduir exactament només amb les llavors.

### Dificultat: el que es pot mesurar i el que no

La **validesa matemàtica** està demostrada: cada torn té una sola parella possible, la del catàleg, comprovada amb una cerca exhaustiva.

La **dificultat percebuda** no està demostrada. Al catàleg 1, la solució de referència mou de mitjana 1,2, 2,1 i 2,6 fitxes de la taula a les jugades 1, 2 i 3, i toca 1,3, 2,6 i 2,9 combinacions. En 262 de les 365 partides, les combinacions tocades no baixen d'una jugada a la següent. Aquestes xifres no diuen quant costa trobar la parella, que depèn de l'atenció, dels colors, de si cal desfer una escala llarga o de si un grup amaga una escala. S'haurà d'ajustar amb jugadors reals, a partir de les pistes, els moviments i el temps de la classificació.

Al catàleg 2, la solució de referència mou de mitjana 1,0, 1,3 i 2,3 fitxes, i toca 1,0, 1,6 i 3,5 combinacions. Les combinacions tocades no baixen mai d'una jugada a la següent. Que es moguin menys fitxes no vol dir que sigui més fàcil: ara el faristol no dona la pista d'una combinació feta.

## Classificació

- Està separada de la resta, a Classificacions, amb les pestanyes «Avui» i «Ahir». Publicar és voluntari i cal iniciar sessió amb Google.
- Ordre: menys pistes, després menys moviments i després menys temps. Si coincideixen tots tres, és un empat i comparteixen posició.
- L'índex és `score = (6 − pistes) × 100.000.000 + (999 − moviments) × 100.000 + (99.999 − segons)` (`ranking.ts`).
- Ruta: `remiglific/{AAAAMMDD}/resultats/{uid}`, amb els camps `alias`, `hints`, `moves`, `seconds`, `score` i `at`. Mai no s'hi desen el tauler, els faristols ni la solució.
- Es pot publicar avui o l'endemà (un repte començat abans de mitjanit), un sol cop per compte i dia.
- Si la connexió falla, el resultat es queda al dispositiu marcat per publicar (`pendingPublish`) i es torna a provar en obrir la classificació. La transacció només crea, de manera que no hi pot haver duplicats.
- Regles i passos de la consola: [FIREBASE.md](FIREBASE.md#el-remiglífic).

## Proves

- `apps/web/src/remiglific/remiglific.test.ts` (26 proves):
  - el catàleg sencer amb el cercador, el catàleg 2 amb el criteri estricte (i sense cap problema del catàleg 1), la detecció de les tres fitxes, el bit 31 i els catàlegs corruptes;
  - el calendari, el canvi d'hora i un catàleg futur;
  - la partida d'exemple, la distribució alternativa amb el V8, la tercera fitxa, la fitxa antiga, desfer, la confirmació incorrecta, la doble confirmació, les pistes i la represa entre A i B;
  - el desat, la mitjanit, el resultat únic, la ratxa, el text compartit, l'ordre, els empats i dos aparells.
- `apps/web/e2e/remiglific.spec.ts` (12 proves en escriptori i mòbil, més tres mides fixes):
  - l'enllaç de l'inici, la solució de referència, la distribució alternativa, la tercera fitxa i la fitxa antiga, desfer, una combinació invàlida, les pistes i la doble confirmació;
  - la represa entre A i B, la mitjanit, el repte d'ahir a mitges i dos dispositius;
  - arrossegar amb el ratolí, i el mòbil estret (320 px) i la tauleta amb el dit, i l'escriptori amb el ratolí.
- `tools/remiglific-regles.mjs`: les regles de Firestore amb l'emulador (vegeu [FIREBASE.md](FIREBASE.md#el-remiglífic)).
