import { parseBackup, type Backup, type Entries } from './driveSave';

export interface Target {
  read(): Promise<Backup[]>;
  write(data: Backup): Promise<void>;
}
export class DriveError extends Error {}

/** Una còpia per dispositiu. Dues pujades simultànies no es trepitgen. */
export function googleDrive(owner: string, token: string, device: string, signal: AbortSignal): Target {
  const name = 'Remigi-' + device + '.json';
  let own = '';
  const cache = new Map<string, { version: string; data: Backup }>();
  async function request(path: string, init?: RequestInit) {
    const response = await fetch('https://www.googleapis.com/' + path, {
      ...init,
      signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
      cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token, ...init?.headers },
    });
    if (response.status === 401) throw new DriveError('Torna a connectar Drive per renovar el permís.');
    if (response.status === 403) {
      const body = await response.text();
      if (/rateLimitExceeded|userRateLimitExceeded/i.test(body)) throw Error('Quota temporal');
      throw new DriveError('Drive no ha concedit accés. Comprova els permisos i l’activació de l’API.');
    }
    if (!response.ok) throw Error(String(response.status));
    return response;
  }
  return {
    async read() {
      const files: { id: string; name: string; version: string }[] = [];
      const params = new URLSearchParams({
        spaces: 'appDataFolder',
        q: "trashed = false and name contains 'Remigi-'",
        fields: 'nextPageToken,files(id,name,version)',
        pageSize: '100',
      });
      do {
        const page = await (await request('drive/v3/files?' + params)).json();
        files.push(...page.files);
        if (!page.nextPageToken) break;
        params.set('pageToken', page.nextPageToken);
      } while (true);
      own = files.find((f) => f.name === name)?.id ?? '';
      return Promise.all(
        files
          .filter((f) => /^Remigi-[a-f0-9-]+\.json$/.test(f.name))
          .map(async (f) => {
            const hit = cache.get(f.id);
            if (hit && hit.version === f.version) return hit.data;
            const response = await request('drive/v3/files/' + encodeURIComponent(f.id) + '?alt=media');
            const data = parseBackup(await response.text(), owner);
            cache.set(f.id, { version: f.version, data });
            return data;
          }),
      );
    },
    async write(data) {
      const body = JSON.stringify(data);
      if (own) {
        await request('upload/drive/v3/files/' + encodeURIComponent(own) + '?uploadType=media', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body,
        });
        cache.delete(own);
      } else {
        const boundary = crypto.randomUUID();
        const metadata = JSON.stringify({ name, parents: ['appDataFolder'], mimeType: 'application/json' });
        const part = (text: string) =>
          '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + text + '\r\n';
        const response = await request('upload/drive/v3/files?uploadType=multipart&fields=id', {
          method: 'POST',
          headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
          body: part(metadata) + part(body) + '--' + boundary + '--\r\n',
        });
        own = (await response.json()).id;
      }
    },
  };
}

export interface Handle extends FileSystemFileHandle {
  queryPermission(options: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission(options: { mode: 'readwrite' }): Promise<PermissionState>;
}
export const picker = globalThis as unknown as Window & {
  showSaveFilePicker?: (opts: { suggestedName: string }) => Promise<Handle>;
  showOpenFilePicker?: () => Promise<Handle[]>;
};

export function linkedFile(owner: string, file: Handle): Target {
  let original = '';
  return {
    async read() {
      if ((await file.queryPermission({ mode: 'readwrite' })) !== 'granted')
        throw new DriveError('Cal renovar el permís del fitxer.');
      original = await (await file.getFile()).text();
      return original ? [parseBackup(original, owner)] : [];
    },
    async write(data) {
      const stream = await file.createWritable();
      try {
        if (original !== (await (await file.getFile()).text())) throw Error('Ha canviat el fitxer');
        await stream.write(JSON.stringify(data));
        await stream.close();
      } catch (error) {
        await stream.abort().catch(() => {});
        throw error;
      }
    },
  };
}

/** L'última versió local permet distingir canvis, supressions i una instal·lació nova.
 * El permís OAuth temporal mai s'escriu al disc. */
export interface State {
  device: string;
  handle?: Handle;
  previous: Entries;
  enabled: boolean;
}
export async function stateFor(uid: string, save?: State): Promise<State> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('remigi-drive', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('sync');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise<State>((resolve, reject) => {
      const tx = db.transaction('sync', save ? 'readwrite' : 'readonly');
      const store = tx.objectStore('sync');
      const req = save ? store.put(save, uid) : store.get(uid);
      tx.oncomplete = () =>
        resolve(save ?? req.result ?? { device: crypto.randomUUID(), previous: {}, enabled: false });
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
