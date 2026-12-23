# Progrés privat a Google Drive

El joc desa les partides al navegador, també quan no hi ha sessió o xarxa. A «Perfil», entra amb Google i tria «Connecta el meu Drive». Fes-ho als aparells del mateix jugador. Un navegador conserva un únic perfil local. Si comparteixes l’ordinador amb altres jugadors, fes servir perfils de navegador separats.

Per recuperar un compte anterior obre «Opcions de sincronització» i tria «Recupera el progrés anterior». Aquesta acció llegeix els tres documents privats antics de Firestore. No els esborra. Amb Drive connectat, la recuperació s’incorpora a la còpia. En absència de Drive queda al navegador.

## Connexió i privacitat

- El projecte remigi-c37ac necessita la [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com?project=remigi-c37ac) habilitada i el permís drive.appdata a la configuració OAuth. Cal comprovar que l’aplicació admet els jugadors externs i que el domini està autoritzat a Firebase Auth.
- L’accés es demana amb el compte ja identificat a Firebase. El permís només cobreix la carpeta privada de l’aplicació. El navegador conserva el testimoni OAuth en memòria durant la sessió. En reobrir la pàgina o si caduca, toca «Reconnecta Google Drive». No hi ha cap secret OAuth dins del repositori.
- Drive desa un JSON per instal·lació dins d’appDataFolder. Cada aparell combina els fitxers i només modifica el seu. Les peticions estan subjectes a la quota comuna de l’API. Els rànquings públics continuen a Firestore.
- En un ordinador compatible, també es pot triar «Crea Remigi.json» dins una carpeta privada sincronitzada per Drive. Obre aquest mateix fitxer als altres ordinadors. El navegador conserva la referència a IndexedDB i comprova els permisos. Espera que Drive acabi de replicar el fitxer abans de canviar d’ordinador. Evita editar-lo simultàniament. Aquest sistema i la carpeta oculta de l’API són independents.
- Desconnectar atura les actualitzacions en aquest navegador. No esborra el progrés del dispositiu ni del Drive. Les gravacions de televisió, els permisos, les cues de publicació i la memòria cau no formen part de la còpia.

## Canvis i conflictes

Es comproven els canvis en tornar a l’inici, després de desar, en recuperar connexió i amb el botó manual. Les novetats que requereixen reconstruir la pantalla s’apliquen a l’inici o amb confirmació. Abans de canviar d’aparell, comprova que el perfil indica «Sincronitzat». Tancar el navegador de cop pot deixar canvis locals pendents.

Els circuits conserven el nivell màxim i les millors marques. Cada tauler té una marca de canvi pròpia. Els resultats diaris es combinen per data. RemiCrack conserva les seves regles per a les ajudes, estrelles, cofres i reinicis. Quan dos aparells modifiquen la mateixa partida, preval una versió segons la marca de canvi. No es reprodueixen jugades divergents.

## Nous jocs

Registra els circuits a series/store.ts i fes servir createSeries i usePath o useSeries. El desat local, la còpia de Drive i la prova de recuperació de cada circuit s’hi incorporen automàticament. Per a un joc fora de les sèries, desa els canvis amb saveLocal i una clau versionada com remigi:reminou:v1. Si té un format especial, afegeix-ne la validació i les regles de combinació a cloud/driveSave.ts.

Abans de publicar les regles, comprova la importació amb un compte de prova. Prova dos navegadors, una desconnexió, una partida a mitges i la recuperació des del perfil. Els clients antics perdran la capacitat d’escriure progrés privat a Firestore quan s’apliquin les regles noves.
