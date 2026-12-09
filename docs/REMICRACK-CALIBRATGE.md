# RemiCrack: calibratge automàtic

Fitxer generat per `tools/recalibra-remicrack.ts` (`npm run recalibra`), que el workflow
`recalibra-remicrack.yml` executa sol cada vegada que canvia el motor del joc. No l’editis a mà.
Els valors són a `apps/web/src/remicrack/calibrat.ts`; el mètode, a `docs/REMICRACK.md`.

## Objectiu de referència (quadrat de 9×9, 20 moviments, 60 partides)

| Ajuda | Atzar: mitjana | Atzar: mediana | Hàbil: mitjana | Hàbil: mediana | `botMean` |
|---|---|---|---|---|---|
| 0 % | 30.983 | 30.263 | 51.959 | 49.708 | 31.000 |
| 5 % | 34.861 | 32.178 | 54.035 | 56.755 | 34.900 |
| 10 % | 42.793 | 41.115 | 56.109 | 53.315 | 42.800 |
| 15 % | 42.686 | 39.473 | 69.748 | 66.813 | 42.800 |

## Formes (sense ajuda, 60 partides per jugador; referència 39.985)

| Forma | Atzar: mediana | Hàbil: mediana | `familyFactor` |
|---|---|---|---|
| quadrat | 25.390 | 45.298 | 0,90 |
| octagon | 21.565 | 39.705 | 0,75 |
| cercle | 20.178 | 30.370 | 0,65 |
| piramide | 14.503 | 25.023 | 0,50 |
| rectangle | 16.875 | 29.413 | 0,60 |
| rombe | 16.728 | 28.758 | 0,55 |
| creu | 16.113 | 27.840 | 0,55 |
| copa | 17.873 | 29.313 | 0,60 |
| marc | 16.995 | 28.483 | 0,55 |
| pont | 25.845 | 36.823 | 0,80 |
| embut | 16.558 | 28.455 | 0,55 |
| arc | 18.853 | 29.338 | 0,60 |
| finestres | 21.818 | 31.293 | 0,65 |
| te | 21.178 | 38.335 | 0,75 |
| rellotge | 17.163 | 30.763 | 0,60 |
| ziga | 11.308 | 20.320 | 0,40 |
| escaire | 16.023 | 25.405 | 0,50 |
| escala | 8.133 | 15.720 | 0,30 |

## Elements (quadrat, grau 12, 30 partides per jugador; sense elements 36.858)

| Element | Mediana | Relació | `targetEffect` |
|---|---|---|---|
| neu | 34.339 | 0,93 | 0,95 |
| glac | 33.984 | 0,92 | 0,95 |
| bloc | 36.438 | 0,99 | 1,00 |
| caixa | 34.750 | 0,94 | 0,95 |
| caixa2 | 35.128 | 0,95 | 0,95 |
| gel | 38.738 | 1,05 | 1,00 |
| cadena | 39.569 | 1,07 | 1,05 |
| molsa | 34.916 | 0,95 | 0,95 |
| teranyina | 41.859 | 1,14 | 1,10 |
| compte | 36.871 | 1,00 | 1,00 |
| tapada | 38.528 | 1,05 | 1,00 |
| camaleo | 38.590 | 1,05 | 1,00 |
| comodi | 64.125 | 1,74 | 1,60 |
| bomba | 39.031 | 1,06 | 1,00 |
| fletxa | 46.380 | 1,26 | 1,20 |
| llamp | 45.806 | 1,24 | 1,20 |
| numero | 45.494 | 1,23 | 1,20 |
| pinzell | 34.939 | 0,95 | 0,95 |
| remoli | 37.599 | 1,02 | 1,00 |
| doble | 39.146 | 1,06 | 1,05 |
| trucat | 54.023 | 1,47 | 1,40 |
| ou | 48.621 | 1,32 | 1,25 |
| daurada | 51.161 | 1,39 | 1,30 |
| bruta | 39.670 | 1,08 | 1,05 |
| mirall | 83.274 | 2,26 | 2,00 |
| portal | 41.615 | 1,13 | 1,10 |
| cinta | 48.308 | 1,31 | 1,25 |
| font | 40.906 | 1,11 | 1,10 |
| clepsidra | 65.380 | 1,77 | 1,65 |
| gerro | 39.574 | 1,07 | 1,05 |
| clau | 35.823 | 0,97 | 1,00 |
| cofre | 40.858 | 1,11 | 1,10 |
| bombeta | 16.883 | 0,46 | 0,50 |
| estrella | 43.739 | 1,19 | 1,15 |
