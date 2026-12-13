// Retalla els 4 primers segons del vídeo original sense tornar a codificar.
// Es conserva només el preroll imprescindible del còdec, fora de la línia de
// temps reproduïble. No cal instal·lar FFmpeg ni descarregar res.
import { readFileSync, writeFileSync } from 'node:fs';
const source = new URL('./media/remicrack-apren-original.mp4', import.meta.url);
const target = new URL('../apps/web/public/remicrack/apren-v2.mp4', import.meta.url);
const a = readFileSync(source);
const U = p => a.readUInt32BE(p);
const expect = (ok, message) => { if (!ok) throw new Error(message); };
const containers = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts']);
function boxes(start, end) {
  const out = [];
  for (let p = start; p < end;) {
    const n = U(p), t = a.toString('ascii', p + 4, p + 8);
    expect(n >= 8 && p + n <= end, 'Caixa MP4 no admesa: ' + t);
    out.push({ t, p, n, c: containers.has(t) ? boxes(p + 8, p + n) : undefined });
    p += n;
  }
  return out;
}
const find = (x, t) => x.c.find(y => y.t === t);
const top = boxes(0, a.length);
const moov = top.find(x => x.t === 'moov'), mdat = top.find(x => x.t === 'mdat');
const tracks = moov.c.filter(x => x.t === 'trak');
const raw = x => Buffer.from(a.subarray(x.p, x.p + x.n));
function nums(ns) {
  const b = Buffer.alloc(ns.length * 4);
  ns.forEach((n, i) => b.writeUInt32BE(n, i * 4));
  return b;
}
function box(t, ...parts) {
  const p = Buffer.concat(parts);
  return Buffer.concat([nums([8 + p.length]), Buffer.from(t), p]);
}
const full = (t, ns) => box(t, nums([0, ...ns]));
function patch(x, changes) {
  const b = raw(x);
  for (const [off, val] of changes) b.writeUInt32BE(val, off);
  return b;
}
expect(tracks.length === 2 && U(find(moov, 'mvhd').p + 20) === 1000, 'Format del vídeo original inesperat');
const data = [];
const infos = tracks.map(tr => {
  const md = find(tr, 'mdia'), st = find(find(md, 'minf'), 'stbl');
  const sz = find(st, 'stsz'), sc = find(st, 'stsc'), co = find(st, 'stco');
  const ts = find(st, 'stts'), el = find(find(tr, 'edts'), 'elst'), mh = find(md, 'mdhd');
  const count = U(sz.p + 16), delta = U(ts.p + 20), scale = U(mh.p + 20);
  const oldStart = U(el.p + 20), oldDur = U(el.p + 16);
  expect(U(ts.p + 12) === 1 && U(sz.p + 12) === 0 && U(el.p + 12) === 1 && U(ts.p + 16) === count && oldDur === 60000, 'Taules de mostres inesperades');
  const sizes = Array.from({ length: count }, (_, i) => U(sz.p + 20 + i * 4));
  const chunks = Array.from({ length: U(co.p + 12) }, (_, i) => U(co.p + 16 + i * 4));
  const entries = Array.from({ length: U(sc.p + 12) }, (_, i) => [U(sc.p + 16 + i * 12), U(sc.p + 20 + i * 12), U(sc.p + 24 + i * 12)]);
  const offsets = [];
  let idx = 0, k = 0;
  for (let i = 0; i < chunks.length; i++) {
    while (k + 1 < entries.length && entries[k + 1][0] <= i + 1) k++;
    expect(entries[k][2] === 1, 'Descripció de mostra inesperada');
    let p = chunks[i];
    for (let z = 0; z < entries[k][1]; z++) { offsets.push(p); p += sizes[idx++]; }
  }
  expect(idx === count, 'Nombre de mostres incorrecte');
  const cut = oldStart + 4 * scale;
  const ss = find(st, 'stss');
  const sync = ss ? Array.from({ length: U(ss.p + 12) }, (_, i) => U(ss.p + 16 + 4 * i)) : [];
  // Vídeo: fotograma clau anterior. Àudio AAC: una mostra de preroll.
  const drop = ss ? sync.filter(n => (n - 1) * delta <= cut).at(-1) - 1 : Math.max(0, Math.floor(cut / delta) - 1);
  const left = count - drop, newStart = cut - drop * delta;
  expect(Number.isInteger(drop) && drop >= 0 && left > 0, 'Punt de retall incorrecte');
  const ct = find(st, 'ctts'), cts = [];
  if (ct) {
    for (let i = 0; i < U(ct.p + 12); i++) {
      const n = U(ct.p + 16 + i * 8), off = U(ct.p + 20 + i * 8);
      for (let z = 0; z < n; z++) cts.push(off);
    }
    expect(cts.length === count, 'Temps de composició incorrectes');
  }
  const kept = sizes.slice(drop);
  for (let i = 0; i < left; i++) {
    const p = offsets[i + drop], n = kept[i];
    expect(p >= mdat.p + 8 && p + n <= mdat.p + mdat.n, 'Mostra fora del fitxer');
    data.push({ ti: tracks.indexOf(tr), i, p, n });
  }
  return { tr, delta, left, newStart, kept, cts: cts.slice(drop), sync: sync.filter(n => n > drop).map(n => n - drop), offsets: new Array(left).fill(0) };
});
function makeMoov() {
  function make(x, info) {
    if (x.t === 'trak') info = infos.find(y => y.tr === x);
    if (x.t === 'mvhd') return patch(x, [[24, 56000]]);
    if (x.t === 'tkhd') return patch(x, [[28, 56000]]);
    if (x.t === 'elst') return patch(x, [[16, 56000], [20, info.newStart]]);
    if (x.t === 'mdhd') return patch(x, [[24, info.left * info.delta]]);
    if (x.t === 'stts') return full('stts', [1, info.left, info.delta]);
    if (x.t === 'stss') return full('stss', [info.sync.length, ...info.sync]);
    if (x.t === 'ctts') {
      const runs = [];
      for (const n of info.cts) {
        if (runs.length && runs.at(-1)[1] === n) runs.at(-1)[0]++;
        else runs.push([1, n]);
      }
      return full('ctts', [runs.length, ...runs.flat()]);
    }
    if (x.t === 'stsc') return full('stsc', [1, 1, 1, 1]);
    if (x.t === 'stsz') return full('stsz', [0, info.left, ...info.kept]);
    if (x.t === 'stco') return full('stco', [info.left, ...info.offsets]);
    if (x.t === 'sbgp') {
      expect(U(x.p + 16) === 1, 'Grup de mostres inesperat');
      return patch(x, [[20, info.left]]);
    }
    return x.c ? box(x.t, ...x.c.map(y => make(y, info))) : raw(x);
  }
  return make(moov);
}
const ftyp = raw(top[0]), initial = makeMoov();
let pos = ftyp.length + initial.length + 8;
data.sort((a, b) => a.p - b.p);
for (const d of data) { infos[d.ti].offsets[d.i] = pos; pos += d.n; }
const header = makeMoov();
expect(header.length === initial.length, 'Mida de capçalera incorrecta');
const media = Buffer.concat(data.map(d => a.subarray(d.p, d.p + d.n)));
const result = Buffer.concat([ftyp, header, box('mdat', media)]);
expect(result.length === pos, 'Mida final incorrecta');
writeFileSync(target, result);
console.log('RemiCrack: vídeo de 56 segons preparat.');
