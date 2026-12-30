# Remigi

El Remigi és un **rummy de fitxes** per jugar contra **1, 2 o 3 oponents
controlats per IA**, amb una
dificultat que **s'adapta automàticament a l'experiència del jugador**: el sistema
manté un perfil amb una puntuació d'habilitat (estil Elo) que puja i baixa segons
els resultats, i tria el nivell dels rivals perquè les partides siguin sempre
equilibrades.

## Estat del projecte

El pla complet, fase a fase, és a **[`AGENT.md`](AGENT.md)**.

| Fase | Contingut | Estat |
|------|-----------|-------|
| 1 | Motor del joc (`packages/core`) | ✅ feta |
| 2 | Esquelet de l'aplicació web (`apps/web`) | ✅ feta |
| 3 | Pantalla de partida jugable | ✅ feta |
| 4 | Cicle adaptatiu complet a la web | ✅ feta |
| 5 | Experiència d'usuari i polit | ✅ feta |
| 6 | Motor avançat (IA que reordena la taula) | ✅ feta |
| 7 | Desplegament a GitHub Pages | ✅ feta |

**Ja s'hi pot jugar**: <https://eltauler.cat/remigi/>. Cada partida compta
per al teu perfil, els rivals s'ajusten al teu nivell, i pots jugar amb el ratolí
o amb el dit i deixar una partida a mitges per continuar-la després.

La portada té dos apartats. **Avui** mostra el progrés dels cinc reptes oficials.
El botó reprèn primer els que tens a mitges. Després proposa el primer pendent
en aquest ordre: partida del dia, RemiDoku, RemiQuatre, RemiGlífic i RemiColles.
Cada resultat compta una vegada, també si perds. Els nivells, les partides aleatòries
i l’arxiu en queden fora. Amb els cinc resultats, el botó obre el perfil.
Les dreceres permeten saltar d’un apartat a l’altre amb un toc.

A **Els meus jocs** hi ha el **joc lliure** (la partida
de sempre, que recorda els rivals i el nivell que has triat), el **repte**
(unes quantes partides a un nivell fix, i se sumen els punts) i la **lliga**
(del poble al món, pujant de la C a la B i a la A, amb els mateixos noms que
les lligues d'escacs d'El Tauler, i un minut de relax entre jornades amb
música que l'app compon en aquell moment). Tot el detall és a
[`docs/LLIGA.md`](docs/LLIGA.md).

La **📺 Remigi TV** retransmet les teves partides de l'historial amb els
comentaris de l'Èlia i en Grau (veus Matxa), veient tots els faristols com al
pòquer per la tele, amb les jugades que s'ha deixat cadascú. A l'inici, el
bàner de la TV puja just sota les maneres de jugar quan tens partides per
revisar i diu com va anar la darrera. Detall a
[`docs/REMIGI-TV.md`](docs/REMIGI-TV.md).

El **Tretigis** (a «Els meus jocs») és un joc a banda: les fitxes cauen
d'una en una i s'han de fer trios i escales de tres, en horitzontal o en
vertical, movent també les ja posades. Detall a [`docs/TRETIGIS.md`](docs/TRETIGIS.md).

El **RemiCrack** (el bàner lila de damunt del Tretigis) és un joc de trencar
fitxes amb un camí de nivells. Té una adreça pròpia, `eltauler.cat/remigi/remicrack/`,
amb manifest i icona propis: es pot instal·lar com una app a banda que s'obre
directament al joc. Detall a [`docs/REMICRACK.md`](docs/REMICRACK.md).

El **RemiDoku** té una única partida del dia, igual per a tothom, amb el seu
bàner a l'inici al costat de la partida del dia. Combina
escales, trios i quartets. Les pistes fixen el número i cal deduir
el color. Les fitxes poden tornar al faristol. Té partides a l’atzar, historial exportable i classificació voluntària
per moviments i temps (també a la pantalla de classificacions, just després de la partida del dia). Detall a [`docs/REMIDOKU.md`](docs/REMIDOKU.md)
i el document de Firebase a [`docs/FIREBASE.md`](docs/FIREBASE.md).

El **RemiQuatre** és un tauler de 4 × 4 amb una fitxa per cada parella de color i número.
Les tres fitxes amb marc blanc són fixes. Cal posar les altres tretze sense repetir cap color
ni cap número a les files i les columnes. Les dues solucions són vàlides.
Tothom juga el mateix repte del dia a `eltauler.cat/remigi/remiquatre/`. Els daus liles
obren partides a l’atzar. La classificació compta els moviments i el temps, com al RemiDoku.

Al **RemiColles** reparteixes totes les fitxes del tauler en grups i escales, resseguint-los
amb el dit. El repte del dia, a `eltauler.cat/remigi/remicolles/`, és el mateix per a tothom
i té una única solució. El de dilluns fa 4 × 4 i el de diumenge, 6 × 6. A la classificació
passa davant qui fa servir menys pistes i, després, qui triga menys. Els daus liles
obren partides a l’atzar. Detall a [`docs/REMICOLLES.md`](docs/REMICOLLES.md).

Al **RemiPonts** cal omplir un tauler de 4 × 4 amb les setze fitxes diferents.
Dues caselles veïnes en horitzontal o vertical comparteixen color o número si hi ha
pont. Sense pont han de diferir en totes dues coses. Cada casella té almenys un pont.
El trobaràs a «Altres jocs», amb un repte nou cada dia a `eltauler.cat/remigi/remiponts/`. Els quatre nivells
s’alternen amb set, sis, cinc i quatre fitxes fixes. «Prova» permet explorar una
hipòtesi. Quan prems «Comprova» o omples el tauler, les fitxes mal posades queden
emmarcades en vermell durant dos segons i tornen soles al faristol. També té un mapa de 140 nivells.

Tots els minijocs de tauler tenen la mateixa capçalera i els mateixos botons. Als quatre
reptes d’Avui, els daus liles obren una partida a l’atzar de dificultat mitjana-difícil.
Els altres setze tenen un mapa de 140 nivells, amb peces de cada joc als costats del camí.
El perfil permet sincronitzar els progressos amb el [Drive de cada jugador](docs/DRIVE.md). Detall a [`docs/MINIJOCS.md`](docs/MINIJOCS.md).

Quan obres cada minijoc per primera vegada, llegeix les instruccions i prem «Entesos».
El navegador ho recorda per separat per a cadascun dels vint-i-dos minijocs.

A **Altres jocs**, al final de la portada, trobaràs setze jocs amb evolució personal.
Cadascun té el seu mapa de 140 nivells. Les partides es desen al navegador. No s’envien
a les classificacions ni compten per als cinc reptes d’Avui.

- Al [RemiCodi](docs/REMICODI.md) tens vuit intents per descobrir les quatre fitxes
  amagades i el seu ordre.
- Al [RemiSospita](docs/REMISOSPITA.md) omples un tauler de 4 × 4 i identifiques
  quina de les sis sumes és falsa.
- Al RemiCrack del dia encadenes combinacions per millorar el teu rècord.
- Al [RemiGraons](docs/REMIGRAONS.md) dedueixes les arribades de les escales
  en taulers de 5 × 5, 6 × 6 i 7 × 7.
- A [Togans](docs/TOGANS.md) parteixes de sis sisos. Troba el camí de cada
  color fins a l’1 sense deixar cap buit. Cada tauler té una única solució.
- Al [RemiSalts](docs/REMISALTS.md) saltes de fitxa en fitxa, per número o per
  escala, fins que només en queda una.
- Al RemiPonts uneixes les fitxes que comparteixen color o número.
- Al [RemiPiles](docs/REMIPILES.md) mous la fitxa de dalt de cada pila fins que
  totes són un grup o una escala.
- Al [RemiVent](docs/REMIVENT.md) el vent empeny totes les fitxes alhora. Ajunta-les
  en grups i escales fins que no en quedi cap.
- Al [RemiPinya](docs/REMIPINYA.md) agafes les fitxes que no en tenen cap a sobre i
  fas grups i escales abans que s’ompli el faristol.
- Al [RemiSardana](docs/REMISARDANA.md) treus grups i escales d’una rotllana de fitxes. Quan
  marxen, les del costat es donen la mà i surten combinacions noves.
- Al [RemiTruita](docs/REMITRUITA.md) poses la pala sota una fitxa i capgires tot el que
  té a sobre. Quan queden de seguides, els grups i les escales marxen de la paella.
- Al [RemiEruga](docs/REMIERUGA.md) passeges una eruga que es menja les fitxes i s’allarga. Quan
  les tres últimes fan un grup o una escala, les paeix i s’escurça.
- Al [RemiMoll](docs/REMIMOLL.md) les fitxes arriben per ordre i les reparteixes entre els
  vaixells. Quan un és ple amb un grup o una escala, salpa i n’arriba un altre.
- Al [RemiHort](docs/REMIHORT.md) sembres cada solc cap a la dreta, una fitxa a cada un. Els solcs
  que són just un grup o una escala, els culls.
- Al [RemiPlec](docs/REMIPLEC.md) plegues un full de paper. Les fitxes que es troben fan grups i
  escales, i marxen. S’acaba quan el full queda en blanc.

A **Historial**, obre la fitxa del joc per veure la ratxa actual i la millor.
La corba mostra fins a 14 resultats recents. Toca un punt per consultar la partida.

El **RemiCrack del dia** (en proves) és un repte diari independent del camí del
RemiCrack. Tothom juga el mateix tauler cada dia i té 15 jugades per fer tants punts com pugui. Hi ha
l’1, el 2 i el 3 en quatre colors i comodins, i el faristol de tres fitxes està
obert des del principi. Hi ha un sol intent al dia, un mapa de 140 nivells amb un
objectiu de punts i un historial personal. Té l’adreça `eltauler.cat/remigi/remicrack-del-dia/` (amb
`noindex` mentre és en proves). Detall a
[`docs/REMICRACK-DIA.md`](docs/REMICRACK-DIA.md) i la simulació a
[`docs/REMICRACK-DIA-SIMULACIO.md`](docs/REMICRACK-DIA-SIMULACIO.md).

El **RemiGlífic** (en proves) proposa cada dia el mateix enigma a tothom.
Tria dues de les quatre fitxes del faristol i reorganitza la taula en una
sola jugada. Cadascun dels 365 reptes té una única parella vàlida i un únic
repartiment final. Hi ha dues pistes opcionals i una classificació per
pistes, moviments i temps. El trobaràs als reptes del dia i a
`eltauler.cat/remigi/remiglific/`. Vegeu el [generador i les proves](docs/REMIGLIFIC.md).

A l’inici d’**Avui** hi ha la **partida del dia**: una partida al dia igual per a
tothom (mateixa mà, el sac en el mateix ordre i els mateixos rivals). Si
guanyes, compten les jugades; si no, els punts que et queden a la mà. La ratxa
són els dies seguits que has quedat número 1, i el resultat es comparteix per
WhatsApp. Detall a [`docs/PARTIDA-DEL-DIA.md`](docs/PARTIDA-DEL-DIA.md).

## Estructura del repositori

```
remigi/
├── packages/
│   └── core/                  # Motor del joc (TypeScript pur, sense dependències de UI)
│       ├── src/
│       │   ├── core/          # Regles: fitxes, jugades, taula, torns, puntuació
│       │   │   ├── constants.ts
│       │   │   ├── types.ts
│       │   │   ├── random.ts      # RNG amb llavor (partides reproduïbles)
│       │   │   ├── tiles.ts       # Les 106 fitxes i el sac
│       │   │   ├── melds.ts       # Validació de grups i escales (amb jokers)
│       │   │   ├── board.ts       # Validació de la taula
│       │   │   ├── game.ts        # Estat de partida i moviments (funcions pures)
│       │   │   └── scoring.ts     # Punts pendents i puntuació final
│       │   ├── ai/            # Oponents artificials (implementació interna)
│       │   │   ├── difficulty.ts  # 5 nivells: novell, fàcil, mitjà, avançat, expert
│       │   │   ├── solver.ts      # Cerca de jugades possibles
│       │   │   ├── rearrange.ts   # Repartiment òptim de la taula (nivell expert)
│       │   │   └── aiPlayer.ts    # Decisió de moviment segons el nivell
│       │   ├── engine/        # El motor: API pública i versionada de la IA
│       │   │   ├── version.ts     # ENGINE_VERSION
│       │   │   ├── engine.ts      # createEngine → play / analyze
│       │   │   └── index.ts       # Entrada del build de dist/remigi-engine.js
│       │   ├── adaptive/      # Dificultat adaptativa
│       │   │   ├── rating.ts               # Càlcul Elo
│       │   │   ├── experience.ts           # Perfil i historial del jugador
│       │   │   └── adaptiveDifficulty.ts   # Tria d'oponents segons l'habilitat
│       │   ├── persistence/   # Desat del perfil (memòria i fitxer JSON)
│       │   ├── cli/
│       │   │   └── simulate.ts    # Simulador IA contra IA (usa l'API del motor)
│       │   └── index.ts       # API pública del paquet
│       ├── scripts/           # Build de l'artefacte del motor i prova de fum
│       └── test/              # Tests (vitest), amb la regressió del motor
├── apps/
│   └── web/                   # Aplicació web (Vite + React + TypeScript)
│       ├── src/
│       │   ├── screens/       # Inici, Partida, Estadístiques
│       │   ├── components/    # Fitxa, jugada, taula i faristol
│       │   ├── game/          # Lògica del torn, arrossegar i estat de la partida
│       │   ├── state/         # Perfil, resultats i partida desada
│       │   └── storage/       # Adaptador de localStorage
│       ├── e2e/               # Proves de navegador (Playwright)
│       └── public/            # Manifest, icones i service worker
├── .github/workflows/         # CI i desplegament a GitHub Pages
├── AGENT.md                   # Pla de fases i registre de problemes
└── docs/
    ├── ARQUITECTURA.md        # Decisions de disseny i mapa de mòduls
    ├── ENGINE.md              # El motor de la IA: API, artefacte i versionat
    ├── REGLES.md              # Regles implementades i pendents
    └── IA-ADAPTATIVA.md       # Com s'adapta la dificultat al jugador
```

## Jugar-hi

**https://eltauler.cat/remigi/**

(També es publica a `segueix.github.io/remigi/`, però els enllaços que es
comparteixen des de l'app apunten sempre a `eltauler.cat/remigi`.)

És una aplicació que funciona del tot al navegador: es pot instal·lar al mòbil
com una app i, un cop visitada, també s'hi pot jugar sense connexió.

> ⚠️ Mentre la font de Pages no sigui «GitHub Actions», aquesta adreça pot
> tornar a mostrar aquest README en comptes del joc. Vegeu **Publicació**.

## Com provar-ho en local

```bash
npm install
npm run dev         # aplicació web a http://localhost:5173
npm test            # tests del motor i de la web
npm run test:e2e    # proves de navegador sobre el build de producció
npm run typecheck   # comprovació de tipus
npm run build       # build de producció de la web
npm run build:engine # genera dist/remigi-engine.js (el motor de la IA, sol)
npm run test:engine  # només els tests del motor (API, artefacte i regressió)
npm run simulate    # partides IA contra IA (mostra que els nivells estan ordenats)
```

Per a les proves de navegador la primera vegada cal el navegador:
`npx playwright install chromium` dins d'`apps/web`.

## Publicació

El desplegament és automàtic: cada canvi que arriba a `main` construeix el joc i
el publica a GitHub Pages (`.github/workflows/desplega.yml`). La CI
(`.github/workflows/ci.yml`) passa tipus, tests, build i proves de navegador a
cada pull request (no a `main` un cop fusionada, perquè ja s'ha comprovat a la PR;
tampoc si la PR només toca documentació). També es pot llançar a mà.

### La font de Pages ha de ser «GitHub Actions»

*Settings → Pages → Build and deployment → Source: **GitHub Actions***.

Això no és un detall: **mentre la font sigui «Deploy from a branch», cada canvi
a `main` engega dos desplegaments alhora** — el d'aquest projecte i el generador
antic de Jekyll, que agafa el repositori tal com és i en publica el README.
Publiquen tots dos al mateix lloc i **guanya el que acaba l'últim**, que sol ser
el Jekyll per pocs segons. El resultat és que el joc apareix i, al cap d'un
moment, el substitueix el README.

Va passar de debò: amb la fusió de la PR núm. 4, el desplegament del joc va
acabar a les 21:24:04 i el de Jekyll a les 21:24:11.

El flux demana aquest canvi ell mateix (`enablement: true` a
`configure-pages`), però si el permís no basta s'ha de fer a mà. Un cop
canviat, el generador de Jekyll deixa d'executar-se i el problema desapareix.

Si el desplegament no s'engega sol després d'un canvi a `main`, es pot llançar a
mà des de *Actions → Desplega a GitHub Pages → Run workflow*.

La ruta base del build surt del nom del repositori. Si el projecte canvia de nom
o es publica en una altra ruta, es pot passar `BASE_PATH` al build sense tocar
el codi.

## Fer servir el motor des de codi

La IA és un **motor independent** amb API estable i versionada (vegeu
[`docs/ENGINE.md`](docs/ENGINE.md)): l'app li passa l'estat i ell retorna la
jugada, com un motor d'escacs.

```ts
import { createEngine, createGame, applyMove } from '@remigi/core';

const engine = createEngine({ seed: 7 }); // amb llavor: partides reproduïbles

let state = createGame({
  players: [
    { name: 'Tu', kind: 'human' },
    { name: 'Bot 1', kind: 'ai', aiLevel: 'medium' },
    { name: 'Bot 2', kind: 'ai', aiLevel: 'easy' },
  ],
  seed: 42,
});

// Torn d'una IA: el motor decideix i diu què ha costat decidir-ho.
const decision = engine.play(state);
state = applyMove(state, decision.move);
// decision → { move, engineVersion, level, thinkingTimeMs, nodes, ... }
```

`npm run build:engine` empaqueta exactament aquest motor en un únic fitxer
(`packages/core/dist/remigi-engine.js`) executable amb Node pelat o des d'un
Web Worker, sense React ni DOM.

## Full de ruta

- [x] Motor de regles complet: 106 fitxes, grups i escales amb jokers, sortida
      inicial de 30 punts, reordenació de la taula, final de partida i puntuació.
- [x] IA amb 5 nivells de dificultat parametritzats.
- [x] Sistema adaptatiu: perfil del jugador amb Elo i tria automàtica d'oponents.
- [x] Simulador i tests.
- [x] Esquelet de la web: perfil desat a `localStorage`, navegació i motor
      integrat.
- [x] Partida jugable contra 1, 2 o 3 bots, amb validació en viu i resultat final.
- [x] Cicle adaptatiu tancat: els rivals surten de la teva habilitat, cada
      resultat l'actualitza, i les estadístiques en mostren l'evolució.
- [x] Arrossegar fitxes (ratolí i dit), partida desada per continuar-la després,
      ajuda opcional i accessibilitat.
- [x] IA experta que reparteix de nou la taula sencera, intercanvi de jokers,
      Elo amb marge de resultat i ajust de dificultat dins de la partida.
- [x] Publicació automàtica a GitHub Pages, CI amb proves de navegador, i
      instal·lable al mòbil amb joc sense connexió.
- [x] Seguir la partida amb un cop d'ull: la fitxa que acabes de robar queda
      marcada, i l'últim moviment porta marc de color — el del bot que l'ha
      fet, o el teu si la jugada l'has baixada tu.
- [x] Taula de joc a pantalla completa: feltre verd, faristol de fusta amb les
      fitxes a sota, i rivals amb nom i avatar que canvien a cada partida.
- [x] Directes a la taula: sense pantalla d'inici, amb el nom, el nivell, la
      partida nova i l'historial en un menú que s'obre tocant el teu jugador, i
      rivals amb nom d'usuari i avatar de colors.
- [x] Tres maneres de jugar a l'inici: joc lliure (que recorda rivals i
      nivell), repte (partides seguides i suma de punts) i lliga (21 graons
      del poble al món, de Novell a Expert, amb els noms de les lligues
      d'escacs d'El Tauler).
- [x] La IA encapsulada com a motor independent i substituïble
      (`remigi-engine`): API pública versionada, artefacte d'un sol fitxer per
      a Node o Web Worker, i regressió comportamental que garanteix que cada
      nivell juga exactament igual que abans.
- [x] El torn, a mida del mòbil: fitxes grosses a la taula, que només
      s'encongeixen quan ja no hi caben perquè es vegin totes sense desplaçar
      res; el faristol el col·loques tu, un sol botó tanca el torn, i un
      rellotge de 30, 60 o 120 segons compta a la taula (quan s'acaba, es
      desfà el que no has validat i robes).
