import { cleanAlias } from '../cloud/ranking';
import { useState } from 'react';
import { useCloudContext } from '../cloud/useCloud';
import { fetchRemidokuRanking, publishRemidoku } from '../cloud/firebase';
import { dayKey } from '../dia/daily';
import { dailyEntry, dailyRanking, formatTime } from '../remidoku/ranking';
import type { DailyResult } from '../remidoku/desat';

interface Props {
  day: string;
  result?: DailyResult;
  minimum: number;
  playerName: string;
}

/** El resultat local i la ratxa funcionen fins i tot sense sessió o sense xarxa. */
export function DailyRanking({ day, result, playerName, minimum }: Props) {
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
      if (send && uid && result) {
        const created = await publishRemidoku(uid, day, dailyEntry(playerName, result));
        published = true;
        setSubmitted(uid);
        setNotice(created ? 'Resultat publicat.' : 'Ja havies publicat el resultat d’avui.');
      }
      setRows(dailyRanking(await fetchRemidokuRanking(day), minimum));
    } catch {
      setNotice(published ? 'Resultat desat. Torna a carregar la llista.' :
        'Classificació no disponible. El resultat i la ratxa es conserven en aquest dispositiu.');
    } finally { setPending(false); }
  };
  const demo = !rows?.length;
  const samples: [string, number, number][] = [['Laia', 1, 62], ['Arnau', 3, 83], ['Núria', 5, 120]];
  const preview = samples.map(([name, extra, seconds]) => ({
    id: name, data: dailyEntry(name, { minimum, moves: minimum + extra, seconds, hints: 0 }),
  }));
  if (result?.seconds) preview.push({ id: 'local', data: dailyEntry('Tu', result) });
  const list = demo ? dailyRanking(preview, minimum) : rows;
  return (
    <section className="rd-classificacio dia-ranking" aria-label="Classificació del dia">
      <h3>Classificació del dia</h3>
      <p className="rd-final-nota">{demo ? 'Exemple amb jugadors ficticis' : 'Resultats publicats'}{demo && result?.seconds ? ' i el teu resultat real' : ''}</p>
      <table>
        <thead><tr><th>Lloc</th><th>Jugador</th><th>Mov.</th><th>Temps</th><th>Índex</th></tr></thead>
        <tbody>{list.map(r => (
          <tr key={r.id} className={(demo ? r.id === 'local' : uid === r.id) ? 'rd-jo' : undefined}>
            <td>{r.rank}</td><td>{r.alias}{r.hints > 0 && <small className="rd-assisted"> · {r.hints} {r.hints === 1 ? 'pista' : 'pistes'}</small>}</td><td>{r.moves}</td><td>{formatTime(r.seconds)}</td><td><strong>{r.score}</strong></td>
          </tr>
        ))}</tbody>
      </table>
      <p>Com més alt és l’índex, millor. Un moviment equival a 10 segons. Les pistes no resten punts.</p>
      <div className="rd-final-botons">
        <button type="button" className="secondary" disabled={pending} onClick={() => void load(false)}>
          {rows ? 'Actualitza' : 'Veure els 50 primers'}
        </button>
        {result?.seconds && uid && submitted !== uid && !rows?.some((r) => r.id === uid) && (
          <button type="button" className="primary" disabled={pending} onClick={() => void load(true)}>
            Publica com a {cleanAlias(playerName)}
          </button>
        )}
        {result?.seconds && !uid && cloud && (
          <button type="button" className="secondary" disabled={cloud.checking} onClick={cloud.signIn}>
            Entra amb Google per participar
          </button>
        )}
      </div>
      {(pending || notice || cloud?.error) && <p role="status">{pending ? 'Un moment…' : notice || cloud?.error}</p>}
      {rows?.length === 0 && <p>Encara no hi ha resultats publicats.</p>}
    </section>
  );
}
