# RemiGraons

Obre «Altres jocs» al peu de la portada i tria «RemiGraons». També hi pots
accedir per `/remigi/remigraons/`. Les instruccions apareixen la primera
vegada que hi jugues. Per tornar-les a llegir, toca l’interrogant.

## Com s’hi juga

Omple el tauler amb escales del mateix color. Comença a l’1 i avança d’un en
un en horitzontal o vertical. Cada escala acaba al número que correspon a la
mida del tauler. Les fitxes amb marc blanc són fixes. Des d’una arribada
visible també pots anar enrere.

Hi ha 140 nivells en un [mapa](MINIJOCS.md): 30 de 5 × 5 sense cap arribada a la vista, 60 de
6 × 6 amb una i 50 de 7 × 7 amb dues. Tots tenen una única solució. Els crea
`npx tsx tools/remigraons-genera.ts` amb una llavor fixa.

Toca o arrossega per dibuixar els camins. Amb «Prova» pots explorar una
hipòtesi i després descartar-la o conservar-la. «Comprova» marca en vermell
els errors durant dos segons i retira els trams que cal refer.

El mapa, les estrelles i els botons són els de [tots els minijocs](MINIJOCS.md).

## Historial personal

- Cada dia que resols un o més taulers compta una vegada per a la ratxa.
  El dia canvia a mitjanit, hora de Barcelona.
- El comptador i les medalles (1, 15 i 60) compten nivells diferents. Si en repeteixes un, es conserva com a millor resultat
  el de menys pistes i, en cas d’empat, el de menys temps.
- La corba mostra els últims 14 resultats, incloses les repeticions.
  Divideix els segons de joc pel nombre de caselles que calia omplir.
  Com més baix és el valor, més ràpid has avançat. Toca un punt per
  veure el nivell, el temps total i les pistes utilitzades.
- A partir de cinc resultats veuràs la mitjana dels últims cinc.
  A partir de deu també veuràs la dels cinc anteriors.

El navegador desa les partides i el progrés en aquest dispositiu.
El joc no envia resultats a les classificacions ni altera els cinc reptes d’Avui.
