# RemiColles

Obre «Altres jocs» al peu de la portada i tria «RemiColles», o ves a
`/remigi/remicolles/`. Les instruccions surten la primera vegada. Amb
l’interrogant les pots tornar a llegir.

## Com s’hi juga

El tauler és ple de fitxes. Reparteix-les totes en colles, sense deixar-ne cap
de sola.

- Una colla és un grup de tres o quatre fitxes amb el mateix número i colors
  diferents, o una escala de tres números seguits o més del mateix color.
- Les fitxes s’han de tocar en horitzontal o vertical. Les resseguiràs amb el
  dit, d’una en una. Pots girar, però no passar dues vegades per la mateixa.
- Les escales es ressegueixen per ordre, pujant o baixant.

En aixecar el dit, la colla queda feta. Si tornes enrere pel traç, s’escurça.
També pots tocar les fitxes d’una en una, afegir-ne per tots dos caps i prémer
«Fes la colla» o tocar un dels extrems. Per desfer una colla, toca-la. Amb el
teclat, mou-te amb les fletxes i tria amb la tecla de retorn.

Cada repte té una única solució. Comença per les fitxes que només poden anar
amb una colla. «Pista» desfà les colles que no encaixen. Si totes són bones,
assenyala la més fàcil de deduir.

## Reptes i estrelles

Hi ha 120 reptes en dotze sèries de deu, de 3 × 3 a 6 × 6 caselles. Les
estrelles, els tres reptes pendents oberts i el cim de cada sèrie funcionen com
al [RemiSalts](REMISALTS.md). Tots dos jocs comparteixen `apps/web/src/series/`.

## Generació

`npx tsx tools/remicolles-genera.ts` torna a crear
`apps/web/src/remicolles/levels.ts` amb una llavor fixa. Reparteix el tauler en
recorreguts, hi posa grups i escales i en va canviant un cada vegada per
afegir-hi colles falses. Només accepta el canvi si la solució continua sent
única. Com al Remigi, no hi ha més de dues fitxes iguals.

Tots els taulers es poden resoldre sense encadenar hipòtesis. N’hi ha prou amb
col·locar les fitxes que només tenen una colla possible i descartar una colla
quan, seguint aquesta norma, deixa una altra fitxa sola. La dificultat compta
les colles falses i, amb més pes, les que cal descartar així.

Les proves de `apps/web/src/remicolles/puzzle.test.ts` comproven les 120
solucions, que són úniques, i que es poden deduir.

## Desat i historial

La partida, les estrelles i el so es desen a `remigi:remicolles:v1`. Els
resultats, a `remigi:remicolles:progres:v1`. A «Historial» hi ha els reptes
resolts, les ratxes i la corba de segons per fitxa. Les medalles són per 1, 30
i 120 reptes diferents. El joc no envia resultats a les classificacions ni
compta per als cinc reptes d’Avui.
