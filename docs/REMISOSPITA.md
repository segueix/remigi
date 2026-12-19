# RemiSospita

A «Altres jocs», al final de la portada, o a la ruta `/remisospita/` dins de Remigi. Té un cas al dia i un dau per practicar. El dia canvia a mitjanit de Barcelona. Queda fora dels cinc reptes puntuables i funciona sense compte ni classificació.

## Com es juga

Omple el tauler de 4 × 4 amb els números de l’1 al 4. Cada fila, columna i zona de color ha de tenir els quatre números. La fitxa del diamant és fixa. Cada cercle indica la suma de les dues fitxes que toca. Cinc sumes són certes i una és falsa. Per resoldre el cas, cal completar el tauler i tocar la falsa per ratllar-la.

Si un 4 és cert, les dues fitxes han de ser l’1 i el 3. Dos 2 repetirien número a la mateixa línia. Si el primer lloc ja té un 1 a la columna, prova d’escriure-hi el 3 i segueix el raonament. Si acabes amb una contradicció, revisa què havies donat per cert.

- Toca una casella i tria el número. Amb teclat, mou-te amb les fletxes, escriu de l’1 al 4 i esborra amb la tecla de retrocés.
- Amb «Notes», marca i desmarca candidats sense posar la fitxa.
- «Prova una hipòtesi» recorda les fitxes, les notes i la suma ratllada. Un contorn discontinu distingeix els canvis. «Descarta» torna al punt de partida i «Conserva» accepta els canvis. «Desfés» recula pas a pas.
- «Pista» il·lumina les sumes necessàries i una casella. «Revela» mostra el número si el vols saber. Si les fitxes entren en contradicció, la pista ajuda a revisar-les. La suma que has ratllat continua sent una hipòtesi.
- El botó d’ajuda inclou «Reinicia». El dau canvia la pràctica, i «Torna a avui» recupera el cas diari.

## Generació i desat

La llavor de la data fixa la forma de les quatre zones, els colors, la fitxa inicial i les sis sumes. El generador enumera els quadrats llatins compatibles amb les zones i la fitxa. Tria cinc sumes que en determinen un de sol i en canvia una sisena. Descarta qualsevol canvi que permeti un altre tauler amb només una discrepància. També exigeix que la suma falsa sigui compatible per separat amb cadascuna de les cinc certes.

Les pistes parteixen de les fitxes que hi ha al tauler. Busquen el conjunt més petit de sumes que permet fer una deducció, admetent com a màxim una mentida dins del conjunt. El verificador independent de les proves recorre els 576 quadrats llatins de mida quatre.

El navegador desa el cas del dia a `remigi:remisospita:v1` amb els últims 100 passos, la hipòtesi oberta i el recompte de proves i pistes. El perfil desa el primer resultat de cada dia amb pistes i hipòtesis a `remigi:remisospita:progres:v1`. De les pràctiques només compta els casos resolts.
