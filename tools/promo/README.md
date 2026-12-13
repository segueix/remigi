# Vídeo de RemiCrack

A GitHub Actions, obre «Genera el vídeo promocional de RemiCrack» i executa'l manualment. Tria l’Èlia, en Grau o cap veu i decideix si vols veure el text sobre el vídeo. Baixa l’artefacte RemiCrack-60s amb l’MP4 vertical de 1080 × 1920 i els subtítols SRT. L’acció no publica el vídeo.

El guió de veu i els temps són a `veu.py`. La síntesi envia les frases públiques a Matxa (projecte Aina, BSC). Si la demo no respon després dels reintents, torna a executar l’acció o tria «cap». La música és un fragment de «Piano èpic, motius encadenats».

Playwright obre una còpia local del joc amb un perfil efímer i una data fixa. El motor busca jugades a partir de llavors triades. Són escenes independents. Per ensenyar el comodí es prepara una partida oberta amb un comodí a la casella d’intercanvi. Per filmar el final es reprèn una partida a un punt de la tercera estrella. Les jugades, els efectes i el resultat els resol el joc. El muntatge hi afegeix el dit, els enquadraments, la música, els sons i el text.

Per executar-ho en Linux, segueix els passos del fitxer `.github/workflows/video-remicrack.yml` des de l’arrel del repositori. Comença amb un directori `out/` buit si has canviat el guió, la veu o el motor. Les captures i la velocitat de les animacions depenen del navegador i la màquina. Revisa la sincronització abans de difondre el vídeo.
