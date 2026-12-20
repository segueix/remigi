# Togans

Obre «Altres jocs» al peu de la portada de Remigi i tria «Togans». També hi
arribes per `/remigi/togans/`. Les instruccions s’obren el primer cop. Amb
el botó d’interrogant les pots tornar a consultar.

## Sis camins del 6 a l’1

Cada color té un 6 fix amb marc blanc. Toca’l i avança fins a l’1 arrossegant
el dit o tocant una casella cada vegada. El joc hi posa els números per ordre.
Pots girar a la dreta, a l’esquerra, amunt o avall. Els camins no poden anar
en diagonal, creuar-se ni compartir caselles. Cal omplir les 36 caselles.

Les sis arribades estan amagades. Per començar, busca un 6 amb una sola
sortida. Abans d’allargar un camí, comprova que els colors del costat encara
tinguin lloc per arribar a l’1.

- Els botons de colors sota el tauler indiquen fins on has arribat.
  Toca’n un per reprendre el seu camí. Una marca indica que ja té sis números.
- «Prova» et deixa assajar una hipòtesi. «Descarta» recupera la situació
  anterior i «Conserva» incorpora els canvis a la partida.
- «Desfés» recula una jugada. «Esborra» permet retirar tot un camí.
- «Pista» assenyala una casella i «Posa-la» hi col·loca el número.
- «Comprova» marca en vermell els errors durant dos segons i retira els
  trams a partir del primer error. També pots desfer aquesta correcció.
- El selector et deixa triar qualsevol repte. El dau en proposa un a l’atzar.

## Els 21 reptes avançats

El selector i el dau ofereixen només el nivell avançat. Els reptes estan
ordenats per dificultat estimada. S’hi conserven els 20 reptes avançats del
prototip i se n’hi afegeix un de nou en la posició 14.

Amb `node tools/togans-valida.mjs` (Node 22.18 o posterior) es pot reproduir
el recompte. El programa genera les disposicions dels sisos abans de comparar
el resultat amb el catàleg.

1. De les 1.947.792 maneres de situar sis sortides en 36 caselles, 10.498
   compleixen les condicions de proximitat. Cada 6 toca almenys un altre 6 per
   un costat. Hi ha un sol grup o dos grups que es poden unir amb una casella.
2. S’agrupen els girs i les imatges en mirall. Per a cada disposició es busquen
   els camins que omplen la graella sense solapaments. Queden 66 taulers de
   solució única amb almenys sis girs en total i com a màxim un camí recte.
3. D’aquests, 21 queden dins la franja de dificultat dels reptes avançats del
   prototip, entre 51,33 i 66,67 punts, ambdós inclosos. Tres tenen els sisos
   en un sol grup i divuit els tenen en dos grups.

L’estimació de dificultat té en compte les maneres de posar els sis 5 en
caselles diferents amb espai per continuar, les opcions que el solucionador
explora, els girs i les caselles a tocar de diversos sisos. El càlcul es fa
sempre en la mateixa orientació per evitar que el recorregut del solucionador
alteri la puntuació d’un tauler girat.

Els 21 reptes donen 164 disposicions si es compten també els girs i les
reflexions. Un dels taulers té quatre orientacions diferents i els altres
vint en tenen vuit. Canviar els colors tampoc genera un repte nou.

La prova de `apps/web/src/togans/levels.test.ts` comprova per separat que
cada tauler tingui una única solució i que coincideixi amb la del joc.

## Evolució personal

Les partides es desen al navegador, separades de les de RemiGraons. A
«Historial» pots veure quants reptes has resolt, quants sense pistes, les
ratxes de dies i l’evolució dels segons per fitxa. Cada repte té 30 fitxes
per col·locar. El rècord prioritza haver fet servir menys pistes i, en cas
d’empat, haver trigat menys temps.

Es desen les 60 últimes resolucions. Repetir un repte actualitza la corba
sense comptar dues vegades el mateix tauler ni el mateix dia de ratxa.
Togans queda fora de les classificacions i dels cinc reptes del dia.
