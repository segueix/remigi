# Remidoku · Partida del dia

[Obre el joc](https://eltauler.cat/remigi/remidoku/). Tothom rep el mateix tauler i el mateix faristol. A mitjanit de Barcelona canvia la partida, també si l’aplicació estava oberta. El joc genera el tauler localment a partir de la data. No cal preparar partides al servidor.

## Com es juga

Omple els buits amb les fitxes del faristol. Cada tira de tres o quatre caselles en fila o columna ha de formar una escala ascendent del mateix color o un grup del mateix número amb colors diferents. Les interseccions han de complir totes dues tires.

Arrossega una fitxa o toca l’origen i després el destí. El doble clic no col·loca cap fitxa automàticament. Totes les fitxes surten del faristol. El número lila d’una casella buida és fix i cal deduir-ne el color. Quan hi poses una fitxa, conserva el seu color i aspecte originals. Si la retires, reapareix el número lila. Els intercanvis han de respectar les dues caselles. Arrossega una fitxa al faristol o toca-la i prem «Retira». Amb «Desfés» es recula pas a pas, incloses les retirades. Cada jugada compta com un moviment.

Les notes són gratuïtes. Obrir una pista suma una ajuda. Mostrar-ne el detall i aplicar-la no en suma cap més. Desfer i reiniciar conserven els comptadors. En tornar es reprèn la partida o es mostra el resultat si ja s’ha acabat.

## Dificultat

| Dies | Nivell | Tauler | Màxim de números fixos |
| --- | --- | --- | --- |
| Dilluns i dimarts | Mitjà | 5 × 5 | 5 |
| Dimecres i dijous | Mitjà | 5 × 5 | 4 |
| Divendres | Difícil | 6 × 6 | 4 |
| Dissabte i diumenge | Difícil | 6 × 6 | 3 |

El generador comprova que hi hagi una única solució per valor i color. Mostra com a màxim un número per fila. El mínim de moviments és el nombre de fitxes del faristol inicial.

## Pràctica

Cada toc a «Mitjà» o «Difícil» genera una partida nova amb una llavor aleatòria. La pràctica fa servir quatre o tres pistes inicials, respectivament. Canviar de pràctica tanca l’anterior. La partida del dia es reprèn amb el temps i els moviments desats.

## Historial

Tria el mes i el dia. El progrés es desa per data al dispositiu i els reptes resolts queden marcats com a fets. Les dates anteriors es generen amb les regles actuals. Els reptes recuperats no alteren la ratxa ni entren a la classificació.

«Exporta l’historial (JSON)» descarrega els resultats diaris i recuperats, i el detall de les 100 últimes sessions registrades al dispositiu. Inclou el mode, la llavor, el nivell, la disposició de sortida i els intents amb el temps acumulat en mil·lisegons. Les accions indiquen el retorn al faristol amb el destí −1 i identifiquen la fitxa per l’índex a pool i el destí per fila × mida + columna, comptant des de zero. També es registren les pistes, els intents invàlids, les notes, els passos desfets i els reinicis. Les partides de pràctica a mig fer s’inclouen per estudiar-les. El fitxer no inclou l’àlies, el correu ni l’identificador del compte.

## Ratxa i classificació

Cada dia resolt, amb pistes o sense, suma a la ratxa del dispositiu. També se’n conserva el rècord. El joc manté els dies anteriors del format antic sense importar les partides a mig fer.

La classificació és voluntària i diària. L’índex és la part entera de 100.000 × mínim de moviments / (10 × moviments + segons). Un moviment pesa tant com deu segons. Amb un mínim de 10, fer 10 moviments en 100 segons dona 5.000 punts. Més punts donen una posició millor i els empats comparteixen lloc. Les pistes s’indiquen a la llista sense modificar l’índex. El cronòmetre arrenca en mostrar el tauler i s’atura quan s’amaga la pàgina o se surt de la partida. Reiniciar no el posa a zero. Els resultats anteriors sense temps no tenen índex.

La mostra local està identificada com a exemple i inclou el resultat del jugador quan acaba. En consultar la classificació real, els registres del servidor substitueixen els exemples si hi ha resultats. Es mostren fins a 50 resultats. La consulta és pública i publicar requereix entrar amb Google i confirmar el nom públic. Només s’accepta el primer resultat de cada compte i dia.

## Firebase

Al projecte remigi-c37ac, obre Firestore Database → Regles. Compara les regles actuals amb [firestore.rules](../firestore.rules) i publica el fitxer complet si la resta coincideix. Si hi ha canvis externs, integra només el bloc Remidoku dins de la coincidència general de documents, conservant els auxiliars validAlias i count. No cal crear col·leccions manualment.

El document remidoku/AAAAMMDD/indexos/UID conté alias, moves, hints, minimum, seconds, score i at. S’ordena per score descendent. Les entrades antigues sense temps queden separades. Les regles comproven el compte, el dia del servidor en hora de Barcelona, els límits dels comptadors i del mínim declarat, la puntuació i la marca de temps. No admeten modificacions ni esborraments. La validació no reprodueix la partida al servidor. És una classificació amistosa.

Per comprovar la integració a l’emulador, prova una alta vàlida, una segona escriptura, un altre UID, una data caducada, un resultat per sota del mínim i una puntuació manipulada. Només la primera alta ha de passar. Una consulta ordenada per score amb límit 50 ha de funcionar. Sense les regles noves, la partida i les ratxes locals continuen funcionant.
