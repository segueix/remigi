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

## Com s’han triat els 60 reptes

Tots tenen sis camins de sis fitxes en una graella de 6 × 6. Cada 6 toca
almenys un altre 6 per un costat. En 23 reptes formen un sol grup i en els
altres 37 hi ha dos grups que es poden unir amb una sola casella.

Els reptes de l’1 al 20 són de nivell inicial, del 21 al 40 avançat i del
41 al 60 expert. La dificultat és una estimació a partir de les maneres de
posar els sis 5 en caselles diferents, els girs, les caselles disputades i
les opcions que el solucionador ha d’explorar abans de trobar l’únic encaix.

La prova de `apps/web/src/togans/levels.test.ts` genera els camins des dels
sisos sense consultar les arribades. Busca totes les maneres de cobrir el
tauler sense solapaments i comprova que només n’hi hagi una i que coincideixi
amb la solució del joc. També descarta taulers repetits per gir, reflexió
o canvi de colors i comprova la proximitat dels sisos.

## Evolució personal

Les partides es desen al navegador, separades de les de RemiGraons. A
«Historial» pots veure quants reptes has resolt, quants sense pistes, les
ratxes de dies i l’evolució dels segons per fitxa. Cada repte té 30 fitxes
per col·locar. El rècord prioritza haver fet servir menys pistes i, en cas
d’empat, haver trigat menys temps.

Es desen les 60 últimes resolucions. Repetir un repte actualitza la corba
sense comptar dues vegades el mateix tauler ni el mateix dia de ratxa.
Togans queda fora de les classificacions i dels cinc reptes del dia.
