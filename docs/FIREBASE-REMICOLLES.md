# Firebase · RemiColles del dia

Què cal fer a la consola perquè funcioni la classificació del RemiColles, que
substitueix el RemiPonts als reptes d’Avui.

**Només cal publicar un bloc de regles.** No calen índexs, col·leccions, canvis a
l’autenticació ni migrar dades. Pots publicar-lo abans de fusionar el canvi,
perquè l’app actual no fa servir aquesta ruta.

## Passos

1. Obre la [consola de Firebase](https://console.firebase.google.com/) i entra al
   projecte **remigi-c37ac**.
2. Ves a **Firestore Database → Reglas**.
3. Enganxa el bloc següent abans de `match /{document=**}`, al mateix nivell que
   els altres jocs. Si la consola no té canvis propis, també pots enganxar-hi tot
   el fitxer [`firestore.rules`](../firestore.rules).
4. Prem **Publicar**. Els canvis s’apliquen en un minut, més o menys.

```
    // El RemiColles del dia: un resultat per compte i dia, creat el mateix dia
    // (hora de Barcelona) i mai modificat. Només les pistes, el temps i
    // l'índex, que ha de quadrar: una pista menys sempre passa davant.
    function validRemicolles(day, d) {
      let t = barcelonaNow();
      return day == string(t.year() * 10000 + t.month() * 100 + t.day())
        && d.keys().hasOnly(['alias', 'hints', 'seconds', 'score', 'at'])
        && validAlias(d.alias)
        && count(d.hints, 99)
        && count(d.seconds, 86399) && d.seconds >= 1
        && d.score is int && d.score == (100 - d.hints) * 100000 - d.seconds
        && d.at == request.time;
    }

    match /remicolles/{day}/resultats/{uid} {
      allow get: if request.auth != null && request.auth.uid == uid;
      allow list: if request.query.limit != null && request.query.limit <= 50;
      allow create: if request.auth != null && request.auth.uid == uid
        && validRemicolles(day, request.resource.data);
      allow update, delete: if false;
    }
```

El bloc fa servir `validAlias`, `count` i `barcelonaNow`, que ja hi són per al
RemiDoku i el RemiGlífic.

## Què s’hi desa

Un document per compte i dia. La col·lecció neix sola amb el primer resultat.

```text
remicolles / 20261223 / resultats / {uid}
{ alias: "Laia", hints: 0, seconds: 95, score: 9999905, at }
```

| Camp | Tipus | Què és | Límits |
| --- | --- | --- | --- |
| `alias` | text | El nom públic del jugador | D’1 a 24 caràcters |
| `hints` | enter | Pistes demanades | 0–99 |
| `seconds` | enter | Temps amb el tauler a la vista | 1–86.399 |
| `score` | enter | `(100 − hints) × 100.000 − seconds` | Ha de quadrar exactament |
| `at` | marca de temps | Hora del servidor | `request.time` |

Passa davant qui fa servir menys pistes i, després, qui triga menys. Amb els
mateixos valors, es comparteix posició. El tauler i les colles no surten mai del
dispositiu, i els 120 reptes de pràctica no es publiquen.

Cada jugador només pot crear el seu document, el mateix dia (hora de Barcelona) i
una sola vegada. La llista és pública, amb un màxim de 50 files.

## Comprovar-ho

A **Reglas → Zona de pruebas**, amb un usuari autenticat i la data d’avui:

| Prova | Resultat |
| --- | --- |
| `create` a `remicolles/{avui}/resultats/{el teu uid}` amb l’exemple i `at` = hora de la petició | Permès |
| El mateix a la col·lecció d’ahir o amb un altre `uid` | Denegat |
| `score` amb una unitat de més | Denegat |
| Un camp de més, com ara `colles` | Denegat |
| `list` sense límit | Denegat |

La prova automàtica, [`tools/remicolles-regles.mjs`](../tools/remicolles-regles.mjs),
fa 24 comprovacions amb l’emulador, sense tocar producció. Van passar totes el 22 de
desembre de 2026. Les instruccions són a la capçalera del fitxer.

A l’app, entra amb Google, resol el RemiColles i obre **Classificació**. Hi has de
sortir amb l’etiqueta «Tu».

## Si encara no has publicat les regles

El joc, la ratxa i l’historial funcionen igual. La classificació mostra un error i
el resultat queda pendent al dispositiu. Es torna a enviar en obrir l’app o la
classificació, però només fins a mitjanit: els resultats d’altres dies ja no s’accepten.

## El RemiPonts

Conserva el bloc `match /remiponts/{day}/indexos/{uid}`. Hi ha resultats publicats
i les apps que encara no s’hagin actualitzat el fan servir. La versió nova no hi
llegeix ni hi escriu.

## Quota

Publicar costa una lectura i una escriptura per jugador i dia. Obrir la classificació
llegeix fins a 50 documents, com a molt un cop cada 10 minuts, i un més si no surts
entre els 50 primers. És el mateix cost que tenia el RemiPonts.
