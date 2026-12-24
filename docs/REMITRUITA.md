# RemiTruita

Obre «Altres jocs» al peu de la portada i tria «RemiTruita», o ves a
`/remigi/remitruita/`. Les instruccions surten la primera vegada. Amb
l’interrogant les pots tornar a llegir.

## Com s’hi juga

Buida la paella abans d’acabar els girs.

- Toca una fitxa per posar-hi la pala a sota. Aquella i totes les de sobre queden
  capgirades: la de dalt passa a baix i al revés.
- Quan hi ha tres fitxes o més de seguides que fan un grup o una escala, marxen cap al
  plat. Les escales han d’anar per ordre, pujant o baixant.
- En marxar, les fitxes de sobre cauen i poden fer una altra combinació sense cap gir.

Mentre no aixequis el dit, pots moure la pala. El joc marca les dues fitxes que quedaran
de costat i ho diu amb paraules. Si treus el dit del tauler, no gira res. Tocar la de
dalt tampoc gasta cap gir, perquè girar una sola fitxa no canvia res. Amb el teclat, les
fletxes mouen la pala, la tecla d’espai gira i la de retrocés desfà.

Totes les fitxes es veuen des del començament i no hi ha cap sorteig. Cada gir ajunta la
fitxa de dalt amb la que hi ha sota la pala, i deixa a dalt la que hi havia sobre la
pala. La dificultat és triar l’ordre perquè a dalt quedi sempre una fitxa que serveixi.
En un conjunt de quatre cal ajuntar dues parelles, perquè amb tres ja marxen.

«Pista» posa la pala on toca. Si amb els girs que queden ja no hi ha sortida, et torna a
l’últim punt des d’on encara es podia acabar. El joc avisa de seguida quan les fitxes ja
no es poden repartir totes en grups i escales.

## Nivells i estrelles

Hi ha 140 nivells en un [mapa](MINIJOCS.md), de 8 a 12 fitxes. El mínim és de quatre girs
als primers i de set als últims, i sempre se’n pot fer un de més. Una estrella és per
resoldre el nivell, una altra per fer-ho sense pistes i una altra per no fer cap pas enrere.

## Generació

`npx tsx tools/remitruita-genera.ts` torna a crear `apps/web/src/remitruita/levels.ts` en
uns tres minuts, amb una llavor fixa per grup de deu. Tria grups i escales sencers, en
barreja les fitxes i busca el mínim de girs. Només es queda les piles que es poden buidar.

La dificultat és la probabilitat que l’acabi, amb els girs del nivell, un jugador que tria
a l’atzar un gir que ajunti dues fitxes sense separar cap parella i que evita els que el
deixarien sense sortida de seguida. Es calcula exacta. Va d’entre un 42 % i un 50 % als
deu primers nivells a entre un 8 % i un 15 % als deu últims. És una mesura calculada, no
surt de partides de jugadors.

La cerca de la pista fa servir una cota: cada gir posa de costat, com a molt, dues fitxes
que han d’anar juntes, i cada vegada que en marxen n’hi ha dues més que es toquen sense
girar res. El generador descarta els nivells on la pista hauria de mirar massa piles.

Les proves de `apps/web/src/remitruita/puzzle.test.ts` tornen a resoldre els 140 nivells i
comparen el mínim dels més curts amb una cerca que mira totes les piles, sense la cota.

## Desat i historial

La partida i el so es desen a `remigi:remitruita:v1`. El nivell assolit i els resultats, a
`remigi:remitruita:progres:v1`. El nivell assolit també es pot desar al
[Drive privat del jugador](DRIVE.md). A «Historial» hi ha els nivells fets, les ratxes i
la corba de segons per fitxa. Les medalles són per 1, 30 i 120 nivells.

El joc no envia resultats a les classificacions ni compta per als cinc reptes d’Avui.
