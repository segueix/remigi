# RemiCodi · Calibratge

Fitxer generat per `tools/remicodi-calibratge.ts` (no l’editis a mà). Llavors fixes: el mateix codi dona el mateix resultat. El joc fa servir 10 fitxes (vermell, blau, groc, negre i lila, amb l’1 i el 2), 4 fitxes amagades, 8 intents i un marc per fitxa: verd si és al seu lloc, blau si és en un altre lloc i vermell si no hi és.

### 10 fitxes amb el lila i un marc per fitxa (el joc), 5.040 combinacions, pistes per fitxa

| Jugador | Partides | Mitjana d’intents | Victòries amb 8 | En ≤ 4 | En ≤ 5 | En ≤ 6 | En ≤ 7 | En ≤ 10 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Principiant | 5.040 | 5,43 | 88,1 % | 46,4 % | 60,4 % | 69,6 % | 79,1 % | 99,1 % |
| Intermedi | 5.040 | 4,28 | 100,0 % | 64,8 % | 89,8 % | 98,0 % | 100,0 % | 100,0 % |
| Avançat | 5.040 | 3,83 | 100,0 % | 90,8 % | 100,0 % | 100,0 % | 100,0 % | 100,0 % |

Distribució (percentatge de partides resoltes en cada intent; «>8» no es resol amb 8 intents):

| Jugador | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | >8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Principiant | 0,0 % | 1,5 % | 15,8 % | 29,1 % | 13,9 % | 9,2 % | 9,5 % | 9,0 % | 11,9 % |
| Intermedi | 0,0 % | 1,4 % | 16,3 % | 47,1 % | 25,0 % | 8,2 % | 2,0 % | 0,0 % | 0,0 % |
| Avançat | 0,0 % | 0,3 % | 25,3 % | 65,1 % | 9,2 % | 0,0 % | 0,0 % | 0,0 % | 0,0 % |

### 10 fitxes amb pistes agrupades (descartades), 5.040 combinacions, pistes agrupades

| Jugador | Partides | Mitjana d’intents | Victòries amb 8 | En ≤ 4 | En ≤ 5 | En ≤ 6 | En ≤ 7 | En ≤ 10 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Principiant | 5.040 | 13,14 | 33,2 % | 7,3 % | 13,3 % | 20,0 % | 26,9 % | 45,9 % |
| Intermedi | 5.040 | 5,44 | 100,0 % | 16,0 % | 50,8 % | 87,6 % | 99,1 % | 100,0 % |
| Avançat | 5.040 | 5,25 | 100,0 % | 14,0 % | 62,0 % | 97,6 % | 100,0 % | 100,0 % |

Distribució (percentatge de partides resoltes en cada intent; «>8» no es resol amb 8 intents):

| Jugador | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | >8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Principiant | 0,0 % | 0,2 % | 2,3 % | 4,9 % | 6,0 % | 6,6 % | 6,9 % | 6,3 % | 66,8 % |
| Intermedi | 0,0 % | 0,3 % | 2,5 % | 13,3 % | 34,7 % | 36,8 % | 11,5 % | 0,9 % | 0,0 % |
| Avançat | 0,0 % | 0,1 % | 1,3 % | 12,6 % | 48,0 % | 35,6 % | 2,3 % | 0,0 % | 0,0 % |

### 8 fitxes amb pistes agrupades (la primera versió), 1.680 combinacions, pistes agrupades

| Jugador | Partides | Mitjana d’intents | Victòries amb 8 | En ≤ 4 | En ≤ 5 | En ≤ 6 | En ≤ 7 | En ≤ 10 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Principiant | 5.040 | 9,16 | 55,9 % | 15,7 % | 27,1 % | 36,6 % | 46,3 % | 69,9 % |
| Intermedi | 5.040 | 4,86 | 100,0 % | 32,4 % | 76,4 % | 97,3 % | 99,9 % | 100,0 % |
| Avançat | 1.680 | 4,70 | 100,0 % | 35,9 % | 89,8 % | 99,9 % | 100,0 % | 100,0 % |

Distribució (percentatge de partides resoltes en cada intent; «>8» no es resol amb 8 intents):

| Jugador | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | >8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Principiant | 0,1 % | 0,8 % | 5,9 % | 8,9 % | 11,4 % | 9,5 % | 9,7 % | 9,6 % | 44,1 % |
| Intermedi | 0,1 % | 0,8 % | 5,7 % | 25,9 % | 44,0 % | 21,0 % | 2,6 % | 0,1 % | 0,0 % |
| Avançat | 0,1 % | 0,2 % | 4,2 % | 31,5 % | 53,9 % | 10,2 % | 0,1 % | 0,0 % | 0,0 % |

## Lectura

- Amb la configuració del joc, el jugador intermedi resol de mitjana en 4,28 intents i guanya el 100,0 % de les partides amb 8 intents; l’avançat, en 3,83 (100,0 %); el principiant, en 5,43 (88,1 %).
- Diferència entre estratègies: principiant − intermedi = 1,15 intents; intermedi − avançat = 0,45 intents.
- Amb 10 fitxes i pistes agrupades (descartades): principiant 13,14 (33,2 %), intermedi 5,44 (100,0 %) i avançat 5,25 (100,0 %).
- Amb 8 fitxes i pistes agrupades (la primera versió): principiant 9,16 (55,9 %), intermedi 4,86 (100,0 %) i avançat 4,70 (100,0 %).
