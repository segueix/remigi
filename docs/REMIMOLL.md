# RemiMoll

Obre «Altres jocs» al peu de la portada i tria «RemiMoll», o ves a
`/remigi/remimoll/`. Les instruccions surten la primera vegada. Amb
l’interrogant les pots tornar a llegir.

## Com s’hi juga

Carrega totes les fitxes. Cada vaixell s’ha d’omplir amb un grup o una escala.

- Les fitxes arriben per ordre. Toca un vaixell per carregar-hi la primera, o toca el moll
  per guardar-la fins que la vulguis. També les pots arrossegar.
- Per carregar una fitxa del moll, toca-la i després toca el vaixell.
- Els vaixells són de tres o de quatre places. Les escales es poden carregar en qualsevol ordre.
- Quan un vaixell és ple, salpa i n’arriba un altre. Els que esperen es veuen a dalt de tot, i
  el primer és el de l’esquerra.

Un vaixell només accepta una fitxa si, amb les que ja porta, encara pot fer un grup o una
escala de la seva mida. S’il·luminen els que accepten la fitxa triada. Una fitxa carregada ja
no es pot baixar, i les del moll no hi poden tornar. Amb el teclat, l’1, el 2 i el 3 trien el
vaixell, la M deixa la fitxa al moll i la tecla de retrocés desfà.

Tota la cua i tots els vaixells es veuen des del començament i no hi ha cap sorteig. La
dificultat és el repartiment: moltes fitxes poden anar tant en un grup com en una escala, i
obrir un vaixell buit massa aviat deixa sense lloc les que vénen.

«Desfés» treu l’últim moviment. «Pista» marca la fitxa i on va. Si ja no hi ha sortida, et
torna a l’últim punt des d’on encara es podia acabar.

## Nivells i estrelles

Hi ha 140 nivells en un [mapa](MINIJOCS.md), de 12 a 21 fitxes, amb quatre a sis vaixells, dos
o tres d’amarrats alhora i un o dos llocs al moll. Una estrella és per resoldre el nivell, una
altra per fer-ho sense pistes i una altra per no fer cap pas enrere.

## Generació

`npx tsx tools/remimoll-genera.ts` torna a crear `apps/web/src/remimoll/levels.ts` en uns tres
minuts, amb una llavor fixa per grup de deu. Barreja un grup o una escala per vaixell i només
es queda les cues que es poden carregar del tot, on com a mínim el 60 % dels moviments són una tria.

La dificultat és la probabilitat d’acabar de dos jugadors simulats. Cap dels dos no fa mai un
moviment que deixi fitxes impossibles de repartir. L’un tria a l’atzar i l’altre omple primer
els vaixells a mitges. Compta el que ho fa millor, i es calcula exacta. Va d’entre un 44 % i un
50 % als deu primers nivells a entre un 9 % i un 13 % als deu últims. Coincideix amb 3.000
partides simulades de cada jugador i nivell, però no surt de partides de persones. Qui mou
sense mirar res en guanya un 17 % al començament i un 0,1 % al final.

La pista prova tots els moviments que queden. Dos vaixells iguals compten com un de sol, i
descarta les situacions que ja ha vist i les que no es poden repartir. Des del començament d’un
nivell mira com a molt 137 situacions, unes dues mil·lèsimes de segon en un ordinador.

Les proves de `apps/web/src/remimoll/puzzle.test.ts` tornen a resoldre els 140 nivells i
comparen la cerca amb una altra que fa tots els moviments possibles, en cues petites.

## Desat i historial

La partida i el so es desen a `remigi:remimoll:v1`. El nivell assolit i els resultats, a
`remigi:remimoll:progres:v1`. El nivell assolit també es pot desar al
[Drive privat del jugador](DRIVE.md). A «Historial» hi ha els nivells fets, les ratxes i
la corba de segons per fitxa. Les medalles són per 1, 30 i 120 nivells.

El joc no envia resultats a les classificacions ni compta per als cinc reptes d’Avui.
