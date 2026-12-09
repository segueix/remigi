# RemiCrack: calibratge automàtic

Fitxer generat per `tools/recalibra-remicrack.ts` (`npm run recalibra`), que el workflow
`recalibra-remicrack.yml` executa sol cada vegada que canvia el motor del joc. No l’editis a mà.
Els valors són a `apps/web/src/remicrack/calibrat.ts`; el mètode, a `docs/REMICRACK.md`.

## Objectiu de referència (quadrat de 9×9, 20 moviments, 60 partides)

| Ajuda | Atzar: mitjana | Atzar: mediana | Hàbil: mitjana | Hàbil: mediana | `botMean` |
|---|---|---|---|---|---|
| 0 % | 32.858 | 32.838 | 58.582 | 56.483 | 32.900 |
| 5 % | 35.221 | 34.503 | 59.183 | 55.150 | 35.200 |
| 10 % | 42.386 | 41.238 | 63.664 | 59.275 | 42.400 |
| 15 % | 48.375 | 48.348 | 73.323 | 70.535 | 48.400 |

## Formes (sense ajuda, 60 partides per jugador; referència 44.660)

| Forma | Atzar: mediana | Hàbil: mediana | `familyFactor` |
|---|---|---|---|
| quadrat | 53.325 | 87.035 | 1,55 |
| octagon | 39.175 | 78.233 | 1,30 |
| cercle | 31.290 | 52.563 | 0,95 |
| piramide | 20.458 | 39.563 | 0,65 |
| rectangle | 29.410 | 48.065 | 0,85 |
| rombe | 37.793 | 63.085 | 1,15 |
| creu | 26.315 | 43.023 | 0,80 |
| copa | 28.998 | 47.428 | 0,85 |
| marc | 32.300 | 58.800 | 1,00 |
| pont | 65.805 | 97.700 | 1,85 |
| embut | 27.833 | 45.748 | 0,80 |
| arc | 31.038 | 54.415 | 0,95 |
| finestres | 46.328 | 73.453 | 1,35 |
| te | 59.718 | 87.378 | 1,65 |
| rellotge | 30.675 | 50.965 | 0,90 |
| ziga | 19.838 | 36.208 | 0,65 |
| escaire | 27.705 | 47.573 | 0,85 |
| escala | 14.910 | 24.663 | 0,45 |

## Elements (quadrat, grau 12, 30 partides per jugador; sense elements 81.955)

| Element | Mediana | Relació | `targetEffect` |
|---|---|---|---|
| neu | 68.556 | 0,84 | 0,85 |
| glac | 67.954 | 0,83 | 0,85 |
| bloc | 83.080 | 1,01 | 1,00 |
| caixa | 76.950 | 0,94 | 0,95 |
| caixa2 | 75.828 | 0,93 | 0,95 |
| gel | 71.935 | 0,88 | 0,90 |
| cadena | 81.124 | 0,99 | 1,00 |
| molsa | 75.024 | 0,92 | 0,95 |
| teranyina | 84.053 | 1,03 | 1,00 |
| compte | 73.925 | 0,90 | 0,90 |
| tapada | 84.431 | 1,03 | 1,00 |
| camaleo | 74.181 | 0,91 | 0,90 |
| comodi | 155.361 | 1,90 | 1,70 |
| bomba | 81.729 | 1,00 | 1,00 |
| fletxa | 85.824 | 1,05 | 1,00 |
| llamp | 89.759 | 1,10 | 1,10 |
| numero | 98.188 | 1,20 | 1,15 |
| pinzell | 79.443 | 0,97 | 1,00 |
| remoli | 90.763 | 1,11 | 1,10 |
| doble | 85.758 | 1,05 | 1,00 |
| trucat | 113.846 | 1,39 | 1,30 |
| ou | 104.230 | 1,27 | 1,25 |
| daurada | 111.795 | 1,36 | 1,30 |
| bruta | 77.699 | 0,95 | 0,95 |
| mirall | 171.781 | 2,10 | 1,90 |
| portal | 77.808 | 0,95 | 0,95 |
| cinta | 110.884 | 1,35 | 1,30 |
| font | 85.910 | 1,05 | 1,00 |
| clepsidra | 133.843 | 1,63 | 1,50 |
| gerro | 79.313 | 0,97 | 1,00 |
| clau | 64.503 | 0,79 | 0,80 |
| cofre | 87.874 | 1,07 | 1,05 |
| bombeta | 33.385 | 0,41 | 0,45 |
| estrella | 88.214 | 1,08 | 1,05 |
