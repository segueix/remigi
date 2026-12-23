# El marc comú dels minijocs

El codi compartit és a `apps/web/src/series/`. Hi ha dues famílies:

- **Reptes d’Avui**: RemiDoku, RemiQuatre, RemiGlífic i RemiColles. Tenen el repte
  del dia i uns daus liles, iguals a tots quatre, que obren partides a l’atzar.
- **Altres jocs**: RemiSardana, RemiPinya, RemiVent, RemiCrack del dia, RemiCodi,
  RemiSospita, RemiSalts, RemiPonts, RemiPiles, RemiGraons i Togans. Tenen un mapa
  de 140 nivells. El RemiCrack del dia, el RemiCodi, el RemiSospita i el RemiPonts
  també tenen repte del dia, que s’obre des del mapa.

## Pantalla

1. **Capçalera**. Tornar a l’inici, el nom, la classificació (si en té), el so i
   «Com es juga».
2. **Línia del que es juga**. Als altres jocs, el botó «Nivell N» (o «Avui · dd/mm»)
   obre el mapa. Als reptes d’Avui hi ha el dia i, a la dreta, els daus. Al costat,
   el temps o la mida i el que falta. A sota, la barra de progrés.
3. **Botons**. «Desfés», «Pista» i «Reinicia», sempre en aquest ordre. A la fila de
   sota hi ha les accions de cada joc, com «Prova», «Notes» o «Valida».
4. **Resultat**. El repte del dia mostra la finestra de resultats. Un nivell o una
   partida a l’atzar mostra les estrelles i porta a la partida següent.

El RemiCrack del dia té un sol intent al dia. Per això al repte no hi ha «Desfés» ni
«Reinicia», i la pista és una de les quatre ajudes. Als nivells hi són tots tres.

## El mapa

S’obre sol en entrar al joc, a la fila on toca jugar. És un camí de 140 fitxes amb
els colors del joc que es puja o es baixa amb el dit. Les fitxes fetes porten una
marca, la que toca batega i les altres estan tancades. En resoldre un nivell queda
marcat i s’obre el següent. Els fets es poden repetir. Cada deu nivells hi ha una
fita amb la vora daurada.

Als buits del camí hi ha una escena de cada joc, feta amb les seves peces: fitxes que el
vent empeny contra una pedra (RemiVent), una corona que salta (RemiSalts), una suma bona
i una de ratllada (RemiSospita), fitxes unides per ponts (RemiPonts), un tobogan del 6 a
l’1 (Togans)… Són a `decor.tsx`. A cada una de les 23 fileres canvien els colors i els números.

- Els 140 nivells són iguals per a tothom, de dificultat mitjana al començament i
  mitjana-difícil al final. No n’hi ha cap de fàcil ni d’expert.
- Una estrella és per resoldre’l, una altra per no fer servir pistes i una altra per
  no fer passos enrere. Al RemiPonts la tercera és per no fer cap moviment de més,
  al RemiCodi per resoldre’l en sis intents o menys i al RemiVent pel mínim de vents.
  Les estrelles surten en acabar i no es desen: el mapa només guarda fins on s’ha arribat.
- No compten per als reptes d’Avui ni per a les classificacions. El perfil en mostra
  el progrés i dona medalles amb 1, 30 i 120 nivells fets.

## Els daus

Als quatre reptes d’Avui no hi ha nivells. Els daus trien un dels 140 taulers del
banc de cada joc, tots de dificultat mitjana-difícil, i no en repeteixen cap mentre en
quedin per fer. Si hi ha una partida a mitges, des del repte del dia la recuperen.

## Progrés i sincronització

- El nivell assolit es desa al dispositiu, a `reached` dins de
  `remigi:<joc>:progres:v2` (`v4` al Togans). La partida a mitges és a `remigi:<joc>:v2`.
- Amb la sessió de Google iniciada, també va a Firestore, a `nivells/{uid}`. En obrir
  l’app es queda el valor més alt de cada joc, del compte o del dispositiu. No recula
  mai i no hi van ni les estrelles ni les partides. Vegeu
  [FIREBASE-NIVELLS.md](FIREBASE-NIVELLS.md).
- Qui ja havia fet nivells amb el sistema anterior comença el mapa després del mateix
  nombre de nivells. Les partides a mitges d’aleshores no es passen, perquè els
  taulers són uns altres.
- Els daus desen les partides a `remigi:<joc>:atzar:v1` i els taulers fets a
  `remigi:<joc>:atzar:progres:v1`. Només són al dispositiu.

## Generació

`npx tsx tools/nivells-genera.ts` crea els taulers de RemiQuatre, RemiSospita,
RemiGlífic i RemiDoku i els ordena amb la lògica de cada joc. El RemiPonts tria els
seus del mateix banc que el repte del dia, lluny de les dates properes. Els del
RemiCodi surten del número del nivell. Els altres jocs tenen el seu generador a
`tools/`. `apps/web/src/series/levels.test.ts` comprova que hi hagi 140 taulers, que
no es repeteixin i que es puguin resoldre.

## Afegir un joc

1. Afegeix el joc a `circuits`, a `store.ts`. L’identificador és el que porta el
   progrés al compte i no es pot canviar després.
2. Dibuixa les seves escenes a `decor.tsx`, amb peces del mateix joc.
3. Genera 140 nivells, de dificultat mitjana a mitjana-difícil.
4. Crea la sèrie amb `createSeries(id, shaped)` i munta la pantalla amb
   `SeriesScreen`, o amb les peces de `Frame.tsx` si té una disposició pròpia.
5. Afegeix la targeta a la portada i l’estat a `state/todayChallenges.ts`. El perfil, les
   preferències de so i la sincronització ja el recullen de `circuits`.

No cal tocar les regles de Firestore: accepten qualsevol identificador de joc.
