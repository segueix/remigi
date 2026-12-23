# RemiSardana

Obre «Altres jocs» al peu de la portada i tria «RemiSardana», o ves a
`/remigi/remisardana/`. Les instruccions surten la primera vegada. Amb
l’interrogant les pots tornar a llegir.

## Com s’hi juga

Treu fitxes de la rotllana fins que no en quedi cap.

- Pots treure tres fitxes o més de costat si fan un grup o una escala. Les escales
  han d’anar per ordre, pujant o baixant.
- Quan marxen, la rotllana es tanca i les fitxes del costat es donen la mà. Així
  surten grups i escales nous.
- D’un conjunt de quatre fitxes en pots treure tres i deixar-ne una per a després.

Ressegueix les fitxes amb el dit, o toca la primera i l’última. També les pots tocar
una a una. Si a la tercera encara n’hi pot haver una més, el joc espera: torna-la a
tocar per treure’n tres. Amb el teclat, les fletxes recorren la rotllana, la tecla
d’espai tria i la de retrocés desfà.

Totes les fitxes es veuen des del començament i no hi ha cap sorteig. La dificultat és
l’ordre: un conjunt que marxa massa aviat pot separar fitxes que havien d’anar juntes.

«Pista» marca un conjunt que porta a la solució. Si ja no n’hi ha, et torna a l’últim
punt des d’on encara es podia acabar.

## Nivells i estrelles

Hi ha 140 nivells en un [mapa](MINIJOCS.md), de 12 a 24 fitxes. Una estrella és per
resoldre el nivell, una altra per fer-ho sense pistes i una altra per no fer cap
pas enrere. Desfer una tria a mitges no compta.

## Dibuix

`apps/web/src/remisardana/circle.ts` reparteix les fitxes en un cercle una mica quadrat,
que deixa fitxes més grosses que un cercle rodó. Quan en marxen, la rotllana es fa
petita i cada fitxa es queda tan a prop com pot d’on era. Les fitxes no giren mai.

## Generació

`npx tsx tools/remisardana-genera.ts` torna a crear
`apps/web/src/remisardana/levels.ts` amb una llavor fixa per grup de deu. Comença amb la
rotllana buida i hi va posant grups i escales, també al mig d’un altre conjunt. Per això
sempre hi ha, com a mínim, una solució.

La dificultat és la probabilitat que buidi la rotllana un jugador que tria a l’atzar un
dels conjunts sencers que veu i només evita el que el deixaria sense sortida de seguida.
Com que cada nivell té menys de mil estats, es calcula exacta. Va d’entre un 44 % i un
50 % als deu primers nivells a entre un 7 % i un 14 % als deu últims. És una mesura
calculada, no surt de partides de jugadors.

Les proves de `apps/web/src/remisardana/puzzle.test.ts` tornen a resoldre els 140
nivells, comproven que la cerca de la pista és curta i que cap fitxa no en tapa cap altra.

## Desat i historial

La partida i el so es desen a `remigi:remisardana:v1`. El nivell assolit i els
resultats, a `remigi:remisardana:progres:v1`. Amb la sessió iniciada, el nivell
assolit també es desa al [compte](FIREBASE-NIVELLS.md). A «Historial» hi ha els nivells
fets, les ratxes i la corba de segons per fitxa. Les medalles són per 1, 30 i 120 nivells.

El joc no envia resultats a les classificacions ni compta per als cinc reptes
d’Avui.
