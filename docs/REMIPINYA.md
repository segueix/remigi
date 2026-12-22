# RemiPinya

Obre «Altres jocs» al peu de la portada i tria «RemiPinya», o ves a
`/remigi/remipinya/`. Les instruccions surten la primera vegada. Amb
l’interrogant les pots tornar a llegir.

## Com s’hi juga

Desfulla la pinya fitxa a fitxa fins que no en quedi cap.

- Les fitxes s’encavalquen com les escames d’una pinya. Només pots agafar les que
  no en tenen cap a sobre, que es veuen il·luminades.
- Cada fitxa que toques va al faristol. Quan n’hi ha tres o més que fan un grup o
  una escala, marxen soles. No cal que estiguin de costat.
- Una fitxa pot completar alhora un grup i una escala. Marxen totes dues.
- El faristol té de quatre a sis llocs. Si s’omple, no pots continuar.

Totes les fitxes es poden llegir des del començament, també les tapades. Així
pots planificar l’ordre. La tecla de retrocés torna l’última fitxa a la pinya.

«Pista» marca una fitxa que porta a la solució. Si ja no n’hi ha, et torna a
l’últim punt des d’on encara es podia acabar.

## Nivells i estrelles

Hi ha 120 nivells en dotze sèries de deu, de 6 a 30 fitxes. Una estrella és per
resoldre el nivell, una altra per fer-ho sense pistes i una altra per no fer cap
pas enrere.

## Generació

`npx tsx tools/remipinya-genera.ts` torna a crear
`apps/web/src/remipinya/levels.ts` amb una llavor fixa per sèrie. Reparteix les
fitxes a l’atzar en una pinya simètrica i n’intercanvia de dues en dues fins que té
la dificultat que toca. Després comprova que es pot buidar.

La dificultat surt d’un jugador simulat que agafa sempre la fitxa que en fa marxar
d’altres o, si no n’hi ha cap, la que més lliga amb el faristol. En mil partides per
nivell, guanya sempre o gairebé sempre els primers i un 2 % dels últims. És una
mesura simulada, no surt de temps de jugadors.

Les proves de `apps/web/src/remipinya/puzzle.test.ts` tornen a resoldre els 120
nivells i comproven que la cerca de la pista és curta.

## Desat i historial

La partida, les estrelles i el so es desen a `remigi:remipinya:v1`. Els
resultats, a `remigi:remipinya:progres:v1`, amb el mateix format que el
RemiVent. A «Historial» hi ha els nivells resolts, les ratxes i la corba de
segons per fitxa. Les medalles són per 1, 30 i 120 nivells diferents.

El joc no envia resultats a les classificacions ni compta per als cinc reptes
d’Avui.
