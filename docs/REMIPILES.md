# RemiPiles

Obre «Altres jocs» al peu de la portada i tria «RemiPiles», o ves a
`/remigi/remipiles/`. Les instruccions surten la primera vegada. Amb
l’interrogant les pots tornar a llegir.

## Com s’hi juga

Endreça les fitxes fins que cada pila sigui un grup o una escala. Els llocs
buits no compten.

- Només es pot moure la fitxa de dalt de cada pila. Toca-la i toca on la vols
  deixar, o arrossega-la. Amb el teclat, tria les piles amb la tecla de retorn.
- Pot anar a un lloc buit o damunt d’una fitxa amb el mateix número, o amb
  l’anterior o la següent del mateix color. A cada pila n’hi caben quatre.
- Una pila feta té tres o quatre fitxes: un grup de colors diferents o una
  escala per ordre, pujant o baixant.

«Pista» busca una sortida des de la posició on ets i assenyala el moviment
següent. Si no n’hi ha cap, o costa massa de trobar, torna enrere fins a
l’última posició d’una solució coneguda.

## Nivells i estrelles

Hi ha 140 nivells en un [mapa](MINIJOCS.md), de quatre a set combinacions, amb un o
dos llocs buits. Amb un sol lloc buit cal planificar més. Les estrelles funcionen com al
[RemiSalts](REMISALTS.md).

## Generació

`npx tsx tools/remipiles-genera.ts` torna a crear
`apps/web/src/remipiles/levels.ts` amb una llavor fixa, en un minut. Barreja
grups i escales de quatre fitxes i només es queda els repartiments que el
cercador sap endreçar. De cada grup de deu tria els que demanen més moviments. Com al
Remigi, no hi ha més de dues fitxes iguals.

Hi pot haver més d’una manera d’acabar. La solució desada és curta, però no
necessàriament la més curta: només serveix per garantir que n’hi ha una i per
a les pistes.

## Desat i historial

La partida i el so es desen a `remigi:remipiles:v2`. El nivell assolit i els
resultats, a `remigi:remipiles:progres:v2`. A «Historial» hi ha els nivells
fets, les ratxes i la corba de segons per fitxa. Les medalles són per 1, 30
i 120 nivells. El joc no envia resultats a les classificacions ni
compta per als cinc reptes d’Avui.
