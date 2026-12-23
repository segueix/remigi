# Firebase · Remigi

Tot el que Remigi desa a Firebase: les col·leccions, els documents dels reptes del dia i com es posa al dia la consola. El projecte és `remigi-c37ac` (pla Spark, gratuït). Les regles són a [`firestore.rules`](../firestore.rules) i els índexs compostos a [`firestore.indexes.json`](../firestore.indexes.json).

El codi que hi parla és a `apps/web/src/cloud/firebase.ts`. El SDK es baixa a demanda: el joc funciona sense compte i sense xarxa, i els resultats es desen primer al dispositiu.

El [Drive privat](DRIVE.md) gestiona els progressos nous. Les tres col·leccions privades anteriors es conserven per importar-les des del perfil.

## Col·leccions

| Ruta | Què hi ha | Llegeix | Escriu |
| --- | --- | --- | --- |
| `dia/{AAAA-MM-DD}/resultats/{uid}` | Resultat de la partida del dia: `alias`, `won`, `moves`, `points`, `rivals`, `score`, `streak`, `at` | Tothom | El jugador, un sol cop |
| `jugadors/{uid}` | Àlies i ratxa de la partida del dia: `alias`, `streak`, `bestStreak`, `lastDay`, `at` | Tothom | El jugador |
| `classificacio/{AAAA-MM-DD}` | Fotografia de la classificació del dia | Tothom | Només la tasca programada |
| `setmana/{AAAA-Www}`, `mes/{AAAA-MM}` | Classificacions de la setmana i del mes | Tothom | Només la tasca programada |
| `estrelles/{uid}` | Estrelles dels jeroglífics de la Remigi TV | Tothom | El jugador |
| `tretigis/{uid}` | Rècord del Tretigis (només puja) | Tothom | El jugador |
| `remicrackNivells/{uid}` | Classificació del RemiCrack: nivell i estrelles | Tothom | El jugador |
| `remicrack/{uid}` | Progrés privat del RemiCrack | Només el jugador | Tancat a nous desats |
| `nivells/{uid}` | Els nivells fets als mapes dels altres jocs: `reached`, `at` (vegeu [FIREBASE-NIVELLS.md](FIREBASE-NIVELLS.md)) | Només el jugador | Tancat a nous desats |
| `perfils/{uid}` | Nom, nivell i lliga en curs | Només el jugador | Tancat a nous desats |
| `remidoku/{AAAAMMDD}/indexos/{uid}` | Resultat publicat del RemiDoku del dia (vegeu a sota) | Llista pública (≤ 50); el document sencer, el jugador | El jugador, un sol cop |
| `remicolles/{AAAAMMDD}/resultats/{uid}` | Resultat del RemiColles del dia: `alias`, `hints`, `seconds`, `score`, `at` (vegeu [FIREBASE-REMICOLLES.md](FIREBASE-REMICOLLES.md)) | Llista pública (≤ 50) i resultat propi | El jugador, un sol cop |
| `remiponts/{AAAAMMDD}/indexos/{uid}` | Històric. Índex del RemiPonts fins que va passar a Altres jocs | Llista pública (≤ 50) i resultat propi | El jugador, un sol cop |
| `remiquatre/{AAAAMMDD}/indexos/{uid}` | Índex del RemiQuatre del dia | Llista pública (≤ 50) i resultat propi | El jugador, un sol cop |
| `remicodi/{AAAAMMDD}/resultats/{uid}` | Resultat publicat del RemiCodi del dia (vegeu [El document del RemiCodi](#el-document-del-remicodi)) | Llista pública (≤ 50); el document sencer, el jugador | El jugador, un sol cop |
| `remicrackdia/{AAAAMMDD}/resultats/{uid}` | Resultat publicat del RemiCrack del dia: `alias`, `points`, `at` (vegeu [El RemiCrack del dia](#el-remicrack-del-dia)) | Llista pública (≤ 50); el document sencer, el jugador | El jugador, un sol cop |
| `remicrackdiaSetmana/{dillunsAAAAMMDD}/jugadors/{uid}` | La setmana del RemiCrack del dia: `alias`, `days` (punts de cada dia), `total`, `at` | Llista pública (≤ 50); el document sencer, el jugador | El jugador: només hi afegeix el dia d’avui |
| `remiglific/{AAAAMMDD}/resultats/{uid}` | Resultat publicat del RemiGlífic: `alias`, `hints`, `moves`, `seconds`, `score`, `at` (vegeu [El RemiGlífic](#el-remiglífic)) | Llista pública (≤ 50); el document sencer, el jugador | El jugador, un sol cop (avui o l’endemà) |

Al rànquing només surt l’àlies, mai el nom ni el correu del compte de Google. Qualsevol altra ruta està tancada.

## El document del RemiDoku

Cada dia té la seva col·lecció i cada jugador hi pot tenir un sol document, amb el seu `uid` de nom:

```
remidoku / 20261215 / indexos / {uid}
```

El dia va sense guions (`AAAAMMDD`) i és el de Barcelona. No cal crear res a mà: la col·lecció neix amb el primer resultat publicat.

### Camps

| Camp | Tipus | Què és | Límits que comproven les regles |
| --- | --- | --- | --- |
| `alias` | text | El nom públic del jugador a Remigi | De 1 a 24 caràcters |
| `moves` | enter | Moviments fets | 0–99.999 i com a mínim `minimum` |
| `hints` | enter | Pistes obertes (no resten punts; surten a la llista) | 0–99.999 |
| `minimum` | enter | Mínim de moviments del tauler (les fitxes del faristol) | 7–36 |
| `seconds` | enter | Segons del cronòmetre de la partida | 1–9.999.999 |
| `score` | enter | L’índex: com més alt, millor | Ha de ser exactament la fórmula de sota |
| `at` | marca de temps | Hora del servidor en publicar | Ha de ser `request.time` |

No s’hi accepta cap altre camp.

### L’índex

```
score = part entera de 100.000 × minimum / (10 × moves + seconds)
```

Un moviment pesa tant com deu segons. Amb un mínim de 15, fer 15 moviments en 95 segons dona `floor(1.500.000 / 245) = 6.122`. El càlcul és a `apps/web/src/remidoku/diari.ts` (`scoreFor`) i les regles el tornen a fer.

### Exemple

```json
{
  "alias": "Laia",
  "moves": 17,
  "hints": 0,
  "minimum": 15,
  "seconds": 95,
  "score": 5660,
  "at": "2026-12-15T10:24:31Z"
}
```

L’app escriu `at` amb `serverTimestamp()`.

### Com es llegeix i s’escriu

- **Publicar** (`publishRemidoku`): automàtic en acabar el repte amb sessió de Google. En publicar s’esborren els rànquings desats a l’aparell perquè el resultat surti de seguida. Una transacció mira si el document ja hi és i, si no, el crea. Només compta el primer resultat de cada compte i dia.
- **Classificació** (`fetchRemidokuRanking`): els 50 primers, `orderBy('score', 'desc')` i `limit(50)`, desats 10 minuts a l’aparell (`cloud/cache.ts`), com els altres rànquings. És un índex d’un sol camp, que Firestore crea sol: no cal tocar `firestore.indexes.json`.
- **El teu resultat** (`fetchOwnRemidoku`): si no surts entre els 50 primers, es llegeix el teu document per saber si ja l’havies publicat. Només el propi jugador el pot llegir.
- Totes les vistes fan servir la mateixa lectura i la mateixa taula (`screens/RemidokuBoard.tsx`): la del final del joc, la plegada dins del joc (només es llegeix en obrir-la) i el RemiDoku de la pantalla de classificacions (Avui i Ahir), el segon joc, just després de la partida del dia. Mostren els 10 primers, amb podi, i a sota la teva fila si no hi ets.
- Tots els jugadors tenen el mateix tauler, però la llista només barreja resultats amb el mateix `minimum`. Si el jugador encara no ha jugat, es pren el mínim que més s’hi repeteix.

### Les regles

El bloc és a `firestore.rules`, dins de `match /databases/{database}/documents`:

```
match /remidoku/{day}/indexos/{uid} {
  allow get: if request.auth != null && request.auth.uid == uid;
  allow list: if request.query.limit != null && request.query.limit <= 50;
  allow create: if request.auth != null && request.auth.uid == uid
    && validRemidoku(day, request.resource.data);
  allow update, delete: if false;
}
```

`validRemidoku` comprova que el dia sigui el d’avui a Barcelona (amb l’hora del servidor i el canvi d’hora de l’últim diumenge de març i d’octubre), els camps i els límits de la taula, l’índex i la marca de temps. Fa servir les funcions `validAlias` i `count` del principi del fitxer, i també `changeHour` i `barcelonaNow`.

Les regles no reprodueixen la partida: és una classificació amistosa. Qui sàpiga programar pot publicar un resultat inventat però coherent.

## El document del RemiQuatre

El RemiQuatre desa l’índex amb el format del RemiDoku en una col·lecció independent.
El mínim de moviments és 13. Les tres fitxes fixes formen part del tauler i el camp
`hints` val sempre 0. Les partides a l’atzar i la disposició de les fitxes es queden al dispositiu.

Per activar la classificació en línia cal publicar el bloc `match /remiquatre/{day}/indexos/{uid}`
de [firestore.rules](../firestore.rules). No cal cap índex compost. La ruta anterior
`remicodi` es conserva per als resultats històrics.

## El RemiColles del dia

Substitueix el RemiPonts als reptes d’Avui. Les regles que cal publicar, els camps i les
comprovacions són a [FIREBASE-REMICOLLES.md](FIREBASE-REMICOLLES.md).

## El document del RemiPonts

El RemiPonts ja no publica resultats. Conserva aquest bloc per als que hi ha desats i per a
les apps sense actualitzar.

La classificació fa servir el bloc `match /remiponts/{day}/indexos/{uid}`
de [firestore.rules](../firestore.rules). Aprofita les funcions del RemiDoku. El 19 de desembre de 2026 correspon al dia 20806
des de l’1 de gener de 1970. A partir d’aquell dia, el mínim de moviments és de 9, 10,
11 i 12 en cicles de quatre dies, segons la data de Barcelona. El document conté
l’índex, l’àlies, els moviments, el mínim, el temps, les pistes i la data de publicació.
El tauler i les partides de pràctica queden al dispositiu.

## El document del RemiCodi

Aquesta secció documenta el joc anterior.

El mateix model que el RemiDoku: una col·lecció per dia i, a dins, un document per compte amb l’`uid` de nom. Només s’hi publiquen faristols **endevinats** (les derrotes es queden a les estadístiques del dispositiu) i només el mateix dia. Ni el faristol de l’oponent ni els intents no surten mai del dispositiu.

```
remicodi / 20261215 / resultats / {uid}
```

| Camp | Tipus | Què és | Límits que comproven les regles |
| --- | --- | --- | --- |
| `alias` | text | El nom públic del jugador a Remigi | De 1 a 24 caràcters |
| `tries` | enter | Intents fets fins a endevinar-lo | 1–8 |
| `seconds` | enter | Temps de joc (només amb la pantalla visible) | 1–86.399 |
| `score` | enter | Índex per ordenar: `(9 − tries) × 100.000 − seconds` | Ha de quadrar exactament amb `tries` i `seconds` |
| `at` | marca de temps | Hora del servidor en publicar | `request.time` |
| `rules` | enter | Només els dies de 15 fitxes (des de `RULES_V3_FROM`): `3` | Obligatori i igual a 3 aquells dies; prohibit els altres |

Un intent de menys sempre passa davant (100.000 és més que qualsevol temps), i amb els mateixos intents passa davant qui ha trigat menys. La classificació llegeix els 50 primers amb `orderBy('score', 'desc')` i `limit(50)`, una sola consulta que es desa 10 minuts al dispositiu; publicar és una transacció (una lectura i una escriptura) i no s’escriu res durant la partida. El càlcul és a `apps/web/src/remicodi/codi.ts` (`codeScore`) i la validació local, a `apps/web/src/remicodi/ranking.ts`.

```
function validRemicodi(day, d) {
  let t = barcelonaNow();
  let today = string(t.year() * 10000 + t.month() * 100 + t.day());
  let v3 = day >= '20261217';
  return day == today
    && (v3
      ? d.keys().hasOnly(['alias', 'tries', 'seconds', 'score', 'at', 'rules']) && d.rules == 3
      : d.keys().hasOnly(['alias', 'tries', 'seconds', 'score', 'at']))
    && validAlias(d.alias)
    && count(d.tries, 8) && d.tries >= 1
    && count(d.seconds, 86399) && d.seconds >= 1
    && d.score is int && d.score == (9 - d.tries) * 100000 - d.seconds
    && d.at == request.time;
}

match /remicodi/{day}/resultats/{uid} {
  allow get: if request.auth != null && request.auth.uid == uid;
  allow list: if request.query.limit != null && request.query.limit <= 50;
  allow create: if request.auth != null && request.auth.uid == uid
    && validRemicodi(day, request.resource.data);
  allow update, delete: if false;
}
```

### Què s’ha d’actualitzar a Firebase per al RemiCodi

1. **Firestore Database → Reglas**: afegeix `validRemicodi` i el `match /remicodi/{day}/resultats/{uid}` (tal com són a [`firestore.rules`](../firestore.rules), just abans de `match /classificacio/{day}`), o enganxa el fitxer sencer si la consola no té canvis propis. Prem **Publicar**. Fa servir `validAlias`, `count` i `barcelonaNow`, que ja hi són pel RemiDoku.
2. **Índexs**: cap. L’ordre per `score` d’una sola col·lecció el fa Firestore sol.
3. **Authentication**: res de nou (el mateix inici de sessió amb Google).
4. Comprova-ho a la zona de proves amb la mateixa taula de sota, canviant la ruta per `remicodi/{avui}/resultats/{uid}` i els camps pels d’aquesta taula (per exemple, `tries: 4`, `seconds: 102`, `score: 499898`). Ha de ser **denegat**: `tries: 9`, un `score` que no quadri, un camp de més (per exemple `secret` o `guesses`) i la col·lecció d’ahir.

Sense les regles noves, el RemiCodi funciona igual al dispositiu (partida, ratxa, estadístiques i historial); només publicar i llegir la classificació dona `permission-denied`.

### El RemiCodi de 15 fitxes: regles pendents de publicar a la consola

> **Estat:** l’app activa les 15 fitxes el **17 de desembre de 2026**. Les regles de `firestore.rules` s’han de publicar a la consola **abans de la mitjanit del 16 al 17** (hora de Barcelona). Es poden publicar ja: els documents d’avui (10 fitxes, sense `rules`) continuen sent acceptats.

El RemiCodi passa a 15 fitxes amb la regla de les descobertes el dia `RULES_V3_FROM` de [`codi.ts`](../apps/web/src/remicodi/codi.ts) (el `2026-12-17`). Perquè cap classificació no barregi reptes de 10 i de 15 fitxes, els documents d’aquells dies porten `rules: 3` i `validRemicodi` ho exigeix des de la data equivalent (`'20261217'`); els dies d’abans, el camp continua prohibit. Una app sense actualitzar, doncs, no pot publicar un repte de 10 fitxes en un dia de 15 (li dona `permission-denied`), i l’app nova només llegeix els documents de les regles del dia.

Passos:

1. La data és a **dos llocs que han de coincidir**: `RULES_V3_FROM` a `apps/web/src/remicodi/codi.ts` (`2026-12-17`) i `day >= '20261217'` a `validRemicodi` de [`firestore.rules`](../firestore.rules) (i `ACTIVATION` a la prova de l’emulador).
2. Passa la prova amb l’emulador (cal Java): [`tools/remicodi-regles.mjs`](../tools/remicodi-regles.mjs) comprova que avui un document de 10 fitxes s’accepta i un amb `rules: 3` no, i, amb la data d’activació substituïda per la d’avui, que `rules: 3` s’accepta i que sense `rules`, amb `rules: 2`, amb un `score` que no quadra, amb un camp de més o sobreescrivint, es rebutja. El 16 de desembre de 2026 van passar els 9 casos.

   ```bash
   firebase emulators:exec --only firestore --project remigi-proves "node tools/remicodi-regles.mjs"
   ```

3. **Firestore Database → Reglas**: substitueix `validRemicodi` per la del repositori (o enganxa el fitxer sencer si la consola no té canvis propis) i prem **Publicar**. No cal cap índex nou: la classificació continua sent `orderBy('score', 'desc')` i `limit(50)`, i el filtre de `rules` es fa al dispositiu.
4. L’app es publica sola en fusionar a `main` (GitHub Pages). Fins a la mitjanit, tothom continua jugant el repte de 10 fitxes.

Si les regles no es publiquen a temps, el joc funciona igual al dispositiu, però publicar i llegir la classificació del RemiCodi dels dies de 15 fitxes donen `permission-denied` (les regles antigues no accepten el camp `rules`).

## El RemiCrack del dia

En proves. Un repte diari a part del camí del RemiCrack, amb la seva classificació (Avui, Ahir i Setmana), separada de la del mapa (`remicrackNivells`). Les regles del joc: [REMICRACK-DIA.md](REMICRACK-DIA.md).

```text
remicrackdia / 20261216 / resultats / {uid}         { alias: "Anna", points: 412, at }
remicrackdiaSetmana / 20261214 / jugadors / {uid}   { alias: "Anna", days: { "20261214": 380, "20261216": 412 }, total: 792, at }
```

- Ordre per punts, de més a menys. Els empats comparteixen posició (no hi ha desempat per temps).
- Amb sessió de Google es publica automàticament el mateix dia (hora de Barcelona). Una sola transacció escriu el document del dia (només es crea) i el de la setmana (es crea amb avui o s’hi afegeix avui). Les regles comproven que els dos porten els mateixos punts (`getAfter`), que la setmana és la del dilluns d’avui, que no es toca cap dia d’abans i que `total` és la suma.
- Punts de 0 a 9.999.999 per dia i 69.999.993 per setmana (`MAX_POINTS` a `apps/web/src/remicrackdia/desat.ts`).
- La classificació llegeix els 50 primers amb `orderBy('points', 'desc')` (dia) o `orderBy('total', 'desc')` (setmana) i `limit(50)`, desats 10 minuts.

### Què s’ha d’actualitzar a Firebase per al RemiCrack del dia

**Pendent abans de publicar-lo** (no s’ha fet en aquest canvi):

1. **Firestore Database → Reglas**: afegeix `rcdToday`, `rcdMonday`, `validRemicrackDia`, `validRemicrackSetmana` i els dos `match` (`/remicrackdia/...` i `/remicrackdiaSetmana/...`), tal com són a [`firestore.rules`](../firestore.rules), just abans de `match /classificacio/{day}`. Fan servir `validAlias`, `count` i `barcelonaNow`, que ja hi són. Prem **Publicar**.
2. **Índexs**: cap de nou. L’ordre per un sol camp d’una col·lecció (`points`, `total`) el fa Firestore sol. Si la consola en demanés un (un enllaç a l’error de la consulta), s’ha d’afegir també a [`firestore.indexes.json`](../firestore.indexes.json).
3. **Authentication**: res de nou.

Sense les regles noves, el repte es juga igual al dispositiu (partida, desat, resultat, nivells i historial); només publicar i llegir la classificació dona `permission-denied`.

### Provar les regles amb l’emulador

[`tools/remicrack-dia-regles.mjs`](../tools/remicrack-dia-regles.mjs) prova 20 casos amb l’emulador de Firestore (cal Java; la configuració és a [`firebase.json`](../firebase.json)): publicar avui, no tornar a publicar ni modificar, no publicar ahir, punts diferents entre el dia i la setmana, suma falsa, el dia sense la setmana i al revés, més de 9.999.999 punts, claus de més, un altre compte, esborrar o canviar un dia d’abans, afegir avui a una setmana començada, les llistes amb i sense límit, els `get`, i que el RemiCodi continua igual. Les instruccions són a la capçalera del fitxer.

## El RemiGlífic

En proves. Té una classificació pròpia per dia («Avui» i «Ahir»), separada de la resta. Les regles del joc són a [REMIGLIFIC.md](REMIGLIFIC.md).

```text
remiglific / 20261216 / resultats / {uid}   { alias: "Anna", hints: 0, moves: 13, seconds: 154, score: 698699845, at }
```

| Camp | Tipus | Què és | Límits que comproven les regles |
| --- | --- | --- | --- |
| `alias` | text | El nom públic del jugador a Remigi | `validAlias` |
| `hints` | enter | Pistes consultades (0–2 al repte nou, 0–6 a l’original) | 0–6 |
| `moves` | enter | Moviments que quedaven en confirmar | 6–999 |
| `seconds` | enter | Temps actiu del jugador | 1–86.399 |
| `score` | enter | `(6 − hints) × 100.000.000 + (999 − moves) × 100.000 + (99.999 − seconds)` | Ha de quadrar exactament |
| `at` | marca de temps | Hora del servidor en publicar | `request.time` |

- Ordre: menys pistes, després menys moviments i després menys temps. Amb els tres valors iguals, l’índex és el mateix i els jugadors comparteixen posició (`remiglificRanking` a `apps/web/src/remiglific/ranking.ts`).
- El dia del document ha de ser el d’avui o el d’ahir, en hora de Barcelona. Així, un repte començat abans de mitjanit i acabat després es pot publicar al seu dia.
- Mai no s’hi desen el tauler, els faristols ni la solució: les regles només admeten aquestes sis claus.
- Publicar és una transacció que només crea. Un segon intent veu que el document ja existeix i no escriu res. Si falla la connexió, el resultat queda al dispositiu (`pendingPublish`) i es torna a provar en obrir la classificació.
- La classificació llegeix els 50 primers amb `orderBy('score', 'desc')` i `limit(50)`, i els desa 10 minuts al dispositiu.

### Compatibilitat del repte d’una jugada

Si ja hi ha publicades les regles del RemiGlífic de [firestore.rules](../firestore.rules), el canvi de joc no requereix cap actuació a Firebase. Es conserven la ruta, els sis camps, el càlcul de l’índex, l’autenticació i les consultes. No calen índexs nous ni migrar resultats.

La v2 ofereix dues pistes i requereix com a mínim sis moviments. El 6 de la fórmula de puntuació es conserva perquè és el valor que validen les regles. El catàleg i les pistes es resolen al dispositiu.

Si el joc encara no tenia les regles inicials, cal publicar `rgDay`, `validRemiglific` i el bloc `match /remiglific/{day}/resultats/{uid}` de [firestore.rules](../firestore.rules), amb les funcions compartides `validAlias`, `count` i `barcelonaNow`. Sense aquest bloc, la classificació dona `permission-denied`. El joc i la ratxa funcionen localment i el resultat queda pendent de publicar.

### Provar les regles del RemiGlífic amb l’emulador

[`tools/remiglific-regles.mjs`](../tools/remiglific-regles.mjs) prova 21 casos amb l’emulador:

- publicar avui i publicar ahir;
- un segon intent amb la transacció de l’app, que no duplica res, i la prohibició de sobreescriure;
- casos que s’han de rebutjar: abans d’ahir, 7 pistes, menys de 6 moviments, 0 segons, un índex que no quadra, una clau de més (el tauler), un altre compte, sense compte i una hora que no és la del servidor;
- un resultat correcte després de tots aquests intents;
- la prohibició d’esborrar;
- les llistes amb límit de 50, sense límit i amb límit de 51, i els `get` del document propi i d’un altre;
- que el RemiCodi continua igual.

Les instruccions són a la capçalera del fitxer. El 16 de desembre de 2026 van passar tots 21. No s’ha escrit res a producció.

## Posar al dia la consola

1. Entra a la [consola de Firebase](https://console.firebase.google.com/) i obre el projecte **remigi-c37ac**.
2. **Authentication → Método de acceso**: Google ha d’estar habilitat.
3. **Authentication → Configuración → Dominios autorizados**: `segueix.github.io`, `eltauler.cat` i `localhost`.
4. **Firestore Database → Reglas**. Compara-les amb [`firestore.rules`](../firestore.rules):
   - Si la resta coincideix, enganxa el fitxer sencer i prem **Publicar**.
   - Si a la consola hi ha canvis que no són al repositori, afegeix-hi només el que falti del RemiDoku (`changeHour`, `barcelonaNow`, `validRemidoku` i el `match /remidoku/...`), del RemiCodi (`validRemicodi` i el `match /remicodi/...`) i del RemiCrack del dia (vegeu [a dalt](#el-remicrack-del-dia)) i del RemiGlífic (vegeu [a dalt](#el-remiglífic)). Ha d’anar abans del `match /{document=**}` final, que ho tanca tot.
5. **Firestore Database → Índices**: no cal crear-ne cap per al RemiDoku. L’únic compost és el de `jugadors` (`lastDay` ascendent, `streak` descendent), que ja hi ha de ser.

Les regles noves s’apliquen en un minut, més o menys. Sense elles, la partida, la ratxa i el resultat del RemiDoku continuen funcionant al dispositiu, però publicar i llegir la classificació dona `permission-denied`.

## Comprovar-ho

A **Firestore Database → Reglas → Zona de pruebas** (o a l’emulador), amb un usuari autenticat:

| Prova | Resultat esperat |
| --- | --- |
| `create` a `remidoku/{avui}/indexos/{el teu uid}` amb l’exemple de dalt (`at` = hora de la petició) | Permès |
| El mateix `create` un segon cop | Denegat (el document ja existeix i `update` no es permet) |
| `create` amb un altre `uid` a la ruta | Denegat |
| `create` a la col·lecció d’ahir | Denegat |
| `moves` més petit que `minimum` | Denegat |
| `score` manipulat (per exemple, +1) | Denegat |
| Un camp de més (per exemple, `email`) | Denegat |
| `list` amb `orderBy('score', 'desc')` i `limit(50)`, sense compte | Permès |
| `list` sense límit o amb `limit(51)` | Denegat |
| `get` del document d’un altre jugador | Denegat |
| `get` del teu document | Permès |

A l’app: resol el RemiDoku del dia amb el compte, prem «Publica» i obre **Classificació** al bàner del RemiDoku de l’inici. El resultat ha de sortir al RemiDoku de la pantalla de classificacions amb l’etiqueta «Tu».

## Quota (pla Spark)

Límits diaris: 50.000 lectures i 20.000 escriptures.

| Què fa el jugador | Cost |
| --- | --- |
| Publicar el RemiDoku | 1 lectura (la transacció) i 1 escriptura, un cop al dia |
| Obrir la classificació del RemiDoku | Fins a 50 lectures (cap més durant 10 minuts) |
| No sortir-hi entre els 50 primers | 1 lectura més (el teu document) |

Els altres rànquings i el desat del compte es detallen a [docs/PARTIDA-DEL-DIA.md](PARTIDA-DEL-DIA.md#quota-gratuïta-de-firestore-pla-spark).
