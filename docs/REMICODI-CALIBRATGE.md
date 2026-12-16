# RemiCodi · Calibratge

Fitxer generat per `tools/remicodi-calibratge.ts` (no l’editis a mà). Llavors fixes: el mateix codi dona el mateix resultat. El joc té 15 fitxes (vermell, blau, groc, negre i lila, de l’1 al 3), 4 fitxes amagades sense repeticions (32.760 faristols), 8 intents, un marc per fitxa i la regla de deducció: les fitxes descobertes (verdes o blaves) s’han de tornar a jugar, amb l’excepció de les tres (vegeu [REMICODI.md](REMICODI.md)). Cada intent de cada jugador automàtic es comprova amb el validador del joc.

### El joc: 15 fitxes amb la regla de deducció, els 32.760 faristols

| Jugador | Partides | Mitjana d’intents | Màxim | Victòries amb 8 | En ≤ 5 | En ≤ 6 | En ≤ 7 | En ≤ 10 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Referència | 32.760 | 5,73584 | 7 | 100,0 % | 34,3 % | 80,9 % | 100,0 % | 100,0 % |
| Referència sense l’excepció | 32.760 | 6,21838 | 12 | 89,7 % | 36,4 % | 62,4 % | 79,5 % | 98,5 % |
| Intermedi | 32.760 | 6,21505 | 12 | 89,8 % | 36,2 % | 62,4 % | 79,8 % | 98,6 % |
| Principiant | 32.760 | 6,22625 | 12 | 89,8 % | 36,1 % | 62,3 % | 79,5 % | 98,5 % |

Partides resoltes en cada intent («>8»: no es resol amb 8 intents):

| Jugador | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | >8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Referència | 1 | 44 | 491 | 2.571 | 8.126 | 15.259 | 6.268 | 0 | 0 |
| Referència sense l’excepció | 1 | 76 | 843 | 3.431 | 7.558 | 8.535 | 5.596 | 3.360 | 3.360 |
| Intermedi | 1 | 81 | 891 | 3.357 | 7.528 | 8.574 | 5.697 | 3.279 | 3.352 |
| Principiant | 2 | 84 | 832 | 3.323 | 7.574 | 8.590 | 5.627 | 3.371 | 3.357 |

### Per comparar: 15 fitxes sense la regla

| Jugador | Partides | Mitjana d’intents | Màxim | Victòries amb 8 | En ≤ 5 | En ≤ 6 | En ≤ 7 | En ≤ 10 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Principiant sense la regla | 32.760 | 9,81270 | 30 | 41,4 % | 18,4 % | 26,1 % | 33,7 % | 56,2 % |

Partides resoltes en cada intent («>8»: no es resol amb 8 intents):

| Jugador | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | >8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Principiant sense la regla | 0 | 75 | 831 | 2.313 | 2.823 | 2.516 | 2.485 | 2.524 | 19.193 |

### Per comparar: el joc d’abans (10 fitxes, sense la regla), els 5.040 faristols

| Jugador | Partides | Mitjana d’intents | Màxim | Victòries amb 8 | En ≤ 5 | En ≤ 6 | En ≤ 7 | En ≤ 10 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Intermedi | 5.040 | 4,27738 | 7 | 100,0 % | 89,8 % | 98,0 % | 100,0 % | 100,0 % |
| Principiant | 5.040 | 5,46171 | 13 | 88,0 % | 59,7 % | 69,6 % | 78,4 % | 99,1 % |

Partides resoltes en cada intent («>8»: no es resol amb 8 intents):

| Jugador | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | >8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Intermedi | 1 | 81 | 859 | 2.293 | 1.290 | 416 | 100 | 0 | 0 |
| Principiant | 2 | 62 | 811 | 1.393 | 743 | 498 | 444 | 480 | 607 |

## L’estratègia de referència

- Distribució obtinguda (1 a 8 intents): 1, 44, 491, 2.571, 8.126, 15.259, 6.268, 0; mitjana 5,73584; màxim 7.
- Distribució de referència de l’especificació: 1, 44, 491, 2.571, 8.126, 15.259, 6.268, 0; mitjana 5,73584.
- **Coincideixen exactament.**
- L’arbre de decisions té 40.488 decisions; en 7.728 es juga una fila d’exploració (dues descobertes i dues fitxes noves).

## Lectura

- La referència resol tots els faristols en 7 intents com a molt (100,0 % amb 8). És una estratègia de referència, no una garantia per a qualsevol jugador.
- L’excepció de les tres val 0,483 intents de mitjana a la referència (sense, 6,218 i un màxim de 12).
- L’intermedi (un candidat a l’atzar a cada torn) fa 6,22 intents de mitjana i guanya el 89,8 % amb 8 intents. Com que un candidat sempre compleix la regla, la regla no el canvia.
- El principiant, que només recorda els dos últims intents, fa 6,23 intents i guanya el 89,8 %. Sense la regla, amb les mateixes 15 fitxes, faria 9,81 intents i guanyaria el 41,4 %: la regla l’obliga a aprofitar els encerts.
- Amb el joc d’abans (10 fitxes): intermedi 4,28 (100,0 %) i principiant 5,46 (88,0 %).
- Es pot perdre: amb males decisions es poden gastar els 8 intents (el principiant no resol el 10,2 % dels faristols).
