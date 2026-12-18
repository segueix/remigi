# RemiGlífic

Al repte del dia de [Remigi](https://eltauler.cat/remigi/remiglific/), cal triar dues de les quatre fitxes del faristol i refer la taula en una sola jugada. Tothom juga el mateix repte.

## Com es juga

El tauler comença amb quatre combinacions i entre 12 i 16 fitxes de l’1 al 8, en quatre colors, sense repeticions ni comodins. Una escala té almenys tres valors consecutius d’un mateix color, de petit a gran, sense passar del 8 a l’1. Un grup té tres o quatre fitxes d’un mateix valor i colors diferents.

Toca una fitxa i el destí o arrossega-la. Amb «+ Jugada nova» pots començar una combinació. Pots deixar-ne altres a mitges mentre penses. Treure el centre d’una escala deixa les altres fitxes juntes fins que les moguis. Cada trasllat compta una vegada. Només les fitxes que has baixat poden tornar al faristol, també amb la fletxa del lloc buit.

- «Desfés» recupera la posició anterior i resta un moviment. «Reinicia» restaura la posició inicial i conserva el temps i les pistes.
- La primera pista indica quants grups i escales cal formar amb les combinacions que canvien. La segona mostra els dos buits i marca les fitxes del tauler que convé moure.
- «Confirma» comprova que hi hagi dues fitxes noves, totes les inicials i només combinacions vàlides. L’ordre de les combinacions és lliure. Es pot corregir qualsevol error.
- El resultat compara els moviments amb el mínim del repte. El text compartit manté en secret les fitxes i la solució.

Al mòbil, tant el repte diari com el del dau aprofiten l’alçada visible i respecten els marges de seguretat. La mida de les fitxes i els números s’ajusta al nombre de files i a l’espai que queda entre la capçalera i els controls. Si el tauler és prou ample respecte a l’alçada, les combinacions es reparteixen en dues columnes. En horitzontal, el faristol i les accions queden a la dreta a partir de 32 rem d’amplada en pantalles baixes.

## Calendari i desat

La sèrie original (`RemiGlific-365.json`, versió 1) comença el 16 de desembre de 2026. Es conserva per reprendre les partides de tres jugades amb dos rivals. La sèrie nova (`RemiGlific-v2.json`, versió 2) comença el 18 de desembre de 2026, a mitjanit de Barcelona. El calendari compta dies civils, inclosos els canvis d’hora. Després del repte 365 torna a l’1 si no hi ha una sèrie nova.

L’app carrega només el catàleg necessari quan s’obre el joc. A `remigi:remiglific:v1` es conserven la data, la versió i l’identificador, l’historial per desfer, les pistes, el temps actiu i els resultats. Si hi ha un repte anterior pendent es pot reprendre o passar al d’avui. Es conserven les partides a mitges set dies. Només compta el primer resultat de cada dia per a la ratxa.

## Reptes a l’atzar

El dau lila de la capçalera i del resultat obre un dels 200 reptes de pràctica. El catàleg es carrega en tirar el dau per primera vegada. Cap tauler és equivalent als 365 del calendari, ni canviant els colors o invertint la numeració. Tots tenen una única solució. Dels 200 reptes, 63 es resolen en un mínim de sis moviments, 100 en set i 37 en vuit.

Cada tirada substitueix la pràctica anterior. «Torna al repte del dia» recupera la partida diària amb els moviments, les pistes i el temps que portaves, o bé el resultat si ja l’havies acabada. La pràctica queda fora de la ratxa i la classificació. Només se’n desen els identificadors sortejats a `remigi:remiglific:dau:v1` per exhaurir la sèrie abans de repetir. Si el navegador bloqueja el desat, l’historial dura fins que es recarrega l’app.

## Generació i control de qualitat

El generador s’executa fora de l’app. Cada registre desa `id`, `board`, `player` i `solution`. Les lletres V, B, G i N representen vermell, blau, groc i negre. Els espais separen les combinacions.

1. Es construeix un final legal amb un únic repartiment. Es retiren dues fitxes i s’enumeren les particions legals de les restants.
2. Es trien dues fitxes de distracció plausibles. Almenys una es podria jugar sola. Es descarta qualsevol faristol que contingui un grup o una escala de tres o quatre fitxes, en qualsevol ordre. Es proven les sis parelles amb una cerca exacta i se n’exigeix una de vàlida. Es descarten solucions en què totes dues fitxes es podrien jugar per separat.
3. Han de canviar almenys tres combinacions inicials. Per calcular el mínim, `transferPlan` emparella les combinacions inicials amb les finals per maximitzar les fitxes que resten quietes. Cada altra fitxa es mou un cop i se sumen les dues del faristol. S’accepten de sis a vuit moviments.
4. S’eliminen els taulers equivalents per permutació de colors, inversió de numeració o canvi d’ordre. Es prioritzen els taulers mixtos i l’alternança d’estructures i dificultats. També s’admeten quatre grups o quatre escales amb els mateixos requisits de solució i de moviments. Si no hi ha prou taulers, la generació s’atura.

Dels 365 reptes diaris, 200 requereixen sis moviments, 108 en requereixen set i 57 en requereixen vuit. Aquest mínim mesura els trasllats necessaris. La dificultat percebuda varia segons el jugador.

L’opció `--repara` substitueix només els reptes que tenen una combinació feta al faristol. Conserva els identificadors i el mínim de moviments de cada repte. La primera correcció va substituir 18 reptes diaris i 84 del dau. Aquestes ordres reprodueixen la correcció a partir dels catàlegs originals i validen les tres sèries.

```sh
dir=apps/web/src/remiglific/cataleg
tmp=$(mktemp -d)
git show "57819df5bcbb:$dir/RemiGlific-v2.json" > "$tmp/dia-original.json"
git show "57819df5bcbb:$dir/RemiGlific-dau.json" > "$tmp/dau-original.json"
npm run remiglific:genera -- --llavor 20261219 --intents 100000 --repara "$tmp/dia-original.json" --evita "$tmp/dau-original.json" --sortida "$tmp/dia.json"
npm run remiglific:genera -- --llavor 20261219 --intents 350000 --repara "$tmp/dau-original.json" --evita "$tmp/dia.json" --sortida "$tmp/dau.json"
cmp "$tmp/dia.json" "$dir/RemiGlific-v2.json"
cmp "$tmp/dau.json" "$dir/RemiGlific-dau.json"
npm run remiglific:valida
npm run remiglific:valida -- "$dir/RemiGlific-dau.json"
npm run remiglific:valida -- "$dir/RemiGlific-365.json"
```

Per preparar una altra sèrie es pot indicar `--evita cataleg-anterior.json` i augmentar els intents. Amb `--estadistiques resultats.json` es poden ponderar famílies de reptes amb deu observacions o més, sense relaxar els filtres. L’entrada és una llista local de resultats anònims amb `id` del repte, `hints`, `moves` i `seconds`. El generador no es connecta a Firebase. Per publicar una sèrie nova cal assignar-li una versió pròpia al lector i al desat i afegir-ne la data al calendari, conservant els fitxers anteriors.

## Classificació

- Està separada de la resta, a Classificacions, amb les pestanyes «Avui» i «Ahir». Amb sessió de Google es publica automàticament.
- Ordre: menys pistes, després menys moviments i després menys temps. Si coincideixen tots tres, és un empat i comparteixen posició.
- L'índex és `score = (6 − pistes) × 100.000.000 + (999 − moviments) × 100.000 + (99.999 − segons)` (`ranking.ts`).
- Ruta: `remiglific/{AAAAMMDD}/resultats/{uid}`, amb els camps `alias`, `hints`, `moves`, `seconds`, `score` i `at`. Mai no s'hi desen el tauler, els faristols ni la solució.
- Es pot publicar avui o l'endemà (un repte començat abans de mitjanit), un sol cop per compte i dia.
- Si la connexió falla, el resultat es queda al dispositiu pendent de publicar i es torna a provar en recuperar la connexió o en obrir la classificació. La transacció només crea, de manera que no hi pot haver duplicats.
- Regles i passos de la consola: [FIREBASE.md](FIREBASE.md#el-remiglífic).

## Proves

- `apps/web/src/remiglific/unica.test.ts` comprova els 565 faristols i les 3.390 parelles, i juga tots els reptes al mínim, fitxa a fitxa. Per al repte diari també verifica el resultat desat i la puntuació enviada a Firestore.
- `apps/web/src/remiglific/remiglific.test.ts` cobreix el format inicial, el calendari, la represa, les ratxes i els empats.
- `apps/web/e2e/remiglific.spec.ts` cobreix els dos formats, les accions al navegador i l’adaptació a mòbil, tauleta i escriptori.
- `tools/remiglific-regles.mjs` prova les regles amb l’emulador. Vegeu [FIREBASE.md](FIREBASE.md#el-remiglífic).
