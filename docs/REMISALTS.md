# RemiSalts

Obre «Altres jocs» al peu de la portada i tria «RemiSalts», o ves a
`/remigi/remisalts/`. Les instruccions surten la primera vegada. Amb
l’interrogant les pots tornar a llegir.

## Com s’hi juga

Salta de fitxa en fitxa fins que només en quedi una.

- Surts de la fitxa amb la corona. Saltes en horitzontal o vertical a la
  primera fitxa que trobis. No en pots passar cap per sobre.
- La fitxa on vas ha de tenir el mateix número o ser l’anterior o la següent
  del mateix color, com als grups i les escales del Remigi.
- La fitxa que deixes desapareix. Això pot obrir una línia nova o deixar-ne
  una altra sense parella.

Pots tocar la fitxa, lliscar el dit pel tauler o fer servir les fletxes del
teclat. La tecla de retrocés desfà l’últim salt.

Cada repte té una única solució. Busca les fitxes amb una sola parella
possible. O hi passes quan hi ets a tocar o seran l’última.

«Pista» marca el salt següent. Si ja has pres un camí sense sortida, t’ho diu
i, si fa més d’un salt, et torna a l’últim punt bo.

## Reptes i estrelles

Hi ha 120 reptes en dotze sèries de deu, de 5 a 25 fitxes. Cada sèrie comença
més suau i acaba amb el tauler més enganyós, el cim. Sempre hi ha tres reptes
pendents oberts, i en pots saltar un si se t’encalla.

Una estrella és per resoldre el repte, una altra per fer-ho sense pistes i una
altra per no desfer ni reiniciar. Es conserva el millor resultat.

## Generació

`npx tsx tools/remisalts-genera.ts` torna a crear
`apps/web/src/remisalts/levels.ts` amb una llavor fixa. Construeix cada
recorregut des del final, perquè afegir una fitxa al davant no altera els
salts posteriors. A cada pas recorre totes les partides possibles i descarta
els taulers amb més d’una solució.

La dificultat suma, a cada cruïlla, el logaritme de les posicions que es poden
visitar pels camins falsos. Les sèries demanen com a mínim 1, 2, 2, 3, 3, 4, 4,
5, 5, 6, 6 i 7 cruïlles, tret dels dos primers reptes, que no en tenen cap.
En una simulació de 2.000 partides a l’atzar per repte, el tercer es resol la
meitat de les vegades i els de l’última sèrie, al voltant de l’1 % o menys. És una mesura
lògica, no surt de temps de jugadors.

Les proves de `apps/web/src/remisalts/puzzle.test.ts` comproven els 120
taulers, la solució única i el mínim de cruïlles.

## Desat i historial

La partida, les estrelles i el so es desen a `remigi:remisalts:v1`. Els
resultats, a `remigi:remisalts:progres:v1`, amb el mateix format que el
RemiGraons. A «Historial» hi ha els reptes resolts, les ratxes i la corba de
segons per salt. Les pauses de més de dos minuts compten com a dos minuts.
Les medalles són per 1, 30 i 120 reptes diferents.

El joc no envia resultats a les classificacions ni compta per als cinc reptes
d’Avui.
