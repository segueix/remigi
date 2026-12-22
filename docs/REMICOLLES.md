# RemiColles

És el quart minijoc dels reptes d’Avui, a la portada. També el pots obrir a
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

## El repte del dia

Tothom té el mateix tauler i canvia a mitjanit de Barcelona. La mida creix durant la
setmana: 4 × 4 dilluns i dimarts, 4 × 5 dimecres i dijous, 5 × 5 divendres, 5 × 6
dissabte i 6 × 6 diumenge.

El temps corre mentre el tauler és a la vista i es para en sortir-ne. A la
classificació passa davant qui fa servir menys pistes i, després, qui triga menys.
Només compta el primer resultat del dia. Les regles de Firestore són a
[FIREBASE-REMICOLLES.md](FIREBASE-REMICOLLES.md).

El banc té 364 taulers, 52 setmanes senceres, i després torna a començar. Cap no
coincideix amb els 120 reptes.

## Nivells i estrelles

Es trien tocant «Avui» a la capçalera, i el mateix selector torna al repte del dia. Hi ha 120 nivells en dotze sèries de deu, de 3 × 3 a 6 × 6 caselles. Les
estrelles, els tres nivells pendents oberts i el cim de cada sèrie funcionen com
al [RemiSalts](REMISALTS.md). Tots dos jocs comparteixen `apps/web/src/series/`.

## Generació

`npx tsx tools/remicolles-genera.ts` torna a crear
`apps/web/src/remicolles/levels.ts` i `daily.ts` (el repte del dia) amb una llavor fixa. Reparteix el tauler en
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

El repte del dia es desa a `remigi:remicolles:diari:v1`, amb les pistes, els passos
enrere i els segons de cada dia. Dels 120 reptes, la partida, les estrelles i el so es desen a `remigi:remicolles:v1`. Els
resultats, a `remigi:remicolles:progres:v1`. A «Historial» surten per separat. El
repte del dia té medalles per 1, 7 i 30 taulers, i la pràctica, per 1, 30 i 120
reptes diferents. Els 120 reptes no compten per a la classificació ni per als cinc
reptes d’Avui.
