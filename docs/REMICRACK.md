# RemiCrack

Joc de combinar fitxes del Remigi en una graella de 9×9 (en proves: s'obre
des de l'enllaç petit «RemiCrack» a baix de tot de l'inici).

## Peces

- **Fitxes** de l'1 al 6 en els quatre colors, a l'atzar: fons del seu color,
  número en blanc (el groc, vorejat de fosc perquè es llegeixi) i el símbol del
  color a la cantonada de dalt a la dreta.
- **Daus** blancs amb els punts liles (5 en començar, com a molt 8 alhora; un
  4 % de les peces noves).

## Regles

1. S'intercanvien dues peces veïnes (clic i clic, o lliscar el dit). Dues
   fitxes només s'intercanvien si fan una combinació; si no, tornen al seu lloc
   i no gasten moviment.
2. **Trio** (mateix número, colors diferents) o **escala** (tres números
   seguits del mateix color; no fa la volta, 5-6-1 no ho és): desapareix tota
   la **fila** (si és horitzontal) o la **columna** (si és vertical).
3. **Daus d'una línia esborrada**: esclaten i esborren la línia perpendicular
   que hi passa (la seva columna si la línia era una fila, la seva fila si era
   una columna). En cadena: cada dau esclata una vegada.
4. **Construcció**: una escala i un trio que comparteixen casella esborren la
   fila i la columna (en creu) i les caselles veïnes de la figura.
5. **Daus**: es mouen sempre (gasten un moviment encara que no combinin) i, a
   cada moviment, la cara puja un número (del 6 passa a l'1). Dins d'una
   combinació compten pel número de la cara i fan de qualsevol color.
6. **Dos daus junts** (moure'n un damunt de l'altre): desapareixen i
   s'emporten a l'atzar tantes fitxes com sumen les cares.
7. Les peces cauen, n'entren de noves per dalt i les combinacions que es formen
   soles esclaten en cadena: cada pas multiplica els punts com la successió
   de Fibonacci (×1, ×2, ×3, ×5, ×8, fins a ×13), i cada línia de més en el
   mateix pas hi suma la meitat (2 línies ×1,5; 3 línies ×2…). Després de cada
   pas de cadena, les peces noves porten més daus (6 % en lloc del 4 %; el
   límit de 8 daus al tauler no canvia).
8. **Mai no es barreja**: si després d'una jugada no quedés cap jugada que
   combini, es tornen a sortejar només les peces que acaben d'entrar (encara no
   s'han vist).

## Punts i nivells

| Acció | Punts |
|---|---|
| Cada peça eliminada | 10 |
| Cada línia esborrada | +40 |
| Cada dau que esclata | +60 |
| Construcció | +150 |
| Dos daus junts | suma de les cares × 20 |
| Pas de cadena | ×1, ×2, ×3, ×5, ×8, ×13 |
| Línies de més en el mateix pas | +×0,5 cadascuna |
| Moviment que sobra en passar el nivell | +100 |

Cada nivell: un objectiu de punts en 20 moviments. **El nivell només s'acaba
sol quan es gasten tots els moviments.** En arribar a l'objectiu (★) amb
moviments de sobres, surt un avís amb les dues opcions i el que val cadascuna:
**Acaba ara** (cada moviment que queda suma 100) o **Continua jugant** per
arribar a ★★ o ★★★; mentre es continua, el botó «Acaba el nivell (+N)» permet
plegar quan es vulgui, i els moviments que no s'hagin fet sumen 100 cadascun.
Abans el nivell s'acabava de cop en arribar a l'objectiu, i no s'entenia per
què. Estrelles: 1 a l'objectiu, 2 a
1,5 vegades, 3 al doble. Cada partida genera un tauler nou a l'atzar (sense
combinacions fetes i amb jugades).

## Dificultat adaptativa

Un grau de dificultat (`remicrack/dificultat.ts`) mou l'objectiu i l'ajuda de
les peces noves (la probabilitat que una peça nova s'assembli a una veïna):

- Passar un nivell: grau +1 (objectiu un 5 % més alt, una mica menys d'ajuda).
- No passar-lo: grau −1,4 (un 7 % més baix). Dos intents fallats seguits: 2
  moviments de més. Cap salt no passa del 8 %.
- L'objectiu va de 6.000 punts (grau 0, ajuda 15 %) fins a unes 20.400 (grau
  25), i no passa mai del 35 % del que fa de mitjana un jugador que tria a
  l'atzar sense ajuda (les puntuacions tenen una cua molt llarga).
  Més enllà, la dificultat la posa l'ajuda, que baixa fins a 0.
- Ajuda discreta: a partir de mitja partida, si vas per sota del 80 % del
  ritme necessari, les peces noves encaixen una mica més (com a molt +5 punts
  per jugada, fins al 45 %).

### Calibratge (simulació, desembre del 2026)

Amb el multiplicador de Fibonacci i més daus després de les cadenes; 20
moviments, 24 partides per valor, jugador que tria a l'atzar. Mitjana de
punts en 20 moviments: 58.400 sense ajuda, 71.200 (5 %), 82.900 (10 %),
139.400 (15 %); abans, 17.000–24.100.

| Objectiu | Ajuda | Passa | ★ | ★★ | ★★★ |
|---|---|---|---|---|---|
| 6.000 (grau 0) | 15 % | 24/24 | 9 | 3 | 12 |
| 15.000 | 0 % | 23/24 | 14 | 5 | 4 |
| 20.000 (≈ sostre) | 0 % | 21/24 | 14 | 3 | 4 |
| 25.000 | 0 % | 18/24 | 12 | 1 | 5 |

Abans del canvi, amb el sostre de 10.200 sense ajuda, el mateix jugador
passava 35 de 40 nivells i gairebé mai no feia més d'una estrella. Ara les
cadenes fan que la darrera jugada passi sovint de l'objectiu i les 2 o 3
estrelles són a l'abast. Un augment de daus més gran (fins al 12–20 %)
feia cadenes interminables (milions de punts) i es va descartar.

## Pantalla i pistes

- Al mòbil, el tauler queda centrat: a dalt hi ha nivell, moviments,
  estrelles i els punts amb la barra (marques de 2 i 3 estrelles) i el ritme
  (punts per moviment fets i els que calen); a baix, les estadístiques de la
  partida (línies, daus esclatats, cadena màxima, millor jugada, peces,
  rècord) i el botó de pista. A l'ordinador, les dades a l'esquerra i les
  estadístiques a la dreta.
- Fons: un paisatge (cel, sol, muntanyes i turons) dibuixat amb CSS i
  difuminat.
- Animació lenta: un raig recorre cada fila o columna que s'esborra, les
  peces hi esclaten una rere l'altra (45 ms entre peça i peça, 260 ms entre
  línia i línia, en l'ordre de la cadena de daus), surten els punts del pas
  i les peces noves cauen. Amb «reduir el moviment», tot va més de pressa.
- **Pistes**: el joc no en dona mai sol. El botó «Pista» marca una jugada
  que combina; n'hi ha 3 per nivell als primers graus i una menys cada 4
  graus (`hintsFor`): a partir del grau 12 no n'hi ha. Les que queden es
  desen amb la partida.

## Animacions, estrelles i so

- **Intercanvi**: les fitxes llisquen fins a la casella veïna; el dau **roda**
  com un cub (gira 90° en la direcció del moviment i queda al davant la cara
  nova, un número més). Dos daus junts xoquen. Una jugada que no val fa
  tremolar les dues peces.
- **Motiu**: abans d'esborrar cada pas, les peces del trio o l'escala (o els
  dos daus junts) **parpellegen en blanc amb el número negre**, totes al
  mateix ritme (cada 0,5 s): 1 s en el primer pas i 2 s en cada pas de
  **reacció en cadena**, amb el rètol «Reacció en cadena: pas N, punts ×M». Després el raig
  recorre la línia i les peces esclaten; els daus fan una explosió més gran.
- **Estrelles**: la barra va fins a les 3 estrelles (el doble de
  l'objectiu), amb una marca a cada llindar i els valors a sota (★ objectiu,
  ★★ 1,5 vegades, ★★★ el doble), marcats quan s'assoleixen. Una línia
  explica quan s'acaba el nivell i què val cada moviment que quedi. En
  acabar, el desglossament: punts de les jugades, moviments sobrants × 100,
  total, i què ha faltat per a cada estrella.
- **So** (`remicrack/so.ts`, sintetitzat amb Web Audio, es pot apagar amb el
  botó 🔊): triar, intercanviar, rodar el dau, xoc de daus, jugada no vàlida,
  cada parpelleig del motiu (més agut com més llarga la cadena), cadena, raig
  de cada línia, cada peça que esclata, explosió de dau, creu, peces que
  cauen, punts, estrella nova, pista, començar, moviments sobrants, guanyar i
  perdre.

## Desat

- `remigi:remicrack`: nivell, grau, intents fallats seguits i millor puntuació.
- `remigi:remicrack:partida`: la partida a mitges (es reprèn en pausa).
- Mentre es juga, una publicació nova no recarrega la pàgina.

## Codi

- `apps/web/src/remicrack/remicrack.ts`: regles pures (combinacions, línies,
  daus, cadena, peces noves, tauler nou), amb proves a `remicrack.test.ts`.
- `apps/web/src/remicrack/dificultat.ts` i `desat.ts`.
- `apps/web/src/screens/RemiCrackScreen.tsx`: la pantalla.
- `apps/web/e2e/remicrack.spec.ts`: prova de navegador.
