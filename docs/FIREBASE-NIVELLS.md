# Firebase · el progrés dels mapes

Què cal fer a la consola perquè el nivell de cada joc passi d’un dispositiu a l’altre.

**Només cal publicar un bloc de regles.** No calen índexs, col·leccions, canvis a
l’autenticació ni migrar dades. Pots publicar-lo abans o després de la versió nova.

## Passos

1. Obre la [consola de Firebase](https://console.firebase.google.com/) i entra al
   projecte **remigi-c37ac**.
2. Ves a **Firestore Database → Reglas**.
3. Enganxa el bloc següent abans de `match /{document=**}`, al mateix nivell que
   els altres jocs. Si la consola no té canvis propis, també pots enganxar-hi tot
   el fitxer [`firestore.rules`](../firestore.rules), que ja inclou el bloc del
   [RemiColles](FIREBASE-REMICOLLES.md).
4. Prem **Publicar**. Els canvis s’apliquen en un minut, més o menys.

```
    // Fins a quin nivell ha arribat cada jugador als mapes dels altres jocs.
    // És privat. Els noms dels jocs no es comproven, perquè un joc nou no
    // obligui a tornar a publicar les regles.
    match /nivells/{uid} {
      allow read, delete: if request.auth != null && request.auth.uid == uid;
      allow create, update: if request.auth != null
        && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['reached', 'at'])
        && request.resource.data.reached is map
        && request.resource.data.reached.size() <= 60
        && request.resource.data.at == request.time;
    }
```

## Què s’hi desa

Un document per compte, amb els jocs on s’ha fet algun nivell. Neix sol amb el primer.

```text
nivells / {uid}
{ reached: { remivent: 27, remisalts: 4, togans: 61 }, at }
```

| Camp | Tipus | Què és |
| --- | --- | --- |
| `reached` | mapa | Els nivells fets de cada joc, de 0 a 140 |
| `at` | marca de temps | Hora del servidor de l’últim canvi |

No hi van les estrelles, els temps, les pistes ni les partides a mitges. Només el mateix
jugador pot llegir i escriure el seu document.

## Com es combina

- En obrir l’app amb la sessió iniciada, i en tornar-hi, es llegeix el document. De cada
  joc es queda el nivell més alt, sigui del compte o del dispositiu.
- Quatre segons després de fer un nivell nou, s’escriu el progrés d’aquell joc. Els altres
  no es toquen. Es fa amb una transacció: si dos dispositius pugen alhora, es queda el
  nivell més alt.
- Mai no recula. Repetir un nivell no canvia res.
- Sense connexió o sense sessió, el progrés es queda al dispositiu i es puja la
  vegada següent que s’obre l’app amb la sessió iniciada.

## Comprovar-ho

A **Reglas → Zona de pruebas**, amb un usuari autenticat:

| Prova | Resultat |
| --- | --- |
| `get` i `create` a `nivells/{el teu uid}` amb l’exemple i `at` = hora de la petició | Permès |
| El mateix amb un altre `uid` o sense sessió | Denegat |
| Un camp de més, com ara `estrelles` | Denegat |

La prova automàtica, [`tools/nivells-regles.mjs`](../tools/nivells-regles.mjs), fa 18
comprovacions amb l’emulador, sense tocar producció. Van passar totes el 22 de
desembre de 2026.

A l’app, entra amb el mateix compte en dos dispositius. Fes un nivell en un, torna a
obrir l’app a l’altre i entra al joc: el mapa hi ha arribat també.

## Si encara no has publicat les regles

Tot funciona igual, però cada dispositiu porta el seu compte. En publicar-les no es perd
res: el progrés es puja la vegada següent que s’obre l’app.

## Quota

Una lectura cada cop que s’obre l’app o s’hi torna amb la sessió iniciada, i dues lectures
i una escriptura per cada nivell nou.
