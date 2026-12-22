# RemiVent

Obre «Altres jocs» al peu de la portada i tria «RemiVent», o ves a
`/remigi/remivent/`. Les instruccions surten la primera vegada. Amb
l’interrogant les pots tornar a llegir.

## Com s’hi juga

Fes bufar el vent fins que no quedi cap fitxa al tauler.

- El vent empeny totes les fitxes alhora fins que topen amb la vora, una pedra
  o una altra fitxa.
- Quan s’aturen, marxen les combinacions de tres fitxes o més en línia recta.
  Pot ser el mateix número en colors diferents o una escala del mateix color,
  pujant o baixant. Una fitxa pot servir alhora per a una fila i una columna.
- Les pedres no es mouen.

Pots lliscar el dit pel tauler, tocar una de les quatre fletxes o fer servir les
del teclat. La tecla de retrocés desfà l’últim vent.

La dificultat és no fer marxar una fitxa que necessites per a una altra
combinació. Quan les que queden ja no es poden ajuntar, el joc avisa. «Pista»
marca el vent següent de la solució més curta. Si ja no hi ha solució, et torna a
l’últim punt des d’on encara n’hi havia.

## Nivells i estrelles

Hi ha 120 nivells en dotze sèries de deu, de tres a tretze fitxes i d’1 a 15 vents.
Dalt del tauler hi ha els vents que portes i el mínim possible.

Una estrella és per resoldre el nivell, una altra per fer-ho sense pistes i una
altra per fer servir el mínim de vents. Els que desfàs no compten.

## Generació

`npx tsx tools/remivent-genera.ts` torna a crear
`apps/web/src/remivent/levels.ts` amb una llavor fixa. Reparteix les fitxes i les
pedres a l’atzar i explora totes les posicions fins a trobar la solució més curta.
Descarta els taulers que passen de 15.000 posicions, perquè la pista fa la
mateixa cerca al mòbil.

Cada sèrie demana més vents que l’anterior. Amb els mateixos vents, van
primer els nivells on les combinacions surten més aviat. És una mesura
lògica, no surt de temps de jugadors.

Les proves de `apps/web/src/remivent/puzzle.test.ts` tornen a resoldre els 120
nivells i en comproven el mínim.

## Desat i historial

La partida, les estrelles i el so es desen a `remigi:remivent:v1`. Els
resultats, a `remigi:remivent:progres:v1`, amb el mateix format que el
RemiSalts. A «Historial» hi ha els nivells resolts, les ratxes i la corba de
segons per vent. Les medalles són per 1, 30 i 120 nivells diferents.

El joc no envia resultats a les classificacions ni compta per als cinc reptes
d’Avui.
