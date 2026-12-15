// Retalla fins a la cortina i actualitza el cartell, els subtítols i la locució finals.
import { spawnSync } from 'node:child_process';
import { existsSync, statSync, renameSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('./media/remicrack-apren-original.mp4', import.meta.url));
// Els darrers 4,5 s amb la veu de l’Èlia i el piano, preparats sense connexió durant la compilació.
const ending = fileURLToPath(new URL('./media/remicrack-final.flac', import.meta.url));
const target = fileURLToPath(new URL('../apps/web/public/remicrack/apren-v5.mp4', import.meta.url));
const tmp = target + '.tmp.mp4';
const script = fileURLToPath(import.meta.url);
if (existsSync(target) && statSync(target).size > 0 &&
    statSync(target).mtimeMs >= Math.max(statSync(source).mtimeMs, statSync(ending).mtimeMs, statSync(script).mtimeMs)) {
  console.log('RemiCrack: el vídeo ja està preparat.');
  process.exit(0);
}
// Referència de la part superior de la cortina tancada: mostra de 16×12
// píxels de la gravació de pantalla, sense controls ni subtítols.
// La pantalla mostrava el joc a 1,308 s i la cortina a 1,876 s.
// Compareu amb l'original per no confondre el retard del reproductor amb el vídeo.
const reference = Uint8Array.from([156,170,74,48,113,166,149,110,133,151,166,115,48,73,170,156,247,208,107,29,178,247,246,168,248,248,213,172,29,105,247,247,196,243,120,29,189,237,186,197,243,210,241,191,29,118,242,182,179,238,131,29,200,232,157,194,239,171,219,201,29,131,238,173,204,234,143,29,210,227,206,190,235,217,232,212,29,142,233,219,205,201,130,46,181,202,205,172,213,207,202,181,47,130,201,205,99,99,99,98,97,98,96,83,98,99,98,98,98,97,98,97,53,58,55,51,52,49,52,44,56,55,54,58,52,52,50,48,54,53,52,51,47,50,74,64,90,89,73,65,52,48,48,47,50,53,51,94,212,152,231,189,226,196,194,227,66,46,45,46,66,110,116,150,216,209,220,215,224,211,220,223,187,192,197,96,156,245,244,239,214,210,209,209,205,208,207,198,231,229,229,132]);
const probe = spawnSync(process.env.FFMPEG || 'ffmpeg', [
  '-hide_banner', '-loglevel', 'info', '-i', source, '-t', '6.2',
  '-an', '-vf', 'crop=iw*0.7775:ih*0.3012:iw*0.1113:ih*0.0761,scale=16:12:flags=area,format=gray,showinfo',
  '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'gray', 'pipe:1',
], { maxBuffer: 8 * 1024 * 1024 });
if (probe.error || probe.status !== 0) {
  throw new Error('No s’ha pogut localitzar el fotograma de les cortines.', { cause: probe.error });
}
const times = [...probe.stderr.toString().matchAll(/\bn:\s*\d+\s+pts:\s*-?\d+\s+pts_time:\s*([\d.eE+-]+)/g)].map(m => Number(m[1]));
const scores = Array.from({ length: Math.floor(probe.stdout.length / reference.length) }, (_, i) => {
  let total = 0;
  for (let j = 0; j < reference.length; j++) total += Math.abs(probe.stdout[i * reference.length + j] - reference[j]);
  return total / reference.length;
});
// La primera imatge de la cortina coincideix amb la referència, mentre
// que el tauler anterior en queda molt lluny. Exigim continuïtat en el
// fotograma següent per no confondre un sol artefacte amb el canvi d'escena.
const frame = scores.findIndex((score, i) => times[i] >= 4.5 && times[i] <= 5.6 &&
  score < 38 && scores[i + 1] < 38);
if (frame < 0 || !Number.isFinite(times[frame])) {
  throw new Error('No s’ha identificat amb prou confiança el primer fotograma de la cortina: ' +
    scores.map((s, i) => ({ t: times[i], s: Math.round(s) })).filter(x => x.t >= 4.5 && x.t <= 5.6).map(x => x.t + ':' + x.s).join(', '));
}
const cut = times[frame];
console.log('RemiCrack: primer fotograma de la cortina a ' + cut.toFixed(3) + ' s (retall addicional ' + Math.round((cut - 4.5) * 1000) + ' ms).');
const duration = 60 - cut;
// El cartell comença al fotograma 1334 de l’original a 24 fps, abans que el subtítol.
const card = "enable='gte(n," + (1334 - frame) + ")'";
const enable = "enable='gte(t," + (55.8 - cut).toFixed(6) + ")'";
const url = 'remigi.cat/remicrack';
const font = process.env.REMICRACK_FONT ||
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
const face = existsSync(font) ? 'fontfile=' + font.replaceAll('\\', '/').replaceAll(':', '\\\\:') : "font='DejaVu Sans'";
const draw = (text, y, size = 61, when = enable) => [
  'drawtext=' + face, 'text=' + text, 'fontsize=h*' + size + '/1920',
  'fontcolor=white', 'x=(w-text_w)/2', 'y=h*' + y + '/1920-text_h/2', when,
].join(':');
const filters = [
  'drawbox=x=iw/15:y=ih*0.62:w=iw*13/15:h=ih*0.072:color=0x0c2434:t=fill:' + card,
  draw(url, 1260, 60, card),
  'drawbox=x=0:y=ih*0.875:w=iw:h=ih*0.10:color=0x0c2434:t=fill:' + enable,
  draw('RemiCrack. Juga-hi ara', 1732),
  draw('a ' + url, 1809),
].join(',');
// La nova mescla arrenca a 55,5 s. Enllacem els primers 100 ms de piano.
const audio = '[0:a]atrim=end=' + (55.6 - cut).toFixed(6) +
  ',asetpts=PTS-STARTPTS[inici];[inici][1:a]acrossfade=d=0.1[so]';
const ff = spawnSync(process.env.FFMPEG || 'ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-y', '-ss', String(cut),
  '-i', source, '-i', ending, '-t', String(duration),
  '-filter_complex', audio, '-map', '0:v:0', '-map', '[so]',
  '-vf', filters, '-filter_threads', '2', '-c:v', 'libx264', '-preset', 'slow',
  '-crf', '26', '-threads', '4', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', tmp,
], { stdio: 'inherit' });
if (ff.error || ff.status !== 0) {
  rmSync(tmp, { force: true });
  throw new Error('No s’ha pogut preparar el vídeo. Cal FFmpeg amb drawtext i libx264.', { cause: ff.error });
}
renameSync(tmp, target);
console.log('RemiCrack: vídeo de ' + duration.toFixed(3) + ' segons preparat.');
