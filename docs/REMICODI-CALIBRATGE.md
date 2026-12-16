# RemiCodi · Calibratge

Fitxer generat per `tools/remicodi-calibratge.ts` (no l’editis a mà). Llavors fixes: el mateix codi dona el mateix resultat. Cada intent rep un marc per fitxa: verd (al lloc), blau (en un altre lloc) o vermell (no hi és).

### Configuració del joc: 8 fitxes, 1.680 combinacions

| Jugador | Partides | Mitjana d’intents | Victòries amb 8 | En ≤ 4 | En ≤ 5 | En ≤ 6 | En ≤ 7 | En ≤ 10 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Principiant | 5.040 | 3,89 | 99,9 % | 78,7 % | 88,2 % | 94,5 % | 98,9 % | 100,0 % |
| Intermedi | 5.040 | 3,55 | 100,0 % | 93,0 % | 100,0 % | 100,0 % | 100,0 % | 100,0 % |
| Avançat | 1.680 | 3,40 | 100,0 % | 99,7 % | 100,0 % | 100,0 % | 100,0 % | 100,0 % |

Distribució (percentatge de partides resoltes en cada intent; «>8» no es resol amb 8 intents):

| Jugador | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | >8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Principiant | 0,1 % | 4,5 % | 41,6 % | 32,4 % | 9,5 % | 6,3 % | 4,4 % | 1,0 % | 0,1 % |
| Intermedi | 0,1 % | 4,8 % | 41,5 % | 46,6 % | 7,0 % | 0,0 % | 0,0 % | 0,0 % | 0,0 % |
| Avançat | 0,1 % | 1,2 % | 58,0 % | 40,5 % | 0,3 % | 0,0 % | 0,0 % | 0,0 % | 0,0 % |

### Alternativa: 12 fitxes, 11.880 combinacions

| Jugador | Partides | Mitjana d’intents | Victòries amb 8 | En ≤ 4 | En ≤ 5 | En ≤ 6 | En ≤ 7 | En ≤ 10 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Principiant | 11.880 | 7,15 | 65,7 % | 24,1 % | 38,1 % | 48,0 % | 56,9 % | 83,1 % |
| Intermedi | 11.880 | 5,02 | 99,2 % | 34,6 % | 71,1 % | 88,2 % | 96,2 % | 100,0 % |
| Avançat | 11.880 | 4,30 | 100,0 % | 63,4 % | 99,7 % | 100,0 % | 100,0 % | 100,0 % |

Distribució (percentatge de partides resoltes en cada intent; «>8» no es resol amb 8 intents):

| Jugador | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | >8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Principiant | 0,0 % | 0,5 % | 7,4 % | 16,2 % | 14,0 % | 9,9 % | 8,9 % | 8,7 % | 34,3 % |
| Intermedi | 0,0 % | 0,6 % | 7,1 % | 26,9 % | 36,4 % | 17,1 % | 8,0 % | 3,1 % | 0,8 % |
| Avançat | 0,0 % | 0,1 % | 6,5 % | 56,8 % | 36,3 % | 0,3 % | 0,0 % | 0,0 % | 0,0 % |

## Lectura

- Amb 8 fitxes, el jugador intermedi resol de mitjana en 3,55 intents i guanya el 100,0 % de les partides amb 8 intents; l’avançat, en 3,40 (100,0 %); el principiant, en 3,89 (99,9 %).
- Diferència entre estratègies (8 fitxes): principiant − intermedi = 0,33 intents; intermedi − avançat = 0,16 intents.
- Amb 12 fitxes, l’intermedi necessita 5,02 intents (99,2 % de victòries amb 8) i l’avançat 4,30 (100,0 %); el principiant, 7,15 (65,7 %).
- Amb 6 intents i 8 fitxes guanyarien el 94,5 % (principiant), el 100,0 % (intermedi) i el 100,0 % (avançat).
