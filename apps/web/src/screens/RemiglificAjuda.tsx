/** Les normes del RemiGlífic. El primer catàleg tenia tres jugades i dos rivals. */
export function RemiglificRules({ single }: { single: boolean }) {
  if (single) return (
  <>
    <p>Quines dues de les quatre fitxes encaixen al tauler?</p>
    <ul>
      <li>Baixa exactament dues fitxes en una sola jugada. Deixa les altres dues al faristol. Només una parella té solució.</li>
      <li>Un <strong>grup</strong> té 3 o 4 números iguals de colors diferents.
        Una <strong>escala</strong> té 3 o més números consecutius del mateix color, de petit a gran. El 8 i l’1 no són seguits.</li>
      <li>Toca una fitxa i el destí o mantén-la premuda i arrossega-la. Per començar una combinació, toca «+ Jugada nova».</li>
      <li>Pots refer tota la taula. Només les dues fitxes noves poden tornar al faristol. Toca la fletxa del lloc buit per recuperar-les.</li>
      <li>Prem <strong>Confirma</strong> quan tot quadri. Si t’equivoques, continua provant-ho.</li>
      <li>La primera pista indica quins grups i escales has de formar. La segona mostra els buits i marca en daurat les fitxes que cal moure.</li>
      <li>Guanya qui fa servir menys pistes, després qui fa menys moviments i, en cas d’empat, qui triga menys.
        Desfer resta un moviment. Reiniciar conserva el temps i les pistes.</li>
    </ul>
  </>
  );
  return (
  <>
    <p>Posa dues fitxes a cada jugada. Buida el faristol en tres jugades i guanya.</p>
    <ul>
      <li>
        És el final d’una partida de Remigi: tothom ja ha obert i no hi ha sac. Hi ha les fitxes de l’1 al 8 en
        quatre colors, una de cada, sense comodins.
      </li>
      <li>
        A cada jugada has de baixar <strong>exactament dues fitxes</strong> del teu faristol. Pots moure tantes
        fitxes de la taula com vulguis, partir escales, desfer grups i fer-ne de noves.
      </li>
      <li>
        Un <strong>grup</strong> són 3 o 4 fitxes del mateix número i de colors diferents. Una{' '}
        <strong>escala</strong>, 3 o més números seguits del mateix color, de petit a gran. El 8 i l’1 no són
        seguits.
      </li>
      <li>
        Mentre proves, les combinacions poden quedar a mitges. Només pots tornar al faristol les fitxes que acabes
        de baixar; per canviar la parella, retira’n una abans de baixar-ne una altra.
      </li>
      <li>
        <strong>Confirma</strong> la jugada quan tot quadri. Si alguna cosa no val, un avís t’ho diu i no perds el
        torn. <strong>Desfés</strong> torna enrere pas a pas, fins al principi de la jugada.
      </li>
      <li>
        Després de cada jugada teva juguen els dos rivals, d’un en un. Cadascun posa una fitxa i pot reorganitzar
        la taula. A ells també els falta una sola fitxa per guanyar!
      </li>
      <li>
        Cada jugada té dues <strong>pistes</strong>: la primera mostra la forma de les combinacions que canvien,
        amb buits on van les teves fitxes; la segona marca les fitxes de la taula que convé moure.
      </li>
      <li>
        La classificació compta, per aquest ordre, les pistes, els moviments (cada fitxa que mous i queda moguda en
        confirmar) i el temps. No hi ha límit de temps.
      </li>
    </ul>
  </>
  );
}
