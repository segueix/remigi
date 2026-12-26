# RemiEruga

Obre «Altres jocs» al peu de la portada i tria «RemiEruga», o ves a
`/remigi/remieruga/`. Les instruccions surten la primera vegada. Amb
l’interrogant les pots tornar a llegir.

## Com s’hi juga

L’eruga ha de menjar i pair totes les fitxes per ser papallona.

- Toca una casella i l’eruga hi va pel camí més curt. També la pots arrossegar per on
  vulguis que passi. No pot passar pels bolets ni per sobre d’ella mateixa.
- Cada fitxa que es menja li queda just darrere el cap i la fa més llarga.
- Quan les tres últimes fan un grup o una escala, les paeix i s’escurça. Les escales han
  d’anar per ordre, pujant o baixant.

Una vora daurada marca la parella de darrere el cap quan només li falta una fitxa. Amb el
teclat, les fletxes mouen l’eruga i la de retrocés desfà.

Totes les fitxes es veuen des del començament i no hi ha cap sorteig. La dificultat és
doble: l’ordre dels mossos i el camí per anar d’una fitxa a l’altra. Pots deixar fitxes a mig
fer, perquè quan es paeixen les del davant les de darrere tornen a quedar al costat del cap.
Però una eruga llarga té menys lloc per girar.

«Desfés» treu les passes fetes des de l’últim mos o, si no n’hi ha cap, l’últim mos amb el
camí que hi portava. Si l’eruga fa una volta i torna on era sense menjar res, la volta no
compta. «Pista» marca el camí fins al mos següent. Si ja no hi ha sortida, et torna a l’últim
punt des d’on encara es podia acabar.

## Nivells i estrelles

Hi ha 140 nivells en un [mapa](MINIJOCS.md), de 9 a 15 fitxes, en taulers de 4 × 5 a 5 × 6
caselles amb dos a sis bolets. Una estrella és per resoldre el nivell, una altra per fer-ho
sense pistes i una altra per no fer cap pas enrere.

## Generació

`npx tsx tools/remieruga-genera.ts` torna a crear `apps/web/src/remieruga/levels.ts` en uns
nou minuts, amb una llavor fixa per grup de deu. Reparteix grups i escales de tres i uns
quants bolets pel tauler, i només es queda els que l’eruga pot acabar.

La dificultat és la probabilitat que l’acabi un jugador que sempre va, pel camí més curt, cap
a una fitxa que lligui amb l’última. Si no n’hi ha cap, va a qualsevol altra. No tria mai un
mos que el deixi de seguida sense cap altra fitxa a l’abast o amb fitxes que ja no es puguin
repartir. Es calcula exacta. Va d’entre un 42 % i un 53 % als deu primers nivells a entre un
10 % i un 16 % als deu últims. Coincideix amb 3.000 partides simulades de cada nivell, però no
surt de partides de jugadors.

La pista mira totes les maneres de fer els mossos que queden. Descarta les posicions on les
fitxes ja no es poden repartir i les que ja ha vist. El generador no accepta els nivells on
hauria de mirar més de 20.000 posicions, que són unes trenta mil·lèsimes de segon en un
ordinador.

Les proves de `apps/web/src/remieruga/puzzle.test.ts` tornen a resoldre els 140 nivells i
comparen la cerca amb una altra que fa totes les passes possibles, en taulers petits.

## Desat i historial

La partida i el so es desen a `remigi:remieruga:v1`. El nivell assolit i els resultats, a
`remigi:remieruga:progres:v1`. El nivell assolit també es pot desar al
[Drive privat del jugador](DRIVE.md). A «Historial» hi ha els nivells fets, les ratxes i
la corba de segons per fitxa. Les medalles són per 1, 30 i 120 nivells.

El joc no envia resultats a les classificacions ni compta per als cinc reptes d’Avui.
