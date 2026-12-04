# Remigi TV

La idea de la TV d'El Tauler (Stockfish TV i la Lliga de llegendes) portada a
Remigi: es mira una partida comentada per **dues veus de Matxa** (una de
femenina i una de masculina), amb **música composta de fons**. S'obre des de
l'inici, amb el botó «📺 Remigi TV».

## Què s'hi pot mirar

- **Partida en directe**: quatre bots del planter, amb nivells barrejats
  (fàcil, mitjà, avançat i expert), juguen ara mateix amb el motor de sempre.
- **Les teves partides**: totes les partides acabades (joc lliure, repte, lliga
  i partida del dia) s'enregistren i se'n guarden les 15 darreres per tornar-les
  a veure amb comentaris.

## Com s'enregistra una partida (`tv/gameLog.ts`)

Una partida de Remigi és reproduïble: `createGame` amb la mateixa llavor, els
mateixos jugadors i el mateix primer torn reparteix les mateixes fitxes, i
robar sempre treu la primera del sac. Per això només es desa, torn a torn,
`d` (robar o passar) o la taula sencera resultant, en un format curt (`r7a` és
el 7 vermell *a*; `ja`, el joker *a*). Una partida sencera ocupa uns 6 kB.

`useGameRecorder` (cridat des de `GameScreen`) no toca el joc: mira com canvia
l'estat del motor i en dedueix el moviment (`inferMove`, que el comprova
aplicant-lo). La gravació a mitges es desa per mode
(`remigi:tv:enregistrant:<mode>`) i continua en reprendre la partida si, en
reproduir-la, s'arriba exactament a l'estat desat. En acabar la partida passa a
`remigi:tv:historial`.

## El ritme de cada torn (`tv/director.ts`)

- **Sense cap moviment** (robar o passar): va ràpid però s'entén. El faristol
  del jugador s'ordena per números, després per colors, el rètol diu «no té cap
  jugada possible: roba una fitxa» i la fitxa robada surt marcada. Uns 2 s.
- **Amb moviment**: va lent. Primer es marquen al faristol les fitxes que
  baixaran; després la taula canvia **jugada a jugada** (`revealSteps`): les
  fitxes del faristol amb marc turquesa i les recol·locades amb marc daurat.
  La taula final es veu, com a mínim, 2,6 s, i fins que acaben els comentaris.
- Si el jugador **roba havent-hi jugada**, les fitxes que podia baixar queden
  marcades al faristol mentre se'n parla.
- «Ràpid» escurça totes aquestes fases.

## Que la TV no es tanqui

- Una publicació nova de l'app recarregava la pàgina (`pwa/updates.ts`) i tancava
  la TV: ara, mentre s'emet, la recàrrega s'ajorna (`holdUpdates`) fins a sortir.
- Un error en el bucle o en pintar la retransmissió no s'endú l'app: la TV es
  queda oberta i ofereix tornar-hi (`TvErrorBoundary`).
- Es demana que la pantalla no s'apagui mentre s'emet (Wake Lock, si n'hi ha).

## Els noms

A la TV els noms compostos dels bots es llegeixen i s'escriuen separats
(«GuineuAstuta» → «Guineu Astuta»), al rètol, als jugadors, a l'historial i a la veu.

## Els comentaris (`tv/commentary.ts`)

Mòdul pur. **Ella** narra el que passa: la sortida (amb els punts), la jugada
nova («una escala blava del tres al sis», «un trio de sets»), si allarga
jugades de la taula o si la reordena, el comodí, qui es queda amb una o dues
fitxes, i un recompte de tant en tant. **Ell** analitza:

- **Omissió**: el jugador roba (o passa) i el motor hi veia una jugada d'almenys
  dues fitxes (o la sortida). No es repeteix torn rere torn si la jugada possible
  és la mateixa.
- **Jugada curta**: baixa com a mínim dues fitxes menys de les que es podia.
- **Jugada perfecta**: baixa exactament el que el motor considera millor, amb
  cinc fitxes o més o reordenant la taula.

Quan algú **no surt** podent fer-ho, ella hi afegeix els dos motius possibles:
potser no ho ha vist, o potser es reserva les fitxes. També hi ha comentaris per a
l'inici travat (ningú no pot sortir), les ratxes de torns sense jugada possible,
els canvis de líder i diverses variants de cada frase.

Com a El Tauler, **tot és verificat**: el que ha passat surt de comparar
l'estat d'abans i el de després; el que es podia fer, de `engine.analyze`
(`tv/director.ts`, sense errors humans, amb un sostre de 40.000 nodes). Al
final, el guanyador, el marcador i el balanç d'omissions de cada jugador.

## Les veus (`tv/matxa.ts`)

Client de Matxa (BSC · projecte Aina) a través de la demo pública a Hugging
Face, el mateix servei que `veuneural.js` d'El Tauler. Es pot triar l'accent, i
cada accent té la seva parella: central (Elia i Grau), nord-occidental (Emma i
Pere), valencià (Gina i Lluc) i balear (Olga i Quim).

És una veu **en línia**: el text dels comentaris s'envia al servidor del BSC.
Mentre es diu un torn es prepara l'àudio del següent. Si Matxa no respon en
15 s, es fa servir la veu catalana del dispositiu (amb el to més agut o més
greu segons qui parla) i durant un minut no s'hi torna a provar; sense cap
veu, el comentari es queda al rètol el temps de llegir-lo.

## Música

Una peça nova del compositor de la lliga (`musica.ts`, bucle de 64 s) a un 35 %
del volum triat a «Música infinita», perquè les veus s'entenguin. Es pot
apagar; la pausa de la TV també la posa en pausa.

## Preferències

`remigi:tv:preferencies`: veus, música, accent i ritme («Ràpid» escurça les
pauses entre torns, no les frases).
