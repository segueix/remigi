# RemiCrack: el mes nou (guia per a l'agent del dia 9)

Cada **dia 9 del mes M**, un agent prepara tot el que estrena RemiCrack el
**mes M+1** (de l'1 al darrer dia) i ho deixa fusionat abans del dia 1. Aquesta
guia diu què cal crear, on, amb quins paràmetres i com es comprova. El model
és el que es va fer per al **gener del 2027** (secció «Exemple: gener del 2027»).

Tot és en català i reproduïble (cap `Math.random` als generadors). Totes les
noves peces entren **per data**: el mes nou no ha de canviar res abans del dia 1
ni en cap partida ja començada (les partides desades es queden amb el que
tenien).

## Direcció artística dels mapes

Abans de dissenyar el mes nou, obre [la guia visual i les làmines de referència](mapes/README.md). Completa la seva llista mensual. Inclou una millora gràfica compartida, una animació ambiental accessible, la revisió d’un capítol antic i una comparació abans i després. Mantén el mínim de nou peces del rebost i tres variants per peça.

## Criteris de disseny: creatiu, coherent i addictiu

Cada mes ha de fer ganes de tornar-hi l'endemà. Abans d'escriure codi, pensa
el mes com un tot (una idea, uns colors, una història) i després fes-ne les
peces:

- **Sigues creatiu.** No copiïs el mes anterior canviant-hi els noms: cada
  element nou ha de tenir una mecànica pròpia que es reconegui al primer cop
  d'ull i que canviï com es juga (no només un dibuix nou per a un efecte que
  ja existeix). Busca sorpreses petites: un efecte que encadena, un premi
  inesperat, un obstacle amb personalitat (el ninot que tira boles de neu).
- **Visualment coherent.** Tot el mes comparteix una paleta i un to: el clima,
  els elements de temporada, les festes, les terres i les decoracions han
  d'encaixar entre ells i amb l'estètica del joc (SVG nets, colors saturats
  però no estridents, llegibles a la mida d'una casella i de nit; al mapa,
  l'estil 3D de joguina: vegeu «L'estil 3D del mapa»). Les fitxes de l'1 al
  3 porten tres tons del seu color (1 molt clar, 2 clar, 3 el color ple; el
  negre fa gris clar, gris i negre, d'un to càlid que no s'assembla al bloc;
  l'1 i el 2 porten un marc a dins del color ple, perquè no quedin pàl·lids),
  perquè les escales i els trios es vegin d'un cop d'ull: una fitxa o un
  color nou ha de seguir aquests tons (`styles.css`, `[data-n]`). Els dibuixos
  d'una mateixa família (festes, obstacles, ajudes) segueixen el mateix estil
  i la mateixa mida dins de la casella (viewBox de 24).
- **Addictiu.** Recompensa sovint i de manera visible: rètols amb punts,
  esclats, sons curts, la peça gran del mes que fa esclatar el tauler. Dosifica
  les novetats (no tot el primer dia: `MONTHLY_FROM_LEVEL`, el clima al nivell
  2 i al 5, les festes un sol nivell al dia) perquè cada dia hi hagi alguna
  cosa per descobrir. Els reptes nous han de ser assolibles: si un obstacle
  fa més difícil el nivell, que el recalibratge ho pugui compensar (factor
  del bessó a `TWIN`).
- **Una progressió lògica entre terrenys.** D'un capítol al següent, el camí
  passa a una terra **veïna** (`LAND_NEIGHBOURS` a `capitols.ts`: del prat al
  bosc, del bosc als cims, dels cims al Pirineu, del Pirineu… cap avall al
  bosc; del poble al mar, del mar a les illes i al delta) o es queda a la
  mateixa. Si la història ha de fer un salt (de la taula al Pirineu), el
  conte del capítol l'explica (una ventada, un estel, un vaixell) i el salt
  s'afegeix a `STORY_JUMPS` amb la frase que el justifica. Una terra nova s'ha
  d'afegir a `LAND_EDGES` amb les veïnes que tingui sentit (on toca al mapa
  real). El mode automàtic ja tria terres veïnes sempre que pot.
  `progressio.test.ts` ho comprova.
- **El fil de la història.** Els 10 capítols del mes són un viatge: on
  comencen ha de ser a prop d'on va acabar el mes anterior, i on acaben ha de
  preparar el mes següent i les seves festes.

## L'estil 3D del mapa (obligatori des del desembre del 2026)

Tots els objectes del mapa (els de les terres, els kits, els de Nadal i les
escenes fetes a mà) es dibuixen en **3D d'estil joguina**. Les peces són a
`remicrack/decorat.ts` (`D` i `E`), i `cami.ts` i `escenes.ts` les fan servir.
Les regles:

- **Respecta els objectes que ja hi ha.** Cada terra, kit i escena conserva
  els seus objectes (arbres, roques, cases, barques, flamencs, fars…): no se
  substitueixen per fitxes i arbustos. El que canvia és com es dibuixen, en
  3D. Si un mes porta una terra o una escena nova, té els seus objectes
  propis (variats, que expliquin el lloc), dibuixats en 3D; no s'omple amb
  fitxes i arbustos per defecte. Les fitxes i els daus, on toquen (el kit
  `capsa`, la taula, les escenes del joc), van **intercalats amb arbustos**
  perquè no quedin com un tauler buit.
- **L'aspecte de joguina**: un contorn gruixut fosc (`O`, `#2b2340`) que
  envolta tota la peça (primer totes les formes amb el traç gruixut, després
  els colors), formes arrodonides i colors saturats amb **llum de dalt a
  l'esquerra**: la cara il·luminada, més clara; la de l'ombra, més fosca;
  una lluentor blanca a les boles. A sota, una ombra suau desplaçada avall a
  la dreta.
- **La perspectiva**: la mateixa per a tot (`K` per al terra i `KZ` per a les
  alçades). Fes servir els ajudants: `bloc` (capses, parets, daus), `extr` i
  `llosa` (peces amb gruix), `cil`, `con`, `cupula`, `casa` (parets i
  teulada, i torna on és la finestra per encendre-la de nit), `parasol`,
  `dau`, `fitxa`, `fitxaDreta`, `boles`, `traç`, `illeta`. No dibuixis
  objectes plans vistos des de dalt.
- **Les fitxes**: el cantó d'un sol color (el del color de la fitxa) i el
  número només a la cara de dalt. **Els daus**: cubs amb tres cares
  visibles, els punts a cada cara i les cares oposades que sumen 7.
- **Menys objectes, més grans i separats.** Els objectes a l'atzar es fan més
  grans (`PROP_SCALE`) i se'n posen menys (`PROP_DENSITY`), més separats entre
  ells (`PROP_GAP`) i del camí (`PROP_PATH_GAP`). A les escenes, els llocs
  importants es fan grans amb `k.big(dibuix, x, y, escala)`.
- **De nit**: els llums (`glow`) a les finestres, fanals i fars; `bigger` i
  `k.big` també mouen i fan més grans els llums.
- **Cap element no en trepitja cap altre (molt important).** Ni dos objectes
  entre ells (tampoc dos llacs), ni un objecte amb el camí o un nivell, ni un
  objecte damunt d'un riu, una riera, una colada o un canal, ni amb les peces
  de l'escena. `chapterMap` mesura cada dibuix (la caixa que ocupa, amb
  `silueta.ts`) i només el posa si no toca res; els rius i les bandes amples
  del terra (camins amb traç de 20 o més i sense farcit) es guarden sols. A
  les escenes, cada peça va amb `c.put(…)` (les principals: es posen sempre i
  la resta les evita; primer aquestes) o amb `c.maybe(…)` (les de decoració:
  arbres, flamencs, canyís, trineus… només hi van si no toquen res). Les
  peces que van a sobre d'una altra a propòsit (un pi a dalt d'una illeta) es
  mesuren juntes en un sol `put`. Els llums (`class="llum"`) i els raigs de
  llum (`data-llum`) no compten. `mapa-espai.test.ts` ho comprova a tots els
  capítols, de Nadal i sense: si falla, es mou o s'aparta la peça, no es
  treu la prova.
- **Els llacs, els estanys i les basses mai no són rodons, quadrats ni
  rectangles exactes**: sempre una forma una mica irregular (`blob` i la
  conca de `decorat.ts`: la riba, la paret de dins i l'aigua amb la mateixa
  forma irregular). I sempre separats entre ells i de la resta.
- **Una peça nova** es fa a `decorat.ts` amb els mateixos ajudants i la
  mateixa signatura que les altres (`(x, y, R, variant)` per als objectes a
  l'atzar). Es comprova a les captures, de prop (la franja del mòbil) i de
  lluny, de dia, de nit i amb Nadal.

## El rebost de peces: cada mes, més varietat (obligatori)

Els mapes no poden ser monòtons: no es poden fer sempre amb les mateixes
peces. Per això hi ha **el rebost** (`remicrack/rebost.ts`, `REBOST`): un
catàleg de peces 3D que **creix cada mes** i que fan servir tots els mapes
dels mesos que vénen. Cada peça nova multiplica les combinacions possibles,
de manera que la capacitat de fer mapes diferents creix molt més de pressa
que el nombre de peces:

- **Peces noves cada mes**: com a mínim `PECES_PER_MES` (9) peces noves amb
  `des` = el mes nou, i **mai menys que el mes anterior** (si un mes en fa 12,
  el següent n'ha de fer 12 o més). Una peça que ja existia i que només
  s'afegeix a una altra terra va amb `reus: true` i no compta com a nova.
- **Cada peça, almenys tres variants ben diferents** (colors, mides,
  quantitats, càrregues, detalls), que tria `R`. Les variants multipliquen les
  peces: 10 peces amb 4 variants són 40 dibuixos diferents.
- **Les parelles**: `cami.ts` ajunta de tant en tant (`GROUP_P`) dues peces de
  la terra, una de gran i una de petita al costat, sense tocar-se. Amb N peces
  hi ha N × N parelles possibles (amb les variants, encara més): cada peça
  nova en fa créixer el nombre per a totes les altres.
- **On encaixen** (`terres`): una peça surt als capítols que treuen objectes
  d'alguna d'aquestes terres. Ha de tenir sentit on surt (res de bancs
  damunt del mar ni de crancs sense platja). Les peces noves d'un mes han
  d'encaixar en alguna terra dels capítols d'aquell mes, i en altres terres
  si hi lliguen.
- **Sense repeticions**: les peces surten d'una «bossa» (`bossa` a
  `cami.ts`): cap no es repeteix fins que han sortit totes. La decoració de
  la història pesa menys si té poques peces (`KIT_SHARE_PER_PIECE`): un kit
  nou n'ha de tenir 6 o més.
- **Per data, al dia**: al mapa del joc, tots els capítols (també els
  primers) fan servir les peces fins al mes d'avui (`mesDeLaData`) i cap
  d'un mes que encara no ha començat. Les estrenades aquell mes surten més
  sovint (`NEW_SHARE`), perquè qui comença a jugar també vegi les novetats de
  cada actualització. Les selfies de l'àlbum fan servir la il·lustració del capítol. Si encara falta, es compon amb el mapa del mes del capítol i l'avatar. Consulta «Àlbum de postals» a `docs/REMICRACK.md` per afegir el WebP.
- **Es comprova** amb `mapa-varietat.test.ts`: les peces noves de cada mes,
  el mínim i el «mai menys» de cada mes, les tres variants, el contorn de
  joguina i la mida; que surten als mapes del seu mes; que cap peça no passa
  del 12 % dels objectes d'un capítol i que n'hi ha 10 o més de diferents;
  i que les decoracions de les escenes hi caben (vegeu la secció de sota).
  La galeria (`galeria.test.ts`, vegeu «Captures») mostra cada peça del
  rebost en sis variants: mira-les de prop abans de fer el PR.

**Les decoracions de les escenes no es perden.** Si una decoració (`c.maybe`)
toca alguna cosa, `chapterMap` la prova de moure una mica (`NUDGES`) abans de
deixar-la. Si tot i així no hi cap, es compta (`sceneLost`), i
`mapa-varietat.test.ts` falla si un capítol en perd més de 2 (o més del 5 %).
Llavors no s'abaixa el límit: es recol·loca la decoració a l'escena (com els
rais del capítol 16 o els flamencs del 18, el desembre del 2026).

## Un sistema orgànic: cada execució, una mica millor

Aquesta tasca no és una plantilla que es repeteix: és un sistema **orgànic**
que ha de **millorar a cada execució**. Cada mes, el RemiCrack ha de quedar
millor que el mes anterior, i aquesta guia també.

- **Millors opcions.** Abans de fer el que va fer el mes passat, pregunta't si
  hi ha una manera millor: una mecànica més clara, un element més divertit, una
  prova més útil, un pas del procés més segur. Si la trobes, fes-la servir i
  explica-la.
- **Un mapa millor, amb menys elements però més detall.** Menys objectes
  repartits i més cura en els que hi ha: siluetes més riques, llum, ombres,
  textures, petites animacions i detalls que expliquin el conte. Una escena
  amb tres coses ben dibuixades és millor que una amb vint de genèriques. Si
  una escena d'un mes anterior es pot millorar sense canviar-ne el sentit,
  millora-la.
- **El disseny del mapa millora a cada execució (obligatori).** Cada mes:
  - **el paisatge**: millora el disseny d'almenys una terra o una escena (el
    terra, el relleu, els rius, les costes, com es lliguen els capítols) i,
    si cal, les **textures** (herba, sorra, neu, aigua, pedra, fusta): més
    riques, amb més matís i més llum, però lleugeres;
  - **una peça 3D**: millora una peça existent (`decorat.ts` o el rebost) o
    fes-ne una de més elaborada que la substitueixi;
  - **el llistó**: compara les captures dels capítols nous amb les dels
    **capítols de referència, el 13 i el 17** (els més treballats, a
    `galeria.test.ts`). Un capítol nou no pot quedar per sota: si queda més
    pla, més buit o més repetitiu, es millora abans del PR;
  - **abans i després**: captures del que s'ha millorat, i una línia al
    registre.
- **Que l'app sembli viva.** Coses que es mouen, que reaccionen al jugador,
  a l'hora i a la data: animacions suaus, sorpreses petites, sons, canvis de
  llum. Sempre lleugeres (mode lleuger, moviment reduït) i sense fer el joc més
  lent.
- **Efectes visuals i sonors, cada cop més moderns.** A cada execució, revisa
  i millora almenys un efecte visual (esclats, raigs, partícules, transicions,
  rètols, la celebració de les estrelles) i un de sonor (`so.ts`: el timbre,
  les capes, la reverberació, que els sons d'una mateixa família lliguin i que
  no cansin a la desena vegada). L'objectiu és que el joc es vagi
  modernitzant: més polit, més fluid i amb més sensació de qualitat, però
  coherent amb l'estil del joc. Sempre lleuger: respecta el mode lleuger, el
  moviment reduït i el volum, i no allarguis les animacions que fan esperar
  el jugador. Fes captures (i, si cal, un vídeo curt) d'abans i després, i
  apunta al registre què has canviat.
- **Que vagi millorant.** Si mentre treballes veus alguna cosa del joc que
  podria anar millor (un error, una pantalla confusa, una prova fràgil, un pas
  lent), arregla-la si és petita i segura. Si no, deixa-la apuntada.
- **Tota millora queda documentada aquí.** Al final de cada execució, afegeix
  al «Registre de millores» (al final d'aquesta guia) què s'ha millorat, què
  s'ha après i què queda per a la propera vegada. Si una millora canvia el
  procés, actualitza també la secció que toqui d'aquesta guia (no només el
  registre). L'execució següent ha de començar llegint el registre i
  aprofitant-ne els aprenentatges i les tasques pendents.

## Llista de comprovació (el que s'ha de crear cada mes)

| # | Què | Quants | On |
|---|---|---|---|
| 1 | Formes geomètriques noves | 2 | `remicrack/nivells.ts` (`SHAPES`, `SHAPE_ORDER`, `SHAPE_RELEASES`, `GENERATOR_VERSION`) |
| 2 | Clima del mes | 1–2 elements | `remicrack/elements.ts` (`WEATHER_CALENDAR`; si cal, un element de clima nou) |
| 3 | Elements de temporada del mes (gran i comú) | 2 | `elements.ts` (`SEASON_CALENDAR`) |
| 4 | Elements nous del mes (després, a l'aleatori) | 2 | `elements.ts` (`ELEMENTS`, `MONTHLY_ELEMENTS`), motor a `remicrack.ts` |
| 5 | Festes del mes (fins al dia 10 del mes següent) | totes les del calendari | `remicrack/festes.ts` (`FESTES`) i `FESTA_ART` a `screens/RemiCrackPeces.tsx` |
| 6 | Capítols de la història | 10 (un mes = 30 dies × 5 nivells = 150 nivells) | `remicrack/capitols.ts` (`STORY`) |
| 7 | Paisatges dels capítols | una escena feta a mà per capítol, i terres i decoracions noves, en 3D de joguina; una millora del paisatge (i de les textures, si cal) i d'una peça 3D existent | `remicrack/escenes.ts` (`SCENES`), `remicrack/cami.ts` (`ART`, `KITS`), `remicrack/decorat.ts` (peces 3D) i, si cal, `fons.ts` |
| 7b | Peces noves del rebost | 9 o més, i mai menys que el mes anterior, cadascuna amb 3 variants o més | `remicrack/rebost.ts` (`REBOST`, `des` = el mes nou) |
| 8 | Melodies de piano | 10 (una per capítol nou) | `remicrack/melodies.ts` (`STORY_TUNES`) |
| 9 | Proves, documentació, captures, PR i fusió | — | vegeu «Proves» i «Fusió» |

## Nivells difícils, Supercrack i taulers a l'atzar

Són **independents de la planificació mensual**: no cal crear-los ni
programar-los cada mes, perquè surten sols del número del nivell i de la
forma.

- **Ritme** (`rhythmOf`, `dificultat.ts`): els nivells difícils i de descans
  es reparteixen sols per número.
- **Supercrack** (`isSupercrack`, `nivells.ts`): un de cada cinc a partir del
  15. Porten fitxes de l'1 al 4, 5 o 6, a l'atzar (llavor fixa per nivell) fins
  al màxim de la mida del tauler. El camí ho marca amb la pastilla i la
  finestra del nivell ho diu.
- **Taulers a l'atzar** (els dos daus del camí, `randomBoardLevel`): quan el
  jugador ha fet tots els nivells oberts, en pot jugar d'un dels últims 45
  superats. No compten per al camí; cada 3 guanyats el mateix dia donen una
  ajuda (com a molt 2 al dia).

El que sí que ha de vigilar l'agent del mes:

- Una **forma nova** entra als Supercrack amb el màxim de la seva mida: compta
  les caselles. La prova «tots els taulers Supercrack es poden jugar» de
  `nivells.test.ts` (nivells 15–315, amb la versió nova del generador) ha de
  passar: fitxes dins del rang i alguna jugada. El factor de punts per mida
  (`numbersFactor`) ja el mesura el recalibratge amb formes de referència de
  cada mida; no cal tocar-lo.
- Un **element nou** que depengui del valor de les fitxes (sumes, escales,
  números concrets) ha de funcionar amb fitxes de fins al 6, no només de l'1 al
  3. Prova'l en un nivell Supercrack (per exemple, el 20 o el 25) a més d'un de
  normal.
- Una **festa** o un **element de temporada** que caigui en un Supercrack
  conviu amb el rang ampli: no ha de suposar fitxes de l'1 al 3.

## 1. Dues formes noves

- Afegeix-les a `SHAPES` (al final, després de les del mes anterior) amb
  `since: N`, on N és `GENERATOR_VERSION` + 1, i a `SHAPE_ORDER` (al final).
- Puja `GENERATOR_VERSION` a N i afegeix a `SHAPE_RELEASES`
  `{ version: N, from: 'AAAA-MM-01', month: 'mes de l’any' }`.
  `generatorVersionAt(data)` tria la versió per data: abans de l'1 del mes, la
  d'abans.
- Format: 8 files de 8 caràcters, `#` casella activa, `.` buida; `numbers: 3`
  (fitxes de l'1 al 3), com totes. Als nivells Supercrack en porta més segons
  el nombre de caselles (`boardSizeOf`): menys de 46, fins a l'1–4; de 46 a 55,
  fins a l'1–5; 56 o més, fins a l'1–6. Compta-les i mira que la mida tingui
  sentit (vegeu «Nivells difícils, Supercrack i taulers a l'atzar»).
- Ha de ser **vàlida** (`validMask`): connectada, prou gran, cada casella
  dins d'un tram de 3 o més en files i en columnes. Ha de ser una silueta que
  no existeixi encara (tampoc en mirall ni capgirada) i que es reconegui: el
  nom, en català i amb article («La corona», «La campana»).
- Idees per als mesos: el cor (febrer), la papallona, el paraigua (abril), la
  flor, el sol, la barca, la petxina, la fulla, el bolet, la castanya, l'avet…
- Els nivells 1–18 i les versions anteriors **no canvien** (prova a
  `nivells.test.ts`, la de `generatorVersionAt` i `shapesFor`; afegeix-hi la
  versió nova). Les voltes del mode aleatori passen a tenir 18 + 2·(mesos) formes.
- El factor de l'objectiu d'una forma nova és `NEW_FAMILY_FACTOR` (0,6,
  `dificultat.ts`) i el ritme d'objectius `NEW_FAMILY_RATE` fins que el
  recalibratge automàtic (en fusionar a `main`) la mesuri; no cal tocar res.

## 2. El clima del mes

- `WEATHER_CALENDAR` (`elements.ts`) ja té **tot l'any**: mes (0–11) → dos
  elements de clima que tapen part del tauler (`withCover`: el primer al
  nivell 2 i cada 5, el segon al 5 i cada 5). Desembre i gener, neu i glaç;
  febrer, glaç i boira; març i abril, bassals i boira; maig a agost, sorra i
  bassals; setembre a novembre, fulles i boira/bassals. Les cobertes són a
  `COVER_HP` (`remicrack.ts`): `neu`, `bassal`, `boira`, `fulles` (1 cop) i
  `glac`, `sorra` (2 cops).
- Revisa el mes que crees: si hi escau un clima **nou** (vent, pluja,
  calamarsa, sol, tempesta, gebre…), crea'l i posa'l a la línia del mes. Una
  coberta nova: `COVER_HP` (cops), dibuix a `ObstacleView`
  (`RemiCrackPeces.tsx`), so a `so.ts`, desat (`OBSTACLES` a `desat.ts`),
  `ELEMENTS` i `TWIN`. Un clima amb mecànica pròpia (no una coberta):
  `ObstacleKind`, `applyHits`/`endOfMove` i proves.
- Propostes de mecànica: **vent** (la fila de dalt es desplaça una casella
  cada 3 moviments); **pluja** (cada 4 moviments cau un bassal); **arc de
  Sant Martí** (ajuda: canvia de color les fitxes veïnes); **pol·len**
  (s'escampa com la molsa, però floreix: +punts); **sol** (casella calenta:
  +50 punts per peça esborrada); **calamarsa**; **calor** (fitxes que es fonen
  si no es mouen en 5 moviments); **tempesta** (llamp cada 4 moviments);
  **gebre** (com el glaç, d'un cop).

## 3. Els elements de temporada (gran i comú)

`SEASON_CALENDAR` (`elements.ts`): una línia per mes amb `star` (l'element
gran: un per partida, un raig el desperta i esclata tot el tauler) i `bulb`
(el comú: surt en lloc dels daus i fa de qualsevol número del seu color, amb
un efecte en esborrar-se). Vegeu «Calendari de temporades» a
`docs/REMICRACK.md` («Per afegir un mes»). Fins que es recalibri, el factor de
l'objectiu és el del bessó (`TWIN`).

Ja hi ha desembre (bombeta i estrella), gener (llufa i tortell) i febrer
(confeti de Carnestoltes, que s'emporta les fitxes del seu color de les dues
diagonals, i el cor de Sant Valentí, que fa esclatar el tauler i hi deixa dues
fitxes ×2). Per a un mes nou: un `bulb` (`BulbKind`, efecte al bucle de
bombetes de `clearSet`) i un `star` (`StarKind`, efecte a `resolve`), amb
dibuix, so, desat, `TWIN` i proves (com `febrer.test.ts`). Idees: març, la
**papallona** (comú) i el **sol de primavera** (gran); abril, la **rosa de
Sant Jordi** i el **drac**; maig, la **flor**; juny, la **foguera de Sant
Joan**; juliol–agost, el **gelat** i el **castell de sorra**; setembre, el
**raïm** (verema); octubre, la **castanya** i la **carbassa**; novembre, el
**panellet** i el **bolet**.

## 4. Dos elements nous del mes

- Dos elements **nous** (que no existeixin): un **obstacle** i una **ajuda**
  (o un de casella / objectiu), lligats al mes. Al gener: el **ninot de neu**
  (obstacle que tira boles de neu) i la **pala de neu** (ajuda que treu un cop
  als obstacles de la seva fila i columna).
- A `ELEMENTS`: nom, grup, `start` (quants en començar), `spawn` si surt a les
  peces noves, el text de la presentació (`text`, `how`) i, al motor
  (`remicrack.ts`), l'efecte (`clearSet`, `applyHits`, `endOfMove`), els punts
  (`POINTS`) i el rètol del pas.
- A `MONTHLY_ELEMENTS`: `{ id, month: 'AAAA-MM' }`. `withMonthly`: **durant el
  seu mes**, cada nivell (des del 4, `MONTHLY_FROM_LEVEL`) en porta un, alternant;
  **després**, entren a l'aleatori (un de cada tres nivells, més o menys, en
  porta un del conjunt de tots els mesos anteriors).
- Afegeix-los també a: `desat.ts` (`SPECIALS`/`OBSTACLES` i validació dels
  camps nous), `so.ts` (`ELEMENT_SFX`), `RemiCrackPeces.tsx` (dibuix, nom,
  `SAMPLE`), la llista `TOTS` d'`e2e/remicrack.spec.ts`, i la taula
  d'elements de `docs/REMICRACK.md`.
- Idees: reixa (fitxa engabiada que no es mou fins que una combinació al
  costat obre la porta), bomba de rellotge, imant (atrau les fitxes del seu
  color), globus (puja en lloc de caure), cargol, barca, paraigua, clau
  anglesa, lupa, regadora, gerra de mel…

## 5. Les festes

- `FESTES` (`festes.ts`): les festes **des del dia 10 del mes M fins al dia 10
  del mes M+2** han d'estar totes (la del dia 9 n'afegeix un mes més). Cada
  una: `id`, `name`, la data (`{ md: 'MM-DD' }` fixa, o `{ pasqua: ±dies,
  days? }` mòbil, a partir de `easter(any)`), la peça (`piece`), el text, com
  funciona (`how`) i l'efecte (`campanades`, `creu`, `esclat`, `color`; si
  cal un efecte nou, a `clearSet`). Dibuix a `FESTA_ART`
  (`RemiCrackPeces.tsx`).
- **Només un nivell per dia**: el primer nivell nou que es comença aquell dia
  porta la fitxa de festa i el nom de la festa (`festaForLevel`, marca a
  `remigi:remicrack:festa`). Si aquell dia no es juga, no es guarda per a
  després. Si es torna a provar el mateix nivell el mateix dia, la torna a
  portar.
- Ja hi ha **les festes de tot l'any** (34: de Santa Llúcia a Sant Andreu,
  amb les mòbils de Pasqua: Dijous Gras, Carnestoltes, Cendra, Rams, Pasqua,
  Dilluns de Pasqua i Corpus). Cada mes, revisa les del mes nou: que el
  dibuix i el text encaixin amb la temporada, i afegeix-ne si en falta alguna
  de rellevant (p. ex. una festa major, Sant Medir, la Patum de Corpus, Sant
  Ponç, Sant Roc, les Santes de Mataró…). Si una mòbil cau el mateix dia que
  una de data fixa, passa la fixa (`mes.test.ts` ho té en compte).

## 6–8. Capítols, paisatges i melodies

- **Capítols**: 10 per mes a `STORY` (`capitols.ts`), després dels que hi
  ha. Cada un: `name`, `ground` (la terra), `props` (la primera és la
  terra), `themes` (`fons.ts`), `kit` (decoració pròpia) i `tale` (una frase
  de la història del Remi, que continua la del mes anterior i porta cap a les
  festes del mes). El mode automàtic comença després del darrer capítol de la
  història (no cal tocar-lo). Si un títol del catàleg `TITLES` encaixa millor
  amb una terra nova, se'l pot canviar de terra.
- **Progressió**: el primer capítol del mes ha de ser veí de l'últim del mes
  anterior (o un salt explicat a `STORY_JUMPS`), i cada capítol, veí de
  l'anterior (vegeu «Criteris de disseny»). Comprova-ho amb
  `npx vitest run src/remicrack/progressio.test.ts`.
- **Escenes fetes a mà** (el més important dels paisatges): cada capítol nou
  de la història té la seva escena a `SCENES` (`escenes.ts`), **dibuixada a mà
  per Claude** per a aquell capítol i el seu conte. No és una plantilla ni un
  repartiment a l'atzar: és una composició autèntica, pensada com un
  il·lustrador pensaria una pàgina d'un llibre de mapes. Es poden fer servir de
  referència les terres (`ART`), les peces 3D (`D`, `E` a `decorat.ts`) i les escenes dels
  capítols 11–20, però cada escena nova ha de ser un dibuix nou i coherent:
  - **Una idea central** que es reconegui d'un cop d'ull i expliqui el títol
    (el far a la punta del cap, el cràter amb les brases, la bassa dels
    flamencs), dibuixada gran i **a la franja del mig** (310–690, la que es
    veu al mòbil), amb `c.beside` perquè no tapi cap nivell.
  - **El relleu que ho lliga tot** (`ground`): un riu, una colada, una
    carena, una costa, un cable, un carrer… que travessi el capítol i
    connecti amb el de l'anterior i el del següent (la progressió entre
    terrenys també es veu al mapa: on acaba un capítol comença l'altre).
  - **Detalls que expliquen el conte** (el pantalà, la passera, la carrossa)
    i **llums** (`k.glow`) que de nit facin el capítol màgic.
  - **Coherència**: la paleta de la terra, l'estil 3D de joguina (vegeu
    «L'estil 3D del mapa»: les peces de `decorat.ts`, el mateix contorn i la
    mateixa llum), la mateixa escala que la resta del camí; res que sembli
    enganxat. Els llocs de l'escena (torres, cases, carrosses) es fan amb
    peces 3D, mai amb rectangles plans.
  - **Pocs objectes a l'atzar** (`props` ≤ 0,25): omplen, no manen; `keep`
    els aparta dels llocs dibuixats.
  - **Cap peça no en trepitja cap altra**: cada peça amb `c.put` o
    `c.maybe` (vegeu «L'estil 3D del mapa»), i els llacs, irregulars i
    separats.
  - Es comprova amb `escenes.test.ts` (cada capítol de la història en té;
    cap lloc `solid` no tapa cap nivell) i **mirant les captures**: el mapa
    sencer, la franja del mòbil i de nit. Si no queda bé, es redibuixa.
- **Terres i decoracions**: almenys una o dues **terres noves** per mes a `cami.ts`
  (`LandId`, `LAND_ORDER`, `ART`: colors de base, `ground` i `props`; `under`
  si els nivells van sobre alguna cosa; `pave` si el camí és empedrat) i
  **decoracions** (`KITS`, amb `KitId` i `KIT_IDS` a `capitols.ts`). Les
  peces de dibuix, a `D` o `E` de `decorat.ts`, en 3D de joguina. Ha de ser atractiu: colors propis,
  textura de terra (corbes, feixes, ones…), objectes que es reconeguin des de
  dalt, llums (`glow`) que s'encenen de nit, i provar-ho als mapes (vegeu
  «Captures»). Al desembre tot surt nevat; l'aigua (`illes`, `mar`) es glaça.
  Terres que ja hi ha: prat, taula, illes, bosc, poble, desert, cims, vinya,
  pirineu, volca, mar, delta, ametllers. Idees: camps de flors (primavera), platja, ciutat de nit, tardor (fulles taronja), castanyers, riu amb
  ponts, coves, pantà, salines.
- **Melodies**: 10 a `STORY_TUNES` (`melodies.ts`), una per capítol nou, en
  l'ordre de `STORY`: 8 compassos, to (`key`, MIDI de la tònica, entre 57 i 70),
  `mode` (`major`, `menor`, `harmonica`, `doria`), compàs de 3 o 4, tempo
  (84–152), acompanyament (`vals`, `passeig`, `arpegi`), 8 acords en xifres
  romanes i la melodia en graus (vegeu la notació a dalt de `melodies.ts`).
  Cada compàs ha de sumar els temps del compàs i l'últim acabar a la tònica.
  El caràcter, lligat al títol (neu: menor i trineu; volcans: menor
  harmònica; festa: galop o marxa…). Els títols del mode automàtic ja en
  generen una sola.

## Proves

- `npx tsc --noEmit -p .` i `npx vitest run` (a `apps/web`): han de passar
  totes. Afegeix proves noves a `src/remicrack/mes.test.ts` (o un fitxer
  `mes-AAAA-MM.test.ts`): festes del mes (dates, també les mòbils de l'any
  vinent), elements nous (col·locació, efecte, desat), `withMonthly` (mes de
  l'estrena i després), clima (`weatherOf`), formes noves (`nivells.test.ts`),
  capítols (`capitols.test.ts`: la llargada de `STORY`, títols, kits i terres),
  melodies (`melodies.test.ts`: ja comprova la llargada i els compassos).
  `mapa-espai.test.ts` comprova que cap element del mapa no en trepitja cap
  altre i que els llacs són irregulars, a tots els capítols de `STORY` (els
  nous hi entren sols). `mapa-varietat.test.ts` comprova el rebost (les
  peces noves del mes, les variants) i que els mapes no es repeteixen ni
  perden les decoracions de les escenes. Si una d'aquestes proves falla, es
  canvia el mapa o les peces, mai la prova.
- `e2e/remicrack.spec.ts` (amb el servidor de Vite): `npx playwright test
  e2e/remicrack.spec.ts --trace off`. Afegeix els elements nous a `TOTS`.
- **Captures** (amb `page.clock.install` a una data del mes nou): el camí de
  cada capítol nou (de dia i de nit), la finestra del nivell amb una festa, el
  tauler amb els elements nous i les formes noves. Mira-les abans de fer el
  PR.
- **La galeria**: `GALERIA=/tmp/galeria npx vitest run
  src/remicrack/galeria.test.ts` (a `apps/web`) escriu `mapes.html` (els
  capítols de referència, 1, 2, 4, 6, 9, 13 i 17, al costat dels del mes nou, de dia i per
  Nadal) i `rebost.html` (cada peça del rebost en sis variants, les del mes
  nou primer). Fes-ne captures amb Playwright (de prop i de lluny) i compara
  els capítols nous amb els de referència.

## Documentació

- `docs/REMICRACK.md`: les seccions «Elements», «Calendari de temporades»,
  «Neu i glaç» (o la del clima), «Festes del dia», «Elements nous de cada mes»,
  «Capítols i història del Remi» (la taula), «Melodies dels capítols» i
  «Nivells i formes».
- `AGENT.md`: una secció per lliurament amb la llista de tasques ([x]), els
  criteris d'acceptació i els problemes trobats.
- Aquest fitxer: si canvia el procés, actualitza'l (i l'exemple del mes, al
  final, si el mes ha aportat alguna cosa nova al procés).

## El calendari: cada 15 dies

La tasca programada s’executa els dies 9 i 24 de cada mes a les 10:38 (hora de Barcelona). El dia 9 prepara tot el que el mes següent necessita l’1 del mes i els capítols de la primera quinzena (objectiu `10·k − 4`). El dia 24 prepara els capítols de la segona quinzena i les peces del rebost que faltin (objectiu `10·k + 1`). Les dates de tot l’any són a [CALENDARI-ACTUALITZACIONS.md](CALENDARI-ACTUALITZACIONS.md). Quan s’activi `QUINZENA_ACTIVA` (`quinzena.ts`), el primer capítol de cada quinzena (`10·(k−1)+1` i `10·(k−1)+6`) s’obre per a tothom des d’un portal al mapa: ha d’estar acabat i publicat abans de l’1 i del 16 de cada mes. Qui acaba els 15 taulers guanya ajudes i desbloqueja les formes de tauler (`SHAPE_RELEASES`) i les fitxes especials (`MONTHLY_ELEMENTS`) del mes del capítol, que després poden sortir a l’atzar a les partides lliures noves: cal que el mes tingui alguna forma o fitxa nova perquè el premi en porti.

## Si ets l'agent programat (dies 9 i 24)

1. Clona o obre `segueix/remigi` i parteix de `main` actualitzat.
2. El mes a crear és el **següent al de la data d'avui** (el dia 9 de gener,
   el febrer). Comprova què ja hi ha: `SHAPE_RELEASES` (formes del mes),
   `MONTHLY_ELEMENTS` (elements del mes), `STORY.length` (ha de passar de
   10·k a 10·(k+1)), `STORY_TUNES`, `SEASON_CALENDAR`, `WEATHER_CALENDAR` i
   `FESTES`. No dupliquis el que ja existeixi: completa el que falti.
3. Llegeix «El que diu l'usuari» i el «Registre de millores» (al final): fes
   primer les tasques pendents que hi hagi i aplica'n els aprenentatges i les
   opinions de l'usuari.
4. Consulta [les referències visuals](mapes/README.md) i completa la llista mensual. Fes-ho tot seguint aquesta guia, «Un sistema orgànic» i els «Criteris de
   disseny». Treballa en català (codi, comentaris, textos, commits i PR).
5. Proves (`tsc`, `vitest`, `e2e/remicrack.spec.ts`), captures, documentació
   (`docs/REMICRACK.md`, `AGENT.md` i aquesta guia), commit i push a una
   branca nova.
6. Afegeix una entrada al «Registre de millores»: què has millorat respecte del
   mes anterior, què has après i què queda pendent per a la propera execució.
7. PR i fusió (secció següent), i la publicació a `eltauler.cat`. Si alguna
   prova falla i no la pots arreglar, no fusionis: deixa el PR obert amb
   l'explicació del que falla.

## Fusió

1. Branca de treball; commit i push.
2. PR a `main` (`gh api repos/segueix/remigi/pulls`).
3. Esperar les comprovacions del PR; si passen, fusionar
   (`gh api -X PUT repos/segueix/remigi/pulls/N/merge -f merge_method=merge`).
4. Esperar «Desplega a GitHub Pages» i «Recalibra el RemiCrack» (el
   recalibratge mesura les formes i els elements nous i fa un commit a
   `main` amb `calibrat.ts`).
5. **Publicar a `eltauler.cat`**: el domini públic (`eltauler.cat/remigi/`) no
   es publica des d'aquest repositori sinó des de `segueix/eltauler` (workflow
   «Publica El Tauler i Remigi», `desplega-web.yml`), que incorpora el `main`
   de Remigi. Quan el recalibratge ja és a `main`, activa'l:
   `gh api -X POST repos/segueix/eltauler/actions/workflows/desplega-web.yml/dispatches -f ref=main`
   (cal tenir `segueix/eltauler` a la sessió), espera que acabi
   (`gh api 'repos/segueix/eltauler/actions/workflows/desplega-web.yml/runs?per_page=1'`)
   i comprova que `https://eltauler.cat/versions-desplegades.txt` acaba amb el
   sha de `main` de Remigi.
6. Comprovar a la web que abans de l'1 del mes no ha canviat res.

## Exemple: gener del 2027

- Formes: **la corona** i **la campana** (`since: 4`, des del 2027-01-01).
- Clima: neu i glaç.
- Temporada: la llufa dels Innocents i el tortell de Reis.
- Elements nous: el **ninot de neu** (obstacle; cada 3 moviments tira una
  bola de neu a una fitxa de prop, que queda tapada; es fon amb dos cops) i
  la **pala de neu** (ajuda; en una combinació treu un cop a tots els
  obstacles de la seva fila i columna, +40 cada un).
- Festes (del 13 de desembre al 10 de febrer): Santa Llúcia, el Tió, Nadal,
  Sant Esteve, els Innocents, Cap d'Any, Any Nou, la Cavalcada, Reis, Sant
  Antoni, la Candelera, Dijous Gras, Carnestoltes i Dimecres de Cendra.
- Capítols 11–20: el viatge d'hivern del Remi (el Pirineu, els estanys
  glaçats, la fageda nevada, els volcans, el cràter, les illetes, el far, els
  arrossars i la barraca del delta, el Carnestoltes), amb quatre terres noves
  (`pirineu`, `volca`, `mar`, `delta`) i sis decoracions noves (`trineus`,
  `patins`, `lava`, `fars`, `flamencs`, `carnaval`).
- El capítol de més, el 21 («Els ametllers en flor», terra `ametllers`), i les
  nou peces del rebost del febrer.
- Melodies: 21 a mà (capítols 1–21).

## El que diu l'usuari

Les opinions de l'usuari sobre el joc i els mapes, amb la data i com s'han
aplicat. Són la brúixola del disseny: **cada execució les llegeix abans de
començar** i, quan l'usuari en dona una de nova, s'hi afegeix (la més nova,
a dalt). Si una opinió encara no s'ha pogut aplicar del tot, queda com a
tasca al registre.

- **2026-12-11** · «Que els mapes no siguin repetitius: cada mes s'han de
  generar peces noves i la capacitat de crear peces diferents ha d'anar
  creixent.» Aplicat: el rebost (`rebost.ts`), les bosses sense repetició, les
  parelles i `mapa-varietat.test.ts`.
- **2026-12-11** · «A cada iteració ha de millorar el disseny del paisatge i,
  si és necessari, de les textures.» Aplicat: és obligatori a «Un sistema
  orgànic» i a la llista de comprovació (fila 7).
- **2026-12-11** · «Que mai es trepitgin uns elements amb els altres; els
  llacs, mai rodons ni rectangulars exactes, i sempre separats.» Aplicat:
  `silueta.ts`, `c.put`/`c.maybe` i `mapa-espai.test.ts`.
- **2026-12-11** · Objectes 3D de joguina, més grans i repartits pel mapa, i
  respectant els objectes de cada mes. Aplicat al desembre del 2026.
- **2026-12-11** · L'1 i el 2 quedaven pàl·lids: un marc a dins de la
  fitxa, del color ple que li pertoca (la variant A de la mostra). Aplicat
  (`styles.css`, `--rc-ple`).
- **2026-12-11** · Les fitxes 1, 2 i 3, en tres tons del seu color (la
  variant B). Aplicat.

## Registre de millores

### 2026-12-24 · El capítol dels ametllers, les illetes refetes i l'esclat nou

Segona quinzena del gener del 2027: el capítol de més (el 21) i les nou peces del febrer.

- **Millorat**:
  - **Capítol 21, «Els ametllers en flor»**, amb una terra nova (`ametllers`),
    un kit de sis peces (`petals`), un fons de partida (`flors`), una melodia
    a mà i nou peces del rebost del 2027-02. L'ametller vell és la idea
    central; els marges i el rec travessen el capítol, i el confeti del 20 es
    torna pètals.
  - **El 16, refet**: un arc de roca, l'illa en esglaons i el rai del Remi en
    comptes d'un munt d'illetes. `docs/mapes/2026-12-24-illetes.jpg`.
  - **Tots els kits, amb sis peces** (la festa en té cinc), des del gener.
  - **Efecte visual**: cada fitxa es trenca en trossos del seu color, amb
    espurnes i una ona de xoc (`espurnes.ts`). `docs/mapes/2026-12-24-esclat.jpg`.
  - **Efecte sonor**: la cadena, la creu i l'estrella, amb làmines de marimba
    dins d'una sala compartida (`bar`, `createHall`); la cadena, amb baix a
    partir del tercer pas.
  - **Animacions noves**: el gronxador i els pètals que cauen (21) i l'escuma
    de l'arc i del rai (16), quietes amb moviment reduït i en mode lleuger.
  - **Rendiment**: les ombres i els gruixos (`extr`) i els traços repetits del
    terra (`sembrats`) fan servir menys nodes. Els mapes del desembre en tenen un
    16 % menys i es veuen exactament igual, píxel a píxel, als nou capítols
    comparats.
- **Après**:
  - Un canvi en un mapa que ja es pot jugar ha d'esperar el seu mes: `c.mes` a
    les escenes, `pecesDelKit` als kits i `c.rebost` per a les peces posades a mà.
    Per comprovar-ho, compara `boxes` i `pieces` de `chapterMap(c, …, '2026-12')`
    amb la versió anterior.
  - Les peces del mes es veuen més si es posen a mà a l'escena que si es deixen
    a l'atzar: al 21 hi surten totes nou.
  - Un fons marí pintat damunt de les roques a l'atzar les deixa mig tapades.
    L'escena ha de poder apagar els objectes del terra (`propi` a `chapterMap`).
  - No facis dues tandes de Playwright alhora: comparteixen el servidor. Tampoc
    vitest i Playwright: les proves del motor esgoten el temps.
- **Pendent**:
  - [ ] A partir de l'1 de gener, treure `illetesDesembre` (`escenes.ts`) i la
        condició de `pecesDelKit`: ja no es veuran.
  - [ ] La postal del capítol 21 (`selfies/21.webp`). Mentrestant, el joc la
        compon amb el mapa.
  - [ ] La franja de taula de baix de l'11 (encara amb objectes de neu a
        sobre) i la de lava de baix del 16 (amb peixos i rais): que els objectes
        de la franja siguin de la terra d'abans.
  - [ ] Comparar les muntanyes de l'11 amb les del 7 i millorar-ne la que quedi
        més plana.
  - [ ] El fum del 14 i del 15 i el raig del far del 17, amb moviment.
  - [ ] Mesurar els mapes en un mòbil lent de debò: aquí només s'han comptat
        els nodes.

### 2026-12-12 · Fitxes del Remigi al camí i aigua integrada

El camí ja no és de dòmino: cada fitxa és del Remigi, amb el color i el número (1–13) triats per un atzar fix per pas, i el número en blanc. El tram pendent repeteix les fitxes en gris. La riera del capítol 2 i el rierol del 12 es pinten capa a capa amb els seus gorgs i estanys (`waters`), sense tall a les unions. L’oasi del capítol 5 és una bassa enfonsada, els estanys i llacs de l’atzar tenen una aurèola humida i els illots dels capítols 1–10 porten un faldó que els fon amb el terra. Abans i després: `docs/mapes/2026-12-12-abans.jpg` i `docs/mapes/2026-12-12-nou.jpg`. Pendent: revisar-ho a l’aplicació en tauleta i escriptori, amb el mode lleuger (fet el 24 de desembre).

### 2026-12-11 · El camí de fitxes

Els primers deu capítols tenen tres escenes principals cadascun. El camí té fitxes amb punts i cantell de color. La riera enllaça els tres gorgs i els estels i l’aigua tenen moviment opcional. A la propera iteració, compara les escenes de muntanya amb el capítol 7 i revisa la transició del 10 a l’11.

Cada execució hi afegeix una entrada (la més nova, a dalt) amb tres apartats:
**Millorat** (què és millor que abans), **Après** (què ha funcionat, què no, i
per què) i **Pendent** (què ha de fer o provar la propera execució). Les tasques
pendents d'una entrada es fan a l'execució següent, i allà es marquen [x].

### 2026-12-11 · El rebost de peces i la varietat dels mapes

- **Millorat**: el rebost (`rebost.ts`), amb 18 peces noves en 3D (pou,
  paller, carro, rusc, molí, llenya, font, banc, rocam; iglú, esquís, cranc,
  nansa, estrella de mar, brases, ànecs, fita, trineu) i 22 de reaprofitades
  en altres terres; les peces surten d'una bossa sense repeticions; parelles
  de peces; la decoració de la història pesa segons quantes peces té; les
  decoracions de les escenes es recol·loquen si toquen alguna cosa (i les que
  es perdien als capítols 16 i 18 s'han tornat a posar); la galeria; i
  `mapa-varietat.test.ts`.
- **Après**: la peça més repetida d'un capítol passava del 15 % (la illa, la
  taula i els volcans tenien poques peces); amb el rebost i la bossa, cap no
  passa del 12 %. Les terres amb menys peces són les que més es noten
  repetides: el mes vinent, prioritza-les.
- **Pendent**:
  - [x] El mes vinent: 9 peces noves o més (prioritza illes, mar, taula i
        volcans) i una millora del paisatge o de les textures, amb captures.
        Fet el 24 de desembre: nou peces per als ametllers i el 16 refet.
  - [x] Els kits amb 3 o 4 peces (tots menys `capsa` i `festa`): ampliar-los
        a 6, començant pels dels capítols que es veuen més repetits. Fet el 24
        de desembre.
  - [ ] Rendiment: amb el rebost i les parelles, uns 70 ms per capítol a
        l'ordinador (abans, uns 55). Mirar-ho en mòbils lents.

### 2026-12-11 · El mapa en 3D

- **Millorat**: tots els objectes dels mapes (capítols 1–20, de les terres,
  els kits, Nadal i les escenes) són en 3D d'estil joguina, a `decorat.ts`.
  Les fitxes tenen el cantó d'un color i el número a dalt; els daus són cubs.
  Hi ha menys objectes a l'atzar, més grans i més separats, i el kit `capsa`
  intercala arbustos amb les fitxes. Les escenes conserven els seus objectes
  (telefèric, faigs, talaia, far, casa de bombes, carrossa) redibuixats en 3D.
- **Après**: canviar les peces (`D`, `E`) amb la mateixa signatura en comptes
  de redibuixar cada terra converteix tots els mapes de cop i manté les
  composicions. De les tres proves d'estil (suau, facetat, joguina), la de
  joguina és la que es llegeix millor a la mida del mòbil.
- **Pendent**:
  - [x] Passar a 3D els detalls petits que encara són plans: el pantalà de
        l'estany (capítol 12), les fustes de la passera (19), els peixos i
        els llacs. Fet el mateix dia: pantalans i passeres amb pals i
        taulons (`E.pier`), peixos que salten, llacs i estanys enfonsats
        (riba, paret i aigua), nenúfars amb gruix, canyís en 3D (19),
        garlandes amb contorn (`E.garland`) i les estovalles de l'inici.
  - [ ] Mirar el rendiment dels mapes en mòbils lents (més nodes SVG per
        objecte, i ara també la mesura de cada objecte: uns 55 ms per
        capítol a l'ordinador) i, si cal, simplificar les peces al mode lleuger.
  - [x] Que cap element no en trepitgi cap altre (també els llacs entre
        ells) i que els llacs siguin sempre irregulars: fet el mateix dia
        (`silueta.ts`, `c.put`/`c.maybe`, `mapa-espai.test.ts`).
  - [x] Fitxes de l'1 al 3 en tres tons del seu color (la variant B de la
        prova): fet el mateix dia.

### 2026-12-10 · Punt de partida (abans de la primera execució programada)

- **Millorat**: escenes fetes a mà per als capítols 11–20; nivells Supercrack
  (un de cada cinc, fitxes fins al 6 segons la mida); taulers a l'atzar amb els
  dos daus quan s'acaben els nivells; ajudes del mapa que s'expliquen en
  tocar-les.
- **Après**: les escenes a l'atzar es noten repetides; les fetes a mà, amb una
  idea central a la franja del mòbil, es llegeixen molt millor. Els Supercrack
  i els taulers a l'atzar són automàtics: no cal planificar-los cada mes.
- **Pendent**:
  - [x] Revisar les escenes dels capítols 11–20 amb criteri de «menys
        elements, més detall» i millorar-ne la que quedi més plena. Fet el 24
        de desembre: el 16.
  - [ ] Buscar una animació petita per capítol (aigua, fum, fulles, estels)
        que faci el mapa més viu sense afectar el mode lleuger.
  - [x] Modernitzar un efecte visual i un de sonor (per exemple, l'esclat
        d'una línia i el so de la cadena), amb captures d'abans i després. Fet
        el 24 de desembre.
