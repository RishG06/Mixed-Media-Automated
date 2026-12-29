import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

const CORE = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm';

export async function makeVideo(frames: string[], fps: number, ratio: number, sound?: File) {
  const ffmpeg = new FFmpeg();
  await ffmpeg.load({
    coreURL: await toBlobURL(`${CORE}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${CORE}/ffmpeg-core.wasm`, 'application/wasm'),
  });
  try {
    for (let i = 0; i < frames.length; i++) {
      await ffmpeg.writeFile(`f${String(i).padStart(4, '0')}.jpg`, await fetchFile(frames[i]));
    }
    if (sound) await ffmpeg.writeFile('sound.mp4', await fetchFile(sound));
    const even = (n: number) => 2 * Math.round(n / 2);
    const w = even(ratio >= 1 ? 1280 : 1280 * ratio);
    const h = even(w / ratio);
    const code = await ffmpeg.exec([
      '-framerate', String(fps), '-i', 'f%04d.jpg',
      ...(sound ? ['-i', 'sound.mp4', '-map', '0:v', '-map', '1:a?', '-c:a', 'aac'] : []),
      '-vf', `scale=${w}:${h}`, '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p',
      '-t', String(frames.length / fps), 'out.mp4',
    ]);
    if (code !== 0) throw new Error('the video encoder failed');
    const data = (await ffmpeg.readFile('out.mp4')) as Uint8Array;
    return URL.createObjectURL(new Blob([data as BlobPart], { type: 'video/mp4' }));
  } finally {
    ffmpeg.terminate();
  }
}
