# Togans

Obre «Altres jocs» al peu de la portada de Remigi i tria «Togans». També hi
arribes per `/remigi/togans/`. Les instruccions s’obren el primer cop. Amb
el botó d’interrogant les pots tornar a consultar.

## Sis camins del 6 a l’1

Cada color té un 6 fix amb marc blanc. Toca’l i avança fins a l’1 arrossegant
el dit o tocant una casella cada vegada. El joc hi posa els números per ordre.
Pots girar a la dreta, a l’esquerra, amunt o avall. Els camins no poden anar
en diagonal, creuar-se ni compartir caselles. Cal omplir les 36 caselles.

Les sis arribades estan amagades. En 12 dels 20 taulers tots els colors
tenen més d’una sortida possible al primer pas. Abans d’allargar un camí,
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

## Els 20 reptes experts

La primera partida s’obre al repte 59. Després, el joc recorda el darrer
tauler obert. Toca el número per triar entre els reptes originals del 41 al
60, o prem el dau per jugar-ne un a l’atzar. Les estrelles dels reptes 43,
44, 47, 51, 59 i 60 indiquen dificultat. El punt verd indica que ja has resolt
el tauler.

El simulador descarta els camins que ocupen una casella imprescindible per
a un altre color, els que deixen una casella sense cobertura possible i els
que són incompatibles amb els camins d’un o dos colors més. Als sis reptes
amb estrella encara queden alternatives després d’aquestes deduccions. Tots
tenen una única solució en combinar els sis colors.

Amb `node tools/togans-valida.mjs` (Node 22.18 o posterior) es verifica el
catàleg a partir de les 1.947.792 maneres de situar sis sortides en 36
caselles. Cada 6 toca almenys un altre 6 per un costat. Les sortides formen
un sol grup o dos grups separats per una casella.

Queden 66 taulers de solució única amb almenys sis girs en total i com a
màxim un camí recte, sense comptar girs del tauler ni imatges en mirall.
Dels 60 més compactes del prototip, es recuperen els 20 de dificultat més
alta, amb la numeració i els colors originals. La prova de
`apps/web/src/togans/levels.test.ts` comprova per separat la solució de
cada tauler i la selecció de les sis estrelles.

## Evolució personal

Les partides es desen al navegador, separades de les de RemiGraons. A
«Historial» pots veure quants reptes has resolt, quants sense pistes, les
ratxes de dies i l’evolució dels segons per fitxa. Cada repte té 30 fitxes
per col·locar. El rècord prioritza haver fet servir menys pistes i, en cas
d’empat, haver trigat menys temps.

Els reptes experts tenen un desat propi. El recompte de 20 comença a zero.
Els resultats avançats anteriors es conserven al perfil i continuen comptant
per a les ratxes i les medalles personals. La corba els identifica amb el nom
«Avançat» i el número del repte antic. El joc respecta la preferència de so.

Es desen les 60 últimes resolucions de cada catàleg. Repetir un repte actualitza la corba
sense comptar dues vegades el mateix tauler ni el mateix dia de ratxa.
Togans queda fora de les classificacions i dels cinc reptes del dia.
