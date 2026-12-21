const units = [
  'zero',
  'un',
  'dos',
  'tres',
  'quatre',
  'cinc',
  'sis',
  'set',
  'vuit',
  'nou',
  'deu',
  'onze',
  'dotze',
  'tretze',
  'catorze',
  'quinze',
  'setze',
  'disset',
  'divuit',
  'dinou',
];
const tens = ['', '', 'vint', 'trenta', 'quaranta', 'cinquanta', 'seixanta', 'setanta', 'vuitanta', 'noranta'];

function numberWord(n: number): string {
  if (n < 20) return units[n];
  if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? (n < 30 ? '-i-' : '-') + units[n % 10] : '');
  if (n < 1000)
    return (n < 200 ? 'cent' : units[Math.floor(n / 100)] + '-cents') + (n % 100 ? ' ' + numberWord(n % 100) : '');
  if (n < 1000000)
    return (
      (n < 2000 ? 'mil' : numberWord(Math.floor(n / 1000)) + ' mil') + (n % 1000 ? ' ' + numberWord(n % 1000) : '')
    );
  return String(n)
    .split('')
    .map((d) => units[Number(d)])
    .join(' ');
}

/** Divideix els comentaris llargs per pauses i manté el punt volat. */
export function chunks(text: string): string[] {
  const clean = text
    .normalize('NFC')
    .replace(/[’‘]/g, "'")
    .replace(/#(?=\d)/g, 'número ')
    .replace(/\s*%/g, ' per cent')
    .replace(/\s+·\s+/g, ', ')
    .replace(/\d{1,9}/g, (d) => numberWord(Number(d)))
    .replace(/[;:]/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
  const lines: string[] = [];
  // Amb 52 caràcters, la matriu d'atenció de 24 caps queda per sota de 128 MiB.
  const limit = 52;
  let rest = clean;
  while (rest.length > limit) {
    const start = rest.slice(0, limit);
    const stop = Math.max(...['. ', '! ', '? ', ', '].map((mark) => start.lastIndexOf(mark)));
    const space = start.lastIndexOf(' ');
    const at = stop > 20 ? stop + 1 : space > 0 ? space : limit;
    lines.push(rest.slice(0, at));
    rest = rest.slice(at).trimStart();
  }
  if (rest) lines.push(rest);
  return lines;
}

/** ISTFT de Vocos. Espectres de 513 bins, finestra Hann periòdica i salt de 256. */
export function decode(spec: Float32Array): Float32Array {
  const n = 1024,
    frames = spec.length / 1026;
  if (!Number.isInteger(frames) || frames < 2) throw Error('Espectre invàlid');
  const real = new Float64Array(n),
    imag = new Float64Array(n);
  const window = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  const out = new Float32Array((frames - 1) * 256 + n),
    norm = new Float32Array(out.length);
  for (let f = 0; f < frames; f++) {
    for (let i = 0; i <= 512; i++) {
      const index = f * 1026 + i;
      const a = Math.min(100, Math.exp(spec[index])),
        phase = spec[index + 513];
      real[i] = a * Math.cos(phase);
      imag[i] = a * Math.sin(phase);
      if (i && i < 512) {
        real[n - i] = real[i];
        imag[n - i] = -imag[i];
      }
    }
    for (let i = 1, j = 0; i < n; i++) {
      let k = n >> 1;
      while (j & k) {
        j ^= k;
        k >>= 1;
      }
      j ^= k;
      if (i < j) {
        [real[i], real[j]] = [real[j], real[i]];
        [imag[i], imag[j]] = [imag[j], imag[i]];
      }
    }
    for (let size = 2; size <= n; size *= 2) {
      const stepR = Math.cos((2 * Math.PI) / size),
        stepI = Math.sin((2 * Math.PI) / size);
      for (let pos = 0; pos < n; pos += size) {
        let wr = 1,
          wi = 0;
        for (let i = pos; i < pos + size / 2; i++) {
          const j = i + size / 2,
            r = real[j] * wr - imag[j] * wi,
            s = real[j] * wi + imag[j] * wr;
          real[j] = real[i] - r;
          imag[j] = imag[i] - s;
          real[i] += r;
          imag[i] += s;
          const prev = wr;
          wr = wr * stepR - wi * stepI;
          wi = prev * stepI + wi * stepR;
        }
      }
    }
    for (let i = 0; i < n; i++) {
      out[f * 256 + i] += (window[i] * real[i]) / n;
      norm[f * 256 + i] += window[i] ** 2;
    }
  }
  let peak = 0;
  for (let i = 512; i < out.length - 512; i++) {
    out[i] /= norm[i];
    peak = Math.max(peak, Math.abs(out[i]));
  }
  if (!Number.isFinite(peak) || peak < 0.001) throw Error('Àudio invàlid');
  return out.slice(512, -512).map((v) => (v * 0.86) / peak);
}

export function wav(clips: Float32Array[]): Blob {
  const samples = clips.reduce((n, c) => n + c.length + 4800, 0);
  const buf = new ArrayBuffer(44 + 2 * samples),
    v = new DataView(buf);
  const label = (offset: number, s: string) =>
    new Uint8Array(buf, offset, s.length).set(new TextEncoder().encode(s));
  label(0, 'RIFF');
  v.setUint32(4, buf.byteLength - 8, true);
  label(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 24000, true);
  v.setUint32(28, 48000, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  label(36, 'data');
  v.setUint32(40, 2 * samples, true);
  let p = 44;
  for (const clip of clips) {
    for (const f of clip) {
      v.setInt16(p, Math.round(32767 * f), true);
      p += 2;
    }
    p += 9600;
  }
  return new Blob([buf], { type: 'audio/wav' });
}
