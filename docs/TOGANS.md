# Togans

Obre «Altres jocs» al peu de la portada de Remigi i tria «Togans». També hi
arribes per `/remigi/togans/`. Les instruccions s’obren el primer cop. Amb
el botó d’interrogant les pots tornar a consultar.

## Sis camins del 6 a l’1

Cada color té un 6 fix amb marc blanc. Toca’l i avança fins a l’1 arrossegant
el dit o tocant una casella cada vegada. El joc hi posa els números per ordre.
Pots girar a la dreta, a l’esquerra, amunt o avall. Els camins no poden anar
en diagonal, creuar-se ni compartir caselles. Cal omplir les 36 caselles.

Les sis arribades estan amagades. Abans d’allargar un camí,
comprova que els colors del costat encara tinguin lloc per arribar a l’1.

- Els botons de colors sota el tauler indiquen fins on has arribat.
  Toca’n un per reprendre el seu camí. Una marca indica que ja té sis números.
- «Prova» et deixa assajar una hipòtesi. «Descarta» recupera la situació
  anterior i «Conserva» incorpora els canvis a la partida.
- «Desfés» recula una jugada. «Esborra» permet retirar tot un camí.
- «Pista» assenyala una casella i «Posa-la» hi col·loca el número.
- «Comprova» marca en vermell els errors durant dos segons i retira els
  trams a partir del primer error. També pots desfer aquesta correcció.
- El selector et deixa triar qualsevol repte. El dau en proposa un a l’atzar.

## Com triar entre els 176 reptes

La primera partida s’obre al repte 59. Després, el joc recorda el darrer
tauler obert. Toca el número per triar un repte. Amb les fletxes canvies de
pàgina i amb el desplegable saltes a l’interval que vulguis. El punt verd
indica un repte resolt. L’estrella identifica els taulers que exigeixen
anar més enllà de les deduccions amb tres colors.

- Del 41 al 60 es conserven els 20 taulers originals, inclosos els colors,
  la numeració i les sis estrelles dels reptes 43, 44, 47, 51, 59 i 60.
- Del 61 al 216 hi ha 156 reptes nous amb estrella, ordenats per dificultat
  estimada. A tots sis colors els queda més d’una sortida fins i tot després
  de comprovar els camins de tres en tres. La solució global és única.

«Següent repte» obre el següent tauler pendent. Quan els has completat tots,
tornes al selector. El dau prioritza els reptes que encara no has començat.

## Selecció i dificultat

Amb Node 22.18 o posterior, `node tools/togans-valida.mjs` recorre les
1.947.792 distribucions de sis sortides en 36 caselles. Descompta els girs,
els reflexos i els canvis de color. Per a cada candidat busca una cobertura
completa amb sis camins sense solapar-se. Descarta els taulers amb més d’una
solució, menys de sis girs en total o més d’un camí recte.

Al primer grup cada 6 en toca un altre i les sortides formen un o dos grups
molt propers. Als reptes nous, tots els sisos es poden connectar en una xarxa
amb enllaços de fins a tres passos horitzontals o verticals. Aquesta distància
només afecta la selecció de taulers. Durant la partida sempre s’avança una
casella per moviment.

El simulador elimina els camins que deixen caselles impossibles d’omplir,
ocupen una casella imprescindible per a un altre color o són incompatibles
amb alguna parella dels altres colors. Ho repeteix fins que no pot descartar
cap camí més. En 160 taulers encara queden almenys dues opcions per col·locar
el 5 de cada color. Quatre ja formen part dels 20 originals.

Per ordenar els 156 restants es compten els camins alternatius de cada color
després d’aquesta comprovació i es tornen a comptar després de comprovar grups
de quatre colors. Se sumen els dos recomptes. Els empats es resolen pel segon
recompte, després per la puntuació del prototip i finalment per la posició dels
sisos. És una estimació lògica que no depèn dels temps dels jugadors.

L’opció `--genera` emet la llista ordenada dels 156 nous reptes en JSON.
Les proves de `apps/web/src/togans/levels.test.ts` comproven per separat les
solucions, les estrelles i l’absència de repeticions.

## Evolució personal

Les partides es desen al navegador, separades de les de RemiGraons. A
«Historial» pots veure quants reptes has resolt, quants sense pistes, les
ratxes de dies i l’evolució dels segons per fitxa. Cada repte té 30 fitxes
per col·locar. El rècord prioritza haver fet servir menys pistes i, en cas
d’empat, haver trigat menys temps.

Els 176 reptes comparteixen el mateix desat. Les partides dels 20 originals
es mantenen i el llindar de la medalla d’or continua en 20 taulers diferents.
Els resultats avançats anteriors es conserven al perfil i continuen comptant
per a les ratxes i les medalles personals. La corba els identifica amb el nom
«Avançat» i el número del repte antic. El joc respecta la preferència de so.

Es desen les 60 últimes resolucions de cada catàleg. Repetir un repte actualitza la corba
sense comptar dues vegades el mateix tauler ni el mateix dia de ratxa.
Togans queda fora de les classificacions i dels cinc reptes del dia.
