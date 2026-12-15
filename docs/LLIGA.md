# Les tres maneres de jugar: joc lliure, repte i lliga

En obrir Remigi surten tres opcions, l'una al costat de l'altra (també al mòbil):

| | Joc lliure (esquerra) | Repte (centre) | Lliga (dreta) |
|---|---|---|---|
| Què és | La partida de sempre | Unes quantes partides seguides, i se sumen els punts | Temporades de lliga, del poble al món, amb un minut de relax i música entre jornades |
| Rivals | Els que triïs (1–3), automàtics o fixats | 1–3, al nivell que triïs | 2 o 3 per partida, els del calendari |
| Nivell | Adaptatiu (puja i baixa amb tu) o fixat | Fix: Novell … Expert | El del graó: de Novell (local) a Expert (mundial) |
| Mou la teva habilitat | Sí | No | No |

Cada mode té **la seva partida a mitges** (`remigi:game`, `remigi:game:repte`,
`remigi:game:lliga`): deixar una jornada de lliga per fer una partida lliure no
fa perdre res. El joc lliure conserva la clau de sempre, així que les partides
desades abans dels modes es reprenen igual.

**En tornar-hi, la partida és exactament com era**, també després de tancar i
tornar a obrir l'app:

- les fitxes que tenies **a mig col·locar** a la taula (sense acabar la jugada)
  hi tornen a ser, i es poden desfer com abans (`serializeDraft` /
  `restoreDraft`: el desat es valida contra la partida —mateix torn, mateixes
  fitxes, cap fitxa de la taula al faristol— i, si no lliga, el torn comença
  net);
- la **fitxa acabada de robar** continua marcada;
- el **rellotge del torn** continua amb el temps que quedava
  (`remigi:rellotge:<mode>`, desat cada segon): sortir i tornar no dona temps
  de més. Tampoc obrir i tancar el menú del jugador, que abans tornava a
  començar el torn sencer.

Codi: `apps/web/src/screens/HomeScreen.tsx`, `RepteScreen.tsx`,
`LligaScreen.tsx`; lògica pura a `apps/web/src/lliga/league.ts`,
`apps/web/src/repte/challenge.ts` i `apps/web/src/state/freePlay.ts`; tot ho
lliga `App.tsx`.

## 1. Joc lliure: sempre amb els rivals que havies triat

Abans, la configuració només vivia dins de la partida desada: en acabar-se la
partida s'esborrava, i en tornar a obrir l'app es perdien el nombre de rivals i
el nivell fixat (tornaven 2 rivals automàtics). Ara les preferències es desen a
part (`remigi:lliure`: nombre de rivals, nivell `auto` o fixat, i l'ajust dins
de la partida) cada cop que comença una partida lliure.

- **Nivell fixat**: la partida nova és exactament la triada (p. ex. 3 Experts).
- **Nivell automàtic**: la força surt de l'habilitat del perfil d'aquell
  moment, que és on la va deixar l'última partida lliure.
- **El repte i la lliga no mouen l'habilitat** (`useRecordResult` només registra
  el joc lliure): tenen el seu propi marcador, i així el nivell automàtic del
  joc lliure continua on el vas deixar.

## 2. Repte

Tries **quantes partides** (3, 5 o 10), **el nivell** (Novell, Fàcil, Mitjà,
Avançat, Expert) i **quants rivals** (1–3). Cada partida suma els teus punts de
`finalScores`: si guanyes, els que els rivals tenen a la mà; si perds, en restes
els teus. En acabar el repte surt el total, les victòries i si és un **rècord**
per a aquella mateixa configuració; l'historial guarda els 40 últims reptes.

- Cada partida porta una sessió (`inici del repte#partida`): només compta la
  partida que toca, un sol cop, encara que el final de partida es pinti dues
  vegades o es recarregui.
- El repte va a l'historial **en el moment** d'acabar l'última partida, no quan
  es torna a obrir la pantalla.
- Es pot abandonar (no queda enlloc) o repetir amb la mateixa configuració.
- **Les partides s'encadenen** com les jornades de la lliga
  (`RepteInterlude.tsx`): en acabar-ne una que no és l'última, 30 segons de
  relax amb el resultat en curt («Victòria · +87», «2n de 3 · −34»), la partida
  que toca gran («PARTIDA 3/5»), el compte enrere, el marcador del repte (total,
  victòries i el rècord a batre), els rivals de la següent i la música composta
  en aquell moment. A zero comença sola; «Juga ara» no espera; «Repte» i «Inici»
  l'aturen. L'última acaba amb el resum i el resultat del repte. El compte
  enrere i la música són les mateixes peces que a la lliga
  (`screens/interlude.tsx`).
- **Els rivals són els mateixos a tot el repte** (`Challenge.rivals`, triats en
  començar-lo) i cada partida apunta la **puntuació de tothom**
  (`ChallengeGame.scores`, per cadires: tu primer), les fitxes que li quedaven a
  cadascú, qui l'ha guanyada, si s'ha bloquejat i quants torns ha durat.
- **El final de cada partida, simple i visual** (`RepteCarousel.tsx`): entre
  partides i a l'última, un carrusel de tres pàgines que es passen fent
  lliscar el dit o tocant els **tres punts** de sota: 1) la partida (qui l'ha
  guanyada, en gran, i una barra per jugador: cap a la dreta els punts
  guanyats i cap a l'esquerra els perduts); 2) el repte (podi pel total
  acumulat, amb les victòries de cadascú); 3) tàctica (targetes amb icona i el
  rècord a batre). Entre partides ja no hi ha el marcador de xifres ni la
  píndola del resultat: tot és al carrusel.
- **Classificació del repte** a la pantalla del repte (`RepteStandings.tsx`,
  `challengeStandings`): la taula amb la partida, el total i les victòries.
- **Informació per jugar amb tàctica** (`challengeInsights`, frases curtes amb
  icona): com ha acabat la
  partida (sense fitxes o bloquejada), les fitxes que et quedaven, on vas del
  repte i a quants punts del primer (o quin avantatge tens), quantes partides
  queden i quant ha valgut de mitjana guanyar-ne una, i un consell segons si
  vas primer o no.
- Els reptes d'abans, sense rivals fixos, en reben en jugar la partida
  següent; les partides ja jugades només hi porten els teus punts.

## 3. Lliga

### L'escala: set nivells, tres divisions cadascun

Els noms són els de les lligues d'escacs d'El Tauler (`LLIGA.md` §6 de
`segueix/eltauler`), amb la localitat del jugador:

| Nivell | Lliga (exemple: Vic) | Divisió C | Divisió B | Divisió A |
|---|---|---|---|---|
| Municipal | Lliga de Vic | 800 | 840 | 880 |
| Comarcal | Lliga Comarcal d'Osona | 920 | 960 | 1000 |
| Provincial | Lliga Provincial de Barcelona | 1040 | 1080 | 1120 |
| Territori | Lliga Catalana (Valenciana, Balear…) | 1160 | 1200 | 1240 |
| Països Catalans | Lliga dels Països Catalans | 1280 | 1320 | 1360 |
| Europa | Lliga Europea | 1400 | 1440 | 1480 |
| Món | Lliga Mundial | 1520 | 1560 | 1600 |

Les xifres són la **força mitjana dels rivals** de cada graó: 21 graons de 40
punts, de **Novell (800) a la lliga local** fins a **Expert (1600) a la
mundial**. A diferència d'El Tauler, la força no surt de la puntuació del
jugador: pujar vol dir, de debò, jugar contra rivals més forts.

**Es puja d'un en un: de la C a la B, de la B a la A**, i de la A a la C del
nivell següent (Municipal A → Comarcal C). En sentit contrari, de la C es baixa
a la A del nivell anterior. Al primer graó no es baixa; a l'últim no es puja, i
el primer és «Campió del món». A dalt de la pantalla de la lliga, l'escalada és
una **llista vertical** com una escala: la mundial a dalt i la local a baix,
una fila per lliga amb el nom
sencer i les seves tres divisions en ordre (C, B, A) i la força dels rivals de
cadascuna; l'actual en el color de la lliga, els fets en verd. Els graons de sota
d'on vas començar no es pinten mai com a fets. La lliga es diu amb la divisió
(«Lliga Catalana · Divisió B»; abans, «Grup B»: els noms desats d'abans
s'actualitzen, `renameDivision`). El final de temporada ho diu així:
«Puges a la Divisió B de la Lliga de Vic», «Puges a la Divisió A de la Lliga de
Vic», «Puges a la Divisió C de la Lliga Comarcal d'Osona: nivell nou!»
(`movementText`). A l'inici, amb la lliga començada, la targeta de la lliga en
porta el nom i la divisió, i a sota la jornada i la posició.

### On es comença

**Al teu nivell, com a molt a la Divisió A de la lliga del territori**
(`placementTier`, `PLACEMENT_MAX_TIER` = 11): la Lliga Catalana (també a la
Catalunya Nord), la Valenciana, la Balear, l'Andorrana, la de la Franja o la de
Sardenya (a l'Alguer).

- El teu nivell és el del joc lliure en automàtic (`placementRating`:
  `suggestOpponentRatings`), també mentre es calibra (el punt on és la
  calibració; un perfil nou, Novell).
- La primera temporada es juga al graó més alt amb els rivals a la teva força o
  per sota (menys d'un graó): amb 800, la Lliga Local C; amb 1100, la Provincial
  B (1080); amb 1240 o més, la Lliga Catalana A. Els Països Catalans, l'Europea
  i la Mundial no es regalen.
- A partir de la segona temporada **només mana l'escala** (`upcomingTier`):
  es puja i es baixa des d'on t'hagi deixat la temporada.
- *Abans* (14-11-2026, unes hores) es començava com a mínim a la lliga del
  territori i les trajectòries que no hi havien arribat hi pujaven; ara ja no
  hi ha mínim i no es toca cap trajectòria.

### Configuració de la temporada

| Opció | Valors |
|---|---|
| Rivals per partida | 2 (taules de 3) o 3 (taules de 4) |
| Jugadors a la lliga, tu inclòs | taules de 3: 6, 9, 12 o 15 · taules de 4: 8, 12 o 16 |
| Voltes | una volta (per defecte) o anada i tornada |

La mida de la lliga és sempre un múltiple de la taula: cada jornada tothom
juga. **Les jornades no es trien**: són les que calen per trobar-te amb tots
els rivals, `ceil((jugadors − 1) / rivals per partida)`, i el doble si és
d'anada i tornada (`leagueRounds`). Van de 3 (8 jugadors en taules de 4, o 6
en taules de 3, una volta) a 14 (15 jugadors en taules de 3, anada i tornada).
La configuració es recorda per a les temporades següents.

Abans les jornades es triaven a mà (de 3 a 15). Una configuració desada d'aleshores
passa a anada i tornada si tenia més jornades que una volta, i a una volta si no;
una temporada començada conserva les jornades i el calendari amb què es va crear.

**Pugen i baixen** una quarta part de la lliga, com a mínim un
(`round(jugadors / 4)`): 2 de 6, 2 de 8, 3 de 12, 4 de 16.

### Els rivals

- **Protecció de la sortida**: mentre no has fet els 30 punts de la sortida
  inicial, els rivals s'afluixen una mica (més errades, menys reordenacions);
  en obrir, tornen a la força del graó. Evita les partides que s'acaben sense
  que hagis pogut ni obrir (a la Mundial A, 1 de cada ~37). Vegeu
  `docs/IA-ADAPTATIVA.md`, «Excepció a la lliga».

- **Força**: repartida de −80 a +80 al voltant del graó (dos graons per banda),
  amb una mica de soroll, i encabida dins de 800–1600 en proporció, com fa El
  Tauler amb el ROC als extrems. Es fixa en crear la temporada i el motor la
  juga tal qual (força contínua, `opponentRatings`).
- **Noms**: de persona, amb `rivalNames` de `nomslliga.js` d'El Tauler, i
  l'origen amb `rivalOrigins` de `localitats.js` (del poble a la lliga local,
  de pobles de la comarca a la comarcal… de països a l'europea i la mundial).
  Els dos fitxers són **còpies** convertides a mòdul ES
  (`apps/web/src/lliga/nomsLliga.js` i `localitats.js`, amb els seus `.d.ts`).
  Si canvien a El Tauler, s'han de tornar a copiar (es pot fer amb un script:
  el cos de la funció d'El Tauler, desindentat, i `export { … }` amb el que
  retorna; la conversió dona exactament el fitxer d'aquí).
- **Cap nom castellà a les lligues dels Països Catalans** (del municipi als
  Països Catalans, des de qualsevol territori): la gent d'altres orígens de
  cada territori ja no inclou noms castellans ni de l'Amèrica hispana (la
  seva part són noms del territori), i els noms de cada territori no tenen
  formes castellanes (Amparo, Paco, Carmen, Pallarés… → Fina, Cento, Carme,
  Pallarès). A la Catalana, des de Vic, un 88 % de noms catalans (abans, 60 %);
  la resta, marroquins, romanesos, xinesos i pakistanesos. Les temporades
  començades abans els canvien en carregar-les (`catalanRivals`, amb la llavor
  de la temporada: sempre els mateixos). A Europa, al món i per a qui juga des
  de fora dels Països Catalans, els noms són del país, castellans inclosos.
- **D'on és cadascú** (`rivalOrigins` i `originArea` de `localitats.js`): a
  les lligues de més d'una part, cada rival és d'una població i les parts de
  la lliga hi són totes representades (`spreadPick`: un lloc de cada comarca,
  província, illa, territori o país abans de repetir-ne, i la resta en
  proporció a la mida). A la classificació, als rivals de la jornada i entre
  jornades, sota el nom, la població i la part que hi representa
  (`placeOf`: «Manlleu · Osona», «Gandia · País Valencià», «Lió · França»), i
  també la teva. A Europa i al món, una ciutat de cada país (`cityCountry`, i
  el nom de persona, del país).
- **Els cognoms catalans de cada lloc**, també a les lligues locals: al País
  Valencià, els més estesos (Ferrer, Martí, Sanchis, Soler, Llopis…); a les
  Illes, els de cada illa (`placeCulture`: Mallorca, Menorca o les Pitiüses,
  pel lloc del rival o, si no se sap, del jugador); a la Catalunya Nord, en
  català (Vidal, Bosch, Pujol, Font, Roca, Sicre…); i a l'Alguer, els catalans
  que s'hi conserven (Pons, Serra, Canelles, Garau, Fois, Galceran…), amb els
  sards com a gent d'altres orígens.
- No es repeteixen els noms de les darreres temporades (`recentNames`, 90).
- **Avatar**: les inicials sobre un dels degradats del planter, triat pel nom
  (sempre el mateix per al mateix rival).

### On jugues

Remigi viu a `eltauler.cat/remigi/`, al mateix origen que El Tauler, i
comparteixen `localStorage`. Si el jugador ja va dir a la lliga d'escacs on
juga (`chess_leagueCareer.home`), «On jugues?» surt **ja omplert** amb aquell
lloc i ho diu. Només es llegeix: Remigi no hi escriu mai. El municipi es tria
d'una llista i en surten comarca i província: a Catalunya, els 947 d'Idescat;
al País Valencià, la Catalunya Nord, la Franja, les Balears, Andorra i
l'Alguer, els de `localitats.js` d'El Tauler (llistes de la Viquipèdia). Fora
de Catalunya, si no hi és, s'escriu i es tria la comarca; fora dels Països
Catalans s'escriuen país i municipi.

**Noms dels nivells fora de Catalunya** (`placeName`, com `leaguePlaceName`
d'El Tauler): cap nivell no repeteix l'àrea del de sota.

| territori | comarcal | provincial | territori |
|---|---|---|---|
| País Valencià, Franja | Lliga Comarcal de la Safor | Lliga Provincial de València | Lliga Valenciana (de la Franja) |
| Illes Balears | Lliga Insular de Mallorca | Lliga de les Gimnèsies o de les Pitiüses | Lliga Balear |
| Catalunya Nord | Lliga Comarcal del Rosselló | Lliga de la Catalunya Nord | Lliga Catalana |
| Andorra | Tercera Divisió Andorrana | Segona Divisió Andorrana | Lliga Andorrana |
| l'Alguer | Lliga de la Nurra | Lliga Provincial de Sàsser | Lliga de Sardenya |

Els rivals tenen origen a tots els nivells de casa (municipis de la comarca o
de l'illa, del grup d'illes, de la Catalunya Nord, parròquies i pobles
d'Andorra, llocs de la Nurra, de la província de Sàsser i de Sardenya). Amb «Ara no», les lligues es diuen «Lliga
Local», «Lliga Comarcal»… Una temporada que encara no ha començat es torna a
sortejar amb el lloc nou.

### Calendari

Es fa sencer en crear la temporada, amb la llavor de la temporada
(`makeSchedule`). Per a cada jornada es proven 60 repartiments a l'atzar i es
millora el millor amb intercanvis entre taules; el cost és, per a cada parella
d'una taula, el quadrat de les vegades que ja s'han trobat, amb pes 10 per a les
teves parelles. Amb les jornades justes, **et trobes amb tots els rivals abans
de repetir-ne cap** (comprovat amb 40 llavors per a cada mida: cap fallada).
Amb 16 jugadors i 15 jornades (el màxim d'abans) tardava ~0,3 s; ara amb 16 jugadors en són com a molt 10.

### Puntuació i classificació

Cada partida és un enfrontament contra cada rival de la taula, com en una lliga
d'escacs: **1 punt per cada jugador que acaba per sota teu** (per punts de la
partida), ½ si empateu. A una taula de quatre, guanyar dona 3 punts; quedar
segon, 2. La classificació (`standings`) es decideix per **tres valors**, tots a
la vista a la taula (Pts, V, Dif):

1. punts de lliga;
2. **victòries** (primer de la taula);
3. **diferència**: la suma dels punts de les partides;
4. si encara hi ha empat, la força i el nom, perquè l'ordre sigui sempre el
   mateix.

A l'inici, la «i» de la cantonada de la targeta de la lliga ho explica al
jugador (`#lliga-info`, a tota l'amplada sota les tres targetes): els punts de
la partida (el guanyador suma les fitxes que els altres tenen a la mà; cada
perdedor resta les seves, el comodí a 30), els punts de lliga (1 per rival per
sota, ½ si empateu), l'ordre de la classificació (Pts, V, Dif) i que la quarta
part de dalt puja i la de baix baixa. És un botó a part de la targeta (un botó
no en pot dur cap altre a dins): tocar-la no obre la lliga.

Fins al 2026-11-17 hi havia els enfrontaments directes com a segon criteri i la
diferència abans que les victòries: un jugador amb menys victòries i pitjor
diferència podia quedar per davant, sense que la taula digués per què.

### Les partides entre rivals

Les altres taules de cada jornada se simulen quan acabes la teva (amb una llavor
de la temporada i la jornada: recarregar no torna a tirar els daus). El model es
va **mesurar fent jugar el motor mateix**: 200 partides per cel·la, taules de 3
i 4 amb forces separades 120 punts al voltant de 800, 1000, 1200, 1400 i 1600.

**Qui guanya**: Plackett–Luce sobre 10^(k·força/400). El pendent k, ajustat per
màxima versemblança a cada nivell, no és constant: als nivells baixos i mitjans
la diferència de força pesa molt més del que diria l'Elo, i entre experts gairebé
gens.

| força mitjana | 800 | 1000 | 1200 | 1400 | 1600 |
|---|---|---|---|---|---|
| k (taules de 3 / de 4) | 1,2 / 0,6 | 4,1 / 2,8 | 3,4 / 2,6 | 1,6 / 2,0 | 0,1 / 0,7 |
| k que es fa servir | 0,9 | 3,4 | 3,0 | 1,8 | 0,5 |

**Punts a la mà dels perdedors** (mitjana, del millor perdedor al pitjor):

| taula | 800 | 1000 | 1200 | 1400 | 1600 |
|---|---|---|---|---|---|
| de 3 | 122 · 157 | 94 · 120 | 41 · 57 | 26 · 49 | 18 · 40 |
| de 4 | 105 · 125 · 154 | 75 · 94 · 119 | 39 · 51 · 69 | 21 · 38 · 65 | 13 · 29 · 76 |

Cada perdedor treu la mitjana de la seva posició multiplicada per un factor a
l'atzar entre 0,55 i 1,45 (ordenats perquè qui queda més avall en tingui més), i
el guanyador s'emporta la suma: el marcador de cada taula suma zero, com una
partida de debò. Entre forces es fa interpolació lineal.

### Entre jornades: un minut de relax

Com a les lligues d'escacs d'El Tauler a 30 s, 1 i 2 minuts, en acabar una
jornada no surt el resum llarg sinó una pantalla amb poc text
(`LeagueInterlude.tsx`):

- el resultat en curt («2n de 4 · +2 punts · −31»), verd si guanyes i vermell
  si quedes últim;
- el **marcador de la teva taula** (`LeagueScoreboard`, `tableScoreboard`), a
  la vista sense haver de lliscar, com al repte: qui ha guanyat (👑) i els
  punts de la partida de cadascú, del primer a l'últim; a partir de la segona
  jornada, també l'**acumulat** de la temporada (el total de punts de partida,
  la «Dif» de la classificació) i, sempre, els punts de lliga i la posició. Així
  es pot jugar amb tàctica. L'última jornada el porta al resum de sempre;
- la **jornada que toca, gran i en un requadre** («JORNADA 3/7»);
- «comença en» i el **compte enrere de 60 a 0** (abans, 30; el repte continua amb 30);
- un **carrusel de dues pàgines** (`Carousel`, el mateix que el del repte), que
  es passa fent lliscar el dit o tocant els **punts** de sota. La primera és la
  principal i és la de sempre: la teva posició a la classificació **cara a
  cara** amb la dels rivals de la jornada següent (posició, punts i força). La
  segona és **la lliga** (la classificació en curt, els de dalt i els del teu
  voltant, amb les zones d'ascens i de descens, i la tàctica: on ets respecte
  de les zones i a quants punts, quantes jornades i punts queden en joc i com
  puntua una taula, `leagueInsights`). Fins al 2026-11-17 n'hi havia una
  tercera amb la teva partida en barres, que ara és el marcador de dalt. El
  carrusel agafa l'alçada de la pàgina que es veu;
- la **música composta** en aquell moment (§4), amb el seu nom («Sona: Rumba de
  la classificació · la menor · flauta») i «Silencia».

A zero comença sola la jornada següent; «Juga ara» no espera; «Classificació» i
«Inici» aturen el compte. El compte enrere **només corre amb l'app a la
vista**: amb la pestanya amagada es queda quiet, i la música també. L'última
jornada acaba amb el resum de sempre i el final de la temporada. El
compositor es baixa (a part, 16 kB comprimits) mentre es juga la jornada, de
manera que la música és a punt quan s'acaba.

### Final de temporada

En acabar l'última jornada la temporada es tanca **de seguida** (`closeSeason`):
el palmarès (30 temporades) apunta la posició, els punts, la diferència i si es
puja, es baixa o es continua, i el graó es mou. La pantalla ensenya la posició
gran (or, plata, bronze; vermell si baixes), on jugaràs la temporada següent i
la classificació final, amb la configuració per començar-la.

Una temporada es pot **abandonar**: no compta per a res (ni puja ni baixa).

### Campió del món

Guanyar la **Lliga Mundial, Divisió A** (acabar 1r al graó més alt) és el títol
màxim: el joc el celebra i et fa un diploma.

- **Celebració**: en acabar la temporada s'obre sola, un sol cop per títol, una
  finestra a pantalla completa amb confeti, el trofeu i el títol «Millor
  jugador del món». Amb moviment reduït al sistema no hi ha confeti. Es pot
  tornar a veure des de la revisió de temporada o des del palmarès.
- **Diploma**: una imatge PNG (A4 apaïsat) amb el nom del jugador, la lliga, els
  punts i les victòries, la data i un número de sèrie. Es descarrega des de la
  celebració.
- **WhatsApp**: «Comparteix per WhatsApp» obre el menú de compartir del mòbil
  amb el diploma i un missatge, o, a l'ordinador, WhatsApp amb el missatge i el
  diploma descarregat per adjuntar-lo.

### Desat

`remigi:lliga` = `{ career, season }`, validat en carregar: una temporada que no
quadra es descarta i es conserva la trajectòria; una trajectòria que no quadra
torna a començar. Cada jornada té sessió (`llavor#jornada`) i només es
comptabilitza la que toca.

## 4. Música infinita

És el sistema d'El Tauler (`radioambient.js`, LLIGA.md §8 de
`segueix/eltauler`), copiat a `apps/web/src/musica/radioambient.js` com a mòdul
ES i carregat a demanda. Cada vegada que cal música, l'app **compon una peça
nova**: tria un dels cinc estils actius, diferent de l'anterior, i amb una
llavor en surten la tonalitat, el tempo, la forma, la progressió d'acords, la
melodia, el solista i la variant d'acompanyament. La sintetitza al dispositiu
amb Web Audio: un bucle de 32 s (64 s al minut de relax de la lliga) que sona
fins que s'atura. **No se'n repeteix cap**: es recorden les empremtes de les 200
darreres (`remigi:musica-vistes`), i també es tenen en compte les que ja han
sonat a la lliga d'escacs d'El Tauler (`eltauler_league_jingle_seen`, només es
llegeix).

**Estils actius:** tres d'ska i dos d'El Tauler.

| Estil (`id`) | Nom | Com sona |
|---|---|---|
| `ska` | Ska de la jugada | 136–158 ppm; guitarra a contratemps amb piano, orgue o doble cop; baix caminant; bombo a l'1 i el 3, caixa al 2 i el 4; trompeta, saxo, trombó o melòdica, amb el trombó una octava per sota |
| `rocksteady` | Rocksteady del descans | 90–103 ppm; «one drop» (bombo i cop de vora al 3); guitarra al 2 i el 4; orgue «bubble» o sostingut; baix rodó; trombó, saxo, orgue o melòdica |
| `dostons` | Dos tons de la lliga | 162–182 ppm, sobretot en menor; guitarra a tots els contratemps, orgue a cops, baix a corxeres, bombo a cada temps; saxo, trompeta o orgue |
| `galop` | Tic-tac del rellotge | El d'El Tauler |
| `himne` | Himne de la lliga | El d'El Tauler |

**Batucada (estils d'ska).**
- Cada peça tria de dos a quatre instruments: surdo, repinique, tamborim,
  agogô, xocalho o caixa. El surdo hi és tres de cada quatre vegades.
- Cada instrument hi toca un dels seus ritmes (`BATUCADA`) i el surdo té una
  afinació pròpia. Amb el mateix estil, cada peça sona amb percussions
  diferents.
- La B i la C hi sumen un instrument més.
- La intro entra instrument a instrument i, a vegades, només amb batucada,
  sense bateria. La pausa del solista pot ser un «break» de batucada.
- El crescendo porta la crida del repinique.
- Quatre de cada deu peces porten xiulet (apito) a l'entrada de la B i de la
  pausa.
- El títol diu els instruments («… · surdo, tamborim i agogô»).
- Està ajustada perquè la música (vents, guitarra, baix) en conservi uns
  85 %.

**Retirats:** Passeig de jornada (`fanfarria`), Rumba de la classificació
(`rumba`) i Groove de la jugada (`funk`) s'allunyaven de l'ska. Ja no se'n
componen de nous (`RETIRED_JINGLES`), però les peces desades al registre
continuen sonant igual.

**Generador d'estructures (versió 2).** Les peces noves porten `v: 2` a la
recepta (`composeStructured`):
- Cada llavor tria una **forma**: cançó (AABA), rondó (ABAC…), estrofa i
  tornada, binària (AA′BB′), tema i variacions o amb pont (ABABCBB).
- Les seccions són de quatre compassos. Els compassos que sobren fan una
  **introducció** només de ritme, i l'últim compàs és la dominant que torna a
  començar.
- Cada lletra té la seva progressió, generada amb funcions tonals (tònica →
  subdominant → dominant), amb dominants secundàries (V/V, I7) i el ♭VII.
  L'ska barreja aquestes progressions amb les típiques de l'estil (I–IV–V–IV,
  I–V…).
- Una secció que **torna és la mateixa música**. Una **prima** (A′) en canvia
  la segona meitat dels acords i recompon la melodia amb el mateix ritme i
  contorn; a les variacions, amb els mateixos acords i un ritme nou.
- Algunes seccions porten un **altre solista** (B, C), una **pausa** del
  solista, un **crescendo** amb redoble cap a l'última secció o una
  **modulació** (la C).
- El títol hi afegeix la forma («Ska de la jugada · fa major · trompeta ·
  rondó»).

Les receptes sense `v` (les d'abans) es componen amb la versió 1 i donen
exactament la mateixa peça. Una prova ho comprova amb empremtes desades.

**Si es torna a copiar `radioambient.js` d'El Tauler**, cal conservar els
canvis propis de Remigi:
- `opts.seconds` i `opts.v`;
- `composeStructured` i les seves taules;
- els estils `ska`, `rocksteady` i `dostons`, amb `skaScore`, `rocksteadyScore`
  i `dostonsScore`;
- els instruments `brass`, `organ`, `snare` i `hat`, i els de batucada
  (`surdo`, `skin`, `shaker`, `whistle`), també a `INSTRUMENTS`;
- `BATUCADA`, `pickBatucada` i `batucada`;
- els solistes nous;
- `RETIRED_JINGLES`;
- la clau de la memòria cau del reproductor, amb la versió i la durada.

**Música infinita** (Configuració › So, `MusicScreen.tsx`; abans «Música composta») és el registre, com el
d'El Tauler: de cada peça només es desa la recepta (estil, llavor i, si en té,
durada i versió), així que
es poden tornar a **escoltar** en bucle, marcar com a **preferides** o **baixar
en MP3** (quatre voltes, uns 2 minuts, amb lamejs de cdnjs carregat només el
primer cop; mono, 22.050 Hz, 64 kbps). Les 5 darreres a la vista, les
preferides i l'arxiu per dies; se'n guarden 200 i fins a 100 preferides
(`remigi:musica-registre`). També s'hi pot compondre'n una de nova, apagar la
música entre jornades o canviar-ne el volum (`remigi:musica`).

## 5. Límits

- El model de les partides simulades surt de partides entre bots, no de
  persones; la força relativa entre nivells del motor és més abrupta que
  l'Elo (vegeu `AGENT.md`, «Un esglaó entre Avançat i Expert»).
- Al primer graó, la meitat dels rivals queden encabits a 800 (el mínim del
  motor): la lliga local és Novell de debò .
- La col·locació és tan bona com el teu nivell del joc lliure: amb poques
  partides (o la calibració a mig fer), pot quedar curta o llarga; l'escala ho
  corregeix en una o dues temporades.
- Les llistes de municipis de fora de Catalunya són de la Viquipèdia (novembre
  de 2026). A la Catalunya Nord només hi ha els de parla catalana: la Fenolleda
  (occitana) treu els rivals de la comarcal de tota la Catalunya Nord.
- Les dades de localitats i noms són còpies: no se sincronitzen soles amb El
  Tauler.
- Abandonar una temporada permet fugir d'un descens. És deliberat (no es vol
  obligar a acabar una temporada que no ve de gust), però queda apuntat.

## 6. Proves

- Unitat: `lliga/league.test.ts` (escala, noms, configuració, rivals, calendari,
  simulació, classificació, tancament i desat), `repte/challenge.test.ts`,
  `state/freePlay.test.ts`, `ui/format.test.ts` i les inicials de
  `game/bots.test.ts`.
- Unitat (música): `musica/musica.test.ts` (cada peça és nova i d'estil
  diferent, no repeteix les d'El Tauler ni hi escriu, la recepta torna a donar
  la mateixa peça, síntesi de 32 s, registre i preferides, nom de l'MP3;
  versió 1 idèntica per empremtes, estils retirats que no surten, formes i
  compassos de la versió 2, seccions que tornen iguals, síntesi per trossos
  dels estils d'ska, batucada diferent a cada tema, versió al registre).
- Navegador: `e2e/modes.spec.ts` (les tres opcions de costat també al mòbil,
  el joc lliure que recorda 3 Experts després de recarregar sense partida, la
  tornada a l'inici i represa, un repte de 3 partides amb el total i sense
  moure l'habilitat, la localitat d'El Tauler i els noms de les lligues, i una
  temporada sencera de 3 jornades amb la pantalla de relax —«Classificació»
  atura el compte i «Juga ara» no espera— fins a començar la següent; i, amb el
  rellotge del navegador simulat, que el compte no corre amb l'app amagada,
  que a zero comença sola la jornada amb els rivals anunciats, que la música
  composta sona i queda al registre, i que «Silencia» es recorda).
- La baixada en MP3 s'ha comprovat amb el lamejs real des de Node: un fitxer
  MPEG layer III vàlid de 64 kbps i 22,05 kHz.
