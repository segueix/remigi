# Música de piano dels jocs

Des del 16 de desembre de 2026, la música de fons de la partida del dia, la
lliga, el repte, el RemiDoku, el Tretigis, el RemiCrack i la Remigi TV és
una peça de **piano de cua sol**. L'app la compon al moment, no s'acaba mai i
és nova cada vegada. A la configuració es tria per a quina edat es compon:
20–40 anys, 41–60 o més de 61. Això dona 21 estils (6 jocs i la Remigi TV,
× 3 edats).

## Com funciona

| Peça | Fitxer | Què fa |
|---|---|---|
| Compositor | `apps/web/src/piano/compositor.ts` | Port a TypeScript del **Piano New Age de l'Skagenerator** (`piano-newage.js`, Relax-New Age i Èpic-New Age), parametritzat per un `Estil`. Compon fragments de 8 compassos: cada fragment té una melodia nova que neix del motiu de l'anterior, continua l'harmonia i, cada pocs fragments, modula. És pur i determinista. |
| Estils | `apps/web/src/piano/perfils.ts` | Els 21 estils (`PERFILS[joc][edat]`), amb el nom i el motiu de cadascun. |
| Reproductor | `apps/web/src/piano/motor.ts` | Toca els fragments amb Web Audio i les mostres del piano de cua. Compon amb 8 s d'avançada, programa les notes amb 1,2 s d'avançada i fa una sala de reverberació generada. Només sona una peça alhora. |
| Mostres | `apps/web/public/piano-cua/` | Grand Piano (programa 0) de GeneralUser GS 2.0.3, el mateix banc i la mateixa versió que fa servir l'Skagenerator. Hi ha 24 notes (cada tercera menor, de Fa♯1 a Re♯7) en dues dinàmiques (`p` i `f`), en MP3 mono de 32 kHz (2,4 MB). Es generen amb `tools/mostres-piano-cua.mjs`. La llicència és a `LLICENCIA.txt`. |
| Hook | `apps/web/src/piano/usePianoMusic.ts` | `usePianoMusic(joc, opcions)` fa sonar la música mentre la pantalla és oberta. `usePianoNow()` diu què sona. |
| Preferències | `musica.ts` (`MusicPrefs.edat`) i `useMusicPrefs.ts` | Interruptor, volum i edat (`jove`, `adult` o `gran`; per defecte, `adult`). Quan canvien, tota l'app se n'assabenta al moment. |

- **Sempre nova**: cada peça parteix d'una llavor nova (`crypto`), que no
  repeteix cap de les 50 darreres de la sessió. La llavor determina tota la
  peça.
- **No es desa**: des del 16 de desembre de 2026, cap peça ni cap llavor es
  guarda a l'aparell, i no hi ha cap pantalla per tornar-les a escoltar (s'ha
  tret «Música infinita»). En obrir l'app s'esborren les que s'havien desat
  abans (`forgetComposedMusic`: `remigi:musica-registre`,
  `remigi:musica-vistes`, `remigi:musica-darrer` i `remigi:piano-llavors`).
  Només es guarden les preferències (`remigi:musica`: sí/no, volum i edat).
- **Infinita**: el compositor no té final. La peça evoluciona amb onades
  d'energia, canvis de textura, modulacions i, a la lliga, un tema que torna.
- **Només piano**: no hi ha pad, sintetitzadors ni percussió. Al generador
  original, el sintetitzador doblava la melodia de l'Èpic; aquí la doblen
  les octaves del piano.
- **Sense talls**: quan una pantalla deixa la música, aquesta s'esvaeix
  mig segon després. Si una altra pantalla la reclama abans per al mateix
  joc i la mateixa edat, continua. Per exemple, la música de la partida
  continua a la pausa entre partides del repte o la lliga.
- **Amb l'app amagada** s'atura on és. També s'atura durant el vídeo del
  RemiCrack i la pausa del Tretigis (`hold`).
- **Memòria**: el context d'àudio va a 32 kHz, com les mostres. Primer es
  baixa la dinàmica suau. La forta només es baixa si l'aparell té més de
  3 GB de memòria.

### On sona

| Joc | On | Interruptor |
|---|---|---|
| Partida del dia, lliga, repte | Durant la partida (`GameScreen`) i a la pausa entre partides (`interlude.tsx`) | El general de la configuració i el botó de la pausa |
| RemiDoku | A tota la pantalla del joc | El general i el botó nou de la capçalera |
| Tretigis | Mentre cauen fitxes; en pausa queda aturada on és; en acabar, s'esvaeix | El botó propi del Tretigis |
| RemiCrack | Al camí i a les partides. Comença amb la melodia del capítol (`chapterPianoStart`: to, mode, compàs, tempo i motiu dels dos primers compassos de `melodies.ts`). Al camí, al desembre, sona la nadala de sempre. | El botó i el volum propis del RemiCrack |

| Remigi TV | A tota la retransmissió (`TvScreen`), a un 60 % del volum general (`TV_MUSIC_SHARE`) perquè se sentin els comentaristes. Abans hi sonava el piano relaxant de `tv/piano.ts`, igual per a tothom. | El general i el botó de música de la TV |

La partida lliure i el RemiQuatre no canvien.

### La configuració

A Configuració → Música i aparença, els tres retrats de
`components/AgeAvatars.tsx` mostren el nom i els colors de cada perfil.
Joves combina l’indi i el turquesa, Adults el verd i la fusta i Grans el
blau fosc i l’or amb textos més contrastats i menys moviment als bàners.
Cada retrat conserva la franja d’edat per als lectors de pantalla. Les
fletxes del teclat permeten canviar de perfil.

El mateix camp `edat` de `remigi:musica` tria el piano i la paleta.
La tria és local a l’aparell i s’aplica també durant la partida, sense
canviar el tema clar o fosc, les fitxes, la dificultat ni el volum.
Si la música està activada i no sona cap joc, en tocar un retrat sona una
mostra de la partida del dia fins que es tanca la configuració.
El RemiCrack del dia utilitza la paleta. L’Aventura conserva el bàner,
el mapa, les partides i el funcionament musical propi.

El lliscador de volum general també controla la mostra. A «So de cada joc»
es trien els efectes dels quatre reptes, el Tretigis i el RemiCrack Aventura.
El Tretigis té un interruptor de música propi i comparteix el volum general.
L’Aventura té interruptor i volum propis. Aquests controls fan servir els
mateixos desats que les capçaleres dels jocs.

## Les decisions

### Les tres edats

El gust musical es fixa sobretot amb la música que se sent entre els 10 i
els 30 anys aproximadament (el «bony de la reminiscència»; Holbrook i
Schindler, 1989; Krumhansl i Zupnick, 2013). Per això cada franja mira cap a
la música de la seva joventut, tocada només amb piano. Són tendències
generals, no regles per a cada persona: per això la tria és lliure.

| Franja | Referent | Com es tradueix al generador |
|---|---|---|
| **20–40 anys** (adolescent) | El piano neoclàssic i cinematogràfic de les plataformes, les bandes sonores de sèries i videojocs, el *lo-fi* per estudiar | Harmonia `moderna`: bucles de quatre acords (I–V–vi–IV, i–♭VI–♭III–♭VII, `bucle`), colors add9 i sus2, textures d'**ostinato**, ritmes **sincopats**, més mode menor i menys modulacions |
| **41–60 anys** (adult) | El new age dels anys 80 i 90 i la balada romàntica de piano | El generador original de l'Skagenerator: harmonia `newage` (maj7, add9, m9) o `epica`, arpegis que flueixen, melodia en arc, octaves al clímax, modulacions sovint |
| **61 anys o més** (ancià) | La tradició clàssica i romàntica i la cançó melòdica: valsos, nocturns, himnes, marxes, danses | Harmonia `classica`: tríades i la dominant amb sèptima que resol, cadència perfecta al final del període. Hi ha més 3/4, **vals** i **baix d'Alberti**, frases que es repeteixen (`repeticio`), tempos tranquils i dinàmica suau (`dinamica` 14) |

Per a la franja de més de 61 anys hi ha, a més, decisions d'audició. La
melodia no passa del Sol5–Si5 (`sostre` 79–83), perquè amb l'edat es perd
sobretot l'oïda dels aguts (presbiacúsia). El baix no baixa del Mi2
(`terra` 40), perquè els greus molt greus emboliquen. El pedal es canvia a
cada mig compàs (`pedal: 'mig'`), perquè les notes no es barregin.

### Els sis jocs i la Remigi TV

| Joc | Concepte | Caràcter de la música |
|---|---|---|
| **Partida del dia** | Una partida al dia, un ritual tranquil | Serena i lluminosa, majoritàriament en major, energia mitjana: acompanya sense distreure |
| **Lliga** | Competició per jornades i un campió | Un himne: `tema` principal triat per memorabilitat que torna cada 5–7 fragments (com cada jornada), pols que empeny, modulacions un to amunt (`modulacio: 'puja'`) |
| **Repte** | Duel contra rivals que s'adapten | Tensió i determinació: sobretot en menor, pols constant, suspensions (sus4) que es resolen |
| **RemiDoku** | Lògica i concentració | Minimalisme: ritmes de notes llargues (`minimal`), motius que es repeteixen, energia baixa i amb poca variació, volum més baix i gairebé sense modulacions: no ha de competir amb el pensament |
| **Tretigis** | Fitxes que cauen cada vegada més de pressa | Moto perpetu de corxeres i semicorxeres, ritmes `arcade`, notes netes sense pedal. El tempo segueix la velocitat de caiguda (`tempoFor`: de 112 a 168) dins del marge de cada edat |
| **RemiCrack** | Un viatge per capítols d'un conte | Narrativa: comença amb la melodia del capítol i la desenvolupa. Cada capítol té una peça pròpia (`variant`), i en canviar de capítol, comença la nova |
| **Remigi TV** | Una retransmissió amb comentaristes que parlen | Música de fons que deixa sentir les veus: poques notes, dinàmica molt suau (`dinamica` 10, `velocitat` 46), energia baixa i plana, cap textura de pols, melodia una mica per sobre del registre de la veu parlada (`registre` 69–71) |

### Els 21 estils

| Joc | 20–40 anys | 41–60 anys | 61 anys o més |
|---|---|---|---|
| Partida del dia | **Matí neoclàssic**: bucles en major, ostinato suau, melodia sincopada, 70–84 ppm | **Relax-New Age**: el de l'Skagenerator tal qual, 62–76 ppm | **Vals i cançó del matí**: tríades i V7, sovint en vals, Alberti, 60–72 ppm |
| Lliga | **Èpic cinematogràfic**: bucle menor, ostinato de semicorxeres, tema que torna, 92–112 ppm | **Èpic-New Age**: pols en tresets, ♭VII, melodia heroica i tema que puja un to, 88–108 ppm | **Himne i marxa**: acords plens a cada temps, ritmes puntejats, cadències perfectes i tema, 76–96 ppm |
| Repte | **Tensió en bucle**: ostinato menor, síncopes, 80–96 ppm | **New age dramàtic**: menor, pols de tresets quan puja l'energia, 76–92 ppm | **Drama romàntic**: menor amb sensible, Alberti i arpegis amplis, 66–84 ppm |
| RemiDoku | **Piano per estudiar**: ostinato quiet, notes llargues, sense modulacions, 64–76 ppm | **New age contemplatiu**: acords oberts i arpegis lents, 58–68 ppm | **Gimnopèdia tranquil·la**: 3/4 lent i transparent, 54–66 ppm |
| Tretigis | **Arcade modern**: semicorxeres, motius curts en menor | **Arcade dels 80**: pols de corxeres, tríades netes, modulació un to amunt | **Dansa popular**: menor amb sensible, Alberti, frases repetides |
| RemiCrack | **Aventura de videojoc**: ostinatos, síncopes i add9 | **Conte new age**: el Relax-New Age amb vals de tant en tant | **Vals de conte**: baix i acord, frases que tornen, cadències clares |
| Remigi TV | **Lo-fi de retransmissió**: bucle de quatre acords, ostinato suau i melodia sincopada que entra i surt, 68–80 ppm | **Lounge new age**: maj7 i m9 oberts o arpegiats a poc a poc, notes llargues, 60–72 ppm | **Piano de saló**: tríades i V7 que resol, de vegades en vals, frases que tornen, 58–72 ppm |

## Proves

- `piano/piano.test.ts` comprova:
  - El determinisme i les llavors diferents.
  - Els 21 estils: notes vàlides dins del registre de cada estil.
  - La continuïtat de la melodia entre fragments, les modulacions i els
    canvis de textura.
  - El tema de la lliga.
  - El Tretigis (dens i sense pedal) davant del RemiDoku (lent).
  - El tempo imposat i el registre de 61 anys o més.
  - Que els 21 estils són diferents.
  - Que la Remigi TV té menys notes i més suaus que la partida del dia i
    cap textura de pols.
  - L'inici del RemiCrack.
  - Les llavors noves (sense desar-les) i la tria de mostra i de dinàmica.
- `musica.test.ts` comprova les preferències amb l'edat i que s'esborren les peces desades abans.
- `e2e/tutorial.spec.ts` comprova els tres retrats i la tria.
- `e2e/perfils.spec.ts` comprova els colors, el silenci i la continuïtat del joc.
- `e2e/modes.spec.ts` comprova que el piano de la lliga sona a la pausa i que no es desa cap peça.
- `e2e/tutorial.spec.ts` comprova que a la configuració no hi ha «Música infinita».
