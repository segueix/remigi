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

## Reptes i estrelles

Hi ha 120 reptes en dotze sèries de deu, de dues a vuit combinacions, amb un o
dos llocs buits. Les sèries amb un sol lloc buit demanen més planificació. Les
estrelles, els tres reptes pendents oberts i el cim de cada sèrie funcionen com
al [RemiSalts](REMISALTS.md) i comparteixen `apps/web/src/series/`.

## Generació

`npx tsx tools/remipiles-genera.ts` torna a crear
`apps/web/src/remipiles/levels.ts` amb una llavor fixa, en un minut. Barreja
grups i escales de quatre fitxes i només es queda els repartiments que el
cercador sap endreçar. De cada sèrie tria els que demanen més moviments. Com al
Remigi, no hi ha més de dues fitxes iguals.

Hi pot haver més d’una manera d’acabar. La solució desada és curta, però no
necessàriament la més curta: només serveix per garantir que n’hi ha una i per
a les pistes.

## Desat i historial

La partida, les estrelles i el so es desen a `remigi:remipiles:v1`. Els
resultats, a `remigi:remipiles:progres:v1`. A «Historial» hi ha els reptes
resolts, les ratxes i la corba de segons per fitxa. Les medalles són per 1, 30
i 120 reptes diferents. El joc no envia resultats a les classificacions ni
compta per als cinc reptes d’Avui.
