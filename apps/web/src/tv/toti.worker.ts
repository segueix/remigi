import * as ort from 'onnxruntime-web/webgpu';
import { totiGpu } from './totiGpu';
import manifest from './totiModel.json';
import { decode, wav } from './totiAudio';

const prompt =
  "El sol començava a il·luminar les muntanyes del Montseny i des de la plaça se sentien les veus d'uns nens que jugaven. ";
let flow: ort.InferenceSession, vocos: ort.InferenceSession, ref: Float32Array;

async function read(id: keyof typeof manifest.files) {
  const blocks: Uint8Array[] = [];
  for (const [name, sha] of manifest.files[id]) {
    const url = new URL(import.meta.env.BASE_URL + 'toti-v1/' + name, self.location.origin).href;
    const resp = await fetch(url);
    if (!resp.ok) throw Error('Falta ' + name);
    const bytes = await resp.arrayBuffer();
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    if (Array.from(digest, (x) => x.toString(16).padStart(2, '0')).join('') !== sha)
      throw Error('Fitxer malmès ' + name);
    blocks.push(new Uint8Array(bytes));
    postMessage({ type: 'progress', bytes: bytes.byteLength });
  }
  const out = new Uint8Array(blocks.reduce((n, b) => n + b.length, 0));
  let p = 0;
  for (const b of blocks) {
    out.set(b, p);
    p += b.length;
  }
  return out;
}

async function init() {
  if (flow && vocos) return;
  const adapter = await totiGpu();
  if (!adapter) throw Error('Cal una GPU amb WebGPU');
  ort.env.webgpu.adapter = adapter;
  // El runtime WebGPU incorpora el seu mòdul Asyncify. Vite en resol l'URL.
  ort.env.wasm.numThreads = 1;
  const opts = { executionProviders: ['webgpu'], graphOptimizationLevel: 'basic' as const };
  ref = new Float32Array((await read('ref')).buffer);
  flow = await ort.InferenceSession.create(await read('flow'), opts);
  if (!ort.env.webgpu.device) throw Error('No s’ha iniciat WebGPU');
  vocos = await ort.InferenceSession.create(await read('vocos'), opts);
}

async function generate(text: string) {
  const { frames, times, vocab } = manifest;
  const n = frames + Math.round(((frames * text.length) / prompt.length) * 1.22) + 32;
  const ids = new Int32Array(2 * n);
  Array.from(prompt + text + '  ').forEach((ch, i) => {
    ids[i] = Math.max(1, vocab.indexOf(ch) + 1);
  });
  const cond = new Float32Array(2 * n * 100);
  cond.set(ref);
  const x = new Float32Array(n * 100);
  let seed = 75;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed + 0.5) / 4294967296;
  }
  for (let i = 0; i < x.length; i += 2) {
    const r = Math.sqrt(-2 * Math.log(random())),
      a = 2 * Math.PI * random();
    x[i] = r * Math.cos(a);
    x[i + 1] = r * Math.sin(a);
  }
  const input = {
    x: new ort.Tensor('float32', x, [1, n, 100]),
    cond: new ort.Tensor('float32', cond, [2, n, 100]),
    ids: new ort.Tensor('int32', ids, [2, n]),
  };
  for (let i = 0; i < times.length - 1; i++) {
    const step = new ort.Tensor('int64', BigInt64Array.of(BigInt(i)), [1]);
    const { velocity } = await flow.run({ ...input, step });
    const v = velocity.data as Float32Array;
    const dt = times[i + 1] - times[i];
    for (let j = 0; j < x.length; j++) x[j] += dt * v[j];
    velocity.dispose();
    step.dispose();
    postMessage({ type: 'step', step: i + 1 });
  }
  const { spec } = await vocos.run({
    mel: new ort.Tensor('float32', x.slice(frames * 100), [1, n - frames, 100]),
  });
  const audio = decode(spec.data as Float32Array);
  spec.dispose();
  return audio;
}

self.onmessage = async ({ data }) => {
  try {
    await init();
    // Cada petició és un sol fragment. La TV ja el pot reproduir mentre en fem un altre.
    const audio = await generate(data.text);
    postMessage({ type: 'done', blob: wav([audio]) });
  } catch (e) {
    postMessage({ type: 'error', error: String(e) });
  }
};
