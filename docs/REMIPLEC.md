# RemiPlec

Obre «Altres jocs» al peu de la portada i tria «RemiPlec», o ves a
`/remigi/remiplec/`. Les instruccions surten la primera vegada. Amb
l’interrogant les pots tornar a llegir.

## Com s’hi juga

Plega el full fins que quedi en blanc.

- Toca una ratlla per plegar el full. La part petita gira i cau damunt de l’altra, com en un
  mirall. Si totes dues són iguals, gira la de la dreta o la de sota.
- Les fitxes que es troben comparteixen casella. Han de ser totes del mateix número o totes del
  mateix color. Si algunes no ho són, per aquella ratlla no es pot plegar.
- Quan les d’una casella fan just un grup o una escala, marxen. Poden haver arribat en qualsevol
  ordre.

Les ratlles per on es pot plegar són de guions i tenen una marca a cada punta. Mentre no aixequis
el dit es veu com quedaria el full, quines fitxes marxaran i, si no es pot plegar, on és el
problema. Pots moure’l cap a una altra ratlla, i si el treus del full no es plega res. Amb el
ratolí n’hi ha prou de passar-hi per sobre. Amb el teclat, les fletxes recorren les ratlles,
l’espai plega i la tecla de retrocés desfà.

Totes les fitxes es veuen des del començament i no hi ha cap sorteig. La dificultat és que cada
plec mou moltes fitxes alhora i deixa menys ratlles. Dues fitxes només es troben si la ratlla els
queda just al mig. Un grup marxa quan en té tres. Per això la quarta fitxa d’aquell número ha
d’anar en una escala, o bé s’han d’ajuntar dues parelles.

«Desfés» desplega l’últim plec. «Pista» marca la ratlla que toca. Si ja no hi ha sortida, et
torna a l’últim punt des d’on encara es podia acabar.

## Nivells i estrelles

Hi ha 140 nivells en un [mapa](MINIJOCS.md), de 12 a 18 fitxes i de 5 × 5 a 6 × 6 caselles. Una
estrella és per resoldre el nivell, una altra per fer-ho sense pistes i una altra per no fer cap
pas enrere.

## Generació

`npx tsx tools/remiplec-genera.ts` torna a crear `apps/web/src/remiplec/levels.ts` en uns dos
minuts, amb una llavor fixa per grup de deu. Primer tria els plecs i després posa cada grup i
cada escala a caselles que s’hi troben, de manera que cada nivell té solució. Descarta els que en
demanen menys de quatre, els que tenen menys d’un 60 % de plecs amb tria i els que es resolen amb
una sola regla fixa, com fer sempre el plec més gros.

La dificultat és la probabilitat d’acabar de dos jugadors simulats. Cap dels dos no fa mai un
plec que deixi fitxes impossibles de repartir. L’un tria a l’atzar i l’altre fa marxar tantes
fitxes com pot. Compta el que ho fa millor, i es calcula exacta. Va d’entre un 44 % i un 50 % als
deu primers nivells a entre un 12 % i un 16 % als deu últims. Coincideix amb 4.000 partides
simulades de cada jugador i nivell, però no surt de partides de persones. Qui plega a l’atzar
sense mirar res en guanya un 27 % al començament i un 5 % al final.

La pista prova tots els plecs que queden, i descarta les situacions que ja ha vist i les que no
es poden repartir. En 60 partides a l’atzar de cada nivell no n’ha mirat mai més de 59, unes dues
mil·lèsimes de segon en un ordinador.

Les proves de `apps/web/src/remiplec/puzzle.test.ts` tornen a resoldre els 140 nivells i
comparen la cerca amb una altra que fa tots els plecs possibles.

## Desat i historial

La partida i el so es desen a `remigi:remiplec:v1`. El nivell assolit i els resultats, a
`remigi:remiplec:progres:v1`. El nivell assolit també es pot desar al
[Drive privat del jugador](DRIVE.md). A «Historial» hi ha els nivells fets, les ratxes i
la corba de segons per fitxa. Les medalles són per 1, 30 i 120 nivells.

El joc no envia resultats a les classificacions ni compta per als cinc reptes d’Avui.
