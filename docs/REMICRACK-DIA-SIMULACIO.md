# RemiCrack del dia: simulació

Generat per `tools/remicrack-dia-simulacio.ts` (regles `rcd-1`): 42 reptes del dia seguits des del 2026-12-14 (les set formes, 6 vegades cada una), els mateixos taulers per a cada interval de comodí. Cap jugador fa servir les ajudes.

- **A l’atzar**: una jugada vàlida qualsevol (intercanvi o baixada del faristol).
- **Millor visible**: la jugada amb més punts directes (sense comptar les cascades, que no es veuen).

| Comodí cada | Jugador | Punts (mitjana) | Mediana | Mín.–màx. | Directes | Cadena | Jugades disponibles per torn | Torns amb comodí | Comodins nous | Torns amb el faristol | Torns amb baixada possible | Desbloquejos |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 32 | A l’atzar | 467,0 | 466,5 | 294–732 | 267,8 | 199,2 | 47,4 | 75 % | 5,1 | 8,8 de 15 | 100 % | 0 |
| 32 | Millor visible | 925,7 | 910,0 | 664–1448 | 639,7 | 286,0 | 48,7 | 80 % | 8,2 | 4,5 de 15 | 100 % | 0 |
| 48 | A l’atzar | 477,4 | 456,5 | 300–686 | 260,0 | 217,4 | 46,1 | 60 % | 3,8 | 8,7 de 15 | 100 % | 0 |
| 48 | Millor visible | 903,8 | 859,5 | 586–1336 | 628,9 | 275,0 | 47,4 | 64 % | 6,0 | 4,5 de 15 | 100 % | 0 |
| 64 | A l’atzar | 471,9 | 473,5 | 274–719 | 264,2 | 207,7 | 43,9 | 55 % | 2,8 | 8,7 de 15 | 100 % | 0 |
| 64 | Millor visible | 892,8 | 866,5 | 589–1340 | 617,1 | 275,7 | 45,1 | 52 % | 4,4 | 4,5 de 15 | 100 % | 0 |

## Lectura

- Amb 48, el jugador de la millor jugada visible fa 903,8 punts de mitjana (275,0 de cadena) i rep 6,0 comodins nous per partida; amb 32, 925,7 (8,2 comodins), i amb 64, 892,8 (4,4).
- La diferència entre jugar a l’atzar i triar la millor jugada visible (477,4 contra 903,8 amb 48) diu quant pesen les decisions davant de l’atzar de les caigudes.
- El faristol: el jugador a l’atzar el fa servir 8,7 torns de 15, i el de la millor jugada visible, 4,5.
- L’interval del comodí canvia poc la puntuació (2,4 % amb 32 i -1,2 % amb 64, respecte de 48), però sí quants torns hi ha un comodí a l’abast. Es manté 48 com a valor inicial fins a les proves de joc.
