# Remigi TV

Partides de Remigi retransmeses amb comentaris, com la **Lliga de llegendes TV**
d'El Tauler (abans «Stockfish TV»). S'obre amb el bàner de la Remigi TV de la pàgina d'inici.

## El bàner de l'inici

El bàner (`screens/TvBanner.tsx` i `TvBanner.css`, amb les dades de
`tv/banner.ts`) és un plató fosc amb el llum vermell d'«en antena» i, a la
dreta, un televisor. Tot el bàner és un botó («Obre la Remigi TV»). El text
visible n'és la descripció accessible.

- **Amb partides teves** (`tvSummary`: revisions de lliga, partida del dia,
  repte o joc lliure), el televisor fa la repetició: una escala on entra
  l'última fitxa, l'etiqueta «Repetició» i el rètol de l'Èlia i en Grau. El
  text diu quantes partides queden per mirar fins al final (les que no tenen
  `reviewed`), i una bombolla a la cantonada del televisor en porta el compte.
  La línia «Darrera partida» diu la mena de partida, si la vas guanyar i la
  precisió («Lliga · guanyada · precisió 86 %»). El botó diu «Mira-la»,
  «Mira-les» o «Mira».
- **Sense partides**, el televisor mostra la carta d'ajust amb els quatre
  colors de les fitxes i «Aviat», i el text diu que s'activarà quan acabis
  una partida.

**On va.** La fila de dalt és per a la partida del dia i el RemiDoku del dia,
i a sota hi ha les tres maneres de jugar. Si la TV té revisions, va just sota
els modes, a tota l'amplada: és la continuació de les partides que acabes de
jugar. Si encara no s'ha activat, baixa a peu de la taula, després del
RemiCrack i del Tretigis, perquè no ocupi un lloc destacat sense res per
veure.

## Què s'hi pot veure

- **Només revisions de partides teves** (`isRevision`): les 30 últimes
  partides acabades de qualsevol mode —joc lliure, repte, lliga i partida del
  dia—, amb el tipus de partida i la teva precisió. Les partides en directe
  entre bots ja no s'ofereixen (el codi del reproductor encara les sap fer) i
  les gravacions sense jugador humà no surten a la llista. Si encara no n'hi
  ha cap, la TV diu que s'activarà quan acabis una partida (lliga, partida del
  dia, repte o lliure).
  Les teves es poden mirar en **resum** (per defecte) o **senceres**.
- **Des del final de partida o l'historial del jugador**: si la precisió és
  d'un 90 % o menys (`TV_SUGGEST_ERROR` = 10 % d'error), el botó «Mira-la a la
  Remigi TV» obre directament el resum d'aquella partida.

## Resum de moments destacats (`tv/highlights.ts`)

Una partida sencera de 3 o 4 jugadors pot durar 10–20 minuts a la TV, i les
errades queden enterrades entre torns de robar. El resum mostra només:

- la **sortida** del jugador;
- les seves **errades** (oblidades i curtes), com a molt les 8 que deixaven
  més fitxes (`MAX_ERROR_MOMENTS`; en Grau diu quantes n'hi havia en total);
- les seves **bones jugades** més llargues (4 fitxes o més i tantes com el
  motor; com a molt 3);
- els moments **decisius dels rivals** (quan es queden amb 2 fitxes o menys);
- el **final**.

Entremig, la taula **salta** al moment següent i l'Èlia diu què ha passat
(`skipLine`: «Passem 7 torns endavant: Bernat baixa 5 fitxes i roba una
vegada, i Rosa roba tres vegades»). Els torns saltats no s'analitzen (és ràpid).
La presentació (`summaryIntro`) diu de qui és la partida, la precisió i
quantes jugades veurem; al final, la precisió és la de tota la partida
(`CommentContext.summary` i `accuracy`) i no es diuen les errades dels rivals,
perquè no s'han analitzat tots els torns.

**Ho veus? o jeroglífic** (`errorKind`): al resum, una errada petita (com a
molt 2 fitxes del faristol, `CHALLENGE_MAX_TILES`, i com a molt 2 fitxes de la
taula recol·locades, `CHALLENGE_MAX_MOVED`) es pregunta amb el «Ho veus?»; la
resta, sempre amb un jeroglífic (`puzzleOf` o, si no en surt, la jugada sencera
del motor, `missFromStep`). Si una errada torna a deixar la mateixa peça del
faristol que una d'anterior (`missedTilesKey`), és el mateix problema: no es
torna a preguntar ni a comentar (les frases de l'errada porten `miss`).

**Ho veus?** Abans de cada errada petita del jugador, la TV s'atura 30 segons
(`CHALLENGE_SECONDS`) amb el faristol i la taula d'aquell moment perquè la
busqui **movent les fitxes**: s'obre la pantalla dels jeroglífics
(`QuizScreen` amb `challenge`), sense cap fitxa marcada, amb el compte enrere
al capçal i una sola pista («💡 Pista»: requadres buits on van les fitxes del
faristol). Si la troba, guanya estrelles: com a molt 2 (2 sense la
pista, 1 amb, 0 si no la resol; els jeroglífics en donen fins a 3) i en Grau ho celebra (`challengeSolvedLine` i `starsLine`). En
encertar un jeroglífic o un «Ho veus?», al mig de la pantalla surt una
animació amb les estrelles guanyades (`.quiz-encert-estrelles`), en lloc del
✓. A la TV, la pantalla de resoldre ocupa tota l'alçada (sense espai buit a
sota). Amb
«Mostra la solució» o quan s'acaba el temps, es torna a la TV, que fa la
**solució** (`BroadcastStep.solution`, la millor jugada del motor) com una
jugada: fitxes ampliades que es mouen grup a grup (`movePlan`), mentre en Grau
l'explica (`solutionLine`, també al guió preparat). Fins que no s'acaba no es
passa al que va fer el jugador ni als comentaris següents.

**Jeroglífics a la repetició** (`tv/jeroglifics.ts`): a les partides de
l'historial (resum i sencera), quan un jugador està a punt de robar havent-hi
un jeroglífic (`detectMissedChances`: 2 fitxes o més, interrelacionades; es
tria el més gran), la TV s'atura i en Grau l'anuncia («Atenció, jeroglífic!
Rosa està a punt de robar, però…»; de tu a tu si és el jugador). Al mig de la
pantalla (`.tv-jeroglific`) es pregunta «Sí, el vull fer» o «No, segueix»;
sense resposta en 20 s (`OFFER_SECONDS`) la retransmissió continua sola, i els
controls de sota continuen funcionant. Si es diu que no, l'Èlia diu que
seguim. Si es diu que sí, el jeroglífic es fa amb la pantalla `QuizScreen`
(un de sol, «Torna a la Remigi TV» per acabar) i, de tornada, en Grau diu si
s'ha fet correctament (`verdictLine`: resolt; jugada vàlida però curta;
solució mirada; o deixat a mitges). La TV prefereix els
jeroglífics a les aturades: a la partida sencera n'hi pot haver un cada 2
moviments (`JEROGLIFIC_GAP`) i el mateix jeroglífic no es torna a oferir
torn rere torn (sí, en tornar enrere). Al resum, a les errades del jugador que
fan jeroglífic, l'oferta substitueix el «Ho veus?», i el seu anunci entra al
guió preparat. Les partides en directe no en tenen.

**Jeroglífics amb estrelles** (`QuizScreen` amb `starMode`, `tv/stars.ts`):
els jeroglífics de la repetició no marquen cap fitxa d'entrada; només es diu
quantes fitxes del faristol es poden col·locar. Es poden demanar dues pistes:
la primera mostra la silueta de les jugades que canvien amb **requadres
buits** on van les fitxes del faristol; la segona marca amb marc daurat les
**fitxes de la taula que cal moure**. Una jugada vàlida però curta només
s'avisa (no es corregeix fitxa a fitxa). Sense límit de temps. Estrelles:
**3** sense pistes, **2** amb una, **1** amb les dues i **0** si no es resol. Després del veredicte, en
Grau diu les estrelles (`starsLine`) i, si la ratxa de perfectes seguits
supera el rècord (a partir de 2), el celebra (`recordLine`); l'Èlia anuncia
les insígnies dels 5, 10 i 25 perfectes (`badgeLine`). Les estrelles només es
guanyen així. L'indicador (`components/StarsPanel.tsx`: estrelles, perfectes,
ratxa, rècord i insígnies) surt a la TV i al perfil. Es desen a
`remigi:estrelles` i, amb el compte de Google, a `estrelles/{uid}` per a la
classificació **Remigi TV** (estrelles) de la pantalla de classificacions (a
«Com es compta» explica que s'obtenen fent els jeroglífics de les revisions de
la TV). Els jeroglífics del
tancament («Fes els jeroglífics d'aquesta partida») són els de sempre, sense
estrelles.

**Tancament**: precisió, «Fes els jeroglífics d'aquesta partida» (les jugades
oblidades de 2 fitxes o més, amb `detectMissedChances` i la mateixa pantalla
`QuizScreen` de la partida) i «Mira la partida sencera». Els botons de
moviment van **de moment en moment**.

**Preparat abans de començar**: en obrir el resum (des del final de partida,
l'historial o la llista de la TV) es calculen tots els moments, s'escriu el
guió sencer (`summaryScript`: presentació, salts, «Ho veus?» i comentaris, en
l'ordre en què es diran) i se'n comencen a sintetitzar les veus amb Matxa,
tres alhora (`MATXA.PARALLEL`, una sessió de Gradio cadascuna) i en ordre.
Cada àudio es baixa a memòria (`fetchAudioLocally`, adreça `blob:`), així en
sonar no s'espera ni Matxa ni la xarxa. La pantalla diu quantes veus hi ha a
punt i quant falta; el resum **no comença sol**: es prem «Comença» quan es
vol, i comença amb el que ja hi ha mentre la resta es continua preparant en
segon pla. La frase que ha de sonar ara passa davant de les que es preparen
(`speak` és urgent; `prepare` i `ready`, no). La memòria cau de veus és de
160 frases.

Els moments es calculen amb la precisió en acabar la partida
(`computeAccuracy` → `moments`: moviment, tipus i fitxes) i es desen a l'arxiu;
el resum s'obre a l'instant. Per a les gravacions d'abans es calculen en
obrir-lo («Preparant…») i es desen.

Com al pòquer per la tele, **l'espectador veu tots els faristols**, ordenats per
color i número. Els jugadors, només el seu.

## Pantalla

La taula és la protagonista, i el text dels comentaris no es veu: es diu de
paraula (qui el vulgui el té a «Text dels comentaris», tancat a sota de tot).

- **Ordinador** (a partir de 900 px): la meitat dels jugadors a l'esquerra de la
  taula i l'altra meitat a la dreta, un sota l'altre, cadascun amb el seu
  faristol. La taula ocupa tot l'alt que queda.
- **Mòbil**: a dalt, els jugadors en petit (nom, nivell i fitxes); al mig, la
  taula ben gran, i a sota, **el faristol de qui juga ara**, que va canviant a
  cada torn.

**Ritme de cada torn** (`turnTiming`, `revealSteps` a `tv/broadcast.ts`): una
franja d'estat (`.tv-estat`) explica a cada moment què fa el jugador.

- **Sense jugada possible** (va una mica més ràpid, però s'entén): el faristol
  s'ordena primer per números (0,9 s), després per colors (0,9 s) i llavors
  «no hi ha cap jugada», roba i canvi de torn.
- **Jugada oblidada** (podia baixar i no ho ha fet): el mateix, més a poc a poc
  (1,5 s cada pas), i amb les fitxes que podia jugar marcades.
- **Amb jugada**: «prepara la jugada» marca al faristol les fitxes que baixarà
  (2,2 s); després la taula canvia **grup a grup** (`movePlan`) i la jugada
  final es queda a la vista 3,5 s. Si les veus encara parlen, s'esperen.
  - **Les fitxes de la taula que canvien de grup**, una a una: s'amplien al seu
    lloc (3 s), viatgen fins al grup nou (animació FLIP, `tv/useTileFlight.ts`)
    i s'hi queden ampliades fins que el grup es completa amb les fitxes del
    faristol (1,6 s). La franja d'estat diu quina fitxa s'agafa («Rosa agafa
    el 7 negre de la taula… (grup 2 de 3)»).
  - Marc **daurat** a les fitxes de la taula que s'han mogut i **turquesa** a
    les del faristol, també mentre se'n parla amb la jugada feta.
  - No es mouen les fitxes que es queden amb la seva jugada d'abans (allargar
    una escala no mou res), ni dues còpies iguals que el motor intercanvia.
  - Els bots forts de vegades remenen mitja taula: si una jugada mou moltes
    fitxes, tot s'escurça en proporció (`moveTiming`, uns 25 s en total com a
    molt, amb mínims), i amb més de 8 fitxes mogudes les que van al mateix
    grup s'aixequen alhora.
  - Amb «reduir el moviment» al sistema, les fitxes s'amplien però no viatgen.

**Explicacions sincronitzades amb el moviment** (`Line.at`): cada frase sap
quan s'ha de dir respecte del moviment que comenta.

- `abans`: la presentació (i, al resum, el salt i la pregunta «Ho veus?»).
- `durant`: la narració de l'Èlia («Bernat baixa una escala blava…», «Rosa
  roba») sona **mentre** el jugador ordena el faristol o baixa les fitxes; si
  la frase és més llarga que l'animació, la taula s'espera amb la jugada a la
  vista.
- després (per defecte): l'anàlisi d'en Grau (jugada oblidada o curta, poques
  fitxes, joker, resum, final) amb la jugada ja feta i les fitxes que es
  podien baixar marcades.

A la partida sencera i en directe, les veus dels 3 moviments següents
(`LOOKAHEAD`) es preparen mentre sona l'actual.

**Noms**: els noms compostos dels bots es llegeixen separats («MariaRosa» →
«Maria Rosa», `displayName` a `tv/describe.ts`), a la pantalla i a les veus.

**Que no es tanqui sola**: mentre la TV és oberta, les actualitzacions de l'app
(service worker) no recarreguen la pàgina (`holdUpdates` a `pwa/updates.ts`; es
recarrega en sortir). Un error de pintat queda dins la TV (`TvErrorBoundary`,
amb missatge i botó per tornar-hi) en lloc de deixar l'app en blanc; un error del
bucle o del motor pausa la retransmissió amb un avís (el motor que falla fa
robar); i la pantalla no s'apaga mentre es reprodueix (Wake Lock).

## Gravació (`apps/web/src/tv/recording.ts`, `archive.ts`)

El motor és pur: una partida queda definida per l'estat inicial i la llista de
moviments. `useGame` apunta cada estat nou com a moviment (`extendRecording`:
si la taula canvia és `play` amb la taula sencera; si no, `draw`), i ho
comprova tornant a aplicar el moviment. La gravació es desa amb la partida a
mitges (`SavedGame.tv`) i, en reprendre-la, es valida reproduint-la; si no
porta fins a l'estat desat, es grava des d'on es reprèn.

Cada fitxa s'escriu amb dos caràcters (la seva posició al joc de 106, en base
36) i les jugades se separen amb punts: una partida de quatre jugadors ocupa
menys de 20 kB. L'arxiu (`remigi:tv-partides`) en guarda 30; si el
`localStorage` és ple, es van traient les més velles.

## Comentaris (`tv/commentary.ts`, `tv/describe.ts`)

Només fets comprovats, igual que a El Tauler: la diferència entre l'estat
d'abans i el de després, i la millor jugada del motor (`engine.analyze`, sense
errors ni límits, amb un sostre de 20.000 nodes) per a qui tenia el torn.

- **Èlia** narra: la sortida (jugades i punts), què baixa cadascú, si reordena
  la taula o allarga jugades, si hi fa servir el joker, qui guanya.
- **Grau** analitza:
  - **Jugada oblidada**: qui roba (o passa) havent-hi jugada. Diu quina era
    («podia baixar el 7 vermell i el 8 vermell a les jugades de la taula», o
    la sortida amb els seus punts) i les fitxes es marquen al faristol.
  - **Jugada curta**: el motor en baixava com a mínim dues més (sense comptar
    jokers, perquè guardar-ne un sovint és una decisió).
  - **Poques fitxes**: quan a algú li'n queden tres o menys, i quines.
  - **El joker amagat**: un cop per jugador, el que els rivals no veuen.
  - **Resum** cada 8 moviments: fitxes al sac, qui va al davant i qui encara
    no ha sortit. Al final, amb quantes fitxes es queda cadascú i les errades.
- Robar sense jugada és rutina: surt a la pantalla però no es diu en veu alta.
- **Varietat**: cada tipus de frase té de 3 a 8 maneres de dir-se (narració
  de cada jugada, sortides, jugades oblidades i curtes, poques fitxes, joker,
  resum de la partida, salts del resum, «Ho veus?», presentació i final), i
  es tria pel número de moviment perquè no es repeteixi seguida.
- Tot és determinista: la mateixa partida dona els mateixos comentaris.

### Partides del jugador

Quan la partida és teva (hi ha un jugador humà a la gravació), la
retransmissió és la teva (`CommentContext`: `origin` i `focusId`):

- L'Èlia la presenta pel tipus («Avui repassem una jornada de la lliga de
  Marta, contra…»; partida lliure, del repte, de la lliga o del dia) i en Grau
  avisa que mirarà amb lupa les teves jugades.
- En els teus errors en Grau et parla de tu a tu («Marta, aquí t’has deixat
  una jugada: …», «Bé, Marta, però en podies baixar 5…») i també ho diu quan
  ho aprofites tot.
- Al final, la teva **precisió** amb les errades i els torns amb jugada.

## Precisió (`tv/judge.ts`, `tv/accuracy.ts`)

De les vegades que hi havia alguna jugada possible (segons el motor, amb el
mateix sostre de 20.000 nodes), quantes n'has encertat. És el criteri d'en
Grau, compartit (`judgeTurn`): és errada robar havent-hi jugada o fer una
jugada curta (2 fitxes o més per sota de la millor, sense comptar jokers). Els
torns sense jugada possible no compten, i la jugada que guanya sempre és un
encert. Es calcula en acabar la partida, a trossos (`computeAccuracy`), i es
desa a l'arxiu de la TV i a l'historial; es mostra al final de la partida
(també a l'interludi de la lliga).

## Historial de partides (`state/gameLog.ts`)

Totes les partides acabades de l'aparell (`remigi:partides`, 200 com a molt),
de qualsevol mode: tipus, resultat, rivals, data, precisió, habilitat (joc
lliure) i l'id de la gravació de la TV. L'historial del perfil (`StatsScreen`)
les mostra totes, i a sota les partides lliures del perfil d'abans d'aquest
registre. No viatja al núvol: el perfil (`GameRecord`) continua apuntant només
les partides lliures, que són les que mouen l'habilitat.

## Veus (`tv/veus.ts`)

Les veus neuronals **Matxa** (BSC · projecte Aina) de l'Èlia i en Grau, amb
accent central, a través de la demo pública de Hugging Face (API Gradio:
`queue/join` de l'accent, `queue/join` de la síntesi i flux SSE de
`queue/data` amb l'adreça del WAV). És el mateix protocol de `veuneural.js`
d'El Tauler. La frase següent es prepara mentre sona l'anterior.

És una veu **en línia**: el text dels comentaris s'envia al servidor del BSC.
Si Matxa no respon (15 s per
frase), la retransmissió s'espera («Esperant la veu de Matxa…») i hi torna a
provar al cap de 2, 4, 8 i després cada 15 s, fins que respon, com la Lliga de
llegendes TV. Posar pausa o sortir talla l'espera. També es poden apagar les
veus (`remigi:tv-veu` = `cap`). Els símbols que la veu no sap llegir es
diuen amb paraules abans d'enviar el text (`speakable`: «90 %» → «90 per
cent»).

### En Toti, analista opcional al dispositiu

A **Remigi TV → Veus → Activa en Toti**, la tria es desa en aquest navegador
(`remigi.tv.toti.v1`). La mostra de l’Èlia i en Toti és un MP3 pregenerat.
Escoltar-la no activa el motor. La retransmissió amb so genera el text de
cada intervenció de l’analista amb WebGPU dins un worker. L’Èlia continua
amb Matxa. Els identificadors del guió i les gravacions antigues es conserven.

Cada comentari d’en Toti es divideix per pauses, fins a 52 caràcters per
fragment. Cada fragment té deu passos de síntesi. La TV llegeix el primer
tan aviat com està disponible i li correspon el torn. Si el mòbil va més
lent que la locució, hi haurà pauses entre fragments. El progrés del resum
compta els comentaris sencers i el de la veu indica el fragment en curs.

Si la GPU no és compatible, falla el model o passen tres minuts sense cap
progrés, la TV avisa, desactiva en Toti i continua amb en Grau de Matxa.
Les frases que ha de llegir en Grau s’envien aleshores a Matxa. El jugador
també hi pot tornar manualment. Les claus de memòria cau de les dues veus
són diferents i sortir de la retransmissió allibera el motor.

El model ocupa 78,2 MB. ONNX Runtime Web 1.24.3 hi afegeix uns 27 MB.
El service worker reutilitza els fitxers versionats si hi ha espai. Cada
fragment del model es comprova amb el SHA-256 de `tv/totiModel.json`.
Per canviar els pesos o la referència, cal canviar també la versió de la
ruta, el manifest i el prefix de les claus d’àudio. La referència pública
és un espectrograma mel de 724 trames. Es considera material de veu
descarregable i reutilitzable. La gravació original no forma part del joc.

Remigi ha adaptat [F5-CaTTS Small](https://huggingface.co/BSC-LT/F5-CaTTS/tree/1238358677982d5d5d8c7696d5c4f6d31d8fefed)
(Copyright © 2026 AI Institute, Barcelona Supercomputing Center) a ONNX
amb matrius principals de 4 bits i deu passos. El model modificat conserva
[Open RAIL-M](../apps/web/public/toti-v1/llicencia.txt), inclosos l’apartat 5
i l’annex A. [Vocos](https://huggingface.co/charactr/vocos-mel-24khz) usa
pesos quantificats de 8 bits i sortida de 24 kHz. Vegeu els
[avisos MIT](../apps/web/public/toti-v1/mit.txt).

El motor exigeix WebGPU i exclou els adaptadors de programari identificables.
No hi ha reintent de síntesi completa per CPU. La CPU del dispositiu participa
en el control del model, operacions auxiliars i la reconstrucció del WAV.
La durada i la memòria disponible depenen del dispositiu.

## Música

Des del 16 de desembre de 2026, la música de la TV és el **piano de cua** de
tots els jocs (`piano/motor.ts`), amb un estil propi per a cada franja d'edat
triada a **Configuració → So** (vegeu [MUSICA-PIANO.md](MUSICA-PIANO.md)):

- **20–40 anys, «Lo-fi de retransmissió»**: un bucle de quatre acords amb un
  ostinato suau i una melodia sincopada que entra i surt, 68–80 ppm.
- **41–60 anys, «Lounge new age»**: acords maj7 i m9 oberts o arpegiats a poc
  a poc i notes llargues, 60–72 ppm.
- **61 anys o més, «Piano de saló»**: tríades i la dominant que resol, de
  vegades en vals, i frases que tornen, 58–72 ppm.

Els tres estils deixen sentir les veus: poques notes, dinàmica molt suau,
energia baixa i plana i cap textura de pols. La melodia queda una mica per
sobre del registre de la veu parlada. Cada retransmissió comença una peça
nova, que no s'acaba, a un 60 % del volum general (`TV_MUSIC_SHARE` a
`TvScreen.tsx`). Segueix la mateixa preferència de música (sí/no).

Abans sonava el piano vertical «Upright Nr1» de la VSCO 2 CE (`tv/piano.ts`),
amb setze compassos en bucle iguals per a tothom. Aquelles gravacions
(`apps/web/public/tv/piano/`, `node tools/mostres-piano.mjs`) les continua
fent servir el Tretigis per als efectes.

## Controls

Icones pròpies de l'app (`components/icons.tsx`, mateix traç que els botons
del torn): al començament, moviment anterior, reproduir/pausa (el botó gran),
moviment següent, veus i música (ratllades quan estan apagades).

## Proves

- `apps/web/src/tv/tv.test.ts`: gravació (codificar, reproduir, reprendre),
  arxiu, noms de fitxes i jugades, comentaris (jugada oblidada, sortida
  oblidada, jugada curta, joker, final, partida sencera determinista) i el
  client de Matxa amb una resposta simulada.
- `apps/web/src/tv/accuracy.test.ts`: errades i decisions (`judgeTurn`), el
  percentatge, que la precisió coincideix amb les errades d'en Grau en una
  partida sencera, la presentació i el final de la retransmissió del jugador,
  l'arxiu i l'historial de partides, i el resum (moments, salts, presentació i
  final).
- `apps/web/e2e/tv.spec.ts`: partida en directe fins al final, repetició d'una
  partida jugada (sencera), precisió al final i a l'historial, el resum amb la
  pausa «Ho veus?» (o el jeroglífic), els jeroglífics i el pas a la partida
  sencera, els jeroglífics de la repetició (dir que no i continuar; fer-lo i
  sentir el veredicte) i el bàner de l'inici.
- `apps/web/src/tv/stars.test.ts`: estrelles per pistes, ratxa, rècord,
  insígnies, desat i classificació d'estrelles.
- `apps/web/src/tv/jeroglifics.test.ts`: quan hi ha jeroglífic (2 fitxes o
  més) i quan no, i les frases d'anunci i de veredicte.

**Mode cinema**: mentre es mira una partida, la TV ocupa la pantalla sencera
(`.app-tv:has(.tv)`, 100dvh, sense desplaçament) i res no puja ni baixa: el
capçal, la franja d'estat (sempre hi és, amb alçada fixa i com a molt dues
línies) i els controls són fixos; la taula es queda l'espai que sobra; al
mòbil, el faristol del torn té alçada fixa; la preparació i el final del resum
floten a sobre de la taula. El text de les veus surt només amb el botó «CC»
(`remigi:tv-text`), com uns subtítols a sobre de la part de baix de la taula.

