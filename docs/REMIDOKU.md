# RemiDoku del dia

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

## On és

A l’inici, el bàner «RemiDoku del dia» comparteix fila amb el de la partida del dia (al mòbil, va a sota). Diu el dia i el nivell, com el portes (per jugar, a mitges o resolt amb els punts), la ratxa i el rècord, i té l’enllaç a la classificació. Dins del joc, el nom RemiDoku és a dalt a la dreta, amb les lletres en fitxes de colors.

## Tauler a l’atzar

El dau lila (el mateix botó rodó del camí del RemiCrack) és a la capçalera del joc i a la finestra del resultat. Cada tirada genera un tauler nou amb una llavor aleatòria, sense classificació. Sempre és de 6 × 6, amb tres números fixos com a màxim i com a mínim 20 fitxes al faristol, perquè costi. La interfície no en diu el nivell: només «Tauler a l’atzar». Tirar el dau tanca el tauler anterior. La partida del dia es reprèn amb el temps i els moviments desats («Torna a avui»).

## Resultat

En resoldre’l surt la finestra de resultats comuna de Remigi (vegeu `components/ResultWindow.tsx`), amb el color lila del RemiDoku: l’índex dins d’una fitxa, el titular, els moviments, el mínim, les pistes i el temps, la ratxa, la classificació, el dau i «Comparteix».

## Historial

Tria el mes i el dia. El progrés es desa per data al dispositiu i els reptes resolts queden marcats com a fets. Les dates anteriors es generen amb les regles actuals. Els reptes recuperats no alteren la ratxa ni entren a la classificació.

Els botons «CSV» i «JSON» són al costat d’«Historial» durant la partida i a la finestra del resultat en acabar. Tots dos baixen l’historial de tots els mesos desat en aquest navegador. Exportar inclou la partida en curs i no altera el tauler ni la puntuació.

- **CSV**. Una fila per repte o tirada del dau. Inclou el dia del repte, la modalitat, l’estat, el nivell, la mida, els números fixos, els moviments, el mínim, els moviments de més, les pistes, els segons, els punts, les accions desfetes, els reinicis, els intents no vàlids, les ajudes aplicades i la llavor. Els camps que no es van registrar queden buits. S’obre amb un full de càlcul en UTF-8 amb punt i coma com a separador.
- **JSON**. Conserva els resultats diaris i recuperats, el progrés dels reptes sense traça a `inProgress` i el detall de les 100 últimes sessions a `sessions`. Les partides del dau només es conserven en aquestes sessions. Inclou el mode, la llavor, el nivell, la disposició de sortida i els intents amb el temps acumulat en mil·lisegons. Les accions indiquen el retorn al faristol amb el destí −1 i identifiquen la fitxa per l’índex a pool i el destí per fila × mida + columna, comptant des de zero. També es registren les pistes, els intents invàlids, les notes, els passos desfets i els reinicis. Les partides de pràctica a mig fer s’inclouen per estudiar-les. El fitxer no inclou l’àlies, el correu ni l’identificador del compte.

## Ratxa i classificació

Cada dia resolt, amb pistes o sense, suma a la ratxa del dispositiu. També se’n conserva el rècord. El joc manté els dies anteriors del format antic sense importar les partides a mig fer.

La classificació és voluntària i diària. L’índex és la part entera de 100.000 × mínim de moviments / (10 × moviments + segons). Un moviment pesa tant com deu segons. Amb un mínim de 10, fer 10 moviments en 100 segons dona 5.000 punts. Més punts donen una posició millor i els empats comparteixen lloc. Les pistes s’indiquen a la llista sense modificar l’índex. El cronòmetre arrenca en mostrar el tauler i s’atura quan s’amaga la pàgina o se surt de la partida. Reiniciar no el posa a zero. Els resultats anteriors sense temps no tenen índex.

La classificació és sempre la real, sense jugadors d’exemple, i té la mateixa taula a tot arreu (`screens/RemidokuBoard.tsx`):

- **A la pantalla de classificacions**, el RemiDoku és el segon joc, just després de la partida del dia: són els dos reptes diaris. Té «Avui» i «Ahir». S’hi arriba des de l’enllaç «Classificació» del bàner de l’inici.
- **En acabar el tauler del dia**, a sota de la finestra del resultat (el botó «Classificació» hi baixa).
- **Mentre es juga**, plegada a «Classificació del dia»; només es llegeix en obrir-la.

Hi surten els 10 primers per índex, els tres primers en un podi, amb els moviments, el temps i les pistes al costat del nom. A sota, la teva fila si no hi ets. La lectura (fins a 50 resultats) es desa 10 minuts a l’aparell. La consulta és pública. Publicar és voluntari, només el mateix dia: cal entrar amb Google i prémer «Publica com a…» amb el nom públic. Només s’accepta el primer resultat de cada compte i dia.

## Firebase

El document `remidoku/AAAAMMDD/indexos/UID`, les regles, els passos a la consola i les proves són a [docs/FIREBASE.md](FIREBASE.md#el-document-del-remidoku).
