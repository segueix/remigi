import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { authorizeDrive } from './firebase';
import { DriveError, googleDrive, linkedFile, picker, stateFor, type State, type Target } from './driveTransport';
import { legacy, parseBackup, mergeEntries, readValues, restore, snapshot, type Entries } from './driveSave';
import { useCloudContext } from './useCloud';

type Action = 'google' | 'open' | 'create' | 'resume' | 'sync' | 'stop' | 'legacy';
type Controls = {
  busy: boolean;
  active: boolean;
  file: boolean;
  enabled: boolean;
  message: string;
  run(action: Action): void;
};
const Context = createContext<Controls | null>(null);
const ownerKey = 'remigi:drive:compte';
const renewal = 'Torna a connectar Drive per renovar el permís.';
let session: { uid: string; token: string } | undefined;

function different(values: Record<string, string>, entries: Entries) {
  return Object.entries(entries).some(([k, item]) => (values[k] ?? null) !== item.value);
}

export function DriveProvider({
  uid,
  safe,
  children,
}: {
  uid: string | null;
  safe: boolean;
  children: ReactNode;
}) {
  const cloud = useCloudContext();
  const [controls, set] = useState<Controls | null>(null);
  const [failure, warn] = useState(false);
  const canApply = useRef(safe);
  canApply.current = safe;
  const refresh = useRef<() => void>(() => {});
  useEffect(() => {
    if (!cloud?.checking && session?.uid !== uid) session = undefined;
  }, [uid, cloud?.checking]);
  useEffect(() => {
    if (safe) refresh.current();
  }, [safe]);
  useEffect(() => {
    const failed = () => warn(true);
    window.addEventListener('remigi:sense-espai', failed);
    return () => window.removeEventListener('remigi:sense-espai', failed);
  }, []);
  useEffect(() => {
    set(null);
    if (!uid) return;
    const owner = uid;
    const controller = new AbortController();
    const alive = () => !controller.signal.aborted;
    let state: State;
    let loaded = false;
    let target: Target | undefined;
    let busy = false,
      pending = false,
      retry = 0;
    let timer: ReturnType<typeof setTimeout>;
    let last = '';
    function report(message: string) {
      if (alive()) set({ busy, active: !!target, enabled: state.enabled, file: !!state.handle, message, run });
    }
    function schedule(ms = 2500) {
      if (!target || !alive()) return;
      clearTimeout(timer);
      timer = setTimeout(() => void run('sync', false), ms);
    }
    async function run(action: Action, manual = true) {
      if (!alive() || busy || !state) return;
      if (!manual && !state.enabled) return;
      if (manual) retry = 0;
      busy = true;
      clearTimeout(timer);
      report('Sincronitzant…');
      let message = 'Progrés desat en aquest aparell.';
      try {
        if (action === 'stop') {
          target = undefined;
          session = undefined;
          state = { ...state, enabled: false, handle: undefined };
          await stateFor(owner, state);
          return;
        }
        const previousOwner = localStorage.getItem(ownerKey);
        if (previousOwner && previousOwner !== owner) {
          if (
            !manual ||
            !window.confirm(
              'Aquest navegador té progressos d’un altre compte. Vols combinar-los amb el compte actual?',
            )
          ) {
            target = undefined;
            message = 'Cal confirmar el canvi de compte.';
            return;
          }
        }
        if (action === 'google') {
          const token = await authorizeDrive(owner);
          if (!alive()) return;
          session = { uid: owner, token };
          target = googleDrive(owner, token, state.device, controller.signal);
          state.handle = undefined;
        }
        if (action === 'create' || action === 'open' || action === 'resume') {
          const handle =
            action === 'resume'
              ? state.handle!
              : action === 'open'
                ? (await picker.showOpenFilePicker!())[0]
                : await picker.showSaveFilePicker!({ suggestedName: 'Remigi.json' });
          if ((await handle.requestPermission({ mode: 'readwrite' })) !== 'granted')
            throw new DriveError('Cal autoritzar el fitxer.');
          if (!alive()) return;
          session = undefined;
          loaded = false;
          state.handle = handle;
          target = linkedFile(owner, handle);
        }
        if (!target && action !== 'legacy') return;
        if (action !== 'legacy' && (manual || !state.enabled)) {
          localStorage.setItem(ownerKey, owner);
          state.enabled = true;
          await stateFor(owner, state);
        }
        if (action === 'legacy') localStorage.setItem(ownerKey, owner);
        const files = target ? await target.read() : [];
        if (!alive()) return;
        loaded = true;
        const before = readValues();
        const raw = JSON.stringify(before);
        const first = !Object.keys(state.previous).length;
        const local = snapshot(before, state.previous, first && files.length ? 0 : Date.now());
        let merged = action === 'legacy' ? await legacy(owner, local) : local;
        for (const file of files) merged = mergeEntries(merged, file.entries);
        if (!alive() || localStorage.getItem(ownerKey) !== owner) return;
        const changed = different(before, merged);
        if (!changed && !manual && !files.length && !Object.keys(merged).length) {
          last = raw;
          return;
        }
        if (changed && !canApply.current && !manual) {
          // En una partida oberta, desa igualment els avenços sense substituir la pantalla.
          if (
            target &&
            different(last ? JSON.parse(last) : {}, local) &&
            files.length &&
            !files.some((f) => JSON.stringify(f.entries) === JSON.stringify(merged))
          ) {
            parseBackup(JSON.stringify({ version: 1, owner, entries: merged }), owner);
            await target.write({ version: 1, owner, entries: merged });
          }
          pending = true;
          message = 'Hi ha progressos nous. Torna a l’inici o prem Sincronitza.';
          return;
        }
        if (
          changed &&
          !canApply.current &&
          !window.confirm('Hi ha progressos per recuperar. Vols aplicar-los i tornar a obrir el joc?')
        ) {
          pending = true;
          message = 'Recuperació pendent.';
          return;
        }
        if (raw !== JSON.stringify(readValues())) {
          schedule();
          return;
        }
        const data = { version: 1 as const, owner, entries: merged };
        // Una dada antiga malmesa no ha d'invalidar les còpies dels altres aparells.
        parseBackup(JSON.stringify(data), owner);
        if (target && (!files.length || !files.some((f) => JSON.stringify(f.entries) === JSON.stringify(merged))))
          await target.write(data);
        if (!alive() || localStorage.getItem(ownerKey) !== owner) return;
        if (raw !== JSON.stringify(readValues()) || (changed && !manual && !canApply.current)) {
          pending = true;
          schedule();
          message = 'Canvis pendents.';
          return;
        }
        const after = changed ? restore(merged, before) : before;
        state.previous = snapshot(after, merged, Date.now());
        await stateFor(owner, state);
        last = JSON.stringify(after);
        pending = false;
        retry = 0;
        message = target ? 'Sincronitzat · ' + new Date().toLocaleTimeString('ca') : 'Progrés anterior recuperat.';
        if (changed && alive()) window.dispatchEvent(new Event('remigi:restaurat'));
      } catch (e) {
        if (!alive()) return;
        if (!loaded && (action === 'open' || action === 'create')) {
          target = undefined;
          state.handle = undefined;
          state.enabled = false;
          await stateFor(owner, state).catch(() => {});
        }
        if (e instanceof DriveError) {
          target = undefined;
          session = undefined;
          message = e.message;
        } else if (e instanceof DOMException && e.name === 'AbortError') message = 'Connexió cancel·lada.';
        else if (e instanceof DOMException && e.name === 'QuotaExceededError') warn(true);
        else {
          message = navigator.onLine
            ? 'No s’ha pogut sincronitzar. Revisa el compte, el fitxer i els permisos.'
            : 'Sense xarxa. Es tornarà a provar.';
          if (target) schedule(Math.min(300000, 10000 * 2 ** retry++));
        }
      } finally {
        busy = false;
        report(message);
      }
    }
    void stateFor(owner)
      .then((saved) => {
        if (!alive()) return;
        state = saved;
        if (state.enabled && localStorage.getItem(ownerKey) === owner) {
          if (state.handle) target = linkedFile(owner, state.handle);
          else if (session?.uid === owner)
            target = googleDrive(owner, session.token, state.device, controller.signal);
        }
        report(state.enabled ? renewal : 'El progrés es desa en aquest aparell.');
        if (target) schedule(100);
      })
      .catch(() => warn(true));
    const check = () => {
      if (!target || busy || retry || pending || document.hidden) return;
      try {
        if (last && last !== JSON.stringify(readValues())) schedule(0);
      } catch {
        warn(true);
      }
    };
    const focus = () => {
      if (!document.hidden) schedule(300);
    };
    const hide = () => {
      if (!document.hidden) focus();
      else if (target && !busy && !retry) {
        try {
          if (last !== JSON.stringify(readValues())) void run('sync', false);
        } catch {
          warn(true);
        }
      }
    };
    const saved = () => {
      if (!retry) schedule(document.hidden ? 0 : 2500);
    };
    refresh.current = focus;
    const poll = setInterval(check, 8000);
    const changedTab = (event: StorageEvent) => {
      if (event.key === ownerKey && event.newValue !== owner) {
        target = undefined;
        session = undefined;
        controller.abort();
        set(null);
      }
    };
    window.addEventListener('storage', changedTab);
    window.addEventListener('online', focus);
    window.addEventListener('remigi:desat', saved);
    document.addEventListener('visibilitychange', hide);
    return () => {
      controller.abort();
      clearTimeout(timer);
      clearInterval(poll);
      window.removeEventListener('storage', changedTab);
      window.removeEventListener('online', focus);
      window.removeEventListener('remigi:desat', saved);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [uid]);
  return (
    <Context.Provider value={controls}>
      {children}
      {safe && controls?.enabled && !controls.active && !controls.busy && (
        <button
          type="button"
          className="secondary drive-reconnect"
          onClick={() => controls.run(controls.file ? 'resume' : 'google')}
        >
          Reconnecta Google Drive
        </button>
      )}
      {failure && (
        <div
          role="alert"
          style={{
            position: 'fixed',
            bottom: 12,
            left: 12,
            right: 12,
            zIndex: 9999,
            background: '#46251d',
            color: 'white',
            padding: 12,
          }}
        >
          No s’ha pogut desar. Comprova l’espai i els permisos del navegador.
          <button onClick={() => warn(false)}>Tanca</button>
        </div>
      )}
    </Context.Provider>
  );
}

export function DrivePanel() {
  const cloud = useCloudContext();
  const c = useContext(Context);
  if (!cloud) return null;
  if (!cloud.user)
    return (
      <button className="secondary" onClick={cloud.signIn}>
        Entra amb Google per sincronitzar
      </button>
    );
  if (!c) return null;
  const button = (action: Action, label: string) => (
    <button type="button" className="secondary" disabled={c.busy} onClick={() => c.run(action)}>
      {label}
    </button>
  );
  return (
    <section className="stats-edita drive-panel" aria-label="Google Drive">
      <strong>Google Drive · Progrés privat</strong>
      <p className="small" role="status">
        {c.message}
      </p>
      {!c.enabled && (
        <p className="small">
          Sincronitza el perfil, els nivells, les partides i els historials d’aquest navegador amb el teu Drive
          privat.
        </p>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {c.active
          ? button('sync', 'Sincronitza ara')
          : c.file
            ? button('resume', 'Renova el permís')
            : button('google', 'Connecta el meu Drive')}
        {c.enabled && button('stop', 'Desconnecta')}
      </div>
      <details>
        <summary>Opcions de sincronització</summary>
        <p className="small">
          Fes servir el mateix compte a cada aparell. La connexió directa requereix tornar a connectar en obrir de
          nou el joc o quan caduca el permís. Desconnectar conserva les còpies.
        </p>
        {picker.showOpenFilePicker && picker.showSaveFilePicker && (
          <>
            <p className="small">
              Alternativa per a ordinadors amb Drive sincronitzat. Crea un fitxer nou i privat a Drive i obre el
              mateix als altres ordinadors. Tria «Permet a cada visita» si apareix. No combinis els dos sistemes.
            </p>
            {button('create', 'Crea Remigi.json')} {button('open', 'Obre Remigi.json')}
          </>
        )}
        <p className="small">
          Si ja jugaves amb Google, recupera els nivells, la lliga i el RemiCrack de Firebase una vegada.
        </p>
        {button('legacy', 'Recupera el progrés anterior')}
      </details>
    </section>
  );
}
