// Parteix del vídeo original de 60 s. Retalla 4,5 s i corregeix només
// el subtítol incrustat final; la locució i la música no es modifiquen.
import { spawnSync } from 'node:child_process';
import { existsSync, statSync, renameSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('./media/remicrack-apren-original.mp4', import.meta.url));
const target = fileURLToPath(new URL('../apps/web/public/remicrack/apren-v3.mp4', import.meta.url));
const tmp = target + '.tmp.mp4';
const script = fileURLToPath(import.meta.url);
if (existsSync(target) && statSync(target).size > 0 &&
    statSync(target).mtimeMs >= Math.max(statSync(source).mtimeMs, statSync(script).mtimeMs)) {
  console.log('RemiCrack: el vídeo ja està preparat.');
  process.exit(0);
}
const cut = 4.5;
const duration = 60 - cut;
// El guió original situa l'última frase a 55,8 s i el dibuix original
// a 1732 i 1809 px sobre un fotograma de referència de 1920 px d'alçada.
const enable = "enable='gte(t,51.3)'";
const font = process.env.REMICRACK_FONT ||
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
const face = existsSync(font) ? 'fontfile=' + font.replaceAll('\\', '/').replaceAll(':', '\\\\:') : "font='DejaVu Sans'";
const draw = (text, y) => [
  'drawtext=' + face, 'text=' + text, 'fontsize=h*61/1920',
  'fontcolor=white', 'x=(w-text_w)/2', 'y=h*' + y + '/1920-text_h/2', enable,
].join(':');
const filters = [
  'drawbox=x=0:y=ih*0.875:w=iw:h=ih*0.10:color=0x0c2434:t=fill:' + enable,
  draw('RemiCrack. Juga-hi ara', 1732),
  draw('a eltauler.cat!', 1809),
].join(',');
const ff = spawnSync(process.env.FFMPEG || 'ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-y', '-ss', String(cut),
  '-i', source, '-t', String(duration), '-map', '0:v:0', '-map', '0:a:0',
  '-vf', filters, '-filter_threads', '2', '-c:v', 'libx264', '-preset', 'veryfast',
  '-crf', '17', '-threads', '4', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', tmp,
], { stdio: 'inherit' });
if (ff.error || ff.status !== 0) {
  rmSync(tmp, { force: true });
  throw new Error('No s’ha pogut preparar el vídeo. Cal FFmpeg amb drawtext i libx264.', { cause: ff.error });
}
renameSync(tmp, target);
console.log('RemiCrack: vídeo de 55,5 segons preparat.');
