# Firebase · Remigi

Tot el que Remigi desa a Firebase: les col·leccions, el document del RemiDoku i com es posa al dia la consola. El projecte és `remigi-c37ac` (pla Spark, gratuït). Les regles són a [`firestore.rules`](../firestore.rules) i els índexs compostos a [`firestore.indexes.json`](../firestore.indexes.json).

El codi que hi parla és a `apps/web/src/cloud/firebase.ts`. El SDK es baixa a demanda: el joc funciona sense compte i sense xarxa, i els resultats es desen primer al dispositiu.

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
| `remicrack/{uid}` | Progrés privat del RemiCrack | Només el jugador | El jugador |
| `perfils/{uid}` | Nom, nivell i lliga en curs | Només el jugador | El jugador |
| `remidoku/{AAAAMMDD}/indexos/{uid}` | Resultat publicat del RemiDoku del dia (vegeu a sota) | Llista pública (≤ 50); el document sencer, el jugador | El jugador, un sol cop |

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

- **Publicar** (`publishRemidoku`): voluntari, des de la classificació (al final del RemiDoku, dins del joc o a la pantalla de classificacions). En publicar s’esborren els rànquings desats a l’aparell perquè el resultat surti de seguida. Una transacció mira si el document ja hi és i, si no, el crea. Només compta el primer resultat de cada compte i dia.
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

## Posar al dia la consola

1. Entra a la [consola de Firebase](https://console.firebase.google.com/) i obre el projecte **remigi-c37ac**.
2. **Authentication → Método de acceso**: Google ha d’estar habilitat.
3. **Authentication → Configuración → Dominios autorizados**: `segueix.github.io`, `eltauler.cat` i `localhost`.
4. **Firestore Database → Reglas**. Compara-les amb [`firestore.rules`](../firestore.rules):
   - Si la resta coincideix, enganxa el fitxer sencer i prem **Publicar**.
   - Si a la consola hi ha canvis que no són al repositori, afegeix-hi només el que falti del RemiDoku (`changeHour`, `barcelonaNow`, `validRemidoku` i el `match /remidoku/...`). Ha d’anar abans del `match /{document=**}` final, que ho tanca tot.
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
