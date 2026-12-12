# Calendari de les actualitzacions del RemiCrack (desembre 2026 – desembre 2027)

La tasca programada «RemiCrack: la quinzena següent» s’executa **els dies 9 i 24 de cada mes a les 10:38, hora de Barcelona** (`CRON_TZ=Europe/Madrid 38 10 9,24 * *`). L’hora és local: no canvia amb l’horari d’estiu.

Cada execució prepara una meitat del **mes següent**, la deixa fusionada a `main` i la publica a eltauler.cat. L’hora de la taula és la d’inici; la fusió, el desplegament a GitHub Pages i la publicació arriben quan acaben les proves i la CI, normalment al cap d’unes hores. El que es crea no es veu al joc fins a l’1 del mes que es prepara.

| Dia | Hora d’inici | Prepara | Què hi entra | Capítols de la història en acabar |
|---|---|---|---|---|
| dijous 24 de desembre de 2026 | 10:38 | gener de 2027 · 2a quinzena | capítols i peces del rebost que faltin | 21 |
| dissabte 9 de gener de 2027 | 10:38 | febrer de 2027 · 1a quinzena | formes, clima, temporada, elements, festes i capítols | 26 |
| diumenge 24 de gener de 2027 | 10:38 | febrer de 2027 · 2a quinzena | capítols i peces del rebost que faltin | 31 |
| dimarts 9 de febrer de 2027 | 10:38 | març de 2027 · 1a quinzena | formes, clima, temporada, elements, festes i capítols | 36 |
| dimecres 24 de febrer de 2027 | 10:38 | març de 2027 · 2a quinzena | capítols i peces del rebost que faltin | 41 |
| dimarts 9 de març de 2027 | 10:38 | abril de 2027 · 1a quinzena | formes, clima, temporada, elements, festes i capítols | 46 |
| dimecres 24 de març de 2027 | 10:38 | abril de 2027 · 2a quinzena | capítols i peces del rebost que faltin | 51 |
| divendres 9 d’abril de 2027 | 10:38 | maig de 2027 · 1a quinzena | formes, clima, temporada, elements, festes i capítols | 56 |
| dissabte 24 d’abril de 2027 | 10:38 | maig de 2027 · 2a quinzena | capítols i peces del rebost que faltin | 61 |
| diumenge 9 de maig de 2027 | 10:38 | juny de 2027 · 1a quinzena | formes, clima, temporada, elements, festes i capítols | 66 |
| dilluns 24 de maig de 2027 | 10:38 | juny de 2027 · 2a quinzena | capítols i peces del rebost que faltin | 71 |
| dimecres 9 de juny de 2027 | 10:38 | juliol de 2027 · 1a quinzena | formes, clima, temporada, elements, festes i capítols | 76 |
| dijous 24 de juny de 2027 | 10:38 | juliol de 2027 · 2a quinzena | capítols i peces del rebost que faltin | 81 |
| divendres 9 de juliol de 2027 | 10:38 | agost de 2027 · 1a quinzena | formes, clima, temporada, elements, festes i capítols | 86 |
| dissabte 24 de juliol de 2027 | 10:38 | agost de 2027 · 2a quinzena | capítols i peces del rebost que faltin | 91 |
| dilluns 9 d’agost de 2027 | 10:38 | setembre de 2027 · 1a quinzena | formes, clima, temporada, elements, festes i capítols | 96 |
| dimarts 24 d’agost de 2027 | 10:38 | setembre de 2027 · 2a quinzena | capítols i peces del rebost que faltin | 101 |
| dijous 9 de setembre de 2027 | 10:38 | octubre de 2027 · 1a quinzena | formes, clima, temporada, elements, festes i capítols | 106 |
| divendres 24 de setembre de 2027 | 10:38 | octubre de 2027 · 2a quinzena | capítols i peces del rebost que faltin | 111 |
| dissabte 9 d’octubre de 2027 | 10:38 | novembre de 2027 · 1a quinzena | formes, clima, temporada, elements, festes i capítols | 116 |
| diumenge 24 d’octubre de 2027 | 10:38 | novembre de 2027 · 2a quinzena | capítols i peces del rebost que faltin | 121 |
| dimarts 9 de novembre de 2027 | 10:38 | desembre de 2027 · 1a quinzena | formes, clima, temporada, elements, festes i capítols | 126 |
| dimecres 24 de novembre de 2027 | 10:38 | desembre de 2027 · 2a quinzena | capítols i peces del rebost que faltin | 131 |
| dijous 9 de desembre de 2027 | 10:38 | gener de 2028 · 1a quinzena | formes, clima, temporada, elements, festes i capítols | 136 |
| divendres 24 de desembre de 2027 | 10:38 | gener de 2028 · 2a quinzena | capítols i peces del rebost que faltin | 141 |

Els capítols en acabar inclouen el capítol de més (dia 9: `10·k − 4`; dia 24: `10·k + 1`, amb `k` = número del mes preparat dins de la història; desembre del 2026 = 1). Ara la història té 20 capítols, de manera que l’execució del 24 de desembre només n’hi afegeix un.

Si una prova falla i no es pot arreglar, aquell dia no es fusiona ni es publica: el PR queda obert i l’execució següent recupera el que faltava.

Per canviar els dies o l’hora, cal modificar la tasca programada; aquest document s’ha d’actualitzar alhora.
