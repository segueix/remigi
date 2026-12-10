# RemiCrack: calibratge automàtic

Fitxer generat per `tools/recalibra-remicrack.ts` (`npm run recalibra`), que el workflow
`recalibra-remicrack.yml` executa sol cada vegada que canvia el motor del joc. No l’editis a mà.
Els valors són a `apps/web/src/remicrack/calibrat.ts`; el mètode, a `docs/REMICRACK.md`.

## Objectiu de referència (quadrat de 9×9, 20 moviments, 60 partides)

| Ajuda | Atzar: mitjana | Atzar: mediana | Hàbil: mitjana | Hàbil: mediana | `botMean` |
|---|---|---|---|---|---|
| 0 % | 20.067 | 18.380 | 38.049 | 36.258 | 20.100 |
| 5 % | 19.629 | 17.965 | 38.569 | 37.083 | 20.100 |
| 10 % | 21.044 | 20.785 | 39.131 | 38.968 | 21.000 |
| 15 % | 22.007 | 22.568 | 43.589 | 41.553 | 22.000 |

## Formes (sense ajuda, 60 partides per jugador; referència 27.319)

| Forma | Atzar: mediana | Hàbil: mediana | `familyFactor` |
|---|---|---|---|
| quadrat | 19.758 | 38.583 | 1,05 |
| octagon | 18.398 | 35.483 | 1,00 |
| cercle | 15.785 | 31.633 | 0,85 |
| piramide | 13.135 | 26.635 | 0,75 |
| rectangle | 13.368 | 30.718 | 0,80 |
| rombe | 10.993 | 26.553 | 0,70 |
| creu | 13.765 | 31.285 | 0,80 |
| copa | 14.728 | 29.718 | 0,80 |
| marc | 13.595 | 25.875 | 0,70 |
| pont | 15.665 | 30.218 | 0,85 |
| embut | 13.385 | 29.363 | 0,80 |
| arc | 16.358 | 32.270 | 0,90 |
| finestres | 13.878 | 26.805 | 0,75 |
| te | 12.855 | 27.548 | 0,75 |
| rellotge | 13.593 | 29.153 | 0,80 |
| ziga | 9.530 | 18.988 | 0,50 |
| escaire | 10.300 | 23.333 | 0,60 |
| escala | 7.548 | 17.415 | 0,45 |
| corona | 14.173 | 30.098 | 0,80 |
| campana | 11.230 | 23.443 | 0,65 |

## Elements (quadrat, grau 12, 30 partides per jugador; sense elements 30.750)

| Element | Mediana | Relació | `targetEffect` |
|---|---|---|---|
| neu | 30.260 | 0,98 | 1,00 |
| glac | 28.528 | 0,93 | 0,95 |
| bassal | 30.260 | 0,98 | 1,00 |
| boira | 30.260 | 0,98 | 1,00 |
| sorra | 28.528 | 0,93 | 0,95 |
| fulles | 30.260 | 0,98 | 1,00 |
| bloc | 30.211 | 0,98 | 1,00 |
| caixa | 31.303 | 1,02 | 1,00 |
| caixa2 | 31.100 | 1,01 | 1,00 |
| gel | 30.823 | 1,00 | 1,00 |
| cadena | 31.048 | 1,01 | 1,00 |
| molsa | 31.735 | 1,03 | 1,00 |
| teranyina | 30.780 | 1,00 | 1,00 |
| compte | 31.946 | 1,04 | 1,00 |
| tapada | 32.346 | 1,05 | 1,00 |
| camaleo | 29.733 | 0,97 | 1,00 |
| comodi | 49.409 | 1,61 | 1,25 |
| bomba | 32.105 | 1,04 | 1,00 |
| fletxa | 34.713 | 1,13 | 1,05 |
| llamp | 33.891 | 1,10 | 1,05 |
| numero | 32.750 | 1,07 | 1,05 |
| pinzell | 33.580 | 1,09 | 1,05 |
| remoli | 29.813 | 0,97 | 1,00 |
| doble | 33.270 | 1,08 | 1,05 |
| trucat | 38.391 | 1,25 | 1,10 |
| ou | 41.124 | 1,34 | 1,15 |
| daurada | 43.290 | 1,41 | 1,20 |
| bruta | 33.269 | 1,08 | 1,05 |
| mirall | 61.359 | 2,00 | 1,40 |
| portal | 30.903 | 1,00 | 1,00 |
| cinta | 47.010 | 1,53 | 1,25 |
| font | 38.156 | 1,24 | 1,10 |
| clepsidra | 39.924 | 1,30 | 1,15 |
| gerro | 32.684 | 1,06 | 1,05 |
| clau | 34.039 | 1,11 | 1,05 |
| cofre | 35.998 | 1,17 | 1,10 |
| bombeta | 36.886 | 1,20 | 1,10 |
| estrella | 40.433 | 1,31 | 1,15 |
| confeti | 48.993 | 1,59 | 1,25 |
| cor | 37.696 | 1,23 | 1,10 |
| llufa | 43.539 | 1,42 | 1,20 |
| ninot | 27.691 | 0,90 | 0,90 |
| pala | 34.866 | 1,13 | 1,05 |
| tortell | 40.686 | 1,32 | 1,15 |

## Més números (nivells Supercrack, per mida de tauler; ajuda del 10 %, 30 partides per jugador)

| Mida | Fitxes | Punts, en vegades l’1–3 | `numbersFactor` |
|---|---|---|---|
| petit (rombe, ziga, escala) | 1–4 | 0,92 | 0,90 |
| mitja (cercle, piramide) | 1–4 | 0,79 | 0,80 |
| mitja (cercle, piramide) | 1–5 | 0,77 | 0,75 |
| gran (quadrat, octagon) | 1–4 | 0,78 | 0,80 |
| gran (quadrat, octagon) | 1–5 | 0,71 | 0,70 |
| gran (quadrat, octagon) | 1–6 | 0,69 | 0,70 |
