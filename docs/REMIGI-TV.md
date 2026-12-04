# Remigi TV

Partides de Remigi retransmeses amb comentaris, com la **Lliga de llegendes TV**
d'El Tauler (abans «Stockfish TV»). S'obre amb el botó **📺 Remigi TV** de l'inici.

## Què s'hi pot veure

- **En directe**: una partida nova entre 2, 3 o 4 bots (noms del planter i
  nivells diferents, a l'atzar), jugada davant de l'espectador amb el mateix
  motor que els rivals de sempre (`engine.play`, amb els errors humans de cada
  nivell). En acabar, també queda gravada.
- **De l'historial**: les 20 últimes partides acabades (teves o en directe).

Com al pòquer per la tele, **l'espectador veu tots els faristols**, ordenats per
color i número. Els jugadors, només el seu.

## Pantalla

La taula és la protagonista, i el text dels comentaris no es veu: es diu de
paraula (qui el vulgui el té a «Text dels comentaris», tancat a sota de tot).

- **Ordinador** (a partir de 900 px): la meitat dels jugadors a l'esquerra de la
  taula i l'altra meitat a la dreta, un sota l'altre, cadascun amb el seu
  faristol. La taula ocupa tot l'alt que queda.
- **Mòbil**: a dalt, els jugadors en petit (nom, nivell i fitxes); al mig, la
  taula ben gran, i a sota, **el faristol de qui juga ara**, que va canviant a
  cada torn.

**Temps de cada torn** (`turnHoldMs`): el faristol de qui juga es queda a la
vista prou estona perquè l'espectador busqui què hi pot fer abans de veure-ho:
com a mínim 10 s, i com més fitxes més estona (8 s + 0,35 s per fitxa, uns
13 s amb 14 fitxes), fins a 18 s. Si les veus encara parlen, s'esperen.

## Gravació (`apps/web/src/tv/recording.ts`, `archive.ts`)

El motor és pur: una partida queda definida per l'estat inicial i la llista de
moviments. `useGame` apunta cada estat nou com a moviment (`extendRecording`:
si la taula canvia és `play` amb la taula sencera; si no, `draw`), i ho
comprova tornant a aplicar el moviment. La gravació es desa amb la partida a
mitges (`SavedGame.tv`) i, en reprendre-la, es valida reproduint-la; si no
porta fins a l'estat desat, es grava des d'on es reprèn.

Cada fitxa s'escriu amb dos caràcters (la seva posició al joc de 106, en base
36) i les jugades se separen amb punts: una partida de quatre jugadors ocupa
menys de 20 kB. L'arxiu (`remigi:tv-partides`) en guarda 20; si el
`localStorage` és ple, es van traient les més velles.

## Comentaris (`tv/commentary.ts`, `tv/describe.ts`)

Només fets comprovats, igual que a El Tauler: la diferència entre l'estat
d'abans i el de després, i la millor jugada del motor (`engine.analyze`, sense
errors ni límits, amb un sostre de 20.000 nodes) per a qui tenia el torn.

- **Èlia** narra: la sortida (jugades i punts), què baixa cadascú, si reordena
  la taula o allarga jugades, si hi fa servir el joker, qui guanya.
- **Grau** analitza:
  - **Jugada oblidada**: qui roba (o passa) havent-hi jugada. Diu quina era
    («podia baixar el 7 vermell i el 8 vermell a les jugades de la taula», o
    la sortida amb els seus punts) i les fitxes es marquen al faristol.
  - **Jugada curta**: el motor en baixava com a mínim dues més (sense comptar
    jokers, perquè guardar-ne un sovint és una decisió).
  - **Poques fitxes**: quan a algú li'n queden tres o menys, i quines.
  - **El joker amagat**: un cop per jugador, el que els rivals no veuen.
  - **Resum** cada 8 moviments: fitxes al sac, qui va al davant i qui encara
    no ha sortit. Al final, amb quantes fitxes es queda cadascú i les errades.
- Robar sense jugada és rutina: surt a la pantalla però no es diu en veu alta.
- Tot és determinista: la mateixa partida dona els mateixos comentaris.

## Veus (`tv/veus.ts`)

Les veus neuronals **Matxa** (BSC · projecte Aina) de l'Èlia i en Grau, amb
accent central, a través de la demo pública de Hugging Face (API Gradio:
`queue/join` de l'accent, `queue/join` de la síntesi i flux SSE de
`queue/data` amb l'adreça del WAV). És el mateix protocol de `veuneural.js`
d'El Tauler. La frase següent es prepara mentre sona l'anterior.

És una veu **en línia**: el text dels comentaris s'envia al servidor del BSC.
**Només Matxa, mai la veu del dispositiu**: si Matxa no respon (15 s per
frase), la retransmissió s'espera («Esperant la veu de Matxa…») i hi torna a
provar al cap de 2, 4, 8 i després cada 15 s, fins que respon, com la Lliga de
llegendes TV. Posar pausa o sortir talla l'espera. També es poden apagar les
veus (`remigi:tv-veu` = `cap`).

## Música

Sempre **melodies relaxants només de piano** (`tv/piano.ts`), compostes de nou
per a cada retransmissió a partir d'una llavor: tonalitat major tranquil·la,
52–66 ppm, setze compassos amb forma A A′ B A sobre progressions amables
(I–V–vi–IV, I–vi–IV–V…), la mà esquerra en arpegis suaus i la dreta cantant
notes de l'acord i passos de l'escala. El piano se sintetitza aquí mateix
(parcials amb caiguda exponencial i una reverberació suau) en un bucle
circular, sense fitxers ni xarxa, al 35 % del volum de «Música infinita».
Segueix la mateixa preferència de música (sí/no).

## Controls

Icones pròpies de l'app (`components/icons.tsx`, mateix traç que els botons
del torn): al començament, moviment anterior, reproduir/pausa (el botó gran),
moviment següent, veus i música (ratllades quan estan apagades).

## Proves

- `apps/web/src/tv/tv.test.ts`: gravació (codificar, reproduir, reprendre),
  arxiu, noms de fitxes i jugades, comentaris (jugada oblidada, sortida
  oblidada, jugada curta, joker, final, partida sencera determinista) i el
  client de Matxa amb una resposta simulada.
- `apps/web/e2e/tv.spec.ts`: partida en directe fins al final i repetició d'una
  partida jugada.
