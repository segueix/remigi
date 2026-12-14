# Remidoku · Partida del dia

[Obre el joc](https://eltauler.cat/remigi/remidoku/). Tothom rep el mateix tauler i el mateix faristol. A mitjanit de Barcelona canvia la partida, també si l’aplicació estava oberta. El joc genera el tauler localment a partir de la data. No cal preparar partides al servidor.

## Com es juga

Omple els buits amb les fitxes del faristol. Cada tira de tres o quatre caselles en fila o columna ha de formar una escala ascendent del mateix color o un grup del mateix número amb colors diferents. Les interseccions han de complir totes dues tires.

Arrossega una fitxa o toca l’origen i després el destí. El doble clic no col·loca cap fitxa automàticament. Les fitxes del faristol entren en un buit i després es mouen lliurement entre caselles sense marc. Les fitxes inicials porten un marc daurat que les acompanya tota la partida. Només s’intercanvien amb una fitxa veïna en horitzontal o vertical, des de qualsevol dels dos orígens. Cada jugada compta com un moviment.

Les notes són gratuïtes. Obrir una pista suma una ajuda. Mostrar-ne el detall i aplicar-la no en suma cap més. Desfer i reiniciar conserven els comptadors. En tornar es reprèn la partida o es mostra el resultat si ja s’ha acabat.

## Dificultat

| Dies | Nivell | Tauler | Màxim de fitxes inicials |
| --- | --- | --- | --- |
| Dilluns i dimarts | Mitjà | 5 × 5 | 5 |
| Dimecres i dijous | Mitjà | 5 × 5 | 4 |
| Divendres | Difícil | 6 × 6 | 4 |
| Dissabte i diumenge | Difícil | 6 × 6 | 3 |

El generador comprova que hi hagi una única solució per valor i color. Col·loca com a màxim una fitxa per fila i intercanvia una parella vertical. El mínim és el nombre de buits més un intercanvi.

## Historial

Tria el mes i el dia. El progrés es desa per data al dispositiu i els reptes resolts queden marcats com a fets. Les dates anteriors es generen amb les regles actuals. Els reptes recuperats no alteren la ratxa ni entren a la classificació.

## Ratxa i classificació

Cada dia resolt, amb pistes o sense, suma a la ratxa del dispositiu. També se’n conserva el rècord. El joc manté els dies anteriors del format antic sense importar les partides a mig fer.

La classificació és voluntària i diària. Primer compten menys pistes, després menys moviments. Els empats comparteixen lloc. El temps no compta. Es mostren fins a 50 resultats. La consulta és pública i publicar requereix entrar amb Google i confirmar el nom públic. Només s’accepta el primer resultat de cada compte i dia.

## Firebase

Al projecte remigi-c37ac, obre Firestore Database → Regles. Compara les regles actuals amb [firestore.rules](../firestore.rules) i publica el fitxer complet si la resta coincideix. Si hi ha canvis externs, integra només el bloc Remidoku dins de la coincidència general de documents, conservant els auxiliars validAlias i count. No cal crear col·leccions manualment.

El document remidoku/AAAAMMDD/resultats/UID conté alias, moves, hints, score i at. La puntuació ascendent és 100000 × pistes + moviments. El límit de cada comptador és 99999. Les regles comproven el compte, el dia del servidor en hora de Barcelona, el mínim de moviments, la puntuació i la marca de temps. No admeten modificacions ni esborraments. La validació no reprodueix la partida al servidor. És una classificació amistosa.

Per comprovar la integració a l’emulador, prova una alta vàlida, una segona escriptura, un altre UID, una data caducada, un resultat per sota del mínim i una puntuació manipulada. Només la primera alta ha de passar. Una consulta ordenada per score amb límit 50 ha de funcionar. Sense les regles noves, la partida i les ratxes locals continuen funcionant.
