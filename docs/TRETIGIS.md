# Tretigis

Joc a banda (sense rivals) amb les fitxes del Remigi. S'obre des del botó
petit **Tretigis** de l'inici, sota les maneres de jugar.

## Com es juga

- Les fitxes cauen d'una en una per una graella de **6 columnes × 10 files**.
  Mentre cau, es tria a quina columna va.
- Quan en una fila o en una columna hi ha tres fitxes seguides que fan un
  **trio** (el mateix número en tres colors diferents) o una **escala** (tres
  números seguits del mateix color, pujant o baixant), desapareixen i les de
  dalt cauen. Un trio de quatre colors o una escala de quatre o més també
  desapareixen sencers.
- Les fitxes ja posades es poden moure **d'una casella** cap a dalt, baix,
  dreta o esquerra: s'intercanvien amb la del costat (o hi passen i cauen, si
  és buida). La fitxa moguda queda triada i es pot continuar movent.
- Si quan surt una fitxa nova la casella de dalt ja és plena, s'acaba.

## Controls

| | Ordinador | Mòbil |
|---|---|---|
| Moure la fitxa que cau | ← → | botons ◀ ▶ de sota |
| Baixar-la | ↓ (una fila) · espai o ↑ (de cop) | botó ▼ |
| Intercanviar fitxes posades | clic a una i clic a la del costat (o arrossegar-la) | tocar-ne una i la del costat, o lliscar-la |
| Pausa | P o botó «Pausa» | botó «Pausa» (també en canviar d'app) |
| Desfer la tria | Esc | tornar a tocar la fitxa |

## Punts i ritme

- 10 punts per fitxa eliminada; cada pas d'una cadena (fitxes que cauen i
  fan una combinació nova) multiplica: ×2, ×3...
- 1 punt per fila baixada a mà i 2 per fila deixant-la anar de cop.
- Un nivell nou cada 15 fitxes eliminades; la fitxa baixa cada 1 s al nivell
  1 i 90 ms més de pressa a cada nivell (mínim 0,22 s).
- El rècord es desa al navegador (`remigi:tretigis:record`).

## Per què fitxes de l'1 al 6

Amb 4 colors i números de l'1 al 6 hi ha 24 fitxes diferents. Tres fitxes a
l'atzar en línia fan combinació l'1,3 % de les vegades (trio 1,0 %, escala
0,2 %); amb l'1 al 5 seria l'1,8 %, i amb l'1 al 8, el 0,7 %. Com que les
fitxes posades es poden moure, el 6 deixa prou marge per buscar-les sense que
cada fitxa encaixi a tot arreu. És `MAX_NUMBER` a
`apps/web/src/tretigis/tretigis.ts`, per si s'ha d'ajustar.

## Codi

- `apps/web/src/tretigis/tretigis.ts`: regles pures (combinacions, gravetat,
  intercanvis, cadenes, nivell i ritme), amb proves a `tretigis.test.ts`.
- `apps/web/src/screens/TretigisScreen.tsx`: la pantalla (temps, tecles,
  clic i tacte).
- `apps/web/e2e/tretigis.spec.ts`: prova de navegador a l'escriptori i al mòbil.
