const key = 'remigi.tv.toti.v1';
export function totiEnabled() {
  try {
    return localStorage.getItem(key) === 'si';
  } catch {
    return false;
  }
}

export function selectToti(on: boolean) {
  try {
    localStorage.setItem(key, on ? 'si' : 'no');
    return true;
  } catch {
    return false;
  }
}

export interface VoicePart {
  turn: number;
  index: number;
  total: number;
}

export interface LocalVoice {
  generate(text: string, urgent: boolean, part: VoicePart): Promise<Blob>;
  promote(text: string): void;
  stop(): void;
}

interface Task {
  part: VoicePart;
  text: string;
  resolve(blob: Blob): void;
  reject(reason: Error): void;
}

/** Un sol model en memòria. Els torns en directe passen davant dels anticipats. */
export function createToti(report: (status: string) => void): LocalVoice {
  let worker: Worker | undefined;
  let active: Task | undefined;
  let timer: ReturnType<typeof setTimeout>;
  const queue: Task[] = [];
  let bytes = 0;

  function stop(failed = false) {
    clearTimeout(timer);
    worker?.terminate();
    worker = undefined;
    const err = new Error('Toti aturat');
    if (!failed) err.name = 'AbortError';
    active?.reject(err);
    active = undefined;
    for (const task of queue.splice(0)) task.reject(err);
    report('');
  }

  function describe({ turn, index, total }: VoicePart) {
    return `En Toti prepara el comentari ${turn} · fragment ${index}/${total}`;
  }

  function pump() {
    if (active || !queue.length) return;
    active = queue.shift()!;
    report(describe(active.part));
    try {
      if (!worker) {
        bytes = 0;
        const w = new Worker(new URL('./toti.worker.ts', import.meta.url), { type: 'module' });
        worker = w;
        w.onerror = () => {
          if (worker === w) stop(true);
        };
        w.onmessage = ({ data }) => {
          if (worker !== w || !active) return;
          clearTimeout(timer);
          timer = setTimeout(() => stop(true), 180000);
          if (data.type === 'error') {
            stop(true);
            return;
          }
          if (data.type === 'progress') {
            bytes += data.bytes;
            report('Carregant en Toti · ' + Math.round(bytes / 1e6) + ' de 78 MB');
          } else if (data.type === 'step') {
            const stage = data.step === 10 ? 'creant l’àudio…' : `pas ${data.step}/10`;
            report(`${describe(active.part)} · ${stage}`);
          } else if (data.type === 'done') {
            clearTimeout(timer);
            active.resolve(data.blob);
            active = undefined;
            report('');
            pump();
          }
        };
      }
      clearTimeout(timer);
      timer = setTimeout(() => stop(true), 180000);
      worker.postMessage({ text: active.text });
    } catch {
      stop(true);
    }
  }

  return {
    generate(text, urgent, part) {
      return new Promise<Blob>((resolve, reject) => {
        const task = { text, part, resolve, reject };
        if (urgent) queue.unshift(task);
        else queue.push(task);
        pump();
      });
    },
    promote(text) {
      const index = queue.findIndex((task) => task.text === text);
      if (index > 0) queue.unshift(queue.splice(index, 1)[0]);
    },
    stop,
  };
}
