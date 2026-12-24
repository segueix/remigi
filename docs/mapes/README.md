# El camí de RemiCrack

El jugador ha de poder seguir el recorregut d’un cop d’ull i reconèixer el capítol pel paisatge. La referència és una maqueta de joguina vista des de dalt, amb el volum suficient per veure els cantells i les façanes.

## Referències visuals

Aquestes làmines són renders del generador SVG amb marcadors de nivell simplificats. Serveixen per comparar enquadrament, decoració i recorregut. A l’aplicació, revisa també l’avatar, els rètols, els cofres, les estrelles i les àrees tàctils. La vista nocturna de la làmina aproxima el tint del joc.

| Enquadrament | Abans | Referència nova |
|---|---|---|
| Mòbil de 360 px, neu, capítols 1–3 | [Original](abans-inici.jpg) | [Capsa, riera i bosc](nou-inici.jpg) |
| Mòbil de 360 px, dia, capítols 4–6 | [Original](abans-terres.jpg) | [Poble, oasi i illes](nou-terres.jpg) |
| Mòbil de 320 px, nit, capítols 7–10 | [Original](abans-nit.jpg) | [Cims, fira, estels i partida](nou-nit.jpg) |
| Tauleta de 768 px | [Original](abans-tauleta.jpg) | [Els gorgs](nou-tauleta.jpg) |
| Escriptori de 1.200 px | [Original](abans-escriptori.jpg) | [Les clarianes](nou-escriptori.jpg) |
| 2026-12-12 · capítols 1 (Nadal), 2 i 12 | [Fitxes de dòmino](2026-12-12-abans.jpg) | [Fitxes del Remigi i aigua unida](2026-12-12-nou.jpg) |
| 2026-12-24 · capítol 16, escena refeta | [Abans, a l'esquerra](2026-12-24-illetes.jpg) | [Ara, a la dreta](2026-12-24-illetes.jpg) |
| 2026-12-24 · capítol 21, a l'aplicació | Capítol nou | [Sencer, de dia, de nit i des del nivell 300](2026-12-24-ametllers.jpg) · [Tauleta i escriptori](2026-12-24-ametllers-mides.jpg) |
| 2026-12-24 · esclat d'una fitxa | [Abans, a dalt](2026-12-24-esclat.jpg) | [Ara, a baix](2026-12-24-esclat.jpg) |

![Mapa amb neu, gorgs i escales](nou-inici.jpg)

![Tram diürn dels capítols quatre a sis](nou-terres.jpg)

![Tram nocturn dels capítols set a deu](nou-nit.jpg)

## Composició

— Traça el recorregut amb les fitxes de `remigiPath` a `cami.ts`. Les unions són fitxes del Remigi triades a l’atzar reproduïble (`pathTile`): fons vermell, blau, taronja o negre i el número de l’1 al 13 en blanc. Els botons porten els números dels nivells. El tram pendent fa servir les mateixes fitxes en gris. Calcula cada interval a partir dels mateixos dos nivells als dos costats del tall.

— Situa un lloc recognoscible al principi, al mig i al final del capítol. Fes que l’acció evolucioni. Per exemple, al capítol 3 la fitxa de la clariana puja de l’1 al 3. Mantén els centres dels llocs principals a la franja central del món, entre x=340 i x=660. Afegeix profunditat als marges per a pantalles grans.

— Dibuixa cada escena nova a `escenes.ts` segons el conte. Tria la silueta, la paleta i el relleu del lloc. Reserva espais tranquils. Agrupa les peces que tenen relació. L’aigua continua entre els gorgs, els peixos viuen a l’aigua i els edificis reposen sobre terra. Pinta els rius i les basses que s’hi uneixen amb `waters` (capa a capa: riba, sorra, fons i aigua), perquè no quedi cap tall on el riu entra a la bassa. Les basses soles van enfonsades (`basin`, `conca`) amb una aurèola humida, i els illots (`terrace`) porten un faldó que els fon amb el terra.

— Reutilitza `D`, `E`, `EINES` i el catàleg de `rebost.ts`. Fes servir el contorn #2b2340, llum superior esquerra, ombres cap avall a la dreta i cares de color amb un reflex clar. Per posar a mà una peça del rebost, `c.rebost`. Les formes irregulars utilitzen `blob`. Registra els conjunts amb `put`, les peces secundàries amb `maybe` i els espais lliures amb `keep`. Comprova les siluetes amb neu i sense.

— Els llums passen per `glow`. Les animacions han de ser discretes i seguir la preferència de moviment reduït i el mode lleuger. El jugador ha de poder llegir i prémer el nivell mentre es mou el decorat. Conserva l’atzar reproduïble i el dibuix per trams.

## A cada lliurament mensual

1. Afegeix una millora visual compartida i una animació ambiental amb alternativa estàtica.
2. Mantén el mínim existent del rebost, nou peces noves o tantes com el mes anterior si en tenia més. Crea almenys tres variants de cadascuna.
3. Millora una escena antiga de manera deliberada. Conserva els números, la posició dels nivells i les partides. La incorporació de peces al catàleg mensual continua limitada per data.
4. Genera la galeria i compara-la amb aquestes referències i els capítols 13 i 17. Revisa a l’aplicació la vista de dia, de nit i amb neu en mòbil, tauleta i escriptori. Inclou el mode lleuger i el moviment reduït.
5. A la proposta de fusió adjunta l’abans i el després del mateix tram i explica quina millora es veu. Afegeix les noves referències amb data i anota les decisions a la guia mensual. Mantén les imatges anteriors per poder detectar regressions.

Des de `apps/web`, amb les dependències del projecte instal·lades, executa les comprovacions següents.

```sh
npx tsc --noEmit -p .
npx vitest run src/remicrack/{cami,escenes,capitols,mapa-espai,mapa-varietat}.test.ts
GALERIA=/tmp/remicrack-mapes npx vitest run src/remicrack/galeria.test.ts
npx playwright test e2e/remicrack.spec.ts e2e/remicrack-app.spec.ts
```

Obre els fitxers mapes.html i rebost.html de la galeria. Comprova que els objectes, les ombres i els cantells continuen sent llegibles a l’escala del telèfon. Si cal corregir una col·lisió, mou l’objecte i torna a passar les proves.
