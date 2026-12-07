# RemiCrack

Joc de combinar fitxes del Remigi en una graella de com a molt 9×9 (en proves:
s'obre des de l'enllaç petit «RemiCrack» a baix de tot de l'inici). Cada nivell
té una forma pròpia (vegeu *Nivells i formes*).

## Peces

- **Fitxes** en els quatre colors, a l'atzar, de l'1 al N del nivell (6, 5 o 4
  segons la forma): fons del seu color amb relleu, número gran en blanc (el
  groc, vorejat de fosc) i el símbol petit del color a la cantonada.
- **Daus** blancs amb punts liles grans i vora lila, sempre de sis cares (5 en
  començar al quadrat sencer, proporcionalment menys en formes petites i com a
  mínim 2; com a molt 8 alhora; un 4 % de les peces noves).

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

## Nivells i formes

El tauler és de **8×8** (el motor treballa en una graella de 9×9 amb la
darrera fila i la darrera columna sempre buides; la pantalla només en mostra
8×8). Una **màscara** de caselles actives, independent de les peces
(`remicrack/nivells.ts`), dona la forma de cada nivell. Del número de nivell i
de la versió del generador (`GENERATOR_VERSION = 2`) surten, de manera
reproduïble, la forma, la variant i el rang de números. Les fitxes tenen la
mateixa mida en totes les formes.

- **Nivells 1–18**: les 18 formes en ordre: el quadrat, l'octàgon, el cercle,
  la piràmide, el rectangle, el rombe, la creu, la copa, el marc, el pont,
  l'embut, l'arc, les finestres, la te, el rellotge, la ziga-zaga, l'escaire i
  l'escala.
- **A partir del 19**: cada volta de 18 nivells remena les 18 formes (a
  l'atzar, però reproduïble); la primera d'una volta mai no és la darrera de
  l'anterior, de manera que **la forma canvia a cada nivell**. Algunes surten
  en mirall (50 %) o capgirades (25 %); en les formes simètriques no canvia
  res. En 120 nivells surten 22 siluetes diferents.
- **Capítols de deu nivells**, cadascun amb la seva paleta de fons (6 paletes
  que es reprenen) i deu posicions marcades a la capçalera.
- **Validació**: forma connectada, prou gran, cada casella activa dins d'un tram
  de 3 o més i trams de 3 en les dues direccions. Si no ho és, s'hi proven
  altres variants i, si no, la **forma de reserva** (el quadrat). El tauler
  inicial es genera amb 300 intents com a molt; si no n'hi ha cap de vàlid,
  també es fa servir la forma de reserva.
- **Reintentar** un nivell conserva la silueta i reparteix les peces de nou.
  **Reprendre** recupera exactament el tauler i l'estat aleatori desats.

### Rang de números i objectiu per forma

Cada forma defineix de l'1 a quin número van les fitxes (les inicials i les
que entren) i un factor de l'objectiu. El rang surt de les jugades possibles a
l'inici (8–12 de mitjana; amb menys números, més jugades). El factor és la
mediana de punts de la forma sense ajuda dividida per la del quadrat de 9×9
amb què es va calibrar el grau (60 partides, dos jugadors automàtics,
desembre del 2026):

| Forma | Números | Jugades a l'inici | Mediana sense ajuda | Factor |
|---|---|---|---|---|
| Quadrat 9×9 (referència) | 1–6 | 14,4 | 49.600 | ×1 |
| Quadrat | 1–6 | 11,3 | 22.400 | ×0,45 |
| Octàgon | 1–6 | 10,2 | 19.600 | ×0,4 |
| Cercle | 1–6 | 8,3 | 14.000 | ×0,3 |
| Piràmide | 1–5 | 8,6 | 14.900 | ×0,3 |
| Rectangle | 1–5 | 9,6 | 20.800 | ×0,4 |
| Rombe | 1–4 | 9,0 | 22.600 | ×0,45 |
| Creu | 1–5 | 9,1 | 19.800 | ×0,4 |
| Copa | 1–5 | 9,3 | 19.300 | ×0,4 |
| Marc | 1–4 | 7,4 | 19.500 | ×0,4 |
| Pont | 1–4 | 10,1 | 32.200 | ×0,65 |
| Embut | 1–5 | 8,5 | 20.000 | ×0,4 |
| Arc | 1–5 | 9,3 | 24.800 | ×0,5 |
| Finestres | 1–4 | 6,8 | 27.100 | ×0,55 |
| Te | 1–4 | 10,3 | 36.400 | ×0,75 |
| Rellotge | 1–4 | 12,0 | 59.100 | ×1,2 |
| Ziga-zaga | 1–4 | 8,2 | 11.600 | ×0,25 |
| Escaire | 1–4 | 7,8 | 15.200 | ×0,3 |
| Escala | 1–4 | 7,1 | 7.400 | ×0,15 |

Comprovació amb els factors (sostre, sense ajuda, 60 partides per forma i
jugador): cada forma es passa entre el 83 % i el 100 % de les vegades (el
9×9 de referència, el 92 %), i fa ★★★ entre el 52 % i el 75 %; abans del
factor anaven del 0 % de l'escala al 95 % del rellotge. Cap bloqueig. Els
jugadors automàtics no aprofiten les pistes ni l'ajuda discreta; el 75–80 %
de victòries d'una persona el busca l'ajust adaptatiu (moviments i grau).

Les partides desades d'abans de les formes de 8×8 es reprenen amb la màscara
desada (o el quadrat de 9×9 amb l'1–6 si no en tenien), amb el nivell, el
rècord, les pistes i els moviments desats.

## Formes i regles

- Un **buit permanent** talla l'adjacència: no admet peces, tocs, pistes ni
  combinacions que el travessin.
- La **gravetat** actua dins de cada tram vertical continu de caselles actives,
  i les peces noves entren per la capçalera de cada tram.
- Quan una jugada esborra una fila o columna, el **raig** afecta totes les
  caselles actives de la línia, també a l'altra banda d'un buit; es dibuixa
  només damunt dels trams actius i la línia compta una sola vegada. La
  construcció, els dos daus junts i les cascades també respecten la màscara.
- Cada inici queda sense combinacions fetes i amb almenys tres jugades que
  puntuen; després de reomplir i resoldre les cascades queda almenys una jugada
  que puntua (si no, es tornen a sortejar només les peces que acaben d'entrar).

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

Cada nivell: un objectiu de punts en 20 moviments (l'objectiu del grau per
el factor de la família). **Arribar a l'objectiu no
acaba el nivell**: es continuen jugant els moviments, sense cap pregunta, per
a més estrelles. El nivell s'acaba quan es gasten tots els moviments, o abans
si s'arriba a les 3 estrelles (el doble de l'objectiu): llavors cada moviment
que queda suma 100. Abans el nivell s'acabava de cop en arribar a l'objectiu,
i no s'entenia per què. Estrelles: 1 a l'objectiu, 2 a
1,5 vegades, 3 al doble. Cada partida genera un tauler nou a l'atzar (sense
combinacions fetes i amb jugades).

## Dificultat adaptativa

Un grau de dificultat (`remicrack/dificultat.ts`) mou l'objectiu, l'ajuda de
les peces noves (la probabilitat que una peça nova s'assembli a una veïna) i,
al final, els moviments. L'objectiu és que el jugador guanyi al voltant del
75–80 % de les vegades i sempre tingui ganes de fer el nivell següent:

- **Guanyar** puja el grau segons les estrelles: ★ +0,6, ★★ +1, ★★★ +1,4.
  **Perdre** el baixa 1,4.
- **Ritme de les darreres 5 partides** (a partir de 4): si n'has guanyat més
  del 85 %, cada victòria puja 0,4 més; si menys del 60 %, cada derrota baixa
  0,4 més.
- **Dents de serra**: de cada sis nivells, el cinquè és difícil (objectiu
  ×1,1, «🔥 Nivell difícil» a l'entrada) i el sisè, de descans (×0,85,
  «🌿 Nivell de descans»).
- **Ningú no s'encalla**: dos intents fallats seguits donen 3 moviments de
  més; el tercer, a més, un objectiu un 20 % més baix.
- L'objectiu va de 6.000 punts (grau 0, ajuda 15 %) fins a unes 20.400 (grau
  25) per el factor de la forma, i no passa mai del 35 % del que fa de mitjana
  un jugador que tria a l'atzar sense ajuda. Més enllà, la dificultat la posa
  l'ajuda, que baixa fins a 0, i **sense replà**: a partir del grau 26, cada
  6 graus un moviment menys, fins a 16.
- Ajuda discreta: a partir de mitja partida, si vas per sota del 80 % del
  ritme necessari, les peces noves encaixen una mica més.
- Repetir un nivell ja superat no canvia res, només el rècord.

### Calibratge de les formes de 9×9 (generador v1, històric)

Aquestes formes ja no surten (el generador v2 fa servir les 18 formes de 8×8
de la taula de dalt), però el quadrat de 9×9 continua sent la referència del
grau.

`src/remicrack/calibratge.test.ts` (lent; `RC_CALIBRATGE=1 npx vitest run
src/remicrack/calibratge.test.ts`). Referència, al quadrat de 9×9, 400 inicis
per variant, ajuda del nivell 1 i primera jugada a l'atzar entre les que
puntuen (l'enunciat donava 14/18/23 jugades i 14,5/28,3/45,5 %):

| Números | Jugades inicials | ★★★ al 1r moviment |
|---|---|---|
| 1–6 | 14,4 | 17,5 % |
| 1–5 | 18,2 | 23,0 % |
| 1–4 | 24,2 | 44,0 % |

La mateixa comparació sobre cada silueta dels nivells 1–100 (objectiu 6.000):

| Família | 1–6 | 1–5 | 1–4 | Triat |
|---|---|---|---|---|
| Cantonades | 12,4 · 10,2 % | 15,7 · 19,7 % | 20,5 · 31,6 % | 6 |
| Terrasses | 12,1 · 10,8 % | 15,4 · 18,4 % | 20,2 · 37,1 % | 5 |
| Corona | 11,2 · 11,0 % | 14,3 · 14,8 % | 18,5 · 30,5 % | 5 |
| Finestres | 9,1 · 4,8 % | 11,6 · 19,5 % | 15,1 · 33,5 % | 5 |
| Rellotge | 8,2 · 3,0 % | 10,3 · 10,5 % | 13,7 · 20,3 % | 5 |
| Pont | 6,6 · 2,0 % | 8,3 · 5,0 % | 10,5 · 11,7 % | 4 |
| Copa | 7,1 · 2,0 % | 8,9 · 3,7 % | 11,5 · 10,0 % | 4 |
| Creu | 7,1 · 1,2 % | 8,8 · 4,7 % | 11,4 · 11,7 % | 4 |
| Passadís | 6,4 · 1,0 % | 7,8 · 4,5 % | 10,5 · 6,0 % | 4 |

(jugades inicials de mitjana · ★★★ al primer moviment). Criteri: al voltant de
10 jugades o més per triar, i victòries automàtiques per sota del quadrat obert.

Partides de 20 moviments sense ajuda (el cas més difícil), objectiu del
sostre (20.400) pel factor, 80 partides per família. Dos jugadors: un que
tria a l'atzar entre les jugades que puntuen i un que prioritza les línies i
els daus que es veuen abans de moure. Es fa servir la **mediana**: una cascada
excepcional dispara la mitjana. El factor surt de la mediana de cada família
respecte del quadrat obert, arrodonit i acotat entre ×0,85 i ×1,1 perquè no hi
hagi salts bruscos entre nivells veïns (que alternen formes obertes i
estretes; abans d'ajustar-lo, el percentatge de victòries anava del 65 % de
les cantonades al 95 % de la corona).

| Família | Mediana (atzar · línies) | Passa (atzar · línies) |
|---|---|---|
| Obert | 49.950 · 40.460 | 89 % · 90 % |
| Cantonades | 38.203 · 39.226 | 77 % · 77 % |
| Terrasses | 68.169 · 53.005 | 90 % · 86 % |
| Corona | 62.088 · 63.348 | 85 % · 89 % |
| Finestres | 54.737 · 53.028 | 85 % · 83 % |
| Pont | 46.142 · 45.768 | 83 % · 83 % |
| Passadís | 36.611 · 33.908 | 79 % · 79 % |
| Creu | 49.168 · 47.281 | 85 % · 83 % |
| Rellotge | 43.090 · 37.938 | 78 % · 81 % |
| Copa | 57.933 · 54.990 | 75 % · 84 % |

Cap bloqueig en cap partida. Curiosament, el jugador que prioritza les línies
visibles no fa més punts que el de l'atzar: les cascades, que no es veuen,
pesen més.

### Calibratge del multiplicador de cadena (simulació, desembre del 2026)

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

- El tauler mana. A dalt, una capçalera compacta: ← inici, «Nivell 12 · El
  pont» amb les deu posicions del capítol i el seu nom, ? (l'ajuda, amb
  l'explicació llarga de les regles) i el so. Sota, els moviments que queden
  (vermells i bategant quan en queden 3 o menys) i els punts amb una sola barra
  fins a ★★★, amb cada estrella al seu llindar real (50 %, 75 % i 100 % de la
  barra) i el valor a sota. A 360 px d'amplada es veuen alhora el tauler
  sencer, els moviments i l'objectiu.
- El tauler és una **safata** que ressegueix les caselles actives: una capa
  quieta sota les peces, amb escaquer, contorn clar i ombra (ombres
  encadenades, calculades una sola vegada).
- A baix, a l'abast del polze: «📊 Dades» (les sis estadístiques, desplegables)
  i la **Pista**.
- **Entrada del nivell**: «Nivell 12 · El pont», el capítol, la silueta,
  l'objectiu, els moviments, el rang de números i les pistes.
- Fons: un paisatge (cel, sol, muntanyes llunyanes molt difuminades i turons a
  prop) amb una vinyeta i la **paleta del capítol** (dia, posta, mar, tardor,
  nit, primavera).
- **El tauler respira**: cada peça té una brillantor molt suau que puja i baixa
  (4,2 s, només l'opacitat d'una capa), en una onada en diagonal. No ho fa amb
  «reduir el moviment».
- **Pistes**: el joc no en dona mai sol. El botó «Pista» marca una jugada
  que combina; n'hi ha 3 per nivell als primers graus i una menys cada 4
  graus (`hintsFor`): a partir del grau 12 no n'hi ha. Les que queden es
  desen amb la partida.

## Animacions, estrelles i so

- **Intercanvi**: les fitxes llisquen fins a la casella veïna; el dau **roda**
  com un cub (gira 90° en la direcció del moviment i queda al davant la cara
  nova, un número més). Dos daus junts xoquen. Una jugada que no val fa
  tremolar les dues peces.
- **Ordre de cada pas**: primer parpellegen les peces que han fet la jugada,
  després el raig de la línia surt de la combinació cap als dos costats i,
  quan ja s'ha netejat, surt del dau el raig perpendicular (lila). En una
  cadena, el rètol «Cadena N · punts ×M» és lila i més gran.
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
- **Final del nivell**, al mig del tauler, en un plafó daurat: només les
  estrelles, com als jeroglífics (cauen girant una rere l'altra, al compàs del
  so), i dos botons: «Nivell N ▶» amb la miniatura de la forma següent i
  «↻ Torna a jugar». Cap altra informació: els punts i les dades són a la
  barra i a «Dades».
- **Començar de zero**, a l'ajuda: amb confirmació, esborra el nivell, la
  dificultat, el rècord, la partida i la preferència de so.
- **So** (`remicrack/so.ts`, sintetitzat amb Web Audio, es pot apagar amb el
  botó 🔊): triar, intercanviar, rodar el dau, xoc de daus, jugada no vàlida,
  cada parpelleig del motiu (més agut com més llarga la cadena), cadena, raig
  de cada línia, cada peça que esclata, explosió de dau, creu, peces que
  cauen, punts, estrella nova, pista, començar, moviments sobrants, guanyar i
  perdre.

## Desat

- `remigi:remicrack`: nivell, grau, intents fallats seguits, millor puntuació i
  les estrelles de les darreres 5 partides (0 si es va perdre).
- `remigi:remicrack:partida`: la partida a mitges (es reprèn en pausa), amb la
  màscara (files de «1» i «0»), el rang de números, el nivell, la família, el
  nom i la versió del generador. Si es tanca a mitja cascada, es desa el final
  de la jugada i l'estat aleatori d'aquell moment.
- Mentre es juga, una publicació nova no recarrega la pàgina.

## Codi

- `apps/web/src/remicrack/remicrack.ts`: regles pures (combinacions, línies,
  daus, cadena, peces noves, tauler nou), amb proves a `remicrack.test.ts`.
- `apps/web/src/remicrack/nivells.ts`: famílies de formes, selecció per nivell,
  validació i reserva, amb proves a `nivells.test.ts` (generació reproduïble,
  gravetat per trams, raigs a través dels buits, represa durant una cascada,
  partides antigues i recorregut dels nivells 1–100).
- `apps/web/src/remicrack/calibratge.ts` i `calibratge.test.ts`: simulacions.
- `apps/web/src/remicrack/dificultat.ts` i `desat.ts`.
- `apps/web/src/screens/RemiCrackScreen.tsx`: la pantalla.
- `apps/web/e2e/remicrack.spec.ts`: prova de navegador.
