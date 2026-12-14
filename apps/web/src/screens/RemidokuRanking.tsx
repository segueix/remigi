import { cleanAlias } from '../cloud/ranking';
import { useState } from 'react';
import { useCloudContext } from '../cloud/useCloud';
import { fetchRemidokuRanking, publishRemidoku } from '../cloud/firebase';
import { dayKey } from '../dia/daily';
import { dailyEntry, dailyRanking } from '../remidoku/ranking';
import type { DailyResult } from '../remidoku/desat';

interface Props {
  day: string;
  result: DailyResult;
  playerName: string;
}

/** El resultat local i la ratxa funcionen fins i tot sense sessió o sense xarxa. */
export function DailyRanking({ day, result, playerName }: Props) {
  const cloud = useCloudContext();
  const uid = cloud?.user?.uid;
  const [rows, setRows] = useState<ReturnType<typeof dailyRanking> | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [submitted, setSubmitted] = useState<string>();
  const load = async (send: boolean) => {
    if (pending || day !== dayKey()) return;
    setPending(true);
    setNotice('');
    let published = false;
    try {
      if (send && uid) {
        const created = await publishRemidoku(uid, day, dailyEntry(playerName, result));
        published = true;
        setSubmitted(uid);
        setNotice(created ? 'Resultat publicat.' : 'Ja havies publicat el resultat d’avui.');
      }
      setRows(dailyRanking(await fetchRemidokuRanking(day)));
    } catch {
      setNotice(published ? 'Resultat desat. Torna a carregar la llista.' :
        'Classificació no disponible. El resultat i la ratxa es conserven en aquest dispositiu.');
    } finally { setPending(false); }
  };
  return (
    <section className="rd-classificacio" aria-label="Classificació del dia">
      <h3>Classificació del dia</h3>
      <p>Primer, menys pistes. En cas d’empat, menys moviments. El temps no compta.</p>
      <div className="rd-final-botons">
        <button type="button" className="secondary" disabled={pending} onClick={() => void load(false)}>
          {rows ? 'Actualitza' : 'Veure els 50 primers'}
        </button>
        {uid && submitted !== uid && !rows?.some((r) => r.id === uid) && (
          <button type="button" className="primary" disabled={pending} onClick={() => void load(true)}>
            Publica com a {cleanAlias(playerName)}
          </button>
        )}
        {!uid && cloud && (
          <button type="button" className="secondary" disabled={cloud.checking} onClick={cloud.signIn}>
            Entra amb Google per participar
          </button>
        )}
      </div>
      {(pending || notice || cloud?.error) && <p role="status">{pending ? 'Un moment…' : notice || cloud?.error}</p>}
      {rows && (rows.length === 0 ? <p>Encara no hi ha resultats.</p> : (
        <table>
          <thead><tr><th>Lloc</th><th>Jugador</th><th>Pistes</th><th>Moviments</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} className={uid === r.id ? 'rd-jo' : undefined}>
              <td>{r.rank}</td><td>{r.alias}</td><td>{r.hints}</td><td>{r.moves}</td>
            </tr>
          ))}</tbody>
        </table>
      ))}
    </section>
  );
}
