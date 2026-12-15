# RemiCodi · Calibratge

Fitxer generat per `tools/remicodi-calibratge.ts` (no l’editis a mà). Llavors fixes: el mateix codi dona el mateix resultat.

### Configuració del joc: 8 fitxes, 1.680 combinacions

| Jugador | Partides | Mitjana d’intents | Victòries amb 8 | En ≤ 6 | En ≤ 7 | En ≤ 8 | En ≤ 10 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Principiant | 5.040 | 9,29 | 55,4 % | 36,2 % | 46,4 % | 55,4 % | 69,2 % |
| Intermedi | 5.040 | 4,88 | 100,0 % | 97,0 % | 99,9 % | 100,0 % | 100,0 % |
| Avançat | 1.680 | 4,70 | 100,0 % | 99,9 % | 100,0 % | 100,0 % | 100,0 % |

Distribució (percentatge de partides resoltes en cada intent; «>8» no es resol amb 8 intents):

| Jugador | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | >8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Principiant | 0,1 % | 0,6 % | 6,0 % | 8,9 % | 10,0 % | 10,5 % | 10,2 % | 9,0 % | 44,6 % |
| Intermedi | 0,2 % | 0,6 % | 5,4 % | 25,7 % | 44,8 % | 20,4 % | 2,9 % | 0,1 % | 0,0 % |
| Avançat | 0,1 % | 0,2 % | 4,2 % | 31,5 % | 53,9 % | 10,2 % | 0,1 % | 0,0 % | 0,0 % |

### Alternativa: 12 fitxes, 11.880 combinacions

| Jugador | Partides | Mitjana d’intents | Victòries amb 8 | En ≤ 6 | En ≤ 7 | En ≤ 8 | En ≤ 10 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Principiant | 11.880 | 16,81 | 19,3 % | 10,0 % | 14,4 % | 19,3 % | 29,4 % |
| Intermedi | 11.880 | 6,10 | 98,4 % | 64,8 % | 91,0 % | 98,4 % | 100,0 % |
| Avançat | 11.880 | 5,83 | 100,0 % | 82,2 % | 99,1 % | 100,0 % | 100,0 % |

Distribució (percentatge de partides resoltes en cada intent; «>8» no es resol amb 8 intents):

| Jugador | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | >8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Principiant | 0,0 % | 0,1 % | 0,8 % | 2,0 % | 3,2 % | 3,9 % | 4,4 % | 4,9 % | 80,7 % |
| Intermedi | 0,0 % | 0,1 % | 1,0 % | 5,6 % | 20,7 % | 37,3 % | 26,2 % | 7,4 % | 1,6 % |
| Avançat | 0,0 % | 0,0 % | 0,6 % | 4,5 % | 24,9 % | 52,2 % | 16,9 % | 0,9 % | 0,0 % |

## Lectura

- Amb 8 fitxes, el jugador intermedi resol de mitjana en 4,88 intents i guanya el 100,0 % de les partides amb 8 intents; l’avançat, en 4,70 (100,0 %); el principiant, en 9,29 (55,4 %).
- Diferència entre estratègies (8 fitxes): principiant − intermedi = 4,41 intents; intermedi − avançat = 0,18 intents.
- Amb 12 fitxes, l’intermedi necessita 6,10 intents (98,4 % de victòries amb 8) i l’avançat 5,83 (100,0 %); el principiant, 16,81 (19,3 %).
