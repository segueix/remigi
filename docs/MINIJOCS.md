# El marc comú dels minijocs

RemiDoku, RemiQuatre, RemiGlífic, RemiColles, RemiPonts, RemiCodi, RemiSospita,
RemiCrack del dia, RemiGraons, Togans, RemiSalts, RemiPiles, RemiVent i RemiPinya
comparteixen les mateixes peces. El codi és a `apps/web/src/series/`.

## Pantalla

1. **Capçalera**. Tornar a l’inici, el nom, la classificació (si en té), el so i
   «Com es juga».
2. **Línia del nivell**. El botó «Avui · dd/mm» o «Nivell N» obre el selector.
   Al costat hi ha el temps o la mida i el que falta. A sota, la barra de progrés.
3. **Botons**. «Desfés», «Pista» i «Reinicia», sempre en aquest ordre. A la fila de
   sota hi ha les accions de cada joc, com «Prova», «Notes» o «Valida».
4. **Resultat**. El repte del dia mostra la finestra de resultats i un nivell mostra
   les estrelles. Tots dos porten al nivell següent.

El RemiCrack del dia té un sol intent al dia. Per això al repte no hi ha «Desfés» ni
«Reinicia», i la pista és una de les quatre ajudes. Als nivells hi són tots tres.

## Nivells

- N’hi ha 120 a cada joc, en sèries de deu. RemiGraons en té 60 i Togans, 176.
- Són iguals per a tothom i van de menys a més difícils.
- Sempre hi ha tres nivells pendents oberts. La resta s’obre a mesura que en resols.
- Una estrella és per resoldre’l, una altra per no fer servir pistes i una altra per
  no fer passos enrere. Al RemiDoku, el RemiQuatre, el RemiPonts i el RemiGlífic la
  tercera és per no fer cap moviment de més, i al RemiCodi, per resoldre’l en sis
  intents o menys. Al RemiVent és per fer servir el mínim de vents.
- La partida de cada nivell es desa al dispositiu. No compten per als reptes d’Avui
  ni per a les classificacions. El perfil en mostra el progrés i dona medalles amb
  1, 30 i 120 nivells resolts.

## Generació

`npx tsx tools/nivells-genera.ts` crea els nivells de RemiQuatre, RemiSospita,
RemiGlífic i RemiDoku i els ordena amb la lògica de cada joc. El RemiPonts tria els
seus del mateix banc que el repte del dia, lluny de les dates properes. Els del
RemiCodi surten del número del nivell. Els del RemiCrack del dia es fan amb
`npx tsx tools/remicrack-dia-nivells.ts`. `apps/web/src/series/levels.test.ts`
comprova que no es repeteixin i que es puguin resoldre.

## Afegir un joc

Crea la sèrie amb `createSeries` i munta la pantalla amb `SeriesScreen`, o amb les
peces de `Frame.tsx` si té una disposició pròpia.
