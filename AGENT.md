# AGENT — Pla de fases del Remigi

Document de treball per a l'agent. Defineix **totes les fases** del projecte, en
l'ordre en què s'han de fer, amb les tasques, els criteris per donar cada fase
per acabada i un registre de problemes. **Aquest document és l'estat de la
veritat del projecte**: mira'l abans de començar cap feina i actualitza'l en
acabar-la.

## Protocol de treball de l'agent

1. **Abans de començar**: llegeix aquest document i localitza la primera fase
   que no estigui `✅ Feta`. Treballa **una fase a la vegada**, en ordre, tret
   que l'usuari digui expressament una altra cosa.
2. **Mentre treballes**: marca les caselles de tasca (`[ ]` → `[x]`) a mesura
   que les completis i posa la fase `🔄 En curs`.
3. **Per tancar una fase**: han de complir-se **tots els criteris d'acceptació**
   (executa les ordres indicades i comprova-les de debò). Llavors posa la fase
   `✅ Feta` amb la data.
4. **Problemes**: qualsevol entrebanc (bug, decisió no prevista, limitació,
   canvi de pla) s'apunta a l'apartat *Problemes trobats* de la fase, amb el
   format: `- [data] Problema — com s'ha resolt (o per què queda pendent)`.
   Si un problema es deixa per més endavant, afegeix-lo també com a tasca a la
   fase que toqui.
5. **Cada lliurament**: `npm run typecheck` i `npm test` en verd, commit amb
   missatge descriptiu **que inclogui l'actualització d'aquest AGENT.md**, i
   push a la branca de treball indicada per la sessió.
6. **Regles del repositori** (no negociables sense parlar-ho amb l'usuari):
   - `packages/core` es manté **pur**: sense dependències de navegador ni d'UI;
     tot estat immutable i serialitzable; l'única API pública és `src/index.ts`
     (i `persistence/jsonFileStore.ts` importat a banda, perquè depèn de Node).
   - Les capes només depenen en aquesta direcció:
     `core ← ai ← engine` i `core ← adaptive`, amb `(persistence, cli, web)`
     al capdamunt. La IA es demana **sempre** a través del motor
     (`engine/`, vegeu `docs/ENGINE.md`); cap codi nou no importa `ai/`
     directament.
   - Identificadors de codi en anglès; comentaris, docs, missatges d'error i UI
     en **català**.
   - Documentació de referència: `docs/ARQUITECTURA.md`, `docs/REGLES.md`,
     `docs/IA-ADAPTATIVA.md`. Si una fase canvia el que hi diu, actualitza-les.

## Estat general

| Fase | Nom | Estat |
|---|---|---|
| 1 | Estructura i motor del joc | ✅ Feta (2026-08-22, reverificada 2026-08-22) |
| 2 | Esquelet de l'aplicació web | ✅ Feta (2026-08-22) |
| 3 | Pantalla de partida jugable | ✅ Feta (2026-08-22) |
| 4 | Cicle adaptatiu complet a la web | ✅ Feta (2026-08-22) |
| 5 | Experiència d'usuari i polit | ✅ Feta (2026-08-22) |
| 6 | Motor avançat (solver òptim i regles pendents) | ✅ Feta (2026-08-22) |
| 7 | Desplegament | ✅ Feta (2026-08-22) |

Llegenda: `⬜ Pendent` · `🔄 En curs` · `✅ Feta (data)` · `⏸️ Aturada (motiu)`

La feina demanada un cop tancades les set fases s'apunta a **[Millores després de
les fases](#millores-després-de-les-fases)**, amb el mateix protocol.

---

## Fase 1 — Estructura i motor del joc

**Estat**: ✅ Feta (2026-08-22)

**Objectiu**: monorepo amb el motor complet del joc a `packages/core`,
independent de la interfície, amb IA per nivells i sistema adaptatiu, tot provat.

### Tasques

- [x] Monorepo npm workspaces (`packages/*`, `apps/*`), TypeScript estricte.
- [x] Regles completes a `src/core/`: 106 fitxes amb id únic, grups i escales
      amb jokers, sortida inicial de 30 punts, reordenació de taula, robar i
      passar, partida bloquejada, puntuació final. Errors com a `RulesError`
      amb codi estable i missatge en català.
- [x] Estat immutable (`applyMove` retorna estat nou) i RNG amb llavor.
- [x] IA a `src/ai/`: un sol cercador de jugades (`solver.ts`) i 5 nivells
      parametritzats (`difficulty.ts`): novell, fàcil, mitjà, avançat, expert.
- [x] Sistema adaptatiu a `src/adaptive/`: perfil amb Elo (K decreixent),
      historial, i `suggestOpponents` per triar 1–3 rivals segons l'habilitat.
- [x] Persistència a `src/persistence/`: interfície `KeyValueStore`,
      `MemoryStore`, `JsonFileStore` (Node) i `ProfileRepository`.
- [x] Simulador IA contra IA (`npm run simulate`) amb invariant de conservació.
- [x] Docs en català a `docs/`.
- [x] **Cobertura de tota l'API pública** (74 tests): a més de fitxes, jugades,
      partida, solver i sistema adaptatiu, també `core/board.ts`,
      `core/scoring.ts`, `ai/difficulty.ts`, `ai/aiPlayer.ts` (errors "humans"
      amb RNG controlat), la capa `persistence/` sencera (bateria comuna per a
      qualsevol `KeyValueStore`, `JsonFileStore` sobre disc i
      `ProfileRepository`) i el contracte de `src/index.ts`.

### Criteris d'acceptació (verificats)

- `npm run typecheck` i `npm test` en verd. ✔ (74/74, reverificat 2026-08-22)
- `npm run simulate -- --games 100` acaba sempre i ordena els nivells. ✔
  (Expert 59%, Mitjà 39%, Novell 2%; ~95 torns/partida)

### Problemes trobats

- [2026-08-22] L'script arrel `npm run simulate` no reenviava els arguments: el
  `npm` intermedi es menjava `--games` — resolt afegint `--` final a l'script
  de l'arrel (`npm run simulate -w @remigi/core --`).
- [2026-08-22] El cercador d'escales només feia servir jokers per omplir
  **forats interns** (extrems sempre reals): un test suposava que també
  allargava extrems amb joker. Es va ajustar el test a l'heurística
  documentada, i la millora es va fer a la **Fase 6**, on els jokers ja poden
  anar també als extrems.
- [2026-08-22] **Buit de cobertura**: en reverificar la fase es va detectar que
  `core/board.ts`, `ai/difficulty.ts` i tota la capa `persistence/` eren API
  pública **sense cap test**. Resolt afegint-ne (38 → 74 tests).
- [2026-08-22] **Bug de puntuació** (el va destapar un dels tests nous):
  `finalScores` feia `totalPending - 2 * pending[guanyador]`, de manera que en
  una **partida bloquejada** el guanyador es penalitzava les seves pròpies
  fitxes i el marcador **no sumava zero** (una partida d'exemple donava −36).
  En victòria neta no es notava, perquè el guanyador té 0 fitxes. Resolt:
  `totalPending - pending[guanyador]`, que deixa igual la victòria neta,
  quadra el bloqueig i alinea el codi amb el que ja deia `docs/REGLES.md`.
  S'hi ha afegit l'invariant «la puntuació sempre suma zero» com a test.

---

## Fase 2 — Esquelet de l'aplicació web

**Estat**: ✅ Feta (2026-08-22)

**Objectiu**: `apps/web` arrenca amb Vite + React + TypeScript, importa
`@remigi/core` del workspace i té la navegació i la persistència de base.
Encara sense partida jugable: només l'esquelet sòlid on penjar les fases 3 i 4.

### Tasques

- [x] Crear `apps/web` (Vite 8 + React 19 + TypeScript), paquet `@remigi/web`,
      amb `@remigi/core` com a dependència de workspace.
- [x] Comprovar que Vite resol el paquet core (el seu `main` apunta a font
      `.ts`): **funciona sense àlies ni `optimizeDeps`** — risc descartat.
- [x] `LocalStorageStore` implementant `KeyValueStore`, amb `createWebStore()`
      que comprova de debò si es pot escriure i degrada a `MemoryStore` si no.
- [x] Estructura de pantalles i navegació mínima (estat a `App.tsx`, sense
      router): **Inici**, **Partida**, **Estadístiques**.
- [x] Pàgina d'inici funcional: demana/recorda el nom i crea el perfil amb
      `ProfileRepository` sobre l'emmagatzematge del navegador.
- [x] Prova de fum del motor a la UI: `createGame` real, amb els jugadors, les
      fitxes de cadascun, el nivell dels bots i el sac.
- [x] Scripts a l'arrel (`dev`, `build`, `preview`); READMEs actualitzats.
- [x] 7 tests de l'adaptador d'emmagatzematge, inclosa la degradació i la
      persistència del perfil «entre recàrregues».

### Criteris d'acceptació (verificats)

- `npm install` net des de zero (esborrant `node_modules` i el lockfile);
  `npm run typecheck` i `npm test` en verd. ✔ (74 core + 7 web)
- `npm run build -w @remigi/web` compila sense errors. ✔ (198 kB, 63 kB gzip)
- `npm run dev` mostra la pantalla d'inici; en recarregar, el nom del jugador
  es conserva. ✔ Verificat amb Chromium (Playwright): perfil desat i recuperat,
  motor repartint 14 fitxes a 3 jugadors i 64 al sac, sense errors de consola
  ni desbordament horitzontal a 390 px.

### Problemes trobats

- [2026-08-22] `defineConfig` importat de `vite` no accepta l'apartat `test` i
  el typecheck fallava (TS2769) — resolt important-lo de `vitest/config`.
- [2026-08-22] **Conflicte de versions de vitest**: el core anava amb vitest 2,
  que porta Vite 5 a dins, i la web necessita Vite 8. Tenir-hi dues versions
  majors del mateix runner era demanar problemes, així que s'ha unificat tot el
  monorepo a **vitest 4**. Els 74 tests del core hi passen sense cap canvi.
- [2026-08-22] Risc que hi havia apuntat sobre la resolució de `@remigi/core`
  amb font TypeScript: **no s'ha materialitzat**. Vite el transpila com a codi
  del projecte a través de l'enllaç de workspace, tant en `dev` com en `build`.
  El risc queda tancat a la llista de sota.

---

## Fase 3 — Pantalla de partida jugable

**Estat**: ✅ Feta (2026-08-22)

**Objectiu**: es pot jugar una partida sencera al navegador contra 1, 2 o 3
bots, amb totes les regles aplicades pel motor.

### Tasques

- [x] Components de fitxa, jugada, taula i faristol, amb colors i valors reals
      (`COLOR_LABELS` per als textos d'accessibilitat).
- [x] Interacció per **seleccionar i col·locar** (clic): tries una fitxa i cliques
      on la deixes. `insertSmart` la posa a la posició que fa vàlida la jugada.
      L'arrossegar i deixar anar queda per a la Fase 5, com preveia el pla.
- [x] Còpia de treball del torn (`turnDraft.ts`, funcions pures); «Acabar jugada»
      envia la taula sencera a `applyMove` dins d'un `try/catch`.
- [x] Missatge del `RulesError` en català i botó «Desfer canvis».
- [x] Botó «Robar fitxa», que passa a dir «Passar torn» amb el sac buit.
- [x] Torns dels bots amb `decideAiMove` i pausa (`VITE_BOT_DELAY`, 900 ms per
      defecte), amb el jugador actiu ressaltat i animació a les fitxes que
      acaba de baixar.
- [x] Final de partida amb `finalScores`, guanyador, avís si ha estat bloqueig i
      botó de partida nova.
- [x] Selector a Inici: nombre d'oponents (1–3) i nivell de cadascun.
- [x] Ordenació del faristol (per número o per color), que el pla situava a la
      Fase 5 però surt gairebé de franc i fa la partida molt més còmoda.
- [x] 22 tests de la lògica del torn + checklist manual a `apps/web/README.md`.

### Criteris d'acceptació (verificats)

- Partida completa jugable contra 1, 2 i 3 bots sense errors de consola. ✔
  Verificat amb Chromium: les tres partides arriben al final i mostren la
  puntuació de tothom.
- És impossible fer trampes des de la UI. ✔ Verificat un per un: sortida inicial
  de 9 punts → *«la sortida inicial demana 30 punts i n'has jugat 9»*; jugada
  d'una sola fitxa → *«una jugada necessita com a mínim 3 fitxes»*; i una fitxa
  que ja era a la taula no es pot endur al faristol.
- La partida sempre pot acabar. ✔ Les tres partides de prova han acabat per
  bloqueig amb el sac buit, i el marcador suma zero (+420 −121 −299).
- `typecheck`, `test` i `build` en verd. ✔ (74 core + 22 web; 212 kB, 67 kB gzip)

### Problemes trobats

- [2026-08-22] El botó «+ Jugada nova» portava la classe `meld`, així que
  comptava com una jugada més: en col·locar-hi fitxes, cadascuna anava a una
  jugada nova en comptes d'ajuntar-se. Ho va destapar la prova de fer una
  sortida inicial vàlida al navegador. Resolt separant-lo (`new-meld` sol): no
  és una jugada, és el botó per crear-ne una.
- [2026-08-22] Els efectes de React s'executen dues vegades en mode estricte i
  el bot podia jugar dos cops el mateix torn. Resolt amb el `clearTimeout` del
  cleanup i una comprovació dins de `setGame`, que és qui té l'estat de debò.
- [2026-08-22] En treure una fitxa d'una jugada que es queda buida, la jugada
  desapareix i les següents es desplacen, així que l'índex de destinació que
  venia de la interfície ja no assenyalava el mateix lloc. Detectat escrivint
  els tests de `moveTile`; resolt amb `adjustIndex` i cobert amb un test propi.

### Limitacions conegudes (per a fases següents)

- `insertSmart` tria la primera posició que fa vàlida la jugada, que no sempre
  és la que l'usuari vol en casos ambigus. L'arrossegar i deixar anar de la
  Fase 5 donarà control exacte.
- ~~La `key` de cada jugada depèn de les seves fitxes~~ — **resolt a la Fase 5**:
  ara la clau és la posició, així afegir una fitxa a una jugada ja no en torna a
  muntar el component ni s'endú l'animació.

---

## Fase 4 — Cicle adaptatiu complet a la web

**Estat**: ✅ Feta (2026-08-22)

**Objectiu**: la dificultat s'adapta de debò a l'experiència del jugador: el
perfil viu al navegador, es proposa la partida segons l'Elo i cada resultat
l'actualitza.

### Tasques

- [x] A Inici, mode «Oponents automàtics» per defecte: `suggestOpponents`
      tria els nivells segons el perfil i `describeSuggestion` ho explica;
      «Prefereixo triar-los jo» passa a manual partint de la proposta.
- [x] En acabar cada partida, `useRecordResult` la registra **una sola vegada**
      amb els nivells realment jugats i la desa de seguida; el resultat mostra
      com ha canviat l'habilitat (p. ex. «1100 → 1070 (−30)»).
- [x] Pantalla d'Estadístiques: habilitat, partides, victòries i percentatge;
      gràfic d'evolució i historial complet (rivals, resultat, data).
- [x] Reiniciar el perfil amb confirmació en dos passos (`reset()` al hook).
- [x] Tests d'integració del cicle amb `MemoryStore`, inclosa una partida jugada
      de debò pel motor de punta a punta (7 tests nous, 29 en total a la web).

### Criteris d'acceptació (verificats)

- Dues partides seguides mouen l'habilitat i el canvi es conserva en tancar i
  reobrir. ✔ Verificat amb Chromium: 1100 → 1070 → 1041, amb les dues partides
  a l'historial i els rivals que s'havien jugat de debò.
- La proposta puja amb l'habilitat. ✔ Amb un perfil nou proposa «Novell, Fàcil»
  («Fàcil» amb un sol rival); posant l'habilitat a 1600 passa a «Avançat,
  Expert» («Expert» amb un sol rival).
- `typecheck`, `test` i `build` en verd. ✔ (74 core + 29 web; 218 kB, 69 kB gzip)
- Extra: el gràfic i l'historial aguanten 24 partides sense desbordar ni estirar
  la pàgina, i es poden recórrer amb el teclat.

### Problemes trobats

- [2026-08-22] El criteri deia que un perfil nou (1100) hauria de proposar
  «fàcil/mitjà», però amb **dos** rivals proposa **Novell i Fàcil**: 1100 queda
  just entre Fàcil (1000) i Mitjà (1200), i l'empat es resol cap avall (decisió
  ja documentada als riscos), i a sobre amb dos rivals la regla és «un per sota
  i un al nivell». No s'ha tocat: fa que les primeres partides siguin planeres i
  el jugador pugi de pressa, que és el que es vol en començar. Si es prefereix
  que estiguin igualades des del primer moment, la regla a canviar és la de dos
  rivals a `suggestOpponents` (passar de `[main-1, main]` a `[main, main+1]`).
- [2026-08-22] El perfil canvia d'identitat a cada render, així que posar-lo a
  les dependències de l'efecte que registra el resultat el feia córrer sense
  parar. Resolt llegint-lo per referència, de manera que l'efecte només depèn
  de la partida; el registre queda blindat, a més, per l'estat ja comptat.
- [2026-08-22] Els colors d'accent de la interfície no passen els controls de la
  guia de visualització com a color de dades (en tema clar la croma queda per
  sota del mínim i en fosc la lluminositat se'n va del marc). El gràfic fa
  servir `#0d9488`, que passa els sis controls sobre les dues superfícies i és
  de la mateixa família.

---

## Fase 5 — Experiència d'usuari i polit

**Estat**: ✅ Feta (2026-08-22)

**Objectiu**: que jugar-hi sigui còmode i agradable a ordinador i a mòbil.

### Tasques

- [x] Disseny responsiu i interacció tàctil: fitxes de 44 px de costat, taula i
      faristol amb desplaçament propi, botons del torn de 44 px d'alçada.
- [x] Arrossegar i deixar anar amb esdeveniments de punter (`useDragTile`), que
      funcionen igual amb ratolí i amb dit. El «tria i col·loca» a clics de la
      Fase 3 continua sent l'alternativa accessible per teclat, amb un botó
      «Torna la fitxa al faristol» per al cas que el faristol sigui buit.
- [x] Animacions curtes en robar, en guanyar i a les fitxes que acaba de baixar
      un bot, totes desactivades amb `prefers-reduced-motion`.
- [x] Partida en curs desada a cada moviment i oferta de continuar-la en tornar
      a obrir, amb validació del que hi ha desat (`state/savedGame.ts`).
- [x] ~~Ordenar el faristol (per color / per número)~~ — avançat a la Fase 3.
- [x] Ajuda opcional: marca les fitxes de la mà que poden formar jugada
      (`findRackMelds`), calculada només quan està encesa.
- [x] Accessibilitat: mides de toc, focus visible, `aria-live` per al canvi de
      torn i `role="alert"` per als errors, etiquetes a totes les fitxes.
- [x] Revisió de rendiment amb mesures reals.
- [x] Extra: tota la taula és zona per crear jugada nova, i la clau de cada
      jugada passa a ser la posició (resol la limitació apuntada a la Fase 3).

### Criteris d'acceptació (verificats)

- Partida completa jugable amb comoditat en un mòbil. ✔ Verificat en un Pixel 5
  emulat (393 px): partida sencera a base de tocs, arrossegament amb el dit,
  fitxes de 44×56 px, botons de 44 px i cap desbordament horitzontal.
- Tancar la pestanya a mitja partida i continuar-la. ✔ Es reprèn al mateix torn
  i amb les mateixes fitxes a la mà; en acabar-se, deixa d'oferir-se.
- `typecheck`, `test` i `build` en verd. ✔ (74 core + 36 web; 223 kB, 71 kB gzip)
- Rendiment: la resposta del torn **no es degrada** a mesura que creix la taula
  (90 ms el primer torn per escalfament; després 40–55 ms estables fins a 31
  fitxes a la taula). Inclou el temps d'anada i tornada de l'automatització, així
  que el treball real de la interfície és força menor.
- Tema fosc i moviment reduït comprovats: contrast de 6,3:1 al número de la
  fitxa i animacions efectivament desactivades.

### Problemes trobats

- [2026-08-22] Els botons del torn feien 42 px d'alçada i l'enllaç «Deixar la
  partida» només 24: per sota dels 44 recomanats per al tacte. Detectat
  mesurant-los en el mòbil emulat; resolt amb una alçada mínima en pantalles
  petites.
- [2026-08-22] **Compromís del tacte**: per poder arrossegar amb el dit cal
  `touch-action: none` a les fitxes, i això impedeix desplaçar la pàgina
  lliscant just damunt d'una fitxa. S'ha compensat donant desplaçament propi a
  la taula i al faristol, i mantenint el «tria i col·loca» a tocs, que no
  necessita arrossegar gens. Queda anotat perquè és una decisió, no un descuit.
- [2026-08-22] Una escala llarga no cap en una pantalla estreta i desquadrava la
  pàgina. Resolt fent que la taula es desplaci per dins, sense partir les
  jugades.
- [2026-08-22] Una primera mesura de rendiment no valia res: la partida
  s'acabava abans d'omplir-se la taula i es mesurava amb la taula buida.
  Repetida seguint la mida de la taula a cada torn, que és el que es volia
  saber.

---

## Fase 6 — Motor avançat (solver òptim i regles pendents)

**Estat**: ✅ Feta (2026-08-22)

**Objectiu**: apujar el sostre de la IA i completar les variants de regles
apuntades com a pendents a `docs/REGLES.md` i `docs/ARQUITECTURA.md`.

### Tasques

- [x] **Solver amb reordenació de taula** (`ai/rearrange.ts`): reparteix de nou
      totes les fitxes de la taula més les que calgui de la mà, quedant-se'n a
      la mà les mínimes. Treballa amb recomptes per color i número (les còpies
      són intercanviables) i recorre les caselles en ordre fix, de manera que
      cada repartiment es genera una sola vegada. Sostre de nodes i comprovació
      de la proposta abans de fer-la servir.
- [x] Escales amb joker també als **extrems**.
- [x] **Intercanvi de joker**: comprovat que ja funcionava sense cap regla nova
      (vegeu *Problemes trobats*), i fixat amb tests.
- [x] Elo amb **marge de resultat** (`marginFromPoints`), connectat a la web des
      de la puntuació final.
- [x] *Rubber banding* opcional (`rubberBandedMistakeRate`), desactivat per
      defecte i amb casella pròpia a la pantalla d'inici.
- [x] `docs/` actualitzats i simulador ampliat amb temps de decisió i mode duel.

### Criteris d'acceptació (verificats)

- Tests nous per a cada regla i per al solver. ✔ 97 tests al motor (abans 81):
  reordenació, intercanvi de joker, marge d'Elo i ajust dins de la partida.
- L'expert nou guanya clarament més que l'antic. ✔ Mesurat de dues maneres:
  - Duel directe a 200 partides amb el mateix repartiment i alternant qui
    comença: **200–0** per a l'expert amb reordenació.
  - Contra Mitjà i Novell, 100 partides amb les mateixes llavors: **92%** de
    victòries amb reordenació contra **56%** sense (el 56% és el control que
    confirma que l'expert antic segueix jugant com abans).
- El torn de l'expert no arriba a ~1 s. ✔ Mitjana 9 ms, p95 60 ms, pitjor
  **176 ms** en 100 partides.
- `typecheck` i `test` en verd. ✔ (97 core + 36 web)
- API pública: `recordGame` accepta ara `boolean | GameOutcome` (compatible amb
  el que hi havia), `decideAiMove` té un quart paràmetre d'opcions, i s'hi
  exporten `bestRearrangement`, `marginFromPoints` i `rubberBandedMistakeRate`.

### Problemes trobats

- [2026-08-22] **L'intercanvi de joker ja funcionava.** En anar a implementar-lo
  es va veure que surt sol de com està plantejat el moviment de jugar: com que
  es valida la taula sencera resultant, substituir el joker per la fitxa de debò
  i tornar-lo a col·locar és una reordenació més. I les dues restriccions de la
  regla oficial ja hi eren: no te'l pots endur a la mà (`TILE_REMOVED`) i no el
  pots tocar abans d'obrir (`REARRANGE_BEFORE_OPENING`). No s'hi ha afegit cap
  codi d'error nou: hauria estat inventar-se una restricció per tenir-la.
- [2026-08-22] Un duel 200–0 fa desconfiar. S'hi va fer un control: l'expert
  sense reordenació, contra Mitjà i Novell, guanya el 56% de les partides, molt
  a prop del 59% que donava a la Fase 1. Per tant no estava trencat, i el 200–0
  és real: en un cara a cara l'avantatge s'acumula a cada torn.
- [2026-08-22] Arreglar els jokers als extrems de les escales va abaixar
  lleugerament l'expert antic (59% → 56%) perquè també enforteix el nivell
  mitjà, que és el seu rival directe. És el comportament esperat, no una
  regressió.
- [2026-08-22] `pkill -f vite` matava el propi intèrpret d'ordres, perquè la
  seva línia també conté «vite». Anotat perquè no torni a passar: cal filtrar
  per `node.*vite`.

---

## Fase 7 — Desplegament

**Estat**: ✅ Feta (2026-08-22)

**Objectiu**: el joc és públic en una URL i s'hi pot jugar des de qualsevol
dispositiu.

### Tasques

- [x] Build estàtic de producció amb la `base` a `/rummikub/`, configurable amb
      `BASE_PATH` sense tocar codi.
- [x] Desplegament automàtic a **GitHub Pages** (triat per l'usuari) a cada
      canvi que arriba a `main`, amb el desplegament oficial de Pages.
- [x] CI a cada push i pull request: tipus, tests, build i proves de navegador.
- [x] **37 proves de navegador** (Playwright) que substitueixen la checklist
      manual de la Fase 3, executades en escriptori i mòbil contra el build de
      producció servit a `/rummikub/`.
- [x] PWA: manifest, icones i service worker per jugar sense connexió.
- [x] READMEs amb l'enllaç públic, com publicar i com provar-ho.

### Criteris d'acceptació (verificats)

- La URL pública carrega i s'hi juga una partida sencera. ✔ **Publicat i
  verificat** el 2026-08-22. Com que el navegador d'aquest entorn no pot sortir
  a internet (curl sí), es van baixar un per un els fitxers que serveix
  `https://segueix.github.io/rummikub/` i es van provar en un navegador:
  partida sencera fins al final, habilitat 1100 → 1062, perfil conservat entre
  visites, cap error de consola, bé en mòbil, manifest descarregable i joc
  obrint-se amb la xarxa tallada. La resposta de la URL (200 i els fitxers
  correctes sota `/rummikub/assets/`) es va comprovar amb curl.
- El perfil persisteix entre visites. ✔ Prova pròpia a `e2e/perfil.spec.ts`,
  inclosa la represa d'una partida a mitges.
- La CI falla si es trenca un test. ✔ Comprovat sense fer trampes: es va rompre
  una asserció a posta i `npm test` va sortir amb codi 1, que és el que fa
  fallar el pas de la CI.
- La CI funciona de debò, no només sobre el paper. ✔ La primera execució als
  servidors de GitHub va passar sencera en poc més d'un minut: tipus, tests,
  build, instal·lació de Chromium i les 39 proves de navegador.
- Extra: es pot jugar **sense connexió** un cop visitat (prova amb la xarxa
  tallada) i instal·lar com a aplicació (manifest i icones comprovats).

### Dos publicadors alhora: el problema que va costar més

Amb la font de Pages en «Deploy from a branch», **cada canvi a `main` engega dos
desplegaments**: el d'aquest projecte i el generador antic de Jekyll. Els dos
publiquen al mateix lloc i guanya el que acaba l'últim.

Es va veure comparant les hores de la fusió de la PR núm. 4: el desplegament del
joc va acabar a les 21:24:04 i el de Jekyll a les 21:24:11, set segons més tard.
Per això el joc va aparèixer un moment i després va tornar a sortir el README.

La solució és canviar la font a «GitHub Actions», que apaga el generador antic.
El flux ho demana ell mateix amb `enablement: true`, però si el permís no basta
s'ha de fer des de *Settings → Pages*.

**Símptoma per reconèixer-ho una altra vegada**: el lloc publicat és el README
convertit en pàgina i, a Actions, cada canvi a `main` té dues execucions de
desplegament en comptes d'una.

### Com va anar la primera publicació

Dues coses no es podien fer des del codi, i les va fer l'usuari: portar els
canvis a `main` i posar la font de Pages a «GitHub Actions».

Amb això encara no n'hi va haver prou: després de la fusió, el flux
`desplega.yml` constava com a registrat i actiu però **no havia produït cap
execució**, i el lloc continuava sent el README convertit amb Jekyll. Es va
llançar a mà (*Actions → Desplega a GitHub Pages → Run workflow*) i va publicar
correctament en 30 segons. Els canvis següents a `main` sí que l'engeguen.

### Problemes trobats

- [2026-08-22] `vite preview` compta com a `serve`, no com a `build`, així que
  amb la `base` posada només per al build servia el lloc des de l'arrel mentre
  els fitxers generats apuntaven a `/rummikub/`: **totes** les proves de
  navegador fallaven de cop. Resolt aplicant la base també a `preview`, cosa que
  a més fa que les proves comprovin exactament el que es publica.
- [2026-08-22] La prova de l'ajuda partia d'una premissa fràgil: una mà de 14
  fitxes a l'atzar pot no tenir cap jugada possible, i llavors no marcar-ne cap
  és el comportament correcte. Resolt robant fitxes fins que n'hi hagi alguna.
- [2026-08-22] `pkill -f vite` matava el propi intèrpret d'ordres (la seva línia
  també conté «vite»). Ja anotat a la Fase 6; aquí va tornar a passar. La manera
  segura és filtrar per port: `lsof -t -i:4173`.
- [2026-08-22] La documentació deia que calia «activar Pages» perquè el
  repositori no el tenia. En comprovar-ho va resultar que **ja hi estava
  activat**, amb la font antiga per branca, servint el README amb Jekyll. La
  passa que cal no és activar-lo sinó **canviar-ne la font**. Corregit als
  READMEs: la diferència importa, perquè amb la instrucció antiga l'usuari
  hauria buscat un interruptor que ja estava encès.
- [2026-08-22] **El primer desplegament no es va engegar sol.** Un cop fusionat
  a `main` i amb la font canviada, `desplega.yml` figurava actiu però sense cap
  execució, i el lloc seguia sent el de Jekyll. Llançant-lo a mà des d'Actions
  va publicar sense problemes. Queda documentat al README perquè, si torna a
  passar amb un flux acabat d'afegir, se sàpiga que la sortida és el botó «Run
  workflow» i no tornar a tocar la configuració.
- [2026-08-22] **El joc publicat va tornar enrere tot sol.** No era cap error
  del desplegament: amb la font de Pages en mode branca, cada canvi a `main`
  engega també el generador de Jekyll, i com que acaba uns segons més tard,
  sobreescriu el joc amb el README. Diagnosticat comparant les hores de les
  dues execucions. Afegit `enablement: true` perquè el flux demani la font
  correcta, i documentat el símptoma al README.
- [2026-08-22] El navegador d'aquest entorn no pot sortir a internet (ni amb el
  proxy configurat: `ERR_CONNECTION_RESET`), tot i que `curl` sí que hi surt.
  Per verificar la publicació de debò es van baixar amb curl els fitxers que
  serveix Pages, es van servir en local i s'hi van fer les proves. Comprova el
  que s'ha publicat, però no el camí de xarxa; això últim es va comprovar amb
  curl (codi 200 i els fitxers correctes).

---

## El projecte, acabat

Les set fases estan fetes. Si es reprèn el projecte, això és el que hi ha
apuntat com a següent pas natural, per ordre de profit:

- **Estratègia a llarg termini de la IA**: ara maximitza les fitxes del torn
  actual, sense guardar-se'n per a jugades futures ni comptar les del rival.
- **Perfils múltiples** al mateix dispositiu (`ProfileRepository` ja ho suporta,
  només cal interfície).
- **Rondes encadenades** amb marcador acumulat: la puntuació ja suma zero, que
  és el que ho fa possible.
- Límit de temps per torn.

### Problemes trobats

*(cap encara)*

---

## Millores després de les fases

Feina demanada un cop tancades les set fases. S'apunta aquí perquè aquest
document continuï sent l'estat de la veritat, amb el mateix protocol: criteris
comprovats de debò i problemes registrats.

### Targetes per compartir la Partida del dia i el Tretigis ✅ Feta (2026-12-06)

- [x] Cada modalitat té una adreça pròpia, amb títol, descripció i imatge de
      1200 × 630 píxels ja a l'HTML, sense JavaScript per llegir la targeta.
- [x] Els botons de compartir conserven el resultat o la invitació i ara fan
      servir l'adreça de la modalitat. Els enllaços antics amb `?partida=` continuen funcionant.
- [x] El service worker desa les entrades per separat i manté el joc operatiu
      sense connexió; verificat en ordinador i mòbil.

**Criteris d'acceptació (verificats)**: `npm run typecheck`, `npm test`,
`npm run build` i 26 proves de navegador (ordinador i mòbil) de compartir,
Partida del dia i Tretigis.

### Explicar com s'obre ✅ Feta (2026-08-22)

Un jugador va provar d'obrir amb un 6 i dos 12 («sumen 30») i el joc li va
respondre «en portes 0» i «una jugada necessita com a mínim 3 fitxes». Les dues
coses eren certes —6+12+12 no és ni grup ni escala, i les fitxes li havien quedat
en caixes separades— però cap de les dues ho explicava.

- [x] «Com es juga (i com s'obre)» a la pantalla d'inici, amb exemples fets amb
      fitxes de debò, inclòs el cas que enganya.
- [x] Durant el torn, la pista de la sortida inicial diu **per què** les jugades
      marcades en vermell no sumen punts.

**Criteris d'acceptació (verificats)**: dues proves de navegador noves, una per a
l'explicació de l'inici i una per al cas real del jugador.

### Qui ha jugat què ✅ Feta (2026-08-22)

Demanat pel jugador: «marca amb un recuadre la peça que he robat a la jugada.
Dona un color a cada bot i posa un marc del color del bot en el moment que posi
un grup nou de peces, si aquest és modificat que perdi el color del marc o es
posi el del bot que ha fet la modificació.»

- [x] La fitxa acabada de robar es marca al faristol fins que tornes a jugar o a
      robar.
- [x] Un color per bot, a la llista de jugadors i al marc de les seves jugades.
- [x] Una jugada modificada passa al color de qui la modifica, i perd el marc si
      qui la toca ets tu (el color és dels bots).
- [x] Els colors es desen amb la partida, perquè continuar-la no els faci perdre.

**Criteris d'acceptació (verificats)**:

- `npm test` en verd (147 tests, 14 de nous) i `npm run typecheck` net.
- `npm run test:e2e` en verd: 53 proves de navegador, 10 de noves (5 × 2
  projectes), en escriptori i mòbil sobre el build de producció.
- Comprovat també mirant-ho: captures de la partida amb tema clar i fosc, amb
  fitxa robada marcada i jugades de dos bots diferents.

**Decisió**: qui ha jugat cada jugada **no entra al motor**. `packages/core` es
manté pur i sense estat que no siguin regles; la web ho dedueix comparant la
taula d'abans i la de després de cada moviment (`apps/web/src/game/meldOwners.ts`).

### Vermell i taronja que es distingeixin ✅ Feta (2026-08-22)

Demanat pel jugador: «fes que els números vermells siguin més intensos i els
taronges un pel més grocs, són difícil de diferenciar a la pantalla actualment».
Tenia raó i es pot mesurar: els dos colors estaven a ΔE 23, i a ΔE 6 amb
daltonisme simulat, que és tant com dir el mateix color.

- [x] Vermell més intens i fosc (`#cc0000`), que a sobre contrasta més amb el
      crema de la fitxa que abans: 5.5:1 en comptes de 4.5:1.
- [x] Taronja cap al groc (`#c47504`), amb el mateix contrast d'abans (3.3:1).

**Criteris d'acceptació (verificats)**: la distància entre els dos colors passa
de ΔE 23 a 46 (de 6 a 13 amb daltonisme), cap dels dos no perd contrast, i tots
dos continuen lluny del blau i del negre. Comprovat també mirant-ho, amb una mà
de vermells i taronges alternats en tema clar i fosc.

### Problemes trobats

- [2026-08-22] **Identificar una jugada per la posició no serveix.** Una jugada
  es proposa reordenant la taula sencera, així que els índexs ballen a cada
  moviment i el color hauria saltat de jugada. Resolt identificant-la per les
  seves fitxes (els ids, ordenats): una jugada que no ha canviat conserva el
  color encara que canviï de lloc, i una de modificada és una altra jugada, que
  és justament el que es vol.
- [2026-08-22] **Continuar una partida deixava la taula sense colors**, perquè
  els autors no són estat del motor i no es desaven. Semblava un error, no una
  limitació. Resolt desant-los amb la partida, validats a part: si vénen
  malmesos es descarten i la partida es continua igual.
- [2026-08-22] **La primera tria de colors no passava el test del daltonisme**:
  violeta i verd sobre fons fosc quedaven a ΔE 21 amb deuteranopia simulada, o
  sigui pràcticament iguals. Resolt mesurant contrast i separació de tots els
  candidats i quedant-se amb fúcsia/oliva/blau (mínim ΔE 36 en clar i 33 en
  fosc). El nom del bot també surt en text, que no depèn de veure el color.
- [2026-08-22] Una prova nova esperava el torn del jugador mirant si el botó
  «Acabar jugada» estava actiu, i aquest només s'activa quan hi ha canvis al
  torn. Resolt esperant la línia de torn, que és qui ho diu de debò.
- [2026-08-22] **Fer el taronja més groc li treia contrast**: com més groc, més
  clar, i menys es veu sobre el crema de la fitxa. Els candidats més grocs
  baixaven de 3:1, que és el mínim per a un número d'aquesta mida. Resolt
  abaixant-ne la lluminositat a mesura que se'n pujava el to, fins a trobar-ne
  un de prou groc que manté el contrast d'abans.

---

### Taula de joc a pantalla completa, amb rivals amb cara i ulls ✅ Feta (2026-08-23)

Demanat pel jugador: disseny en horitzontal amb el faristol a sota i la taula a
sobre ocupant el màxim sense desplaçament; bots amb nom (un planter de 20-30 que
canvien a cada partida) i avatar propi; i un aspecte de joc professional,
sobretot la taula on es posen les fitxes.

- [x] La partida ocupa tota la pantalla: la taula es queda l'espai que sobra,
      el faristol és sempre a baix i la pàgina no es desplaça mai (les úniques
      zones amb desplaçament propi són la taula i el faristol, si mai calen).
- [x] Les fitxes de la taula són un pèl més petites que les del faristol: hi
      caben més jugades a la vista; el faristol conserva els 44 px de toc.
- [x] Planter de 24 personatges amb nom i avatar (`game/bots.ts`); cada partida
      en tria de diferents a l'atzar. El nom viatja dins de l'estat del motor
      (que només hi veu una cadena), així que les partides desades conserven els
      seus rivals; l'avatar es dedueix del nom i no cal desar-lo.
- [x] Taula de feltre verd i faristol de fusta, fitxes amb relleu, jugadors en
      targetes amb avatar i anell del seu color, i botons amb una mica de cos.

**Criteris d'acceptació (verificats)**:

- Les 57 proves de navegador en verd (4 de noves: rivals amb nom i avatar
  diferents, i partida encaixada a la pantalla sense desplaçament de pàgina),
  en escriptori i mòbil sobre el build de producció. 102 tests de unitat.
- Mirat amb captures en tema clar, fosc i mòbil vertical: res no desborda i
  tots els estats es distingeixen (fitxa robada, marcs de bots, jugada
  invàlida, destinacions).

**Decisions**:

- El feltre és fosc en tots dos temes, com una taula de debò; per això tot el
  que s'hi posa a sobre fa servir sempre versions clares dels colors (variables
  amb sufix `-taula`). Els marcs dels bots sobre feltre són les versions
  clares encara que el tema sigui clar.
- La fitxa robada passa de marcar-se amb el color d'acció a marcar-se en
  **daurat**: sobre la fusta del faristol el torquesa es confonia amb la fitxa
  triada, i el daurat no el fa servir res més.
- El planter és a la web, no al motor: per al motor el nom d'un jugador és una
  cadena i prou, i així ha de continuar.

### Problemes trobats

- [2026-08-23] Una partida desada d'una versió anterior porta bots que es diuen
  «Bot 1»: no són al planter i no tindrien avatar. Resolt amb un avatar de
  recanvi (🤖) per a qualsevol nom desconegut, amb test.
- [2026-08-23] El botó «+ Jugada nova» heretava el relleu nou dels botons i
  semblava un botó d'acció flotant sobre el feltre. Resolt traient-li l'ombra:
  és una zona per deixar-hi fitxes, no una ordre.

### Botons del torn amb icona i mòbil apaïsat ✅ Feta (2026-08-23)

Demanat pel jugador: els quatre botons del torn en una sola línia amb icones
estil aplicació, i que la partida s'adapti al mòbil posat en horitzontal.

- [x] Els botons van sempre en una sola línia, amb icona de traç (SVG en línia,
      `components/icons.tsx`, sense cap llibreria) i rètol; quan el rètol no hi
      cap, s'amaga i queda la icona, com en una app. El nom accessible el porta
      `aria-label`, així no canvia mai (i les proves tampoc).
- [x] «Robar fitxa» i «Passar torn» tenen icona diferent: una fitxa amb un més,
      i l'avanç de torn.
- [x] Mòbil apaïsat (`orientation: landscape` i poca alçada): jugadors reduïts
      a avatar i compte, faristol en una sola filera amb desplaçament
      horitzontal, fitxes de taula més menudes i botons només amb icona. La
      taula es queda la resta de l'alçada i la pàgina no es desplaça.

**Criteris d'acceptació (verificats)**: 60 proves de navegador en verd (3 de
noves: botons en una sola línia a totes les mides amb el nom intacte, i partida
encaixada al mòbil apaïsat de 851×393 amb botons de 44 px). Comprovat amb
captures en escriptori, mòbil vertical i mòbil apaïsat.

**Decisió**: el nom dels botons viu a `aria-label` i el rètol visible és
decoratiu. Si el rètol s'amagués amb `display: none` sense `aria-label`, el
botó es quedaria sense nom accessible: no és una finor, és el que fa que
amagar-lo sigui possible.

### Problemes trobats

*(cap: el canvi ha sortit net a la primera passada de proves)*

### El mòbil no girava, i el gir amb un botó ✅ Feta (2026-08-23)

El jugador va veure que al mòbil el joc no es posava en horitzontal ni girant
el telèfon, i va demanar també un botó de gir al costat dels quatre del torn, i
que els noms dels bots es veiessin (en apaïsat s'havien amagat per estalviar
espai).

**El perquè no girava**: el manifest de l'aplicació portava
`"orientation": "portrait"` des que es va crear, així que l'app instal·lada
quedava clavada en vertical per molt que girés el telèfon. No era cap misteri
de CSS: era una línia de configuració.

- [x] `orientation: "any"` al manifest: l'app gira amb el telèfon.
- [x] Botó «Gira la pantalla» a la dreta dels quatre del torn, amb la seva
      icona: posa el joc a pantalla completa (el bloqueig d'orientació ho
      demana) i gira a l'orientació contrària; tornar-lo a prémer ho desfà.
      Només surt on pot funcionar (pantalla tàctil i navegador amb
      `screen.orientation.lock`); als iPhone no hi és, i girar el telèfon fa
      el mateix.
- [x] Els noms dels bots tornen a veure's en apaïsat, en lletra menuda.

**Criteris d'acceptació (verificats)**: 62 proves de navegador en verd (el botó
surt al projecte de mòbil i no al d'escriptori, prémer-lo no peta encara que
l'emulador no pugui girar, i el recompte de botons és 5 al mòbil i 4 a
l'escriptori). Captures en vertical i apaïsat amb el botó al seu lloc.

### Problemes trobats

- [2026-08-23] **El bloqueig d'orientació no és un gir de CSS**: girar la
  interfície per transformació hauria trencat l'arrossegament (coordenades del
  punter). S'ha fet amb l'API d'orientació de debò, acceptant que on no hi és
  (iPhone) el botó no surti: val més un botó que no surt que un que no fa res.
- [2026-08-23] TypeScript ja no declara `screen.orientation.lock` (massa
  navegadors sense suport): es comprova en temps d'execució i es tipa a mà.

### Directes a la taula: menú del jugador i rivals amb nom d'usuari ✅ Feta (2026-08-23)

Demanat pel jugador: fora la pantalla d'inici (l'app entra directament a la
partida), bots amb nom d'usuari i avatars més vistosos, faristol sense títol
(el compte de fitxes al costat d'«Ordena») i sense «ajuda'm», i tot el que era
a l'inici —nom, nivell, partida nova, historial— en un desplegable que s'obre
tocant el teu jugador.

- [x] L'app entra directament a la taula: si hi ha partida a mig jugar es
      continua sola, i si no se'n reparteix una amb els rivals que toquen per
      l'habilitat. El perfil es crea sol el primer cop («Jugador») i el nom es
      canvia des del menú.
- [x] Menú del jugador (`components/PlayerMenu.tsx`): nom, nombre de rivals,
      nivell (automàtic o fixat), «Partida nova», «Historial» i «Com es juga».
- [x] Planter refet amb noms d'usuari (GuineuAstuta, PolpVuitMans, MussolSavi…)
      i avatars amb degradat de colors propi de cada personatge; l'anell
      conserva el color de taula del bot, que és el que lliga amb els marcs.
- [x] Faristol: fora el títol i l'ajuda; «Ordena: … · N fitxes».
- [x] L'historial (abans «Estadístiques») porta el retorn a la partida i el
      reinici del perfil, que vivia a l'inici.
- [x] Fora el botó «Deixar la partida»: la seva destinació ja no existeix;
      «Partida nova» i «Historial» viuen al menú. Queden 3 botons de torn
      (4 al mòbil, amb el gir).

**Criteris d'acceptació (verificats)**: 60 proves de navegador en verd amb el
flux nou (entrada directa, nom pel menú, partida nova des del menú, historial
amb retorn, reinici que torna a crear el perfil de zero, regles dins del menú)
i 102 tests de unitat. Captures de taula i menú.

**Decisions**:

- **La partida no es desmunta en anar a l'historial**: es pinta a sobre i es
  torna exactament on era, sense passar pel desat.
- **El nom del teu jugador surt del perfil, no de l'estat de la partida**: així
  canviar-lo al menú es veu a l'instant; l'estat del motor conserva el nom amb
  què va començar la partida.
- La configuració viva de la partida (rivals, adaptació) es guarda a la
  pantalla de joc (`currentSetup`), perquè una partida nova des del menú quedi
  ben registrada al perfil i ben desada.

### Problemes trobats

- [2026-08-23] **Les proves que injectaven una partida desada van petar**: ara
  l'app reparteix una partida només arribar i la desa a cada moviment, així que
  esborrar o injectar `localStorage` després de carregar era una cursa contra
  els bots (que amb `VITE_BOT_DELAY=0` juguen a l'instant i sobreescrivien la
  partida injectada abans del `reload`). Resolt amb `addInitScript`: la llavor
  s'hi posa abans que l'app arrenqui, amb un senyal perquè una recàrrega dins
  de la mateixa prova no ho torni a esborrar.

### Amb el dit: lliscar desplaça, mantenir premut arrossega ✅ Feta (2026-08-23)

El jugador va topar amb un mur: amb el tacte no es podia desplaçar la taula, i
les fitxes no es podien portar a jugades que no fossin a la pantalla. La causa
era el `touch-action: none` de les fitxes: qualsevol lliscada que comencés
sobre una fitxa quedava segrestada per l'arrossegament — i amb la taula plena,
tot són fitxes.

- [x] Les fitxes ja no porten `touch-action: none`: lliscar-hi per sobre
      desplaça la taula o el faristol amb normalitat, també amb una fitxa
      triada.
- [x] Amb el dit, la fitxa s'agafa **mantenint-la premuda un instant** (180 ms
      quiet), com a les apps; una vibració curta ho confirma on n'hi ha. A
      partir d'aquí el dit se l'enduu i el desplaçament queda frenat (aturant
      el `touchmove` amb un oient no passiu, que és l'única manera un cop
      descartat el `touch-action`).
- [x] Amb el ratolí res no canvia: moure's uns píxels amb el botó premut ja és
      arrossegar, com sempre.

**Criteris d'acceptació (verificats)**: prova de navegador amb tocs de debò
(CDP) sobre una taula de 25 jugades que no cap a la pantalla — la lliscada que
comença sobre una fitxa desplaça la taula i no s'enduu res; mantenir premut
aixeca la fitxa, arrossegar-la no desplaça, i la fitxa acaba dins de la jugada.
61 proves en verd.

### Problemes trobats

- [2026-08-23] **La inèrcia del desplaçament va embrutar la prova**: després
  d'una lliscada, la taula continua rodant uns instants pel seu compte, i la
  comprovació de «no s'ha desplaçat durant l'arrossegament» veia el cua d'aquell
  impuls. Resolt esperant que la inèrcia mori abans de la segona part de la
  prova. És cosa de la prova, no del joc.
- [2026-08-23] El manteniment podia acabar en menú contextual a Android o en
  selecció de text a iOS. Resolt aturant el `contextmenu` mentre hi ha gest en
  marxa i amb `user-select: none` i `-webkit-touch-callout: none` a la fitxa.

### Color i integració: menú, final de partida i historial ✅ Feta (2026-08-24)

Demanat pel jugador: que el menú del jugador, la pantalla de final de partida i
l'historial tinguin més color i lliguin més amb el joc.

- [x] **Firma comuna**: una franja amb els quatre colors de les fitxes obre les
      tres superfícies (`.franja-fitxes`), amb versions clares al tema fosc.
- [x] **Menú**: avatar gran al costat del nom, i la configuració de la partida
      en una capsa tenyida del color d'acció.
- [x] **Final de partida**: trofeu gran si guanyes (amb la targeta enllustrada
      d'or), l'avatar del bot guanyador si perds; marcador amb l'avatar de cada
      jugador, corona al guanyador i punts com a xapes (verd qui suma, vermell
      apagat qui resta); el canvi d'habilitat en una banda destacada.
- [x] **Historial**: capçalera amb avatar i nom, rajoles d'estadístiques amb un
      color d'identitat cadascuna (habilitat, partides, victòries, percentatge),
      àrea suau sota la línia del gràfic, i resultats de l'historial com a xapes
      amb la vora de la fila del mateix color.

**Criteris d'acceptació (verificats)**: les 61 proves de navegador continuen en
verd sense tocar-ne cap (el redisseny no canvia cap selector ni cap text que es
comprovi), i captures de les tres superfícies en tema clar i fosc.

**Decisió (de la guia de visualització)**: a les rajoles i al marcador, el color
porta la identitat (vores, fons tenyits, xapes) i **els números van sempre amb
el color del text**: el que s'ha de llegir no es tenyeix.

### Problemes trobats

- [2026-08-24] **La variable d'identitat de les rajoles no s'aplicava**: el
  valor per defecte era a `.stats div` (especificitat 0,1,1) i les classes
  `.stat-*` (0,1,0) no el podien guanyar. Resolt posant el valor per defecte al
  pare `.stats`: l'herència sí que cedeix davant d'una regla pròpia de
  l'element, la especificitat no.

### El marc de colors marca només l'últim moviment ✅ Feta (2026-08-24)

Demanat pel jugador: que el marc del color del bot surti només a les peces
mogudes en el darrer moviment, i també a la jugada que baixa el jugador.

- [x] `updateOwners` deixa de conservar l'autoria antiga: després de cada
      moviment només queden marcades les jugades noves o modificades d'aquell
      moviment, atribuïdes a qui l'ha fet. Robar o passar (cap fitxa moguda) no
      esborra res: l'últim moviment amb fitxes continua sent el d'abans.
- [x] Les jugades que baixa el jugador també porten marc, amb el seu color
      d'acció (`data-bot="0"` → torquesa de taula). Tocar una jugada marcada
      durant el torn li continua traient el marc a l'instant.

**Criteris d'acceptació (verificats)**: 63 proves de navegador en verd — les
del marc reescrites al comportament nou (tots els marcs de la taula són d'un
sol moviment i d'un sol color; la jugada baixada pel jugador porta el marc 0) i
13 tests de unitat de `meldOwners` (2 de nous: les marques d'abans s'esborren,
i un moviment sense fitxes no esborra res).

### Problemes trobats

- [2026-08-24] **Un localitzador «viu» de Playwright va emmascarar el canvi**:
  la prova de tocar una jugada marcada la buscava per `[data-bot]`, i quan la
  jugada tocada perdia el marc, el localitzador saltava tot sol a una altra que
  encara el tenia. Resolt fixant l'objectiu per posició abans de tocar-lo.

### Canvi de nom: de «rummikub» a «Remigi» ✅ Feta (2026-08-24)

«RUMMIKUB» és una marca registrada, i encara que el projecte no en faci negoci,
fer servir la marca com a nom d'un joc públic pot fer creure que és l'oficial.
El jugador va triar **Remigi** — el nom tradicional de la família del rummy—,
i la descripció diu «rummy de fitxes», que és el genèric i no és de ningú.

- [x] Nom visible: títol de la pestanya, manifest de l'app (nom, nom curt i
      descripció).
- [x] Noms interns: paquets `@remigi/core` i `@remigi/web` amb tots els
      imports, ruta base `/remigi/`, memòria cau del service worker i claus
      del navegador.
- [x] **Migració de dades**: les claus velles (`rummikub:profile:local`,
      `rummikub:game`) es copien un sol cop a les noves en arrencar i
      s'esborren; ningú no perd el perfil ni la partida a mitges pel canvi de
      nom (`storage/migrate.ts`, amb tests).
- [x] Documentació i adreces actualitzades a `/remigi/`. Les mencions del nom
      antic al registre històric d'aquest document es queden: expliquen fets.

**Pendent de l'usuari**: reanomenar el repositori a GitHub (`rummikub` →
`remigi`). Quan ho faci, l'adreça de Pages passa a `/remigi/` tota sola (la
ruta base del build surt del nom del repositori) i cal tornar a desplegar.
L'app instal·lada al mòbil apunta a l'adreça antiga i s'haurà de tornar a
instal·lar.

### Problemes trobats

*(cap: el canvi ha sortit net, amb la migració coberta per tests)*

### Més taula, torn visible i gestos ben educats ✅ Feta (2026-08-24)

Cinc demandes del jugador i un informe d'error, en una passada:

- [x] **Més espai per a la taula**: la capçalera del faristol («Ordena…») més
      prima, i els botons del torn més prims on el punter és fi (on es toca amb
      el dit conserven els 44 px, amb regla pròpia a cada mode i una de
      seguretat per a `pointer: coarse`).
- [x] **Apaïsat amb barra lateral**: els jugadors passen a una columna a
      l'esquerra (targetes apilades i línia de torn a sota) i la taula es queda
      tota l'alçada. Fet amb una graella dins del bloc apaïsat.
- [x] **El canvi de torn es veu venir**: la pausa dels bots puja a 3 segons i,
      mentre duren, al mig de la pantalla hi ha l'avís amb l'avatar i el nom
      del bot i «està jugant…». No rep clics (`pointer-events: none`) i és
      decoratiu: la línia de torn ja ho anuncia als lectors de pantalla.
- [x] **El gest d'enrere d'Android no s'endú la partida**: a l'app instal·lada
      es planta una entrada d'historial i es replanta a cada intent; a la
      pestanya del navegador es respecta l'enrere, i el gest de la vora i el
      d'arrossegar per refrescar els frena `overscroll-behavior: none`.
- [x] **L'informe de «fitxes soles al tauler sense error»**: el motor és
      estanc — `applyPlay` valida cada jugada de la taula proposada abans
      d'acceptar res, i ara hi ha un test de regressió que ho fixa amb el cas
      exacte de l'informe (un 10 sol i una parella). El que es veia era la
      còpia de treball del torn del jugador, on les fitxes soles són legals
      fins a «Acabar jugada»; el que faltava era que es veiés: el marc vermell
      passa a 2 px amb lluïssor, i fora de l'obertura també surt la pista que
      explica què cal fer amb les jugades en vermell.

**Criteris d'acceptació (verificats)**: 157 tests i 63 proves de navegador en
verd; captures de la barra lateral en apaïsat, de les fitxes soles ben marcades
amb la pista nova, i de l'avís de torn sobre el build de producció (amb la
pausa real de 3 segons).

### Problemes trobats

- [2026-08-24] **La barra lateral no s'aplicava**: la regla base
  `.app-joc .game` (0,2,0) guanyava el `.game` del bloc apaïsat (0,1,0) i la
  graella no entrava mai — la línia de torn quedava esclafada. Resolt fent
  servir el selector complet dins del bloc. Mateixa lliçó que les rajoles de
  l'historial: dins d'un media query l'especificitat compta igual.

### Apaïsat: la taula s'ho queda tot ✅ Feta (2026-08-25)

Proposta demanada pel jugador (amb captura del seu mòbil): que en apaïsat la
taula es vegi molt més gran i s'hi puguin veure totes les fitxes, amagant els
usuaris de l'esquerra i reduint l'espai sobre el faristol i els botons.

- [x] La columna de jugadors desapareix: els jugadors **floten sobre el
      feltre** com a fitxetes translúcides (avatar i compte de fitxes; el nom
      ja el diu l'avís de torn de 3 segons), amb la línia de torn com a
      píndola a la dreta. La teva fitxeta continua obrint el menú.
- [x] La fila d'«Ordena» no hi és en apaïsat (queda en vertical i escriptori).
- [x] Els botons del torn passen **al costat del faristol**, no a sota: la
      fila de baix és faristol + botons, i la taula guanya tota aquella alçada.
- [x] Resultat: la taula ocupa tota l'amplada i més de mitja alçada de la
      pantalla (fixat amb asserts: ≥93% i ≥55%).

**Criteris d'acceptació (verificats)**: 63 proves de navegador en verd, amb la
d'apaïsat reforçada (mides mínimes de la taula, tira flotant sobre el feltre,
«Ordena» amagat); captures a la mida del mòbil de l'usuari (969×432) i al
Pixel 5 girat, amb 9 jugades a la taula i el faristol ple.

### Problemes trobats

- [2026-08-25] **El menú del jugador va quedar sense tacte**: la tira flotant
  porta `pointer-events: none` perquè el feltre de sota continuï rebent tocs, i
  el menú, que n'és fill, ho heretava — no es podia clicar «Desa el nom». La
  prova d'apaïsat el va caçar. Resolt retornant `pointer-events: auto` al menú
  i al seu fons.

### Ordenació en apaïsat, fitxes grans a l'ordinador i adaptació tancada ✅ Feta (2026-08-25)

Tres demandes del jugador:

- [x] **«números / colors» sobre els botons en apaïsat**: l'estat d'ordenació
      del faristol puja a `GameScreen` i es controla des de dos llocs — la
      capçalera de sempre (vertical i escriptori) i el bloc compacte
      `.sort-mini` sobre els botons (només apaïsat). Tocar l'opció activa la
      desfà (torna a «com està»).
- [x] **Fitxes de taula més grans a l'ordinador**: 2,95 × 3,85 rem — més grans
      que les del faristol i tot; en pantalles petites i apaïsat, els seus
      blocs les tornen a empetitir. Fixat amb un assert (≥45 px d'amplada).
- [x] **El sistema adaptatiu, tancat**: ja existia (Elo + proposta de rivals),
      però «Una altra partida» repetia els mateixos rivals per sempre. Ara la
      configuració porta el tret `auto` i, quan és actiu, **cada partida nova
      surt de l'habilitat d'aquell moment**, també des del final de partida —
      que a més anuncia els rivals següents («El joc s'adapta a tu: els
      pròxims rivals seran…»).

**Criteris d'acceptació (verificats)**: 64 proves de navegador en verd — les
noves: l'ordenació compacta apaïsada mana de debò sobre el faristol (es
comprova l'ordre de les fitxes), les fitxes de taula d'escriptori fan ≥45 px, i
el final de partida anuncia els pròxims rivals.

### Problemes trobats

*(cap: la migració de l'estat d'ordenació i el tret `auto` han sortit nets)*

### El nivell del jugador, a la vista ✅ Feta (2026-08-25)

Demanat pel jugador: veure a dalt a la dreta el nivell que té assignat, amb el
nom entre parèntesis (Novell, Fàcil…), perquè es vegi pujar i baixar amb els
resultats.

- [x] `state/playerLevel.ts`: el nivell «amb nom» del jugador és el nivell de
      bot amb l'habilitat més propera a la seva, amb el mateix criteri d'empat
      que el motor (en cas de dubte, el més fluix). Amb tests.
- [x] A dalt a la dreta, al costat de la línia de torn: «Nivell 1100 (Fàcil)».
      En apaïsat és una píndola com la del torn; el menú del jugador també
      afegeix el nom del nivell a la línia d'habilitat.

**Criteris d'acceptació (verificats)**: 66 proves de navegador i 160 tests en
verd (la prova nova comprova el text exacte amb l'habilitat inicial), i
captures d'escriptori i apaïsat.

### Problemes trobats

*(cap)*

### Nivell propi i nivell dels rivals, sense confusió ✅ Feta (2026-08-25)

El jugador va assenyalar que en triar una dificultat no quedava clar si
s'aplicava de debò, i que es barrejava el seu nivell amb el que triava. Dues
arrels: el menú deia «Nivell:» a seques (semblava el nivell propi) i, en
reobrir-lo, sempre tornava a mostrar «automàtic» encara que haguessis fixat
una dificultat.

- [x] El menú diu **«Nivell dels rivals»**, les opcions fixes porten
      «(fixat)», i en triar-ne una surt la confirmació: «Rivals fixats a X: no
      canviaran encara que el teu nivell es mogui. S'aplica a la partida
      nova». En automàtic, la proposta diu també que aniran canviant amb tu.
- [x] **El menú recorda la tria**: s'obre mostrant el mode de la partida en
      curs (el nivell fixat o «automàtic»), llegit de la configuració viva.
- [x] **A dalt a la dreta es diferencien els dos nivells**: sempre el teu
      («Nivell 1100 (Fàcil)») i, només si els has fixat, «· rivals fixats:
      Mitjà». En automàtic no es diu res dels rivals: s'adapten sols.
- [x] El final de partida, en mode fixat, ho recorda i diu com tornar a
      l'automàtic.

**Criteris d'acceptació (verificats)**: 68 proves de navegador en verd; la
nova recorre el cicle sencer — fixar Mitjà (confirmació al menú, píndola de
dalt, etiqueta del bot, menú que ho recorda en reobrir-se) i tornar a
l'automàtic (la píndola calla).

### Problemes trobats

*(cap: el gruix era d'etiquetes i d'estat que no es rellegia)*

### Fitxes al gust i escales que s'endrecen soles ✅ Feta (2026-08-26)

Dues demandes del jugador:

- [x] **Aspecte de les fitxes a triar**, al menú del jugador: crema amb el
      número de color (com fins ara) o **fitxa del color amb el número blanc**.
      Es tria mirant (dues mostres reals, la triada amb l'anell d'acció), és
      una preferència del dispositiu (localStorage, `state/useTileStyle.ts`) i
      s'aplica amb una classe a l'arrel: tot el que és per fitxa (`--tinta`)
      continua manant, només canvia on s'aplica el color.
- [x] **Les escales s'endrecen soles mentre es construeixen**. `insertSmart`
      ja col·locava bé la fitxa quan la jugada resultant era vàlida; el forat
      era el material d'escala a mig fer (1-2 fitxes, o desordenat), on cap
      ordre no és «vàlid» i tot s'apilava per ordre d'arribada. Ara, si el que
      hi ha és material d'escala (mateix color, valors sense repetir),
      s'ordena per valor amb els jokers omplint forats (i els que sobren
      allarguen per on es pot, 13 inclòs). Els grups no es toquen: el seu
      ordre no vol dir res.

**Criteris d'acceptació (verificats)**: 165 tests (5 de nous per a
l'endreçament, jokers inclosos) i 72 proves de navegador en verd — les noves:
baixar 7-5-6 desordenats acaba en 5-6-7 sense marca d'error, i la tria de
fitxes canvia el color del número a l'instant i sobreviu a recarregar.

### Problemes trobats

*(cap)*

### Tres retocs al menú del jugador ✅ Feta (2026-08-26)

- [x] **La mostra clàssica ja no es contagia**: amb l'estil invertit actiu, la
      classe de l'arrel arribava per herència fins a les mostres del menú i
      totes dues es veien invertides — no sabies què triaves en tornar enrere.
      La mostra clàssica porta ara una regla pròpia més específica que la
      desfà.
- [x] **«Desa el nom» sense desplaçament al mòbil**: en pantalla estreta el
      camp del nom ocupa la fila sencera i el botó queda a sota, a l'esquerra.
- [x] **«Tanca la finestra» a baix de tot** del menú, d'amplada sencera, a més
      del toc fora de sempre.

**Criteris d'acceptació (verificats)**: 72 proves de navegador en verd — la
de l'estil de fitxes comprova ara també que, amb l'invertit actiu, la mostra
clàssica continua clàssica i que el botó de baix tanca el menú. Captures del
menú al mòbil, a dalt i a baix.

### Problemes trobats

- [2026-08-26] La prova reobria el menú després de triar l'estil, però el menú
  ja quedava obert i el clic el tancava (o el fons l'interceptava). La prova
  s'ha adaptat al comportament real: triar l'estil no tanca el menú.

### Prémer una fitxa al mòbil no selecciona text ✅ Feta (2026-08-26)

- [x] **Selecció de text fora de la partida**: les fitxes ja eren
      no-seleccionables, però la selecció llarga del mòbil s'estén al text
      seleccionable més proper — mantenir premuda una fitxa (o fallar-la per un
      pèl) acabava seleccionant noms de jugadors, «Ordena:» o la línia del
      torn. Ara tota la pantalla de joc (`.app-joc`) porta `user-select: none`
      (amb les variants `-webkit-`), `-webkit-touch-callout: none` i
      `-webkit-tap-highlight-color: transparent`.
- [x] **Els camps d'escriure segueixen vius**: `input` i `textarea` dins de la
      partida tornen a `user-select: text` explícitament, que a WebKit
      l'herència del `none` els deixaria sense cursor de selecció.

**Criteris d'acceptació (verificats)**: 73 proves de navegador en verd. La
nova (projecte mòbil) comprova per estil calculat que jugadors, «Ordena:» i
les jugades de la taula són `user-select: none`, fa un manteniment llarg de
debò (CDP, 700 ms) sobre una fitxa de la taula i confirma que no queda res
seleccionat, i que el camp del nom del menú continua sent `text`.

### El repàs: quiz de les oportunitats perdudes ✅ Feta (2026-08-26)

- [x] **Detecció** (`missedChances.ts`): cada cop que el jugador roba (o
      passa) havent-hi jugada possible, se'n guarda el moment sencer — taula,
      faristol, torn, si havia obert — i la millor jugada trobada. Busca amb
      `chooseBestPlay` sense limitacions (jokers, allargaments i reordenació:
      el mateix que el nivell expert). Es desa amb la partida
      (`SavedGame.misses`, validat com els autors) i sobreviu a recarregar.
- [x] **La crida del final**: el resum diu «N cops has robat fitxa quan hi
      havia jugada possible» amb el botó «Fes el quiz del repàs»; si no t'has
      deixat res, felicita (`.quiz-crida` / `.quiz-crida-neta`).
- [x] **El quiz** (`QuizScreen.tsx`): cada oportunitat torna a posar aquella
      taula i aquell faristol **sobre el mateix tauler de sempre** (BoardView,
      feltre, faristol de fusta, tocar i arrossegar): l'intent es corregeix
      amb el mateix `applyMove` del motor (cap regla duplicada, errors amb les
      seves paraules), «Mostra la solució» ensenya la jugada en acció (les
      fitxes cauen il·luminades al tauler, `fitxa-revelada` +
      `acabada-de-jugar`) i el resum final compta trobades i ensenyades.
- [x] **Apaïsat**: la capçalera del repàs flota sobre el feltre com la tira de
      jugadors (`.quiz-cap` amb `pointer-events: auto`).

### Problemes trobats

- Cap: el disseny va sortir net a la primera perquè tot era reutilitzable
  (BoardView pur, `turnDraft` pur, `useDragTile` genèric, `chooseBestPlay`
  amb `playerIndex` qualsevol). La partida sintètica d'un sol jugador i sense
  sac (`stateFromMiss`) passa per `applyMove` sense tocs: només `createGame`
  exigeix 2+ jugadors.

### El repàs sense repeticions i amb marcs d'origen ✅ Feta (2026-08-26)

- [x] **La mateixa jugada perduda no s'apunta dos cops** (`addMiss`): robar
      torn rere torn amb el mateix grup a la mà apuntava el mateix error cada
      vegada. La identitat d'una oportunitat és el conjunt de fitxes del
      faristol que baixava (`missKey`); es guarda el primer torn, i els
      següents només si la jugada possible ha canviat (s'hi ha sumat una altra
      errada o la taula permet més coses).
- [x] **Marcs d'origen al quiz**: quan la jugada està feta (trobada o
      ensenyada), cada fitxa porta marc segons d'on venia — turquesa
      (`--accent-taula`, el color de les teves jugades) per a les del
      faristol, daurat sòlid (`--robada`) per a les que ja eren a la taula i
      la jugada recol·locava; les que no es movien no porten res. La regla de
      «moguda» (`movedBoardTileIds`): una fitxa no s'ha mogut si la seva
      jugada d'origen sobreviu sencera dins de la mateixa jugada nova (encara
      que creixi); si s'ha desfet, totes les seves fitxes compten com a
      mogudes. Els textos del quiz diuen els colors i els comptes.
- [x] **Ferramenta**: `TileView` accepta `mark` ('played' | 'moved', amb nota
      per als lectors de pantalla) i `MeldView`/`BoardView` passen un
      `marks: Map`. El sac de `entraAmbPartida` (e2e) ara es pot triar (`sac`).

**Criteris d'acceptació (verificats)**: 174 tests (dedupe amb creixement
d'oportunitat, allargar-no-mou, reordenació que mou l'escala sencera) i 79
proves de navegador: el camí llarg ara roba tres cops (el segon idèntic no
s'apunta: 2 al repàs, no 3) i comprova els marcs `played`/`moved` a la
trobada i a la solució; una prova nova força la reordenació (grup de sets +
escala 8-11 desfent la 7-8-9) i comprova 4 turqueses, 3 daurades i la
llegenda. Captures amb els dos marcs.

### Formes per al daltonisme, quiz guiat amb correcció i desfer/refer ✅ Feta (2026-08-26)

- [x] **Forma del color a cada fitxa** (`ColorShape` a TileView): al racó de
      dalt a la dreta, petita i en `currentColor` — triangle el vermell,
      cercle el blau, quadrat el negre, rombe el taronja — perquè amb
      daltonisme els colors també es distingeixin. En `em`, escala amb la
      fitxa; els jokers no en porten. Les mostres del menú també la duen.
- [x] **Estil per defecte capgirat** (`useTileStyle`): ara surt la fitxa de
      color amb número i forma en blanc; la clàssica (crema amb número i
      forma del color) queda com a alternativa. La tria desada es respecta;
      la mostra predeterminada va primera al menú.
- [x] **Quiz guiat**: la pista diu quantes fitxes baixava la jugada, les
      marca (turquesa al faristol, daurat les de la taula que caldrà
      recol·locar) i el comptador va dient quantes queden per col·locar.
- [x] **Correcció verd/vermell**: «Comprova» valida amb el motor i després
      corregeix contra la millor jugada — marc gruixut verd
      (`--encert-taula`) les fitxes amb les mateixes companyes que a la
      solució (`meldKeysByTile`), vermell gruixut les que no; el text compta
      encertades, mal col·locades i pendents. «Corregeix» (llapis) torna a
      l'intent sense perdre res; cada oportunitat compta com a trobada un
      sol cop (`scored`).
- [x] **Desfer i refer de debò**: l'intent és una història de passos
      (`history` + `cursor`); «Desfés» i «Refés» van moviment a moviment, i
      un moviment nou després de desfer estronca el que hi havia per davant.

### Problemes trobats

- [2026-08-26] Les fitxes marcades porten la nota al `aria-label` («9 blau
  (baixava del faristol)»), i el selector exacte `[aria-label="9 blau"]` de
  `baixaGrup` no les troba: dins del quiz les proves cliquen amb el prefix
  (`[aria-label^="9 blau"]`). El primer `.rack .tile` d'una partida real pot
  ser un joker (sense color ni forma): les proves d'estil trien
  `:not(.tile-joker)`.

**Criteris d'acceptació (verificats)**: 174 tests i 81 proves de navegador.
Les d'estil comproven el blanc per defecte, la forma a cada numèrica (14 −
jokers), les mostres immunes en tots dos sentits i la persistència del
clàssic triat. La del quiz fa el cicle sencer: comptador 3→2→3→2 amb
desfer/refer, error del motor a mitges, «Perfecte!» amb 3 verds, grup de
tres on tocava el de quatre (0 verds, 3 vermells, 1 pendent), «Corregeix» i
4 verds, i resum «2 de 2» sense comptar dos cops la corregida.

### Jeroglífics de debò: interrelacionats, sense regals, i col·lecció al menú ✅ Feta (2026-08-27)

- [x] **Un jeroglífic ha de valer la pena** (`detectMissedChances`, plural):
      la millor jugada es parteix en grups interrelacionats — jugades de la
      solució que comparteixen fitxes d'una mateixa jugada original van
      juntes (union-find sobre les jugades canviades) — i cada grup és un
      trencaclosques independent amb la seva solució (la resta de la taula,
      intacta, també per validar-la amb el motor). Els grups d'una sola
      fitxa (el quart color d'un grup, allargar una escala amb una fitxa) es
      descarten: mínim 2 fitxes. Abans d'obrir no es parteix res: els 30
      punts lliguen totes les jugades noves.
- [x] **Dedupe per grup**: `addMiss` ja treballa amb la clau del grup
      (fitxes del faristol que baixa); el mateix grup en torns diferents
      només s'apunta el primer cop, i si creix (s'hi suma una altra errada)
      és un jeroglífic nou.
- [x] **Col·lecció persistent** (`useJeroglifics`, `remigi:jeroglifics`):
      cada jeroglífic nou de la partida va també a la col·lecció (dedupe per
      clau, els 30 més nous). Amb 3 o més, el menú del jugador ofereix
      «Jeroglífics (N)» al costat de «Partida nova»: jugar o fer
      jeroglífics, en qualsevol moment; la partida continua viva a sota.
- [x] **Rebatejat a la interfície**: crida del final («N'han sortit N
      jeroglífics»), capçalera («Jeroglífic i de N»), resum («N'has resolt X
      de N») i botons; `QuizScreen` pren `closeLabel` («Torna al resum» /
      «Torna a la partida»).

### Problemes trobats

- Cap de nou; la partició en grups va encaixar amb la resta perquè la
  solució de cada grup continua sent una taula sencera legal (les jugades no
  tocades hi són tal qual), i tot el que ja hi havia (marcs, comptador,
  correcció, validació amb el motor) funciona per diferència entre taula i
  solució sense saber res de la partició.

**Criteris d'acceptació (verificats)**: 176 tests (el quart color i
l'allargament d'una fitxa no són jeroglífics; dues fitxes que s'aguanten sí;
grups independents separats i cadascun legal; el regal del costat no
s'endú l'escala; la sortida sencera com un sol jeroglífic) i 83 proves de
navegador, amb una de nova: col·lecció de 3 sembrada, «Jeroglífics (3)» al
menú, se n'obre el primer i es torna a la partida.

### Respostes alternatives bones, i el tauler del jeroglífic net ✅ Feta (2026-08-27)

- [x] **Una resposta correcta val encara que no sigui la programada**: si
      l'intent és legal i baixa tantes fitxes com la millor jugada (o més),
      és «Perfecte!» — tot verd, res de vermell — encara que l'arranjament
      sigui un altre (partir l'escala de sis en dues de tres, o fer-ho amb
      altres fitxes de la mà). El text distingeix els tres casos: clavada a
      la solució, «per un altre camí igual de bo», o «més i tot». La
      comparació fitxa a fitxa amb la solució queda només com a pista quan
      la resposta es queda curta.
- [x] **Cap marc previ sobre la taula**: mentre proves el jeroglífic, només
      les teves fitxes (faristol) van marcades en turquesa; les de la taula
      queden netes — dins de la partida els marcs de taula volen dir altres
      coses (autors, robada) i confonien. L'avís que caldrà recol·locar el
      diu el text de la pista; el marc daurat es queda per a «Mostra la
      solució».

**Criteris d'acceptació (verificats)**: 176 tests i 85 proves de navegador,
amb una de nova: l'escala de sis partida en dues de tres és «Perfecte!» amb
6 verds, sense «Corregeix» ni «Mostra la solució»; i la del jeroglífic amb
recol·locació comprova que durant la prova el tauler no porta cap marc
(0 daurats, 0 turqueses a la taula) i que la solució ensenyada sí.

### El ✓ verd d'encert, i marcs fitxa a fitxa només per als bots ✅ Feta (2026-08-27)

- [x] **Símbol verd de correcte al mig de la pantalla** (`.quiz-encert`): en
      resoldre un jeroglífic (legal + tantes fitxes com la millor jugada),
      un gran ✓ dins d'un cercle verd apareix centrat, com l'avís de torn
      (fix, sense clics, decoratiu), amb un pop d'entrada i esvaïment sol
      (1,5 s). Es neteja en canviar de jeroglífic o mirar la solució.
- [x] **Marcs del tauler, fitxa a fitxa i només dels bots**
      (`meldOwners.ts` reescrit): fora els marcs de jugada sencera
      (`.meld.owned`); ara cada fitxa que un bot acaba de posar porta el marc
      del seu color individualment (`.board .tile[data-bot]`) — si només ha
      allargat una escala, només es marca la fitxa afegida. La clau és
      l'identificador de la fitxa, així que el marc la segueix encara que la
      taula es reordeni o el jugador la mogui al seu torn. Les jugades del
      jugador humà no es marquen (només netegen les marques velles), i robar
      o passar no esborra res. El desat (`SavedGame.owners`) conserva la
      forma `[string, number][]`: claus velles de jugada simplement no
      casen i les partides antigues es reprenen sense marc.

### Problemes trobats

- Cap; el canvi de granularitat va sortir net perquè el color per `--marc`
  ja anava per selector d'atribut (`.board [data-bot='N']`), que serveix
  igual per a fitxes que per a jugades.

**Criteris d'acceptació (verificats)**: 172 tests (updateOwners reescrit:
allargar marca només l'afegida, l'humà neteja, la reordenació del bot marca
només les de la seva mà) i 85 proves de navegador reescrites: un sol bot per
moviment i cap `.meld[data-bot]`, les teves jugades sense marc, la partida
represa amb autors per fitxa, el marc que segueix la fitxa quan tu jugues, i
el `.quiz-encert` visible en resoldre (al camí normal i a l'alternatiu).

### El «glitch» de robar i rebre quatre fitxes ✅ Feta (2026-08-27)

- [x] **Diagnòstic**: el motor roba sempre exactament una fitxa (cobert pels
      tests de nucli). El que passava: «Robar fitxa» estava actiu amb
      l'esborrany a mitges, la robada s'aplicava sobre l'estat del motor
      (que no veu l'esborrany) i el torn següent totes les fitxes que el
      jugador tenia col·locades sense acabar la jugada tornaven de cop al
      faristol juntament amb la robada — la il·lusió de «m'han donat 4 o 5
      fitxes noves», sobretot al final de partida, quan es fan proves.
- [x] **Arranjament** (`useGame.draw`): amb canvis a l'esborrany
      (`hasChanges`), robar no roba — surt l'avís «Tens fitxes a mig
      col·locar: acaba la jugada o desfés els canvis abans de robar», i no
      es perd ni es guanya res, com a la taula de debò. Reordenar només
      fitxes de la taula (sense baixar-ne cap) no bloqueja: allà robar
      restaura la taula i no toca el faristol.

**Criteris d'acceptació (verificats)**: 171 tests i 87 proves de navegador,
amb la regressió nova: col·locar una fitxa, robar → avís i res no es mou
(faristol 3, taula 1, torn teu); desfer canvis i robar → una fitxa i només
una, amb la marca de robada.

### Invariants del motor i actualització automàtica de l'app ✅ Feta (2026-08-27)

- [x] **Prova d'invariants** (`core/test/invariants.test.ts`): 5 partides
      senceres simulades (3 jugadors, expert amb reordenació inclòs) i, a
      cada moviment: robar dona exactament una fitxa (cap amb el sac buit) al
      faristol de qui roba i a ningú més, el sac baixa d'una, i el conjunt
      global de fitxes és sempre el mateix — cap duplicada, cap perduda. Si
      això passa, qualsevol «m'han donat quatre fitxes» és percepció de la
      interfície, no del motor.
- [x] **L'app instal·lada s'actualitza sola** (`main.tsx`): el registre del
      service worker ara comprova si hi ha versió nova cada cop que l'app
      torna a ser visible (`registration.update()` a `visibilitychange`), i
      quan la versió nova pren el control (skipWaiting + claim) la pàgina es
      recarrega un sol cop — la partida es desa a cada moviment, així que es
      reprèn on era. El primer registre de la vida no recarrega
      (`hadController`). Abans, una PWA oberta dies seguits no rebia mai les
      correccions publicades: el probable motiu que el glitch de robar «tornés
      a passar» després d'arreglat.

### El motor de la IA, encapsulat i substituïble (remigi-engine) ✅ Feta (2026-08-28)

Demanat pel jugador: abans de cap laboratori d'evolució de la IA, separar-la
completament de la resta de l'app com un **motor independent amb API estable**,
a l'estil Stockfish — sense Campió/Challenger encara, sense self-play, sense
canviar ni una jugada de cap nivell.

- [x] **Capa pública `src/engine/`**: `createEngine({seed|rng})` amb
      `engine.play(state, {playerIndex, level, rubberBanding, overrides,
      maxNodes})` → `{move, engineVersion, level, thinkingTimeMs, nodes,
      searchLimited, rearrangeUsed, foundPlay, tilesPlayed}`, i
      `engine.analyze` (millor jugada sense errors humans, determinista; l'usa
      la detecció de jeroglífics). `ENGINE_VERSION = "1.0.0"` a `version.ts`.
      Les implementacions segueixen modulars a `ai/` — el motor és la porta,
      no una còpia.
- [x] **Diagnòstic sense canviar cap decisió**: `stats` opcional que travessa
      `decideAiMove` → `chooseBestPlay` → `bestRearrangement` (nodes,
      sostre tocat, reordenació usada, jugada trobada), i `maxNodes`
      configurable des de fora.
- [x] **Artefacte `dist/remigi-engine.js`** (`npm run build:engine`): un únic
      fitxer ESM autocontingut (esbuild, plataforma «neutral»: importar res de
      Node o del navegador fa fallar el build), amb `remigi-engine.d.ts` i
      banner de versió. Reproduïble; `dist/` no es versiona.
- [x] **La web i el simulador parlen només amb el motor**: `useGame` fa
      `engine.play`, `missedChances` fa `engine.analyze`, `simulate.ts` crea
      un motor per partida (mateixa llavor → mateixa partida) i imprimeix
      versió i nodes. `decideAiMove`/`chooseBestPlay` queden exportats per
      compatibilitat i tests.
- [x] **Regressió comportamental**: 25 partides de referència (5 nivells × 5
      llavors) capturades ABANS de la refactorització cridant la IA d'abans;
      `engineRegression.test.ts` les torna a jugar per l'API del motor i
      exigeix el mateix moviment a cada torn (hash de trajectòria,
      `test/fixtures/engine-baseline.json`).
- [x] **Tests del motor** (24 de nous): instanciació sense UI, jugada amb
      Node, mateixa llavor = mateixa jugada, novell i expert com abans,
      `play` ≡ `decideAiMove` amb el mateix RNG, diagnòstic de reordenació,
      bundle en memòria sense React/DOM/Node i que juga una partida sencera
      carregat com a mòdul.
- [x] **Prova de fum de l'artefacte** (`npm run smoke:engine -w @remigi/core`):
      Node pelat carrega el `.js` generat, hi juga dues vegades la mateixa
      partida i exigeix resultats idèntics.
- [x] **Docs**: `docs/ENGINE.md` (API, exemples Node i Web Worker, build,
      versionat, què és públic i què intern, com regenerar el baseline) i
      `docs/ARQUITECTURA.md` i README actualitzats.

**Criteris d'acceptació (verificats)**:

- `npm run typecheck`, `npm test` (123 core + 73 web) i `npm run build` en
  verd; `npm run build:engine` genera l'artefacte i `smoke:engine` el fa
  jugar amb Node.
- El simulador (`--games 30 --seed 42` i `--duel 20 --seed 7`) dona
  **exactament els mateixos resultats** abans i després de la refactorització
  (mateixes victòries, mateixes puntuacions, mateixos torns), ara passant per
  l'API del motor.
- Les 25 empremtes de trajectòria del baseline coincideixen moviment a
  moviment amb el que juga el motor nou: cap nivell no ha canviat ni una
  jugada.

**Decisions**:

- **L'artefacte inclou les regles mínimes** (`createGame`, `applyMove`,
  `finalScores`…): el contracte estable del motor és `createEngine` +
  `ENGINE_VERSION`, però un `remigi-engine.js` que pot fer anar partides tot
  sol és el que farà possibles les simulacions massives amb Node pelat.
- **El RNG és del motor, no de la crida**: `createEngine({seed})` arrossega la
  seqüència entre decisions, que és com es reprodueix una partida sencera; per
  a una decisió aïllada es crea un motor nou amb la llavor.
- **Cap Web Worker encara**: l'API és pura i síncrona sobre JSON (res del
  DOM), així que el pas a worker és un embolcall de missatges documentat a
  `docs/ENGINE.md`; fer-lo ara seria codi mort (el pitjor torn de l'expert és
  ~176 ms).

### Problemes trobats

- [2026-08-28] Cap regressió: la migració del simulador i de la web al motor
  ha sortit neta a la primera (sortida del simulador idèntica byte a byte i
  els 196 tests en verd), perquè el motor crida exactament el mateix
  `decideAiMove` de sempre amb el mateix consum de RNG.

### El torn, a mida del mòbil ✅ Feta (2026-08-31)

Demanat pel jugador, tot d'una tirada: «Fes que a mesura que s'hagi omplert el
tauler a la versió mòbil les fitxes es vagin veient més petites per veure-les
totes, fes que el jugador pugui ordenar el dock manualment. Treu el botó de
robar i es robi si no has posat i dones al botó d'avançar que sempre ha d'estar
actiu. Canvia color taronja per groc fort. Fes que quan es seleccioni una fitxa
del dock, només es vegi la selecció d'aquesta. Posa opció de 30, 60 o 120
segons, fes que sigui visible al tauler. Quan s'acabi el temps roba i desfés el
que hagi fet l'usuari si no ho ha validat. Fes que quan juguin els contrincants
sigui més vistós.»

- [x] **Les fitxes de la taula s'encongeixen quan ja no hi caben**
      (`game/boardDensity.ts` i `game/useBoardFit.ts`): després de cada canvi
      de la taula es mesura si el contingut hi cap i es baixa de 3 % en 3 %
      fins al primer pas que hi càpiga tot, amb un terra del 60 %; quan la
      taula es buida, tornen a créixer soles. Amb això, una partida **sencera**
      cap en un mòbil vertical sense desplaçar res, i mentre hi hagi lloc les
      fitxes es queden ben grosses.
- [x] **El faristol el col·loca el jugador** (`game/rackOrder.ts`): arrossegant
      una fitxa fins al seu lloc (amb barra que diu per quin forat entrarà,
      segons la meitat on la deixis) o tocant primer la que mous i després on
      ha d'anar. «Per número» i «per color» deixen de ser modes: escriuen
      l'ordre d'una vegada i després es continua a mà. L'ordre és una llista
      d'identificadors de la **vista** (el motor no en sap res) i es desa amb
      la partida, així que sobreviu al torn, a robar i a tancar la pestanya.
- [x] **Un sol botó tanca el torn**: «Avançar» acaba la jugada si has posat
      fitxes i, si no n'has posat cap, roba (o passa amb el sac buit). No
      s'apaga mai mentre et toqui. El botó de robar ja no hi és — era massa
      fàcil de prémer sense voler.
- [x] **El quart color passa de taronja a groc fort**: `#f5c518` de fitxa amb
      el número gairebé negre (8,4:1) i `#b58900` de tinta sobre el crema de
      les clàssiques (3,1:1). La clau interna continua sent `orange` (és la que
      hi ha desada a totes les partides), però tot el que es veu i es llegeix
      diu **groc**.
- [x] **La selecció és només de la fitxa triada**: triar-ne una ja no encén amb
      marc de ratlles totes les jugades de la taula; la fitxa s'aixeca, creix i
      s'anella, i la destinació només s'assenyala on ets a sobre.
- [x] **Temps per torn de 30, 60 o 120 segons** (o sense límit) al menú del
      jugador, aplicat en calent, amb el **compte enrere sobre el feltre**: un
      anell que es buida i, els últims deu segons, vermell i bategant.
- [x] **Quan s'acaba el temps**, el que tinguessis a mig col·locar torna al
      faristol i es roba (o es passa): la robada s'aplica sobre l'estat del
      motor, que no ha vist mai l'esborrany, i un avís explica què ha passat.
- [x] **El torn dels rivals es veu passar**: l'avís del mig de la pantalla pren
      els colors del bot que juga, amb l'avatar bategant, els punts de «està
      jugant…» i una barra que s'omple amb el temps que s'hi està; les fitxes
      que acaba de posar entren fent un salt amb el seu color; i a la taula
      queda una pastilla que diu què ha fet («GuineuAstuta ha baixat 4
      fitxes») fins que tornes a jugar tu.

**Criteris d'acceptació (verificats)**:

- `npm run typecheck` net, `npm test` en verd (123 del motor i **105** de la
  web, 32 de nous: ordre del faristol, mida de les fitxes de la taula,
  rellotge i temps per torn desat) i `npm run build` correcte.
- `npm run test:e2e` en verd: **102 proves** en escriptori i mòbil sobre el
  build de producció, amb un fitxer nou (`e2e/torn.spec.ts`, 8 proves × 2
  projectes) per al faristol a mà, el rellotge, el temps exhaurit, les fitxes
  que només s'encongeixen quan ja no hi caben i l'avís de l'últim rival.
- Comprovat també mirant-ho, amb captures en mòbil vertical (taula buida i
  taula plena, fitxa triada, temps exhaurit), en apaïsat i en escriptori.

**Decisions**:

- **L'ordre del faristol no entra al motor.** `packages/core` es manté pur: com
  els colors dels autors, l'ordre és informació de la pantalla, i per això viu
  a `GameScreen` i es desa amb la partida (`rackOrder`), no dins de l'estat del
  joc. L'esborrany del torn tampoc no el mira: només li importa quines fitxes
  tens, no en quin ordre.
- **El temps per torn és una preferència del dispositiu**, com l'aspecte de les
  fitxes, i no part de la configuració de la partida: així es canvia en calent
  i no cal començar-ne una de nova per provar-lo. Ve de sèrie a **60 segons**
  perquè la funció es vegi (el jugador la volia visible a la taula), i qui no
  la vulgui té «sense límit» al mateix menú.
- **El temps exhaurit compta com a oportunitat perduda**: si hi havia jugada i
  el rellotge t'ha fet robar, el jeroglífic s'apunta igual que si haguessis
  premut robar. La jugada se t'ha escapat de totes maneres, i el repàs del
  final és justament per veure-la.
- **L'escala de les fitxes es mesura, no es compta.** La primera versió la
  deduïa del nombre de fitxes (previsible i provable sense navegador), però
  encongia amb mig feltre buit: quantes fitxes hi caben depèn de l'amplada,
  dels salts de línia i de la pantalla de cadascú, i això només ho sap el
  navegador. Ara es prova la mida gran i es baixa un pas fins que hi cap tot,
  en un efecte de disposició (mai es pinta la mida equivocada) i escrivint la
  variable CSS a l'element, sense passar per l'estat de React. La part
  decidible —quin pas es tria— continua sent una funció pura i provada
  (`largestFittingScale`).

**Retocs demanats un cop vist a la pantalla**:

- Les fitxes de la taula, **més grosses** (3,2 rem a l'ordinador, 2,65 al mòbil
  i 2,3 en apaïsat, quan abans eren 2,95, 2,2 i 2). Com que ara la mida s'ajusta
  sola, fer-les grosses no treu res: la taula plena s'encongeix igual, i per
  això el terra de l'escala baixa a la meitat (així la fitxa més petita de totes
  continua sent com la de mida natural d'abans, que ja s'havia comprovat que es
  llegia).
- **Fora la pastilla de l'última jugada del rival**: informava, però es menjava
  espai de taula i acabava fent nosa. Del torn dels rivals queden l'avís del mig
  de la pantalla i el salt de les fitxes noves amb el color del bot, que és el
  que es mira de debò. Sobre el feltre només hi queda el rellotge, i més petit.

### Problemes trobats

- [2026-08-31] **La prova del gest de lliscar es va quedar sense taula per
  desplaçar.** Comprovava que amb el dit sobre una fitxa la taula es desplaça,
  i per fer-ho omplia la taula fins que no cabés a la pantalla. Amb les fitxes
  que s'encongeixen, ni 102 fitxes desborden un mòbil vertical: la prova ara fa
  servir un mòbil curt (393×600), on la taula plena continua desbordant i el
  gest torna a tenir sentit.
- [2026-08-31] **La prova del manifest ja fallava abans d'aquesta feina**: el
  commit que va canviar el nom PWA a «Remigi online gratis» (6546c8b) no la va
  actualitzar, i `npm run test:e2e` estava vermell a `main`. Corregida aquí:
  el nom llarg ha de contenir «Remigi» i el curt —el que queda sota la icona
  de l'app— ha de ser exactament «Remigi».
- [2026-08-31] **L'avís de temps exhaurit no s'arribava a llegir.** S'esborrava
  quan et tornava a tocar jugar, i amb rivals ràpids (o amb `VITE_BOT_DELAY=0`
  a les proves) això passava de seguida. Ara s'apaga sol al cap de sis segons,
  independentment de qui jugui.
- [2026-08-31] **Encongir per compte de fitxes encongia massa aviat.** Ho va
  veure el jugador de seguida: «només has de fer les fitxes més petites quan
  estiguin omplint la pantalla». Amb 38 fitxes a la taula ja es veien petites
  tot i que hi cabien de sobres amb mig feltre buit. Resolt canviant el compte
  per la mesura de debò (vegeu la decisió de sobre): fins que la taula no
  desborda, les fitxes es queden a mida natural.
- [2026-08-31] **La prova de la partida sencera es va tornar justa de temps.**
  L'ajudant `robaFinsAlFinal` avançava amb pauses fixes de 20 ms i 400 voltes,
  i amb una mica més de feina per moviment el pressupost no arribava al final
  de la partida. Ara cada volta és un torn: el clic al botó d'avançar s'espera
  sol que torni a ser el teu torn, que és més ràpid i no depèn de rellotges.
- [2026-08-31] **El daurat de la fitxa robada es perdia sobre el groc**: són
  gairebé el mateix color. Sobre les fitxes grogues, els marcs daurats (robada
  i recol·locada) es fosqueixen fins a un to d'or vell; a les clàssiques no cal,
  perquè allà la fitxa és crema.

---

## Riscos coneguts (a vigilar quan toqui)

- ~~**Vite + workspace amb font TS**~~ (Fase 2): **tancat**. `@remigi/core`
  publica `main` apuntant a `src/index.ts` i Vite 8 el transpila com a codi del
  projecte, tant en `dev` com en `build`. No calen àlies ni `optimizeDeps`.
  Compte si algun dia es publica el paquet fora del monorepo: llavors sí que
  caldrà compilar-lo i canviar `main`/`types` cap a `dist`.
- **Cost del solver òptim** (Fase 6): la reordenació completa de taula és
  combinatòria; cal límit de temps/nodes i, si s'escau, executar-lo en un
  Web Worker perquè no bloquegi la UI.
- **localStorage no disponible** (navegació privada, permisos): tots els
  accessos han de degradar a memòria sense trencar la partida (previst a la
  Fase 2).
- **Empat d'Elo entre dos nivells**: `suggestOpponents` tria el més fluix en
  cas d'empat exacte (comportament actual del `closestDifficultyIndex`); és
  intencionat (val més quedar-se curt que passar-se), no ho «arreglis» sense
  motiu.


---

### Torn cronometrat, escales i doble toc ✅ Feta (2026-09-19)

Demanat pel jugador per fer la manipulació de fitxes més natural i evitar que
un final de temps castigui una jugada que ja era correcta.

- [x] Si s'esgota el temps amb una jugada legal a la taula, es confirma i passa
      el torn; només una jugada il·legal es desfà i roba/passsa.
- [x] Treure una fitxa interior d'una escala la parteix en dues jugades.
- [x] Afegir al mig d'una escala una còpia d'un número que ja hi és crea les
      dues escales corresponents (inclòs 1-2-3 + 2 → 1-2 i 2-3).
- [x] Doble toc: busca una jugada compatible; si no n'hi ha i la fitxa és del
      faristol, obre una jugada nova.
- [x] En acabar la partida es desfà el bloqueig horitzontal i es força el retorn
      inicial a vertical abans de mostrar el resum.
- [x] L'avatar del jugador mostra una roda dentada blanca al perímetre per fer
      visible que també és l'accés a configuració.
- [x] Tests unitaris nous per a separació d'escales i destinació automàtica.

**Criteris d'acceptació (verificats)**: CI #85 de la branca
`gpt/millores-torn-escales-doble-toc` en verd: `npm run typecheck`,
`npm test`, build de producció i proves de navegador Playwright.

**Correcció 2026-09-20 — doble toc en mòbil**:

- [x] El límit de 360 ms entre tocs era massa estricte en pantalles tàctils i
      feia que molts dobles tocs naturals es llegissin com dos tocs normals.
- [x] El marge passa a 700 ms mantenint l'exigència que sigui la mateixa fitxa.
- [x] Prova unitària exacta: tres 5 de colors diferents a la taula + el quart 5
      al faristol troba el grup correcte.
- [x] Prova Playwright amb 450 ms entre tocs: el quart 5 surt del faristol i
      s'afegeix automàticament al grup de tres.

**Verificació de la correcció**: CI #93 en verd, incloses les proves de
navegador.

**Ajust addicional 2026-09-20 — estabilitat del segon toc**:

- [x] La fitxa seleccionada ja no es desplaça ni escala després del primer toc.
- [x] L'espai de «+ Jugada nova» queda reservat durant el torn humà perquè fer
      visible el botó no reordeni la geometria de la pantalla.
- [x] L'efecte `:hover` que aixeca 2 px una fitxa només s'aplica a dispositius
      amb `hover: hover` i `pointer: fine`; en tàctil no pot interferir amb
      el segon toc.
- [x] La prova Playwright estabilitza primer l'auto-scroll del navegador i
      comprova que el primer toc no mogui la fitxa.


**Millora 2026-09-20 — fitxa nova dins del faristol ordenat**:

- [x] Si el faristol estava realment ordenat per número, la fitxa robada entra
      directament a la posició numèrica que li correspon.
- [x] Si estava ordenat per color, entra dins del color i número corresponents.
- [x] El criteri triat (número o color) es recorda mentre el jugador no retoca
      el faristol a mà; una recol·locació manual el cancel·la.
- [x] La fitxa conserva el marc de «nova» encara que s'insereixi al mig.
- [x] Cobert amb proves unitàries per número, color i ordre manual, i amb una
      prova Playwright del recorregut real de robar una fitxa.

**Correcció 2026-09-20 — l'ordre per color no pot saltar a números**:

- [x] Es desa explícitament si l'últim criteri triat és `color` o `numero`,
      perquè una disposició pot coincidir accidentalment amb tots dos ordres.
- [x] Una fitxa robada s'insereix dins del color corresponent sense reordenar
      les fitxes que ja hi havia.
- [x] El criteri sobreviu a reprendre la partida; valors desats desconeguts es
      descarten sense perdre la partida.
- [x] Una recol·locació manual del faristol anul·la el criteri automàtic.
- [x] Prova Playwright exacta del cas ambigu: 2 vermell, 5 blau, 9 negre
      ordenats per color + 6 groc ⇒ el 6 queda després del bloc negre, no entre
      el 5 i el 9 per valor.


### Nivell entre dispositius sense compte ✅ Feta (2026-09-20)

Demanat per poder continuar amb una habilitat coherent entre mòbil, tauleta o
ordinador sense Google, compte propi ni servidor de sincronització.

- [x] El menú del jugador permet canviar manualment habilitat, partides i victòries.
- [x] «Comparteix nivell» usa el menú de compartir del navegador; WhatsApp, Keep,
      Telegram, correu, etc. depenen de les apps disponibles al dispositiu.
- [x] «Copia enllaç» dona una alternativa directa quan no hi ha Web Share.
- [x] L'enllaç compartit és sempre
      `https://eltauler.cat/remigi/?nivell=...&partides=...&victories=...`;
      mai no comparteix localhost ni una URL de GitHub Pages.
- [x] En obrir l'enllaç en un altre aparell, Remigi mostra un diàleg d'importació
      amb una sola acció «Importa nivell».
- [x] Després d'importar o cancel·lar, els paràmetres de transferència es treuen
      de la barra d'adreces per evitar repetir la importació en recarregar.
- [x] Es transfereixen els totals necessaris per mantenir el comportament adaptatiu
      (habilitat i nombre de partides) i les victòries per conservar coherents
      els totals; l'historial detallat no es posa dins de l'enllaç.
- [x] Validació contra enllaços manipulats i proves unitàries + Playwright del
      canvi manual i de la importació.

### Doble toc amb Pointer Events — 2026-09-21

- [x] Causa reproduïda: la detecció vivia al `click` de compatibilitat,
      separada del hook de gestos. Un drag, hold o lliscament no invalidava
      `lastTap`: el toc següent podia baixar la fitxa inesperadament. A més,
      dependre del click deixava el toc a mercè del retargeting del navegador.
- [x] Els tocs curts es resolen a `pointerup`, amb `tileId` conservat des de
      `pointerdown`, zona i rellotge monotònic. Es mantenen els 700 ms.
- [x] El mateix hook arbitra toc/drag/scroll, identifica el punter i anul·la
      la seqüència en hold, moviment de drag, cancel·lació o pèrdua de focus.
      Els callbacks actualitzats no desmunten els listeners durant un render.
- [x] Es consumeix en captura el click posterior al gest, fins i tot si el
      render ha canviat el node destinatari. El teclat conserva el clic normal
      i el quiz conserva l'API anterior del hook. Cap canvi visual.
- [x] `findAutoMeldIndex` ja resol correctament el quart 5 i les escales
      parcials: no cal modificar aquesta lògica.
- [x] Playwright amb entrada nativa de ratolí i tacte CDP, coordenades fixes,
      pauses de 90/450/550 ms, desviació de 3–4 px, selecció simple, quart 5,
      jugada nova, escala successiva, drag i lliscament.
- [x] Regressió comprovada contra `main` anterior: fallen el drag entre tocs
      en escriptori i mòbil i el lliscament en mòbil (3 errors); amb la
      correcció passen. No es dona per vàlid només pels tests antics.

**Validació**: typecheck, 245 tests unitaris i build correctes;
Playwright complet: 122 correctes i 8 omeses per plataforma. El Chromium estàndard no arrenca en aquest
contenidor (socket restringit); execució local amb Chromium headless 153.


**Millora 2026-09-21 — prioritat intel·ligent del doble toc**:

- [x] Si durant el torn ja hi ha una jugada nova començada, el doble toc intenta
      completar-la abans de buscar una jugada antiga compatible de la taula.
- [x] Si la jugada en curs no admet la fitxa, el doble toc busca la resta de
      jugades compatibles com fins ara.
- [x] Una còpia repetida al mig d'una escala també es pot aplicar amb doble toc
      i aprofita la partició automàtica existent.
- [x] Moure automàticament una fitxa de la taula només es permet si la jugada
      d'origen continua sent vàlida; el doble toc no deixa enrere grups o
      escales trencats.
- [x] Abans d'haver fet la sortida inicial, el doble toc no reutilitza jugades
      antigues de la taula, però sí que permet continuar jugades noves pròpies.
- [x] Una escala parcial pot començar amb un únic forat (p. ex. 5-7) perquè el
      6 o un joker la puguin completar al doble toc següent.
- [x] Cobert amb proves unitàries i una prova Playwright del cas de prioritat:
      5 iniciat + 6 amb 7-8-9 existent => el 6 va primer amb el 5.

**Millora 2026-12-03 — prioritat de l'última fitxa baixada**:

- [x] Amb doble toc sobre una fitxa del tauler, el joc intenta ajuntar-la
      amb l'última baixada del faristol. Si no encaixen, es busca una altra
      jugada compatible. La fitxa es queda a l'origen si treure-la el trencaria.
- [x] La prioritat segueix l'esborrany del torn en desfer i reprendre una partida.
- [x] Comprovats els tipus, 547 proves unitàries i el build de producció.

---

### Un esglaó entre Avançat i Expert, i un ajust que iguala de debò ✅ Feta (2026-10-04)

Una jugadora guanyava sempre contra dos Avançats i perdia sempre contra dos
Experts sense que li sortís cap jeroglífic. Mesurat amb duels de robots: el que
separava els dos nivells era la reordenació de la taula, que era tot o res
(Expert 100% contra Avançat; Avançat amb reordenació 100% contra Avançat), mentre
que la probabilitat d'error gairebé no afebleix un bot que reordena (expert amb
un 15% d'error: 48–52 contra l'expert perfecte).

- [x] Nou paràmetre `rearrangeRate` (proporció de torns amb reordenació) a
      `AiParams`. L'Avançat passa a reordenar el 20% dels torns
      (`rearrangesTable: true`); l'Expert, el 100%; la resta, mai. El 20% es va
      triar simulant 0,1 / 0,2 / 0,3 (Expert 81% / 74% / 65%) i quedant-se amb
      el que encaixa amb l'Elo (1600 contra 1400 → 76%).
- [x] El dau de la reordenació només es tira si la proporció és entre 0 i 1:
      l'Expert consumeix el RNG igual que abans i juga exactament les mateixes
      partides (el baseline de regressió només canvia per a `advanced`).
- [x] `withOverrides` (a `difficulty.ts`): una substitució que només diu
      `rearrangesTable` vol dir sempre o mai, com abans; la fan servir
      `decideAiMove` i el `level` del motor.
- [x] Ajust dins de la partida: `rubberBandedRearrangeRate` treu un 25% de torns
      amb reordenació per cada fitxa que l'humà va endarrerit (i n'afegeix si va
      davant). `rubberBandedMistakeRate` es manté per als nivells baixos.
- [x] Simulador: `--ladder N` (duels entre nivells consecutius, amb el que n'espera
      l'Elo) i `--rubber N` («humà» d'Avançat contra dos experts, amb ajust i sense).
- [x] `ENGINE_VERSION` 1.0.0 → 1.1.0 (la IA juga diferent). Baseline regenerat.
- [x] Docs: `IA-ADAPTATIVA.md` (taula de nivells i ajust), `ENGINE.md`,
      `ARQUITECTURA.md`.
- [x] Tests: proporció de reordenació (dau dins i fora, expert sempre, mitjà
      mai, cap dau amb 0 o 1, substitucions), ajust de la reordenació i
      monotonia de `rearrangeRate` entre nivells (138 tests al core).

**Validació**: typecheck i tests en verd (138 core + 129 web).
`npm run simulate -- --ladder 200`: Fàcil–Novell 84%, Mitjà–Fàcil 99%,
Avançat–Mitjà 98%, Expert–Avançat **76%** (abans 100%).
`npm run simulate -- --rubber 900 --seed 9`: l'«humà» guanya el 12% sense ajust,
el 12% amb l'ajust antic (només errors) i el **18%** amb el nou.

### Problemes trobats

- [2026-10-04] Limitar la cerca amb `maxNodes` no serveix per afeblir un bot:
  quan s'esgota, la reordenació es descarta sencera (Expert 100% contra un de
  500 nodes). Per això la gradació és una proporció de torns i no un sostre.
- [2026-10-04] Els jeroglífics només surten quan el jugador roba havent-hi
  jugada; una jugada més curta que la millor no es detecta. Queda com a proposta
  («jugades curtes»), no implementada en aquest canvi.
- [2026-10-04] Mitjà–Fàcil (99%) i Avançat–Mitjà (98%) continuen molt per sobre
  del 76% que espera l'Elo. No s'ha tocat perquè no era el cas reportat.

### Nivell continu que busca l'equilibri — 2026-10-08

**Estat**: ✅ Feta (2026-10-08).

- [x] Unificar força adaptativa i número del jugador: després del calibratge
      `rating` mana; els mig graons antics ja no produeixen salts de 100 punts.
- [x] Primera derrota: assignació segons el marge; guanyar a Expert també
      acaba el calibratge a 1600, evitant una escalada indefinida.
- [x] Valoració multijugador: victòria esperada 1/(n+1) contra n rivals iguals.
      K=40 les primeres 10 partides valorades, reducció gradual fins a K=20;
      marge limitat a ±25%. El marge negatiu correspon al faristol propi.
- [x] Motor 1.2.0: `rating` continu, errors i capacitats graduades, sense
      canviar les trajectòries dels cinc nivells fixos. Força congelada amb la
      partida, reutilitzada al motor, desat, historial i càlcul final.
- [x] Mostrar variació del nivell i final de calibratge; compatibilitat amb
      perfils/partides/enllaços antics, conservació i transferència de
      `ratedGames`, reinici sense esborrar totals.
- [x] Simulador reproduïble: `node --import tsx packages/core/src/cli/simulateRatings.ts 80`.
      640 partides completades, amb invariant de conservació de fitxes.
- [x] Tipus i 281 tests unitaris correctes (149 motor + 132 web); build correcte.
      Proves de perfil: 18 correctes entre mòbil i escriptori.
- [x] Bateria completa de navegador: 129 correctes i 9 omeses per plataforma.
      Canvi preparat per integrar a main mitjançant pull request.

**Problemes i decisions**:
- La interpolació lineal dels jokers feia que el nivell 900 fos massa semblant
  a Fàcil: 215/400 victòries contra 1000. Amb corba cúbica: 184/400 (46%).
  La força no és lineal en la probabilitat de victòria; l'Elo és una estimació.
- Els nivells antics fora de 800–1600 no es retallen de cop: no es penalitza
  una victòria ni es premia una derrota pel simple fet de migrar el perfil.
- `tsx` CLI no pot crear el seu socket IPC en aquest entorn; les simulacions
  s'han executat amb `node --import tsx`, sense servidor IPC.

- La primera passada completa de Playwright s'ha interromput perquè un build
  simultani havia substituït els recursos servits i el retard dels bots de
  prova. S'ha repetit amb el build estable, sense compilacions paral·leles.

### Criteris de comodins dels rivals ✅ Feta (2026-10-21)

- [x] Màxim un comodí als grups de números iguals.
- [x] A les escales, mai més comodins que fitxes numerades.
- [x] Excepció si la proposta buida el faristol i guanya el mateix torn.
- [x] Filtratge de candidates, extensions i reordenacions; les jugades
      humanes preexistents poden quedar intactes, sense canviar les regles.
- [x] Les ajudes del jugador conserven l'anàlisi de totes les jugades legals.
- [x] Motor 1.3.0 i documentació actualitzada.
- [x] 13 proves noves: grups, escales, sortida, victòria, extensions,
      conservació i reutilització dels comodins humans i ajudes.

**Validació**: typecheck, 295 tests (163 core + 132 web) i build correctes.
Baseline regenerat a consciència: les 25 partides de referència no canvien.

### La barra de l'avís de torn, també per al segon i el tercer bot ✅ Feta (2026-10-22)

- [x] Quan juguen dos o tres bots seguits, cadascun té el seu avís de torn:
      la barra s'omple de zero i la caixa torna a aparèixer, com amb el
      primer. `TurnNotice` porta `key={game.turn}`.

**Validació**: typecheck, 295 tests (163 core + 132 web) i 129 proves de
navegador correctes. Comprovat amb Playwright sobre un build amb pausa de 2 s
i tres rivals: abans, la barra dels bots 2 i 3 tenia l'animació acabada (escala
1) a 400 ms del seu torn; ara és un element nou amb l'animació en marxa
(escala ≈ 0,2).

### Problemes trobats

- [2026-10-22] **La barra arribava plena als bots 2 i 3** — entre dos torns de
  bot seguits l'avís no es desmuntava: React reaprofitava l'element i només
  en canviava el nom i els colors, i l'animació CSS de la barra (`forwards`),
  que ja havia acabat amb el primer, no es tornava a engegar. Resolt amb la
  clau del torn. No hi ha prova de navegador permanent: les proves es
  construeixen amb `VITE_BOT_DELAY=0` i l'avís hi dura un instant.
- [2026-10-22] **La CI fallava a `main` des del 2026-10-21** («exit code 1» a
  «Instal·la Chromium»): `ubuntu-latest` ha passat a Ubuntu 26.04 i
  Playwright 1.56.1 no hi sap instal·lar el navegador. Tipus, tests i build
  passaven. Resolt fixant la feina de la CI a `ubuntu-24.04`; quan
  s'actualitzi Playwright (la 1.64.1 ja suporta Ubuntu 26.04) es pot tornar a
  `ubuntu-latest`.

### El joker d'una escala, a la punta que toca ✅ Feta (2026-10-22)

- [x] Amb 9-10 i un joker, el joker entrava per l'esquerra (8-9-10, 27
      punts) i no es podia obrir. Ara `insertSmart` tria, entre les posicions
      vàlides, la que dona més punts: 9-10-11, 30 punts.
- [x] El joker d'una punta es pot girar a l'altra deixant-lo a la mateixa
      jugada (arrossegant-lo o tocant-lo i tocant la jugada): 8-9-10 ↔
      9-10-11. No es gira si trencaria una escala vàlida (J-12-13) ni si és
      al mig.
- [x] Una línia a «Com es juga» ho explica.

**Validació**: typecheck i tests (163 core + 135 web) correctes; tres tests
nous a `turnDraft.test.ts`.

### Problemes trobats

- [2026-10-22] **No es podia sortir amb 9-10 i joker** — `insertSmart` agafava
  la primera posició vàlida, i amb el joker és la de l'esquerra. A més, deixar
  una fitxa a la seva mateixa jugada no feia res, així que no hi havia manera
  de moure el joker a l'altra punta. Resolt amb les dues tasques de dalt.

### Actualització automàtica de cada publicació ✅ Feta (2026-10-22)

- [x] Cada build segella el service worker amb un UUID: els canvis de joc
      també provoquen una actualització encara que el worker no canviï.
- [x] Registre sense memòria cau HTTP; comprovació inicial, en recuperar
      focus, visibilitat, pageshow, connexió i cada minut en primer pla.
- [x] Una sola recàrrega quan s'activa una versió nova; cap recàrrega
      en la primera instal·lació. Es mantenen perfil i últim torn desat.
- [x] HTML de xarxa sense memòria cau HTTP i fallback si falla la resposta.
- [x] Neteja de caches limitada a Remigi, sense afectar altres apps del domini.
- [x] Prova amb servidor de dues publicacions: recàrrega real, dades
      conservades i absència de bucle en escriptori i mòbil.

**Validació**: typecheck, 302 tests (163 core + 139 web), build i 8 proves
Playwright d'actualització/publicació correctes, inclòs funcionament offline.
**Límit**: sense connexió o amb l'app suspesa, el navegador no pot baixar
una versió nova; es comprova en recuperar connexió o tornar al joc.

### El bot conserva els comodins prescindibles ✅ Feta (2026-10-23)

- [x] Retira de la proposta els comodins propis que no són necessaris per
      mantenir vàlida la combinació; conserva els de la taula.
- [x] Excepcions: assolir els 30 punts globals per obrir i guanyar aquell torn.
- [x] Aplicat al bot en tots els nivells, tant en jugades noves com en
      extensions i reorganitzacions. Les ajudes del jugador no canvien.
- [x] Cas exacte de Lluís: 10–11–12 ja suma 33, el comodí es queda a la mà.
- [x] 13 proves noves i ajust de la prova de dos comodins a una escala on
      tots dos són necessaris. Motor 1.4.0 i baseline regenerat a consciència.

**Validació**: typecheck, 315 tests (176 core + 139 web) i build correctes.
**Publicació**: el domini `eltauler.cat/remigi/` es construeix des de
`segueix/eltauler`, workflow `desplega-web.yml`, incorporant main de Remigi.
Cal executar també aquesta publicació; desplegar només Remigi no actualitza
el domini. Les republicacions distingeixen els artefactes per run_attempt.

### Pas a El Tauler lliscant el dit ✅ Feta (2026-10-31)

Remigi i El Tauler són apps germanes (Remigi viu a `eltauler.cat/remigi/`).
Com Segueix! amb Segueix! Música, ara es passa d'una a l'altra lliscant el dit,
amb la mateixa animació.

- [x] `src/appSwitch/appSwitch.ts` (+ `appSwitch.css`, arrencat a `main.tsx`):
      al mòbil (≤ 768 px), lliscar el dit cap a l'esquerra o la dreta pel mig
      de la pantalla fa entrar el panell «El Tauler» (corona ♔ i nom en el
      daurat d'El Tauler, sobre el feltre fosc) des del costat contrari,
      seguint el dit. Passat el llindar (35 % de l'ample, mínim 110 px) diu
      «Deixa anar per anar-hi» i, en deixar-lo anar, obre
      `https://eltauler.cat/` a la mateixa pestanya. Abans del llindar, torna.
- [x] No fa res des de les vores (12 % per banda: l'enrere del sistema), a la
      tira de jugadors de dalt ni als botons de baix, si el moviment és
      sobretot vertical (desplaçar la taula), damunt de les fitxes i del
      faristol (allà el dit aixeca i arrossega fitxes), de fileres amb scroll
      lateral, camps de text, el menú del jugador o altres finestres. Si una
      fitxa s'aixeca a mig gest (`.drag-layer`), el gest es deixa córrer.
      Oients passius: no frenen cap desplaçament.
- [x] Avís de les primeres vegades: les tres primeres obertures al mòbil, amb
      la taula a punt i sense cap finestra ni avís de torn al damunt, una mà
      blanca llisca cap als costats amb «El Tauler» uns 3 s
      (`pointer-events: none`). Comptador a `remigi:avis-canvi-app`, que no
      topa amb El Tauler (comparteixen domini i localStorage). Mai a
      l'ordinador.
- [x] El sentit contrari és a `canviapp.js` de `segueix/eltauler` (només a la
      portada d'El Tauler, cap a `/remigi/`).

**Validació**: typecheck i 327 tests (176 core + 151 web; 12 nous a
`appSwitch.test.ts`) correctes. Playwright: 139 proves correctes, entre elles
les 8 noves d'`e2e/canvi-app.spec.ts` amb gestos tàctils reals per CDP
(esquerra i dreta obren El Tauler; a mitges el panell entra i torna; gest curt,
vertical o des de la vora; fitxes del faristol; menú obert; avís de la mà al
mòbil i no a l'ordinador). Les proves negatives s'han comprovat traient-ne el
bloqueig: llavors fallen.

### Problemes trobats

- [2026-10-31] **Chrome fon l'últim `touchmove` amb el `touchend`** — una
  lliscada sintètica de 150 px acabava comptant-ne ~134 i no arribava al
  llindar, així que la prova del faristol passava encara que el bloqueig no hi
  fos. Resolt fent-la començar a la fitxa més a la dreta i acabar a 30 px de
  la vora (~280 px), i comprovant-ho traient el bloqueig.

### Tres maneres de jugar: joc lliure, repte i lliga ✅ Feta (2026-11-13)

Demanat pel jugador: «Fes que quan s'obri l'app remigi apareguin tres opcions:
a l'esquerra joc lliure, partida normal. Al centre repte, on l'usuari marca un
número de partides i quan s'acabin es sumen el nombre de punts que ha fet; en
aquesta opció l'usuari pot marcar un nivell d'expertesa per a les partides. A
la dreta l'opció de lliga importada d'El Tauler, on marca el número de jugadors
per lliga i el nombre de partides per acabar la lliga; l'usuari pot decidir si
la lliga és de partides contra dos o tres adversaris; a nivell local comença a
nivell bàsic i el mundial acaba a nivell d'expert. Tres lligues A, B, C local,
comarcal, provincial… però d'A passa a C del següent nivell. Els noms, els
mateixos que a les lligues d'escacs. Tota la lògica per fer una bona lliga. Si
el jugador decideix lliure, sempre manté el nivell i el nombre d'adversaris que
havia marcat, a no ser que s'autoajusti, on el nivell seguirà on el va deixar
la darrera partida.» Disseny complet a **`docs/LLIGA.md`**.

- [x] **Inici amb tres opcions** (`HomeScreen.tsx`), de costat també al mòbil:
      joc lliure, repte i lliga, cadascuna amb el seu estat («Partida a mitges ·
      torn 12», «En curs: partida 3 de 5 · +34 punts», «Lliga de Vic · Grup C ·
      jornada 2/7 · 3r»). Des del menú del jugador i del final de partida es
      torna a l'inici («Inici»).
- [x] **Joc lliure que recorda** (`state/freePlay.ts`, `remigi:lliure`): el
      nombre de rivals i el nivell (automàtic o fixat) es desen a part de la
      partida i sobreviuen al final de la partida i a tancar l'app. En
      automàtic, la força surt de l'habilitat on la va deixar l'última partida
      lliure.
- [x] **Repte** (`repte/challenge.ts`, `RepteScreen.tsx`): 3, 5 o 10
      partides, nivell de Novell a Expert, 1–3 rivals; suma dels punts de
      `finalScores`, rècord per configuració, historial de 40 reptes, abandonar
      o repetir.
- [x] **Lliga** (`lliga/league.ts`, `LligaScreen.tsx`): 7 nivells × grups C, B
      i A = 21 graons de 40 punts, de Novell (800, Municipal C) a Expert (1600,
      Mundial A); de la A es puja a la C del nivell següent. Rivals per partida
      (2 o 3), jugadors (múltiples de la taula: 6/9/12/15 o 8/12/16) i jornades
      (3–15). Calendari sencer amb llavor, que et fa trobar tots els rivals
      abans de repetir-ne; resultats de les altres taules simulats amb un model
      mesurat fent jugar el motor (200 partides per cel·la); punts de lliga per
      enfrontament (1 per rival superat a la taula), desempats (directe,
      diferència, victòries); pugen i baixen una quarta part; palmarès, final de
      temporada i abandonar.
- [x] **Els noms d'El Tauler**: `nomslliga.js` i `localitats.js` copiats com a
      mòduls ES amb `.d.ts`; noms de lliga («Lliga Comarcal d'Osona · Grup C»),
      noms i orígens dels rivals per nivell, i «On jugues?» proposat amb la
      localitat de la lliga d'escacs (`chess_leagueCareer.home`, mateix origen a
      `eltauler.cat`; només es llegeix).
- [x] **Una partida a mitges per mode** (`remigi:game`, `remigi:game:repte`,
      `remigi:game:lliga`), amb sessió per no comptar mai dues vegades la mateixa
      partida de repte o jornada de lliga.
- [x] Rivals de lliga amb nom i cognom: avatar amb les inicials sobre un degradat
      del planter triat pel nom (`botPersona`).

**Criteris d'acceptació (verificats)**:

- `npm run typecheck` net, `npm test` en verd (176 del motor, sense canvis, i
  **190** de la web: 39 de nous) i `npm run build` correcte.
- Proves de navegador: **151 correctes** i 17 omeses per plataforma, amb un
  fitxer nou, `e2e/modes.spec.ts` (6 proves × 2 projectes, estables repetint-les
  tres vegades): les tres opcions de costat sense desbordar al mòbil; el joc
  lliure que recorda 3 Experts després de recarregar sense partida; tornar a
  l'inici i reprendre; un repte de 3 partides amb el total i sense moure
  l'habilitat; la localitat d'El Tauler i els noms de les lligues; una temporada
  sencera de 3 jornades fins a començar la següent.
- Captures en escriptori, mòbil vertical i apaïsat, tema clar i fosc: inici,
  «On jugues?», temporada, partida de lliga, final de jornada, classificació,
  final de temporada, repte i resultat del repte. Cap error de consola.

**Decisions**:

- **Es desfà «Directes a la taula»**: l'app s'obre a l'inici amb els tres
  modes, perquè ho demana el jugador. El joc lliure continua sent un toc, i la
  partida a mitges s'hi reprèn.
- **Només el joc lliure mou l'habilitat.** El repte i la lliga tenen marcador
  propi; així el nivell automàtic del joc lliure continua on el va deixar
  l'última partida lliure, que és el que demanava el jugador.
- **La força de la lliga és absoluta, no relativa** (a El Tauler els rivals
  són del nivell del jugador): el jugador volia la local a nivell bàsic i la
  mundial a expert.
- **Punts de lliga per enfrontament**, com a les lligues d'escacs, i no la suma
  de punts de partida: una sola partida bloquejada amb 400 punts a la mà
  decidiria la lliga. La suma queda com a primer desempat de joc («Dif»).
- **Les dades d'El Tauler són còpies**, no es baixen en temps d'execució: l'app
  ha de funcionar sense connexió i publicada a GitHub Pages. Afegeixen ~20 kB
  comprimits al paquet (123 kB en total).

### Problemes trobats

- [2026-11-13] **El joc lliure tornava a 2 rivals automàtics després de
  recarregar.** Les preferències es desaven dins d'un embolcall (`{ prefs }`)
  però es llegien com si fossin les preferències mateixes, i la validació les
  tornava als valors per defecte. Ho va caçar la prova de navegador; resolt
  llegint l'embolcall i fixat amb la prova.
- [2026-11-13] **El calendari no et feia trobar tots els rivals**: amb pes 3 per
  a les teves parelles, en una lliga de 8 amb 3 jornades a vegades et trobaves
  amb 6 dels 7, perquè el cost de les altres taules ho compensava. Amb pes 10 i
  60 intents, 0 fallades en 40 llavors per a cada mida.
- [2026-11-13] **Una prova nova era inestable**: esborrava la partida desada
  mentre els bots (`VITE_BOT_DELAY=0`) encara jugaven i la tornaven a desar.
  Resolt sortint primer a l'inici, que desmunta la partida.
- [2026-11-13] Les inicials dels rivals de lliga no cabien a l'avatar a la mida
  d'un emoji. Classe `inicials` amb mides pròpies a cada lloc.
- [2026-11-13] A les proves, el botó «Inici» xoca per nom amb «Reinicia nivell
  i torna a calibrar»: cal `exact: true`.

### Lliga: de la C a la B i a la A, 30 s de relax entre jornades i música composta ✅ Feta (2026-11-13)

Demanat pel jugador: «Fes que de C es passi a B i després a A. Importa el
sistema de fer música il·limitada i fes el mateix estil entre partides de la
lliga que es fa en les partides de 30 segons, un minut i dos minuts per bàndol
als escacs: quan acabi una partida hi ha 30 segons de relax fins a la següent
partida. Finalment fusiona.» Detall a `docs/LLIGA.md` (§3 i §4).

- [x] **C → B → A**: ja es pujava d'un graó en un, però no es veia. Ara
      l'escalada mostra les lletres de tots els graons (C B A · C B A…) i el
      final de temporada ho diu com és (`movementText`): «Puges al Grup B de la
      Lliga de Vic», «Puges al Grup A…», «Puges a la Lliga Comarcal d'Osona ·
      Grup C: nivell nou!». Test que recorre els 21 graons.
- [x] **Música composta il·limitada** (`musica/`): `radioambient.js` d'El
      Tauler copiat com a mòdul ES i carregat a demanda (16 kB comprimits, a
      part). Una peça nova cada vegada, d'estil diferent i sense repetir cap de
      les 200 darreres, ni tampoc les que han sonat a El Tauler (es llegeix, no
      s'hi escriu). Registre «Música composta» a l'inici: escoltar en bucle,
      preferides, MP3 (lamejs de cdnjs, com a El Tauler), compondre'n una de
      nova, música sí/no i volum.
- [x] **Entre jornades, 30 s de relax** (`LeagueInterlude.tsx`): resultat en
      curt, «JORNADA n/N» gran, compte enrere 30→0, la teva posició cara a
      cara amb la dels rivals de la jornada següent i la música composta («Sona:
      …», «Silencia»). A zero comença sola la jornada; «Juga ara», «Classificació»
      i «Inici». El compte (i la música) s'aturen amb l'app amagada. L'última
      jornada acaba amb el resum de sempre.

**Criteris d'acceptació (verificats)**:

- `npm run typecheck` net, `npm test` en verd (176 del motor i **198** de la
  web: 8 de nous) i `npm run build` correcte.
- Proves de navegador: **155 correctes** i 17 omeses per plataforma. Les de la
  lliga recorren ara la pantalla de relax («Classificació» atura el compte,
  «Juga ara» no espera, l'última jornada sense relax) i n'hi ha dues de noves:
  amb el rellotge del navegador simulat, el compte no corre amb l'app amagada
  i a zero comença sola la jornada amb els rivals anunciats, la música sona i
  queda al registre (i s'hi marca preferida); i «Silencia» es recorda.
- Música sentida de debò al Chromium: «Sona: Himne de la lliga · re major ·
  trompa». MP3 comprovat amb el lamejs real des de Node: MPEG layer III de
  64 kbps i 22,05 kHz.
- Captures de la pantalla de relax en clar i fosc al mòbil, de l'escalada amb
  les lletres i de «Música composta».
- La injecció de l'enllaç a El Tauler que fa el desplegament
  (`inject-tauler-link-remigi.py` sobre `GameScreen.tsx`) continua trobant la
  seva marca.

**Decisions**:

- **El relax és a totes les jornades**, no només amb rellotge: el jugador ho
  demanava per a les partides de la lliga, i qui vulgui més estona té
  «Classificació» o «Inici».
- **El registre de música és de Remigi** (`remigi:musica-registre`), no el
  d'El Tauler, encara que comparteixin `localStorage`: així cap app no omple la
  llista de l'altra. Només les empremtes d'El Tauler es llegeixen, per no
  repetir peces entre les dues.

### Problemes trobats

- [2026-11-13] Les proves de la temporada esperaven el resum de jornada en
  acabar cada partida; ara les jornades que no són l'última acaben amb la
  pantalla de relax. Reescrites per recórrer-la.
- [2026-11-13] Esperar 30 segons de debò a cada prova no té sentit: el compte
  enrere es prova amb `page.clock` (rellotge simulat de Playwright), que també
  fa avançar els temporitzadors del compositor.

### L'escalada de lligues, en vertical ✅ Feta (2026-11-13)

Demanat pel jugador: «Fes que el llistat de lligues es presenti en vertical i
no horitzontal.»

- [x] A dalt de la pantalla de la lliga, l'escalada passa de ser una tira
      horitzontal (set nivells amb el nom retallat: «Munici…», «Comar…») a una
      **llista vertical**: una fila per lliga, de la local a la mundial, amb el
      nom sencer («Lliga Comarcal d'Osona») i els seus tres grups en ordre, C, B
      i A, cadascun amb la força dels rivals. La lliga actual ressaltada, els
      graons fets en verd i el millor amb vora daurada; a sota, la regla en una
      frase (de la C a la B, de la B a la A, de la A a la C de la lliga
      següent).
- [x] Fora la llista plegable «L'escalada: del poble al món», que repetia el
      mateix.

**Criteris d'acceptació (verificats)**: prova de navegador que comprova les 7
files, una sota l'altra i alineades, amb els noms de les lligues, els grups C,
B, A en ordre i el graó actual; captures al mòbil en clar i fosc. Bateria
sencera en verd.

### Problemes trobats

- [2026-11-13] **Prova inestable de «Desfer canvis»** (`joc.spec.ts`), anterior
  a aquesta feina: des que es sorteja qui comença (4e2d75b), de vegades el bot
  obre abans del teu torn i la prova, que suposava la taula buida, fallava (3
  de cada 20 execucions locals; a la CI la salvava el reintent). Ara espera el
  teu torn i compara amb les jugades que ja hi havia: 40 de 40.
- [2026-11-13] **Rivals amb força fora del marge** (revisió automàtica de la
  PR): el soroll de ±8 de `spreadRatings` podia passar el desplaçament de
  ±80 i, als graons 1, 2, 18 i 19, donar rivals de 796 o de més de 1600 (774
  de 8.400 temporades generades). `validSeason` descartava aquestes temporades
  en recarregar, amb tots els resultats. Ara el desplaçament s'encabeix a la
  seva banda, la força final es limita a 800–1600 i, en carregar, una força
  fora de marge es corregeix en comptes de llençar la temporada. Proves: cap
  graó amb 300 llavors i tres mides surt del marge, i totes les temporades
  generades es desen i es recuperen senceres.
- [2026-11-13] **El compte enrere podia descomptar l'estona en segon pla**
  (revisió automàtica): si el mòbil suspèn els temporitzadors amb l'app
  amagada, el primer toc en tornar descomptava tot el temps passat i la
  jornada començava de cop. Ara el compte és pur (`lliga/countdown.ts`): en
  canviar la visibilitat es torna a prendre el temps, i cap pas no descompta
  més d'un segon. Proves d'unitat i de navegador (un salt de temps sense tocs
  amb l'app amagada no fa començar la jornada).
- [2026-11-13] **Una altra prova amb la mateixa suposició de taula buida**:
  «arrossegar del faristol a la taula» (3 de 15 execucions). Arreglada igual:
  espera el teu torn i compta respecte de la taula d'abans (30 de 30). És
  l'única altra prova amb partida a l'atzar que comptava fitxes de la taula.

### Escalada al revés, noms dels bots i el marc de la fitxa robada groga ✅ Feta (2026-11-13)

Demanat pel jugador: «Inverteix l'ordre: la local a baix i la mundial a dalt.
Coses estètiques: Òssa va sense accent. L'usuari PolpVuitMans no hauria de ser
PopVuitMans? Quan robes una fitxa groga no es veu el requadre que es veu en
altres colors: és negre en lloc de groc i la part de baix està difuminada.»

- [x] **L'escalada, com una escala**: la Lliga Mundial a dalt de tot i la local
      a baix, d'on es comença (cada lliga conserva els grups C → B → A).
- [x] **Noms del planter**: `OssaBruna` (sense accent) i `PopVuitMans`. Les
      partides desades amb els noms antics conserven l'avatar (`RENAMED` a
      `game/bots.ts`, amb test).
- [x] **Marc de la fitxa robada sobre una fitxa groga**: es fosquejava fins a
      un or vell (#6b4a00) per no confondre's amb la fitxa, però sobre la fusta
      semblava negre i a baix es barrejava amb l'ombra de la fitxa. Ara és el
      mateix groc que a la resta de colors, amb 3 px de separació (en comptes
      d'1): entre la fitxa i el marc hi queda una franja de fusta, i el marc es
      veu sencer i nítid. El mateix per al marc de «recol·locada» del repàs.

**Criteris d'acceptació (verificats)**: captures de prop (×3) de la fitxa
robada groga, vermella i negra, en tema clar i fosc i amb fitxes clàssiques;
prova de navegador de l'escalada (mundial primera, local última, una sota
l'altra); 206 tests de la web, 176 del motor, build i 155 proves de navegador
en verd (17 omeses per plataforma).

### La partida es reprèn tal com era, i el repte s'encadena ✅ Feta (2026-11-14)

Demanat pel jugador: «Fes que si un jugador surt a mitja partida d'un mode a
Remigi, la partida segueixi tal com la va deixar, tant a lliure, repte o lliga.
Fes que a repte les partides també s'encadenin mostrant resultats i compte
enrere.»

- [x] **Comprovat abans de tocar res** (Chromium, els tres modes, sortint a
      l'inici i recarregant): torn, sac i fitxes ja es conservaven, però es
      perdien tres coses — les fitxes a mig col·locar tornaven al faristol, la
      marca de la fitxa robada desapareixia i el rellotge del torn tornava a
      començar (117 s → 120 s).
- [x] **Fitxes a mig col·locar**: l'esborrany del torn es desa amb la partida
      (`serializeDraft`) i es restaura validat contra la partida
      (`restoreDraft`: mateix torn i jugador, exactament les mateixes fitxes,
      cap fitxa de la taula al faristol); si no lliga, el torn comença net.
- [x] **Fitxa acabada de robar**: es desa (`drawnTileId`) i continua marcada.
- [x] **Rellotge del torn**: `useTurnClock` porta el temps que queda del torn
      i el desa cada segon (`remigi:rellotge:<mode>`); en tornar a la partida
      continua per allà. De passada, obrir i tancar el menú del jugador ja no
      torna a començar el torn sencer (abans sí).
- [x] **Repte encadenat** (`RepteInterlude.tsx`): entre partides, 30 s de
      relax com a la lliga (resultat en curt, «PARTIDA n/N», compte enrere,
      total, victòries i rècord, rivals de la següent, música composta). Les
      peces comunes amb la lliga són a `screens/interlude.tsx`.

**Criteris d'acceptació (verificats)**: el mateix recorregut real pels tres
modes amb recàrrega pel mig dona ara estats idèntics abans i després (fitxa a
mig col·locar, marca de robada i rellotge); 212 tests de la web (3 nous de
l'esborrany, 3 del rellotge) i 176 del motor; 159 proves de navegador (17
omeses per plataforma), amb noves: represa exacta (amb recàrrega, el menú no
reinicia el rellotge, i «Desfer canvis» funciona després de reprendre), el
repte amb la pantalla de relax («Juga ara», «Repte» que atura el compte) i la
partida següent que comença sola als 30 s (rellotge simulat). Captures en clar i
fosc.

### Problemes trobats

- [2026-11-14] **El rellotge es reiniciava en tancar el menú**: el compte
  enrere es tornava a armar amb la durada sencera cada cop que tornava a
  córrer. Resolt amb el pressupost del torn (`startingBudget`), que també és el
  que fa possible la represa.
- [2026-11-14] En reprendre una partida, l'efecte que reinicia el torn a cada
  moviment s'executava també en muntar i esborrava l'esborrany restaurat. Ara
  només actua quan la partida canvia de debò (es compara amb la partida per a
  la qual es va fer l'esborrany), cosa que també aguanta el doble muntatge del
  mode estricte.
- [2026-11-14] Una execució de la prova de navegador de la lliga (la jornada 2
  que comença sola després del relax) va fallar un cop: la partida no havia
  aparegut. No s'ha reproduït en 126 execucions seguides (també amb 4 processos
  en paral·lel); queda apuntat per si torna a sortir.

### La lliga comença com a mínim a la lliga del territori ✅ Feta (2026-11-14)

Demanat pel jugador: «Fes que comenci com a mínim a Catalunya, País
Valencià…», després de la proposta de no fer començar tothom a la Lliga Local
C (Novell, 800): algú de 1300 s'hi passaria unes 12 temporades guanyant rivals
molt més fluixos.

- [x] **Mínim**: les trajectòries noves comencen al Grup C de la lliga del
      territori (`START_TIER` = 9: Catalana, Valenciana, Balear, Andorrana, de
      la Catalunya Nord, de la Franja o Algueresa; rivals de 1160, Mitjà).
- [x] **Col·locació de la primera temporada** (`placementTier`,
      `upcomingTier`): entre la C i la A d'aquesta lliga, amb els rivals uns 80
      punts per sota de l'habilitat (fins a 1240: C; 1280: B; 1320: A). Qui
      calibra encara (`placementRating` → `null`) comença a la C. Els Països
      Catalans, l'Europea i la Mundial no es regalen.
- [x] Des de la segona temporada només mana l'escala: es pot baixar a la
      provincial, la comarcal i la local.
- [x] **Trajectòries d'abans** que no havien arribat mai a la lliga del
      territori (`bestTier` < 9): hi pugen en llegir-les (un sol cop) i la
      temporada que tenien per sota es descarta per tornar-la a començar allà.
- [x] Pantalla: el títol, l'escalada i l'inici ja diuen on es jugarà; una nota
      a «Nova temporada» explica el mínim i la col·locació; els graons de sota
      del territori no es pinten mai com a fets.
- [x] El Tauler, a la seva branca: el mateix mínim (sense col·locació, perquè
      allà els rivals ja són del nivell del jugador).

**Criteris d'acceptació (verificats)**: 217 tests de la web (5 nous: el
mínim, la col·locació per habilitat, el calibratge, el descens després de la
primera temporada i la migració) i 176 del motor; les 20 proves de navegador
dels modes amb les expectatives noves; comprovat a Chromium amb un perfil de
1300 a Gandia («Lliga Valenciana · Grup B», rivals de 1200) i amb una
trajectòria vella a la Lliga Local B (puja a la Valenciana).

### Comarques i províncies fora de Catalunya ✅ Feta (2026-11-14)

Diagnòstic (2026-11-14) dels noms i dels orígens dels rivals dels nivells de
sota (`levelName`, `rivalOrigins`, dades a `localitats.js`, còpia d'El Tauler):

- **Illes Balears**: les illes fan de «comarca» («Lliga Comarcal de
  Mallorca»), i la província és tot el territori: «Lliga Provincial d'Illes
  Balears» (hauria de ser «de les Illes Balears») és la mateixa lliga que la
  Balear, amb rivals només de les altres tres illes.
- **Catalunya Nord**: «Lliga Provincial dels Pirineus Orientals» i «Lliga de la
  Catalunya Nord» són pràcticament la mateixa àrea (el departament, amb la
  Fenolleda).
- **L'Alguer**: municipal, comarcal i territorial són tots l'Alguer, i cap
  nivell fins als Països Catalans no té origen per als rivals.
- **Andorra**: comarcal, provincial i territorial són totes «Andorra».
- **Franja**: la provincial és la província aragonesa (Osca, Saragossa,
  Terol), amb rivals només d'una o dues comarques de la Franja.
- **País Valencià**: correcte, però la comarcal no té orígens (no hi ha llista
  de municipis).

Demanat pel jugador: «Aplica proposta a Remigi i El Tauler, fusiona i fes
publicar». Cap nivell no repeteix l'àrea del de sota:

- [x] **Balears**: Lliga Insular de l'illa → Lliga de les Gimnèsies (Mallorca i
      Menorca) o de les Pitiüses (Eivissa i Formentera) → Lliga Balear.
- [x] **Catalunya Nord**: comarca → Lliga de la Catalunya Nord → Lliga Catalana
      (amb rivals del Principat i del Nord, cadascun amb el nom del seu lloc:
      `originTerritory`).
- [x] **Andorra**: Tercera i Segona Divisió Andorrana → Lliga Andorrana, amb
      rivals de parròquies i pobles.
- [x] **L'Alguer**: Lliga de la Nurra → Provincial de Sàsser → Lliga de
      Sardenya, amb llocs de cada àrea i noms sobretot italians.
- [x] **Municipis** per als orígens de la comarcal i per triar-los a «On
      jugues?»: 542 del País Valencià, 198 de la Catalunya Nord, 57 de la
      Franja (Viquipèdia) i els 67 de les Balears. L'Horta Oest, suprimida el
      2022, ja no és a la llista de comarques: una localitat desada amb ella es
      corregeix amb la comarca del municipi.
- [x] «des Castell» (article salat). Fet a `localitats.js`, `nomslliga.js` i
      `core.js` d'El Tauler i copiat aquí amb el mateix convertidor (que
      reprodueix exactament les còpies d'abans).

**Criteris d'acceptació (verificats)**: 220 tests de la web (3 nous: noms
de les Balears, de la Catalunya Nord, d'Andorra i de l'Alguer, i rivals amb
origen a tots els nivells de casa de sis territoris) i 176 del motor; El Tauler,
2.881 proves; comprovat a Chromium a les dues apps.

### Rivals baixos més actius, lliga al teu nivell, divisions i mode clar/fosc ✅ Feta (2026-11-14)

Demanat pel jugador: «Fes que als nivells baixos els bots tendeixin a posar
alguna fitxa més perquè no s'acabi en poques rondes on ningú pot posar res.
Que la lliga comenci al nivell que té el jugador, com a màxim la lliga
catalana, valenciana… a la divisió que toca. Canvia Lliga A, Lliga B… per
Divisió A, Divisió B. Que a totes les modalitats el perfil tingui la
configuració i es pugui escollir mode fosc o clar. Si ja has començat lliga,
que a la pàgina principal surti el nom de la lliga i la divisió.»

- [x] **Rivals de nivell baix** (motor 1.5.0): Novell i Fàcil també allarguen
      les jugades de la taula (45% i 60% dels torns) i s'equivoquen menys (28% i
      18%; abans 35% i 20%, sense allargar mai). Mesurat (`rondes.ts`, `forca.ts`
      a l'scratchpad; 40 i 300 partides): a 4 jugadors i 800, de 12 a 18 fitxes
      posades per jugador, del 15% al 24% de torns amb jugada i de 16 a 19
      rondes. L'ordre de força es manté (800/1000/1200: 11/34/56% de victòries;
      abans 2/6/92). Baseline del motor regenerat a consciència.
- [x] **Lliga al teu nivell** (`placementTier`, `placementRating`): el nivell
      del joc lliure automàtic (també calibrant), al graó més alt amb rivals de
      la teva força o per sota, com a molt la Divisió A de la lliga del
      territori. S'ha tret el mínim d'aquest matí (i la migració que hi pujava
      les trajectòries).
- [x] **Divisions**: «Lliga de Vic · Divisió B», «Puges a la Divisió A de la
      Lliga de Vic». Els noms desats amb «Grup» es renomenen en llegir-los.
- [x] **Mode clar o fosc** (`state/theme.ts`): Automàtic (segueix el sistema),
      Clar o Fosc, a `data-theme` de `<html>` (un script a `index.html` el posa
      abans de pintar). El bloc **Configuració** (`SettingsPanel`: aspecte,
      temps per torn i fitxes) surt al menú del jugador de la partida (lliure,
      repte i lliga) i al perfil (des de l'inici, i amb «⚙️ Perfil» des del
      repte i la lliga). El temps per torn és ara un valor compartit
      (`useSyncExternalStore`): el perfil i el rellotge de la partida no es
      desincronitzen.
- [x] **Inici**: amb la lliga començada, la targeta en porta el nom i la
      divisió, i a sota la jornada i la posició.

**Criteris d'acceptació (verificats)**: 220 tests de la web i 176 del motor
(baseline regenerat), build; proves de navegador noves del mode clar/fosc a
totes les modalitats i del nom de la lliga a l'inici, i les de la lliga
adaptades (perfil nou: Lliga Local, Divisió C).

### «Música composta» passa a dir-se «Música infinita» ✅ Feta (2026-11-14)

Demanat pel jugador: «canvia música composta per música infinita». El botó de
l'inici («🎵 Música infinita») i el títol de la pantalla (`MusicScreen.tsx`).
La música és la mateixa: una peça nova, composta en aquell moment, cada vegada.
A El Tauler, el mateix nom a la Configuració.

**Criteris d'acceptació (verificats)**: typecheck, tests de la web i prova de
navegador de la música entre jornades (que entra pel botó nou).

### Repte: la puntuació de tothom, el total acumulat i informació per jugar amb tàctica ✅ Feta (2026-11-14)

Demanat pel jugador: «Al final de cada partida del repte vull saber la
puntuació dels altres jugadors, per saber qui ha guanyat; i, si no és la
primera, el resultat d'aquella i l'acumulat total. Així es pot jugar amb
tàctica. Dona més informació interessant.»

- [x] **Rivals fixos al repte** (`Challenge.rivals`): es trien en començar-lo i
      són els mateixos a totes les partides (`opponentNames`); els reptes d'abans
      en reben en la partida següent (`withRivals`).
- [x] **Puntuació de tothom** a cada partida (`ChallengeGame.scores`, per
      cadires), amb les fitxes que quedaven, el guanyador, si s'ha bloquejat i
      els torns. Es desa validat (si no quadra, la partida es queda amb els teus
      punts).
- [x] **Classificació del repte** (`RepteStandings.tsx`): entre partides, al
      final i a la pantalla del repte. Primera partida: punts de cadascú i 👑;
      després, partida, total acumulat i victòries, pel total. Al final, qui
      guanya el repte.
- [x] **Informació per jugar amb tàctica** (`challengeInsights`): com ha acabat
      la partida, les fitxes que et quedaven, on vas i a quants punts, les
      partides que queden i quant val de mitjana guanyar-ne una, i un consell.
      Entre partides, «Següent: contra X i Y, nivell Mitjà».

**Criteris d'acceptació (verificats)**: 5 tests nous de la classificació
(primera partida, acumulat que suma zero, informació, desat i reptes d'abans);
proves de navegador del repte ampliades (el mateix rival a totes les partides,
la taula entre partides amb el total des de la segona i la classificació final);
captura de la classificació.

### Repte: el final de partida, simple i visual, en un carrusel de tres pàgines ✅ Feta (2026-11-14)

Demanat pel jugador: «Vull que sigui simplificat però molt visual a la finestra
que s'obre quan acaba la partida: tres punts a baix i scroll lateral per veure
més informació.»

- [x] `RepteCarousel.tsx`: tres pàgines amb `scroll-snap` (es passen fent
      lliscar el dit) i **tres punts** a sota (es poden tocar; el de la pàgina
      oberta s'allarga). 1) **La partida**: el guanyador en gran i barres
      divergents per jugador (verd cap a la dreta, vermell cap a l'esquerra).
      2) **El repte**: podi pel total acumulat, amb 🏆×victòries. 3)
      **Tàctica**: `challengeInsights` en targetes amb icona i el rècord a batre.
- [x] Entre partides, la finestra queda en: la partida que toca, el compte
      enrere, el carrusel, «Següent: contra…», la música i els botons (fora el
      marcador de xifres i la píndola del resultat). A l'última, el mateix
      carrusel al resum.

**Criteris d'acceptació (verificats)**: proves de navegador del repte amb el
carrusel (tres punts, pàgina activa en tocar-los i en lliscar, barres, podi
amb el total, tàctica, i que no eixampla la finestra); 225 tests de la web;
captures en un mòbil (390 px).

### Lliga: la mateixa pantalla d'entre jornades, amb dues pàgines més ✅ Feta (2026-11-14)

Demanat pel jugador: «Aplica-ho també a la lliga, però que la part principal
sigui la mateixa; amb scrolling tindrà més informació.»

- [x] `components/Carousel.tsx` i `components/ResultBars.tsx`: el carrusel
      (pàgines amb `scroll-snap`, tres punts, alçada de la pàgina que es veu) i
      les barres del resultat, comuns al repte i a la lliga.
- [x] Entre jornades, la primera pàgina és la de sempre (tu cara a cara amb
      els rivals de la jornada següent). Pàgina 2: la teva partida (guanyador
      i barres, amb els punts de lliga de cadascú). Pàgina 3: la classificació
      en curt amb les zones i la tàctica (`leagueInsights`: a quants punts de
      l'ascens o del descens, què queda en joc i com puntua una taula). A dalt
      (resultat, jornada i compte enrere) i a baix (música i botons), igual.

**Criteris d'acceptació (verificats)**: 2 tests nous (la teva taula de la
jornada i la tàctica, també sense descens al primer graó); la prova de
navegador de la temporada sencera passa pel carrusel (pàgina 1 la de sempre,
barres, classificació i que no eixampla la finestra); 227 tests de la web;
captures a 390 px.

### Repte acabat, lliga sense triar jornades i el joker a les instruccions ✅ Feta (2026-11-14)

Demanat pel jugador: «Quan acaba [el repte] també hi diu la posició que vas,
però hauria de dir que ja has guanyat o la posició. A la lliga et deixa escollir
les jornades però no hauries de poder: si esculls jugadors, són les jornades a
jugar; com a molt, un o dos cops amb cada jugador, com anada i tornada. A les
instruccions digues quants punts val un comodí i si serveix per sortir; fes el
que diuen les regles del Rummikub.»

- [x] Repte: a la tercera pàgina del final, l'última partida ja no diu «Vas
      2n…» sinó «Has guanyat el repte, amb N punts d'avantatge» (🏆) o «Has
      quedat 3r del repte, a N punts de X, que l'ha guanyat» (🏁).
- [x] Lliga: fora el comptador de jornades. `LeagueConfig.legs` (1 o 2) i
      `leagueRounds`: les jornades són les justes per trobar-te amb tots els
      rivals, o el doble amb «Anada i tornada». Els desats d'abans es
      conserven (vegeu `docs/LLIGA.md`).
- [x] Instruccions (`ComEsJuga`): secció «El joker (comodí)». Com al Rummikub
      —que és el que ja fa el motor—, el joker val el número que substitueix,
      també per als 30 punts de la sortida (no és un valor fix de 25), i si et
      queda a la mà en acabar resta 30 punts. Exemples d'escala que obre i de
      grup que no arriba.

**Criteris d'acceptació (verificats)**: tests nous de configuració (voltes,
desats d'abans, temporada començada que conserva les jornades) i del repte
acabat; la prova de navegador de la temporada sencera comprova que no hi ha
comptador i que les voltes canvien les jornades (6 → 3).

### Lligues dels Països Catalans sense noms castellans ✅ Feta (2026-11-14)

Demanat pel jugador: «Substitueix els noms i cognoms castellans de totes les
lligues dins dels Països Catalans, des de les locals, a Remigi i El Tauler.»

- [x] `nomsLliga.js` tornat a copiar d'El Tauler (segueix/eltauler,
      `nomslliga.js`): la barreja d'altres orígens de cada territori ja no té
      noms castellans ni de l'Amèrica hispana (la seva part passa als noms del
      territori), i els noms valencians i de la Franja ja no tenen formes
      castellanes. Nous: `isCastilianName`, `catalanRivalName`, `CATALAN_FORMS`.
- [x] `catalanRivals` (`league.ts`): una temporada començada amb noms
      castellans els canvia per catalans del territori en carregar-la, sempre
      els mateixos (llavor de la temporada); els resultats van per identificador.

**Criteris d'acceptació (verificats)**: cap nom castellà ni forma castellana
del graó 0 al 14 des dels set territoris (20 llavors per graó); una temporada
desada amb noms castellans es carrega amb noms catalans, la resta igual i de
manera determinista; a Europa no es toca. El castellà es manté a Europa, al
món i per a qui juga des de fora.

### Cognoms catalans de cada lloc i l'inici sobre el feltre ✅ Feta (2026-11-14)

Demanat pel jugador: «Al País Valencià, Balears, Catalunya Nord i l'Alguer, a
cada un posa els principals cognoms catalans del lloc, així com a les seves
lligues locals. Fes que les tres targetes inicials del Remigi tinguin de fons
el tauler; posa l'usuari a dalt a l'esquerra.»

- [x] `nomsLliga.js` tornat a copiar d'El Tauler: cognoms catalans més estesos
      del País Valencià; a les Illes, els de cada illa (Mallorca, Menorca, les
      Pitiüses: `placeCulture`); a la Catalunya Nord, en català (fora les
      grafies franceses); a l'Alguer, els catalans que s'hi conserven, i els
      sards (abans la majoria, com a italians) ara són la gent d'altres
      orígens, en la mateixa proporció que als altres territoris.
- [x] Inici: les tres targetes amb el feltre de la taula de joc de fons (el
      mateix de `.board`), amb els colors de cada mode en la versió clara; el
      jugador a dalt a l'esquerra i el nom del joc a la dreta.

**Criteris d'acceptació (verificats)**: test nou dels cognoms del lloc a la
lliga local (Palma, Maó, Eivissa, Perpinyà, l'Alguer, Gandia); captures de
l'inici a 390 i 1280 px, en clar i en fosc, amb la lliga començada.

### D'on és cada jugador, amb totes les parts de la lliga representades ✅ Feta (2026-11-14)

Demanat pel jugador: «A les lligues fora de la local, indica la població de
cada jugador, fent que hi hagi representació geogràfica de les diverses parts
representades a la lliga.»

- [x] `localitats.js` i `nomsLliga.js` tornats a copiar d'El Tauler:
      `rivalOrigins` dona sempre una població, repartides entre les parts de
      la lliga (`spreadPick`); a Europa i al món, una ciutat de cada país
      (`COUNTRY_CITIES`, `cityCountry`); `originArea` diu la part de cada
      jugador (comarca, illa, territori o país).
- [x] `placeOf` (`league.ts`) i la població sota el nom a la classificació,
      als rivals de la jornada i entre jornades (també la teva).
- [x] Del que va quedar pendent de les revisions: a les Illes, l'illa triada
      mana per a un poble que no és a la llista; els noms canviats d'una
      temporada començada no es repeteixen (`catalanRivalNames`); i una
      jornada desada es reprèn amb els noms d'ara (`withOpponentNames`).

**Criteris d'acceptació (verificats)**: tests de repartiment (comarques de la
província, les quatre províncies, els set territoris, ciutat · país) i de
`withOpponentNames`; captures de la classificació a la lliga provincial i a
la dels Països Catalans a 390 px.

### L'inici, com en començar una partida lliure ✅ Feta (2026-11-14)

Demanat pel jugador: «Quan he dit que volia que el tauler fos el fons de les
tres caselles, em referia al fons de la pantalla, no de cada casella: fes que
el fons inicial sigui com començar una partida lliure, però amb les tres
opcions davant.»

- [x] Les targetes tornen a ser clares (el color de cada mode), i van al
      damunt d'una taula de feltre buida (`.inici-taula`, el mateix feltre de
      `.board`, amb la marca de la casa), com la de la partida.
- [x] A sota, el faristol de fusta amb catorze fitxes d'exemple (una escala,
      un grup, un joker i de soltes; `.inici-faristol`, només decora), i els
      botons de sempre a sota, al lloc dels de jugar.
- [x] Al mòbil, la taula ocupa gran part de la pantalla, com a la partida.
- [x] Després, demanat: «Treu les fitxes del faristol i posa-hi en blanc
      Remigi, tria com vols jugar; treu aquest text de dalt a la dreta i posa-hi
      la icona d'El Tauler.» El faristol porta el nom del joc en blanc (sense
      fitxes) i a dalt a la dreta hi ha la icona d'El Tauler
      (`public/eltauler-192.png`, sobre blanc), que obre eltauler.cat.

**Criteris d'acceptació (verificats)**: captures a 390 i 1280 px, en clar i
en fosc; e2e sencer.

### La icona d'El Tauler a tot Remigi, fosc per defecte i el ventall de l'inici ✅ Feta (2026-11-15)

Demanat pel jugador: «A tot Remigi canvia la icona d'escacs per la d'El
Tauler. Fes que Remigi per defecte estigui en mode fosc. Al faristol de la
pàgina principal, al costat de Remigi, posa dues o tres fitxes en ventall
perquè quedi clar que és com el Rummikub; i sota Remigi, «Inspirat en el
Rummikub».»

- [x] El rei d'escacs (♔) del panell de lliscar cap a El Tauler
      (`appSwitch.ts`) és ara la icona d'El Tauler (`public/eltauler-192.png`,
      sobre blanc), com la de l'inici.
- [x] Tema fosc per defecte (`DEFAULT_THEME` a `state/theme.ts` i l'script
      d'`index.html`): sense res desat, fosc; «Automàtic» també es desa (abans
      era no desar res). `theme-color` i el fons del manifest, foscos.
- [x] Al faristol de l'inici, tres 13 (vermell, blau i groc) en ventall al
      costat del nom, i «Inspirat en el Rummikub» sota «Remigi».

**Criteris d'acceptació (verificats)**: la prova de navegador del tema
comença en fosc i recorda clar, fosc i automàtic; captures de l'inici en
fosc (per defecte) i en clar, a 390 i 1280 px.

### Fitxes de la taula d'una mida estable ✅ Feta (2026-11-15)

Demanat pel jugador: «Fes que el tamany de les fitxes del tauler sigui
harmoniós: que no es facin molt petites segons el moviment i després tornin a
una mida mitjana o més gran. Que sempre es vegin a una mida, evitant passar a
una mida petita.»

Mesurat en una partida real al mòbil: amb les mateixes 20 fitxes a la taula,
la mida era 1 quan jugaven els rivals i 0,73 quan et tocava (i arribava a
0,52). Causes: el lloc del botó «+ Jugada nova» només es reservava al teu
torn; les pistes i els errors de sota la taula li prenien alçada; i la mida
tornava a créixer al mínim lloc lliure.

- [x] `game/boardDensity.ts`: `stableScale` (només s'encongeix si no hi cap,
      i només torna a créixer amb lloc de sobres, `GROW_MARGIN` 9 %); mínim a
      dos terços de la natural (`MIN_SCALE` 0,67, abans 0,5); en mesurar, la
      partida porta `.mesurant-taula` i les pistes, els errors i el botó de
      tornar la fitxa al faristol surten del flux (la mida no en depèn).
- [x] `BoardView`: el lloc de «+ Jugada nova» es reserva sempre (també quan
      juguen els rivals), i el botó fa l'alçada d'una jugada a la mida d'ara.
- [x] CSS: la separació entre jugades s'encongeix amb les fitxes, i una
      jugada més llarga que la taula es parteix en dues fileres dins la seva
      caixa (abans encongia tota la taula).

**Criteris d'acceptació (verificats)**: tests de `stableScale` (no rebota en
una seqüència de torns, creix quan es buida, mai per sota del mínim); la
prova de la taula plena comprova que, sense la pista, tot hi cap i que tornar
una fitxa al faristol no fa créixer les fitxes; partida real mesurada al
mòbil: 1 → 0,82 → 0,79 → 0,76 → 0,70 → 0,67, sempre baixant a poc a poc.

### El precursor del Rummikub®, la roda de configuració a tot arreu i canviar de mode des de la configuració ✅ Feta (2026-11-15)

Demanat pel jugador: «A la pàgina principal, "el precursor del Rummikub®" en
lloc d'"inspirat en". A la icona del jugador posa sempre el senyal de
configuració, del mateix estil a tota l'app. Fes que la finestra de
configuració sigui més intuitiva de tancar, amb un tancament ben integrat. A
la configuració posa sempre els dos modes que no s'estan jugant.»

- [x] Inici: «El precursor del Rummikub®» sota «Remigi».
- [x] `components/PlayerAvatar.tsx`: l'avatar del jugador sempre amb la roda
      de configuració (`.amb-config`), a l'inici, la partida, el menú del
      jugador, el perfil, el repte i la lliga (aquests dos, amb el xip del
      jugador en comptes de «⚙️ Perfil»). La icona de la secció
      «Configuració» és la mateixa roda (`.icona-config`).
- [x] `components/CloseButton.tsx`: «✕ Tanca» a dalt a la dreta, sempre a la
      vista (barra enganxada al menú del jugador i capçalera enganxada al
      perfil), i Esc tanca (`useEscapeToClose`). Al perfil, també al final.
      L'avís «està jugant» ja no tapa el menú obert.
- [x] `components/ModeSwitch.tsx`: a la configuració (menú de la partida i
      perfil), els altres dos modes amb el seu color i icona; des de l'inici,
      tots tres. La partida que es deixa es queda desada (`switchMode` a App).

**Criteris d'acceptació (verificats)**: prova de navegador nova (la roda a
l'inici i a la partida, «Tanca» i Esc tanquen, des del joc lliure surten
repte i lliga i hi porten, des del repte surten joc lliure i lliga); captures
a 390 px.

### La lliga: marcador de cada jornada, classificació per punts, victòries i diferència, i escales amb joker que es parteixen ✅ Feta (2026-11-17)

Comentaris del Lluís, passats pel jugador: «El repte està bé, però al final de
cada partida vull saber la puntuació dels altres jugadors, per saber qui ha
guanyat. I si no és la primera, vull el resultat d'aquella i l'acumulat total.
Així es pot jugar amb tàctica. / S'ha de determinar la classificació per tres
valors: punts, victòries i diferència de punts. / [El nivell dels rivals]
hauria d'anar a sota perquè es vegi bé. / Quan hi ha una escala amb comodí, si
poses una fitxa al mig per dividir-la, no es divideix i ja no funciona per
ordenar-la.»

- [x] **Marcador de cada jornada** (`LeagueScoreboard.tsx`, `tableScoreboard`):
      entre jornades, a la vista sense lliscar (abans era a la segona pàgina
      del carrusel, en barres), la teva taula del primer a l'últim amb 👑 per
      a qui l'ha guanyada i els punts de la partida; des de la segona jornada,
      també el total acumulat de punts de partida; i sempre els punts de lliga
      i la posició. L'última jornada el porta al resum de sempre. El carrusel
      passa a dues pàgines (la taula següent i la classificació amb la
      tàctica); `yourTableResult` se substitueix per `tableScoreboard`.
- [x] **Classificació per tres valors** (`standings`): punts, victòries i
      diferència, i després força i nom. Abans hi havia els enfrontaments
      directes com a segon criteri i la diferència abans que les victòries: a
      la captura, un jugador amb 10 punts, 1 victòria i −121 quedava per
      davant d'un altre amb 10 punts, 2 victòries i +13. Les columnes de la
      taula van en el mateix ordre (Pts, V, Dif) i la llegenda ho explica.
- [x] **El nivell dels rivals, a sota** de la localitat. La fila feia servir
      la classe `.lliga-lloc`, la mateixa del lloc de cada jugador a la
      classificació (una sola línia retallada amb «…»), i al mòbil el text
      quedava en «Rivals d'aquesta lliga: Mit…». Ara és `.lliga-ubicacio`, en
      columna.
- [x] **Escales amb joker que es parteixen** (`insertIntoMeld`): una còpia
      repetida al mig només partia l'escala si totes les fitxes eren números;
      amb un joker la fitxa anava al final i, amb un número repetit, l'escala
      ja no s'endreçava. Ara el número de cada posició surt de la primera fitxa
      numerada: 3-4-5-J-7-8 + un altre 5 dona 3-4-5 i 5-J-7-8 (també amb el
      doble toc). El número que fa el joker no la parteix: hi entra al seu lloc
      i el joker passa a la punta, com abans.

**Criteris d'acceptació (verificats)**: typecheck; 245 tests de la web (nous:
partir escales amb joker al mig i a la punta, el número del joker, el doble
toc; l'ordre per punts, victòries i diferència; el marcador amb l'acumulat i
els empats) i 176 del motor; les 165 proves de navegador (la de la temporada
sencera comprova el marcador sense acumulat a la jornada 1, amb «Total» a la 2
i al resum final, i el carrusel de dues pàgines); captures a 393 px de la
pantalla d'entre jornades (1a i 2a jornada) i de la lliga.

### Problemes trobats

- [2026-11-17] La primera frase («El repte està bé, però al final de cada
  partida…») és gairebé la mateixa petició del repte del 2026-11-14, que ja hi
  és. S'ha llegit com a petició per a la lliga, on el resultat de la teva
  partida era a la segona pàgina del carrusel i, de fet, la vista principal
  només en deia la teva posició. Cal confirmar-ho amb el Lluís.
- [2026-11-17] El Tauler té la seva pròpia lliga: el desempat nou només s'ha
  fet aquí.
- [2026-11-17] Les proves de navegador fixen una versió de Playwright amb un
  Chromium que no és a l'entorn; s'han executat amb el Chromium preinstal·lat
  (`executablePath`) des d'una configuració temporal que no es desa.

### La lliga: protecció de la sortida (els rivals s'afluixen mentre no has obert) ✅ Feta (2026-11-18)

Queixa d'una jugadora de la lliga mundial: «a vegades no puc ni sortir que els
adversaris ja han guanyat».

**Diagnòstic** (simulació amb el motor: un «jugador» a un nivell fix contra tres
Experts, taula de 4, qui comença sortejat; 1.200 partides per cel·la): a la
Mundial A el **2,7%** de les partides (1 de cada ~37) s'acaba sense que el
jugador hagi obert. No depèn de qui comença (1,6–3,6%, intervals que se
solapen) ni de l'habilitat (2,6% amb un Avançat). Són dues coses sumades: els
Experts acaben en ~9,5 rondes i la sort de la mà (el 37% de les mans no poden
obrir en 3 torns, el 20% en 6, l'11% en 8, amb independència de la IA). Les
taules de 3 gairebé no ho pateixen (0,1%, 15,8 rondes). La lliga no passava mai
`adaptDuringGame` al motor (només el joc lliure, apagat per defecte).

**Variants mesurades** (sense obrir · rondes · victòries de l'Avançat · punts):

| Rivals afluixats… | Sense obrir | Rondes | Guanya | Punts |
|---|---:|---:|---:|---:|
| mai (abans) | 2,6% | 9,3 | 7,9% | −31,4 |
| sempre (ajust del motor) | 0,4% | 10,5 | 11,9% | −17,2 |
| **només mentre no has obert** | **0,4%** | 9,4 | 8,0% | −29,7 |
| no reordenen mentre no has obert | 0,1% | 9,4 | 8,2% | −29,2 |

Amb el Mitjà: 2,7% → 0,2%, i la resta no es mou. S'ha triat la 3a (la més
senzilla de les que no canvien la resta de la partida: reusa l'ajust del motor).

- [x] `game/botAdjustment.ts` (`botsAdaptThisTurn`): el torn d'un bot s'ajusta
      si el jugador té la casella activada **o**, a la lliga, si l'humà encara
      no ha obert. Només mira `hasOpened` de l'estat: no es desa res, i una
      partida desada i represa s'ajusta igual. Connectat a `useGame.ts`.
- [x] 5 tests nous (`botAdjustment.test.ts`): a la lliga amb l'humà sense obrir
      (encara que els rivals ja hagin obert), un cop obert, la casella manté
      l'ajust sempre, fora de la lliga i en partides velles sense mode no hi
      ha ajust, i sense cap humà no hi ha res a ajustar.
- [x] Docs: `docs/IA-ADAPTATIVA.md` («Excepció a la lliga») i `docs/LLIGA.md`.

**Criteris d'acceptació (verificats)**: typecheck; 250 tests de la web (5 de
nous) i 176 del motor; proves de navegador de `modes`, `joc` i `torn` (57 OK, 8
saltades, que ja ho eren; inclouen la temporada sencera de lliga); i el
**cablejat**: simulant amb el `botsAdaptThisTurn` real, les 1.200 partides són
idèntiques a les de la variant mesurada (3 sense obrir de 1.200).

### Problemes trobats

- [2026-11-18] `docs/IA-ADAPTATIVA.md` deia que l'ajust «ve desactivat per
  defecte: canviar el rival a mitja partida ha de ser una decisió explícita del
  jugador». La protecció de la sortida n'és una excepció acotada a la lliga (i
  només mentre no has obert); s'ha deixat escrit allà.
- [2026-11-18] **No s'ha fet al repte** ni al joc lliure: la mesura és de la
  Mundial A de 4. El repte té el mateix mecanisme (rivals fixos) i s'hi podria
  afegir amb una línia a `botsAdaptThisTurn`, però caldria mesurar-lo abans.
- [2026-11-18] La mesura és d'un motor a un nivell fix fent de «jugador», no
  d'una persona: val per la part mecànica (durada i sort de la mà). Queda 1 de
  cada ~500 partides sense obrir, i la Mundial A continua sent molt dura per a
  qui no reordena la taula (el Mitjà hi guanya el 0,7%, l'Avançat el 8%).
- [2026-11-18] Pendent (no fet): entre 1200 i 1300 de força hi ha un salt
  brusc de dificultat (un jugador de 1200 contra rivals de 1250 guanya el 9,5%,
  mentre que a 1000→1100 en guanya el 20,4%) perquè la reordenació s'interpola linealment.
  Es podria suavitzar amb la corba que ja fan servir els jokers.


### La marca «Remigi» fixa i les normes a la «i» del feltre ✅ Feta (2026-11-18)

Demanat pel jugador: «Quan al mòbil el tauler comença a tenir moltes fitxes i
es va expandint la paraula Remigi no queda fixa a la part inferior dreta i va
pujant. Fes que quedi fixa. Totes les normes que es posen transitòriament a la
part inferior del tauler es van fent més extenses i tapen les fitxes quan n'hi
ha força, canvia per una "i" informativa al costat de Remigi que agafi brillo o
es posi vermella i pugi i baixi intensitat i que el jugador pugui clicar per
veure la norma. La de començar amb 30 punts la pots deixar fixa.»

Causes: la marca era un `position: absolute` **dins** `.board`, que és
l'element que fa scroll: amb la taula plena i desplaçada, la marca es movia amb
les jugades. I les normes eren `<p class="hint">` sota la taula: amb molta
taula prenien alçada a les fitxes (el feltre es reduïa o desbordava).

- [x] `BoardView`: la marca surt de `.board` i va a `.marca-zona`, a
      `.board-zona` (que no es desplaça), a baix a la dreta del feltre. Les
      fitxes pinten per sobre del nom (`:where(.board .tile)` amb `z-index: 1`,
      sense pesar més que `.selected`/`.highlighted`).
- [x] `BoardView`: nova prop `norma`; component `NormaInfo`, una «i» al costat
      del nom que pulsa (llum que puja i baixa; vermella i més ràpida si hi ha
      jugades invàlides) i obre un globus només en tocar-la (es tanca tocant la
      «i», fora o amb Esc). Amb `prefers-reduced-motion` es queda encesa sense
      pulsar. En apaïsat el nom s'amaga però la «i» es queda, a l'esquerra del
      rellotge.
- [x] `GameScreen`: la pista de jugades invàlides i l'explicació llarga de la
      sortida van a la «i»; sota la taula només queda una línia fixa i curta
      amb el compte de la sortida inicial («Sortida: en portes X de 30
      punts»), `.hint-sortida`, que no creix mai (una sola línia).
- [x] e2e: la prova de la pista (`joc.spec.ts`) llegeix ara la «i»; nova prova
      que la marca no es mou amb una taula plena i desplaçada (falla amb el codi
      anterior); la de la taula plena (`torn.spec.ts`) comprova que no desborda
      i que surt la «i» en comptes de la pista.

**Criteris d'acceptació (verificats)**: `npm run typecheck`, `npm test` (250) i
tots els e2e (escriptori i mòbil) en verd; captures al mòbil amb 26 jugades:
la marca és a la mateixa posició a tots els desplaçaments i una fitxa que hi
passa per sobre la tapa; el globus cap sencer a la pantalla.

### Problemes trobats

- [2026-11-18] El primer globus s'ancorava a la «i» i en pantalles estretes
  sortia per l'esquerra; ara s'ancora al costat dret de la marca.
- [2026-11-18] Els errors del motor (`.error`, p. ex. «cal sumar 30 punts») i
  l'avís de temps exhaurit continuen al lloc de sempre sota la taula: són la
  resposta a una acció teva, no una norma, i amagar-los darrere la «i» faria
  que no veiessis què ha passat. Ocupen una sola franja reservada. Si també
  tapen fitxes, es poden passar a la «i» igualment.
- [2026-11-18] El Quiz (`QuizScreen`) continua amb les seves pistes sota la
  taula: són el contingut de l'exercici, no una norma.
- [2026-11-18] Moure la marca fora de `.board` va treure-li el `position:
  absolute` genèric, i a l'**inici** (`HomeScreen`, `.inici-taula`) quedava en
  el flux, al costat de les targetes. Ara té regla pròpia
  (`.inici-taula .marca-taula`): a baix a la dreta del feltre, dins el marge de
  baix que ja hi havia, sense encavalcar-se amb les tres targetes. Prova nova a
  `e2e/inici.spec.ts` (escriptori i mòbil).

### La «i» d'error només en voler enviar, i el botó tènue ✅ Feta (2026-11-18)

Demanat pel jugador: «De partida treu la i d'informació d'error i fes que quan
l'usuari cliqui per enviar, el botó d'enviar es posi tènue i aparegui la i
informativa.»

- [x] `GameScreen`: estat `sendTried`. Mentre col·loques fitxes, les jugades
      invàlides es marquen en vermell però no surt la «i» vermella. En prémer
      «Acabar jugada» amb jugades invàlides, **no s'envia al motor** (la
      rebutjaria segur): el botó porta `.tenue` (opacitat 0,4, no `disabled`)
      i surt la «i» vermella amb la norma. S'apaga sol quan ja no queda res
      invàlid o canvia el torn; si després tornes a deixar fitxes soles, no
      torna a sortir fins que vulguis enviar.
- [x] La «i» informativa (no vermella) de la sortida de 30 punts es manté.
- [x] e2e: `joc.spec.ts` (jugada de menys de tres fitxes, la pista de la
      sortida, avançar amb jugades a mig fer) i `torn.spec.ts` ara premen
      «Acabar jugada» abans d'esperar la «i»; comproven que abans no hi és i
      que el botó es posa tènue.

**Criteris d'acceptació (verificats)**: `typecheck`, `npm test` i tots els e2e
(169, escriptori i mòbil) en verd; captura al mòbil abans/després d'enviar.

### Problemes trobats

- [2026-11-18] Les jugades invàlides ja no arriben al motor, i per tant el seu
  missatge concret (p. ex. «com a mínim 3 fitxes») ja no surt a la franja
  d'error: ho explica el globus de la «i». Els altres rebuigs del motor (sortida
  de menys de 30 punts amb jugades vàlides, tocar jugades abans d'obrir)
  continuen a la franja d'error de sempre.

### Jeroglífics: la pista a la «i» i el doble toc ✅ Feta (2026-11-18)

Demanat pel jugador: «En els jeroglífics no és necessari mostrar el missatge
inferior, el pots minimitzar d'alguna manera. També fes que el doble toc
funcioni.»

- [x] `QuizScreen`: les pistes de sota la taula (`.hint`/`.hint-be`) passen a
      la «i» del feltre (`BoardView` `norma`, rètol «Veure la pista»):
      informativa mentre proves, **verda** (`be`, nou to de `NormaInfo`) un cop
      comprovada o ensenyada la jugada. Al capçal queda només el comptador
      curt («queden N per col·locar» / «totes col·locades», `.quiz-compte`).
      Els errors del motor en comprovar continuen a la franja d'error.
- [x] Doble toc als jeroglífics: el Quiz no passava `onTap` a `useDragTile`
      i, per tant, no hi havia doble toc. Ara fa el mateix que la partida
      (`findAutoMeldIndex`; del faristol, si no encaixa, jugada nova; la taula
      només es reordena si en aquell moment ja havies obert).
- [x] El detector de doble toc surt de `GameScreen` a `game/useDoubleTap.ts`
      (amb `DOUBLE_TAP_MS`) i el fan servir tots dos.
- [x] e2e: `quiz.spec.ts` llegeix la pista a la «i» i el comptador al capçal;
      prova nova de doble toc als jeroglífics (falla sense el canvi).

**Criteris d'acceptació (verificats)**: `typecheck`, `npm test` i e2e (quiz,
torn, joc, modes, inici) en verd; captura al mòbil del jeroglífic amb la «i».

### Campió del món: confeti, trofeu i diploma ✅ Feta (2026-11-19)

Demanat pel jugador: «Fes alguna cosa espectacular com confeti o el que creguis
si algú guanya la lliga mundial divisió A com a millor jugador del món. Fes que
pugui compartir el logro per WhatsApp i es generi un diploma que la persona es
pugui descarregar.» Disseny a **`docs/LLIGA.md`** (apartat «Campió del món»).

- [x] **Qui és campió** (`lliga/champion.ts`, pur): acabar 1r a la Mundial A
      (`tier === TOP_TIER` i `rank === 1`, el `movement: 'champion'` que ja
      desava `closeSeason`). Cap canvi al model de lliga ni al desat.
- [x] **Celebració** (`screens/ChampionCelebration.tsx`): finestra a pantalla
      completa amb el trofeu amb raigs, el títol «Ets el millor jugador del
      món!», les xifres de la temporada i el diploma; confeti de llenç
      (`components/Confetti.tsx`: canons a banda i banda, descàrrega al mig i
      pluja; sense llibreries; s'atura sol; sense confeti amb
      `prefers-reduced-motion`). S'obre sola **un sol cop per títol**
      (`remigi:campio:<finishedAt>` a `localStorage`) en acabar la temporada, i
      es pot tornar a veure amb «Diploma de Millor jugador del món» a la
      revisió de temporada i amb «Diploma» a cada títol del palmarès.
- [x] **Diploma** (`lliga/diplomaCanvas.ts`): PNG d'un A4 apaïsat a 150 ppp
      (1754×1240) dibuixat al llenç, tot vectorial i sense connexió: marc d'or,
      fitxes «REMIGI», nom del jugador, «Millor jugador del món», Lliga Mundial
      · Divisió A, punts i victòries, data en català, segell i número de sèrie
      estable. Es genera en obrir la celebració perquè sigui a punt en compartir.
- [x] **WhatsApp**: al mòbil, el menú de compartir del sistema
      (`navigator.share` amb el PNG i el missatge, on surt WhatsApp); a
      l'ordinador, `wa.me` amb el missatge a punt i el diploma es descarrega
      per adjuntar-lo. A banda, «Descarrega el diploma».
- [x] Proves: `champion.test.ts` (títol, data, sèrie, fitxer, missatge, enllaç,
      celebrar un sol cop), `Confetti.test.ts` (esclat, pluja, gravetat,
      independència del refresc) i `e2e/campio.spec.ts` (celebració un sol cop,
      confeti pintat, diploma de 1754×1240, descàrrega PNG, menú de compartir
      simulat, WhatsApp a l'ordinador, i que cap altra lliga no el dona).

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd (176
del motor i 266 de la web, 16 de nous); `npm run build` correcte; e2e
`campio.spec.ts` (10, escriptori i mòbil) i `modes.spec.ts` en verd; captures en
escriptori i mòbil de la celebració i del diploma.

### Problemes trobats

- [2026-11-19] El diploma tapava els botons de la celebració: en una columna
  que desborda, el contenidor de la imatge s'encongia i la imatge sortia per
  fora. Resolt amb `flex: none` als fills de `.campio`; l'e2e de WhatsApp ho
  detectava («intercepts pointer events»).
- [2026-11-19] Les cintes del segell xafaven el número de sèrie: cintes més
  curtes i número a la cantonada de baix a l'esquerra.
- Pendent (no demanat): una fanfàrria sonora. L'app ja té música d'espera
  entre jornades; afegir-hi un so de victòria demanaria respectar-ne l'opció de
  silenciar.

### Missatge de WhatsApp del campió ✅ Feta (2026-11-19)

Demanat pel jugador: al missatge de WhatsApp, canviar «T’atreveixes a jugar-me?» per
«T’atreveixes a succeir-me?» (qui rep el missatge ha de destronar el campió).

- [x] `shareMessage` (`apps/web/src/lliga/champion.ts`) diu «T’atreveixes a succeir-me? 🎲».
- [x] `champion.test.ts` comprova la frase nova.

**Criteris d'acceptació (verificats)**: `typecheck` net i `npm test` en verd.

### La partida del dia ✅ Feta (2026-11-20)

Demanat pel jugador: una funció nova al nivell de la lliga que enganxi la gent
a jugar. La partida «on les fitxes a la vista siguin les mateixes i la resta de
fitxes estiguin en el mateix ordre, s'ha de contar per nombre de jugades i en
cas de no guanyar els punts restants. Després per ratxa de dies número 1.»

- [x] Una partida al dia igual per a tothom (`apps/web/src/dia/daily.ts`): la
      llavor surt de la data (`daySeed`), i amb ella la mà, el sac en el mateix
      ordre i els noms dels rivals (2, nivell Mitjà). Comença sempre el jugador.
- [x] Els rivals juguen amb una llavor per torn (`turnSeed`, `GameSetup.seed` a
      `useGame.ts`): davant de la mateixa taula fan la mateixa jugada a tots els
      aparells, i reprendre la partida no canvia res.
- [x] Puntuació: si guanyes, les teves jugades (`humanMoves`, robar inclòs); si
      no, els punts que et queden a la mà. Qualsevol victòria val més que
      qualsevol derrota (`compareResults`).
- [x] Un sol cop al dia: el primer resultat del dia és el que compta
      (`recordResult`), i la partida a mitges es desa a part (`remigi:game:dia`).
- [x] Ratxa de dies seguits de número 1 (`currentStreak`, viva fins que s'acaba
      el dia) i millor ratxa (`bestStreak`), amb els quadrets dels últims 7 dies.
- [x] Bàner horitzontal sota els tres modes de l'inici, pantalla pròpia (`DiaScreen.tsx`),
      final de partida amb el resultat i botó de compartir (menú del mòbil o
      WhatsApp, i copiar). Accés també des del canvi de mode.

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(176 del motor i 284 de la web, 18 de nous a `daily.test.ts`); e2e sencer en
verd (185), amb `e2e/dia.spec.ts` nou (mateix faristol i rivals en dos
navegadors nets; la partida es juga un cop i el resultat queda) i
`modes.spec.ts` actualitzat; captures de l'inici i de la pantalla del dia en
escriptori i mòbil.

### Problemes trobats

- [2026-11-20] Sense servidor no hi ha classificació entre jugadors: «número
  1» vol dir guanyar la teva taula del dia. La comparació amb altres es fa
  compartint el resultat. Pendent si mai hi ha servidor: rànquing del dia.
- [2026-11-20] El dia era el de l'hora local del jugador — resolt el mateix
  dia: ara és el de Barcelona per a tothom.
- [2026-11-20] A partir de la primera jugada diferent, la partida de cadascú
  s'allunya (els rivals reaccionen al que fas tu); el que és comú és la mà, el
  sac i qui juga cada torn.

### Compte de Google i rànquings de la partida del dia ✅ Feta (2026-11-20)

Demanat pel jugador: «Enllacem l'app amb compte de Google … i després podem fer
els rankings.» Projecte de Firebase `remigi-c37ac`, creat pel jugador.

- [x] Login amb Google (Firebase Auth, finestra emergent i redirecció si està
      bloquejada), opcional, des de la pantalla de la partida del dia.
- [x] Rànquing d'avui i rànquing de ratxes vives (Firestore Lite), amb l'àlies
      del jugador i mai el nom ni el correu de Google.
- [x] El resultat i la ratxa pugen sols en acabar la partida o en entrar.
- [x] Regles de seguretat a `firestore.rules` (un resultat per jugador i dia,
      no modificable; valors coherents).
- [x] Firebase es carrega a demanda (fitxers apart del build).

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd (176
del motor i 291 de la web, 7 de nous a `ranking.test.ts`); `npm run build`
correcte; e2e sencer en verd (185); captura del panell de rànquing al mòbil;
la consulta arriba a Firestore (respon `permission-denied` fins que es publiquin
les regles).

### Problemes trobats

- [2026-11-20] Les regles de Firestore s'han de publicar a mà a la consola
  (`firestore.rules`): l'agent no té accés al projecte de Firebase.
- [2026-11-20] El login real amb Google no es pot provar des de les proves
  automàtiques; s'ha de comprovar a la web publicada.
- Pendent: verificar els resultats al servidor reproduint les jugades (Cloud
  Functions, pla Blaze).

### Compte de Google: només nivell, lliga en curs i rànquings ✅ Feta (2026-11-20)

Demanat pel jugador: «fes que google només guardi nivell del jugador i lliga a
la qual està jugant amb el nom dels jugadors, així com el rankings de la prova
diària. No facis que guardi l'historial de partides ni res més».

- [x] Desat privat `perfils/{uid}` (`cloud/cloudSave.ts`): nom, nivell i lliga
      en curs amb els rivals, el calendari i la classificació. Sense historial,
      temporades acabades (només quantes) ni noms recents.
- [x] En entrar, de cada part es queda la més avançada; després es puja cada
      canvi (`cloud/useCloudSync.ts`). Res no es puja abans de llegir el compte.
- [x] La ratxa de la partida del dia es recupera en un altre aparell
      (`DailyState.carried`, `withCarried`).
- [x] Entrar amb Google també des del perfil (`components/GoogleAccount.tsx`).
- [x] Regles de `perfils/{uid}` a `firestore.rules` (només el propi jugador).

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd (176
del motor i 298 de la web, 7 de nous); e2e sencer: 184 de 185 a la primera, i la
que va fallar (`modes.spec.ts:283`, compte enrere entre jornades) passa 6 de 6
repetida.

### Problemes trobats

- [2026-11-20] Firestore no accepta llistes dins de llistes: el calendari de la
  lliga es codifica com un text per jornada (`encodeSchedule`).
- [2026-11-20] Si s'ha jugat la partida del dia en un altre aparell, en aquest
  es pot tornar a jugar; el rànquing es queda amb el primer resultat (no es pot
  modificar).
- [2026-11-20] La sincronització amb el compte real no es pot provar
  automàticament: cal provar-la a la web publicada amb les regles publicades.

### Inici amb els colors de les fitxes ✅ Feta (2026-11-20)

Demanat pel jugador: els tres calaixos de dalt i el bàner de sota, cadascun
amb el color d'un grup de fitxes del Remigi, i el text en blanc o negre.

- [x] Joc lliure vermell, Repte blau, Lliga groc i Partida del dia negre (els
      colors de `.tile-red`, `.tile-blue`, `.tile-orange` i `.tile-black`),
      igual en mode clar i fosc. Text blanc, i negre sobre el groc.
- [x] Icona en un disc del color del text i botó a l'inrevés (fons del color
      del text, lletra del color del calaix). Només a l'inici (`.inici-taula`).

**Criteris d'acceptació (verificats)**: build correcte; e2e `inici`, `dia` i
`modes` en verd; captures en mode fosc i clar, mòbil i escriptori.

- [x] (2026-11-20) Lliga també amb text, icona i botó blancs: el groc es puja
      cap a or (`#d9a000` → `#b07d00`), amb ombra al text i l'estat sobre fons
      més fosc; la lletra del botó i el dibuix de la icona, en or fosc
      `#8a5f00` (5.5:1 sobre blanc).

### Partida del dia: hora de Barcelona i bàner amb la ratxa ✅ Feta (2026-11-20)

Demanat pel jugador: «Indica hora de Barcelona, fes el banner negre de partida
del dia una mica més ampli i visible, podries posar ratxa de la persona».

- [x] El dia de la partida és el de Barcelona (`dayKey` amb `Europe/Madrid`),
      i el bàner diu quant falta: «Acaba en 5 h 18 min · hora de Barcelona»
      (o «Nova partida en…» si ja està feta). Es repinta cada 30 s a l'inici.
- [x] Bàner més gran i amb vora clara; la ratxa sempre a la vista (número gran
      amb 🔥, apagat si és 0, i la millor a sota). Al mòbil, el botó a tota
      l'amplada a sota.

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(3 de nous: dia de Barcelona a l'hivern i a l'estiu, compte enrere); e2e
`inici`, `dia` i `modes` en verd; captures en mode fosc i clar, mòbil i
escriptori.

### Entrar amb Google amb el nom, i convidar a la partida del dia ✅ Feta (2026-11-20)

Demanat pel jugador: el login de Google «el més natural» i que «integri el nom
d'usuari», i «una opció de compartir el repte diari per fer que la gent s'hi
sumi».

- [x] «Entra» amb Google al capçal de l'inici, al costat del jugador; amb
      sessió, sota el nom hi diu «desat a Google». També al perfil, al
      rànquing del dia i al final de la partida del dia (`CloudContext`).
- [x] En entrar amb el nom de casa («Jugador»), un diàleg demana un cop amb
      quin nom vols jugar i proposa el nom de pila del compte
      (`NameDialog`). El nom complet i el correu no surten mai.
- [x] «📣 Convida amics» (menú de compartir del mòbil o WhatsApp, i copiar
      l'enllaç) a l'inici, a la pantalla del dia i al final de la partida.
      L'enllaç (`?partida=dia`) obre directament la partida del dia, i la
      invitació porta el número del dia i la teva ratxa.

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(301 de la web); e2e sencer en verd (187, amb una de nova: l'enllaç
d'invitació); captures al mòbil.

### Partida del dia més simple ✅ Feta (2026-11-20)

Demanat pel jugador: «Fes molt més simple»: entrar amb Google només a dalt de
l'inici; el bàner porta directament a la partida; un sol botó per compartir
el resultat amb «Em superes?»; a dalt, la posició al rànquing (la ratxa ja és
al bàner).

- [x] Google, només al capçal de l'inici («Entra amb Google», al mòbil
      «Entra»; amb sessió, la «G» amb ✓ i tocar-la deixa sortir). Fora del
      perfil, del rànquing i del final de partida. El diàleg del nom es queda.
- [x] El bàner (i el canvi de mode i l'enllaç `?partida=dia`) obre
      directament la partida; si ja s'ha jugat avui, el resultat i el rànquing.
- [x] Fora «Convida amics»: un sol botó «📣 Comparteix: em superes?» amb el
      resultat, els quadrets i l'enllaç que obre la partida del dia.
- [x] A dalt del final de partida i de la pantalla del dia, «Ets el 3r de 25
      al rànquing d'avui» (`fetchDayPlace`, comptatge de Firestore); sense
      compte, on s'entra.
- [x] Pantalla del dia reduïda a posició, resultat, compartir i rànquing.

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(301 de la web); e2e `dia`, `inici` i `modes` en verd (34); captures al mòbil.
El rànquing ja carrega de Firestore amb les regles publicades.

### Targeta del resultat de la partida del dia ✅ Feta (2026-11-20)

Demanat pel jugador: la finestra flotant del final de la partida del dia «molt
més ben integrada a nivell de colors i disseny», «canvia l'icona de
comparteix» i «molt més atractiva».

- [x] `DailyResultCard` (final de partida i pantalla del dia): negra com el
      bàner, franja dels quatre colors de les fitxes, llum groga si guanyes i
      vermella si no; la xifra que compta dins d'una fitxa del Remigi (blava:
      jugades; vermella: punts a la mà); posició al rànquing en una píndola.
- [x] Botó de compartir blanc i gran amb una icona de compartir de debò
      (`ShareIcon`, la fletxa que surt de la capsa) en lloc del 📣:
      «Comparteix · Em superes?».
- [x] Identitat de la partida del dia en blanc i negre (abans lila), també a
      les pestanyes del rànquing.

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(301); e2e sencer en verd (187); captures del final de partida i de la
pantalla del dia al mòbil.

### Firestore dins de la quota gratuïta ✅ Feta (2026-11-20)

Demanat pel jugador: que Firebase arribi al màxim de gent sense pagar quotes.

- [x] Rànquing d'avui: top 10 (abans 50), i la teva fila a sota si no hi ets.
- [x] Rànquing de ratxes: top 10 de les vives filtrat a Firestore
      (`lastDay in [ahir, avui]`, índex de `firestore.indexes.json`), amb
      lectura de reserva (30) mentre l'índex no existeixi. Abans, 150.
- [x] Rànquings desats 10 minuts a l'aparell (`cloud/cache.ts`), esborrats en
      pujar el teu resultat.
- [x] Posició: dos recomptes amb la puntuació coneguda (abans, una lectura i
      fins a 6 reintents). El resultat del dia es puja sense llegir-lo abans.
- [x] Nivell i lliga: com a molt cada 30 minuts, i en tancar o amagar l'app
      (`uploadDelay`, `pagehide`/`visibilitychange`).

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(304 de la web, 3 de nous); e2e sencer en verd (187).

### Problemes trobats

- [2026-11-20] L'índex compost del rànquing de ratxes s'ha de crear a la
  consola (Firestore → Índices); l'agent no hi té accés. Sense, el rànquing
  funciona amb la lectura de reserva.
- [2026-11-20] La CI de `main` va fallar en fusionar (#64) pel temps: el test
  del repte (3 partides senceres amb fitxes a l'atzar) va passar dels 30 s a
  l'escriptori (30 i 36 s), amb el mateix codi que havia passat dues vegades a
  la branca. Resolt amb `test.slow()` al repte i a la temporada de lliga (el
  triple de temps), sense saltar cap test.

### Sincronitzat amb Google: la «G» sobre l'avatar ✅ Feta (2026-11-20)

Demanat pel jugador: que un cop sincronitzat no es desplaci la icona d'El
Tauler, i el símbol de sincronitzat sobre la icona del jugador.

- [x] Amb sessió, el botó de Google del capçal desapareix i la «G» surt a dalt
      a l'esquerra de l'avatar (la roda és a baix a la dreta). El Tauler es
      queda a la mateixa línia. Fora el text «· desat a Google».
- [x] Sortir del compte: al perfil (`GoogleSignOut`), que s'obre tocant el
      jugador.

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd;
e2e `dia`, `inici`, `perfil` i `modes` en verd; captura del capçal amb i
sense sessió (la sessió, simulada).

### Rànquing més net ✅ Feta (2026-11-20)

Demanat pel jugador: el número de jugades a dalt (dins del rànquing) i, al
costat del nom, només el número; si ha perdut, el signe menys i els punts en
vermell.

- [x] Capçalera de columnes (`#`, `Jugador`, `Jugades` / `Dies`): la paraula
      surt un sol cop. Cada fila: posició, nom sencer i el número (victòria:
      jugades; derrota: «−punts» en vermell; ratxes: «🔥 N»). El resultat
      sencer queda per als lectors de pantalla (`aria-label`).

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd;
e2e `dia` i `inici` en verd; captura amb dades de Firestore simulades.

### Desempat del rànquing del dia ✅ Feta (2026-11-20)

Demanat pel jugador, en lloc de canviar la dificultat (es queda Mitjà per a
tothom fins que hi hagi dades).

- [x] `score` amb desempat: victòria, `jugades × 1000 + (999 − punts dels
      rivals)`; derrota, `1.000.000 + punts × 1000 + jugades`. Camp nou
      `rivals` al resultat (i a `DailyResult`).
- [x] Compatible amb els resultats d'abans (es tornen a puntuar en llegir-los)
      i amb les regles d'abans (si no accepten `rivals`, es desa el format
      antic).
- [x] `firestore.rules` accepta els dos formats.

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(306, 2 de nous); e2e `dia` i `inici` en verd.

### Problemes trobats

- [2026-11-20] Cal tornar a publicar `firestore.rules` a la consola perquè
  s'acceptin els resultats amb desempat; mentrestant es desen sense.

### Desempat a la vista i reinici del dia #1 ✅ Feta (2026-11-20)

Demanat pel jugador: reiniciar per aquesta vegada la partida del dia per
tornar-la a jugar, i que es vegin els punts dels rivals (el desempat) en verd,
al resultat i al rànquing.

- [x] `resetLaunchDay`: un sol cop (`remigi:dia:reinici-1`) i només el
      2026-11-20, s'esborra el resultat del dia #1 d'abans del desempat (sense
      `rivals`) i la ratxa portada d'aquell dia.
- [x] Targeta del resultat: «+245 punts dels rivals» en verd.
- [x] Rànquing d'avui: columna «Rivals» en verd (+245) al costat de les
      jugades; buida a les derrotes i «—» als resultats d'abans.

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(307, 1 de nou); e2e `dia`, `inici` i `modes` en verd; captura amb dades
simulades.

### Problemes trobats

- [2026-11-20] El resultat ja pujat a Firestore (`dia/2026-11-20/resultats/{uid}`)
  no es pot esborrar des de l'app (les regles no ho deixen): s'ha d'esborrar a
  la consola perquè el de la segona partida hi pugui entrar.

### Dificultat de la partida del dia segons el dia de la setmana ✅ Feta (2026-11-20)

Demanat pel jugador: variar la dificultat durant la setmana, tenint en compte
que «el jugador sempre ha de poder obrir però tampoc necessita ser fàcil».

- [x] `dia/plan.ts`: força dels rivals per dia (de 1000 el dilluns a 1400 el
      dissabte; el diumenge, 3 rivals a 1350), sense Expert.
- [x] Sortida garantida: de fins a 12 barreges del dia, la primera amb sortida
      possible com a molt al 3r torn del jugador (simulant-ho amb el motor,
      determinista). En 300 dies: sense filtre, 41 % no; amb filtre, 0 %.
- [x] Bàner amb el dia i la dificultat (●●●●○), targeta i missatge de
      compartir amb la dificultat, i la ratxa de dies jugats al bàner.

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(312, 5 de nous a `plan.test.ts`); e2e sencer en verd (187; els de la partida
del dia ja admeten 2 o 3 rivals); captura del bàner.

### Problemes trobats

- [2026-11-20] El dia #1 (divendres) canvia de partida a mig dia: passa de
  Mitjà a Exigent i potser a una altra barreja. Només afecta qui la torni a
  jugar avui (el reinici del dia #1).

### La posició al rànquing, la de la llista ✅ Feta (2026-11-20)

Informat pel jugador: la targeta deia «Ets el 4t de 4» i a la llista era 2n.
La targeta comptava amb el resultat de l'aparell (la partida tornada a jugar
després del reinici del dia #1), mentre que la llista mostra el resultat desat a
Firestore (el primer, que no s'havia esborrat); i comparava puntuacions d'abans
i de després del desempat.

- [x] `fetchMyDayPlace`: si ets al top, la posició de la llista (sense cap
      lectura més); si no, el teu resultat desat i quants n'hi ha de millors.
      La targeta i la teva fila de sota el top fan servir el mateix.
- [x] Sense «de N»: només «Ets el 2n al rànquing d'avui».

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd;
e2e `dia` i `inici` en verd.

### Reinici de la competició diària per a tothom ✅ Feta (2026-11-20)

Demanat pel jugador: «fes un reset per tots per començar de 0 amb els darrers
canvis».

- [x] `DAILY_RESET` (`remigi:dia:reinici` = '2'): un cop a cada aparell,
      s'esborren els resultats i les ratxes de la partida del dia, la partida
      del dia a mitges, el pla del dia, el rellotge i els rànquings desats. El
      nivell i la lliga no es toquen. Substitueix el reinici del dia #1.
- [x] A Firestore, el jugador esborra les col·leccions `dia` i `jugadors`
      (l'app no pot esborrar resultats d'altres).

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(311); e2e `dia`, `inici`, `modes` i `perfil` en verd.

### Entrar amb Google a l'iPhone ✅ Feta (2026-11-21)

Informat pel jugador: «hi ha problemes per loggejar a Google als iPhones».

- [x] Causa principal: en tocar «Entra», l'app primer baixava Firebase i després
      obria la finestra de Google; Safari només la deixa obrir dins del mateix
      toc, la bloquejava, i la redirecció de reserva no funciona a Safari.
      Ara Firebase es carrega a l'inici (`preloadFirebase`, `useCloud` actiu a
      l'inici) i la finestra s'obre sense cap espera.
- [x] Navegadors integrats (Instagram, Facebook…): avís per obrir l'enllaç a
      Safari o Chrome (`cloud/browser.ts`, amb proves).
- [x] Redirecció que torna sense sessió: avís (`checkRedirect`).

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(314, 3 de nous); e2e sencer en verd (187). No s'ha pogut provar amb un iPhone
de debò ni amb un compte real.

### Ratxa de partides guanyades, sense rellotge, «Com funciona» i classificació d'ahir ✅ Feta (2026-11-21)

Demanat pel jugador: la ratxa, de partides del dia guanyades seguides (no de
quedar número 1 de la classificació); la partida del dia sempre sense
rellotge; al bàner, una icona d'informació i un enllaç a la classificació; i
a la classificació, també la del dia anterior (només aquell, sense històric).

- [x] Textos de la ratxa: «partides guanyades seguides» (era «dies número 1»;
      el càlcul ja era de partides guanyades).
- [x] `GameScreen`: a la partida del dia, `turnSeconds` sempre null.
- [x] Bàner: ara és un bloc (no un sol botó) amb el botó principal estès per
      sobre (`::after`), «ⓘ Com funciona» (explicació desplegable: 00 h,
      mateixes fitxes i ordre de la pila, sense rellotge, desempat) i
      «🏆 Classificació» (pantalla del dia).
- [x] Classificació: pestanyes Avui · Ahir · Ratxes; a «Ahir», la teva fila si
      no ets al top. La línia de punts només separa la teva fila afegida
      (`RankRow.gap`), no els empats.

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(314); e2e sencer en verd (190, 2 de nous: «Com funciona» i classificació; sense
rellotge); la de lliscar cap a El Tauler (mòbil) va fallar un cop i passa 3 de
3 repetida; captures del bàner i de la classificació d'ahir.

### Jugadors automàtics de la partida del dia ✅ Feta (2026-11-21)

Demanat pel jugador: que MirdeTost jugui sol cada dia la partida del dia,
publiqui el resultat a la classificació amb la seva pròpia ratxa, més fort o
més fluix segons el dia, alguns dies sense jugar, i entre les 8 h i les 12 h;
barrejat com un jugador normal (decisió del jugador, per donar sensació de
participació; es retiraran quan hi hagi prou gent). Document per crear-ne més.

- [x] `apps/web/src/bots/automatic.ts` (pur, amb proves): força i hora de cada
      dia, dies sense jugar, la partida jugada de debò amb el motor, la ratxa.
- [x] `tools/jugadors-automatics/` (carpeta pròpia, amb `firebase-admin` i
      `tsx`; no carrega la web): `jugadors.json` i `publica.ts` (`--prova`,
      `--ara`, `--dia=`).
- [x] `.github/workflows/jugadors-automatics.yml`: cada mitja hora de 6 a 11
      UTC; escriu amb el secret `FIREBASE_SERVICE_ACCOUNT`.
- [x] `docs/JUGADORS-AUTOMATICS.md`: com funcionen, posar-ho en marxa, crear-ne
      més, retirar-los i cost.
- MirdeTost automàtic és un jugador nou (uid propi), separat del compte de
  Google que es deia igual.

**Criteris d'acceptació (verificats)**: `typecheck` net (web i script);
`npm test` en verd (5 de nous); `publica.ts --prova` per a 8 dies (força i
resultat de cada dia, un dia sense jugar). No s'ha pogut provar l'escriptura a
Firestore: cal el secret.
- [2026-11-21] La CI de `main` va fallar en fusionar (#75) per temps: el test
  «el soroll no treu cap rival del marge del motor» (unes 170.000 forces, un
  `expect` per força) va trigar 5,2 s a la CI, amb el límit de 5 s per defecte.
  No tenia res a veure amb el canvi. Resolt: recull les forces fora de marge i
  les comprova d'un sol cop, i porta el mateix límit de 30 s que el test del
  costat.

### Classificació sencera amb fotografies, i 4 execucions al dia ✅ Feta (2026-11-21)

Demanat pel jugador: una classificació tan gran com jugadors hi hagi sense
passar de la quota, actualitzada a hores fixes (tres, triades per a la gent
d'aquí), la primera de l'endemà amb el total del dia anterior; i reduir les
execucions dels jugadors automàtics a 2 al dia.

- [x] `cloud/snapshot.ts` (pur, amb proves): la fotografia (`classificacio/{dia}`,
      tots els resultats en un document), la teva fila provisional i les hores.
- [x] `fetchDayView`: amb menys de 50 jugadors, en directe i sencera; amb més,
      la fotografia (1 lectura). Si la fotografia no es pot llegir, en directe.
      La targeta (`DayPlace`) i la classificació fan servir la mateixa vista.
- [x] La classificació diu d'on surt i quan s'actualitza; «Com funciona», també.
- [x] Tasca: 4 cops al dia a hores fixes en UTC (08:02, 10:02, 14:02, 21:02 =
      9, 11, 15 i 22 h a l'hivern; una hora més a l'estiu). Jugadors a les dues
      primeres; fotografia a la 1a, 3a i 4a; final d'ahir a la 1a.
- [x] `firestore.rules`: `classificacio` es pot llegir; només l'escriu la tasca.

**Criteris d'acceptació (verificats)**: `typecheck` net (web i script); `npm
test` en verd (323, 4 de nous); `publica.ts --prova` amb les tres accions.
L'escriptura de la fotografia no s'ha pogut provar aquí (cal el secret).

### Els enllaços compartits, sempre a eltauler.cat/remigi ✅ Feta (2026-11-21)

Demanat pel jugador: que l'adreça amb el nom del compte de GitHub
(`segueix.github.io`) no s'escampi.

- [x] `ui/gameUrl.ts` torna sempre `PUBLIC_REMIGI_URL` (eltauler.cat/remigi):
      resultat del dia, «Em superes?» i campió. `ChampionCelebration` fa servir
      la mateixa funció.
- [x] L'avís de l'iPhone diu «obre eltauler.cat/remigi a Safari».
- [x] README: l'adreça per jugar és eltauler.cat/remigi.
- Pendent (opcional): que segueix.github.io/remigi porti sol a eltauler.cat
  quan la majoria de jugadors hagin entrat amb Google (cada adreça té les seves
  dades al mòbil).

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(324, 1 de nou).

### Remigi als cercadors: rummy i Rummikub®, visibles ✅ Feta (2026-11-21)

Demanat pel jugador: mirar si Remigi està ben indexat i posar text que el
relacioni amb el rummy i el Rummikub (aquest, ocult).

- Revisat: títol, descripció, `canonical` a eltauler.cat/remigi, dades
  estructurades, `robots.txt` i `sitemap.xml` d'El Tauler bé. Un cercador
  provat no troba eltauler.cat/remigi per «remigi online gratis».
- **No s'ha fet text ocult**: Google el castiga (política de «hidden text») i
  Rummikub és una marca registrada. Tot el text és visible.
- [x] `index.html`: text dins de `#root` (el llegeixen els cercadors sense
      JavaScript; React el substitueix en arrencar), títol i descripcions amb
      «rummy» i «precursor del Rummikub®», dades estructurades amb el gènere.
- [x] «Com es juga»: el Remigi, de la família del rummy i precursor del
      Rummikub®.
- [x] `sitemap.xml` (el de Remigi): `lastmod` al dia.

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(324); e2e sencer en verd (191); captura de la pàgina sense JavaScript.

### Pàgina «Rummikub en català» ✅ Feta (2026-11-21)

Demanat pel jugador: que qui cerqui «rummikub» amb el Google en català hi trobi
el Remigi.

- [x] `apps/web/public/rummikub-en-catala/index.html` (eltauler.cat/remigi/rummikub-en-catala/):
      pàgina estàtica en català per a cerques com «rummikub en català»,
      «rummikub online gratis»: què és, regles, modes, preguntes freqüents
      (dades estructurades FAQPage) i avís de marca («Rummikub® és una marca
      registrada… no hi tenim relació»). Tot visible.
- [x] Enllaçada des de «Com es juga» i al `sitemap.xml` de Remigi.
- [x] `sw.js`: només la pàgina del joc es desa com a «pàgina desada»; les
      altres pàgines dins de /remigi/ van a la xarxa (abans s'haurien desat al
      lloc del joc).
- No es pot garantir la posició a Google; per «rummikub» a seques hi ha el web
  oficial i botigues. Les cerques en català són les que es poden guanyar.

**Criteris d'acceptació (verificats)**: build correcte; e2e sencer en verd
(195, 4 de nous a `seo.spec.ts`: la pàgina i el service worker); captura.
- [2026-11-21] Pel risc de marca, decidit amb el jugador (opció A): fora
  «el precursor del Rummikub®» de tot arreu (afirmació històrica no
  demostrable); als títols (títol de les pàgines, h1, subtítol de l'inici),
  «de la família del rummy», sense la marca; al text i a les respostes, el
  Rummikub es manté com a comparació («com el Rummikub®»), amb l'avís de marca.
- [2026-11-21] L'adreça de la pàgina passa a `/remigi/rummy-en-catala/` (sense
  la marca, com els títols). L'antiga, `/remigi/rummikub-en-catala/`, queda com
  a redirecció (`noindex`, `canonical` a la nova). Google encara no l'havia
  indexada.

### Un minut de relax entre jornades de la lliga ✅ Feta (2026-11-21)

Demanat pel jugador: allargar a un minut el descans entre jornades de la lliga
i ajustar-hi la música.

- [x] `LEAGUE_INTERLUDE_SECONDS` = 60 (el repte continua amb 30):
      `useInterludeCountdown` i `useInterludeMusic` reben la durada.
- [x] La música, un bucle una mica més llarg que el descans
      (`musicSecondsFor`: 32 s per a 30, 64 s per a 60), per no sentir-la
      repetir-se. `radioambient.js` (còpia d'El Tauler) accepta
      `composeJingle(…, { loop, seconds })`, desa `spec.seconds` i renderitza
      el bucle a aquesta durada; els bucles llargs fan A A' B A' B en lloc de
      repetir la B sola. Si es torna a copiar el fitxer d'El Tauler, cal
      conservar aquest canvi.
- [x] «Música infinita» desa la durada de cada peça (`Piece.seconds`) i la
      torna a compondre igual.

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(327, 3 de nous: els cinc estils a 64 s, 32 s per defecte, el registre); e2e
`modes` en verd (26).

### Jugadors automàtics que no se salten cap dia ✅ Feta (2026-11-22)

El 22-11-2026 les execucions programades de GitHub de les 9 i les 11 h no van
arribar (i les del dia abans van arribar 4–6 h tard): MirdeTost no va publicar
fins que es va llançar a mà. Demanat pel jugador: que no se salti cap dia que
li toca jugar.

- [x] `publica.ts --auto` (totes les programades): tot el que falti, segons
      l'hora de Barcelona i Firestore — jugadors d'ahir pendents
      (`botPending`, per la fitxa `jugadors/{uid}`), final d'ahir si no hi és
      (des de les 6 h), jugadors d'avui als quals ha arribat l'hora, fotografia
      d'avui si en toca (`snapshotDue`).
- [x] 9 execucions al dia, a minuts lluny de l'inici de l'hora (`:17`, `:37`,
      `:47`), amb reserves; no repeteixen res.
- [x] El test e2e de la marca de l'inici, amb hora fixa (a mitjanit el bàner
      es redibuixava enmig de les mesures).

**Criteris d'acceptació (verificats)**: `typecheck` net (web i script); `npm
test` en verd (333, 6 de nous); `publica.ts --auto --prova` avui i demà; e2e
`inici` i `dia` en verd.

### Desfer pas a pas i lema de divertiment diari ✅ Feta (2026-11-22)

Demanat pel jugador: que desfer torni enrere moviment a moviment i que, deixant
el botó premut, ho desfaci tot; i un lema a l'inici com el del Paraulògic o el
Wordle.

- [x] `useGame`: història d'esborranys del torn; `undoStep` treu l'últim
      moviment (sense història, p. ex. en una represa, torna a l'inici del
      torn) i `resetTurn` ho desfà tot. Es buida en canviar de torn.
- [x] Botó «Desfer» (`UndoButton`): un toc, un pas enrere; mantenir premut
      600 ms, tota la jugada (amb vibració curta on n'hi ha). Manté el nom
      accessible «Desfer canvis».
- [x] Lema «El teu nou divertiment diari, com el Paraulògic o el Wordle», a
      dalt del bàner de la partida del dia (a tota l'amplada).

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(333); e2e de desfer en verd (escriptori i mòbil, 1 de nou).

### Partida del dia: un sol cop a tots els aparells ✅ Feta (2026-11-22)

Demanat pel jugador: si has jugat la partida del dia al mòbil i vas a
l'ordinador, que no la puguis tornar a jugar i que hi vegis el resultat.

- [x] `fetchDayResult` (`dia/{dia}/resultats/{uid}`, que ja era de lectura
      pública: cap canvi de regles) i `adoptResult` a `daily.ts`: el resultat
      del compte mana i porta la ratxa dels dies que aquí no consten.
- [x] `useCloudSync`: el porta en entrar al compte, en tornar a l'app (com a
      molt cada 15 s) i, abans de pujar-ne un, mira si ja n'hi ha un altre.
      Retorna `{ ready, checkDaily }`.
- [x] `App`: `playDaily` comprova el compte abans de jugar (màxim 4 s); si la
      partida d'aquell dia era oberta o a mitges, es tanca i es mostra el
      resultat (i es treu el desat a mitges).

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(336, 3 de nous); e2e `dia` en verd. La sincronització amb Firebase real no
es pot provar en aquest entorn (cal entrar amb Google).

### Ordre de l'inici: Remigi, partida del dia i modalitats ✅ Feta (2026-11-23)

Demanat pel jugador: primer el faristol «Remigi · De la família del rummy»,
després el bàner de la partida del dia i, finalment, les tres modalitats.

- [x] `HomeScreen`: el faristol passa a dalt; dins del feltre, la partida del
      dia va abans de les targetes (el panell d'informació de la lliga
      continua sota les targetes).
- [x] e2e `inici`: comprova el nou ordre.

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd
(336); e2e `inici`, `dia` i `seo` en verd.

### Ajust de força de MirdeTost (2026-11-23)

Demanat pel jugador: resultats menys allunyats de les partides humanes.
Reproduïdes les 30 jugades i +118 del 23-11: són una partida real, amb 0
punts a la mà de MirdeTost; +118 és la suma dels rivals. La força 1200 ±180
limitava massa la reordenació de la taula.

- [x] MirdeTost passa a 1450 ±80: més capacitat de reordenar i menys
      oscil·lació diària, amb les mateixes regles, rivals i barreja.
- [x] Comparades les mateixes 14 dates (20-11 a 03-12) amb les dues
      configuracions: mitjana de 24 → 17,2 jugades, 3 → 9 victòries; encara
      perd i té partides llargues. El 23-11 donaria 17 jugades, +131.
- [x] Documentació actualitzada: els resultats continuen calculant-se amb
      partides completes; les publicacions anteriors no es modifiquen.

**Criteris d’acceptació (verificats)**: `npm run typecheck` net, `npm test`
en verd (176 core + 336 web), `npm run build` correcte; publicació en mode
`--prova` del 23-11: 17 jugades i +131, sense escriptures a Firestore.

### Dos jugadors automàtics més: Guineueta i Despertaferro (2026-11-24)

Demanat pel jugador: dos jugadors automàtics més com MirdeTost, amb
característiques i hores de publicació pròpies.

- [x] `jugadors.json`: Guineueta (1150 ±200, no juga 30 %, 07:00–10:00) i
      Despertaferro (1550 ±50, no juga 5 %, 13:00–17:00), amb uid nous.
- [x] Les franges cauen dins d'execucions ja programades: no cal tocar el
      workflow.
- [x] `docs/JUGADORS-AUTOMATICS.md`: taula de jugadors actuals.

**Criteris d'acceptació (verificats)**: `publica.ts --jugadors --prova --ara`
per a 5 dies (25-11 a 29-11): tots tres juguen amb forces diferents, alguns
dies no juguen.

### Despertaferro, més fluix (2026-11-24)

Demanat pel jugador: baixar Despertaferro a 1400 aproximadament.

- [x] `jugadors.json`: Despertaferro passa de 1550 ±50 a 1400 ±50 (1350–1450).
- [x] `docs/JUGADORS-AUTOMATICS.md` actualitzat.

### Tres jugadors automàtics més amb corbes pròpies (2026-11-28)

Demanat pel jugador: tres perfils més com MirdeTost (Urgellenc, Garrapinyada i
CapitàEnciam) que juguin la partida del dia a un nivell propi i adaptatiu, amb
corbes diferents de la resta.

- [x] `automatic.ts`: `curve` opcional (`aprenent`, `ones`, `setmana`) i
      `adapt` opcional (reacció a la ratxa o a la derrota del dia abans, amb
      límit). Sense aquests camps, la força surt igual que abans (els tres
      jugadors d'abans no canvien).
- [x] `publica.ts`: la força es calcula amb la fitxa del jugador.
- [x] `jugadors.json`: Urgellenc (aprenent 1050 → 1450, +60 després de
      perdre, 10:00–13:00), Garrapinyada (ones de 9 dies 1300 ±180, +30 per
      victòria / −40 per derrota, 17:00–22:00) i CapitàEnciam (fort el cap de
      setmana, −35 per victòria / +20 per derrota, 12:00–15:00), amb uid nous.
      Les franges cauen dins d'execucions ja programades.
- [x] `docs/JUGADORS-AUTOMATICS.md`: corbes, reacció i jugadors actuals.
- [x] Demanat després: cadascun dels sis publica en una execució diferent del
      dia, a l'hivern i a l'estiu (franges que no se solapen, de :20 a :15).
      MirdeTost passa a 09:20–10:15. `start` (2026-11-28) perquè els nous no
      publiquin també el dia abans en la primera execució.

**Criteris d'acceptació (verificats)**: `typecheck` net (web i script); proves
de `bots` en verd (12, 5 de noves); simulació de 21 dies (29-11 a 19-12)
encadenant la ratxa: les tres corbes es veuen i alguns dies no juguen;
comprovat amb els `cron` de la tasca que cap execució publica dos jugadors.

### Música: generador d'estructures i estils d'ska (2026-11-28)

Demanat pel jugador: poder fer noves estructures a la composició i estils més
d'ska (no de folk català). Fora fanfàrria, rumba i funk, que s'allunyen de
l'ska.

- [x] `radioambient.js` (còpia d'El Tauler, amb canvis propis llistats a la
      capçalera i a LLIGA.md §4): generador d'estructures (`v: 2`,
      `composeStructured`). Té sis formes, introducció, progressions per
      funcions tonals amb V/V, I7 i ♭VII, seccions que tornen iguals i primes,
      i textures: un altre solista, una pausa, un crescendo amb redoble i
      modulació.
- [x] Estils `ska`, `rocksteady` i `dostons` (2 Tone), amb instruments nous:
      metall i saxo (`brass`), orgue, caixa i xarleston. Solistes nous:
      trompeta, saxo, trombó, orgue i melòdica.
- [x] `fanfarria`, `rumba` i `funk` retirats (`RETIRED_JINGLES`): no se'n
      componen de nous, però les desades sonen igual.
- [x] `musica.ts`: les peces noves són de la versió 2. El registre desa `v`
      (`pieceKey` amb `:2`, `pieceOpts`). `MusicScreen` torna a compondre amb
      la versió.
- [x] La memòria cau del reproductor tenia en compte només l'estil i la
      llavor. Ara també compta la versió i la durada; abans, una peça de 64 s
      i una de 32 s amb la mateixa recepta compartien àudio.

- [x] Demanat després: batucada als estils d'ska, diferent a cada tema.
      Instruments `surdo`, `skin` (repinique, tamborim), `shaker`
      (xocalho) i `whistle` (apito), a més de l'agogô (`struck`) i la caixa.
      Cada peça en tria de dos a quatre, amb ritmes propis; la B i la C n'hi
      sumen un. La intro i la pausa poden ser només de batucada, el crescendo
      porta la crida del repinique, i hi ha xiulet a l'entrada de seccions.
      Ajustada perquè la música en conservi uns 85 %. El títol diu els
      instruments.

**Criteris d'acceptació (verificats)**: `typecheck` net; `npm test` en verd;
les 50 peces de la versió 1 provades són idèntiques bit a bit a les d'abans;
mostres de 64 s dels tres estils d'ska en MP3; e2e: 200 passen i en falla 1,
la de lliscar cap a El Tauler (mòbil), que no toca la música i ja fallava de
tant en tant (1 de 3 repetida).


### Quatre jugadors automàtics de nivell mitjà (2026-11-30) 🔄 En curs

Demanat pel jugador: EnemicPúblic, Henryflow, Rumigust i DaïnaMaresme, cada dia,
amb força i hores diferenciades.

- [x] `jugadors.json`: quatre uid nous i permanents, `start: 2026-11-30`,
      `skipRate: 0`, forces 1110, 1180, 1250 i 1320, totes ±30.
- [x] Quatre execucions addicionals; ajustades les franges de CapitàEnciam i
      Garrapinyada per no compartir execució a l'hivern ni a l'estiu.
- [x] Documentació i prova de configuració actualitzades.
- [x] Comprovats tots els minuts de les deu franges amb els dos desplaçaments
      UTC: cap execució programada és compartida.
- [x] `npm run typecheck`, `npm test` i build en verd a GitHub Actions
      (execució 46401321547, commit 9e74512).
- [ ] Prova en sec del publicador (`--auto --prova`).

**Problemes trobats**: [2026-11-30] l'entorn local no resol github.com i no
permet clonar el repositori; la comprovació de tipus, tests i build s'ha
fet a GitHub Actions. La prova en sec queda pendent. No es fan
escriptures a Firestore durant la comprovació.


### Rècords al rànquing i jugades a la partida del dia (2026-12-01) ✅ Feta (2026-12-01)

Demanat pel jugador: a les classificacions de setmana, mes i ratxes, el rècord
de tots els temps i tots els que l'han aconseguit; i que a la partida del dia
el número que es veu mentre es juga sigui el de les jugades pròpies, com al
resultat, no el torn de tota la taula.

- [x] `cloud/period.ts`: `buildRecord`, `recordDoc`, `parseRecord` i
      `recordPeriodText`; el rècord es desa a `setmana/record` i `mes/record`
      (dins de les col·leccions que les regles ja deixen llegir).
- [x] `cloud/ranking.ts`: `streakRecord` (la `bestStreak` més alta i tots els
      que l'empaten); `cloud/firebase.ts`: `fetchPeriodRecord` i
      `fetchStreakRecord`.
- [x] Publicador: refà el rècord de zero cada cop que refà un període (o si
      encara no n'hi ha).
- [x] `DiaRanking`: franja del rècord a sobre de la llista, amb «(tu)», el
      període i «en curs» / «encara en marxa».
- [x] Partida del dia: «La teva jugada N · et toca a tu» / «N jugades teves ·
      juga …» en lloc de «Torn N», i el final diu les jugades pròpies (el
      mateix càlcul que el resultat, `humanMoves`).
- [x] Proves unitàries noves; `npm run typecheck` i `npm test` en verd;
      comprovat a la web amb captures (rècords amb dades de prova a la
      memòria cau) i amb una partida del dia (1, 1, 1, 2, 2, 2, 3…).

**Problemes trobats**: [2026-12-01] El rècord setmanal i mensual no
apareixerà fins que la tasca programada torni a fer els períodes (el pròxim
matí, o a mà amb `--periodes`).

### Marca daurada sobre el feltre de partida ✅ Feta (2026-12-03)

- [x] La marca «Remigi» del tauler de partida és de color groc ataronjat
      (`#ffd166`), sense transparència i amb una ombra fosca per mantenir-la
      llegible sobre el feltre verd en tema clar i fosc.
- [x] No es canvien el nom de la pantalla inicial, la «i» de les normes,
      la posició de la marca ni la seva ocultació en mòbils en horitzontal.
- [x] Prova de navegador dedicada que comprova el color i l'opacitat de la
      marca en tots dos temes.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (546 proves)
i `npm run build` superats en local.

### Neteja de branques de propostes

En fusionar una proposta validada, GitHub Actions esborra la branca pròpia `feedback/<id-uuid>` (amb un sufix opcional) si la PR i la fusió són del compte propietari, la branca pertany a `segueix/remigi` i conserva el SHA que es va fusionar. Les altres branques, les PR rebutjades i les branques que han canviat es conserven. No cal cap credencial addicional ni dependre del navegador.

### PepPop a la partida del dia (2026-12-03)

- [x] Nou jugador automàtic diari de nivell mitjà, amb força 1215 ±4,
      identificador propi i franja de Barcelona de 15:10 a 15:17.
- [x] Execució addicional a les 13:07 UTC perquè PepPop i Henryflow
      publiquin en execucions diferents a l'hivern i a l'estiu.
- [x] Comprovats els horaris de tots dos canvis d'hora, la simulació del
      publicador sense escriure a Firestore, els tipus, 546 tests i el build.

### Remigi TV: partides retransmeses amb comentaris ✅ Feta (2026-12-03)

La idea de la Lliga de llegendes TV (abans «Stockfish TV») d'El Tauler, portada
al Remigi. Detall a [`docs/REMIGI-TV.md`](docs/REMIGI-TV.md).

- [x] Cada partida es grava (estat inicial + moviments, dos caràcters per
      fitxa) mentre es juga, es desa amb la partida a mitges i, en acabar, va
      a l'arxiu de la TV (`remigi:tv-partides`, les 20 últimes).
- [x] Pantalla «📺 Remigi TV» a l'inici: partida en directe entre 2, 3 o 4
      bots de nivells diferents, o qualsevol partida gravada de l'historial.
      Les partides en directe també es graven.
- [x] Com al pòquer per la tele, l'espectador veu tots els faristols.
- [x] Comentaris de l'Èlia (narra) i en Grau (analitza), només amb fets
      comprovats: què ha baixat cadascú, la sortida, si reordena la taula,
      les jugades oblidades (qui roba havent-hi jugada) i les jugades curtes,
      segons `engine.analyze`; les fitxes que es podien baixar es marquen al
      faristol. Resums periòdics, avisos de poques fitxes i del joker amagat.
- [x] Veus Matxa (Èlia i Grau, BSC · Aina) amb el mateix client Gradio que El
      Tauler; si no responen, veu del dispositiu. Opció «sense veu».
- [x] Música de fons composta al moment, a volum baix, amb les preferències de
      «Música infinita».
- [x] Controls: reproduir/pausa, moviment anterior i següent, al començament.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador noves (`e2e/tv.spec.ts`) superats en local.

**Problemes trobats**:
- [2026-12-03] Des de l'entorn de desenvolupament no es pot arribar al servidor
  de Matxa (Hugging Face): el client s'ha provat amb una resposta simulada i
  és el mateix protocol que fa servir El Tauler en producció. Cal escoltar-ho
  al mòbil un cop publicat.
- [2026-12-03] El nom que es canvia a mitja partida no canvia la gravació: el
  nom viatja dins de l'estat de la partida des del primer moviment.

### Remigi TV: només Matxa, taula gran i faristol per torns ✅ Feta (2026-12-03)

- [x] Només les veus Matxa: si no responen, la retransmissió s'espera i hi
      torna a provar (2, 4, 8 i 15 s) fins que responen. Fora la veu del
      dispositiu; es poden apagar les veus.
- [x] Ordinador: dos faristols a cada banda de la taula, un sota l'altre, i la
      taula gran al mig, amb tot l'alt de la pantalla.
- [x] Mòbil: jugadors en petit a dalt, taula més gran i, a sota, el faristol de
      qui juga, que canvia a cada torn.
- [x] El text dels comentaris ja no es veu en primer pla: tancat a sota de tot.
- [x] Cada torn es queda a la vista 10–18 s segons les fitxes del faristol
      (`turnHoldMs`), perquè l'espectador busqui les jugades.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador de la TV, l'inici i els modes superats en local.

### Remigi TV: icones pròpies i música de piano ✅ Feta (2026-12-03)

- [x] Botons del reproductor amb icones SVG de l'app (mateix traç que els del
      torn) en lloc de caràcters i emojis: al començament, anterior,
      reproduir/pausa, següent, veus i música; també a la llista de partides.
- [x] La música de fons de la TV és sempre piano relaxant (`tv/piano.ts`):
      composició amb llavor (tonalitat major, 52–66 ppm, A A′ B A, arpegis a
      l'esquerra i melodia a la dreta) i síntesi de piano pròpia en bucle.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador de la TV superats en local.

### Remigi TV: ritme per fases, noms separats i sense tancaments ✅ Feta (2026-12-04)

- [x] Torn sense jugada: faristol ordenat per números, després per colors,
      «no hi ha jugada» i canvi de torn, una mica més ràpid (`turnTiming`).
- [x] Torn amb jugada: més lent; es marquen les fitxes que es baixaran i la
      taula canvia grup a grup (`revealSteps`), amb una franja d'estat.
- [x] Més variants de comentaris; quan algú no surt, l'Èlia planteja si no ho ha
      vist o si es vol reservar.
- [x] Noms compostos separats (`displayName`) i «d’» davant de vocal (`deName`).
- [x] La TV no es tanca sola: actualitzacions retingudes (`holdUpdates`),
      `TvErrorBoundary`, errors del bucle i del motor controlats, Wake Lock.

**Criteris d'acceptació**: `npm run typecheck`, `npm test`, `npm run build` i les
proves de navegador de la TV superats en local.

**Problemes trobats**
- [2026-12-04] La causa principal dels tancaments era la recàrrega del service
  worker en arribar una versió nova a mitja retransmissió — ara s'ajorna fins
  que se surt de la TV.

### Remigi TV: piano gravat de l'Skagenerator ✅ Feta (2026-12-04)

- [x] La música de piano de la TV deixa la síntesi additiva i toca amb el
      piano vertical gravat de l'Skagenerator (VSCO 2 CE, CC0): 22 mostres MP3
      a `apps/web/public/tv/piano/`, generades amb `tools/mostres-piano.mjs`.
      La composició (`composePiano`) no canvia.
- [x] `renderPiano`/`renderPianoAsync` reben les gravacions; el reproductor
      les baixa una sola vegada (`loadPianoSamples`).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador de la TV superats en local.

### Remigi TV: partides del jugador, precisió i historial complet ✅ Feta (2026-12-04)

- [x] Bàner de la Remigi TV a baix de tot de la pàgina d'inici (`.tv-banner`).
- [x] Comentaris adaptats a les partides del jugador (`CommentContext`):
      presentació pel tipus de partida, en Grau li parla de tu a tu en els
      errors i, al final, la precisió.
- [x] Precisió (`tv/judge.ts`, `tv/accuracy.ts`): mateix criteri que en Grau
      (jugada oblidada o curta), sobre els torns amb jugada possible. Es
      calcula en acabar i surt al final de cada partida (també a l'interludi
      de la lliga).
- [x] Historial de totes les partides, de qualsevol mode (`state/gameLog.ts`,
      `remigi:partides`): tipus, resultat, rivals, precisió i habilitat; l'arxiu
      de la TV passa a 30 partides i també guarda la precisió.
- [x] Amb un 10 % d'error o més, botó «Mira-la a la Remigi TV» al final de la
      partida i a l'historial, que obre directament la retransmissió.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i totes les proves
de navegador superats en local.

**Problemes trobats**
- [2026-12-04] La prova de la TV en directe fallava de tant en tant: una
  variant de la frase final diu «guanya» en minúscula. Ara es busca sense
  distingir majúscules.
- [2026-12-04] L'historial del perfil (`GameRecord`, al nucli i al núvol)
  només apunta les partides lliures perquè mouen l'habilitat; per no
  barrejar-hi els altres modes, el registre complet és de l'aparell.

### Remigi TV: resum de moments destacats i «Ho veus?» ✅ Feta (2026-12-04)

- [x] Resum de les partides del jugador (`tv/highlights.ts`): sortida, errades
      (les 8 més grosses), bones jugades, moments decisius dels rivals i final;
      entremig, salts amb una frase de l'Èlia. És el mode per defecte des del
      final de partida i l'historial; al llistat, «Resum» o «Sencera».
- [x] Pausa «Ho veus?» de 10 s abans de cada errada del jugador, amb «Mostra-ho».
- [x] Tancament del resum: precisió, jeroglífics d'aquella partida i partida
      sencera. Els botons van de moment en moment.
- [x] Els moments es desen amb la precisió (`moments` a l'arxiu): el resum
      s'obre a l'instant; les gravacions velles es preparen en obrir-lo.

**Criteris d'acceptació**: `npm run typecheck`, `npm test`, `npm run build` i
totes les proves de navegador superats en local.

### Remigi TV: resum preparat abans de començar i llista al mòbil ✅ Feta (2026-12-04)

- [x] El resum es prepara sencer abans de començar (`summaryScript`): tots els
      moments, el guió i les veus de Matxa sintetitzades i baixades a memòria
      (`Announcer.ready`, `fetchAudioLocally`). Progrés amb temps restant i
      «Comença ja». Verificat amb Matxa real: 47 frases en uns 2 minuts i, després,
      cap espera de veu.
- [x] Llista de partides de la TV al mòbil: els botons («Resum», «Sencera»,
      esborrar) baixen a sota del text en lloc d'esprémer-lo en una columna.

**Criteris d'acceptació**: `npm run typecheck`, `npm test`, `npm run build` i
totes les proves de navegador superats en local.


### Remigi TV: veus en paral·lel, «Comença» i explicacions sincronitzades ✅ Feta (2026-12-04)

- [x] Veus: tres sessions de Matxa alhora (`MATXA.PARALLEL`) en lloc d'una
      sola cua; la frase que ha de sonar passa davant de les que es preparen;
      el temps màxim de 15 s compta des que la frase comença a sintetitzar-se
      (abans, a la cua, les frases caducaven i sortia «Esperant la veu»). Els
      símbols es diuen amb paraules (`speakable`).
- [x] El resum comença a preparar les veus en obrir-lo (també des del final de
      partida) i ja no arrenca sol: «Comença» comença amb el que hi ha a punt i
      la resta es continua preparant en segon pla.
- [x] Explicacions sincronitzades (`Line.at`): la narració de l'Èlia sona
      mentre es mouen les fitxes; l'anàlisi d'en Grau, amb la jugada feta i
      les fitxes marcades. Partida sencera i en directe: veus dels 3 moviments
      següents preparades per endavant.
- [x] Més varietat de frases (narració de cada jugada, sortides, errades,
      poques fitxes, joker, resum, salts, «Ho veus?», presentació i final).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador de la TV superats en local.

### Remigi TV: jeroglífics durant la repetició ✅ Feta (2026-12-04)

Demanat pel jugador: «que al mig de la TV, de la partida de la revisió, hi hagi
possibles jeroglífics; que la veu ho indiqui i que surti al mig de la pantalla
si es vol fer o no. Si no, segueix normal; si es fa, que després la veu digui
si l'ha fet correctament».

- [x] A les repeticions de l'historial (resum i partida sencera), abans d'un
      robar havent-hi jeroglífic (`puzzleOf` a `tv/jeroglifics.ts`, amb
      `detectMissedChances`: 2 fitxes o més, interrelacionades), la TV s'atura
      i en Grau l'anuncia (`offerLine`; de tu a tu si és el jugador).
- [x] Al mig de la pantalla, «Sí, el vull fer» / «No, segueix»; sense resposta
      en 20 s (`OFFER_SECONDS`), continua sola. Els controls de la TV
      continuen responent per sota.
- [x] Sí: el jeroglífic es fa amb `QuizScreen` (nous `onResult`, `heading`,
      `rackLabel`) i en Grau diu si s'ha resolt (`verdictLine`: resolt, curt,
      solució mirada o deixat a mitges). No: l'Èlia diu que seguim.
- [x] Partida sencera: com a molt un cada 6 moviments (`JEROGLIFIC_GAP`) i el
      mateix jeroglífic no es repeteix torn rere torn. Al resum, substitueix
      el «Ho veus?» de les errades que en fan, i l'anunci entra al guió
      preparat (`summaryScript`, `offerOf`).

**Criteris d'acceptació**: `npm run typecheck`, `npm test`, `npm run build` i
les proves de navegador de la TV i dels jeroglífics superades en local.

### Remigi TV: es veu quines fitxes de la taula es mouen ✅ Feta (2026-12-04)

Demanat pel jugador: «no queda visualment clar com es mouen les fitxes:
ampliar la fitxa del tauler que es mourà, deixar-la 3 segons ampliada, moure-la
i deixar-la ampliada fins que s'acaba el grup amb les fitxes del faristol; i
fer això amb cada fitxa que es mou de les que ja estan al tauler».

- [x] `movePlan` (`tv/broadcast.ts`, substitueix `revealSteps`): grup a grup,
      cada fitxa de la taula que canvia de grup s'amplia al seu lloc
      (`aixeca`), viatja al grup nou (`mou`) i s'hi queda ampliada fins que
      el grup es completa amb les del faristol (`completa`). No es «mouen» les
      fitxes que es queden amb la seva jugada d'abans (la base del grup), ni
      dues còpies iguals que el motor intercanvia (`sameLooking`).
- [x] El viatge es veu: animació FLIP amb la propietat `translate`
      (`tv/useTileFlight.ts`); ampliació amb `scale` (`.tile.aixecada`).
      Marc daurat a les fitxes de la taula que s'han mogut i turquesa a les
      del faristol, també amb la jugada feta. Amb «reduir el moviment», sense
      viatge.
- [x] Ritme (`moveTiming`): 3 s ampliada, 1,1 s de viatge i 1,6 s amb el grup
      complet; si la jugada en mou moltes, tot s'escurça en proporció
      (`REVEAL_BUDGET_MS` = 25 s, amb mínims). Amb més de 8 fitxes mogudes
      (`ONE_BY_ONE_MAX`), les del mateix grup s'aixequen alhora. La franja
      d'estat diu quina fitxa s'agafa i quin grup es fa.

**Criteris d'acceptació**: `npm run typecheck`, `npm test`, `npm run build` i
les proves de navegador de la TV superades en local (escriptori i mòbil).

### Remigi TV: jeroglífics amb estrelles i només revisions ✅ Feta (2026-12-04)

Demanat pel jugador: jeroglífics de la TV més difícils (sense fitxes marcades,
amb dues pistes), un indicador i una classificació d'estrelles que només es
guanyen fent els jeroglífics de la TV, i que la TV només mostri revisions de
partides reals.

- [x] Jeroglífics de la TV (`QuizScreen` amb `starMode`): d'entrada cap fitxa
      marcada, només quantes fitxes del faristol es poden col·locar. Pista 1:
      la silueta de les jugades que canvien, amb requadres buits on van les
      fitxes (`SlotsHint`). Pista 2: marc daurat a les fitxes de la taula que
      cal moure. Una jugada vàlida però curta només s'avisa, sense corregir
      fitxa a fitxa.
- [x] Estrelles (`tv/stars.ts`, `remigi:estrelles`): 3 sense pistes, 2 amb
      una, 1 amb dues, 0 si no es resol. Ratxa de perfectes seguits, rècord
      (en Grau el celebra: `recordLine`) i insígnies als 5, 10 i 25 perfectes
      (l'Èlia: `badgeLine`). Indicador (`components/StarsPanel.tsx`) a la TV i
      al perfil.
- [x] Classificació d'estrelles: pestanya «Estrelles» dels rànquings
      (`DiaRanking`), amb una nota que explica d'on surten; `estrelles/{uid}`
      a Firestore (`submitStars`, `fetchStarRanking`, regles noves).
- [x] La TV només llista revisions de partides del jugador (`isRevision`): ni
      partides en directe entre bots ni gravacions sense humà. Sense cap
      revisió, avisa que s'activarà en acabar una partida (lliga, partida del
      dia, repte o lliure).

### Problemes trobats

- [2026-12-04] Les regles noves de Firestore (`estrelles/{uid}`) s'han de
  publicar a mà a la consola; fins llavors la pujada falla en silenci i la
  pestanya diu que no s'ha pogut carregar. Les estrelles locals no es perden.

**Criteris d'acceptació**: `npm run typecheck`, `npm test`, `npm run build` i
les proves de navegador de la TV superades en local.

### Inici: bàner de la Remigi TV damunt dels modes ✅ Feta (2026-12-04)

Demanat pel jugador: millorar el bàner de la TV i posar-lo just sota la
partida del dia i damunt de les tres modalitats; treure els botons «Remigi TV»
i «Música infinita» de l'inici i posar l'historial en un lloc més adient.

- [x] Bàner (`.tv-banner`) dins de la taula, entre la partida del dia i els
      modes: revisions que hi ha (o que s'activarà en acabar una partida),
      estrelles i botó «Mira»/«Obre». Sense l'etiqueta «EN DIRECTE».
- [x] Fora la fila de botons de sota (TV, Música infinita, Historial).
      L'historial va al capçal, al costat del jugador (`.inici-historial`); la
      Música infinita s'obre des de l'historial (`StatsScreen`, `onMusic`).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador de l'inici, la TV, els modes i el perfil superades en local.

### Inici: el faristol com a dock i els bàners de costat ✅ Feta (2026-12-04)

Demanat pel jugador: el perfil, El Tauler i l'historial dins del faristol de
«Remigi» (sense franja buida a dalt), icona pròpia per a l'historial i la TV,
i a l'ordinador la partida del dia (més gran) al costat de la TV; al mòbil, un
sota l'altre però amb les tres maneres de jugar a la vista.

- [x] Fora el capçal (`.inici-cap`): el faristol (`.inici-faristol`) porta la
      marca a l'esquerra i el dock a la dreta (`.inici-dock`: jugador,
      historial amb `HistoryIcon`, entrar amb Google i El Tauler).
- [x] `TvIcon` al bàner i al títol de la TV.
- [x] `.inici-destacats`: a partir de 760 px, la partida del dia (1,75 fr) i
      la TV (1 fr) de costat; al mòbil, un sota l'altre, la TV en una franja
      prima i l'inici compactat (ventall petit, sense lema ni rellotge al bàner
      del dia) perquè els tres modes surtin a la primera pantalla.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador de l'inici, la partida del dia, la TV, els modes, el perfil i el
canvi d'app superades en local.

### Inici: el dock ordenat en dues columnes ✅ Feta (2026-12-05)

Demanat pel jugador: el dock de l'inici es veia caòtic. Ara el nom (ventall i
«Remigi») queda a l'esquerra i, a la dreta, una columna amb El Tauler a dalt i
l'historial i el jugador a sota, també al mòbil.

- [x] `.inici-dock` en columna: `.inici-tauler` a dalt i `.inici-dock-fila`
      (historial, entrar amb Google i jugador) a sota; el faristol ja no fa
      salt de línia.
- [x] Historial com a botó rodó d'icona; al mòbil, «Entra amb Google» només
      amb la «G» i, per sota de 440 px, el jugador només amb l'avatar.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador del perfil, la TV i els modes superades en local; captures a 320,
360, 390 i 1280 px sense desbordament.

**Problemes trobats**
- [2026-12-05] Un e2e de mòbil («entre jornades…») va fallar un cop i després
  va passar 3 de 3: inestable, no regressió.

### TV: jeroglífics amb 30 segons, i el final de partida porta a la TV ✅ Feta (2026-12-05)

Demanat pel jugador: a la revisió de la TV, 30 segons per trobar la resposta,
amb estrelles només si es resol a temps (3 sense pistes, 2 amb una, 1 amb les
dues, i les dues pistes disponibles mentre corre el temps); més jeroglífics a
la TV; i al final de les partides, en lloc de «Fes els jeroglífics», la
invitació a mirar la partida a la Remigi TV.

- [x] `QuizScreen` amb `timeLimit`: compte enrere al capçal (`role="timer"`);
      a zero, solució a la vista i resultat `temps` (0 estrelles, veredicte
      propi d'en Grau).
- [x] `SOLVE_SECONDS = 30` i `JEROGLIFIC_GAP` de 6 a 2 (`tv/jeroglifics.ts`).
- [x] `GameOver`: la crida dels jeroglífics ofereix «Mira-la a la Remigi TV»;
      els jeroglífics continuen anant a la col·lecció del menú.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador de la TV i dels jeroglífics superades en local.

### TV: el «Ho veus?» amb 30 segons i la solució animada ✅ Feta (2026-12-05)

Demanat pel jugador, corregint l'anterior: els jeroglífics de la TV tornen a
no tenir temps; els 30 segons són per al «Ho veus?» (les jugades que se li han
escapat). Una sola pista (les fitxes de la jugada, dibuixades), i amb
«Mostra-ho» o el temps esgotat la TV fa la solució amb les fitxes ampliades que
es mouen, explicada per en Grau; el que ve després espera que s'acabi.

- [x] `CHALLENGE_SECONDS` 30; `BroadcastStep.solution`; `solutionLine`.
- [x] Fora el `timeLimit` de `QuizScreen` i el resultat `temps`.
- [x] Arranjaments de la revisió: l'interludi entre jornades manté el botó de la TV.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador de la TV i dels jeroglífics superades en local; captures del «Ho
veus?» amb pista i de la solució animada.

### TV: el «Ho veus?» jugable ✅ Feta (2026-12-05)

Demanat pel jugador: al «Ho veus?» s'han de poder moure les fitxes, i la pista
ha de ser el requadre buit d'on va la fitxa. Ara s'obre `QuizScreen` amb
`challenge` (30 s, cap fitxa marcada, una pista de requadres buits); si no es
resol, la TV fa la solució animada com fins ara.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador de la TV i dels jeroglífics superades en local; captures del «Ho
veus?» amb pista i de la solució quan s'acaba el temps.


### Inici: el bàner amb el compte a l'esquerra i el nom al mig ✅ Feta (2026-12-05)

Demanat pel jugador: a l'ordinador, el nom d'usuari a dalt a l'esquerra amb
l'historial just a la dreta, i «Remigi» amb les fitxes al mig; al mòbil, a
dalt a l'esquerra el compte de Google i just a sota l'historial, i «Remigi»
amb les fitxes també al mig.

- [x] El faristol en graella de tres columnes (`1fr auto 1fr`): `.inici-compte`
      (jugador, «Entra» amb Google, historial) a l'esquerra, `.inici-marca` al
      mig i `.inici-tauler` a la dreta.
- [x] Al mòbil, `.inici-compte` en columna: el jugador amb la «G» (o, sense
      compte, només el botó rodó de Google) i l'historial a sota.
- [x] L'e2e de la configuració entra al perfil pel botó «Historial» (al mòbil
      sense compte l'avatar no hi és).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador del perfil, la TV, els modes, l'inici, la partida del dia i el canvi
d'app superades en local; captures a 320, 360, 390, 700 i 1280 px.
### TV: «Ho veus?» només per a errades petites ✅ Feta (2026-12-05)

Demanat pel jugador: el «Ho veus?» només per a jugades de com a molt 2 fitxes
del faristol sense grans canvis a la taula; la resta, jeroglífics. I la
mateixa peça no moguda en torns posteriors no es torna a preguntar ni a
comentar.

- [x] `errorKind`, `missFromStep` i `missedTilesKey` (`tv/jeroglifics.ts`).
- [x] `Line.miss` a les frases de l'errada; `repeatedAt` i `commentsAt` a la TV.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador de la TV i dels jeroglífics superades en local.

### TV: estrelles animades en encertar i sense espai buit ✅ Feta (2026-12-05)

Demanat pel jugador: en lloc del ✓ en encertar un jeroglífic o un «Ho veus?»,
una animació al mig amb les estrelles guanyades; i a l'ordinador, que sota la
pantalla de resoldre no quedi espai buit.

- [x] `QuizScreen`: `.quiz-encert-estrelles` (3 estrelles, les guanyades daurades).
- [x] El «Ho veus?» encertat dona estrelles (3 sense pista, 2 amb) i ho apunta.
- [x] `.app-tv .game.quiz` amb tota l'alçada.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador de la TV i dels jeroglífics superades en local; captura a 1440×900.

### TV: mode cinema i botó per al text de les veus ✅ Feta (2026-12-05)

Demanat pel jugador: a l'ordinador i al mòbil, la Remigi TV en mode cinema, tot
fix, sense que res pugi ni baixi; i un botó per veure el diàleg de les veus,
que si no s'activa no es mostra ni mou la taula.

- [x] Pantalla sencera amb la taula flexible i les franges fixes.
- [x] Botó «CC» (`remigi:tv-text`): subtítols a sobre de la taula.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador de la TV i dels jeroglífics superades en local; la taula no es mou
durant la reproducció (mesurat) a l'ordinador i al mòbil.


### Inici: els bàners amb el disseny de la maqueta ✅ Feta (2026-12-05)

Demanat pel jugador, amb una maqueta: la partida del dia, la Remigi TV i les
tres maneres de jugar amb el disseny nou; les tres de sota mantenen el color
de fons de sempre (vermell, blau, or).

- [x] Capçal petit amb icona en quadrat («Repte diari», «Repeticions»), títol
      gran, línia i botó ample amb fletxa; el número del dia en una etiqueta a
      la cantonada; la ratxa en una capsa.
- [x] Partida del dia en verd fosc i TV en lila; «Altres maneres de jugar» com
      a títol de secció; a les targetes dels modes, icona en quadrat, text a
      l'esquerra, estat amb un punt sota una línia i botó fosc amb fletxa.
- [x] Al mòbil, la TV en format baix (sense el text llarg; estrelles i botó en
      una fila) perquè els modes surtin aviat.
- [x] Les regles noves van en un bloc al final de `styles.css` amb el prefix
      `.inici .inici-taula`.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador de l'inici, la partida del dia, la TV, els modes, el perfil, el SEO,
el canvi d'app i el campió superades en local (92 de 92).

### Remigi TV: estrelles del «Ho veus?» i comentaris més variats ✅ Feta (2026-12-05)

Demanat pel jugador: els jeroglífics continuen donant fins a 3 estrelles; el
«Ho veus?» en dona 2 sense la pista, 1 amb la pista i 0 si no es resol. I més
variants de text perquè cada partida sembli nova.

- [x] `starsFor(outcome, hints, kind)` i `MAX_STARS` (`tv/stars.ts`); un «Ho
      veus?» de 2 estrelles no trenca la ratxa però no compta com a perfecte
      (la classificació exigeix `perfect * 3 <= stars`). La pantalla mostra ★★/★☆ i
      en Grau ho diu amb `starsLine(…, 'repte')`.
- [x] `tv/variety.ts`: les variants es trien amb la llavor de la partida com a
      sal (`setVarietySalt`), deterministes dins d'una partida però diferents
      d'una partida a l'altra; abans depenien només del torn.
- [x] Més variants a la presentació, als salts del resum, a les errades, a
      les bones jugades, al final, al «Ho veus?» i als jeroglífics.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador de la TV i l'inici superades en local.

### Historial: partides revisades i límit de l'arxiu de la TV ✅ Feta (2026-12-05)

Demanat pel jugador: les partides que ja s'han revisat a la Remigi TV es
marquen com a fetes, i es guarda un nombre limitat de partides.

- [x] `ArchivedGame.reviewed` i `markReviewed`: en arribar al final de la
      revisió (resum o sencera), la partida queda «✓ Revisada» a la llista de
      la TV i a l'historial («Torna-la a mirar» en lloc de «Mira-la…»).
- [x] `TV_ARCHIVE_MAX` de 30 a 20 i `trimArchive`: si en sobren, surten
      primer les revisades (de la més vella) i després les més velles.
- [x] En acabar la revisió, al mig de la taula surten les estrelles guanyades
      en aquella revisió (`.tv-estrelles-final`: el número i una estrella, amb
      l'estil de l'encert dels jeroglífics), durant 4,5 s.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i les proves de
navegador de la TV i el perfil superades en local.

### Remigi TV al mòbil: controls en una sola fila ✅ Feta (2026-12-05)

- [x] Els set controls caben en una fila a 320 px, amb «CC» al costat de la
      música i els botons de 44 px d'alçada.
- [x] Els marges i la separació entre franges es redueixen per donar més espai
      a la taula.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i la prova de
repetició de la TV amb subtítols a Chromium, a l'escriptori i a 320 px.

### Remigi TV: ordenar el faristol als reptes ✅ Feta (2026-12-05)

- [x] Els «Ho veus?» i els jeroglífics de la TV ofereixen els mateixos botons
      d'ordenació per número i per color que les partides, també en apaïsat.
- [x] L'ordre és visual i es conserva quan es mouen fitxes o es desfà una
      jugada. Ordenar no consumeix cap moviment ni cap pista.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i proves de la TV
a Chromium, a l'escriptori i al mòbil.

### Remigi TV: progrés real de les veus del resum ✅ Feta (2026-12-05)

- [x] La barra només compta les frases seguides disponibles des de l'inici.
      La ratlla vermella marca les primeres cinc (o totes si n'hi ha menys).
      En arribar-hi, la barra i el botó «Comença» es tornen vermells.
- [x] Les baixades tenen límit de temps i es reintenten si fallen. Si un àudio
      desat no es pot reproduir, es descarta i es torna a generar.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i una prova de
Chromium en mòbil amb Matxa simulat, amb la primera baixada retardada i fallida.

### Remigi TV: represa automàtica després de les estrelles ✅ Feta (2026-12-05)

- [x] En resoldre un «Ho veus?» o un jeroglífic de la TV, la revisió continua
      quan acaba l'animació de les estrelles (2,6 segons).
- [x] Les estrelles es registren un sol cop amb les pistes que s'han fet servir.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i proves de tots
dos reptes a Chromium, a l'escriptori i al mòbil.

### Remigi TV: àudios reutilitzables dels reptes ✅ Feta (2026-12-05)

- [x] Els veredictes i les frases de zero a tres estrelles es preparen abans
      del resultat i es desen al navegador. El resum avança la preparació
      del primer repte quan ja hi ha les primeres veus a punt.
- [x] Els dos tipus de repte comparteixen les frases d'estrelles. Una gravació
      desada que no es reprodueix es descarta i es regenera.
- [x] Si no es resol el «Ho veus?», el comentari de la solució inclou les zero
      estrelles.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i una prova a
Chromium de recuperació de les frases en recarregar, amb Matxa simulat.

### Remigi TV: tauler adaptatiu als reptes ✅ Feta (2026-12-05)

- [x] El tauler dels jeroglífics i del «Ho veus?» rep l'espai disponible
      de la pantalla perquè hi funcioni el mateix ajust de mides de les partides.
- [x] En taulers carregats, les fitxes s'encongeixen fins al mínim llegible.
      La pista llarga i el feltre tenen desplaçament propi quan els cal.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i proves de la TV
a Chromium, amb 30 fitxes visibles en vertical i en apaïsat als dos reptes.

### Tretigis: fitxes que cauen per fer trios i escales ✅ Feta (2026-12-06)

- [x] Lògica pura a `apps/web/src/tretigis/tretigis.ts`: graella 6×10,
      fitxes de l'1 al 6 en quatre colors, trios i escales de tres (o més) en
      horitzontal i vertical, gravetat, cadenes que multipliquen els punts,
      intercanvi d'una casella amb la del costat i nivells que acceleren.
- [x] Pantalla `TretigisScreen`: fletxes, espai i P a l'ordinador; clic a una
      fitxa posada i a la del costat per intercanviar-les (la fitxa moguda
      queda triada). Al mòbil, tocar o lliscar per intercanviar i botons
      ◀ ▼ ▶ sota la graella. Pausa automàtica en amagar la pestanya.
- [x] Botó petit «Tretigis» a l'inici, sota les maneres de jugar.
- [x] Documentació a `docs/TRETIGIS.md`.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i
`e2e/tretigis.spec.ts` a Chromium, a l'escriptori i al mòbil.

### Problemes trobats

- [2026-12-06] Una fitxa moguda cap a una casella buida de la columna de la
  fitxa que cau, per sobre d'ella, la travessaria en caure — no es deixa fer
  aquest moviment.

### Tretigis al mòbil i prova de la TV ✅ Feta (2026-12-06)

- [x] La graella del Tretigis fa l'ample de les sis columnes: al mòbil
      sobrava un espai a la dreta que semblava una setena columna on no es
      podia posar res. Les caselles són una mica més grans al mòbil.
- [x] Només es marquen com a destí (i només es fan) els moviments que canvien
      alguna cosa: pujar una fitxa a una casella buida no fa res (hi tornaria
      a caure); per pujar-la s'intercanvia amb la de dalt.
- [x] El gest de lliscar per passar a El Tauler no s'activa damunt del
      Tretigis (`data-no-app-swipe`): lliscar és per moure fitxes.
- [x] `e2e/tv.spec.ts`: la prova esperava el botó «Mira la partida sencera»,
      que la TV de moments clau ja no té (commit `7d53fc9`). Ara comprova que
      no hi és.

**Criteris d'acceptació**: `npm run typecheck`, `npm test`,
`e2e/tretigis.spec.ts` i `e2e/tv.spec.ts` a Chromium, a l'escriptori i al mòbil.

### Tretigis: classificació, línies de quatre i bàner de l'inici ✅ Feta (2026-12-06)

- [x] Decisió: els trios continuen sent de tres. Exigir els quatre colors en
      línia (0,04 % de quatre fitxes a l'atzar, contra l'1,04 % d'un trio) el
      faria gairebé injugable. El grup complet de quatre colors i l'escala de
      quatre donen 50 punts de bonificació (×cadena), amb l'avís «Quatre!».
- [x] Classificació del Tretigis: pestanya nova als rànquings amb la millor
      puntuació de cada jugador (`tretigis/{uid}`), que només puja. Sincronia
      a `cloud/tretigisSync.ts`; regles noves a `firestore.rules`.
- [x] Bàner del Tretigis a baix de l'inici (substitueix el botó petit): graella
      en miniatura animada, rècord propi i accés a la classificació.
- [x] Proves: unitàries (bonificació, classificació) i `e2e/tretigis.spec.ts`;
      `e2e/dia.spec.ts` compta la pestanya nova.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i proves de
navegador del Tretigis, la partida del dia i l'inici, a l'escriptori i al mòbil.

### Problemes trobats

- [2026-12-06] Cal publicar `firestore.rules` a la consola de Firebase perquè
  funcioni la classificació del Tretigis (l'agent no hi té accés). Fins
  aleshores la pestanya no carrega i el rècord queda només a l'aparell.

### Tretigis: ritme que s'adapta al jugador ✅ Feta (2026-12-06)

- [x] El ritme ja no puja a salts de nivell: `fallInterval(eliminades, pila)`
      es calcula a cada pas. Va d'1 s cap a 0,3 s en corba exponencial segons
      les fitxes eliminades (només accelera el que aconsegueixes, i cada cop
      menys), i alenteix fins a un 60 % quan la pila passa de mitja graella.
- [x] Moure la fitxa que cau no reinicia el compte de la caiguda.
- [x] Explicat a `docs/TRETIGIS.md` (apartat «Ritme»), amb proves unitàries.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i
`e2e/tretigis.spec.ts` a l'escriptori i al mòbil.

### Tretigis: comodins i clics per deixar anar fitxes ✅ Feta (2026-12-06)

- [x] Comodins (★) amb probabilitat 2/50 (4 %): la proporció del sac del
      Remigi comptant només les fitxes de l'1 al 6. Fan de qualsevol fitxa en
      trios, escales i línies de quatre (les escales, sempre dins de l'1 al
      6), es mouen com les altres i desapareixen sols amb la combinació.
- [x] Deixar anar de cop: un clic, només la fitxa que cau (mantenir premut o
      la repetició de la tecla no compta, i ↓ premuda no passa a la
      següent); clics seguits (<0,4 s), les següents en ordre.
- [x] Proves unitàries (comodins, ràfegues) i de navegador (un, dos i tres
      clics), amb `data-colocades` a la graella.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i
`e2e/tretigis.spec.ts` a l'escriptori i al mòbil.

### Tretigis: música, efectes, compartir; inici a la partida ✅ Feta (2026-12-06)

- [x] Música de piano sense fi al Tretigis, pròpia i generada compàs a compàs
      (`tretigis/musica.ts`), amb el tempo lligat al ritme de caiguda i les
      gravacions del piano de la TV. S'atura en pausa i en acabar.
- [x] Efectes: deixar anar de cop, intercanviar i eliminar un grup (arpegi
      que puja amb la cadena). Música i efectes es poden apagar per separat i
      es recorda.
- [x] Botó «Comparteix» al Tretigis (capçalera i final de partida), amb
      l'enllaç `?partida=tretigis` que l'obre directament.
- [x] El Tretigis és una opció més a «Canvia de mode» de la configuració
      (menú del jugador i perfil).
- [x] A la partida, a la dreta dels jugadors, botó «← Inici» (la partida
      queda desada), també en horitzontal al mòbil.
- [x] Totes les icones de les opcions de la configuració són rodones.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (proves de
`musica.test.ts`) i tota la suite de Playwright a l'escriptori i al mòbil.

### Tretigis: tauler gran a l'ordinador i sac de fitxes ✅ Feta (2026-12-06)

- [x] A l'ordinador, la graella s'adapta a la pantalla i ocupa gairebé tota
      l'alçada (fins a 6,5rem per casella); la pàgina no queda limitada a
      42rem. A 1920×1080, de 340×558 a 591×976 píxels.
- [x] Proporció de les fitxes: comprovat que l'atzar era uniforme (simulació
      de 200.000 fitxes, ~24 % cada color), però podia fer ratxes. Ara surten
      d'un sac barrejat de 50 (48 fitxes de l'1 al 6 + 2 comodins): a cada
      tanda, exactament 12 de cada color i 8 de cada número.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (proves del sac) i
`e2e/tretigis.spec.ts` a l'escriptori i al mòbil.

### Tretigis: fons de mosaic i partida que no es perd ✅ Feta (2026-12-06)

- [x] Fons a l'ordinador: mosaic de fitxes grans difuminades darrere del
      tauler (no al mòbil).
- [x] Tancaments al mòbil: la causa més probable era la recàrrega automàtica
      en publicar una versió nova (avui n'hi ha hagut diverses), que el
      Tretigis no retenia, i que el rècord només es desava en acabar. Ara es
      reté la recàrrega durant la partida, el rècord es desa quan se supera,
      la partida es desa i es reprèn, i el so fa servir la meitat de memòria.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`partida.test.ts`)
i `e2e/tretigis.spec.ts` a l'escriptori i al mòbil (reprendre després de
recarregar).

### RemiCrack: primera versió jugable ✅ Feta (2026-12-06)

- [x] Graella 9×9 amb fitxes de l'1 al 6 (fons del color, número blanc,
      símbol a la cantonada) i daus blancs amb punts liles.
- [x] Trio o escala esborra la fila o la columna; els daus d'aquella línia
      esclaten la perpendicular (en cadena). Construcció en creu. Daus que es
      mouen sempre i pugen de cara; dos daus junts eliminen la suma a l'atzar.
- [x] Mai no es barreja: si no queda jugada, es tornen a sortejar les peces que
      acaben d'entrar.
- [x] Objectiu de punts en 20 moviments, estrelles, dificultat adaptativa
      calibrada amb simulacions (`docs/REMICRACK.md`).
- [x] Partida i progrés desats; enllaç petit «RemiCrack» a baix de l'inici.
- [ ] Pendent: fer que l'habilitat pesi més que la sort (vegeu l'observació
      del calibratge), so, classificació.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`remicrack.test.ts`)
i `e2e/remicrack.spec.ts` a l'escriptori i al mòbil.

### RemiCrack: pantalla plena de dades, animacions lentes i pistes ✅ Feta (2026-12-06)

- [x] Mòbil: tauler centrat amb dades a dalt (nivell, moviments, estrelles,
      punts, ritme) i a baix (línies, daus, cadena, millor jugada, peces,
      rècord, pista). Ordinador: dades als dos costats.
- [x] Fons de paisatge difuminat.
- [x] Línies i explosions més lentes i visuals: raig que recorre la línia,
      peces que esclaten en ordre, punts de cada pas i peces noves que cauen.
- [x] Sense pistes automàtiques; botó «Pista» limitat (3 → 0 segons el grau).
- [x] Si l'app es tanca a mitja animació, es desa el resultat final de la jugada.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`remicrack.test.ts`)
i `e2e/remicrack.spec.ts` (cap pista sola, el botó en gasta una).

### RemiCrack: dau que roda, motiu que parpelleja, estrelles explicades i so ✅ Feta (2026-12-06)

- [x] El dau roda com un cub en 3D en moure'l; les fitxes llisquen; dos daus xoquen; jugada no vàlida tremola.
- [x] Abans d'esborrar, les peces del trio o l'escala parpellegen en blanc amb número negre (2 s en les reaccions en cadena).
- [x] Barra fins a ★★★ amb els llindars; desglossament de punts i què falta per a cada estrella en acabar.
- [x] Efectes sonors per a cada acció, canvi, eliminació i explosió, amb botó per apagar-los.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`remicrack.test.ts`: motiu i daus de `clearSet`)
i `e2e/remicrack.spec.ts` (motiu en jugar la pista, dau que roda, llindars d'estrelles).

### RemiCrack: cadenes que multipliquen més i porten daus; Tretigis: resultat al centre ✅ Feta (2026-12-06)

- [x] RemiCrack: multiplicador de cadena de Fibonacci (×1, ×2, ×3, ×5, ×8, ×13) i +×0,5 per línia de més en un pas.
- [x] RemiCrack: després de cada pas de cadena, 6 % de daus (en lloc del 4 %), amb el mateix límit de 8 al tauler.
- [x] RemiCrack: recalibrat (sostre de l'objectiu ~20.400; `docs/REMICRACK.md`); les 2 i 3 estrelles són a l'abast.
- [x] Tretigis: el resultat surt gran al centre de la pantalla amb «↻ Torna a jugar» i «← Inici».
- [x] Tretigis i RemiCrack: la pantalla final ja no es tanca sola. La causa: en acabar la partida es
      deixava anar la recàrrega per versió nova i, si n'hi havia una de pendent, la pàgina tornava a l'inici.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`remicrack.test.ts`: cadenes),
`e2e/tretigis.spec.ts` (fi de partida) i `e2e/remicrack.spec.ts`.

### RemiCrack: el nivell no s'acaba en arribar a l'objectiu ✅ Feta (2026-12-06)

- [x] Arribar a l'objectiu no acaba el nivell: es juguen tots els moviments sense preguntar.
- [x] Només s'acaba abans en arribar a ★★★ (el doble de l'objectiu); llavors els moviments que queden sumen 100.
- [x] Textos que ho expliquen (sota la barra, a l'inici del nivell i a la pantalla final).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i `e2e/remicrack.spec.ts` (continuar sense
preguntar; acabar sol a les 3 estrelles).

### RemiCrack: nivells amb forma i intenció, tauler protagonista ✅ Feta (2026-12-07)

- [x] Màscara de caselles actives (9×9 com a molt) independent de les peces; buits que tallen l'adjacència,
      gravetat per trams verticals, peces noves per la capçalera de cada tram, raigs a través dels buits
      (dibuixats només als trams actius, línia comptada una vegada); construcció, daus junts i cascades amb màscara.
- [x] Generador reproduïble per nivell i versió (`nivells.ts`): capítols de deu, 1–3 obert, 4–9 cantonades i
      terrasses, 10 «La corona», 12 «El pont»; després formes obertes i estretes alternades; validació, límit
      d'intents i forma de reserva. Rang de números per família (1–6, 1–5, 1–4).
- [x] Calibratge fora de la partida (`calibratge.test.ts`): rang per família i factor de l'objectiu; dos
      jugadors automàtics, medianes i victòries (`docs/REMICRACK.md`).
- [x] Pantalla: capçalera compacta, barra única amb les estrelles als llindars reals, pista a baix, dades
      desplegables, regles a l'ajuda, safata que ressegueix la forma, paleta per capítol, entrada amb silueta,
      final al mig del tauler amb estrelles animades i botons per repetir o continuar (amb miniatura i número),
      brillantor que respira a les fitxes.
- [x] Partides antigues: es reprenen al quadrat de 9×9 amb l'1–6.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`remicrack.test.ts`, `nivells.test.ts`),
`npm run build` i `e2e/remicrack.spec.ts` (nivell 1 i «El pont», escriptori i mòbil).

**Problemes trobats**
- [2026-12-07] El Playwright del projecte (1.56) no troba el navegador de l'entorn de proves — s'ha executat amb
  una configuració temporal (no inclosa) que apunta al Chromium instal·lat.
- [2026-12-07] Després d'una jugada de dos daus no es tornaven a sortejar les peces noves si no quedava cap
  jugada — ara `resolve` rep les peces que acaben d'entrar.


### RemiCrack: tauler de 8×8, una forma nova a cada nivell, final mínim i dificultat adaptativa ✅ Feta (2026-12-07)

- [x] Tauler de 8×8 (fitxes més grans al mòbil, de la mateixa mida a totes les formes); el motor manté la
      graella de 9×9 amb la darrera fila i columna buides, i les partides d'abans es reprenen.
- [x] Generador v2: 18 formes geomètriques, en ordre als nivells 1–18 i després remenades per voltes, mai
      la mateixa forma dos nivells seguits; variants en mirall i capgirades.
- [x] Rang de números i factor de l'objectiu per forma, calibrats amb simulació (`docs/REMICRACK.md`).
- [x] Final al mig del tauler: només les estrelles dels jeroglífics, «Nivell N ▶» i «↻ Torna a jugar».
- [x] «Començar de zero» a l'ajuda, amb confirmació: ho esborra tot.
- [x] Dificultat adaptativa: grau segons les estrelles, ritme de les darreres 5 partides, dents de serra
      (difícil i descans), +3 moviments i objectiu ×0,8 per no encallar-se, menys moviments al sostre.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`remicrack.test.ts`, `nivells.test.ts`:
nivells 1–120, la forma canvia a cada nivell), `npm run build` i `e2e/remicrack.spec.ts` (nivell 1,
«El pont» al nivell 10, final, començar de zero; escriptori i mòbil).

**Problemes trobats**
- [2026-12-07] Les formes de 8×8 fan molts menys punts que el quadrat de 9×9 i molt diferents entre elles
  (el rellotge, 8 vegades més que l'escala): sense factor per forma, l'escala no es passava mai al sostre.

### RemiCrack: icones de l'app, més difícil des de l'inici i 30 elements ✅ Feta (2026-12-07)

- [x] Totes les icones de RemiCrack són les de l'aplicació (`components/icons.tsx`): tornar, ajuda, altaveu,
      pista, dades, nivell següent, tornar a jugar, començar de zero, flama i fulla.
- [x] Més difícil des del primer nivell: objectiu del 32 % al 55 % de la mitjana del jugador automàtic (abans
      4–35 %), ajuda del 10 % a cap, 2 pistes al principi i cap a partir del grau 8, menys moviments al sostre.
- [x] 30 elements (obstacles, peces que ajuden, caselles i objectius; `remicrack/elements.ts`): el nivell 4
      n'estrena el primer i un de nou cada 3 nivells; a partir del 94, baralla de 30 per voltes de 10 nivells.
      Com a molt 3 per nivell i 14 peces especials al tauler.
- [x] Factor de l'objectiu per element calibrat amb simulació; caselles desades amb la partida.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`elements.test.ts`, `remicrack.test.ts`,
`nivells.test.ts`), `npm run build` i `e2e/remicrack.spec.ts` (nivell 4 amb el comodí i icones; escriptori i mòbil).

**Problemes trobats**
- [2026-12-07] La targeta d'entrada no cabia al mòbil amb tres elements — ara és compacta (xips i silueta petita).
- [2026-12-07] Simplificacions: els portals només fan veïnes dues caselles; gerro, rajoles i clau donen punts
      en lloc de ser obligatoris.

### RemiCrack: un so per a cada element i fons generats per capítol ✅ Feta (2026-12-07)

- [x] El motor anota a cada pas els elements que s'hi activen (`ClearStep.events`) i cada un té el seu so
      sintetitzat (`ELEMENT_SFX`, `so.ts`); com a molt 4 per pas. Sons nous per a l'element que s'estrena,
      el capítol nou i els 3 darrers moviments.
- [x] Generador de fons (`fons.ts`): 10 temes, un per capítol de 10 nivells (després, voltes remenades sense
      repetir dos capítols seguits); dins del capítol, 10 moments del dia diferents i un dibuix a l'atzar per
      nivell. La safata i l'accent, a joc; el nom del capítol és el del tema.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`fons.test.ts`; `elements.test.ts`: cada element
emet el seu so), `npm run build` i `e2e/remicrack.spec.ts`.

### RemiCrack: el camí dels nivells, amb Nadal al desembre ✅ Feta (2026-12-07)

- [x] RemiCrack s'obre pel camí (`cami.ts`, `RemiCrackMapa.tsx`): infinit, terra nova cada 30 nivells (set terres
      i després combinacions), objectes al costat del camí, trena de dos fils de colors i llum de l'hora real.
- [x] Números amb fitxes del Remigi (color i símbol; 101 = 10 + 1). Només es juga el nivell que toca; en
      superar-lo es torna al camí, que marca les estrelles (`remigi:remicrack:estrelles`).
- [x] Al desembre, estil nevat de Nadal. «RemiCrack» blanc a dalt a la dreta; mòbil i ordinador.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`cami.test.ts`), `npm run build` i
`e2e/remicrack.spec.ts` (camí, nivell tancat, tornar al camí; escriptori i mòbil).

### RemiCrack: Nadal (bombetes i estrella), presentació dels elements, ajudes i 10 nivells al dia ✅ Feta (2026-12-07)

- [x] Al desembre, tots els nivells porten bombetes de l'arbre (fan de qualsevol fitxa del seu color) i una
      estrella de Nadal per partida (un raig hi passa: esclata tot el tauler; no té cap altra utilitat). Calibrades.
- [x] Revisats els 32 elements: dibuix nou (medalló de les especials, pedra, caixa reforçada, cadena, portal,
      mirall…) i una presentació a pantalla completa (què és, com funciona, consell) la primera vegada que surten.
- [x] Ajudes: martell, intercanvi lliure i +3 moviments; 2 de cada, una de regal cada dia i una per cada ★★★.
- [x] De sortida, 10 nivells, i 10 de nous cada dia (tanca al camí).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`nadal.test.ts`), `npm run build` i
`e2e/remicrack.spec.ts` (presentació, ajudes, nivells per dia; escriptori i mòbil).

### RemiCrack: nadala de piano, bombetes en lloc de daus, elements al camí, neu i glaç ✅ Feta (2026-12-07)

- [x] Una nadala de piano pròpia sona al camí i a les partides fins a l'1 de gener; es pot silenciar i es recorda.
- [x] Per Nadal (fins a l'1 de gener), les bombetes surten en lloc dels daus i cada partida té una estrella. Objectiu recalibrat.
- [x] Al camí, cada element és al nivell on surt per primera vegada (per Nadal, bombeta i estrella al nivell 1); en tocar-lo, s'explica.
- [x] Nivells amb neu (2, 7, 12…) i amb glaç (5, 10, 15…) que tapen una part del tauler i s'han de trencar.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`hivern.test.ts`), `npm run build` i
`e2e/remicrack.spec.ts` (prova «Nadal: …»; escriptori i mòbil).

### RemiCrack: app instal·lable pròpia i bàner de l'inici ✅ Feta (2026-12-08)

- [x] Entrada pròpia `remicrack/` amb manifest propi (`public/remicrack/manifest.webmanifest`): s'instal·la
      com una app a banda del Remigi, amb nom i icona propis, i s'obre directament al camí dels nivells.
      Afegida a les entrades de Vite, a les rutes compartides (`ui/shareUrl.ts`) i al service worker.
- [x] Icones (normal, «maskable», iPhone, SVG) i imatge per compartir generades amb `tools/icones-remicrack.mjs`.
- [x] Botó «Instal·la l'app» al camí (només a l'entrada pròpia): diàleg del navegador a Chrome/Android i
      instruccions a l'iPhone. A l'app instal·lada no hi ha «Inici» del Remigi.
- [x] Bàner del RemiCrack a l'inici, damunt del Tretigis (substitueix l'enllaç petit de baix): sol de raigs,
      logotip de llaminadura, tauler on esclata una línia amb «CRACK!», neu per Nadal, nivell i estrelles,
      i l'enllaç «Tingues-lo com a app».
- [x] Documentat a `docs/REMICRACK.md` i al README.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`install.test.ts`, `shareUrl.test.ts`),
`npm run build` i `e2e/remicrack-app.spec.ts` (bàner, manifest i icones, instal·lar, app instal·lada) a
l'escriptori i al mòbil; la resta de proves de navegador, en verd.

**Problemes trobats**
- [2026-12-08] El botó del bàner bategava canviant de mida i el Playwright no hi podia fer clic («element is
  not stable») — ara batega amb la llum (ombra), sense moure's.
- [2026-12-08] El Playwright del projecte (1.56) no troba el navegador de l'entorn de proves — s'ha executat
  amb una configuració temporal (no inclosa) que apunta al Chromium instal·lat.
- [2026-12-08] Dues proves de `remicrack.spec.ts` al mòbil han fallat un cop per lentitud amb moltes proves en
  paral·lel; soles i amb tota la bateria a 4 fils passen.

### RemiCrack: finestra de nivell «neó» amb el color del capítol ✅ Feta (2026-12-08)

- [x] Tres propostes de disseny per a la finestra que s'obre abans de jugar un nivell («Neó», «Cinta i
      estrelles», «Pòster del capítol»); s'ha triat la «Neó».
- [x] Nova finestra (`screens/RemiCrackNivell.tsx`): sol de raigs, número gros, tauler amb la forma,
      objectiu i moviments, punts de cada estrella, elements i ajudes. Substitueix l'anterior.
- [x] El fons, la vora i la llum (també a la targeta d'un element) prenen el color del capítol; el botó
      «Juga!» és lila clar, sense fletxa.
- [x] Documentat a `docs/REMICRACK.md`.

**Criteris d'acceptació**: `npm run typecheck`, `npm test`, `npm run build` i `e2e/remicrack.spec.ts`
(escriptori i mòbil), amb les comprovacions de la finestra posades al dia.

**Problemes trobats**
- [2026-12-08] Els elements de la finestra agafaven els estils vells (més específics) — ara les regles
  noves van dins de `.rc-dialog-nivell .rcn`.
- [2026-12-08] La targeta d'un element tenia fons clar i les etiquetes grogues no es llegien — ara fa
  servir el fons fosc del capítol.

### GitHub Actions: la CI no es repeteix a main i és més curta ✅ Feta (2026-12-08)

- [x] La CI ja no torna a passar a `main` després de fusionar una PR (cada canvi passava dues vegades,
      amb el mateix codi); `main` només es publica. Tampoc passa si la PR només toca documentació.
- [x] El Chromium del Playwright es guarda a la memòria cau i s'instal·la sense `--with-deps` (apt-get):
      aquest pas trigava de 20 s a 14 min, i era el que allargava les execucions fins als 17 min.
- [x] La prova «graella 8×8 amb daus…» té el triple de temps (`test.slow()`): a la PR #162 es va passar
      dels 30 s a la CI, tot i que a `main` i en local passava.
- [x] README posat al dia.

**Criteris d'acceptació**: la CI de la branca, llançada a mà, en verd; `npm run typecheck` i `npm test`.

**Problemes trobats**
- [2026-12-08] Fora del repositori, alguna cosa (amb el compte del propietari) llança «Partida del dia» a
      mà tres cops cada hora (:17, :37, :47), sense paràmetres: s'executa en mode prova i no escriu res.
      No s'ha tocat; s'ha d'aturar on estigui configurat, o passar-hi `prova=false` si cal.

### RemiCrack: fitxes de l'1 al 5 o de l'1 al 4, i daus dins del rang ✅ Feta (2026-12-08)

- [x] Cap forma no va de l'1 al 6: el quadrat, l'octàgon i el cercle (nivells 1–3, on costava trobar
      combinacions) i el rellotge passen a 1–5; la resta es queda a 1–5 o 1–4. Criteri: 1–5 si amb 1–5 hi ha
      almenys 9 jugades a l'inici de mitjana; si no, 1–4 (300 inicis per forma).
- [x] Els daus tenen tantes cares com números té el tauler (`faces`; del 5 o del 4 passen a l'1), també els
      que surten de la font, del cofre i els trucats. Els daus de partides desades d'abans continuen amb sis.
- [x] Factors de l'objectiu de cada forma recalculats amb 60 partides per forma i jugador automàtic.
- [x] Documentat a `docs/REMICRACK.md`.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (proves noves: el dau de quatre cares, rang dels
daus al tauler, desat amb `faces`), `npm run build`, `e2e/remicrack.spec.ts`; amb els factors nous, cada forma
es passa entre el 62 % i el 88 % (sostre, sense ajuda), com la referència.

**Problemes trobats**
- [2026-12-08] Amb els daus de sis cares, en una forma de l'1 al 4 un dau amb el 6 no podia combinar amb cap
  fitxa. En posar-los dins del rang, totes les formes fan més punts: els factors s'han hagut de refer tots.
- [2026-12-08] El Vitest no mostra la sortida del calibratge si no s'executa amb `--silent=false --reporter=verbose`.

### RemiCrack: 5 nivells nous cada dia i sense estrella no es passa ✅ Feta (2026-12-08)

- [x] Cada dia s'obren 5 nivells nous (abans, 10); de sortida, 10. Qui ja jugava conserva els nivells que
      ja tenia oberts (el registre de dies guarda `perDay`; els d'abans es comptaven de 10 en 10).
- [x] El bàner de l'inici i la tanca del camí diuen «5 nivells nous» (`LEVELS_PER_DAY`).
- [x] Només es passa de nivell amb una estrella com a mínim: ja era així (cal arribar a l'objectiu), però ara
      `afterLevel` i el final de la partida ho comproven explícitament amb les estrelles.
- [x] Documentat a `docs/REMICRACK.md`.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`nadal.test.ts`: 5 per dia i el pas de 10 a 5
sense perdre nivells; `nivells.test.ts`: sense estrella no es passa), `npm run build` i `e2e/remicrack.spec.ts`.

**Problemes trobats**
- [2026-12-08] Canviar només el número hauria tret nivells ja oberts a qui juga (de 10 en 10 a 5 en 5 des
  del primer dia) i podia deixar-lo sense poder jugar el seu nivell — ara es conserven.
- [2026-12-08] Una vegada, amb tres proves de navegador en paral·lel, dues proves del RemiCrack van fallar
  per lentitud; soles i en dues execucions més de tota la bateria, passen.

### RemiCrack: cofres al camí, ajuda «Fitxes noves», franja d'especials i estrella ×5 ✅ Feta (2026-12-08)

- [x] Un cofre per cada 5 nivells, en un lloc del tram a l'atzar (reproduïble) i amb un dels cinc estils
      vectorials (pirata, reial, «crack», fitxes, caramel), sense repetir el del tram d'abans.
- [x] El cofre s'obre en superar el nivell d'abans, només una vegada, i després queda gris.
- [x] En obrir-lo, damunt del camí, un tauler de 5×5 amb fitxes de l'1 al 3, sense especials ni daus, sense
      combinacions fetes i amb 4 jugades com a mínim. 3 intents; cada trio o escala dona una ajuda a l'atzar.
- [x] Ajuda nova «Fitxes noves» amb icona pròpia: torna a sortejar les fitxes normals que es poden moure.
- [x] A dalt de la partida, una franja amb tots els tipus de fitxes especials (per Nadal, bombeta i estrella);
      en tocar-ne una, s'explica.
- [x] L'estrella de Nadal suma, a més, el valor de les fitxes que esborra ×5.
- [x] Documentat a `docs/REMICRACK.md` («Cofres del camí», «Ajudes», «Pantalla i pistes», «Nadal»).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`cofres.test.ts`: posició i estil dels cofres,
tauler, combinacions i premis, cofres oberts; `nadal.test.ts`: «Fitxes noves» i l'estrella ×5), `npm run build`
i `e2e/remicrack.spec.ts` (cofre de punta a punta, franja, «Fitxes noves» i 5 botons a la safata).

**Problemes trobats**
- [2026-12-08] Després d'una combinació al cofre, les fitxes que cauen a vegades ja en formaven una altra i el
  tauler es quedava amb forats: ara, en aquest cas, les noves entren al lloc de les que han esclatat.
- [2026-12-08] La franja ocupa alçada: el càlcul de la mida de les caselles en reserva més (16,2 rem al mòbil,
  19,8 rem a l'ordinador).

### RemiCrack: ajudes directament al tauler, marc blanc a l'intercanvi i botó de compartir ✅ Feta (2026-12-08)

- [x] El martell i l'intercanvi lliure s'apliquen directament al tauler: fora el marc brillant i el rètol groc
      que se sobreposava a la safata (l'explicació queda només per als lectors de pantalla).
- [x] Intercanvi lliure: en tocar una fitxa, les que s'hi poden canviar porten un marc blanc (`freeSwapTargets`);
      només tocant-ne una es fa l'intercanvi, i tocar-ne una altra la tria.
- [x] Botó de compartir al camí, a dalt a la dreta: el logo del RemiCrack i «Comença el teu camí · 5 nivells nous
      cada dia» (imatge nova `compartir/remicrack-v2.jpg`, també a l'enllaç), amb finestra de reserva (WhatsApp i
      «Copia l'enllaç») on no hi ha el menú de compartir del sistema.
- [x] Documentat a `docs/REMICRACK.md` («Ajudes», «Bàner de l'inici i app pròpia»).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`nadal.test.ts`: caselles de l'intercanvi lliure),
`npm run build` i `e2e/remicrack.spec.ts` (marc blanc i intercanvi, botó de compartir).

**Problemes trobats**
- Cap.

### RemiCrack: mode lleuger per als mòbils de gama baixa ✅ Feta (2026-12-08)

- [x] `remicrack/rendiment.ts`: lleuger per memòria, nuclis o estalvi de dades, o per una mesura de fotogrames al
      camí (es recorda 14 dies); els mòbils potents i els ordinadors queden igual.
- [x] Estils amb `<html data-rc-lleuger>`: sense desenfocaments ni ombres amb filtre, animacions decoratives quietes,
      explosions només amb escala i opacitat, el nivell actual batega sense ombra animada.
- [x] Menys memòria: 3 capítols de camí en lloc de 6, la meitat de decoració, memòries cau més petites, fons sense
      desenfocar, dau que llisca en lloc del cub 3D i sense les portes de l'entrada.
- [x] De passada: als mòbils de menys de 380 px, el logo del camí ja no surt tallat.
- [x] Documentat a `docs/REMICRACK.md` («Mòbils de gama baixa»).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`rendiment.test.ts`), `npm run build` i
`e2e/remicrack.spec.ts` (mode lleuger i mode complet; la resta, forçades en complet).

**Problemes trobats**
- [2026-12-08] Els pseudoelements (`::after`) no valen dins de `:is()`: el navegador ignorava aquelles regles i la
  neu i la brillantor de les fitxes seguien animades. Ara van en selectors a part.
- [2026-12-08] Amb tot quiet, el camí encara anava a ~13 fotogrames per segon (CPU 6 vegades més lenta): l'anell del
  nivell actual animava una ombra i repintava el terra a cada fotograma. Ara batega escalant: 60 per segon.

### RemiCrack: nivell i ajudes desats al compte de Google ✅ Feta (2026-12-08)

- [x] Document privat `remicrack/{uid}` a Firestore: nivell (grau, intents fallats, rècord), ajudes acumulades i
      regal del dia, estrelles de cada nivell, cofres oberts i nivells oberts.
- [x] `remicrack/nuvol.ts`: lectura del document i `mergeCrackSave` (nivell i ajudes del costat més avançat;
      estrelles, cofres, rècord i nivells oberts ajuntats; «Començar de zero» posterior guanya sencer).
- [x] `cloud/remicrackSync.ts` i `cloud/useRemiCrackSync.ts`: en obrir RemiCrack amb la sessió feta s'ajunta i,
      després de cada canvi, es puja al cap de 4 s (o en amagar l'app). El regal del dia espera la primera lectura.
- [x] «Com es juga» diu si el progrés és al compte o ofereix «Entra amb Google».
- [x] Regla nova a `firestore.rules` (`match /remicrack/{uid}`); documentat a `docs/REMICRACK.md` i
      `docs/PARTIDA-DEL-DIA.md`.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`nuvol.test.ts`), `npm run build` i
`e2e/remicrack.spec.ts` (botó «Entra amb Google» a «Com es juga»).

**Problemes trobats**
- [2026-12-08] La regla de Firestore no es pot publicar des d'aquí: cal enganxar `firestore.rules` a la consola de
  Firebase (Firestore Database → Regles → Publicar). Fins llavors, les pujades fallen sense fer mal (el progrés
  queda a l'aparell).

### RemiCrack: columnes del camí a la tauleta i l'ordinador ✅ Feta (2026-12-08)

- [x] A partir de 768 px d'amplada, dues columnes als costats del camí en lloc del quadre petit de dalt (al mòbil,
      igual que abans): a l'esquerra les ajudes en cercles de colors amb el nombre en una medalla i el regal de
      demà; a la dreta, fitxes de colors amb el nivell i capítol, estrelles, rècord, temps jugat i ratxa.
- [x] Temps jugat (només mentre es juga un nivell amb l'app a la vista) i ratxa de nivells nous superats seguits:
      `remigi:remicrack:marques`, també al compte de Google (`marks` a `remicrack/{uid}` i a `firestore.rules`).
- [x] Documentat a `docs/REMICRACK.md` («Columnes del camí»).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`nuvol.test.ts`: temps, ratxa i fusió), `npm run build`
i `e2e/remicrack.spec.ts` (columnes a l'ordinador i la tauleta, no al mòbil).

**Problemes trobats**
- [2026-12-08] Al mòbil el camí arriba a les vores: unes columnes fixes taparien nivells. Per això només hi són a
  partir de 768 px.

### RemiCrack: ajudes per estrelles, resultat amb les ajudes i ajustos de tauleta ✅ Feta (2026-12-08)

- [x] Cada nivell superat dona tantes ajudes com estrelles (★ una, ★★ dues, ★★★ tres; `levelPrize`): diferents,
      primer les que en tens menys. Repetint un nivell, només per les estrelles noves.
- [x] El resultat del nivell mostra les ajudes guanyades en cercles de colors («Has guanyat 3 ajudes»).
- [x] Finestra del nivell a la tauleta: ja no queda tallada per sota (alçada fins a la pantalla, més compacta i,
      a les pantalles baixes, reduïda sencera); les quatre ajudes en una fila.
- [x] Columnes del camí: també a les tauletes baixes (des de 480 px d'alçada) i, a dins, mides segons l'alçada.
- [x] Documentat a `docs/REMICRACK.md` («Ajudes», «La finestra de nivell», «Columnes del camí»).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`premis.test.ts`), `npm run build` i
`e2e/remicrack.spec.ts` (★★★ dona tres ajudes i surten al resultat).

**Problemes trobats**
- [2026-12-08] A 800×1180 la finestra del nivell feia uns 800 px i tenia un màxim de 46 rem (736 px): el botó
  «Juga!» quedava amagat a sota. Ara pot arribar al 96 % de la pantalla.
- [2026-12-08] Passar les columnes a `em` doblava les mides de text niuades (`dd i`): s'han refet les proporcions.

### RemiCrack: pistes com a premi (cofres i entre nivells) ✅ Feta (2026-12-08)

- [x] Pistes guardades (`pista` a les ajudes, de 0 a 9, cap en començar): `PrizeId`/`PRIZE_IDS` (les quatre ajudes i
      `pista`). Es poden guanyar als cofres (`chestPrize`) i als premis dels nivells (`levelPrize`); el regal del dia no.
- [x] El botó «Pista» compta les del nivell més les guardades i gasta primer les del nivell.
- [x] Es veuen al quadre del camí, a la columna de l'esquerra, a la finestra del nivell («+N guardades») i al resultat.
- [x] Al compte de Google (`nuvol.ts`) i a `firestore.rules` (cal tornar-les a publicar).
- [x] Documentat a `docs/REMICRACK.md` («Pantalla i pistes», «Ajudes», «Cofres del camí», «Columnes del camí»).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`premis`, `cofres`, `nuvol`), `npm run build` i
`e2e/remicrack.spec.ts` («pistes guardades»: el nivell 23 no en té i es gasta la guardada).

**Problemes trobats**
- [2026-12-08] Amb un cinquè xip al quadre del camí, el logo quedava tallat a 360 px: s'han compactat els xips.

### RemiCrack i Tretigis: columnes en vertical i horitzontal, classificació del RemiCrack i cercadors ✅ Feta (2026-12-09)

- [x] Columnes del camí també a les tauletes estretes en vertical (des de 600 px, més petites) i al mòbil
      horitzontal (cada columna es fa córrer amunt i avall). L'app RemiCrack instal·lada ja es pot girar.
- [x] Pestanya «RemiCrack» a la classificació: el nivell on és cada jugador i les estrelles
      (`remicrackNivells/{uid}`, `cloud/remicrackRankSync.ts`; regla nova a `firestore.rules`).
- [x] Cercadors: icona pròpia del Tretigis (`tools/icones-tretigis.mjs`), JSON-LD `VideoGame`, títols i
      descripcions, `robots`, text amb el logo abans de carregar, `sitemap.xml` amb les dues pàgines i les
      imatges, i enllaços des de la pàgina principal i `rummy-en-catala/`.
- [x] Documentat a `docs/REMICRACK.md`, `docs/TRETIGIS.md` i `docs/PARTIDA-DEL-DIA.md`.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`ranking.test.ts`), `npm run build` i
`e2e/remicrack.spec.ts` (columnes a 600×960 i 844×390), `e2e/dia.spec.ts` (pestanya RemiCrack) i
`e2e/compartir.spec.ts` (icona, JSON-LD i mapa del lloc).

**Problemes trobats**
- [2026-12-09] Les columnes només sortien des de 768 px d'amplada: a les tauletes de 600–767 px en vertical no
  hi eren. Al mòbil horitzontal (menys de 480 px d'alçada) tampoc.
- [2026-12-09] Google mostra una sola icona (favicon) per domini als resultats: `eltauler.cat/remigi/remicrack/`
  i `/tretigis/` no hi poden tenir la seva pròpia. La icona hi pot sortir com a imatge del resultat (JSON-LD i
  `og:image`) i a Imatges de Google.

### Taulers: lliscar el dit a tots els jocs ✅ Feta (2026-12-09)

- [x] `ui/useGridSwipe.ts`: un sol gest per als taulers en graella (tocar una fitxa i la veïna, o lliscar-la cap a
      la veïna). El moviment es fa tan bon punt el dit avança 18 px, sense esperar a aixecar-lo, i el tauler captura
      el dit encara que surti de la casella.
- [x] Al tauler del cofre del RemiCrack, que només anava amb tocs, ara també es llisca (`touch-action: none`). El
      tauler del RemiCrack i el del Tretigis fan servir el mateix gest. Al Remigi i als jeroglífics de la TV les
      fitxes ja s'arrosseguen amb el dit (`useDragTile`).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`useGridSwipe.test.ts`) i `e2e/remicrack.spec.ts` (la
pista i el primer intent del cofre es fan lliscant, i la jugada es fa abans d'aixecar el dit) i `e2e/tretigis.spec.ts`.

### RemiCrack: el camí es pot baixar sempre fins al nivell 1 ✅ Feta (2026-12-09)

- [x] El mapa arriba sempre fins a la sortida. Només es dibuixen els capítols del voltant del que es mira (en mode
      lleuger, tres; en complet, sis), i es van canviant en moure'l. Per dalt, com abans.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i `e2e/remicrack.spec.ts` («mode lleuger: al camí es pot
baixar fins al nivell 1»).

**Problemes trobats**
- [2026-12-09] En mode lleuger el camí només dibuixava el capítol que toca i els del costat: al nivell 2x no es podia
  baixar més avall del nivell 11 (en complet, tres capítols per sota).

### RemiCrack: més habilitat i menys sort ✅ Feta (2026-12-09)

- [x] **Taulers rics**: l'inici té com a mínim 8 jugades i 2 dobles (dues línies d'un cop; `enrichBoard`). Després de
      cada jugada, si queden menys de 4 jugades o cap de doble, es tornen a sortejar les peces que acaben d'entrar i
      es queda la tirada que en deixa més (`improveFresh`). Mai no es toca el que ja s'ha vist.
- [x] **Puntuació**: la jugada que es tria multiplica per les línies que esborra alhora (×2, ×3,5, ×5); la cadena,
      només ×1,5–×3 i no per les línies (abans, ×13 i també per les línies: la sort pesava 3–6 vegades més que la
      jugada).
- [x] **Previsualització**: en triar una fitxa, les veïnes amb què combina porten un marc verd i, si la jugada és
      doble, l'insígnia «×2» (`comboTargets`). Explicat a l'ajuda del nivell.
- [x] **Calibratge amb els robots**: `BOT_MEAN`, `FAMILY_FACTOR`, `TARGET_EFFECT` (elements i Nadal) i la fracció de
      l'objectiu (50 %–115 %). Al grau 12, el robot hàbil passa el 95–100 % i el de l'atzar, el 65–72 %; al grau 0,
      tots dos gairebé sempre.
- [x] La molsa que creix en acabar el moviment podia deixar el tauler sense jugades: ara es tornen a sortejar les
      fitxes que han entrat en aquell moviment.
- [x] `moveStats` ràpid (mira només les línies de les dues fitxes): un tauler es genera en ~30 ms i una jugada, ~6 ms.
- [x] Documentat a `docs/REMICRACK.md` (regles 7–9, punts, taulers rics, dificultat i calibratges).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`remicrack.test.ts`: multiplicadors, jugades dobles,
taulers rics; `elements.test.ts`: cap bloqueig) i `e2e/remicrack.spec.ts` (veïnes que combinen i «×2»).

**Problemes trobats**
- [2026-12-09] Amb ajuda de les peces noves, el robot a l'atzar feia més punts que el que triava les jugades de més
  línies: les cadenes (×13 i per línies) decidien la partida.

### RemiCrack: llum subliminal, estrella que es nota i recalibratge automàtic ✅ Feta (2026-12-09)

- [x] Les fitxes de les jugades que combinen brillen una mica més (+3–7 % de llum, respiració de 6 s; quieta en
      mode lleuger).
- [x] L'estrella de Nadal suma ×50 el valor de les fitxes que esborra (abans ×5: uns 900 punts, ara uns 8.000), amb
      un rètol daurat i gran «★ +N · Estrella de Nadal».
- [x] Recalibratge automàtic: `tools/recalibra-remicrack.ts` (`npm run recalibra`) mesura amb els jugadors
      automàtics `botMean`, `familyFactor` i `targetEffect` i els escriu a `apps/web/src/remicrack/calibrat.ts` (i
      `docs/REMICRACK-CALIBRATGE.md`). El workflow `recalibra-remicrack.yml` ho fa sol a cada canvi del motor a main,
      ho desa i torna a publicar.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`calibrat.test.ts`, `nadal.test.ts`), `npm run recalibra`
i `e2e/remicrack.spec.ts`.

### RemiCrack: on es pot posar fins a sortir del faristol, arc fantàstic, el Remi i l'estrella gran ✅ Feta (2026-12-09)

- [x] Fins que no s'ha sortit del faristol, en triar-ne una fitxa: on es pot posar i quant sumaria; daurades les de
      30 o més i la que més suma, més brillant. Un cop s'ha sortit, res.
- [x] L'arc de la sortida, fantàstic com el bàner (torres de fitxes, comodí a la clau, portal lila, sol que gira).
- [x] La prova del factor de Nadal ja no exigeix que sigui < 1 (les bombetes que esclaten fan més punts: el
      recalibratge automàtic del #175 es va aturar per aquesta prova).
- [x] Avatar «Remi»: 4 propostes (fitxa, carota, comodí i dau); l'usuari tria el «Remi Fitxa». De moment només el
      ninotet en cinc colors (vermell, blau, taronja, negre i lila; `RemiCrackAvatar.tsx`, `readAvatar`/`saveAvatar`).
      Cercle a dalt a l'esquerra (tauleta i ordinador, gran i primer; al mòbil, al final de la fila de botons) que
      obre la secció «El teu Remi»; el personatge del camí és el Remi del color triat.
- [x] Estrella de Nadal: en esclatar, una estrella daurada creix des de la seva casella fins als costats del tauler,
      s'encongeix mentre es dissol i, darrere seu, desapareixen totes les peces (`STAR_GROW_MS`, `STAR_SHRINK_MS`,
      `.rc-estrella-gran`).
- [ ] Més endavant: pentinats, ulleres i complements del Remi que es desbloquegin amb estrelles.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`avatar.test.ts`) i `e2e/remicrack.spec.ts` («avatar: el
cercle del Remi obre la secció…»).

**Problemes trobats**
- [2026-12-09] El recalibratge automàtic posterior al #175 no es va desar: una prova esperava que Nadal abaixés
  l'objectiu. Corregida la prova; cal tornar a engegar el recalibratge a mà en fusionar (les proves no l'engeguen).
- [2026-12-09] El recalibratge del #176 (s'engega sol perquè canvia `desat.ts`) va acabar bé: només canvia la bombeta
  (0,6 → 1,1). Comprovat amb nivells reals del 3 al 30: amb Nadal i sense, la mediana de punts en vegades l'objectiu
  és pràcticament la mateixa (vegeu `docs/REMICRACK.md`, Nadal). L'execució fallida de les 20:00 era la de la prova
  ja corregida.

### RemiCrack: bombetes que esclaten, faristol sempre a punt i sense pistes d'on moure ✅ Feta (2026-12-09)

- [x] Bombetes: quan s'esborren en un trio o una escala o les toca un raig, esclaten i trenquen les 8 peces del
      voltant; les bombetes veïnes esclaten en cadena (`clearSet`, `ClearStep.bulbs`). Amb gel o cadena, no.
      A la pantalla, una ona de llum del color de la bombeta sobre les nou caselles (`.rc-esclat-bombeta`) i les
      veïnes que es trenquen després; so propi (`sfx.bulb`).
- [x] Faristol: sense límit de baixades (fora `RACK_USES`; les partides desades amb `usesLeft` es llegeixen igual), mai
      desactivat ni apagat (els tocs durant les animacions s'ignoren). A partir de la 3a partida amb faristol
      (`RACK_RULES_GAMES`, `remigi:remicrack:faristol-partides`), petit i net: només les tres fitxes en una lleixa
      que sobresurt pels costats.
- [x] Fora les pistes d'on moure: el marc verd i «×2» en triar una fitxa, la previsualització del destí, la llum
      subliminal, la pista automàtica (i la seva opció) i les caselles daurades i «Σ» del faristol. Queda el botó
      «Pista». El tauler porta `aria-busy` mentre hi ha animacions.
- [x] Efectes més lents i millors: esclat de cada peça 0,68 s amb anell d'espurnes, raig 55 ms per casella, caiguda
      0,52 s; sons nous de peça, dau i bombeta.
- [x] Icones dels objectius i mostres dels elements amb fitxes de l'1 al 3.
- [x] `RULES_VERSION` 2026-12-13.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`nadal.test.ts`: la bombeta esclata; `faristol.test.ts`)
i `e2e/remicrack.spec.ts` («el tauler no dona pistes», «faristol: … des de la 3a partida, petit i sense normes»).

**Problemes trobats**
- [2026-12-09] El faristol s'estrena al nivell 9 (`RACK_FROM`); «es pugui jugar sempre» s'ha entès com «sense límit i
  sense desactivar-se». Si es vol des del nivell 1, només cal canviar `RACK_FROM`.
- [2026-12-09] Fet: el faristol, des del nivell 1 (`RACK_FROM = 1`).
- [2026-12-09] Futur: el dau ha de tenir 3 cares (1–3) més la cara del comodí del Remigi. No fet encara.

### RemiCrack: faristol (prototip) ✅ Feta (2026-12-09)

- [x] Faristol de 3 fitxes entre el tauler i les ajudes, des del nivell 9: a cada jugada, intercanviar al tauler o baixar
      una fitxa del faristol (ha de fer trio o escala; la del tauler va al faristol; el comodí hi va com a comodí).
- [x] Com per obrir al Remigi, la primera baixada ha de sumar 30 d'entrada; després n'hi ha prou que combini. Mai no
      bloqueja: sempre es pot jugar al tauler. El text del faristol deixa clares les dues maneres de començar.
- [x] Previsualització amb la suma («Σ 31»): caselles daurades (s'hi val) i grises (combina però no arriba a 30), i el
      rètol «Per sortir cal 30 (fas 24)» sense gastar res.
- [x] 3 baixades per nivell, cada una gasta un moviment. Desat, historial (`tipus: 'faristol'`), ajuda, finestra del
      nivell. `RULES_VERSION` 2026-12-12.
- [x] Simulació (nivells 9–60): el faristol s'obre en el 95–98 % de les partides; +0–6 punts de nivells passats i
      +3–5 % de punts. Pendent: comprovar-ho amb partides reals i ajustar `RACK_USES` si cal.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`faristol.test.ts`), `npm run build` i
`e2e/remicrack.spec.ts` («faristol»).

### RemiCrack: objectius del Remigi als nivells (trios, escales, colors, sortida de 30, comodins, gerros, rajoles) ✅ Feta (2026-12-09)

- [x] Objectius variats del món del Remigi (`remicrack/objectius.ts`): fer trios (grups) o escales, baixar fitxes d'un
      color, fer sortides de 30 (com per obrir), recuperar comodins, baixar gerros i netejar les rajoles brutes. Un per
      nivell, reproduïble; dos de cada tres nivells en porten (no l'1–2, ni el primer de cada sis ni el de descans).
      Estrenes: trios 3, escales 5, color 8, sortida 11; els dels elements, quan el nivell té l'element.
- [x] El motor anota les jugades del Remigi de cada pas (`ClearStep.melds`, `countMelds`); la resta es compta pel tauler
      d'abans i de després de cada pas (`moveProgress`).
- [x] ★ = objectiu complert; ★★ i ★★★ pels punts, amb l'objectiu de punts al 90 % (`OBJECTIVE_POINTS`). Quantitat:
      taxa mesurada per forma × moviments × corba del grau × `OBJECTIVE_SHARE` (escales i sortides, menys).
- [x] Pantalla: franja amb icona de fitxes i compte, rètol en complir-lo, barra només amb ★★ i ★★★, finestra del nivell,
      ajuda, partida desada i «T'ha faltat: …» al final. Historial (`objectiu`, progrés per acció, `objectiuFet`) i
      analitzador per objectiu. `RULES_VERSION` 2026-12-11.
- [x] Validació amb jugadors automàtics als nivells 3–82 (`docs/REMICRACK.md` › «Objectius dels nivells»): passen com
      els nivells de punts (79–100 %). Pendent: comprovar-ho amb partides reals (historial).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`objectius.test.ts`), `npm run build` i
`e2e/remicrack.spec.ts` («objectius del Remigi»).

### RemiCrack: fluïdesa, comprensió i satisfacció (pista automàtica, estrelles, jugades senzilles, historial) ✅ Feta (2026-12-09)

- [x] Pista automàtica discreta: als 10 s de decisió activa sense jugar, una fitxa d'una jugada fàcil (`easyMove`)
      batega suaument; 6 s després, també la direcció. El temps només corre amb el tauler quiet i a punt, sense res
      obert, amb l'app visible i sense el dit al tauler (que també l'amaga). Es reinicia a cada jugada, no en triar
      fitxes. No gasta pistes ni moviments ni treu estrelles; es desactiva a «Com es juga» › Configuració.
- [x] Estrelles al 100/125/160 % de l'objectiu (abans 100/150/200), centralitzades a `STAR_FACTORS` i
      `starThresholds` (motor, barra, textos, finestra del nivell, pantalla final, calibratge i simulacions). Les
      estrelles guanyades es conserven; l'objectiu no canvia. `RULES_VERSION` a l'historial.
- [x] Jugades classificades (`classifyMoves`: senzilles, especials, dobles). El generador vol 2 jugades senzilles a zones
      diferents a l'inici i després de cada jugada (només peces noves no vistes), amb els límits d'intents i el
      recompte quan no hi arriba (`generatorStats`).
- [x] Previsualització: amb una fitxa triada, en assenyalar una veïna (lliscar a poc a poc, ratolí o prémer-la), les
      fitxes que combinaran directament i «Doble! ×N» amb el multiplicador real (`previewSwap`); l'insígnia «×N» de
      les veïnes, també real. Les cascades no es mostren.
- [x] Dificultat més estable: ★ +0,5, ★★ +0,6, ★★★ +0,7 i, amb el 85 % de victòries recents, +0,15 per la mitjana
      d'estrelles (`TREND_STEP`). Es mantenen l'ajuda després de perdre i les dents de serra.
- [x] Historial local de 50 partides (`historial.ts`, JSON versionat, mai enviat) amb tot el que cal per reconstruir
      cada tauler; descàrrega i esborrat a Configuració › Diagnòstic. Analitzador: `tools/analitza-historial.ts`.
- [x] Validació abans/després amb les mateixes llavors (`docs/REMICRACK.md` › «Historial de partides i validació»).
      Pendent: validar-ho amb partides reals (els robots no representen la dificultat humana).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`remicrack.test.ts`: estrelles, jugades senzilles,
previsualització, pista fàcil, dificultat; `historial.test.ts`), `npm run build` i `e2e/remicrack.spec.ts` («pista
automàtica, previsualització del destí i historial de partides»).

### RemiCrack: objectius més assolibles amb l'1–3 ✅ Feta (2026-12-09)

- [x] L'objectiu va del 50 % al 90 % de la mitjana del jugador a l'atzar (abans, fins al 115 %): amb l'1–3 costava
      arribar a una estrella.
- [x] Els elements que fan pujar els punts, més esmorteïts (relació^0,5; els que els fan baixar, ^0,85): es mesuren al
      quadrat i a les formes estretes ajuden menys (al marc, ni el jugador hàbil arribava a l'objectiu).
- [x] Comprovat als nivells reals (22 nivells entre l'1 i el 40, amb els elements de Nadal): al grau 24 l'atzar passa el
      83 % i l'hàbil el 100 % (★★★: 3 % i 80 %).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i `npm run recalibra`.

### RemiCrack: de l'1 al 3 a totes les formes i peces noves calmades ✅ Feta (2026-12-09)

- [x] Totes les formes van de l'1 al 3 (abans 1–4 les amples i 1–3 les estretes). 288 taulers dels nivells 1–36: a
      l'inici 17,7 jugades (mínim 8) i 2,8 dobles; després de cada moviment, 16,5 i 2,4.
- [x] Peces noves calmades (`refill`, `CALM_TRIES = 1`): una fitxa nova que faria combinació en entrar es torna a
      sortejar una vegada (no les de l'ajuda). Sense això, amb l'1–3 una jugada al quadrat esborrava unes 270 peces i
      l'hàbil feia 1,17 vegades els punts del de l'atzar; ara 1,45 passos per jugada i 2–2,4 vegades.
- [x] Clepsidra: com a molt +2 moviments per jugada (`capHourglass`), i els nous sortejos de `improveFresh` només
      canvien fitxes i daus normals (abans, cada sorteig podia fer entrar una clepsidra).
- [x] Recalibrat (`npm run recalibra`) i corba (`RC_PART=corba`): l'hàbil passa el 90–100 % a tots els graus; el de
      l'atzar, del 92–100 % al 5–10 %.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`remicrack.test.ts`: «cascades i clepsidres amb l’1–3»;
`nivells.test.ts`: rang 3) i `e2e/remicrack.spec.ts` («Fitxes de l’1 al 3»).

**Problemes trobats**
- [2026-12-09] El recalibratge no acabava (aturat als 30 minuts): amb l'1–3 les cascades no s'acabaven i, amb la
  clepsidra, cada jugada en guanyava diverses (fins a +18 moviments en una jugada).
- [2026-12-09] Les peces calmades desfeien l'ajuda discreta (la mitjana del robot ja no pujava amb l'ajuda): les fitxes
  de l'ajuda (`spawnPiece(..., out)`, `out.helped`) es queden com són.
- [2026-12-09] Una prova e2e posava un 4 a la partida desada i, amb l'1–3, es rebutjava.

### RemiCrack: més opcions (menys números i més jugades després de cada moviment) ✅ Feta (2026-12-09)

- [x] Rangs de números: les formes amples, de l'1 al 4 (abans 1–5); les estretes, de l'1 al 3 (abans 1–4).
- [x] Després de cada jugada, com a mínim 7 jugades i 2 dobles (abans 4 i una): es tornen a sortejar fins a 40 vegades
      les peces que acaben d'entrar. Després de cada moviment queden unes 13 jugades (abans 9,1) i el 73–75 % de les
      vegades s'arriba al mínim.
- [x] Recalibrat amb `npm run recalibra` i comprovada la corba (`RC_PART=corba`).
- [x] No es canvien les regles del trio i l'escala (com al rummy): una escala de colors barrejats triplicava les
      jugades i tornava a fer pesar la sort.

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`nivells.test.ts`: rangs 3 i 4) i `e2e/remicrack.spec.ts`
(«Fitxes de l’1 al 4» al quadrat i «de l’1 al 3» al pont).

**Problemes trobats**
- [2026-12-09] El recalibratge va trobar que la clepsidra feia partides gairebé infinites (×14,5 de punts): amb els
  rangs nous s'esborren moltes més peces i cada clepsidra dona 2 moviments. Ara n'hi ha com a molt una al tauler i
  entren al 0,2 % (abans 0,6 %): ×1,7, com abans.
- [2026-12-09] Dues proves depenien dels números calibrats; ara comproven la regla. El workflow de recalibratge passa
  el typecheck i les proves abans de desar res a main.

### RemiCrack: el faristol des del nivell 1 ✅ Feta (2026-12-09)

- [x] `RACK_FROM` 9 → 1: el faristol i tot el que hi va lligat (sortida de 30, on es pot posar fins a sortir, baixades
      sense límit, petit i net des de la 3a partida) a tots els nivells. Era l'únic que començava al nivell 9.
- [x] Les normes del faristol a la finestra del nivell i a l'entrada, només a les dues primeres partides amb faristol
      (com al faristol mateix); si no, sortirien a cada nivell.
- [x] Proves: `hasRack(1)`; e2e, el faristol al nivell 1 i sense normes des de la 3a partida. La prova de les ajudes
      busca el missatge del martell entre els dos `status` (el del faristol hi és sempre); la dels objectius accepta
      «✓» si una cadena llarga el compleix d'una jugada (tauler a l'atzar).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` i `e2e/remicrack.spec.ts`.

### Tretigis: el dit del bàner ✅ Feta (2026-12-09)

- [x] A la graella en miniatura del bàner de l'inici, un dit translúcid amb la vora blanca arrossega el 5 negre
      que acaba de caure i l'intercanvia amb el 2 de sota per fer el trio, perquè es vegi que les fitxes es poden moure
      (`.tretigis-mini-dit`, bucle de 6 s; quiet amb «reduir el moviment»).

**Criteris d'acceptació**: `npm run typecheck` i `e2e/tretigis.spec.ts`.

### Tretigis: controls al centre de la part de baix a la tauleta ✅ Feta (2026-12-09)

- [x] A la tauleta (`pointer: coarse` i més de 40rem), la graella va al centre de la pantalla, amb el marcador a la
      dreta i una columna buida de contrapès a l'esquerra. Els botons ◀ ▼ ▶ són fixos exactament al centre de la part
      de baix. La casella reserva lloc per al marcador a tots dos costats (`100vw − 19rem − 14px`); si no, a l'iPad
      Pro 11 la pàgina sobresortia 13 px i el centre es desplaçava.

**Criteris d'acceptació**: `e2e/tretigis.spec.ts`; captures a l'iPad (vertical i horitzontal) i l'iPad Pro 11, amb
el centre dels botons igual al de la pantalla.

### RemiCrack: capítols de 15 nivells amb la història del Remi, corba del sol i elements de gener ✅ Feta (2026-12-09)

- [x] **Capítols de 15 nivells** (tres dies; `remicrack/capitols.ts`, `CHAPTER_LENGTH`): els 10 primers fan la història
      del Remi (`STORY`: «La capsa del Remi», «La riera dels comodins»… «La gran partida del Remigi»), cadascun amb
      terra, tema de fons i un joc de decoracions propi al camí (`KITS` a `cami.ts`: capses, comodins, escales, trios,
      daus, rais de fitxes, faristols, llufes, estels, corones i tortells). El rètol del capítol al camí en diu el nom
      i la història, i es posa al costat on hi ha lloc. Del capítol 11 en endavant, **mode automàtic** sense fi: un
      catàleg de 100 títols en voltes remenades, sense repetir la terra de dos capítols seguits, i decoracions a
      l'atzar en un 40 %. Terra nova: la vinya.
- [x] **Corba del sol** a dalt del camí (`RemiCrackSol.tsx`, `remicrack/sol.ts`): el sol on és a aquella hora entre la
      sortida i la posta de cada dia de l'any; de nit, la lluna. La llum del camí (i els fanals, de nit) segueix el
      sol (`lightHours`).
- [x] **Gener** (tot el mes): la **llufa dels Innocents** (comuna, en lloc dels daus, dels quatre colors; quan
      s'esborra penja les fitxes del seu color de la fila i la columna, +75 cada una, en cadena, amb llufes que volen
      cap a cada fitxa) i el **tortell de Reis** (com l'estrella: esclata tot el tauler i, després, hi deixa tres
      comodins, els tres Reis). Dibuix, so i presentació propis.
- [x] **Calendari de temporades** (`SEASON_CALENDAR` a `elements.ts`): per mes, l'element gran i el comú; tornen cada
      any (Nadal tot el desembre, i ja no l'1 de gener). Una partida desada es queda amb els elements de la seva
      temporada (`seasonOfPieces`).
- [x] Documentat a `docs/REMICRACK.md` («Capítols i història del Remi», «Calendari de temporades», «Gener», el camí).

**Criteris d'acceptació**: `npm run typecheck`, `npm test` (`capitols.test.ts`, `cami.test.ts`, `fons.test.ts`,
`sol.test.ts`, `gener.test.ts`, `nadal.test.ts`, `hivern.test.ts`) i `e2e/remicrack.spec.ts` («presentació: al gener,
la llufa dels Innocents i el tortell de Reis…», el camí, el mode lleuger fins al 46 i els nivells per dia).

**Problemes trobats**
- [2026-12-09] Amb la corba del sol a la capçalera, al mòbil el logo baixava de línia (la capçalera era flex amb
  `wrap`): ara és una graella de dues columnes amb la corba a sota.
- [2026-12-09] Els factors de l'objectiu de la llufa i el tortell encara no estan mesurats: fan servir els del bessó
  (bombeta i estrella) fins que el recalibratge automàtic els inclogui (ja els recorre tots).

### RemiCrack: el mes de gener (formes, clima, elements del mes, festes, capítols 11–20, melodies) i l'agent del dia 9 ✅ Feta (2026-12-10)

- [x] **Dues formes noves** a l'aleatori des del 2027-01-01: la corona i la campana (`SHAPE_RELEASES`,
      `generatorVersionAt`, `GENERATOR_VERSION = 4`). Els nivells 1–18, la v3 i les partides desades no canvien.
- [x] **Clima del mes** (`WEATHER_CALENDAR`, `weatherOf`): desembre i gener, neu i glaç.
- [x] **Dos elements nous del mes** (`MONTHLY_ELEMENTS`, `withMonthly`): el **ninot de neu** (obstacle que cada 3
      moviments tapa de neu una fitxa de prop; es fon amb dos cops) i la **pala de neu** (ajuda: un cop a tots els
      obstacles de la fila i la columna, +40). Al gener, un a cada nivell des del 4; després, a l'aleatori (≈ 1 de
      cada 3 nivells). Dibuix, so, desat, presentació i proves.
- [x] **Festes del dia** (`remicrack/festes.ts`, fins al 10 de febrer i cada any; les mòbils des de Pasqua): el primer
      nivell nou que es juga aquell dia porta una fitxa de festa (medalló daurat amb el dibuix de la festa, efecte propi,
      +300) i el nom de la festa a la finestra del nivell i a la partida; si aquell dia no es juga, no es guarda.
- [x] **Capítols 11–20** (el viatge d'hivern del Remi) amb quatre terres noves al camí (Pirineu nevat, volcans amb
      lava que brilla de nit, mar amb illetes i fars, delta amb arrossars i flamencs) i sis decoracions noves. Alguns
      títols del mode automàtic (que ara comença al 21) passen a les terres noves.
- [x] **Melodies de piano per a cada títol de capítol** (`remicrack/melodies.ts`): 20 escrites a mà per a la història
      i una generada (reproduïble) per a cada títol del mode automàtic. El piano de `nadala.ts` ara toca qualsevol
      cançó (vals, passeig o arpegi). Sona tot l'any (botó «Música»); al camí, al desembre, la nadala.
- [x] **Guia de l'agent del dia 9** (`docs/REMICRACK-MES.md`): què ha de crear cada mes (formes, clima, temporada,
      elements del mes, festes, 10 capítols amb terres, decoracions i melodies), on, amb quins paràmetres, les proves,
      les captures i la fusió.
- [x] Documentat a `docs/REMICRACK.md` («Nivells i formes», elements, «El clima del mes», «Elements nous de cada mes»,
      «Festes del dia», capítols 11–20, «Melodies dels capítols», codi).

**Criteris d'acceptació**: `npx tsc --noEmit -p .`, `npx vitest run` (`mes.test.ts`, `melodies.test.ts`,
`nivells.test.ts`, `capitols.test.ts`, `cami.test.ts`) i `e2e/remicrack.spec.ts` (gener amb la melodia del capítol,
Nadal amb la nadala al camí, «festes: el dia de Sant Antoni…»); captures dels mapes 11–20 i d'un nivell de festa.

**Problemes trobats**
- [2026-12-10] Al gener, el nivell 1 (el tutorial) rebia la pala de neu: els elements del mes surten des del nivell 4
  (`MONTHLY_FROM_LEVEL`).
- [2026-12-10] Al mar, les decoracions de muntanya (tendes, estanys) quedaven damunt de l'aigua: els capítols de mar
  porten objectes de mar i d'illes.
- [2026-12-10] El ninot i la pala encara no tenen factor de l'objectiu mesurat (fan servir 1) fins al proper
  recalibratge automàtic; les formes noves, `NEW_FAMILY_FACTOR`.

### RemiCrack: el que faltava (clima de tot l'any, febrer, festes de tot l'any, volum, progressió de terres) i l'agent autònom ✅ Feta (2026-12-10)

- [x] **Clima de tot l'any** (`WEATHER_CALENDAR`, 12 mesos): quatre cobertes noves (`COVER_HP`): **bassal**, **boira**,
      **fulles** (1 cop) i **sorra** (2 cops, s'esquerda), amb dibuix, so, desat i proves. `withCover` fa servir el
      clima del mes (el primer al nivell 2 i cada 5; el segon al 5 i cada 5).
- [x] **Temporada del febrer**: el **confeti de Carnestoltes** (comú: fa de qualsevol número del seu color i, en
      esborrar-se, s'emporta les del seu color de les dues diagonals, +75 cada una) i el **cor de Sant Valentí** (gran:
      esclata el tauler i hi deixa dues fitxes ×2). `febrer.test.ts`.
- [x] **Festes de tot l'any** (34): de Santa Eulàlia a Sant Andreu, amb Rams, Pasqua, Dilluns de Pasqua i Corpus
      (mòbils). Dibuix propi per a cada una. Si una mòbil cau el dia d'una fixa, passa la fixa.
- [x] **Volum de la música** a «Com es juga» (0–100, per defecte 60, `remigi:remicrack:volum`). `volum.test.ts`.
- [x] **Progressió lògica de terres** (`LAND_NEIGHBOURS`, `nextLand`, `STORY_JUMPS`): la història passa sempre a
      una terra veïna o fa un salt explicat al conte; el mode automàtic tria una terra veïna sempre que pot (94 %).
      `progressio.test.ts`.
- [x] **Guia del dia 9** (`docs/REMICRACK-MES.md`): «Criteris de disseny» (creatiu, visualment coherent i addictiu;
      progressió lògica entre terrenys; el fil de la història) i «Si ets l'agent programat».
- [x] **Tasca programada** cada dia 9 (10:38, hora de Barcelona): un agent nou crea el mes següent seguint la guia,
      fa les proves, el PR i la fusió.
- [x] Documentat a `docs/REMICRACK.md` (elements, febrer, clima, festes, progressió, volum).

**Criteris d'acceptació**: `npx tsc --noEmit -p .`, `npx vitest run` i `e2e/remicrack.spec.ts`.

**Problemes trobats**
- [2026-12-10] Les proves que donaven per fet que el febrer no tenia temporada i que el maig feia neu han canviat
  (`gener.test.ts`, `nadal.test.ts`, `hivern.test.ts`).
- [2026-12-10] Les festes mòbils poden caure el dia d'una de data fixa (Cendra i Sant Valentí el 2029; Corpus i Sant
  Joan el 2038): passa la fixa i la prova ho té en compte.
- [2026-12-10] Canviar l'ordre del mode automàtic (terres veïnes) canvia els títols dels capítols 21 i següents; encara
  no hi ha arribat ningú i la història s'allarga cada mes.

### RemiCrack: escenes dels capítols fetes a mà i publicació a eltauler.cat ✅ Feta (2026-12-10)

- [x] **Escenes fetes a mà** (`remicrack/escenes.ts`, `SCENES`): els capítols 11–20 tenen una composició pròpia
      (relleu que travessa el capítol, una idea central gran a la franja del mòbil, detalls del conte i llums de nit),
      pintada damunt del terra de la seva terra. Els objectes a l'atzar baixen al 12–25 % i no entren als llocs
      dibuixats. `chapterMap` les integra (`pathXAt`, `SceneKit`).
- [x] `escenes.test.ts`: cada capítol de la història des de l'11 té escena i cap lloc dibuixat tapa cap nivell.
- [x] **Publicació a eltauler.cat**: el domini es publica des de `segueix/eltauler` (`desplega-web.yml`); s'ha activat
      després de la fusió del PR #179 (ara hi ha Remigi 58cd76f) i la tasca programada del dia 9 també l'activa.
- [x] Guia del dia 9 (`docs/REMICRACK-MES.md`): «Escenes fetes a mà» (dibuix autèntic per capítol, no plantilles) i
      el pas de publicar a eltauler.cat. Documentat a `docs/REMICRACK.md`.

**Criteris d'acceptació**: `npx tsc --noEmit -p .`, `npx vitest run`, `e2e/remicrack.spec.ts`; captures dels mapes
11–20 sencers, de la franja del mòbil i de nit.

**Problemes trobats**
- [2026-12-10] Amb la densitat d'objectes de sempre, les escenes quedaven tapades a la franja del mòbil: les escenes
  en demanen pocs (`props`).
- [2026-12-10] Al Pirineu, els cims blancs sobre la neu no es veien: contorn i obaga més marcats.

### RemiCrack: la corba del sol sense pestanya i l'impuls per a les ★★★ ✅ Feta (2026-12-10)

- [x] **Corba del sol i la lluna** (`styles.css`, `.rc-sol`): sense fons ni vores, directament sobre el paisatge, amb
      una ombra suau; queda per sota (`z-index`) dels botons i l'inventari de la capçalera.
- [x] **Impuls d'un nou intent** (`remicrack/impuls.ts`): sense ★★★, el proper intent del nivell porta cadenes que
      valen més (+10–30 % segons la distància a ★★★) i, des del 2n, comodins de regal (1–3). Motor: `Spawn.chainBoost`
      (només els passos de cadena) i `giftJokers`. Pantalla: finestra del nivell, entrada, partida desada
      (`chainBoost`), historial (`impuls`); `resetAll` l'esborra.
- [x] Mesurat amb els robots (`gameReport(..., boost)`): cadenes +20 % ≈ +8–12 % de punts, 2 comodins ≈ +7–14 %, tots
      dos ≈ +20–22 %. Taula a `docs/REMICRACK.md` (Dificultat adaptativa).
- [x] Proves: `impuls.test.ts` i `remicrack.test.ts` (l'impuls de cadenes només toca els passos de cadena).

**Criteris d'acceptació**: `npx tsc --noEmit -p .`, `npx vitest run`, `e2e/remicrack.spec.ts`; captures de la corba
(mòbil, tauleta, ordinador; de dia i de nit) i de la finestra del nivell amb impuls.

**Problemes trobats**
- [2026-12-10] Amb la pestanya fora i el marge de sempre, al mòbil la corba tocava l'inventari: marge més petit.
- [2026-12-10] Des del mapa, la finestra del nivell salta la targeta d'entrada: l'impuls es mostra a totes dues.

### Tretigis: botons just a sota del tauler a la tauleta ✅ Feta (2026-12-10)

- [x] A la tauleta, els botons ◀ ▼ ▶ deixen de ser fixos a la part de baix: van just a sota de la graella (centrats amb
      ella) i el bloc graella + botons es centra a l'alçada sota la capçalera (`.tretigis` en columna, `.tretigis-joc`
      amb `align-content: center`). Substitueix «controls al centre de la part de baix» del 2026-12-09.
- [x] `e2e/tretigis.spec.ts`: a 810×1080 tàctil, els botons són a menys de 40 px del tauler, centrats amb ell, i sense
      franja buida gran a sota.

**Criteris d'acceptació**: `e2e/tretigis.spec.ts`; captures a l'iPad (vertical i horitzontal) i l'iPad Pro 11.

### RemiCrack: l'ajuda «Cadenes potenciades» (i el regal del 1r intent sense ★★★) ✅ Feta (2026-12-10)

- [x] **Ajuda nova** `cadenes` (`HELP_IDS`, `desat.ts`): durant 4 jugades (`CHAIN_HELP_MOVES`) els passos de cadena valen
      el doble (`CHAIN_HELP_BOOST` → `Spawn.chainBoost`). Botó taronja a la barra (ara sis en una fila), «×2 · N» mentre és
      activa, partida desada (`chainCharge`), historial (`tipus: 'cadenes'`), regles, finestra del nivell, inventari del
      mapa, premis i cofres. Al compte, els desats d'abans en tenen les 2 de sortida.
- [x] **Impuls**: el 1r intent nou sense ★★★ ja no fa valer més les cadenes de manera automàtica: regala una
      «Cadenes potenciades» (un sol cop per nivell, en començar la partida: `takeChainGift`). Des del 2n, els comodins.
- [x] Mesurat amb els robots (`gameReport(..., { chainBoost: 1, boostMoves: 4 })`): +12 % (atzar) / +7 % (hàbil) amb el
      moment a l'atzar. Taula a `docs/REMICRACK.md`.
- [x] Proves: `impuls.test.ts`, `remicrack.test.ts` (×2 només als passos de cadena), `nuvol.test.ts` (desat d'abans),
      `premis.test.ts`, `cofres.test.ts`.

**Criteris d'acceptació**: `npx tsc --noEmit -p .`, `npx vitest run`, `e2e/remicrack.spec.ts`; captures de la barra a
360, 390, 820 i 1280 px, de la finestra del nivell i de l'ajuda activa.

### RemiCrack: nivells molt difícils amb més números ✅ Feta (2026-12-10)

- [x] **Un cada 30 nivells a partir del 29** (un de cada cinc nivells difícils): `veryHardNumbers(level)` a `nivells.ts`
      dona 4, 5 o 6 per torns (29: 1–4, 59: 1–5, 89: 1–6, 119: 1–4…) i `levelLayout` posa aquests `numbers`. Si tocava
      una forma estreta (`NARROW_FAMILIES`), en fa servir una d'ampla que no tinguin els nivells del costat.
- [x] **Objectiu**: `levelParams(..., numbers)` multiplica per `numbersFactor(numbers)` (`calibrat.ts`, mesurat pel
      recalibratge: mesures `nombres|n|forma|jugador`), a més del ×1,1 del nivell difícil.
- [x] **Rètol** «Nivell molt difícil · fitxes de l’1 al N» amb dues flames, vermell fosc i batec suau (sense animació
      amb moviment reduït), a l'entrada i a la finestra del nivell.
- [x] Proves (`nivells.test.ts`): quins nivells són molt difícils, cap forma estreta ni repetida amb els veïns,
      objectiu més baix com més números, fitxes i daus de l'1 al 6 i jugades al tauler.

**Criteris d'acceptació**: `npx tsc --noEmit -p .`, `npx vitest run`, `e2e/remicrack.spec.ts`, `npm run recalibra`;
captures de l'entrada i de la finestra dels nivells 29, 59 i 89.

### RemiCrack: Supercrack un de cada cinc nivells, i les ajudes del mapa s'expliquen ✅ Feta (2026-12-10)

- [x] **Supercrack** (`isSupercrack`, `SUPERCRACK`): un de cada cinc nivells des del 15 (15, 20, 25…). Els números, a
      l'atzar per nivell (`seededRng(…, 300)`) segons la mida del tauler (`boardSizeOf`, `SIZE_MAX_NUMBERS`): petit 1–4,
      mitjà 1–4 o 1–5, gran 1–4 a 1–6. Ja no es canvia la forma (es treu `NARROW_FAMILIES`).
- [x] **Objectiu**: `numbersFactor(numbers, family)` per mida i números (`calibrat.ts`: `petit4`, `mitja4`, `mitja5`,
      `gran4`, `gran5`, `gran6`); el recalibratge mesura tres formes petites, dues de mitjanes i dues de grans.
      `rhythmOf(level, numbers)`: un Supercrack no és mai de descans.
- [x] **Camí**: halo vermell i pastilla «⚡ 1–5» a sota del nivell (`.rc-node-super`, `data-super`); a l'etiqueta
      accessible, «Supercrack: fitxes de l’1 al 5». Finestra i entrada: «Nivell Supercrack · fitxes de l’1 al N».
- [x] **Ajudes del mapa**: en tocar-ne una (barra de dalt al mòbil, columna de l'esquerra a la tauleta i l'ordinador),
      s'obre un requadre (`RemiCrackAjudaInfo`, `HELP_GUIDE`): què fa, com es fa servir, com se'n guanyen i quantes en tens.
- [x] Proves: `nivells.test.ts` (quins nivells, rang per mida, sempre el mateix, mai de descans, objectiu, taulers jugables
      dels nivells 15–315 sense caure a la reserva), `e2e/remicrack.spec.ts` (requadre de l'ajuda i marca del camí).

**Criteris d'acceptació**: `npx tsc --noEmit -p .`, `npx vitest run`, `e2e/remicrack.spec.ts`, `npm run recalibra`;
captures del camí, del requadre de l'ajuda (mòbil, tauleta, ordinador) i de la finestra d'un Supercrack.

### RemiCrack: ajudes del mapa al mòbil, rodones i en fila ✅ Feta (2026-12-10)

- [x] Al mòbil dret, les ajudes surten del quadre (`.rc-mapa-inventari`, ara «Progrés acumulat», només estrelles i rècord)
      i són cercles de colors en fila (`.rc-mapa-cap .rc-mapa-ajudes`, fila 2 de la capçalera; la corba del sol passa a
      la 3a), més grans i separats, sense caixa, amb el nombre en una medalla. A la tauleta i l'ordinador no surten
      (hi ha la columna de l'esquerra).

**Criteris d'acceptació**: `npx tsc --noEmit -p .`, `e2e/remicrack.spec.ts`; captures a 360, 390 i 430 px.

### RemiCrack: els dos daus, un tauler a l'atzar quan s'acaben els nivells ✅ Feta (2026-12-10)

- [x] **Botó dels dos daus** al peu del camí, al costat del botó de jugar (`.rc-mapa-daus`, `DausIcon`): gris i
      desactivat mentre queden nivells oberts; lila i amb batec quan s'han fet tots («Torna demà»).
- [x] **Tauler a l'atzar** (`randomBoardLevel`, `RANDOM_BOARD_SPAN` = 45, `RANDOM_BOARD`): un dels últims nivells
      superats amb un tauler nou. `State.free` / `SavedGame.free`: no compta per al camí, ni estrelles, ni ajudes, ni
      ratxa, ni impuls, ni festa. Finestra i títol «Tauler a l’atzar · forma». En acabar, «Camí» i «Un altre tauler».
      A l'historial, `atzar: true`. Es reprèn amb els daus si es deixa a mitges.
- [x] **Tasca mensual**: els nivells difícils, els Supercrack i els taulers a l'atzar són automàtics i independents
      de la planificació. La guia (`docs/REMICRACK-MES.md`, «Nivells difícils, Supercrack i taulers a l'atzar») i la
      tasca programada del dia 9 diuen què ha de vigilar l'agent: la mida de les formes noves (fins a quin número
      porten als Supercrack), elements i festes que funcionin amb fitxes fins al 6, i la prova dels taulers Supercrack.
      S'ha corregit la guia: totes les formes són `numbers: 3`.
- [x] Proves: `nivells.test.ts` (`randomBoardLevel`), `e2e/remicrack.spec.ts` (daus en gris i actius, finestra, títol,
      el camí no canvia, es reprèn).

**Criteris d'acceptació**: `npx tsc --noEmit -p .`, `npx vitest run`, `e2e/remicrack.spec.ts`; captures del peu (mòbil i
ordinador) i de la finestra del tauler a l'atzar.

### RemiCrack: la tasca mensual, un sistema orgànic que millora a cada execució ✅ Feta (2026-12-10)

- [x] `docs/REMICRACK-MES.md`, secció nova «Un sistema orgànic: cada execució, una mica millor»: millors opcions que el
      mes passat, mapa amb menys elements però més detall, una app que sembli viva i que vagi millorant, i arreglar el
      que sigui petit i segur o apuntar-ho.
- [x] «Registre de millores» al final de la guia (Millorat, Après, Pendent; la més nova a dalt), amb l'entrada de
      partida del 2026-12-10. Els passos de l'agent programat comencen pel registre i acaben afegint-hi una entrada.
- [x] La tasca programada del dia 9 diu el mateix: començar fent les tasques pendents del registre, i acabar documentant
      les millores i els aprenentatges perquè les aprofiti l'execució següent.

- [x] Efectes visuals i sonors: a cada execució, millorar i modernitzar almenys un efecte visual i un de sonor (més
      polits, més fluids, coherents i lleugers), amb captures d'abans i després i l'entrada al registre. Ho diuen la guia
      («Un sistema orgànic») i la tasca programada (pas 5); el registre de partida en porta una tasca pendent.

**Criteris d'acceptació**: la guia i la tasca programada ho diuen; el registre té l'entrada de partida.

### RemiCrack: premi dels taulers a l'atzar, àlbum de postals, càrrega ràpida i pantalla partida ✅ Feta (2026-12-10)

- [x] **Premi dels taulers a l'atzar**: una ajuda cada 3 guanyats el mateix dia, com a molt 2 al dia
      (`RANDOM_REWARD_EVERY`, `RANDOM_REWARDS_PER_DAY`, `readRandomDay`, `recordRandomWin` a `desat.ts`; clau
      `remigi:remicrack:atzar`, que també esborra `resetAll`). El final diu quants en falten; la finestra ho explica.
- [x] **Àlbum de postals** (`screens/RemiCrackAlbum.tsx`): una postal per capítol acabat amb el seu paisatge, el nom i
      les estrelles; la postal del capítol en curs, per fer; la postal gran amb el conte. Icona a la capçalera (mòbil) i
      botó a «El teu camí» (tauleta i ordinador); avís «Postal nova!» en acabar un capítol.
- [x] **Càrrega ràpida**: `RemiCrackScreen` amb `React.lazy` i `Suspense` a `App.tsx`, i `prefetchRemiCrack` quan el
      navegador està lliure (perquè el service worker el desi). Els estils del joc passen a `screens/RemiCrack.css`
      (al tros a part); a `styles.css` queden el bàner, el logotip i els colors de les fitxes. JS inicial 1.029 → 839 kB,
      CSS 248 → 141 kB. Comprovat amb els estils calculats de totes les pantalles, abans i després: cap diferència.
- [x] **Pantalla partida**: `RemiCrackScreen.tsx` (2.633 → ~2.000 línies) es divideix en `remicrack/partida.ts` (lògica
      sense dibuix), `RemiCrackPanells.tsx` (panells petits) i `RemiCrackFinal.tsx` (el final).
- [x] Proves: `atzar.test.ts`; `e2e/remicrack.spec.ts` (l'àlbum, i el text nou de la finestra del tauler a l'atzar).

**Criteris d'acceptació**: `npx tsc --noEmit -p .`, `npx vitest run`, `e2e/remicrack.spec.ts`,
`e2e/remicrack-app.spec.ts`, `npx vite build`; captures de l'àlbum (mòbil i ordinador).


## 2026-12-11 · Mapes de RemiCrack

- [x] Camí de fitxes i escenes dels capítols 1–10.
- [x] Guia visual a docs/mapes/README.md, referències i instruccions mensuals a CLAUDE.md i docs/REMICRACK-MES.md.
- [x] Comprovats els tipus del mapa, la galeria i les proves de continuïtat, espai i varietat. Els renders SVG fan servir marcadors simplificats.
- [ ] Comprovar la interfície completa al navegador.

## 2026-12-12 · RemiCrack: fitxes del Remigi al camí i aigua integrada

- [x] El camí és de fitxes del Remigi a l'atzar reproduïble (`remigiPath`, `pathTile` a `cami.ts`): fons del color de la fitxa i número de l'1 al 13 en blanc; el tram pendent, les mateixes fitxes en gris.
- [x] La riera i els gorgs del capítol 2 i el rierol i els estanys del 12 es pinten capa a capa (`waters` a `escenes.ts`): sense tall a les unions.
- [x] L'oasi del capítol 5 és una bassa enfonsada (`basin`); els llacs i estanys de l'atzar (`conca`) tenen una aurèola humida, i els illots (`terrace`) un faldó que els fon amb el terra.
- [x] `npm run typecheck`, `npm test` (785 proves) i les proves del mapa en verd. E2E de RemiCrack: 69 de 70 al primer intent; la del tauler 8×8 amb daus (escriptori) va fallar un cop i ha passat 6 de 6 en repetir-la (intermitent, no és del mapa). Cal apuntar el navegador a `/opt/pw-browsers/chromium` en aquest entorn.
- [x] Revisat a l'app en 360, 768 i 1.200 px sense errors. Abans i després a `docs/mapes/2026-12-12-{abans,nou}.jpg`.
- [ ] Pendent: revisar el mode lleuger i el moviment reduït a l'app, i el tram de dia amb progrés avançat a l'app (només s'ha vist a la galeria).

## 2026-12-12 · RemiCrack: ratlles a les fitxes 4, 5 i 6

- [x] Prova de 12 variants (4 tons × 3 gruixos); l'usuari tria la C3: ratlles gruixudes del mateix color, més clar.
- [x] El 4 porta 2 ratlles, el 5 en porta 3 i el 6 en porta 4, en diagonal de dalt a la dreta cap a baix a l'esquerra, per sota del número (`RemiCrackRatlles.tsx`, `--rc-ratlla` a `styles.css`). Al tauler (`PieceView`) i al bàner de l'inici; el comodí, la tapada i les especials amb dibuix propi no en porten.
- [x] Prova `RemiCrackRatlles.test.ts`; `npm run typecheck` i `npm test` en verd; revisat el bàner al navegador.

## 2026-12-12 · RemiCrack · Textures i volum del tauler

- [x] Full WebP de 4 × 4 materials compartit pel tauler i les mostres. Gel transparent, baules d’acer i marques de desgast segons els cops pendents.
- [x] TypeScript dels mòduls revisats, empaquetatge CSS, 163 proves de RemiCrack superades i 7 omeses. 176 proves del nucli superades.
- [ ] Pendent de revisió visual en partida al mòbil. L’entorn de proves parcial no disposa d’un navegador operatiu.
- [x] Capes de les caselles i les fitxes. Baules amb anella central i teranyina amb rosada i transparència al centre, revisades sobre una xifra de mostra. Relleu de la neu, el fang, la vora daurada, el mirall, la cinta, la font i el portal.

## 2026-12-12 · RemiCrack · Dibuix vectorial amb volum

- [x] Substituït el full fotogràfic per 16 dibuixos propis a remicrack-relleu.svg. Per a futures peces, mantén l’estil il·lustrat amb llum a dalt a l’esquerra i ombres suaus, sense fotografies.
- [x] Relleu suau de les caselles jugables, les fitxes i els daus. Es mantenen colors, ratlles, xifres i espais buits.
- [x] Revisat el full SVG renderitzat, els retalls a cinc mides, el paquet CSS i els tipus dels mòduls afectats. 163 proves superades i 7 omeses.
- [ ] Pendent de comprovació visual dins d’una partida en mòbil.

## 2026-12-12 · RemiCrack · Orientació de les ratlles

- [x] Opció central de la comparativa. Dues diagonals ascendents al 4, tres horitzontals al 5 i quatre diagonals descendents al 6. Es conserva el gruix i només gira el grup de ratlles.
- [x] Sis proves de RemiCrackRatlles superades, incloses les tres orientacions.

## 2026-12-12 · Efectes de partida de RemiCrack ✅

- [x] Raigs, fragments per material, impactes sense retirada, esclats de temporada, moviments i puntuació. Sense partícules en mode lleuger o amb moviment reduït.
- [x] Mescla d'efectes, agrupació d'impactes i sincronització de l'estrella, sense canvis a la música.
- [x] Typecheck i build correctes. 972 proves superades i 7 omeses. Proves de partida, mode lleuger i Nadal en Chromium amb perfils d'escriptori i mòbil. Verificat el dibuix de partícules en els dos perfils i la síntesi dels 52 sons d'elements.

Problemes trobats

- [2026-12-12] El confeti es representava com una bombeta. Ara segueix les diagonals del motor i sona en arribar el torn de l'esclat.

## 2026-12-12 · Calendari de les actualitzacions

- [x] `docs/CALENDARI-ACTUALITZACIONS.md`: les 25 execucions de la tasca programada entre el 24 de desembre de 2026 i el 24 de desembre de 2027 (dies 9 i 24, a les 10:38 hora de Barcelona), amb el mes i la quinzena que prepara cadascuna i l’objectiu de capítols.
- [x] Afegida a `docs/REMICRACK-MES.md` la secció «El calendari: cada 15 dies», que la tasca programada cita i encara no existia. La secció de l’agent ara diu «dies 9 i 24».

## 2026-12-12 · RemiCrack: el mapa al dia per a tothom

- [x] Opció 2: al mapa del joc, tots els capítols porten les peces del rebost fins al mes d'avui (`chapterMap(c, christmas, mes)`, `pecesDelCapitol(…, mes)`, `mesDeLaData`), i les que estrena el mes surten més sovint (`NEW_SHARE` = 0,25). Cap capítol no en mostra d'un mes que no ha començat. L'àlbum de postals conserva el mapa del mes del capítol.
- [x] Proves noves a `mapa-varietat.test.ts` (els capítols 1–3 porten novetats del mes; cap peça d'un mes futur; l'àlbum no canvia). `npm run typecheck` i `npm test` (799) en verd.
- [x] Opció 1 (capítol de la quinzena obert per a tothom): maqueta amb tres propostes d'entrada (`docs/mapes/2026-12-12-capitol-del-mes-prova.png`).
- [x] Opció 1, proposta B (triada per l'usuari): un corriol surt del camí cap a un portal amb el paisatge del capítol de la quinzena (`quinzena.ts`, `RemiCrackMapa.tsx`). Es juga com 15 taulers a l'atzar a la mida del jugador, amb el fons i l'escena del capítol, sense comptar per al camí; el progrés es desa (`remigi:remicrack:quinzena-fets`) i la partida a mitges es reprèn. El portal busca un lloc lliure de nivells i d'elements nous.
- [x] **Desactivat** fins que s'activi: `QUINZENA_ACTIVA = false` a `quinzena.ts`. Per provar-lo en un navegador: `localStorage['remigi:remicrack:quinzena'] = 'on'`. Prova `quinzena.test.ts`; `npm test` (802) i e2e de RemiCrack (70) en verd. Captura: `docs/mapes/2026-12-12-portal-quinzena.png`.
- [x] Al mòbil (amplada < 480 px) el portal és petit, amb un anell dins que marca els taulers fets (`n/15` o «Nou»); en tocar-lo es desplega un panell amb el rètol, què s'hi guanya i el botó «Juga ▸ / Continua ▸». Arreglat que la regla global `button:active` treia el `translate(-50%, -50%)` i el botó fugia del dit (com ja passava amb `.rc-node`). Captura: `docs/mapes/2026-12-12-portal-quinzena-mobil.jpg`.
- [x] Premi en acabar els 15 taulers (`premiDelCapitol`, `claimQuinzena` a `quinzena.ts`): una ajuda de cada tipus, i es desbloquegen les formes de tauler i les fitxes especials del mes del capítol (`remigi:remicrack:quinzena-premis`). A partir d'aleshores, a les partides lliures noves (`newGame` amb `free`), cada forma desbloquejada pot substituir la del tauler (p = 0,5, `withFamily` a `nivells.ts`) i s'hi pot afegir una fitxa especial desbloquejada (p = 0,5). La pantalla final ho mostra («Forma nova», «Fitxa especial»). `resetAll` també esborra els premis.
- [x] `quinzena.test.ts` (5), `npm run typecheck` i `npm test` (804) en verd; e2e 317 en verd i 2 d'intermitents fora de RemiCrack (actualització i Tretigis al mòbil, 20/20 en repetir-les); prova de navegador del portal en mòbil (nivell 1 i 6) i escriptori sense errors.
- [ ] Abans d'activar-lo: provar a mà el flux complet fins al tauler 15 en un mòbil real.

## 2026-12-12 · Lectura de les fitxes de RemiCrack ✅
- [x] Xifres un 8% més grans al tauler, més contrast, símbols més visibles i reflexos reduïts.
- [x] Durant la pressió, destaquen els números iguals i els consecutius del mateix color. Sense descobrir fitxes tapades ni indicar moviments. Cap canvi al motor.
- [x] Typecheck i compilació correctes, 972 proves superades i 7 omeses, 6 comprovacions de navegador en mòbil i escriptori.

## 2026-12-12 · Resposta de l’intercanvi a RemiCrack ✅
- [x] Inici del moviment abans de resoldre les cascades, llindar de 12 px i ressaltat només després de 140 ms. Intercanvi de 200 ms, parpelleig de 500 ms i 1 s en cadena. Sons de dau ajustats.
- [x] Tipus i compilació correctes, 980 proves superades i 7 omeses, 10 comprovacions de navegador amb perfils mòbil i escriptori.

## 2026-12-12 · Publicació ràpida i recalibratge diari del RemiCrack

- [x] Les fusions a `main` publiquen de seguida amb els valors calibrats que hi ha (`pla-publicacio.sh mai`): unes 2–3 min en lloc de ~18.
- [x] `desplega.yml` s'executa també cada dia a les 02:23 UTC (03:23 a Barcelona a l'hivern, 04:23 a l'estiu). Recalibra només si el motor ha canviat des de la darrera calibració publicada (`ultima_calibracio`: execució amb el pas «Recalibra el RemiCrack» i el job «Publica» correctes), desa els valors a `main` i torna a publicar. Si no ha canviat, no instal·la ni publica res.
- [x] A mà: `desplega.yml` amb `recalibra` marcat força el recalibratge; sense marcar, recalibra si cal. `recalibra-remicrack.yml` continua sent la drecera.
- [x] `tools/pla-publicacio.test.sh` amb els casos nous (mode `mai`, només compta una calibració publicada) i `ultima_calibracio` comprovada amb l'API real (torna `50c9082`).
- [ ] Comprovar la primera execució diària (13 de desembre de 2026, 02:23 UTC).

Problemes trobats

- [2026-12-12] Una execució que recalibra però queda superada per una fusió posterior no desa els valors ni publica (p. ex. la del #202): per això la referència és la darrera calibració publicada, no la darrera execució correcta.

## 2026-12-12 · Ritme i consum visual de RemiCrack ✅
- [x] Efectes un 15% més llargs, intercanvi de 200 ms intacte i moviment reduït conservat. Menys filtres, reflexos i partícules en cascades grans.
- [x] Tipus i compilació correctes, 980 proves superades i 7 omeses, 8 proves de navegador. Prova aïllada de 64 caselles simultànies i estrella a dues mides.

## 2026-12-13 · Sincronització de RemiCrack entre aparells ✅
- [x] La regla de `remicrack/{uid}` no acceptava `helps.cadenes` (ajuda afegida a `b93dc07`) i Firestore rebutjava totes les pujades: el nivell i les ajudes no passaven d'un aparell a l'altre. `firestore.rules` ara l'admet (0–9).
- [x] `submitRemiCrack`: si la consola encara té la regla antiga (`permission-denied`), torna a pujar el document sense `cadenes` perquè la resta del progrés es sincronitzi igualment.
- [x] `useRemiCrackSync`: en tornar a l'app (`visibilitychange`/`focus`, com a molt cada 5 s) es torna a llegir el compte; abans només es llegia en obrir RemiCrack.
- [x] Prova `remicrack/nuvolRegles.test.ts`: la regla accepta totes les claus que puja `toCloud` (falla amb la regla d'abans).
- [x] Typecheck correcte, 807 + 176 proves superades i 7 omeses.
- [ ] Publicar `firestore.rules` a la consola de Firebase (no es desplega automàticament).

Problemes trobats

- [2026-12-13] La publicació del #210 (`2163675`) va fallar a GitHub Pages: el desplegament va quedar 5 min a `deployment_queued` i es va rebutjar («Deployment failed, try again later»). Tornar-lo a llançar (repetint el job o amb `workflow_dispatch`) fallava a l'instant, perquè Pages identifica el desplegament pel commit i ja el tenia marcat com a fallat. Solució: un commit nou a `main` (aquesta nota), que fa una publicació amb un identificador nou.
- [2026-12-13] Després de la publicació d'El Tauler de les 20:42, GitHub Pages servia molts fitxers de `eltauler.cat/remigi/` buits (0 bytes: `RemiCrackScreen-*.js`, un tros de Firebase, `sw.js`, `partida-del-dia/index.html`…), tot i que el paquet pujat era sencer: l'app es quedava a «Carregant» al mòbil i en incògnit. Resolt tornant a publicar El Tauler (`desplega-web.yml`) i comprovant els 61 fitxers. Per si algun aparell n'havia desat còpies buides, `sw.js` passa a `remigi-v2` (esborra la memòria d'abans) i ja no desa ni serveix respostes buides.

## 2026-12-14 · Remidoku (en proves) ✅

Demanat pel jugador: el joc sencer del Remidoku, amb el nom a baix de tot de
l'inici de forma discreta, per anar-lo millorant fins que tingui el bàner
definitiu. Regles, modalitats i decisions a `docs/REMIDOKU.md`.

- [x] Lògica pura a `apps/web/src/remidoku/`: generador amb llavor (forma de
      mots encreuats, solució amb dues còpies com a molt, pistes fixes tretes
      mentre el resolutor per deducció el resol, mòbils i trampes), resolutor
      (directe i encreuat), pistes per passos, modalitats i desat.
- [x] Pantalla `screens/RemidokuScreen.tsx` (tros a part, només es baixa si
      s'obre): modalitats diari, aventura, relax, mestre i exprés; moure i
      intercanviar fitxes, desfer, notes de candidats, pista en tres passos,
      il·luminació i acord en fer combinacions (més gran si una fitxa en fa
      dues), so activable, partida a mitges per modalitat.
- [x] Enllaç discret «Remidoku» a baix de tot de l'inici (`.remidoku-enllac`).
- [x] Proves: `remidoku.test.ts` (47: combinacions, forma, solució, deducció,
      determinisme, trampes, pistes fins al final i **solució única** buscant
      totes les solucions als nivells aprenent, fàcil i normal) i
      `e2e/remidoku.spec.ts` (2 × 2 projectes).

**Decisions**:

- Escales en ordre (pujant) i caselles que poden ser d'una sola tira: amb
  l'ordre indiferent i la regla estricta de dues combinacions per fitxa, el
  generador feia taulers de «cada fila un color, cada columna un número» i
  calien més pistes.
- Tires de 3 o 4 caselles com a molt: les de 5 encreuades feien gairebé tots
  els taulers grans impossibles amb dues còpies de cada fitxa.

Problemes trobats

- [2026-12-14] El primer generador omplia la solució casella a casella a
  l'atzar i no se'n sortia als taulers de 6×6 o més. Resolt triant a cada pas
  la casella amb menys candidats segons les seves tires.
- [2026-12-14] Les formes sortien com a blocs plens; resolt limitant els
  quadrats de 2×2 oberts.
- [2026-12-14] Les trampes es posaven abans que les mòbils ben posades, i una
  mòbil podia trencar una tira amb la trampa. Resolt posant primer les mòbils.
- [2026-12-14] La partida a mitges es desava amb retard (el rellotge
  reiniciava l'espera a cada tic). Ara es desa a cada canvi del tauler i el
  temps, cada 5 s.
- [2026-12-14] Les proves de navegador d'aquest entorn necessiten el Chromium
  preinstal·lat (`executablePath`): s'han executat amb una configuració local
  que no es puja.
- [x] Adreça directa `/remigi/remidoku/` i enllaç del resultat diari.
- [ ] Bàner definitiu, imatge pròpia de compartir i classificació del diari al compte.

### Revisió de jugabilitat del 14 de desembre de 2026

- [x] Es conserven les escales ascendents, els trams de 3 o 4 i les caselles
      d’una o dues tires. Verificats 60 taulers idèntics abans i després del canvi.
- [x] Catàleg de combinacions per posició i generació cancel·lable en segon
      pla a partir de 6 × 6. Prova de 360 taulers amb resolució per pistes.
- [x] Selecció en tots dos sentits, tires ressaltades, notes sense intercanvis,
      pista per recuperar una mòbil, canvi de nivell de Relax i regles en partida.
- [x] Desat validat en reprendre, aturada del so i proves de navegador ampliades.
- [2026-12-14] Chromium local no disponible en aquesta revisió. Les proves de
  navegador es fan a la CI de la PR, amb el build públic i la ruta base.
- [2026-12-14] La prova del vídeo de RemiCrack de la PR 218 depenia de si
  Chromium mostrava l’error de reproducció abans de comprovar els capítols.
  La prova ara comprova el menú durant la càrrega i allibera la petició real
  tot seguit. Es mantenen les comprovacions de durada i salt de capítol
  als navegadors compatibles. No canvien el vídeo ni el reproductor.

### Remidoku diari amb fitxes veïnes · 14 de desembre de 2026

- [x] Una partida comuna per dia de Barcelona. S’eliminen el selector i les modalitats alternatives. Desat diari local i conservació de la ratxa anterior.
- [x] Moviments ortogonals d’un pas, intercanvis, faristol només als buits i pistes subjectes a la mateixa norma. Totes les fitxes són mòbils.
- [x] Dificultat de 7 a 11 moviments mínims. Verificats 365 dies consecutius amb un segon resolutor i quatre recorreguts per dia, incloent-hi tres posicions alterades.
- [x] Classificació voluntària per pistes i moviments, empats compartits, ratxa personal separada i regles de Firestore al repositori.
- [x] Proves unitàries de regles, generació, desat i classificació. Proves de navegador per a mòbil i escriptori a la CI.
- [ ] Activació i comprovació de les regles al projecte Firebase.

Problemes trobats

- En eliminar les fitxes fixes, 47 de 60 taulers normals de la mostra inicial tenien més d’una solució. El generador comprova la unicitat amb totes les fitxes lliures abans de barrejar.
- Les partides antigues a mig fer són incompatibles. Es conserven a la clau anterior. Les regles de Firebase validen les xifres però no reprodueixen la partida.

### Remidoku amb marc daurat i historial · 14 de desembre de 2026

- [x] Feltre propi, repartiment de nivell mitjà o difícil i una fitxa inicial per fila com a màxim.
- [x] Marc persistent per identificador, intercanvi ortogonal de les inicials i moviment lliure de les altres. Arrossegament i selecció en dos tocs.
- [x] Historial mensual amb desat per data i resultats antics separats de la classificació i la ratxa.
- [x] 365 taulers diferents resolts des de la sortida i després de jugades aleatòries. 13 proves unitàries i 10 de navegador del Remidoku.

Problemes trobats

- Els taulers v2 a mig fer no corresponen al repartiment nou. Es conserva la clau anterior, es recuperen els resultats i el so i es desen les partides noves a v3.
- La cerca independent de les proves era lenta amb més buits. Ara completa primer les tires connectades.

### Remidoku · pràctica, índex i exportació · 14 de desembre de 2026

- [x] Distribució en dues columnes en horitzontal i resultats centrats. Destí de l’arrossegament ressaltat, escriptures diferides, rellotge independent i historial mensual estable durant la jugada.
- [x] Índex per moviments i temps visible, mostra local amb dades fictícies identificades i classificació voluntària per puntuació descendent. Les pistes s’indiquen al costat del nom.
- [x] Pràctica aleatòria il·limitada de nivell mitjà i difícil. Exportació JSON dels resultats i de les 100 últimes sessions sense perfil.
- [x] 16 proves de navegador del Remidoku superades. Centrat verificat a 1024 × 768, 768 × 1024 i 360 × 740. Prova addicional de cinc arrossegaments tàctils consecutius.
- [ ] Per activar la nova llista col·lectiva real, cal desplegar les regles de la subcol·lecció indexos al projecte Firebase.

Problemes trobats

- Canviar de data tot seguit d’una jugada arribava abans del desat diferit. Ara es desa abans de canviar de partida.
- Les puntuacions antigues no tenen cronòmetre. Es conserven sense assignar-hi un índex retroactiu.

### Remidoku · moviment de les fitxes inicials · 14 de desembre de 2026

- [x] Una inicial avança a un buit o s’intercanvia amb una fitxa contigua. Fletxes de direcció en seleccionar o arrossegar, gest curt i transició de 135 ms sense bloquejar els controls.
- [x] El moviment d’una fitxa lliure sobre una inicial respecta el mateix límit d’un pas. Si el destí no és vàlid, es manté la selecció lliure.
- [x] Prova de sis gestos tàctils consecutius amb una inicial sobre dos buits alterns, més comprovacions de desfer i de persistència.

Problemes trobats

- Exigir una veïna ocupada deixava algunes inicials bloquejades a la sortida. Ara es permet el pas a un buit adjacent sense canviar el mínim de moviments del tauler.

### Remidoku · números fixos i retorn al faristol · 14 de desembre de 2026

- [x] Pistes fixes amb número negre i color per deduir. Valida l’entrada, les notes i els dos sentits dels intercanvis.
- [x] Retorn arrossegant o amb «Retira» i «Desfés» a la capçalera per recular pas a pas.
- [x] Pistes automàtiques adaptades als buits, mínim de moviments igual al nombre de fitxes i exportació amb les caselles numerades.

Problemes trobats

- Les partides antigues començaven amb fitxes col·locades. El format v4 conserva els resultats i deixa intactes els desats antics, però el tauler a mig fer s’ha de tornar a començar.

### Remidoku · fitxes i centrat · 14 de desembre de 2026

- [x] Fitxes sense símbols al tauler, al faristol i als exemples del Remidoku. Pistes amb número negre i vora del color triat.
- [x] Centrat horitzontal i vertical de la targeta en acabar, en tornar i en girar el dispositiu. Comprovat en cinc mides de pantalla amb una desviació inferior a un píxel.

### RemiCrack · estrelles en rejugar · 15 de desembre de 2026

- [x] La finestra del nivell mostra el millor recompte d’estrelles desat just damunt dels punts necessaris per a cada estrella.
- [x] Prova de navegador en mòbil i escriptori amb una, dues i tres estrelles, un nivell antic sense registre i un nivell nou.

### RemiDoku · finestra de resultats comuna, bàner del dia i classificació · 15 de desembre de 2026

- [x] Finestra de resultats comuna (`components/ResultWindow`) per al RemiDoku, la partida del dia, el joc lliure, el repte, la lliga, els jeroglífics de Remigi TV i el Tretigis. Té la fitxa amb la xifra, el titular, les dades, les accions i el botó de compartir, amb el color de cada secció. El RemiCrack conserva la seva.
- [x] Interfície del RemiDoku refeta amb l’estil fosc de les altres seccions: escena de feltre amb marc daurat, faristol de fusta, panells de vidre, resum amb ratxa i rècord, i el nom «RemiDoku» amb fitxes de colors a dalt a la dreta.
- [x] Dau lila del RemiCrack a la capçalera i a la finestra de resultats: obre un tauler a l’atzar de 6×6 amb 20 fitxes o més per col·locar. La pantalla no esmenta el nivell. La pràctica per nivells desapareix. Dins del joc, el mode diari es diu «Tauler del dia» per no confondre’l amb la partida del dia.
- [x] Bàner «RemiDoku del dia» a l’inici, al costat de la partida del dia (a sota al mòbil), amb un tauler en miniatura on entra una fitxa, l’estat del dia, la ratxa i l’accés a la classificació. El bàner de la partida del dia porta un calendari de paper i una ratxa en franja. El bàner de Remigi TV passa a sota de les maneres de jugar.
- [x] Pestanya «RemiDoku» a la classificació de la partida del dia, després d’Avui i Ahir, amb l’índex i els moviments. Si no ets dins dels 50 primers, es llegeix el teu document. Si no l’has publicat, s’ofereix publicar-lo.
- [x] Document `docs/FIREBASE.md`: col·leccions, camps i límits del document del RemiDoku, fórmula de l’índex amb exemples, regles i passos a la consola.
- [x] Mòdul lleuger `remidoku/diari.ts` perquè l’inici no carregui el generador. 11 proves unitàries noves (`diari.test.ts`).
- [x] `npm run typecheck` i `npm test` en verd (core 176 proves, web 846). Proves de navegador del RemiDoku, l’inici, el Tretigis i els jeroglífics en escriptori i mòbil.
- [x] Execució completa de les 364 proves de navegador: 345 superades i 2 fallades del Tretigis en mòbil (vegeu l’entrada de la Remigi TV).
- [x] Captures abans i després de l’inici, el RemiDoku, la finestra de resultats, la partida del dia i el Tretigis, a 1280 × 800, 768 × 1024 i 390 × 844. A la tauleta, el tauler en miniatura del bàner s’encongeix perquè el text no quedi estret.
- [ ] Les regles de Firestore no canvien, però si la subcol·lecció `remidoku/{dia}/indexos` encara no està publicada, cal seguir els passos de `docs/FIREBASE.md` a la consola.

Problemes trobats

- Firebase respon 403 a l’entorn de proves. La pestanya del RemiDoku no s’ha pogut veure amb dades reals. La combinació de files i el càlcul del mínim tenen proves unitàries.
- L’historial plegat del resum conté les etiquetes dels dies anteriors («Mitjà», «Difícil»). La prova que el tauler a l’atzar no mostra el nivell es limita ara a la línia del mode.
- El selector dels botons principals de la finestra comuna pintava l’enllaç «Classificació» com un botó ple. Ara queda exclòs i es mostra com una píndola.

### Remigi TV · bàner nou i lloc segons la rellevància · 15 de desembre de 2026

- [x] Bàner propi (`screens/TvBanner.tsx` i `.css`, dades a `tv/banner.ts`). És un plató fosc amb el llum vermell d'antena i un televisor a la dreta. Amb partides, el televisor fa la repetició (una escala on entra l'última fitxa, l'etiqueta «Repetició» i el rètol de l'Èlia i en Grau). Sense partides, mostra la carta d'ajust amb els colors de les fitxes.
- [x] Diu quantes partides queden per mirar fins al final (també amb una bombolla al televisor) i com va anar la darrera: mena, resultat i precisió. El botó diu «Mira-la», «Mira-les», «Mira» o «Obre». El text visible és la descripció accessible del botó.
- [x] Lloc: just sota les maneres de jugar quan la TV té revisions, perquè és la continuació de les partides jugades. Mentre no s'ha activat, a peu de la taula, després del RemiCrack i del Tretigis.
- [x] `isRevision` i els noms de les menes de partida passen a `tv/banner.ts`, compartits amb la pantalla de la TV. Les regles antigues del bàner surten de `styles.css`.
- [x] 3 proves unitàries noves (`tv/banner.test.ts`). Una prova de navegador nova (amb una partida per revisar, la TV va sota els modes i damunt del RemiCrack) i una d’actualitzada (la TV apagada, a baix de tot).
- [x] Captures en escriptori i mòbil amb la TV activa i apagada.
- [x] `npm run typecheck` i `npm test` en verd (core 176 proves, web 849). Proves de navegador de la TV, l’inici i el Tretigis en escriptori i mòbil: 36 de 36.

Problemes trobats

- Dues proves del Tretigis fallaven en mòbil: el toc a «Tretigis» de l’inici no obria el joc. Al mòbil, mentre es comprova la sessió de Google, la fila del compte de la capçalera és buida. Quan hi arriba la «G» d’«Entra amb Google» (entre 0,3 i 0,6 s), la capçalera creix 24 px i empeny tota la pàgina, i el toc queda fora del botó. Ara aquesta fila té l’alçada reservada des del principi (`min-height`) i l’inici ja no es desplaça.

### Classificacions · pantalla pròpia, taula amb podi i el RemiDoku al costat de la partida del dia · 15 de desembre de 2026

- [x] Pantalla «Classificacions» (`screens/Classificacions.tsx` i `.css`), en lloc de les nou pestanyes de la pantalla de la partida del dia (`DiaRanking.tsx` desapareix). A dalt es tria el joc: Partida del dia, RemiDoku, Tretigis, RemiCrack i Remigi TV, cadascun amb la seva icona i el color del seu bàner. A sota es tria el període, només quan n’hi ha més d’un: Avui, Ahir, Setmana, Mes i Ratxes, o Avui i Ahir al RemiDoku.
- [x] Cada enllaç «Classificació» obre la pantalla pel seu joc: el bàner de la partida del dia, el del RemiDoku, el del Tretigis i el del joc del Tretigis. La pantalla de la partida del dia mostra només les seves classificacions i l’enllaç «Totes les classificacions».
- [x] Taula comuna (`components/RankingTable.tsx` i `.css`). Els tres primers surten en un podi, amb el primer al mig. La resta va en files, i la capçalera diu un sol cop què és cada columna. A la partida del dia, «Resultat» mostra les jugades o els punts en negatiu, en vermell, i «Rivals» mostra el desempat, en verd. La teva fila porta l’etiqueta «Tu», va amb el color del joc i queda enganxada a baix si no es veu. Mentre carrega surten files grises. Si falla, surt «Torna-ho a provar». Les explicacions queden plegades a «Com es compta».
- [x] El RemiDoku és el segon joc, just després de la partida del dia, perquè són els dos reptes diaris. Té Avui i Ahir, amb l’índex, els moviments i el temps, i les pistes al costat del nom. La mateixa taula (`screens/RemidokuBoard.tsx`) és dins del joc: a sota del resultat i plegada mentre es juga (només es llegeix en obrir-la). La taula d’exemple amb jugadors ficticis desapareix. Publicar el resultat és voluntari i es fa des de la mateixa taula.
- [x] La classificació del RemiDoku es desa 10 minuts a l’aparell (`cloud/cache.ts`), com les altres. En publicar s’esborra perquè el resultat surti de seguida.
- [x] Les regles antigues `.dia-ranking*` surten de `styles.css` i la taula antiga del RemiDoku surt de `Remidoku.css`.
- [x] 4 proves unitàries noves (`components/RankingTable.test.ts`: podi, sense podi, la teva fila i els estats). La prova del dau del RemiDoku té 30 s de marge: amb totes les proves alhora passava dels 5 s.
- [x] Proves de navegador actualitzades: les classificacions s’obren des de l’inici, amb el joc i el període triats, i «Com es compta». També s’hi arriba des del bàner del RemiDoku i del Tretigis. La pantalla de la partida del dia porta a totes. Dins del RemiDoku hi ha la classificació real.
- [x] Docs: `PARTIDA-DEL-DIA.md` (nova secció «La pantalla de classificacions»), `REMIDOKU.md`, `FIREBASE.md`, `TRETIGIS.md`, `REMICRACK.md`, `REMIGI-TV.md` i README.
- [x] Captures abans i després amb dades simulades de Firestore, a 1280 × 900, 820 × 1180, 390 × 844 i 360 × 740.

Problemes trobats

- Al mòbil, els noms «RemiDoku» i «RemiCrack» del selector de jocs es partien a mitja paraula. Ara la lletra és més petita i el tall és per paraules.
- La prova «resultats centrats» del RemiDoku fallava en mòbil, amb la finestra 2,7 px fora del centre. El centre es calculava durant l’animació d’entrada, quan la finestra encara és 0,6 rem més avall. A més, la classificació de sota ara es carrega després i canvia d’alçada. Abans la taula d’exemple sortia de cop i amagava el problema. Ara el centre es calcula amb la posició de maquetació (`offsetTop`) i es torna a centrar quan canvia la mida, mentre el jugador no hagi tocat la pantalla.
- Firebase respon 403 a l’entorn de proves. La pantalla s’ha revisat amb respostes de Firestore simulades. Les proves de navegador només veuen els estats de càrrega i d’error.

### Inici · capçalera ordenada, configuració general, tutorial i botó de música comú · 15 de desembre de 2026

- [x] Capçalera de l'inici: abans hi havia tres peces que es trepitjaven (l'avatar amb una roda que obria l'historial, «Entra» amb Google i un botó d'historial que feia el mateix). Ara, a l'esquerra, una sola píndola del jugador (avatar, nom, habilitat i rellotge de l'historial) que obre l'historial, amb la «G» a l'avatar si està sincronitzat. A la dreta, en la mateixa mida, «Entra amb Google» (només sense compte), la roda de la configuració i El Tauler. Al mòbil, la barra d'eines va en una fila damunt del nom del joc.
- [x] Configuració general (`screens/SettingsScreen.tsx`, `components/Settings.css`): llista agrupada amb Compte (nom editable, estat de la sincronització, entrar i sortir de Google), Aspecte (tema i fitxes), Partida (temps per torn), So (interruptor de la música entre partides i Música infinita), Ajuda (tutorial i historial) i Dades (reiniciar el perfil, amb confirmació). S'obre amb la roda de l'inici, del repte, de la lliga i de l'historial.
- [x] Decisió: una sola configuració general. Cada joc conserva només els seus controls ràpids de so a la capçalera, i la partida conserva la part de joc al menú del jugador (`SettingsPanel`, amb el mateix disseny). L'historial ja no porta la configuració, Google, la música ni el reinici. `GoogleSignOut` i les regles CSS antigues (`.tria-tema`, `.temps-torn`, `.tria-fitxes`, `.icona-config`, `.compte-google-sortir`) desapareixen.
- [x] Tutorial «Com es juga» (`components/Tutorial.tsx` i `.css`): set passos curts en una finestra fosca amb el feltre i el faristol. Es pot fer un grup i una escala tocant fitxes (si la tria és dolenta, tremolen i tornen), triar quina jugada obre amb 30 punts, girar el comodí, prémer Avança i obrir qualsevol de les vuit maneres de jugar (Partida del dia, RemiDoku, RemiCrack, Tretigis, Joc lliure, Repte, Lliga i Remigi TV). Recorda el pas (`remigi:tutorial`). Bàner petit amb una jugada animada a dalt de la taula per a qui no ha jugat i a peu de la taula després. Les regles completes en text continuen a baix de l'inici i al menú de la partida.
- [x] Botó de música i so comú (`components/SoundToggle.tsx`, classe `.boto-so`) amb les icones de l'app (corxera refeta amb caps plens i altaveu), ratllades quan estan apagades. Substitueix els emojis ♫, 🔊, 🔇 i 🎵 del Tretigis, el RemiDoku, la Remigi TV i la pantalla entre partides. El RemiCrack ja feia servir les mateixes icones. Icones noves: `SettingsIcon`, `CloudIcon`, `BookIcon` i `ChevronIcon`.
- [x] Repte i lliga: «Perfil» porta a l'historial i la roda nova a la configuració. L'avatar fora de la partida ja no porta la roda (`PlayerAvatar config={false}`).
- [x] 6 proves unitàries noves (`components/Tutorial.test.ts`) i 3 proves de navegador noves (`e2e/tutorial.spec.ts`: capçalera sense duplicats ni solapaments, configuració, tutorial i botó de so comú). Proves actualitzades: `modes`, `perfil` i `tretigis`.
- [x] `npm run typecheck` i `npm test` en verd (core 176 proves, web 859). Execució completa de les proves de navegador en escriptori i mòbil: 357 superades i 8 omeses, cap fallada.
- [x] Al mòbil, el botó «Desa» del nom sortia de la capsa. Ara el camp s'encongeix.
- [x] Captures abans i després de l'inici a 1280 × 800, 768 × 1024 i 390 × 844, i de la configuració i els set passos del tutorial en escriptori i mòbil.

Problemes trobats

- El navegador de Playwright del projecte (1.56) no és el preinstal·lat a l'entorn. Les proves s'han executat amb una configuració local temporal que apunta a `/opt/pw-browsers/chromium`, que no s'ha desat al repositori.
- El comodí que es gira era un botó amb una fitxa-botó a dins: el clic quedava a la fitxa desactivada. Ara les fitxes dins de botons són `span` (`StaticTile`).
- L'animació de salt dels botons del tutorial feia que el botó no estigués mai quiet i no es podia tocar de manera fiable. Ara crida l'atenció amb un anell que batega, sense moure'l.
- Amb el tutorial obert des de la configuració, Esc tancava les dues finestres. Ara la configuració no es tanca mentre el tutorial és obert.
- Sense compte de Google no s'ha pogut veure la «G» a l'avatar amb dades reals (Firebase respon 403 a l'entorn de proves). L'estil és el mateix d'abans, només canvia de cantonada.

### RemiCodi · endevina el faristol de l’oponent · 15 de desembre de 2026

- [x] Joc nou de deducció a `/remicodi/`: s’ha d’endevinar en quin ordre té l’oponent quatre fitxes diferents de les vuit possibles (vermell, blau, taronja i negre, amb els números 1 i 2). Hi ha 1.680 faristols possibles i 8 intents. Cada intent rep pistes agrupades (verd, taronja i gris) que no diuen a quina fitxa corresponen. Les pistes també es distingeixen per la forma: disc ple, anell i punt.
- [x] Motor pur (`src/remicodi/codi.ts`): pistes, combinacions, validació (fila incompleta, intent repetit, partida acabada), estat de la partida i puntuació `(9 − intents) × 100000 − segons`.
  - El secret diari surt d’un ordre fix de les 1.680 combinacions comptat des del 15 de desembre de 2026, amb la data de Barcelona. És el mateix per a tothom, no es repeteix en 1.680 dies i dos dies seguits no comparteixen més de dues fitxes al mateix lloc.
  - Les partides a l’atzar fan servir una llavor.
- [x] Pantalla (`screens/RemicodiScreen.tsx`, `RemicodiPeces.tsx`, `RemicodiAjuda.tsx`, `useRemicodiPointer.ts` i `Remicodi.css`):
  - Disposició: faristol de l’oponent a dalt amb les fitxes del revés i inclinat en 3D, els vuit intents al mig i el faristol del jugador a baix, amb 2 files de 4. Tot cap a la pantalla del mòbil sense desplaçament.
  - Fons de mosaic de fitxes difuminades. Tauler blau nit i violeta amb detalls daurats.
  - Gestos:
    - Tocar posa la fitxa a la primera casella lliure o a la casella triada.
    - Arrossegar col·loca, intercanvia i retira.
    - Desfés i Buida.
    - La pulsació llarga, el clic dret o el botó «Anota» marquen una fitxa com a descartada o probable.
    - Fletxes del teclat.
  - Al final, les fitxes de l’oponent giren en 3D.
- [x] Repte del dia:
  - Es desa a cada acció (`remigi:remicodi:v1`), amb la fila a mig fer, les anotacions i el temps. Es recupera exactament i no es pot reiniciar.
  - El cronòmetre comença amb la primera acció i s’atura quan l’app passa a segon pla.
  - El resultat es veu fins al canvi de dia.
  - Després, el dau obre partides a l’atzar il·limitades, amb estadístiques pròpies i sense classificació ni ratxa.
- [x] Finestra de resultat comuna (`ResultWindow`, secció `remicodi`):
  - Mostra el faristol revelat, els intents, el temps, la ratxa i la millor ratxa, el percentatge de victòries i la distribució.
  - Botons: Classificació, Compartir, Partida a l’atzar i Inici.
  - El text per compartir porta les pistes en emojis sense revelar el secret, la ratxa, «Em superes?» i l’adreça de `shareUrl`, que ja admet `remigi.cat/remicodi/`.
- [x] «Com es juga» dins del joc, amb un exemple animat de cinc passos (2 verds, 1 taronja i 1 gris, comprovat per una prova). S’obre sol la primera vegada.
- [x] Estadístiques i historial local de les 300 últimes partides, amb exportació en JSON. El `GameSpec` (diari o llavor) deixa preparades les llavors compartides i els desafiaments.
- [x] Classificació diària a Firestore, amb el model del RemiDoku: `remicodi/{AAAAMMDD}/resultats/{uid}` (`cloud/firebase.ts`, `screens/RemicodiBoard.tsx`).
  - Té una pestanya pròpia a Classificacions, amb Avui i Ahir.
  - Ordre: més intents estalviats i, després, menys temps. Només hi entren les victòries i no es publiquen ni el secret ni els intents.
  - `firestore.rules` valida les claus, els intents, els segons, la puntuació i la data. `docs/FIREBASE.md` explica què s’ha de publicar a Firebase.
- [x] Portada: només un enllaç petit «RemiCodi» centrat a sota dels altres jocs. No hi ha cap bàner, targeta ni demostració.
- [x] Integració:
  - Càrrega diferida.
  - `remicodi/index.html` amb SEO i Open Graph.
  - Entrada nova a Vite, al service worker i al sitemap.
  - So propi amb Web Audio, que respecta el botó de so.
  - Respecte del moviment reduït.
- [x] Calibratge (`tools/remicodi-calibratge.ts`, fora del paquet de l’app):
  - Tres jugadors automàtics sobre les 1.680 combinacions, comparats amb 12 fitxes. Resultats a `docs/REMICODI-CALIBRATGE.md`.
  - Amb 8 fitxes, la mitjana d’intents és 9,29 per al principiant, 4,88 per a l’intermedi i 4,70 per a l’avançat. Dins dels 8 intents guanyen el 55 %, el 100 % i el 100 %, respectivament.
  - Amb 12 fitxes, el principiant només en guanya el 19 %.
  - Recomanació: mantenir 8 fitxes i 8 intents. No s’ha canviat res.
- [x] Proves:
  - Unitàries: 31 noves (`remicodi/codi.test.ts`, `remicodi/desat.test.ts` i `screens/RemicodiAjuda.test.ts`) i casos nous a `shareUrl`.
  - Navegador: 12 noves a `e2e/remicodi.spec.ts`. Cobreixen col·locar i intercanviar, validar, la combinació repetida, la victòria, la derrota, la recuperació, el canvi de dia, l’atzar, compartir, les pantalles petites, les classificacions i la portada.
  - S’ha actualitzat `e2e/dia.spec.ts` per la pestanya nova.
- [x] `npm run typecheck` i `npm test` en verd (core 176 proves, web 890). Execució completa de les proves de navegador en escriptori i mòbil: 381 superades i 17 omeses, cap fallada.
- [x] Captures del joc a 390 × 844, 360 × 640, 768 × 1024 i 1280 × 800, del resultat, de l’ajuda, de les estadístiques i de les classificacions. Captures de la portada abans i després a 1280, 768 i 390: només s’hi afegeix la línia de l’enllaç.
- [x] Documentació a `docs/REMICODI.md`: regles, interacció, repte diari, classificació, arquitectura i millores futures.

Problemes trobats

- El primer model de principiant, que només recordava una pista, guanyava el 16 % de les partides i no representava un jugador real. Ara recorda les dues últimes.
- La finestra de resultat superava l’alçada d’un mòbil de 844 px i no quedava centrada. S’ha compactat: distribució en columnes i dades en una fila.
- El rellotge de la barra i el de la finestra de resultat arrodonien de manera diferent. Ara el resultat fixa el temps de la barra.
- El navegador de Playwright del projecte no és el preinstal·lat. Les proves s’han executat amb una configuració local temporal, que no s’ha desat.
- Firebase respon 403 a l’entorn de proves. La publicació real a la classificació i les regles noves s’han de provar després de publicar `firestore.rules`.

### RemiCodi · marcs per fitxa, tauler verd, fitxes de color i tauler gran a l’ordinador · 16 de desembre de 2026

- [x] Els quatre marcadors de la dreta de cada fila desapareixen. Ara, en validar, cada fitxa rep un marc:
  - verd si és al seu lloc;
  - blau si l’oponent la té en un altre lloc;
  - vermell si no la té.

  El traç també els distingeix (continu, de guions i de punts), i una línia fosca per dins separa el marc d’una fitxa del mateix color. El gruix va amb la mida de la fitxa, i els marcs apareixen d’un en un amb una nota cadascun.
- [x] Motor (`remicodi/codi.ts`): `tileHints` dona el marc de cada fitxa en ordre, i `feedback` compta els verds, els blaus i els vermells. Desapareixen `feedbackPegs` i `feedbackKey`. El faristol de cada dia no canvia.
- [x] Compartir: una línia per intent amb 🟩🟦🟥 en l’ordre de les fitxes, sense revelar-ne cap. «Com es juga» explica els marcs amb el mateix exemple (verd, blau, vermell i verd, comprovat per una prova) i una llegenda amb mostres dels tres traços. L’historial mostra els marcs en petit.
- [x] Tauler de feltre verd, amb el mateix degradat i els detalls daurats d’abans. «Com es juga» també té el fons verd.
- [x] Interruptor «Color» a la barra (`role="switch"`). Canvia a l’instant entre:
  - fitxes de color amb el número blanc (el groc, amb el número gairebé negre), com a la resta de l’app;
  - fitxes de crema amb el número del color.

  La bola és una fitxa petita que mostra l’aspecte triat. Fa servir la mateixa preferència de la configuració general (`remigi:fitxes`, `useTileStyle` des de l’`App`), i per defecte les fitxes són de color. La fitxa que s’arrossega segueix l’aspecte triat.
- [x] Fons de la pantalla nou: blau petroli amb siluetes de fitxes molt suaus (només el contorn, sense números ni colors), en lloc del mosaic de fitxes de colors desenfocat sobre blau nit.
- [x] A l’ordinador (900 px d’amplada o més), la barra, el faristol de l’oponent, el missatge i el teu faristol amb els botons passen a la columna de l’esquerra, i el tauler ocupa tota l’alçada de la dreta.
  - Mida de cada casella a 1280 × 800: de 45 × 58 px a 60 × 77 px.
  - Mida a 1920 × 1080: 87 × 112 px.
  - «Valida» ocupa tota l’amplada sota els altres tres botons.
- [x] A les pantalles baixes (700 px o menys), els dos faristols s’encongeixen una mica perquè el tauler guanyi espai. A 360 × 640, cada casella passa de 18 × 23 px a 20 × 26 px.
- [x] Calibratge refet amb els marcs per fitxa (`tools/remicodi-calibratge.ts`, `docs/REMICODI-CALIBRATGE.md`):
  - Amb 8 fitxes, el principiant resol en 3,89 intents (99,9 % de victòries), l’intermedi en 3,55 i l’avançat en 3,40.
  - Amb 12 fitxes, els valors són 7,15 (65,7 %), 5,02 (99,2 %) i 4,30.
  - No s’ha canviat la configuració: queda proposat a `docs/REMICODI.md` passar a 12 fitxes amb 8 intents si es vol recuperar el repte.
- [x] Proves:
  - Unitàries actualitzades (`codi.test.ts`, `desat.test.ts` i `RemicodiAjuda.test.ts`).
  - Navegador: `e2e/remicodi.spec.ts` comprova els marcs de cada fitxa, el text per compartir i l’ajuda nova. Hi ha 2 proves noves: l’interruptor «Color» i la disposició d’escriptori.
- [x] `npm run typecheck` i `npm test` en verd (core 176 proves, web 889). Execució completa de les proves de navegador en escriptori i mòbil: 384 superades i 18 omeses, cap fallada.
- [x] Captures a 390 × 844, 360 × 640, 768 × 1024, 1280 × 800 i 1920 × 1080, amb fitxes de color i de crema, i de l’ajuda. Cap error a la consola i sense desplaçament.

Problemes trobats

- Amb els marcs per fitxa, la comprovació de compatibilitat del simulador deixa de ser simètrica. El principiant comparava els marcs en l’ordre invers, i s’ha corregit.
- La prova que recorre desenes de milers de parelles superava els 5 s amb la màquina carregada. Ara fa una sola comprovació al final i tarda uns 20 ms.
- El marc verd sobre el feltre verd: s’ha fet servir un verd clar amb resplendor, i el traç continu el diferencia igualment.
- Amb `container-type: size`, el tauler necessita una amplada definida. Per això la columna de la dreta té una amplada màxima fixa (36 rem) i el tauler s’hi centra.

### RemiCodi · triar 8, 10 o 12 fitxes i revers crema amb «RemiCodi» · 16 de desembre de 2026

- [x] Mida del joc a triar abans de cada partida: 8 fitxes (els 1 i els 2), 10 (a més, el 3 vermell i el 3 blau) o 12 (els 1, els 2 i els 3).
  - El selector («Fitxes 8 · 10 · 12», `role="radiogroup"`) ocupa el lloc del missatge fins a la primera acció, perquè el tauler no salti.
  - Després, la mida queda fixada fins a la partida següent. La tria es recorda (`tiles` al desat) i la barra la mostra («16/12/2026 · 12 fitxes»).
  - Amb 10 i 12 fitxes, el faristol té tres files més petites, i amb 10 els dos 3 van centrats.
- [x] Motor:
  - `TILE_OPTIONS` i `isTileCount`.
  - `dailyCode`, `dailyCodeOrder` i `seedCode` reben la mida. El de 8 fitxes conserva la llavor i el faristol de cada dia, i les altres mides en tenen una de pròpia.
  - `GameSpec.tiles`: les partides desades abans són de 8. Es validen les fitxes de la fila, de les anotacions i dels intents segons la mida.
- [x] Classificació: només s’hi poden publicar els reptes de 8 fitxes, perquè les mides no es barregin. El document de Firestore i les regles no canvien, i la nota de «Com es compta» ho diu.
- [x] Estadístiques: taula «Per mida» amb les partides, les victòries i la mitjana d’intents i de temps de les victòries (`sizeStats`), per triar la mida amb dades. L’historial diu la mida de cada partida, i el text per compartir l’afegeix quan no és 8.
- [x] Revers de les fitxes de l’oponent: crema, amb «Remi» i «Codi» en dues línies, com el títol (Codi en daurat), i un filet daurat per dins.
- [x] Calibratge amb les tres mides (`tools/remicodi-calibratge.ts`, uns 70 s):

  | Mida | Principiant | Intermedi | Avançat |
  | --- | --- | --- | --- |
  | 8 fitxes | 3,89 intents (99,9 %) | 3,55 | 3,40 |
  | 10 fitxes | 5,43 (88,1 %) | 4,28 | 3,83 |
  | 12 fitxes | 7,15 (65,7 %) | 5,02 | 4,30 |
- [x] Proves:
  - Unitàries noves: les mides i els faristols de cada mida, el desat antic i la mida invàlida, compartir amb la mida i les estadístiques per mida.
  - Navegador nova: triar la mida, que el selector desaparegui en començar, la recuperació, la victòria amb 12 fitxes i compartir, la comparativa i el revers «RemiCodi».
- [x] `npm run typecheck` i `npm test` en verd (core 176 proves, web 896). Execució completa de les proves de navegador en escriptori i mòbil: 386 superades i 18 omeses, cap fallada.
- [x] Captures a 390 × 844, 360 × 640 i 1280 × 800 amb 8, 10 i 12 fitxes, una partida de 12 i les estadístiques. Cap error a la consola i sense desplaçament.

Problemes trobats

- A l’ordinador, la data amb la mida allargava la barra i el rellotge baixava sol a una segona fila. Ara el mode ocupa una fila sencera i l’interruptor, el comptador i el rellotge van junts a sota.
- A 360 × 640, amb 10 o 12 fitxes, el tauler és petit (caselles de 23 px d’alt), perquè el faristol necessita tres files. Es pot jugar, però és la mida més justa.

### Música de piano de cua a tots els jocs, per joc i per edat · 16 de desembre de 2026

Demanat pel jugador: portar la generació de piano New Age de l'Skagenerator a la partida del dia, la lliga, el repte, el RemiDoku, el Tretigis i el RemiCrack. Calien melodies especialitzades per a cada joc i per a tres franges d'edat (20–40, 41–60 i més de 61). A la configuració hi havia d'haver música i tres retrats rodons sense rètol (un adolescent, un adult i un ancià); el que es toca és el que sona. Les peces havien de ser noves cada vegada i infinites, tocades només amb el piano de cua. Les decisions són a [docs/MUSICA-PIANO.md](docs/MUSICA-PIANO.md).

- [x] Mostres del piano de cua (`apps/web/public/piano-cua/`, 2,4 MB): el Grand Piano de GeneralUser GS 2.0.3, el banc i la versió de l'Skagenerator, tocat amb `spessasynth_core`. Té 24 notes i dues dinàmiques. L'eina és `tools/mostres-piano-cua.mjs` i la llicència és a `LLICENCIA.txt`.
- [x] `piano/compositor.ts`: port a TypeScript de `piano-newage.js` (Relax i Èpic) parametritzat per `Estil`. Té quatre harmonies (new age, èpica, clàssica i moderna), sis jocs de ritmes i textures noves (vals, Alberti, ostinato i acords plens). Conserva el tema que torna, el pedal sincopat i la continuïtat entre fragments. Només piano: les octaves substitueixen el sintetitzador.
- [x] `piano/perfils.ts`: els 18 estils, cadascun amb el nom i el motiu.
- [x] `piano/motor.ts`: Web Audio a 32 kHz, una llavor nova cada vegada (sense repetir les 500 darreres) i composició sense fi amb avançada. Una sola peça alhora, que continua sense tall si la pantalla següent és del mateix joc. Té reverberació generada, panoràmic per registre, aturades (`hold`) i tempo imposat.
- [x] On sona:
  - `GameScreen`: la partida del dia, la lliga i el repte.
  - `interlude.tsx`: la pausa entre partides, que continua la música de la partida, en lloc de `radioambient`.
  - El RemiDoku, amb un botó de música nou.
  - El Tretigis (`so.ts`): el tempo segueix la caiguda i la pausa no comença cap peça nova. El compositor antic (`composeBar`) s'ha tret.
  - El RemiCrack: comença amb la melodia del capítol (`chapterPianoStart`). La nadala del camí al desembre no canvia.
- [x] Configuració → So:
  - L'interruptor «Música» (abans, «Música entre partides»).
  - `AgePicker` (`components/AgeAvatars.tsx`): tres retrats SVG rodons, sense rètol, en un `radiogroup`.
  - Fora dels jocs, el retrat que es toca fa sonar una mostra.
  - `MusicPrefs.edat` (per defecte `adult`); `useMusicPrefs` avisa tota l'app quan canvia.
- [x] Proves:
  - Unitàries: `piano/piano.test.ts` (12 proves) i les preferències amb l'edat.
  - Navegador: els retrats i la tria (`tutorial.spec.ts`) i el piano de la lliga a la pausa (`modes.spec.ts`).
- [x] `npm run typecheck` i `npm test` en verd (core 176 proves, web 904).
- [x] Proves de navegador en escriptori i mòbil:
  - `tutorial`, `modes`, `tretigis`, `remidoku` i `dia`: 84 superades.
  - `remicrack`, `remicrack-apren`, `remicrack-app`, `joc`, `campio` i `perfil`: 174 superades i 6 omeses.
  - No s'ha fet l'execució completa de totes les proves.
- [x] Captura de la configuració a 390 × 844 i a 1280 × 900. També s'han fet mostres d'àudio dels 18 estils, renderitzades fora de línia amb el mateix piano.

Problemes trobats

- El navegador de Playwright del projecte no és el preinstal·lat a l'entorn. Les proves s'han executat amb una configuració local temporal que apunta a `/opt/pw-browsers/chromium` i que no s'ha desat.
- Amb l'acord sus4, la tríada tancada no trobava tres notes separades al registre mitjà i donava notes buides. Ara la separació mínima és d'un to i, si no n'hi ha prou, s'hi afegeix l'octava.
- Les peces de l'interludi ja no es desen al registre de «Música infinita», que continua guardant les peces d'abans.

### Música de piano per edats a la Remigi TV i retrats de dona i home · 16 de desembre de 2026

Demanat pel jugador: tres estils de melodia per edats també per a la Remigi TV. A més, cada retrat d'edat havia de tenir una dona i un home, partits pel mig o separats per una diagonal. Les decisions són a [docs/MUSICA-PIANO.md](docs/MUSICA-PIANO.md) i a [docs/REMIGI-TV.md](docs/REMIGI-TV.md#música).

- [x] `piano/perfils.ts`: el joc `tv` amb tres estils. Ara n'hi ha 21 (7 × 3).
  - 20–40 anys, «Lo-fi de retransmissió»: harmonia moderna en bucle, ostinato suau i síncopes, 68–80 ppm.
  - 41–60 anys, «Lounge new age»: maj7 i m9 oberts o arpegiats a poc a poc, notes llargues, 60–72 ppm.
  - 61 anys o més, «Piano de saló»: harmonia clàssica, de vegades en vals, frases que tornen, 58–72 ppm.
  - Tots tres deixen sentir les veus: `dinamica` 10, `velocitat` 46, energia baixa i plana, cap textura de pols i melodia una mica per sobre del registre de la veu parlada.
- [x] `TvScreen.tsx`: `usePianoMusic('tv', …)` substitueix `createPianoPlayer`. Sona a un 60 % del volum general (`TV_MUSIC_SHARE`). `tv/piano.ts` es manté perquè el Tretigis en fa servir les gravacions per als efectes; `createPianoPlayer` i `composePiano` ja no els fa servir cap pantalla.
- [x] `components/AgeAvatars.tsx`: cada retrat porta una dona (a dalt a l'esquerra) i un home (a baix a la dreta) de la mateixa edat, separats per una diagonal blanca i amb fons de colors diferents. Les dones són noves: una noia amb cabell llarg i auriculars, una dona amb melena i arracades i una dona gran amb monyo, ulleres i perles. Els retalls fan servir `useId`. Els botons passen de 3,9 a 4,4 rem.
- [x] Proves: `piano.test.ts` (13 proves) compta els 21 estils i comprova que la TV té menys notes i més suaus que la partida del dia i cap textura de pols.
- [x] `npm run typecheck` i `npm test` en verd (core 176 proves, web 905 i 7 omeses).
- [x] Proves de navegador `tutorial`, `tv` i `modes` en escriptori i mòbil: 50 superades. Una prova temporal (no desada) ha comprovat que la TV baixa les mostres del piano de cua i comença una peça nova amb una llavor nova.
- [x] Captura de Configuració → So al mòbil i a l'escriptori. També s'han fet mostres d'àudio dels tres estils de la TV, renderitzades fora de línia.

Problemes trobats

- El navegador de Playwright del projecte no és el preinstal·lat a l'entorn. Les proves s'han executat amb una configuració local temporal que apunta a `/opt/pw-browsers/chromium` i que no s'ha desat.
- No s'ha fet l'execució completa de totes les proves de navegador.

### RemiCodi amb el lila i pistes agrupades, un sol repte, i música que no es desa · 16 de desembre de 2026

Demanat pel jugador: al RemiCodi, 10 fitxes amb el lila (l'1 i el 2 de cada color), 4 fitxes amagades, 8 intents, pistes agrupades per número, copiar qualsevol jugada anterior amb un toc per modificar-la, mantenir les anotacions manuals i un únic repte diari puntuable per a tothom. A la música, que la persona no hi tingui accés i que no es guardin les melodies creades.

- [x] Motor (`remicodi/codi.ts`):
  - `CODE_COLORS` amb el lila (`purple`, «lila»), `TILE_COUNT` = 10 (5 colors × 2 números) i 5.040 faristols.
  - Desapareixen `TILE_OPTIONS`, `TileCount` i `isTileCount`.
  - `feedback` dona les pistes agrupades i `groupedHints` les ordena (verds, blaus i la resta) per al so i per compartir.
  - L'ordre dels faristols diaris té una llavor nova (`remicodi:faristols:v2`).
- [x] Desat (`remicodi/desat.ts`): clau nova `remigi:remicodi:v2`, i `GameSpec` sense mida.
  - Del `v1` (`migrateLegacy`) només es conserven el so i el resultat del repte de cada dia (`previous`): la ratxa i les estadístiques continuen.
  - El text per compartir porta les pistes agrupades (🟩 i després 🟦).
  - L'historial exportat és la versió 2, amb les regles noves.
  - Desapareix `sizeStats`.
- [x] Pantalla:
  - A la dreta de cada intent, dues pistes en números (`Clues`): verd, de traç continu, per a les que són al lloc, i blau, de traç de guions, per a les d'un altre lloc. Un zero queda apagat. Les fitxes ja no porten marc.
  - Tocar un intent validat el copia a la fila activa (`copyGuess`, es pot desfer), i el missatge ho recorda.
  - El faristol té dues files de cinc.
  - Desapareixen el selector de mida, la mida de la barra i la taula «Per mida».
  - «Com es juga» té un exemple nou amb el lila (2 al lloc i 1 en un altre lloc) i el pas de copiar.
  - La classificació accepta el repte del dia (n'hi ha un de sol).
- [x] Calibratge (`tools/remicodi-calibratge.ts`, amb pistes agrupades o per fitxa, uns 16 s):

  | Configuració | Principiant | Intermedi | Avançat |
  | --- | --- | --- | --- |
  | El joc (10 fitxes, agrupades) | 13,14 intents (33,2 %) | 5,44 | 5,25 |
  | 8 fitxes, agrupades | 9,16 (55,9 %) | 4,86 | 4,70 |
  | 10 fitxes, marc per fitxa | 5,43 (88,1 %) | 4,28 | 3,83 |
- [x] Música:
  - S'han tret «Música infinita» (`MusicScreen.tsx`, la vista `musica` i l'enllaç de Configuració → So), el registre de peces, les preferides, el MP3 i el compositor `radioambient.js`, que només feia servir aquesta pantalla.
  - El piano ja no desa les llavors: `freshSeed` només en recorda 50 a la memòria de la sessió.
  - En obrir l'app, `forgetComposedMusic` esborra les claus on es desaven peces (`remigi:musica-registre`, `-vistes`, `-darrer` i `remigi:piano-llavors`). Només queda `remigi:musica` (sí/no, volum i edat).
- [x] Proves:
  - Unitàries: el motor amb 10 fitxes i el lila, les pistes agrupades, el desat `v2` i el pas del `v1`, l'exemple de l'ajuda, les preferències de la música i l'esborrat, i la llavor sense desar.
  - Navegador: `remicodi.spec.ts` comprova les pistes en números, copiar i desfer, el lila en dues files de cinc, que no hi ha selector de mida i la ratxa amb el desat vell. `modes.spec.ts` comprova que no es desa cap peça, i `tutorial.spec.ts`, que no hi ha «Música infinita».
- [x] `npm run typecheck` i `npm test` en verd (core 176 proves, web 890 i 7 omeses; n'han sortit les del registre de música i de les mides).
- [x] Execució completa de les proves de navegador en escriptori i mòbil: 388 superades i 18 omeses, cap fallada.
- [x] Captures del RemiCodi a 390 × 844, 360 × 640 i 1280 × 800 amb tres intents, una anotació i una còpia, i de «Com es juga».

Problemes trobats

- El primer dia de les regles noves, qui ja hagués publicat el repte d'abans no pot publicar el nou: Firestore admet un document per compte i dia, i les regles no canvien.
- A 360 × 640 les pistes fan uns 16 px de diàmetre. Es llegeixen, però són justes.
- El navegador de Playwright del projecte no és el preinstal·lat a l'entorn. Les proves s'han executat amb una configuració local temporal que apunta a `/opt/pw-browsers/chromium` i que no s'ha desat.

### RemiCodi: tornen els marcs a cada fitxa, amb el botó ✓ i el consell de les tres verdes · 16 de desembre de 2026

Demanat pel jugador: preferia els marcs verd, blau i vermell a cada fitxa que les pistes agrupades, i va preguntar si quan ja en tens tres al lloc es fa pesat anar provant la quarta d'una en una. Es manté la resta de l'entrega anterior: 10 fitxes amb el lila, 8 intents, copiar un intent, les anotacions manuals i un sol repte diari.

- [x] Motor (`remicodi/codi.ts`):
  - Cada fitxa torna a tenir el seu marc (`tileHints`). Desapareix `groupedHints`.
  - Nova `knownGreens(secret, guesses)`: les fitxes que ja han tingut marc verd en algun intent, cadascuna a la seva casella, i la resta buides.
- [x] Pantalla:
  - Les fitxes dels intents validats tornen a portar el marc (`cd-marc`), dins del botó que copia l'intent. Desapareix `Clues`.
  - Botó ✓ a la dreta de la fila activa, amb forma de casella i marc verd, només quan hi ha alguna verda coneguda. Posa les verdes a la fila (es pot desfer) i queda apagat si la fila ja les té. Les altres files hi guarden un espai buit, perquè el tauler no canviï d'amplada.
  - Al tauler gran de l'ordinador, l'espai entre fitxes i entre files creix amb la mida de les fitxes perquè els marcs no es toquin. La fila copiable ja no hereta l'espai de la fila (`gap: inherit`).
  - «Com es juga»: l'exemple torna als tres marcs, d'un en un, i hi ha dos passos nous: copiar o posar les verdes, i el consell «amb tres al lloc, aparta-les i juga quatre fitxes noves alhora». Les regles ho expliquen també.
- [x] Desat: el text per compartir torna a portar el marc de cada fitxa en ordre, i l'historial exportat diu `hints: 'per fitxa'`. La clau (`v2`) i la llavor dels faristols diaris no canvien.
- [x] Calibratge (`tools/remicodi-calibratge.ts`): el joc torna a ser el marc per fitxa (principiant 5,43 intents i 88,1 % amb 8; intermedi 4,28; avançat 3,83). Es conserven les pistes agrupades amb 10 i amb 8 fitxes per comparar.
- [x] Documentació: `docs/REMICODI.md` (regles, pantalla, botó ✓, secció «Quan en tens tres al lloc», calibratge i dificultat) i `docs/REMICODI-CALIBRATGE.md` regenerat.
- [x] Proves:
  - Unitàries: `knownGreens` (junta les verdes de tots els intents i no diu res que els marcs no hagin dit), compartir per fitxa i l'exemple de l'ajuda.
  - Navegador: el marc a cada fitxa, en ordre; copiar i desfer; el botó ✓ (no hi és sense verdes, posa les de tots els intents, queda apagat i es pot desfer); i els passos de l'ajuda.
- [x] `npm run typecheck` i `npm test` en verd (core 176 proves, web 891 i 7 omeses).
- [x] Proves de navegador en escriptori i mòbil: 33 del RemiCodi superades (1 omesa). L'execució completa es va aturar pel límit de temps quan en faltaven unes poques de `tv.spec.ts` i `tutorial.spec.ts`. Fins aleshores, 382 superades, 18 omeses i cap fallada; aquests dos fitxers s'han tornat a executar a part (22 superades).
- [x] Captures a 390 × 844, 360 × 640 i 1280 × 800 amb tres intents (l'últim amb tres al lloc), amb el botó ✓ premut i del consell de «Com es juga».

Problemes trobats

- El consell de les tres verdes es basa en un càlcul fet a mà (amb sis candidates, 3,5 intents de mitjana d'una en una i uns 2 jugant-ne quatre alhora), no en el simulador.
- Les proves de navegador s'han executat amb la configuració local temporal que apunta a `/opt/pw-browsers/chromium`, que no s'ha desat.

### RemiCrack del dia (en proves) · 16 de desembre de 2026

Demanat pel jugador, amb una especificació completa: un repte diari, el mateix per a tothom, independent del camí del RemiCrack. Té 15 jugades per fer tants punts com es pugui, el faristol compacte de tres fitxes obert des de la primera jugada, i una classificació pròpia. Queda en proves: la ruta porta `noindex` i no és al `sitemap.xml`; la fusió i la publicació esperen les proves de joc. Regles i detalls: [docs/REMICRACK-DIA.md](docs/REMICRACK-DIA.md).

- [x] Motor pur (`apps/web/src/remicrackdia/`):
  - `regles.ts`: tots els paràmetres, també els comodins `JOKERS` (2 · 48 · 2 · 1).
  - `motor.ts`: les combinacions amb comodí, les línies senceres que s’esborren, la gravetat per trams, les previsions, el faristol, la conversió del comodí, el desbloqueig, les ajudes i `replay`.
  - `diari.ts`: la forma i les llavors del dia, i les partides d’entrenament.
  - `desat.ts`: el desat per accions, un intent, l’historial i compartir.
  - `ranking.ts`: el dia i la setmana, amb els empats.
  - `so.ts` i `noms.ts`.
  - Es reutilitzen les peces, la graella, `familyLayout`, `applyGravity`, `createRng`, `Faristol` (`compact`) i `useGridSwipe` del RemiCrack. El mapa no canvia.
- [x] Pantalla:
  - `RemicrackDiaScreen.tsx`: intercanvi per arrossegar o toc i toc, baixada del faristol per toc o arrossegant, i la seqüència brillantor → pols blanc → punts → caiguda, amb una nota per pas.
  - `RemicrackDiaAjuda.tsx`: «Com es juga», amb exemples i la baixada de l’historial.
  - `RemicrackDia.css`: el comodí lila amb estrella, el moviment reduït i la mida segons la pantalla.
  - Resultat amb `ResultWindow` (secció `remicrackdia`, les quatre dades més petites perquè «Quartets» hi càpiga a 390 px) i entrenament il·limitat.
- [x] Accés:
  - L’enllaç «RemiCrack del dia» a l’inici, sota «RemiCodi», amb el mateix estil (`.inici-mes-jocs` en columna).
  - La ruta `/remicrack-del-dia/` (`vite.config.ts`, `sw.js`, `shareUrl.ts`), amb `noindex`.
- [x] Classificació:
  - Pestanyes «Avui», «Ahir» i «Setmana» a Classificacions (`RemicrackDiaBoard.tsx`), i publicació voluntària amb Google.
  - Col·leccions `remicrackdia/{dia}/resultats` i `remicrackdiaSetmana/{dilluns}/jugadors` (`firestore.rules`, `cloud/firebase.ts`). No calen índexs nous.
  - `firebase.json` per a l’emulador i `tools/remicrack-dia-regles.mjs`: 20 comprovacions superades.
- [x] Simulació (`tools/remicrack-dia-simulacio.ts`, 42 dies, `docs/REMICRACK-DIA-SIMULACIO.md`):
  - Amb un comodí cada 48, la millor jugada visible fa 903,8 punts de mitjana i a l’atzar, 477,4.
  - Amb 32 la puntuació puja un 2,4 % i amb 64 baixa un 1,2 %; es manté 48.
  - Sempre hi ha una baixada possible i no hi ha hagut cap desbloqueig.
- [x] Proves:
  - Unitàries: 31 del motor (`motor.test.ts`) i 13 del dia, el desat i la classificació (`diari.test.ts`).
  - Navegador: `remicrack-dia.spec.ts`, set proves × escriptori i mòbil.
  - `shareUrl.test.ts` amb la ruta nova, i `dia.spec.ts` amb la pestanya nova de la classificació.
- [x] `npm run typecheck` i `npm test` en verd (core 176 proves, web 935 i 7 omeses).
- [x] Execució completa de les proves de navegador en escriptori i mòbil: 402 superades, 18 omeses i 2 fallades. Les dues fallades (`dia.spec.ts`, la llista de pestanyes de la classificació) eren per la pestanya nova: s’hi ha afegit «RemiCrack del dia» i els seus períodes, la de «RemiCrack» es busca pel nom exacte, i ara passen.
- [x] Captures a `docs/remicrack-dia/` (360 × 640, 390 × 844, 820 × 1180 i 1440 × 900, l’inici, una baixada del faristol, les darreres jugades i el resultat).
- [x] Documentació: `docs/REMICRACK-DIA.md`, `docs/REMICRACK-DIA-SIMULACIO.md` i la secció del RemiCrack del dia a `docs/FIREBASE.md`.

Problemes trobats

- Les regles noves de Firestore no són a la consola. Fins que es publiquin, la classificació del RemiCrack del dia dona `permission-denied`; el joc funciona igual.
- L’emulador ha provat les regles amb escriptures per lots, no la transacció del client (`publishRemicrackDia`).
- L’intent únic és local: esborrar les dades del navegador permet tornar a jugar el repte, però no tornar a publicar.
- Les proves de navegador s’han executat amb la configuració local temporal que apunta a `/opt/pw-browsers/chromium`, que no s’ha desat.
- A la integració contínua de la PR, la prova dels 21 estils del piano (`piano.test.ts`) va superar el límit de 5 s (5,7 s). Ara té un límit propi de 30 s, i la prova no canvia.

### RemiCrack: l’intercanvi s’acaba abans que res esclati, el motiu ja no desapareix i efectes més suaus a la tauleta · 16 de desembre de 2026

Demanat pel jugador: a la tauleta la imatge se saturava, i de vegades, en fer l’intercanvi, les dues peces desapareixien abans d’acabar i tot començava a esclatar a batzegades. Proposava que anés més lent perquè els efectes es veiessin millor.

- [x] Diagnòstic, amb una tauleta simulada (820 × 1180, densitat 2, CPU 4 vegades més lenta, gravació i registre de classes):
  - El parpelleig del motiu canviava el fons de la fitxa entre el blanc i `var(--rc-fons)`, una variable que no existeix. A la meitat de cada parpelleig el fons quedava transparent: les peces que acabaven de fer la jugada desapareixien i tornaven en blanc.
  - El càlcul de la jugada (`playMove`) s’executava 24 ms després del toc i aturava el navegador abans de pintar el lliscament. Les peces canviaven de casella quan havia passat el temps previst, no quan havien acabat de lliscar.
  - La brillantor de cada peça que esclata era un filtre (`brightness(1.65)`) animat, que es torna a pintar a cada fotograma, i els raigs eren gairebé blancs, amb un halo ample.
- [x] Seqüència (`RemiCrackScreen.tsx`):
  - `afterPaint`: el càlcul de la jugada espera que s’hagi pintat l’inici del lliscament.
  - `afterSlide`: les peces canvien de casella quan les animacions del lliscament han acabat de debò, no abans del temps mínim, i amb un límit de 0,7 s per si el navegador no avisa.
  - Després, un respir de 0,12 s abans del motiu (`SETTLE_MS`), i 0,16 s més entre la caiguda d’un pas i el següent de la cadena (`STEP_REST_MS`).
  - `FX_TIME` passa d’1,15 a 1,3.
  - Una generació que canvia a `clearTimers` impedeix que una jugada que es deixa a mitges continuï.
- [x] Estils (`RemiCrack.css`):
  - Motiu: la peça s’aixeca una mica, porta un marc clar i el seu reflex s’encén i s’apaga a poc a poc. No es toca el fons ni el número. Desapareixen `remicrack-motiu-num`, `-num-groc`, `-forma` i `-dau`.
  - La llum de les peces que esclaten i de les que reben l’impacte és el reflex (`::after`) que s’encén. Ja no s’anima cap filtre de brillantor.
  - Raigs més suaus: el centre, al 68 % (abans al 90 %), i un halo més petit.
  - Amb menys moviment, cap d’aquestes animacions noves.
- [x] Mesura després dels canvis: a velocitat normal, el lliscament acaba, la peça es queda quieta a la casella i el motiu comença uns 0,15 s després. Amb la CPU 4 vegades més lenta l’ordre es manté.
- [x] Documentació: `docs/REMICRACK.md`, «Animacions, estrelles i so».
- [x] `npm run typecheck` i `npm test` en verd (core 176, web 935 i 7 omeses).
- [x] Proves de navegador:
  - `remicrack.spec.ts`, `remicrack-app.spec.ts` i `remicrack-apren.spec.ts`: 79 de 80. Ha fallat una vegada «elements: el nivell 4 estrena el comodí», en mòbil; després ha passat 8 de 8.
  - `remicrack-dia.spec.ts`: 14 de 14.

Problemes trobats

- La prova «elements: el nivell 4 estrena el comodí» falla de tant en tant en mòbil (1 de 3 en una tanda, 0 de 8 en la següent). No toca cap animació: és la pantalla d’entrada del nivell.
- No s’ha provat en una tauleta física. La simulació alenteix la CPU, però no la targeta gràfica.
- Les proves de navegador s’han executat amb la configuració local temporal que apunta a `/opt/pw-browsers/chromium`, que no s’ha desat.

### RemiGlífic (en proves) · 16 de desembre de 2026

Demanat pel jugador, amb una especificació completa i un catàleg de 365 partides: un enigma diari en què cal buidar el faristol en tres jugades de dues fitxes, amb una sola parella possible a cada jugada, i dos robots que hi intervenen entre jugada i jugada. La branca queda a punt de revisar. La fusió, la publicació i els canvis al Firebase de producció queden per més endavant. Regles i detalls: [docs/REMIGLIFIC.md](docs/REMIGLIFIC.md).

- [x] Lògica pura (`apps/web/src/remiglific/`):
  - `fitxes.ts`: les 32 fitxes, els codis del catàleg (V, B, G, N) i les màscares de 32 bits (bit 31 sense signe).
  - `solver.ts`: el cercador exacte de les 124 combinacions, amb memòria cau per conjunt.
  - `cataleg.ts`: llegeix el catàleg, reconstrueix els vuit estats i rebutja els catàlegs corruptes, indicant el registre i el pas.
  - `verificacio.ts`: una sola parella vàlida per torn, sense aportacions independents ni simples prolongacions, i la forma canònica (24 permutacions de colors × inversió de números).
  - `calendari.ts`: el 16-12-2026 és el dia 1, el càlcul es fa en mòdul positiu sobre dates civils, permet catàlegs futurs amb data d'entrada en vigor, i fixa els rivals per data.
  - `partida.ts`: dues fitxes per torn, només tornen al faristol les baixades aquest torn, desfer, confirmar, els robots que porten la taula a la referència, les pistes, els moviments i la validació del desat.
  - `desat.ts`: el desat per acció, un resultat per dia, la mitjanit, la ratxa i el text compartit sense la solució.
  - `ranking.ts` i `so.ts`.
  - El catàleg és a `cataleg/RemiGlific-365.json` i es baixa a part.
- [x] Pantalla:
  - `RemiglificScreen.tsx`: arrossegar o tocar, «0 de 2», Desfés, Pista (dos nivells), Confirma/Acaba, els robots animats amb la fitxa que entra destacada, el rellotge actiu i el `ResultWindow` (secció `remiglific`).
  - `RemiglificAjuda.tsx`: «Com es juga», que només s'obre si es demana.
  - `Remiglific.css`.
- [x] Accés:
  - Només el nom «RemiGlífic», petit, al costat del RemiCodi (`.inici-mes-jocs-fila`), o a sota en pantalles de menys de 22rem.
  - La ruta `/remiglific/` (`vite.config.ts`, `sw.js`, `shareUrl.ts`, `App.tsx`, càrrega diferida), amb `noindex` i fora del `sitemap.xml`.
- [x] Classificació:
  - «Avui» i «Ahir» a Classificacions (`RemiglificBoard.tsx`). L'ordre és pistes, moviments i temps, i quan coincideixen tots tres hi ha empat.
  - `remiglific/{dia}/resultats/{uid}` a `firestore.rules` i `cloud/firebase.ts`. Es pot publicar avui o l'endemà, sense tauler ni faristols.
  - Si la connexió falla, el resultat queda pendent i es torna a publicar. No calen índexs.
  - `tools/remiglific-regles.mjs`, amb l'emulador: 21 de 21.
- [x] Eines:
  - `npm run remiglific:valida`: 365 partides, 1.095 torns humans, 1.460 intervencions i 8.030 parelles. Les 1.460 intervencions dels robots només allarguen una combinació, i no hi ha cap problema repetit.
  - `npm run remiglific:genera`: generador amb llavor, reproduïble. Amb la llavor 7, 8 partides superen el validador.
- [x] Proves:
  - Unitàries: 24 (`remiglific.test.ts`), més `shareUrl.test.ts`.
  - Navegador: `remiglific.spec.ts`, amb 12 proves en escriptori i mòbil, més mòbil estret, tauleta i escriptori amb mides fixes. `dia.spec.ts` inclou la pestanya nova.
- [x] `npm run typecheck` i `npm test` en verd: core 176 proves; web 959, més 7 omeses.
- [x] `npm run build` correcte.
- [x] Execució completa de les proves de navegador en escriptori i mòbil: 428 superades, 22 omeses i 2 fallades.
  - Les dues fallades eren la mateixa prova de `remicrack-dia.spec.ts`. Comprovava que «RemiCrack del dia» estava centrat sota «RemiCodi», però ara està centrat sota la fila «RemiCodi · RemiGlífic».
  - La prova ara compara amb el centre de la fila. Després, `remicrack-dia`, `remiglific`, `remicodi` i `inici` passen: 75 superades, 5 omeses.
- [x] Captures de comprovació en 360 × 640, 820 × 1180 i 1440 × 900. Al mòbil, la taula, el faristol i els botons hi caben sense desplaçar la pàgina.
- [x] Documentació: `docs/REMIGLIFIC.md`, la secció del RemiGlífic a `docs/FIREBASE.md` i el `README.md`.

Problemes trobats

- En tornar al repte d'ahir amb «Acaba’l», la pantalla es muntava un instant amb la partida carregada del dia d'avui i podia desar una partida nova sobre la d'ahir. Ara no es mostra res fins que la partida carregada és la del dia triat (`RemiglificScreen.tsx`). La prova de navegador «a mig repte d’ahir» ho comprova.
- El generador omplia el `Map` de la memòria cau (amb un límit d'uns 16 milions d'entrades) quan generava moltes partides seguides. Ara buida la memòria cau quan arriba a 4 milions de conjunts.
- Al principi, el generador triava qualsevol repartiment vàlid i les solucions de referència movien fins a 10 fitxes de la taula. Ara tria el repartiment que en mou menys i limita la solució a 2, 4 i 5 fitxes per jugada. Cada partida tarda uns 10 s, i una sèrie de 365, aproximadament una hora.
- La dificultat percebuda no s'ha mesurat amb jugadors. La validesa matemàtica de les 365 partides sí que està comprovada.
- Les regles noves de Firestore no són a la consola. Fins que es publiquin, publicar i llegir la classificació del RemiGlífic donen `permission-denied`, però el joc funciona igual.
- Les proves de navegador s'han executat amb la configuració local temporal que apunta a `/opt/pw-browsers/chromium`. No s'ha desat.

### RemiCodi de 15 fitxes amb la regla de les descobertes (s'activa el 17 de desembre de 2026) · 16 de desembre de 2026

Encàrrec: «Millora remicodi», amb l’especificació de les 15 fitxes. La fusió, la publicació i el canvi de les regles de Firebase a producció queden per més endavant.

- [x] Motor (`apps/web/src/remicodi/codi.ts`):
  - `CODE_NUMBERS = 3` i `TILE_COUNT` derivat (15). `CODE_LENGTH = 4` i `MAX_TRIES = 8`.
  - Regles amb versió (`RULES`): la 2, de 10 fitxes i sense obligacions, i la 3, de 15 i amb la regla.
  - `RULES_V3_FROM = '2026-12-17'` i `dailyRulesVersion(day)`: tothom hi canvia a la mateixa mitjanit. Primer era una data provisional (`2027-01-01`); l'usuari va fixar l'activació per a l'endemà i va demanar la fusió.
  - Les identitats de les 10 fitxes no canvien (els tresos s'afegeixen al final).
  - Les 15 fitxes tenen un ordre diari i una llavor nous (`v3`). Els reptes i les llavors de 10 fitxes són idèntics als d'abans: comprovat amb 6.000 dies i 2.000 llavors, i fixat en una prova.
  - `tileName`.
- [x] La regla, en funcions pures (`apps/web/src/remicodi/regles.ts`):
  - `knowledgeOf` a partir de les pistes visibles (mai del faristol), `minDiscovered`, `canOmit`, `placementIssue`, `changeIssue`, `rowIssue`, `validationError`, `startRow`, `autoSlot`, `sanitizeRow` i `tileState`.
  - Els missatges en català i el text «Ja en saps tres…».
- [x] Desat i classificació:
  - `GameSpec.rules`. El desat `remigi:remicodi:v3` llegeix el v2 sencer (com a regles 2) i continua migrant el v1.
  - Es descarten els intents il·legals. La fila i el «Desfés» passen per la regla, i no es reprèn un repte amb unes regles que no són les del seu dia.
  - L'historial té `version: 3` i les regles de cada versió.
  - Els documents dels dies de 15 fitxes porten `rules: 3`. La classificació només llegeix els de les regles del dia.
  - `firestore.rules` (només al repositori): `rules: 3` és obligatori des del `'20261217'` i està prohibit abans. `tools/remicodi-regles.mjs`, amb l'emulador: 9 de 9.
- [x] Pantalla (`RemicodiScreen.tsx`, `RemicodiAjuda.tsx`, `RemicodiPeces.tsx` i `Remicodi.css`):
  - Faristol de 3 × 5.
  - Tocar, arrossegar, intercanviar, copiar, ✓, buidar i desfer passen per la regla, amb un missatge breu si l'acció no es pot fer.
  - Després de validar, les verdes ja són a la fila nova. Són fixes amb 1, 2 o 4 descobertes; amb 3 es poden retirar.
  - Senyals al faristol: ✓ verda, ↔ blava ressaltada, un punt per a les noves, ratlla i enfosquit per a les vermelles i una ratlla daurada per a les que són a la fila. Les anotacions es mantenen a part.
  - El missatge d'estat diu què demana la fila.
  - «Com es juga» nou, amb l'exemple animat de l'excepció de les tres. Surt sol una vegada (`remigi:remicodi:ajuda:v3`). El de 10 fitxes es manté per als reptes d'abans.
- [x] Mode de prova `?regles=15`, sense tocar el repte del dia: partides a l'atzar de 15 fitxes, dura la sessió i es tanca amb `?regles=10`.
- [x] Calibratge (`tools/remicodi-calibratge.ts`, en 3 min 20 s): els 32.760 faristols, i cada intent es comprova amb el validador.
  - La referència dona exactament 1, 44, 491, 2.571, 8.126, 15.259, 6.268 i 0 (mitjana 5,73584, màxim 7).
  - Intermedi: 6,22 (89,8 % amb 8). Principiant: 6,23 (89,8 %). Principiant sense la regla: 9,81 (41,4 %). Joc de 10: intermedi 4,28 i principiant 5,46.
  - `docs/REMICODI-CALIBRATGE.md`, regenerat.
- [x] Proves:
  - Unitàries: `regles.test.ts` (19), i `codi.test.ts`, `desat.test.ts` i `RemicodiAjuda.test.ts` al dia.
  - Navegador: `remicodi15.spec.ts`, amb 11 proves en escriptori i mòbil, i `remicodi.spec.ts` fixat a 10 fitxes.
- [x] `npm run typecheck` i `npm test` en verd: core 176; web 989, més 7 omeses. `npm run build` correcte.
- [x] Totes les proves de navegador: 449 superades, 23 omeses i 2 fallades.
  - Les dues fallades (`actualitzacio.spec.ts` i la portada de `remicrack.spec.ts`, a l'escriptori) s'han executat mentre el calibratge ocupava el processador. Soles, passen totes dues (4 de 4).
- [x] Amb la data d'activació definitiva (17 de desembre), tot de nou:
  - typecheck i `npm test` en verd;
  - l'emulador de Firestore, 9 de 9;
  - totes les proves de navegador: 451 superades, 23 omeses i cap de fallada.
- [x] Captures a 360 × 640, 768 × 1024 i 1280 × 800: tot hi cap sense desplaçament.
- [x] Documentació: `docs/REMICODI.md`, `docs/FIREBASE.md` (el canvi pendent) i `README.md`.

Problemes trobats

- La primera versió del calibratge tardava més d'una hora: el principiant revisava els 32.760 codis amb el validador complet a cada torn. Ara la legalitat es calcula un cop per torn i les màscares de bits descarten els candidats impossibles abans de calcular els marcs. El resultat és el mateix i tarda 3 min 20 s.
- Amb alguns faristols, triar sempre la primera fila legal en ordre lexicogràfic porta a la solució abans del vuitè intent. La prova de navegador de la derrota fa servir un dia en què aquest recorregut falla vuit vegades. Que es pot perdre ho mostra el calibratge (el principiant no resol el 10,2 %).
- El repte de 15 fitxes és més difícil que el de 10: un jugador intermedi perd un de cada deu. Cal revisar les dades reals després de l'activació.
- Pendent: publicar les regles de Firestore a la consola abans de la mitjanit del 16 al 17 de desembre. Sense elles, la classificació del RemiCodi de 15 fitxes dona `permission-denied`; el joc funciona igual.
- Les proves de navegador s'han executat amb la configuració local temporal que apunta a `/opt/pw-browsers/chromium`. No s'ha desat.

### RemiCrack · Pantalles i rendiment (2026-12-17) ✅ Feta

- [x] Reproduir el desbordament de la partida a 1024 × 768 i 360 × 640 i l'encongiment del tauler a 844 × 390.
- [x] Mesurar per separat el camí i les animacions del tauler. Passar a lleuger si hi ha batzegades recurrents i oferir la tria a «Com es juga».
- [x] Evitar el solapament de la caiguda i l'esclat a les cascades. Reduir els reflexos, els filtres i la resolució de les espurnes en pantalles tàctils.
- [x] Ajustar la safata a l'espai disponible i passar els controls al lateral en horitzontal.
- [x] Comprovació de tipus i compilació correctes. 176 proves de motor i 995 de web superades, 7 omeses. 12 casos de navegador seleccionats superats entre escriptori i mòbil, amb rotació, faristol, ajudes, objectiu, presentació i continuació de la partida.

Problemes trobats

- [2026-12-17] Una fitxa acabada de caure conservava la classe de caiguda durant el següent esclat. Reproduït amb Chromium tàctil a 1024 × 768, densitat 1,5 i CPU alentida quatre vegades. En repetir la jugada, el solapament desapareix, es mantenen els 7.115 punts i 19 moviments i les animacions en repòs passen de 70 a 7 en complet i a 0 en lleuger. Prova simulada, sense tauleta física.
- [2026-12-17] El límit local de cinc segons de Vitest s'ha superat a la prova de la millor pista del RemiCrack del dia. La suite web passa amb `npm test -w @remigi/web -- --maxWorkers=3 --testTimeout=25000`. La presentació de Nadal al mòbil ha esgotat el temps en una recàrrega simultània a la compilació. Repetida per separat, passa en tots dos formats. Cap canvi als límits del projecte.

### RemiCrack · Gràfics a la configuració general (2026-12-17) ✅ Feta

- [x] Afegir «Gràfics del RemiCrack» a «Configuració → Aspecte» i compartir el selector amb «Com es juga» dins del nivell. Es respecta la tria de cada aparell.
- [x] Verificar la compilació, els tipus i quatre casos de navegador en mòbil i escriptori. La preferència es conserva en recarregar i es torna a mesurar en triar «Automàtics».

Problemes trobats

- [2026-12-17] Costava trobar el selector perquè calia obrir un nivell. Ara es pot ajustar abans d'entrar al mapa.
- [2026-12-17] En una pantalla de 320 píxels la capçalera eixamplava la configuració. S’han ajustat els marges i la mida dels controls, amb una prova de desbordament. Selector verificat en tots dos sentits a 320, 390, 768 i 1.024 píxels d’amplada.

### RemiCrack · Les selfies del Remi (2026-12-17)

- [x] Afegir vint il·lustracions, el mosaic de 600 píxels, la miniatura al rètol, els cinc colors de l'avatar, el marc segons les estrelles, el gir amb el conte i la descàrrega o compartició.
- [x] Recuperar les postals dels capítols superats, mantenir el color en completar les noves, sumar cada nivell i cofre un sol cop i permetre obrir els cofres oblidats des de l'àlbum.
- [x] Comprovar tipus, compilació, migració al nivell 46, llibre al nivell 310 i fusió del desat. Les proves de navegador utilitzen perfils simulats.

Problemes trobats

- [2026-12-17] No hi ha historial del color ni de la data de les antigues postals. Es conserva el color de la primera importació i se n'omet la data. L'avís de les selfies s'ha desplaçat perquè no tapi el botó de jugar.
- [2026-12-17] La prova del càlcul de pistes diàries ha excedit 5 segons en paral·lel. En repetir la suite web amb tres treballadors i 25 segons per prova han passat 1.014 proves, amb 7 omeses, i també 176 del motor. No s'han modificat els límits del projecte.

### RemiCrack del dia · Colors de l’entrenament (2026-12-17)

- [x] Reservar el fons intens del 3 per a tota l'escala a les partides a l'atzar. Identificar l'1 en verd menta, el 2 en groc crema i el 3 en rosa, amb un contorn fosc. El comodí conserva l'estrella blanca.
- [x] Comprovar el tauler, el faristol i les previsions en quatre mides de pantalla simulades. Comparar els estils del repte diari i de l'aventura abans i després amb els mateixos taulers. Afegir una prova del canvi de modalitat i del retorn al repte.
- [x] Compilació i proves locals del motor i de la web superades (176 i 1.014 respectivament, amb 7 omeses a la web).

Problemes trobats

- [2026-12-17] En el fons daurat, el 2 es confonia amb la llum de la fitxa. S’ha aclarit el to crema i s’ha mantingut el contorn fosc també a les previsions.

### RemiCrack del dia · Formes i coincidències als entrenaments (2026-12-18)

- [x] Només a les partides a l’atzar, distingir l’1 rodó, el 2 quadrat amb els cantons arrodonits i el 3 hexagonal. Xifres grans blanques amb contorn i quatre fons intensos. Mateix criteri al faristol, les previsions, l’arrossegament i els exemples de l’ajuda.
- [x] Ressaltar les altres fitxes del tauler del mateix valor en triar una fitxa del tauler o del faristol. Excloure els comodins, les pistes i les cascades. El ressaltat no calcula jugades ni consumeix ajudes.
- [x] Comparar el repte diari i el primer nivell de l’aventura amb la versió anterior i comprovar els tocs en Chromium tàctil simulat. Verificació visual en quatre mides de pantalla. 176 proves unitàries del motor i 1.015 de la web superades, amb 7 omeses.

Problemes trobats

- [2026-12-18] El retall hexagonal amagava la vora de selecció. La selecció groga i el destí verd de la pista es dibuixen a la casella, que manté tota la superfície de toc. La llum dels números iguals segueix la silueta de la fitxa.

### RemiCrack del dia · Fitxes quadrades amb més brillantor (2026-12-18)

- [x] Recuperar el disseny anterior de l’entrenament per al repte del dia i les partides a l’atzar. L’1 és menta, el 2 crema i el 3 rosa. Retirar les siluetes i el ressaltat de coincidències en tocar una fitxa.
- [x] Afegir un reflex fix sota les xifres i una resplendor suau al número. Conservar el contorn fosc i els quatre colors de fons per distingir les escales.
- [x] Comparar els taulers en quatre mides de pantalla simulades i verificar que no canvien els comodins ni l’aventura. Compilació i proves unitàries superades (176 del motor i 1.015 de la web, amb 7 omeses).

### RemiCrack del dia · Gradació original i números blancs (2026-12-18)

- [x] Recuperar al repte i a les partides aleatòries els fons, les vores i els números blancs del RemiCrack original. Cada color té tres tons, de l’1 més clar al 3 més intens.
- [x] Mantenir el reflex fix sobre el fons de cada valor. Retirar els colors de les xifres i les variables que forçaven el to intens en totes les fitxes.
- [x] Comparar els dotze fons, les vores i les xifres amb els mateixos taulers d’abans de la #252. Comprovar els comodins i el primer nivell de l’aventura. Actualitzar la prova de navegador de les dues modalitats.

### RemiCrack del dia · Nacre i reflexos només a l’atzar (2026-12-18)

- [x] A les partides aleatòries, donar a l’1 un centre nacrat i al 2 un reflex superior i un contorn fosc a la xifra blanca. Reforçar les vores amb el color de la fitxa sense afegir animacions.
- [x] Comparar els mateixos taulers abans i després. El 3, els comodins, el repte diari i l’aventura conserven els estils. Actualitzar la prova de canvi de modalitat.

Problemes trobats

- [2026-12-18] La prova comparava el radi de les cantonades de la previsió amb el d’una fitxa gran. S’ha corregit perquè compari el fons del mateix color i valor entre modalitats.

### RemiCrack del dia · Comptador de jugades (2026-12-18)

- [x] Ampliar la xifra de jugades del repte diari i de les aleatòries. Comptador daurat amb barra proporcional a les jugades disponibles i avís vermell a les tres darreres.
- [x] Comprovar la mida, l’espai de les previsions, el retorn al repte i el compte enrere fins a zero.

Problemes trobats

- [2026-12-18] En pantalles de poca alçada, les previsions se superposaven al marcador. El càlcul de l’espai té en compte la fila de botons del peu i les àrees segures. Els botons del peu comparteixen fila.

### RemiCrack del dia · Jugades immediates i combinacions llegibles (2026-12-18)

- [x] Actualitzar les jugades quan el motor accepta l’acció i sumar els punts amb cada escombrada. Fer saltar les xifres sense modificar les regles ni la puntuació.
- [x] Destacar els grups daurats i les escales turquesa durant 800 ms abans dels punts i les fitxes blanques. Mantenir una via curta amb moviment reduït.
- [x] Acords per als grups, arpegis per a les escales i sonar per a les eliminacions. Verificar en Chromium una cadena de cinc passos amb una sola jugada gastada i 2.035 punts finals.

Problemes trobats

- [2026-12-18] L’estrella blanca es perdia sobre les fitxes col·laterals. Ara s’enfosqueix amb les xifres. La prova comprova la suma i les fitxes blanques en un mateix fotograma per evitar llegir la cascada quan ja han caigut.

### RemiCrack del dia · Una pista per partida (2026-12-18)

- [x] Deixar un ús de Pista, Canvia-les totes i Cadenes ×2, i tres d’Intercanvi lliure al repte i a les aleatòries. Actualitzar la documentació.
- [x] Cobrir l’esgotament de la pista, el límit en reprendre una partida antiga i la disponibilitat de les ajudes en començar un entrenament.

### Següent repte als resultats (2026-12-18)

- [x] Enllaçar la partida del dia amb RemiDoku, RemiCodi, RemiGlífic i RemiCrack del dia, en aquest ordre. Cada resultat ofereix el següent joc independentment del punt d’entrada. La seqüència acaba al RemiCrack del dia.
- [x] Reutilitzar les miniatures i els colors de l’inici en un bàner horitzontal que es pot tocar sencer. Conservar les estadístiques i els controls de la finestra.
- [x] Verificar els quatre salts, la represa dels resultats i un tauler aleatori. Dotze proves de navegador en mòbil i escriptori superades, més les 176 del motor i 1.017 de la web (7 omeses).

### Classificació automàtica dels minijocs (2026-12-18)

- [x] En acabar un repte oficial, publicar el resultat amb l’àlies del compte quan la sessió de Google estigui a punt. RemiDoku, RemiCodi resolt, RemiGlífic i RemiCrack del dia. Exclosos l’arxiu i els entrenaments.
- [x] Conservar el primer resultat del compte, reintentar les pujades pendents dins del termini i refrescar les classificacions obertes. Retirar el botó de publicació manual.
- [x] Proves amb Firebase simulat i comprovacions al navegador en mòbil i escriptori. Sense escriure dades de prova a les classificacions reals.

### Preferències generals i menú del jugador (2026-12-18)

- [x] Agrupar aspecte, gràfics, música, temps, compte, ajuda i dades. Accessos directes al mòbil i dues columnes quan hi ha prou amplada.
- [x] Incorporar el volum, els efectes dels sis jocs i les preferències musicals pròpies de l’Aventura i del Tretigis. Activar, desactivar o repetir les demostracions dels quatre minijocs.
- [x] Retirar la tria de modalitats del perfil i del menú del jugador. Es manté a l’inici.
- [x] Comprovar tipus, 176 proves del motor, 1.024 de la web i 32 proves de navegador en mòbil i escriptori.

Problemes trobats

- [2026-12-18] La prova de la millor pista superava els cinc segons quan avaluava quatre taulers seguits. Cada llavor té ara el seu cas amb les mateixes comprovacions.

### Configuració simplificada (2026-12-18)

- [x] Retirar Compte i Ajuda de la configuració i de la navegació ràpida. Mantenir les indicacions dins de Partida i l’edició del nom i la sortida de Google al perfil.
- [x] Verificar la disposició de 320 a 1.024 píxels, tipus, proves unitàries i 16 proves de navegador en mòbil i escriptori.

Problemes trobats

- [2026-12-18] Les proves del faristol i dels comodins han superat el temps límit mentre s’executava el navegador. La suite completa ha passat en repetir-la sense canviar les proves.

### Perfil global del jugador (2026-12-18)

- [x] Integrar al perfil l’evolució dels jocs, 27 medalles i les insígnies de temporada sense modificar la dificultat del joc lliure ni les classificacions.
- [x] Mostrar l’activitat dels cinc reptes del dia en períodes de 7 o 28 dies i comparar resultats recents. Filtrar l’historial, amb accés a la revisió de la TV.
- [x] Documentar els criteris i les dades locals a docs/PERFIL.md. Comprovar tipus, 1.204 proves unitàries i 12 proves de navegador en mòbil i escriptori.

Problemes trobats

- [2026-12-18] La prova dels comodins ha superat el límit de temps amb el navegador en marxa. La suite unitària completa ha passat en repetir-la per separat.

### Icona pròpia de Remigi TV (2026-12-18)

- [x] Fer servir la mateixa icona vectorial de la portada als botons de revisió del final de partida i de l’historial. Comprovats els tipus, les proves unitàries i la revisió en mòbil i escriptori.

### Portada intel·ligent · ✅ Feta (2026-12-18)

- [x] Agrupar «Avui» i «Els meus jocs» amb dreceres i accés al tutorial a la capçalera. Compactar els bàners i adaptar els quatre minijocs a dues o quatre columnes.
- [x] Comptar els cinc resultats del dia, prioritzar els reptes a mitges, seguir la seqüència dels bàners finals i obrir el perfil amb el dia complet. Conservar les partides del RemiGlífic de dies anteriors.
- [x] Comprovar els tipus, 1.206 proves unitàries, 30 proves de navegador en mòbil i escriptori i la portada entre 320 i 1.280 píxels.

Problemes trobats

- [2026-12-18] La primera passada ha superat els 5 segons a la prova del faristol del RemiCodi. La suite completa ha passat en repetir-la sense canviar la prova ni el límit.

### RemiGlífic al mòbil · ✅ Feta (2026-12-18)

- [x] Aprofitar l’alçada visible al repte diari i al dau, compactar els marges de capçalera i controls i dimensionar les fitxes i els números segons l’espai útil del tauler.
- [x] Comprovar mides en vertical i horitzontal, incloses finestres de 320 × 568 i 568 × 320, i verificar les pistes i els controls. Tipus correctes, 1.206 proves unitàries i 44 proves de navegador del RemiGlífic superades.

Problemes trobats

- [2026-12-18] La segona pista en 320 × 568 retallava les últimes combinacions. S’ha limitat el panell desplaçable i el feltre adopta dues columnes quan queda més ample que alt.

### Lliga destacada i escales del RemiGlífic · ✅ Feta (2026-12-18)

- [x] Reservar una línia per a sis, set o vuit fitxes al RemiGlífic, amb una amplada comuna per a tot el tauler.
- [x] Situar la copa del món sota els minijocs, destacar la Lliga al perfil i obrir la jornada amb els rivals corresponents.
- [x] Desar tres partides de calibratge amb rivals adaptatius, començar una lliga per sota de l'estimació i permetre començar a la divisió C local. Conservar les temporades en curs i el palmarès, amb confirmació del reinici.

Problemes trobats

- [2026-12-18] En mòbils petits se superposaven el títol i els botons de la Lliga. La capçalera es reparteix en dues files.
- [2026-12-18] Una prova de comodins del RemiCrack del dia ha superat els 5 segons en paral·lel amb el navegador. Repetida la suite per separat sense canvis, han passat els tipus, 1.207 proves unitàries i 128 de navegador en mòbil i escriptori.

### Joc lliure i Repte a la portada · ✅ Feta (2026-12-18)

- [x] Il·lustrar el Joc lliure amb un trio de sets i el Repte amb una diana. Mantenir les dues columnes i alinear els botons des de 320 px.
- [x] Comprovar els tipus, 1.207 proves unitàries i 12 proves de navegador de la portada en mòbil i escriptori.

Problemes trobats

- [2026-12-18] Tres proves de RemiCodi i RemiCrack han superat els cinc segons amb el navegador en paral·lel. La suite completa ha passat per separat sense canviar les proves ni els límits.

### Pistes blanques del RemiDoku · ✅ Feta (2026-12-19)

- [x] Mostrar el número fix en blanc sobre fons transparent amb el marc daurat. Actualitzar les indicacions, la documentació i les proves visuals abans de col·locar la fitxa i després de reiniciar.
- [x] Tipus correctes i 22 proves de navegador del RemiDoku superades en mòbil i escriptori.

Problemes trobats

- [2026-12-19] Cinc proves alienes al RemiDoku han superat els cinc segons. Els cinc fitxers han passat amb un sol procés, sense modificar els límits.

### RemiQuatre al lloc de RemiCodi · ✅ Feta (2026-12-19)

- [x] Tauler 4 × 4, tres pistes amb marc blanc i dues solucions admeses.
- [x] Portada, bàners de resultats, enllaços, perfil i classificació del dia.
- [x] Verificar el motor, la navegació i els controls tàctils.

S'han verificat tots els 55.296 inicis amb el cercador. Cadascun admet dues solucions.
El repte del dia recorre el banc sencer abans de repetir-se. El dau manté el progrés a part.
Els enllaços antics `remicodi` i `remicode` obren `remiquatre`.

Han passat la comprovació de tipus, la compilació, 1.210 proves unitàries i 36 proves de
navegació en escriptori i mòbil. La suite unitària n'ha omès set.

Problemes trobats

- [2026-12-19] Compartir la classificació antiga hauria barrejat intents de codi i moviments.
  S'ha separat el desat i la col·lecció del RemiQuatre. Per activar la classificació al núvol
  queda pendent publicar el nou bloc de regles de Firestore indicat a `docs/FIREBASE.md`.
- [2026-12-19] En tornar una fitxa al faristol arrossegant-la, Chromium mòbil podia
  ometre el clic del toc següent. Ara es processa el toc en aixecar el dit i es descarta
  el clic duplicat. Verificat en emulació tàctil amb una prova de regressió addicional.

### RemiPonts, Altres jocs i primera obertura · ✅ Feta (2026-12-19)

El RemiPonts ocupa el quart bàner diari. El RemiCrack del dia manté la ruta, el desat,
l'entrenament i les classificacions al desplegable «Altres jocs», al final de l'inici.
Els set minijocs esperen que el jugador tanqui les instruccions abans de muntar la partida.
La preferència es desa per joc i navegador.

El banc del RemiPonts conté 365 cicles de quatre nivells amb 7, 6, 5 i 4 fitxes fixes.
La prova del motor resol cada tauler i verifica la unicitat i l'absència de caselles aïllades.
Comparteix el moviment i els controls del RemiQuatre, amb desat i índex propis.
Provats en mòbil i escriptori l'entrada, el segon accés, la prova d'hipòtesis, els errors,
la correcció d'un tauler ple, el resultat i el perfil.

Problemes trobats

- [2026-12-19] En afegir el desè joc al perfil faltava la icona corresponent. S'ha
  incorporat i s'ha comprovat el resum de cinc reptes fins i tot si també s'ha acabat
  el RemiCrack del dia. L'historial anterior conserva els reptes antics.
- [2026-12-19] Per activar la classificació en línia cal publicar a Firestore el bloc
  del RemiPonts documentat a `docs/FIREBASE.md`.

### Exemple dels ponts del RemiPonts · ✅ Feta (2026-12-19)

- [x] Les instruccions, l’ajuda i el bàner mostren el 2 vermell i el 4 vermell units.
  L’altre pont uneix el 2 blau i el 2 vermell. Verificat en mòbil i escriptori.
  Han passat la comprovació de tipus, la compilació i 1.212 proves unitàries.

Problemes trobats

- [2026-12-19] El 2 i el 3 suggerien una escala. El 4 deixa clar que n’hi ha prou
  de compartir color. Al bàner, el 4 negre manté vàlid el pont inferior.

### Retorn automàtic de les fitxes del RemiPonts · ✅ Feta (2026-12-19)

- [x] «Comprova» i la comprovació del tauler ple mostren només un marc vermell
  durant dos segons. Després, totes les fitxes incorrectes tornen al faristol
  en una sola operació que es desa i es pot desfer, sense afegir moviments.
- [x] Verificats el marc sense creu als 1.999 ms, el retorn als 2.000 ms, les
  fitxes correctes i fixes, la recàrrega i la victòria en mòbil i escriptori.
  Han passat els tipus, 1.212 proves unitàries i 11 proves de navegador.

Problemes trobats

- [2026-12-19] Aturar el rellotge de prova abans de carregar la pantalla impedia
  veure el tauler. Ara s'atura just abans de comprovar. Una prova de comodins
  del RemiCrack del dia ha superat el temps límit inicial i ha passat en repetir
  tota la bateria sense modificar el límit.

### Exemple sense pont al RemiPonts · ✅ Feta (2026-12-19)

- [x] La benvinguda i l’ajuda mostren el 3 negre al costat del 4 vermell sense pont.
  Es mantenen els ponts entre el 2 blau i el 2 vermell i entre el 2 i el 4 vermells.
  La separació és la mateixa entre totes les fitxes. Verificat a 320, 390 i 1.280 píxels.
  Han passat els tipus, 1.212 proves unitàries i sis proves de navegador del RemiPonts.

Problemes trobats

- [2026-12-19] L’exemple dibuixava un pont entre totes les fitxes. Ara comprova cada
  parella amb la regla del joc. S’ha escurçat l’ajuda per deixar lloc al dibuix.

## Altres jocs i evolució personal · ✅ Feta (2026-12-19)

- [x] A «Altres jocs» hi ha el RemiCrack del dia, el RemiCodi de 15 fitxes i el
  RemiSospita de sis sumes. Cada joc explica les regles la primera vegada.
- [x] Tots tres tenen estadístiques i medalles al perfil, sense publicar resultats
  ni formar part de les classificacions. Es conserven els cinc reptes d’Avui.
- [x] El RemiCodi llegeix també l’historial anterior. El RemiSospita compta una
  resolució per dia i separa els casos resolts amb el dau.
- [x] Tipus, 1.217 proves unitàries i 79 proves de navegador superades. Portada
  comprovada a 360 i 1.280 píxels.

Problemes trobats

- [2026-12-19] Les dues rutes del RemiCodi redirigien al RemiQuatre. Ara tornen
  a obrir el RemiCodi. S’ignoren les pujades pendents del RemiCrack del dia
  d’instal·lacions anteriors, sense esborrar resultats.

## RemiGraons a Altres jocs · ✅ Feta (2026-12-19)

- [x] Integrar els 60 reptes amb arribades ocultes, instruccions i desat local.
- [x] Mostrar gràfics d’evolució i ratxes al perfil sense enviar resultats a les classificacions.
- [x] Validar els 60 taulers amb solució única i resoldre’ls al navegador.
- [x] Verificar amb `npm run typecheck`, `npm test` (1.219 proves superades i 7 omeses)
  i 70 proves de navegador en mòbil i escriptori. S’han repetit les 26 de perfil,
  Altres jocs i RemiGraons després dels últims ajustos.

### Problemes trobats

- [2026-12-19] El prototip només desava un rècord per tauler. Ara es desen també
  els dies de victòria i els últims 60 resultats. Una repetició actualitza la
  corba sense duplicar el tauler ni el dia de ratxa.
- [2026-12-19] Els taulers tenen mides i pistes fixes diferents. El gràfic compara
  els segons per graó que calia col·locar i conserva el temps i les pistes de cada partida.

## Togans a Altres jocs · ✅ Feta (2026-12-20)

- [x] Afegir Togans al costat de RemiGraons, amb instruccions de primera partida,
  enllaç directe, sons i selector de reptes.
- [x] Preparar 60 taulers diferents de 6 × 6, amb sisos fixos molt pròxims i
  tots els uns ocults. Validar que cada repte tingui una única solució.
- [x] Conservar el progrés, els rècords, les ratxes i la corba personal del joc
  independentment de RemiGraons, fora de les classificacions i dels reptes del dia.
- [x] Superar `npm run typecheck`, `npm run build`, `npm test` (1.221 proves
  superades i 7 omeses) i 60 proves de navegador en mòbil i escriptori.
  Després de l’ajust visual s’han repetit les 12 d’Altres jocs, RemiGraons i
  Togans. També s’han resolt els 60 taulers al navegador en l’HTML autònom.

### Problemes trobats

- [2026-12-20] No hi ha prou disposicions diferents amb tots els sisos junts
  per fer 60 reptes únics. En 23 formen un sol grup i en 37 formen dos grups
  separats per una casella. Cap 6 queda aïllat.
- [2026-12-20] La prova del joc veí esperava un recompte de zero a la portada.
  Abans de la primera partida s’hi mostra «Juga». La prova comprova ara l’estat
  pendent i l’absència de cap desat de RemiGraons.

## Togans només avançat · ✅ Feta (2026-12-20)

- [x] Reproduir el recompte exhaustiu i carregar els 21 taulers avançats.
- [x] Ajustar el selector, el dau i el progrés personal al nou catàleg.
- [x] Verificar totes les solucions amb `node tools/togans-valida.mjs` i resoldre
  els 21 taulers al navegador en mòbil i escriptori. Superades 62 proves de
  navegador, el control de tipus, la compilació i 1.221 proves unitàries (7 omeses).

### Problemes trobats

- [2026-12-20] La mostra original de 60 taulers deixava fora un repte avançat.
  S’ha inclòs al número 14. Es conserven les regles de proximitat i la mateixa
  franja de dificultat. El joc utilitza un desat propi per no barrejar els
  números de repte amb els del prototip.
- [2026-12-20] Una prova de RemiCodi ha esgotat els cinc segons quan corria al
  mateix temps que Playwright. La bateria unitària completa ha passat en
  executar-la per separat, sense tocar el límit ni la prova.

## Togans Expert a Altres jocs · ✅ Feta (2026-12-20)

- [x] Recuperar els 20 reptes de la sèrie original, amb els números del 41 al 60.
- [x] Començar pel repte 59 i destacar amb una estrella els sis més exigents.
- [x] Comprovar l’historial, els dos catàlegs i totes les solucions.
- [x] Verificar amb `node tools/togans-valida.mjs`, `npm run typecheck`,
  `npm run build`, `npm test` (1.222 proves superades i 7 omeses) i 64 proves
  de navegador en mòbil i escriptori.

### Problemes trobats

- [2026-12-20] Els taulers avançats donaven almenys un primer pas obligat a
  cada repte. En 12 dels 20 experts no hi ha cap sortida evident. La simulació
  confirma els sis reptes marcats amb estrella.
- [2026-12-20] Els índexs antics identificaven altres taulers. El catàleg
  expert té un desat independent. L’historial mostra els resultats avançats,
  conserva les ratxes i identifica el número original de cada repte.

## Togans · 156 reptes nous del 61 al 216 · ✅ Feta (2026-12-20)

- [x] Reproduir la selecció, mesurar la dificultat i conservar els 20 reptes anteriors.
- [x] Incorporar els reptes, paginar el selector i mantenir els resultats i les medalles.
- [x] Comprovar les solucions, l’ordre i el joc en mòbil i escriptori.
- [x] Verificar amb `node tools/togans-valida.mjs`, `npm run typecheck`,
  `npm run build`, `npm test` (1.223 proves superades i 7 omeses) i 48
  proves de navegador. Els 176 taulers s'han completat en mòbil i escriptori.

### Problemes trobats

- [2026-12-20] Quatre dels 160 taulers que passen el filtre de tres colors
  ja formaven part dels 20 originals. S'han exclòs de l'ampliació i s'han
  ordenat els 156 nous per alternatives amb tres i quatre colors.
- [2026-12-20] En mòbil, l'últim toc del repte 216 podia activar també
  «Següent repte». Ara els tocs iniciats al tauler no travessen el diàleg.
  S'ha provat l'últim toc en cadascun dels 176 reptes.
- [2026-12-20] Fer que l'or depengués del total nou hauria retirat medalles.
  Es mantenen els 20 taulers per a l'or, els índexs del desat v3 i les ratxes.
- [2026-12-20] En executar les proves sobre una previsualització amb els
  temps reals dels bots, la prova de partida sencera superava el límit i una
  navegació a RemiCrack es va interrompre. S'ha repetit la bateria amb la
  configuració de Playwright del projecte.

## RemiSalts a Altres jocs · ✅ Feta (2026-12-21)

- [x] Afegir un joc nou amb una sola norma: saltar en línia recta a la primera
  fitxa que faci grup o escala. La fitxa que es deixa desapareix i cal buidar el tauler.
- [x] Generar 120 reptes amb solució única en dotze sèries, amb un mínim de
  cruïlles que creix (`npx tsx tools/remisalts-genera.ts`).
- [x] Enllaçar cada victòria amb el repte següent, amb estrelles, sèries i tres
  reptes pendents sempre oberts.
- [x] Integrar portada, enllaç directe, instruccions, so, perfil, medalles i
  memòria sense connexió, fora de les classificacions i dels cinc reptes d’Avui.
- [x] Verificar amb `npm run typecheck`, `npm run build`, `npm test` (1.231 proves
  superades i 7 omeses) i
  72 proves de navegador
  del joc nou, Altres jocs, RemiPonts, perfil i Togans. Els 120 reptes s’han completat en mòbil i escriptori.
  Detall a [docs/REMISALTS.md](docs/REMISALTS.md).

### Problemes trobats

- [2026-12-21] La primera tria deixava reptes avançats amb només dues cruïlles,
  que es resolien a l’atzar una de cada quatre vegades. Ara cada sèrie en demana
  un mínim i el generador les afavoreix mentre construeix el recorregut.
- [2026-12-21] Amb sis jocs, RemiGraons i Togans quedaven en files diferents al
  mòbil. RemiSalts va davant perquè continuïn junts. En pantalles amples la
  graella passa de cinc a tres columnes.
- [2026-12-21] El perfil passa de 42 a 45 medalles possibles. Les aconseguides
  i el nivell global no canvien.
- [2026-12-21] Bateria completa de navegador: 532 superades, 22 omeses i 4
  errors, tots al RemiCrack. En repetir-los sols en passen tres. La prova de
  l’avatar en mòbil (`remicrack.spec.ts:842`) continua fallant, i també falla al
  codi anterior a aquest canvi. Queda pendent.

## RemiColles a Altres jocs · ✅ Feta (2026-12-21)

- [x] Afegir un joc nou amb les combinacions del Remigi: repartir tot el tauler
  en grups i escales, resseguint fitxes que es toquen, sense deixar-ne cap de sola.
- [x] Generar 120 reptes de 3 × 3 a 6 × 6 amb solució única, tots deduïbles sense
  encadenar hipòtesis (`npx tsx tools/remicolles-genera.ts`).
- [x] Compartir amb el RemiSalts les sèries, les estrelles, el desat i les
  finestres a `apps/web/src/series/`. El format desat del RemiSalts no canvia.
- [x] Integrar portada, enllaç directe, instruccions, so, perfil, medalles i
  memòria sense connexió, fora de les classificacions i dels cinc reptes d’Avui.
- [x] Verificar amb `npm run typecheck`, `npm run build`, `npm test` (1.235
  proves superades i 7 omeses) i 103 proves de navegador dels dos jocs de sèries,
  Altres jocs, RemiPonts, perfil i Togans.
  Els 120 reptes s’han resolt al navegador en mòbil i escriptori, i el gest s’ha
  provat amb tocs reals. Detall a [docs/REMICOLLES.md](docs/REMICOLLES.md).

### Problemes trobats

- [2026-12-21] Amb set jocs en sobra un a la graella de tres columnes. Va sol i
  centrat a dalt, com ja passava al mòbil amb un nombre senar.
- [2026-12-21] El perfil passa de 45 a 48 medalles possibles. Les aconseguides
  i el nivell global no canvien.
- [2026-12-21] La prova de l’avatar del RemiCrack en mòbil, anotada com a
  pendent amb el RemiSalts, va passar a la CI de GitHub. Falla només a l’entorn
  de treball.

## RemiPiles a Altres jocs · ✅ Feta (2026-12-21)

- [x] Afegir un tercer joc de sèries amb un altre gest: moure la fitxa de dalt
  de cada pila fins que totes siguin un grup o una escala.
- [x] Generar 120 reptes de dues a vuit combinacions, tots amb una solució
  comprovada (`npx tsx tools/remipiles-genera.ts`).
- [x] Pista que busca sortida des de la posició actual i, si no n’hi ha, torna a
  l’última posició d’una solució coneguda.
- [x] Integrar portada, enllaç directe, instruccions, so, perfil, medalles i
  memòria sense connexió, fora de les classificacions i dels cinc reptes d’Avui.
- [x] Verificar amb `npm run typecheck`, `npm run build`, `npm test` i les proves
  de navegador dels tres jocs de sèries, Altres jocs, RemiPonts, perfil i Togans.
  Els 120 reptes s’han resolt al navegador en mòbil i escriptori. Detall a
  [docs/REMIPILES.md](docs/REMIPILES.md).

### Problemes trobats

- [2026-12-21] Amb vuit jocs, la graella ampla passa a quatre columnes. Tornen a
  quedar dues files plenes.
- [2026-12-21] El perfil passa de 48 a 51 medalles possibles. Les aconseguides
  i el nivell global no canvien.
- [2026-12-21] La pila que assenyala la pista batega sense parar i Playwright no
  hi clica mai si espera que s’aturi. La prova hi clica amb `force`.
- [2026-12-21] «mai més de dos comodins…» (`remicrackdia/motor.test.ts`) pot
  passar dels cinc segons si alhora corren proves de navegador. Sola passa.

## RemiColles als reptes d’Avui, en lloc del RemiPonts · ✅ Feta (2026-12-22)

- [x] El RemiColles ocupa el quart bàner diari, amb un tauler igual per a tothom.
  La mida creix de dilluns (4 × 4) a diumenge (6 × 6). Els 120 reptes i el
  progrés es conserven dins del joc, com a pràctica.
- [x] Generar un banc de 364 taulers amb solució única, deduïbles i diferents dels
  120 (`npx tsx tools/remicolles-genera.ts`).
- [x] Temps, desat, resultat, compartir, seqüència de reptes i classificació per
  pistes i temps (Avui i Ahir).
- [x] El RemiPonts passa a «Altres jocs» amb el repte diari, el dau, l’historial i les
  medalles. Ja no publica resultats ni surt a les classificacions.
- [x] Regles de Firestore i guia per publicar-les a
  [docs/FIREBASE-REMICOLLES.md](docs/FIREBASE-REMICOLLES.md). Les 24 comprovacions
  de `tools/remicolles-regles.mjs` han passat amb l’emulador.
- [ ] Publicar el bloc de regles a la consola. Ho ha de fer l’usuari. Sense aquest
  pas, la classificació dona `permission-denied` i la resta funciona.
- [x] Verificar amb `npm run typecheck`, la compilació, 1.069 proves unitàries de la
  web (7 omeses) i les proves de navegador del RemiColles, la portada, Altres jocs,
  els reptes diaris, el perfil i les classificacions, en mòbil i escriptori.
  Revisat també a 320, 390, 844 i 1.280 píxels.

### Problemes trobats

- [2026-12-22] L’índex del RemiPonts no resta les pistes. Al RemiColles una pista
  ensenya una colla sencera i es podria guanyar demanant-les totes. Per això ordena
  primer per pistes i no comparteix el document del RemiDoku.
- [2026-12-22] A l’activitat del perfil, el cinquè repte és el RemiPonts fins al dia
  del relleu (`launchDay` a `remicolles/diari.ts`, 23 de desembre) i després el
  RemiColles. Si aquell dia s’han fet tots dos, només compta el RemiColles.
- [2026-12-22] El perfil passa de 51 a 54 medalles possibles. Les aconseguides i el
  nivell global no canvien.

## Els minijocs, amb el mateix marc i nivells en ordre · ✅ Feta (2026-12-22)

- [x] Els dotze minijocs de tauler comparteixen la capçalera, la línia del nivell, la
  barra de progrés, «Desfés · Pista · Reinicia», l’ajuda, el resultat i el selector.
  Guia a [docs/MINIJOCS.md](docs/MINIJOCS.md).
- [x] 120 nivells en ordre a RemiDoku, RemiQuatre, RemiGlífic, RemiPonts, RemiCodi,
  RemiSospita i RemiCrack del dia, en lloc del dau. RemiGraons i Togans conserven els
  taulers i adopten els tres nivells pendents oberts.
- [x] RemiGraons i Togans passen de codi HTML propi a React (`remigraons/puzzle.ts`).
- [x] El progrés dels nivells surt al perfil, amb 21 medalles noves (de 54 a 75).
- [x] Generadors `tools/nivells-genera.ts` i `tools/remicrack-dia-nivells.ts`, amb les
  comprovacions a `apps/web/src/series/levels.test.ts`.
- [x] Els resultats, els nivells resolts i les partides del dia a mitges d’abans es conserven.

### Problemes trobats

- [2026-12-22] L’Historial s’aturava amb un error perquè les icones dels jocs anaven
  per posició i els jocs nous no en tenien. Ara van pel nom.
- [2026-12-22] Amb els objectius del RemiCrack calculats amb les pistes, els nivells
  demanaven massa punts. Es calculen amb un jugador que només mira els punts directes.
- [2026-12-22] El repte del dia del RemiCrack no té «Desfés» ni «Reinicia», perquè
  només hi ha un intent. Els nivells sí.
- [2026-12-22] En un mòbil de 320 × 568, la línia del nivell deixa les fitxes del
  RemiGlífic a 33 píxels (abans 36). «Confirma» hi comparteix fila amb els altres botons.
- [2026-12-22] Les partides de pràctica del dau que eren a mitges no es reprenen.
  Les victòries que ja comptaven al perfil es mantenen.
- [2026-12-22] Les proves de navegador necessiten la compilació amb `VITE_BOT_DELAY=0`.
  Sense aquesta variable, les del joc lliure esgoten el temps.
- [2026-12-22] Als jocs amb `useSeries`, el temps continuava comptant amb l’app amagada
  (fins a dos minuts). Ho va detectar la revisió de la proposta. Ara s’atura
  (`series/useHiddenPause.ts`), amb una prova al RemiGraons.
- [2026-12-22] Al servidor de proves la lletra del sistema és DejaVu, més ampla que la
  d’aquí. En mòbils de 320 px partia dos textos del RemiGlífic i encongia el tauler.
  Es reprodueix amb un `FONTCONFIG_FILE` que només contingui DejaVu.

## RemiVent a Altres jocs · ✅ Feta (2026-12-22)

- [x] Afegir un joc nou amb una mecànica que no tenia cap altre: el vent empeny
  totes les fitxes alhora i marxen els grups i les escales que queden en línia.
- [x] Generar 120 nivells en ordre, d’1 a 15 vents, amb la solució més curta
  comprovada (`npx tsx tools/remivent-genera.ts`).
- [x] Fer servir el marc comú. La tercera estrella és pel mínim de vents, i
  `SeriesScreen` accepta ara una tercera estrella pròpia (`third`).
- [x] Integrar portada, enllaç directe, instruccions, so, perfil, medalles i
  memòria sense connexió, fora de les classificacions i dels cinc reptes d’Avui.
- [x] Verificar amb `npm run typecheck`, `npm test` (1.274 proves superades i 7
  omeses) i proves de navegador en mòbil i escriptori, amb els 120 nivells completats.
  Detall a [docs/REMIVENT.md](docs/REMIVENT.md).

### Problemes trobats

- [2026-12-22] Les pedres no es veien: el dibuix de les caselles era a
  `Remisalts.css`, que només es carrega en obrir el RemiSalts. Ara el RemiVent té el seu.
- [2026-12-22] Amb nou jocs, en pantalles amples el Togans quedava sol en una
  fila. La graella passa de quatre a tres columnes.
- [2026-12-22] El perfil passa de 75 a 78 medalles possibles. Les aconseguides i
  el nivell global no canvien.

## RemiPinya a Altres jocs · ✅ Feta (2026-12-22)

- [x] Afegir un joc nou i diferent: les fitxes s’encavalquen com una pinya, només
  s’agafen les que no en tenen cap a sobre i el faristol té pocs llocs.
- [x] Generar 120 nivells de 6 a 30 fitxes, ordenats pel percentatge de partides
  que guanya un jugador simulat (`npx tsx tools/remipinya-genera.ts`).
- [x] Fer servir el marc comú, amb totes les fitxes llegibles des del començament
  perquè no calgui endevinar res.
- [x] Integrar portada, enllaç directe, instruccions, so, perfil, medalles i
  memòria sense connexió, fora de les classificacions i dels cinc reptes d’Avui.
- [x] Verificar amb `npm run typecheck`, `npm test` i proves de navegador en mòbil i
  escriptori, amb els 120 nivells completats. Detall a
  [docs/REMIPINYA.md](docs/REMIPINYA.md).

### Problemes trobats

- [2026-12-22] Un grup de quatre no pot marxar mai sencer, perquè se’n va quan
  arriba la tercera fitxa. El generador només reparteix grups de tres.
- [2026-12-22] Trobar taulers grans a l’atzar era massa lent. Ara el generador
  intercanvia fitxes de dues en dues per acostar cada tauler a la seva dificultat.
- [2026-12-22] Amb deu jocs, en pantalles amples la graella passa de tres a cinc
  columnes, i RemiGraons i Togans continuen junts.
- [2026-12-22] El perfil passa de 78 a 81 medalles possibles. Les aconseguides i
  el nivell global no canvien.
- [2026-12-22] `eltauler.cat` es publica des de `segueix/eltauler`
  (`desplega-web.yml`), que hi porta El Tauler i Remigi alhora. El `desplega.yml`
  d’aquest repositori no el toca.
- [2026-12-22] Jugant de pressa, la fitxa que volava cap al faristol es podia
  quedar el toc de la següent. Ara no intercepta tocs, amb una prova que ho comprova.
- [2026-12-22] Prémer retrocés sense haver jugat res comptava com un pas enrere i
  feia perdre la tercera estrella. Al RemiSalts també esborrava la fitxa de
  sortida. Corregit a tots dos, amb prova.
- [2026-12-22] La prova de gener del RemiCrack esperava dos símbols a la franja i ja
  fallava a `main`: ara la franja també mostra la fitxa de festa del tauler. La
  prova comprova quins símbols hi ha.

## Mapes, daus liles i progrés al compte · ✅ Feta (2026-12-22)

Es van dibuixar quatre models de mapa amb el RemiVent i es va triar el primer: el tauler
de fitxes, amb elements de cada joc als espais buits.

- [x] Als quatre reptes d’Avui (RemiDoku, RemiQuatre, RemiGlífic i RemiColles), treure els
  nivells i posar-hi els mateixos daus liles. Obren un de 140 taulers de dificultat
  mitjana-difícil, sense repetir-ne cap mentre en quedin.
- [x] Als altres deu jocs, canviar el selector per un mapa de 140 nivells que s’obre en
  entrar. El número fet queda marcat i s’obre el següent.
- [x] Dibuixar el decorat propi de cada joc amb les seves peces (`series/decor.tsx`).
- [x] Tornar a generar els nivells de tots els jocs, de dificultat mitjana a
  mitjana-difícil. Els taulers del repte del dia no han canviat.
- [x] Sincronitzar el nivell assolit amb el compte (`nivells/{uid}`), sense estrelles ni
  partides. Es queda sempre el valor més alt.
- [x] Conservar el progrés anterior: el mapa comença després del mateix nombre de nivells
  resolts. Les medalles, les ratxes i les corbes del perfil es mantenen.
- [x] Verificar amb `npm run typecheck`, `npm test`, l’emulador de regles i les proves de
  navegador en mòbil i escriptori, amb els 140 nivells completats als jocs que ja ho
  comprovaven. Detall a [docs/MINIJOCS.md](docs/MINIJOCS.md).
- [ ] Publicar a la consola el bloc de regles de
  [docs/FIREBASE-NIVELLS.md](docs/FIREBASE-NIVELLS.md). Fins aleshores, cada dispositiu
  porta el seu compte.

### Problemes trobats

- [2026-12-22] Al RemiGraons, els taulers de 6 × 6 sense cap arribada a la vista i els de
  7 × 7 amb una gairebé mai tenen una única solució. Ara són 5 × 5 sense cap, 6 × 6 amb
  una i 7 × 7 amb dues. El generador és nou: `tools/remigraons-genera.ts`.
- [2026-12-22] Els taulers del Togans són tots d’expert. Per baixar-los a mitjana i
  mitjana-difícil, es veuen dues arribades fins al nivell 70 i una a partir d’allà.
- [2026-12-22] El catàleg del RemiGlífic només té 200 taulers. Als daus hi ha els 140 més
  difícils.
- [2026-12-22] La fitxa que toca al mapa batega sempre, i les proves de navegador
  esperaven que s’aturés. Els ajudants de `e2e/nivells.ts` ja ho tenen en compte.
- [2026-12-22] Amb l’ordinador molt carregat, el `fastForward` del rellotge simulat de
  Playwright pot perdre el salt si coincideix amb l’avanç normal del temps. La prova del
  repte del dia del RemiColles ara comprova que l’hora hagi avançat abans de continuar.
- [2026-12-22] Dos dispositius que pujaven alhora nivells diferents del mateix joc podien
  deixar al compte el més baix. `submitLevels` ara ho fa amb una transacció.

## RemiSardana a Altres jocs · ✅ Feta (2026-12-23)

- [x] Afegir un joc nou i diferent: les fitxes fan una rotllana i se’n treuen grups i
  escales de costat. La rotllana es tanca i les veïnes fan combinacions noves.
- [x] Generar 140 nivells de 12 a 24 fitxes, de dificultat mitjana a mitjana-difícil, amb
  la probabilitat de guanyar calculada exacta (`npx tsx tools/remisardana-genera.ts`).
- [x] Jugar-hi resseguint les fitxes, amb dos tocs, una a una o amb el teclat.
- [x] Fer servir el mapa i el marc comuns, amb un decorat propi: rotllanes de fitxes que
  es donen la mà i tres que ja poden marxar.
- [x] Integrar portada, enllaç directe, instruccions, so, perfil, medalles, progrés al
  compte i memòria sense connexió, fora de les classificacions i dels cinc reptes d’Avui.
- [x] Verificar amb `npm run typecheck`, `npm test` i proves de navegador en mòbil i
  escriptori, amb els 140 nivells completats. Detall a
  [docs/REMISARDANA.md](docs/REMISARDANA.md).

### Problemes trobats

- [2026-12-23] La tasca programada de la nit no va poder crear el joc: la sessió nova que
  obria no tenia permís per escriure al repositori. Ara la tasca corre a la conversa que
  en té.
- [2026-12-23] En un cercle rodó, 24 fitxes quedaven massa petites en un telèfon de
  320 px. La rotllana és una mica quadrada i les fitxes se separen segons l’espai que
  ocupen en horitzontal i en vertical.
- [2026-12-23] Un jugador simulat que tria del tot a l’atzar deixava grups de quatre a mitges
  i feia semblar difícils nivells que no ho eren. Ara agafa conjunts sencers i evita
  quedar-se sense sortida de seguida.
- [2026-12-23] Amb onze jocs, en pantalles amples en quedava un de sol a l’última fila i
  separava RemiGraons i Togans. Ara la fila incompleta és la primera i va centrada, sigui
  quin sigui el nombre de jocs.
- [2026-12-23] El perfil passa de 81 a 84 medalles possibles. Les aconseguides i el
  nivell global no canvien.
- [2026-12-23] Les adreces directes del RemiVent i del RemiPinya encara anunciaven 120
  nivells. Corregit a 140.

## 2026-12-23 · Progrés privat a Drive

- [x] Desat local compartit dels circuits, dels daus i dels reptes. Migració del nivell assolit fins i tot si falten marques antigues.
- [x] Connexió opcional des del perfil i de RemiCrack. Drive privat per aparell o fitxer vinculat en navegadors compatibles. Vegeu [DRIVE.md](docs/DRIVE.md).
- [x] Firestore conserva classificacions, autenticació amb Firebase Auth i recuperació manual dels documents antics. Cap escriptura de progrés privat.
- [x] Proves de recuperació per a cada circuit registrat, conflictes, permisos, daus i RemiCrack.
- [ ] Verificar amb un compte de prova a Google Cloud que Drive API i el consentiment extern són operatius. La consola no ha estat accessible. El permís web directe caduca i es renova amb un toc. El fitxer vinculat permet conservar el permís quan el navegador ho admet.
- [2026-12-23] Actualitzada la comprovació del missatge de Drive a «Començar de zero». Prova superada a Chromium mòbil i escriptori.

## RemiTruita a Altres jocs · ✅ Feta (2026-12-24)

- [x] Afegir un joc nou i diferent: una pila de fitxes en una paella. La pala es posa sota
  una fitxa i tot el que té a sobre es capgira. Els grups i les escales de seguides marxen.
- [x] Generar 140 nivells de 8 a 12 fitxes i de quatre a set girs, de dificultat mitjana a
  mitjana-difícil calculada exacta (`npx tsx tools/remitruita-genera.ts`).
- [x] Jugar-hi amb el dit, el ratolí o el teclat, amb la pala que es pot moure abans de girar.
- [x] Fer servir el mapa i el marc comuns, amb un decorat propi: la paella, una fitxa que
  salta i el plat amb tres que ja han sortit.
- [x] Integrar portada, enllaç directe, instruccions, so, perfil, medalles, progrés al Drive
  privat i memòria sense connexió, fora de les classificacions i dels cinc reptes d’Avui.
- [x] Verificar amb `npm run typecheck`, `npm test` i proves de navegador en mòbil i
  escriptori, amb els 140 nivells completats. Detall a
  [docs/REMITRUITA.md](docs/REMITRUITA.md).

### Problemes trobats

- [2026-12-24] Les escales de cinc fitxes o més no es poden acabar mai: amb tres ja marxen i
  un gir només pot ajuntar dues parelles. Els nivells només tenen conjunts de tres i de quatre.
- [2026-12-24] La primera cerca de la pista podia trigar més de mig segon en un ordinador. Ara
  compta les parelles que falten segons com es poden repartir les fitxes, i el generador
  descarta els nivells on encara costaria massa.
- [2026-12-24] La finestra de victòria tapava les combinacions en cadena de l’últim gir. Ara
  espera que hagin marxat totes.
- [2026-12-24] L’animació comuna de les pistes engrandeix la peça. A la pala, que té la
  posició a `transform`, també la baixava i tapava un número. Ara brilla sense escala.
- [2026-12-24] Amb la mida de tauler dels altres jocs, les fitxes feien 20 píxels d’alt en un
  telèfon de 320 px. El tauler és més alt i estret i aprofita l’espai que quedava a sota.
- [2026-12-24] El perfil passa de 84 a 87 medalles possibles. Les aconseguides i el nivell
  global no canvien.
- [2026-12-24] El README deia que hi havia setze minijocs i deu mapes. Ara són divuit i dotze.

## 2026-12-24 · RemiCrack: la segona quinzena del gener (capítol 21) ✅

- [x] **Capítol 21, «Els ametllers en flor»**: escena a mà, terra `ametllers`, kit `petals`, fons
  `flors`, melodia i conte. Des del nivell 300 ja es veu a dalt del mapa.
- [x] **Nou peces del rebost** per al febrer del 2027 (espantaocells, estenedor, cabàs d’ametlles,
  estel de paper, regadora, menjadora, conills, carretó i senyal), totes al mapa del 21.
- [x] **Capítol 16 refet** i kits ampliats a sis peces, tots dos a partir de l’1 de gener.
- [x] **Esclat nou** de les fitxes (`espurnes.ts`), compartit amb el Tretigis, i **sons de marimba**
  a la cadena, la creu i l’estrella (`so.ts`).
- [x] **Mapes més lleugers**: un 16 % menys de nodes als del desembre, sense canviar-ne la imatge.
- [x] Documentació (`docs/REMICRACK.md`, `docs/REMICRACK-MES.md`, `docs/mapes/README.md`) i làmines
  d’abans i després a `docs/mapes/2026-12-24-*.jpg`.

**Criteris d’acceptació**: `npx tsc --noEmit -p .`, `npx vitest run` i `npx vite build` en verd;
`e2e/remicrack.spec.ts`, `e2e/remicrack-app.spec.ts` i `e2e/compartir.spec.ts` en verd; els mapes 1–20
amb data del desembre conserven les mateixes peces als mateixos llocs; mapa revisat a l’aplicació en
mòbil, tauleta i escriptori, i en mòbil també de nit i en mode lleuger.

### Problemes trobats

- [2026-12-24] Les peces noves no sortien totes al capítol 21 si es deixaven a l’atzar. `c.rebost` les
  posa a mà i no les ensenya abans del seu mes.
- [2026-12-24] Les millores de mapes que ja es poden jugar s’haurien vist abans de l’1 de gener. Ara
  depenen del mes que es mira. La versió antiga del 16 es pot treure a la propera execució.
- [2026-12-24] El so nou de la cadena sortia el doble de fort que l’antic. S’han abaixat els guanys fins
  a deixar el pic per sota del de la creu.
- [2026-12-24] Queda pendent mesurar els mapes en un mòbil lent de debò i la postal del capítol 21.

## 2026-12-24 · RemiCrack · Revisió de la quinzena i balanç parcial del 2026

Primera referència de desembre `1a724e6bb4271db1bc0d0d9ae519e6fd4eb90291` fins a
`4ea32106` (PR #300). El registre d'enguany només cobreix aquest interval.
S'han revisat els ametllers del 21, les illes del 16, les captures de les tres mides,
els esclats, els sons i la preparació de gener. Es manté el calendari d'obertura.

Simulacions de `tools/comprova-remicrack.ts`, sense faristol ni impuls, amb les mateixes
llavors a cada versió. Els recomptes indiquen partides amb 0/1/2/3 estrelles.
La freqüència de cadenes és la mitjana dels percentatges per nivell.

- 24 de desembre, nivells 1–15, 8 partides per nivell. De 1/1/8/110 a 0/2/8/110,
  amb cadenes del 60,6 % al 57,4 %. No hi ha dades de satisfacció dels jugadors.
- 20 de gener de 2027 simulat, nivells 301–315, 12 partides per nivell a grau 42.
  Abans i després de l'ajust passen de 8/32/42/98 a 8/29/45/98. Només varia el 305.
- Per ampliar el 305, fixa la data local al 20 de gener de 2027 a migdia i executa
  `RC_DES=305 RC_FINS=305 RC_PARTIDES=100 node --import tsx tools/comprova-remicrack.ts`.
  De 2/66/29/3 a 1/46/47/6 amb el 32 % de cadenes en tots dos casos.
- Proves noves de so amb Web Audio simulat i de cadència amb fotogrames reals de
  Chromium en mòbil emulat i escriptori (`RC-FRAMES` al registre de Playwright).

### Problemes trobats

- [2026-12-24] A l'escala amb quatre números, el càlcul compensava massa la reducció
  de moviments. Ara els punts són proporcionals als moviments, amb el mateix ritme.
  El 305 passa de 10.020 a 8.900 punts sense canviar la missió ni els reintents.
- [2026-12-24] Boira daurada i anell dur en materials tous. Paleta per obstacle,
  pols sense anell i reutilització de tonalitats. El faristol respecta el moviment reduït.
- [2026-12-24] El silenci es perdia si fallava el desat. Es recorda durant la sessió
  i la reverberació s'omet en mode lleuger, també després de canviar de mode.
- [ ] Mesurar el mapa en un mòbil lent, completar la postal del 21 i contrastar els resultats
  del 308 (4 derrotes en 12 simulacions) abans d'ajustar-lo.
- [2026-12-24] El rellotge de Playwright també simulava els fotogrames. Descartada
  la primera lectura. Es desplaça només la data i s'afegeix la mida de tauleta.
- [2026-12-24] Mostra ampliada del 308 al gener, 23/30/16/31 i 33 % de cadenes.
  Es manté el nivell pendent de contrast amb partides reals.

## 2026-12-24 · RemiCrack · Segona passada després de la #301

- [x] A mida de tauleta, independentment del punter, simplificar els reflexos
  ambientals i el contorn, limitar el llenç de partícules a 560 px i dibuixar
  els esclats de més de deu caselles a 30 fps. Les xifres mantenen la resolució.
- [x] Cantell de color, neu arrodonida amb llum lateral, glaç amb facetes,
  números menys enfosquits sota les cadenes. Rètols per paisatge i progrés
  del capítol al cantell inferior, sense moure els nodes.
- [x] Respectar el primer contacte en els sons de material i agrupar repeticions.
  Variar els esclats segons la columna i fer coincidir la llum central amb el so.
- [x] Ajuda gradual en els reintents amb moviments addicionals. Es manté el
  màxim, la primera partida i els objectius. Simulació amb les llavors de
  tools/comprova-remicrack.ts, 20 de gener del 2027, nivell 305, grau 42,
  3 intents previs, millor proporció 0,65. Amb 100 partides per versió, de
  1/12/23/64 a 0/7/24/69 i del 30 al 33 % de jugades amb cadenes.
- [x] Tipus, compilació i 1.344 proves locals superades. Set d'optatives omeses.

### Problemes trobats

- [2026-12-24] La prova de tauleta usa ratolí i no entrava a la configuració
  tàctil. Mantenir la mesura en les tres mides i contrastar-la en tauleta física.

## RemiEruga a Altres jocs · ✅ Feta (2026-12-26)

- [x] Afegir un joc nou i diferent: una eruga que es passeja pel tauler i es menja les
  fitxes. Cada una li queda darrere el cap. Quan les tres últimes fan un grup o una escala,
  les paeix i s’escurça. És el primer joc de la família on el camí i l’espai també compten.
- [x] Fer un prototip de les regles abans de la pantalla i comprovar amb dades que surten
  taulers amb solució i de dificultat variada.
- [x] Generar 140 nivells de 9 a 15 fitxes, de dificultat mitjana a mitjana-difícil
  calculada exacta (`npx tsx tools/remieruga-genera.ts`).
- [x] Jugar-hi tocant una casella, arrossegant l’eruga o amb les fletxes del teclat.
- [x] Fer servir el mapa i el marc comuns, amb un decorat propi: l’eruga amb dues fitxes al
  cos, la que li falta i un bolet.
- [x] Integrar portada, enllaç directe, instruccions, so, perfil, medalles, progrés al Drive
  privat i memòria sense connexió, fora de les classificacions i dels cinc reptes d’Avui.
- [x] Verificar amb `npm run typecheck`, `npm test` i proves de navegador en mòbil i
  escriptori, amb els 140 nivells completats. Detall a
  [docs/REMIERUGA.md](docs/REMIERUGA.md).

### Problemes trobats

- [2026-12-26] La primera cerca de la pista construïa una fitxa sencera d’estat per cada
  passa i el generador no acabava. Ara cada posició del cos és un sol número i costa uns
  1,3 µs, unes quinze vegades menys. El generador descarta els nivells on encara costaria massa.
- [2026-12-26] El càlcul de la dificultat confonia dues erugues a les mateixes caselles amb les
  fitxes en un altre ordre. Ho va trobar la revisió automàtica. S’han tornat a generar els
  nivells, i el càlcul coincideix amb 3.000 partides simulades de cadascun.
- [2026-12-26] Passejar-se sense menjar allargava la partida desada sense límit. Quan l’eruga
  torna on ja era, la volta s’esborra i tampoc compta per desfer.
- [2026-12-26] Amb un moviment ràpid, el dit es pot saltar caselles. El gest es mira per
  trossos i, en diagonal, l’eruga passa per la casella buida del costat.
- [2026-12-26] La fletxa de «Juga» de la targeta agafava l’estil del dibuix de l’eruga. Els
  estils dels dibuixos han d’anar dins de `.repte-art`.
- [2026-12-26] El perfil passa de 87 a 90 medalles possibles. Les aconseguides i el nivell
  global no canvien.

## RemiMoll a Altres jocs · ✅ Feta (2026-12-27)

- [x] Afegir un joc nou i diferent: les fitxes arriben al moll per ordre i es reparteixen
  entre els vaixells. Cada vaixell és de tres o quatre places i salpa quan és ple amb un grup
  o una escala. És el primer joc de la família que demana repartir una cua que ja es veu.
- [x] Fer un prototip de les regles abans de la pantalla i comprovar amb dades que surten
  cues amb solució i de dificultat variada. També es va provar un tauler amb quadrats que
  giren, descartat perquè molts taulers grans no tenien solució en pocs girs.
- [x] Generar 140 nivells de 12 a 21 fitxes, de dificultat mitjana a mitjana-difícil
  calculada exacta (`npx tsx tools/remimoll-genera.ts`).
- [x] Jugar-hi tocant, arrossegant o amb el teclat. S’il·luminen els vaixells que accepten la
  fitxa triada.
- [x] Fer servir el mapa i el marc comuns, amb un decorat propi: un vaixell amb dues fitxes i
  la que li falta, al moll.
- [x] Integrar portada, enllaç directe, instruccions, so, perfil, medalles, progrés al Drive
  privat i memòria sense connexió, fora de les classificacions i dels cinc reptes d’Avui.
- [x] Verificar amb `npm run typecheck`, `npm test` i proves de navegador en mòbil i
  escriptori, amb els 140 nivells completats. Detall a
  [docs/REMIMOLL.md](docs/REMIMOLL.md).

### Problemes trobats

- [2026-12-27] `Array.prototype.with` és d’ES2023 i el projecte es limita a ES2022. Per no
  dependre’n en navegadors antics, es fa servir una funció pròpia.
- [2026-12-27] El fons del port es mesurava en `cqi` al mateix element que fa de contenidor, i
  prenia l’amplada de la finestra. En horitzontal i a l’escriptori l’horitzó quedava al mig
  dels vaixells. El fons va en un element a part.
- [2026-12-27] Els tocs es miren per la zona del port i no per la fitxa que hi ha a sota. Així
  cap fitxa ni cap vaixell en moviment no es queda el toc següent.
- [2026-12-27] El perfil passa de 90 a 93 medalles possibles. Les aconseguides i el nivell
  global no canvien.

## RemiHort a Altres jocs · ✅ Feta (2026-12-28)

- [x] Afegir un joc nou i diferent: cada solc se sembra sencer cap a la dreta, una fitxa a cada
  solc, i els que són just un grup o una escala es cullen. És el primer joc de la família on una
  jugada reparteix moltes fitxes alhora. La idea ve dels jocs de sembra tradicionals.
- [x] Fer prototips de les regles abans de la pantalla. Se’n van descartar dos: un tauler on
  cada fitxa n’atrau quatre i un de fitxes que salten segons la mida de la pila. Gairebé cap
  dels seus taulers no tenia solució.
- [x] Generar 140 nivells de 12 a 19 fitxes, de dificultat mitjana a mitjana-difícil
  calculada exacta (`npx tsx tools/remihort-genera.ts`).
- [x] Jugar-hi tocant, amb el ratolí o amb el teclat. Mentre es prem un solc es veu on cauran
  les fitxes i què es collirà.
- [x] Fer servir el mapa i el marc comuns, amb un decorat propi: quatre solcs amb una fitxa que
  cau on n’hi ha dues que l’esperen.
- [x] Integrar portada, enllaç directe, instruccions, so, perfil, medalles, progrés al Drive
  privat i memòria sense connexió, fora de les classificacions i dels cinc reptes d’Avui.
- [x] Verificar amb `npm run typecheck`, `npm test` i proves de navegador en mòbil i
  escriptori, amb els 140 nivells completats. Detall a
  [docs/REMIHORT.md](docs/REMIHORT.md).

### Problemes trobats

- [2026-12-28] `valid` del RemiColles demana les escales en ordre. Aquí l’ordre no compta, i les
  fitxes del solc s’han d’endreçar abans de mirar-ho.
- [2026-12-28] Molts horts es guanyaven sembrant sempre el primer solc que no feia mal. El
  generador descarta els que es resolen amb qualsevol de quatre regles fixes.
- [2026-12-28] Amb el ratolí, en prémer un segon solc el primer perdia el focus i esborrava la
  vista prèvia. Perdre el focus ja no hi fa res mentre es prem.
- [2026-12-28] L’escena del mapa no es capgira a les fileres que van cap a l’esquerra, com fan
  les altres, perquè al joc sempre se sembra cap a la dreta.
- [2026-12-28] El perfil passa de 93 a 96 medalles possibles. Les aconseguides i el nivell
  global no canvien.

## RemiPlec a Altres jocs · ✅ Feta (2026-12-30)

- [x] Afegir un joc nou i diferent: les fitxes són en un full de paper i es plega per les
  ratlles. Les que es troben a la mateixa casella fan grups i escales, i marxen. És el primer joc
  de la família on cada jugada fa més petit el tauler sencer.
- [x] Fer prototips de les regles abans de la pantalla. Se’n va descartar un, enquadrar grups
  i escales amb un rectangle: qui pensava una mica no hi perdia mai.
- [x] Generar 140 nivells de 12 a 18 fitxes, de dificultat mitjana a mitjana-difícil
  calculada exacta (`npx tsx tools/remiplec-genera.ts`).
- [x] Jugar-hi tocant, amb el ratolí o amb el teclat. Mentre es prem una ratlla es veu com
  quedaria el full i què marxarà.
- [x] Fer servir el mapa i el marc comuns, amb un decorat propi: una tira de paper a mig plegar
  amb dues fitxes que es trobaran.
- [x] Integrar portada, enllaç directe, instruccions, so, perfil, medalles, progrés al Drive
  privat i memòria sense connexió, fora de les classificacions i dels cinc reptes d’Avui.
- [x] Verificar amb `npm run typecheck`, `npm test` i proves de navegador en mòbil i
  escriptori, amb els 140 nivells completats. Detall a
  [docs/REMIPLEC.md](docs/REMIPLEC.md).

### Problemes trobats

- [2026-12-30] `valid` del RemiColles accepta piles de zero, una i dues fitxes. Sense mirar que
  n’hi hagi tres, els fulls es buidaven sols i el generador no acabava mai.
- [2026-12-30] La primera comprovació de si queda repartiment no tenia en compte que dues piles
  començades es poden ajuntar, i donava per perduts fulls que tenien solució.
- [2026-12-30] Molts fulls es guanyaven fent sempre el plec més gros que no feia mal. El
  generador descarta els que es resolen amb qualsevol de quatre regles fixes.
- [2026-12-30] Amb el ratolí, la vista prèvia del plec següent sortia mentre el full encara
  girava. Ara espera que s’aturi. Si es prem, surt de seguida.
- [2026-12-30] Un toc just al mig d’una fitxa queda igual de lluny de quatre ratlles. No plega
  res i demana que se’n toqui una.
- [2026-12-30] L’execució del 29 de desembre de la tasca diària no es va fer i va arribar
  juntament amb la del 30. Entre totes dues s’ha fet un sol joc.
- [2026-12-30] El perfil passa de 96 a 99 medalles possibles. Les aconseguides i el nivell
  global no canvien.
