# RemiCrack: calibratge automàtic

Fitxer generat per `tools/recalibra-remicrack.ts` (`npm run recalibra`), que el workflow
`recalibra-remicrack.yml` executa sol cada vegada que canvia el motor del joc. No l’editis a mà.
Els valors són a `apps/web/src/remicrack/calibrat.ts`; el mètode, a `docs/REMICRACK.md`.

## Objectiu de referència (quadrat de 9×9, 20 moviments, 60 partides)

| Ajuda | Atzar: mitjana | Atzar: mediana | Hàbil: mitjana | Hàbil: mediana | `botMean` |
|---|---|---|---|---|---|
| 0 % | 19.664 | 18.380 | 38.236 | 36.483 | 19.700 |
| 5 % | 20.169 | 18.500 | 38.640 | 37.083 | 20.200 |
| 10 % | 20.845 | 20.468 | 38.583 | 38.138 | 20.800 |
| 15 % | 22.419 | 23.008 | 44.053 | 41.530 | 22.400 |

## Formes (sense ajuda, 60 partides per jugador; referència 27.431)

| Forma | Atzar: mediana | Hàbil: mediana | `familyFactor` |
|---|---|---|---|
| quadrat | 19.758 | 38.583 | 1,05 |
| octagon | 18.398 | 35.483 | 1,00 |
| cercle | 15.785 | 31.633 | 0,85 |
| piramide | 13.225 | 26.470 | 0,70 |
| rectangle | 13.275 | 30.718 | 0,80 |
| rombe | 12.455 | 26.718 | 0,70 |
| creu | 13.765 | 31.005 | 0,80 |
| copa | 14.728 | 29.718 | 0,80 |
| marc | 13.748 | 26.328 | 0,75 |
| pont | 16.000 | 30.218 | 0,85 |
| embut | 14.093 | 29.845 | 0,80 |
| arc | 16.358 | 32.270 | 0,90 |
| finestres | 13.693 | 27.515 | 0,75 |
| te | 12.680 | 27.763 | 0,75 |
| rellotge | 13.593 | 29.318 | 0,80 |
| ziga | 8.993 | 19.048 | 0,50 |
| escaire | 10.288 | 23.363 | 0,60 |
| escala | 7.648 | 17.335 | 0,45 |

## Elements (quadrat, grau 12, 30 partides per jugador; sense elements 30.750)

| Element | Mediana | Relació | `targetEffect` |
|---|---|---|---|
| neu | 30.260 | 0,98 | 1,00 |
| glac | 28.528 | 0,93 | 0,95 |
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
| comodi | 49.409 | 1,61 | 1,50 |
| bomba | 32.105 | 1,04 | 1,00 |
| fletxa | 34.713 | 1,13 | 1,10 |
| llamp | 33.891 | 1,10 | 1,10 |
| numero | 32.750 | 1,07 | 1,05 |
| pinzell | 33.580 | 1,09 | 1,10 |
| remoli | 29.813 | 0,97 | 1,00 |
| doble | 33.270 | 1,08 | 1,05 |
| trucat | 38.391 | 1,25 | 1,20 |
| ou | 41.124 | 1,34 | 1,30 |
| daurada | 43.290 | 1,41 | 1,35 |
| bruta | 33.269 | 1,08 | 1,05 |
| mirall | 61.359 | 2,00 | 1,80 |
| portal | 30.903 | 1,00 | 1,00 |
| cinta | 47.010 | 1,53 | 1,45 |
| font | 38.156 | 1,24 | 1,20 |
| clepsidra | 39.924 | 1,30 | 1,25 |
| gerro | 32.684 | 1,06 | 1,05 |
| clau | 34.039 | 1,11 | 1,10 |
| cofre | 35.998 | 1,17 | 1,15 |
| bombeta | 17.110 | 0,56 | 0,60 |
| estrella | 40.433 | 1,31 | 1,25 |
