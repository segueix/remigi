# RemiHort

Obre «Altres jocs» al peu de la portada i tria «RemiHort», o ves a
`/remigi/remihort/`. Les instruccions surten la primera vegada. Amb
l’interrogant les pots tornar a llegir.

## Com s’hi juga

Cull totes les fitxes de l’hort.

- Toca un solc per sembrar-lo. Les seves fitxes cauen, una a cada un, als solcs de la dreta:
  la de baix al del costat i la de dalt al de més lluny. Cadascuna queda a dalt de tot del solc
  on cau.
- Quan totes les fitxes d’un solc fan un grup o una escala, les culls. Poden estar en qualsevol
  ordre, però no n’hi pot haver cap de més.
- Les fitxes no tornen mai cap a l’esquerra. Un solc només es pot sembrar si a la dreta n’hi ha
  un per a cada fitxa. Són els de terra clara, amb una fletxa.

Mentre no aixequis el dit es veu on cauran les fitxes i quins solcs colliràs. Pots moure’l cap a
un altre solc, i si el treus de l’hort no se sembra res. Amb el ratolí n’hi ha prou de passar-hi
per sobre. Amb el teclat, els números sembren cada solc, les fletxes els recorren i la tecla de
retrocés desfà.

Totes les fitxes es veuen des del començament i no hi ha cap sorteig. La dificultat és l’ordre:
cada sembrada mou totes les fitxes d’un solc alhora, i les que arriben massa a la dreta ja no
es poden moure. Un grup marxa quan en té tres, i per això la quarta fitxa d’aquell número ha
d’anar en una escala.

«Desfés» treu l’última sembrada. «Pista» marca el solc que toca. Si ja no hi ha sortida, et
torna a l’últim punt des d’on encara es podia acabar.

## Nivells i estrelles

Hi ha 140 nivells en un [mapa](MINIJOCS.md), de 12 a 19 fitxes i de sis a vuit solcs. Una
estrella és per resoldre el nivell, una altra per fer-ho sense pistes i una altra per no fer cap
pas enrere.

## Generació

`npx tsx tools/remihort-genera.ts` torna a crear `apps/web/src/remihort/levels.ts` en uns cinc
minuts, amb una llavor fixa per grup de deu. Parteix de l’hort buit i desfà sembrades, de manera
que cada nivell té solució. Descarta els que en demanen més de 28, els que tenen menys d’un 60 %
de sembrades amb tria i els que es resolen amb una sola regla fixa, com sembrar sempre el solc
de més a l’esquerra.

La dificultat és la probabilitat d’acabar de dos jugadors simulats. Cap dels dos no fa mai una
sembrada que deixi fitxes impossibles de repartir. L’un tria a l’atzar i l’altre cull sempre que
pot. Compta el que ho fa millor, i es calcula exacta. Va d’entre un 42 % i un 47 % als deu
primers nivells a entre un 11 % i un 14 % als deu últims. Coincideix amb 1.500 partides
simulades de cada jugador i nivell, però no surt de partides de persones. Qui sembra sense mirar
res en guanya un 0,6 % al començament i un 0,01 % al final.

La pista prova totes les sembrades que queden, i descarta les situacions que ja ha vist i les
que no es poden repartir. En 60 partides a l’atzar de cada nivell, la situació que més ha costat
n’ha mirat 2.440, unes dotze mil·lèsimes de segon en un ordinador.

Les proves de `apps/web/src/remihort/puzzle.test.ts` tornen a resoldre els 140 nivells i
comparen la cerca amb una altra que fa totes les sembrades possibles.

## Desat i historial

La partida i el so es desen a `remigi:remihort:v1`. El nivell assolit i els resultats, a
`remigi:remihort:progres:v1`. El nivell assolit també es pot desar al
[Drive privat del jugador](DRIVE.md). A «Historial» hi ha els nivells fets, les ratxes i
la corba de segons per fitxa. Les medalles són per 1, 30 i 120 nivells.

El joc no envia resultats a les classificacions ni compta per als cinc reptes d’Avui.
