# Remidoku

Trencaclosques de deducció amb les fitxes del Remigi. **En proves**: s'obre
des de [l’adreça pròpia](https://eltauler.cat/remigi/remidoku/) o des de l’enllaç discret «Remidoku» de baix de tot de l'inici (sota «Com es
juga»), fins que tingui el bàner definitiu.

> «Una fitxa. Dues jugades. Una única solució.»

Dins l'univers del Remigi, és el joc de **deducció i reorganització**: el
Remigi és estratègia; el Tretigis, reflexos; el RemiCrack, percepció visual.

## Regles

- El tauler té caselles obertes i caselles fosques (separacions), com uns mots
  encreuats.
- Cada **tira de tres caselles obertes seguides o més**, en fila o en columna,
  ha de ser una combinació del Remigi:
  - **trio** o **quartet**: el mateix número en colors diferents (3 o 4 fitxes);
  - **escala**: el mateix color i números seguits que **pugen** d'esquerra a
    dreta o de dalt a baix.
- On es creuen una fila i una columna, la fitxa fa **les dues combinacions
  alhora**. Una casella que només és d'una tira (sense veïnes en l'altra
  direcció) només ha de fer aquella combinació.
- Hi ha tres tipus de fitxes:
  - **fixes** (vora daurada): les pistes, no es mouen;
  - **mòbils**: ja són al tauler però es poden moure. Algunes són al seu lloc
    i d'altres són **trampes**: fan una combinació correcta (o a mig fer) en
    un lloc que no és el seu, i cal desfer-la per fer-ne una altra;
  - **del faristol**: s'han de posar.
- S'acaba quan el faristol és buit i totes les tires lliguen.
- Fitxes de l'1 al 13 com a molt, quatre colors, **dues còpies** de cada fitxa
  com a molt (com al sac del Remigi). Sense comodins.

### Decisions respecte de la proposta inicial

- **Les escales van en ordre** (pujant). La proposta deia que l'ordre fos
  indiferent, però les proves amb el generador van mostrar que sense ordre hi
  ha més candidats per casella (menys deducció) i calien més pistes fixes; a
  més, una escala desordenada (4-1-2-3) no es llegeix com a escala.
- **No totes les caselles han de fer dues combinacions.** Amb la regla
  estricta (cada fitxa a dues tires) i dues còpies de cada fitxa, gairebé tots
  els taulers acaben amb «cada fila un color i cada columna un número», i la
  deducció es fa curta. Les caselles d'una sola tira trenquen aquesta
  estructura.
- **Tires de 3 o 4 caselles.** Les tires de 5 o més (que només poden ser
  escales) que es creuen fan taulers sovint impossibles amb dues còpies de
  cada fitxa; el generador no en fa.

## Interacció

- En tocar una casella buida es remarquen només les tires de què forma part,
  fins a la separació fosca. Es pot triar la fitxa després, o a la inversa.
- Tocar una fitxa del faristol (o una mòbil del tauler) la tria; tocar una
  casella l'hi posa. Si la casella era plena: entre caselles, s'intercanvien;
  des del faristol, la que hi era torna al faristol.
- **Al faristol** (o tocar el faristol) hi torna la fitxa triada del tauler.
- **Desfés** recupera fins a 200 passos de la sessió, també després de reiniciar el tauler.
- **Notes**: amb el mode activat, tria una fitxa del faristol i toca caselles
  buides per apuntar-hi o treure-hi aquella fitxa com a candidata. També es pot triar primer
  la casella i marcar diverses fitxes. Les notes no mouen fitxes. Hi caben sis
  candidats per casella.
- **Pista**, per passos: 1) on mirar (s'assenyala la casella o la tira, sense
  dir la fitxa); 2) «Per què?», el raonament sencer; 3) «Fes-ho», el joc la
  posa (o treu la fitxa que sobra). Si alguna tira no lliga, la pista ho diu
  primer i assenyala la fitxa mal posada. Les pistes només raonen amb les
  fitxes fixes i les ben posades, mai amb les mal posades.
- Marc **verd**: combinació feta. Marc **vermell**: la tira no pot fer ni trio
  ni escala. Completar una combinació la fa brillar i sona un acord; si una
  fitxa en completa dues alhora, l'efecte i l'acord són més grans. Amb
  «reduir el moviment», sense animacions.
- So activable des de la capçalera (es desa a l'aparell).

## Modalitats

| Modalitat | Funcionament |
|---|---|
| Remidoku diari | El mateix per a tothom (llavor del dia). Dilluns fàcil; dimarts i dimecres normal; dijous i divendres difícil; dissabte i diumenge expert. Temps i pistes a l'acabar, ratxa de dies i botó de compartir. |
| Aventura | Nivells numerats, cadascun amb forma pròpia. 1–3 aprenent, 4–8 fàcil, 9–15 normal, 16–25 difícil, 26–40 expert, 41 i més mestre. |
| Relax | Sense fi i sense rellotge, de la dificultat triada. |
| Mestre | Taulers expert amb 6 trampes i 4 mòbils: cal reorganitzar. |
| Exprés | Taulers fàcils i normals alternats, amb cronòmetre i temps de referència (1 min i 2,5 min). Es desa el millor temps. |

A Relax, «Canvia de nivell» permet triar una dificultat sense haver d’acabar
la partida. Només se substitueix quan es comença el nou tauler.

Cada modalitat desa la partida a mitges i es reprèn tal com es va deixar
(`Continua`).

## Nivells (`LEVELS` a `remidoku.ts`)

| Nivell | Tauler | Números | Colors | Deducció | Mòbils / trampes |
|---|---|---|---|---|---|
| Aprenent | 3 × 3 ple | 1–3 | 3 | directa | 0 / 0 |
| Fàcil | 4 × 4 | 1–5 | 4 | directa | 1 / 1 |
| Normal | 5 × 5 | 1–6 | 4 | directa | 1 / 1 |
| Difícil | 6 × 6 | 1–7 | 4 | encreuada | 2 / 2 |
| Expert | 7 × 7 | 1–9 | 4 | encreuada | 2 / 3 |
| Mestre | 8 × 8 | 1–13 | 4 | encreuada | 3 / 4 |

## Generador (`apps/web/src/remidoku/remidoku.ts`)

Tot és pur i determinista a partir d'una llavor (Mulberry32): el diari surt
igual a tots els aparells.

1. **Forma** (`makePattern`): es comença per una tira i s'hi encreuen tires de
   3 o 4 caselles fins a la densitat del nivell. Mai no hi queda cap tira de 2,
   tota casella és d'alguna tira de 3 o més, i es limiten els quadrats de 2×2
   oberts (aspecte de mots encreuats, no de blocs).
2. **Solució** (`fillSolution`): a cada pas, la casella amb menys fitxes
   possibles segons les seves tires; les opcions en ordre aleatori i com a
   molt dues còpies de cada fitxa. Als taulers de 5 o més, almenys dos trios i
   dues escales.
3. **Pistes fixes** (`carveClues`): es treuen d'una en una mentre el
   **resolutor per deducció** (`solveByLogic`) el continuï resolent. Així el
   trencaclosques té una sola solució i s'hi arriba raonant. Els nivells
   aprenent, fàcil i normal només fan servir deduccions directes i hi deixen
   algunes pistes de més; els altres, també les encreuades.
4. **Mòbils i trampes** (`placeMobiles`): primer fitxes al seu lloc; després,
   les trampes, triant fitxes del faristol en caselles que no són les seves on
   cap tira queda trencada i, si pot ser, on completen una combinació.

Els taulers a partir de 6 × 6 es generen en un Web Worker cancel·lable.
Sense Worker es fa servir el mateix motor al fil principal. El catàleg
d’escales i grups per posició evita generar permutacions a cada pas del
resolutor i conserva l’ordre dels candidats per no modificar les llavors.

### Resolutor

- **Directa — cruïlla**: les tires d'una casella, mirant les fitxes sabudes i
  les que queden per posar, només hi deixen una fitxa.
- **Directa — única**: una fitxa del faristol que només encaixa en tantes
  caselles com còpies en queden.
- **Encreuada — eliminació**: es redueixen els candidats de totes les caselles
  creuant tires fins que no canvien (i les fitxes amb tantes còpies com llocs
  possibles), i en surt una casella decidida.

Les pistes de la partida fan servir el mateix resolutor (`nextHint`), i els
textos són a `pistes.ts`.

## Desat (`remidoku/desat.ts`)

`localStorage['remigi:remidoku']`: aventura superada, resultats del diari
(temps i pistes per dia), millor temps de l'exprés, resolts de relax i mestre,
so, i la partida a mitges de cada modalitat (especificació, fitxes, notes,
temps, pistes i moviments). La partida es torna a generar amb la llavor; si el
generador canvia, cal pujar `GENERATOR_VERSION` perquè les partides a mitges
d'abans es descartin.

## Pendent

- Bàner definitiu a l'inici (ara és un enllaç discret).
- Classificació del diari al compte (ara el resultat només es desa a l'aparell).
- Imatge específica de la targeta de compartir. De moment fa servir la icona del Remigi.
