import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { Clip, FPS, Media, Project, valueAt } from './model';

// Shared by the preview and the export, so both look the same
export function drawClip(ctx: CanvasRenderingContext2D, el: HTMLVideoElement, c: Clip, s: number) {
  const { width: W, height: H } = ctx.canvas;
  const k = Math.min(W / el.videoWidth, H / el.videoHeight);
  const w = (el.videoWidth * k * valueAt(c, 'sx', s)) / 100;
  const h = (el.videoHeight * k * valueAt(c, 'sy', s)) / 100;
  ctx.save();
  ctx.translate(W / 2 + valueAt(c, 'x', s), H / 2 + valueAt(c, 'y', s));
  ctx.rotate((c.rotation * Math.PI) / 180);
  ctx.drawImage(el, -w / 2, -h / 2, w, h);
  ctx.restore();
}

const event = (el: HTMLMediaElement, name: string) => new Promise<void>((resolve, reject) => {
  el.addEventListener(name, () => resolve(), { once: true });
  el.addEventListener('error', () => reject(new Error('Could not read a source video.')), { once: true });
});

// Only clips you can see or hear count towards the export: empty space at the ends is skipped
export function exportRange(p: Project): [number, number] {
  const used = p.clips.filter((c) => {
    const track = p.tracks.find((t) => t.id === c.track)!;
    return track.kind === 'video' ? !track.hidden : !track.muted && !c.muted;
  });
  return used.length ? [Math.min(...used.map((c) => c.start)), Math.max(...used.map((c) => c.start + c.dur))] : [0, 0];
}

async function mix(p: Project, media: Media[], from: number, seconds: number) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * 48000), 48000);
  let used = false;
  for (const c of p.clips) {
    const track = p.tracks.find((t) => t.id === c.track)!;
    const buffer = media.find((m) => m.id === c.media)!.audio;
    if (track.kind !== 'audio' || track.muted || c.muted || !buffer) continue;
    const node = ctx.createBufferSource(), gain = ctx.createGain();
    node.buffer = buffer;
    // Volume keyframes become straight ramps, matching the preview
    const begin = c.start - from, last = c.offset + c.dur;
    gain.gain.setValueAtTime(valueAt(c, 'volume', c.offset), begin);
    for (const k of c.keys.volume ?? []) if (k.t > c.offset && k.t < last) gain.gain.linearRampToValueAtTime(k.v, begin + k.t - c.offset);
    gain.gain.linearRampToValueAtTime(valueAt(c, 'volume', last), begin + c.dur);
    node.connect(gain).connect(ctx.destination);
    node.start(c.start - from, c.offset, c.dur);
    used = true;
  }
  return used ? ctx.startRendering() : null;
}

export async function exportVideo(p: Project, media: Media[], [width, height]: [number, number], signal: AbortSignal, report: (status: string, percent: number) => void) {
  if (!('VideoEncoder' in window)) throw new Error('This browser cannot encode video. Use a current Chrome or Edge.');
  const [from, to] = exportRange(p);
  const seconds = to - from;
  if (seconds <= 0) throw new Error('Nothing visible or audible to export.');
  report('Mixing audio', 0);
  const sound = await mix(p, media, from, seconds);
  let codec = 'mp4a.40.2';
  if (sound && !(await AudioEncoder.isConfigSupported({ codec, sampleRate: 48000, numberOfChannels: 2 })).supported) codec = 'opus';

  const muxer = new Muxer({
    target: new ArrayBufferTarget(), fastStart: 'in-memory',
    video: { codec: 'avc', width, height, frameRate: FPS },
    ...(sound && { audio: { codec: codec === 'opus' ? ('opus' as const) : ('aac' as const), sampleRate: 48000, numberOfChannels: 2 } }),
  });
  let failure: Error | undefined;
  const video = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => (failure = e) });
  video.configure({ codec: 'avc1.4d0028', width, height, bitrate: 8_000_000, framerate: FPS });
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const ctx = canvas.getContext('2d')!;
  const els = new Map<string, HTMLVideoElement>();
  const check = () => { if (signal.aborted) throw new Error('Export cancelled.'); if (failure) throw failure; };

  const frames = Math.ceil(seconds * FPS - 1e-6);
  for (let i = 0; i < frames; i++) {
    check();
    const t = from + i / FPS;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, height);
    for (const track of [...p.tracks].reverse()) {
      if (track.kind !== 'video' || track.hidden) continue;
      for (const c of p.clips.filter((x) => x.track === track.id && t >= x.start && t < x.start + x.dur)) {
        let el = els.get(c.id);
        if (!el) {
          el = document.createElement('video');
          el.muted = true;
          el.preload = 'auto';
          const ready = event(el, 'loadeddata');
          el.src = media.find((m) => m.id === c.media)!.url;
          await ready;
          els.set(c.id, el);
        }
        const s = c.offset + t - c.start;
        if (Math.abs(el.currentTime - s) > 0.001) {
          const seeked = event(el, 'seeked');
          el.currentTime = s;
          await seeked;
        }
        drawClip(ctx, el, c, s);
      }
    }
    const frame = new VideoFrame(canvas, { timestamp: Math.round((i / FPS) * 1e6), duration: Math.round(1e6 / FPS) });
    video.encode(frame, { keyFrame: i % (FPS * 2) === 0 });
    frame.close();
    while (video.encodeQueueSize > 4 && !failure) await new Promise((r) => setTimeout(r, 5));
    report(`Rendering frame ${i + 1} of ${frames}`, Math.floor(((i + 1) / frames) * 90));
  }
  await video.flush();

  if (sound) {
    report('Encoding audio', 92);
    const audio = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: (e) => (failure = e) });
    audio.configure({ codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 192_000 });
    for (let from = 0; from < sound.length; from += 4800) {
      check();
      const n = Math.min(4800, sound.length - from);
      const data = new Float32Array(n * 2);
      data.set(sound.getChannelData(0).subarray(from, from + n));
      data.set(sound.getChannelData(1).subarray(from, from + n), n);
      const chunk = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((from / 48000) * 1e6), data });
      audio.encode(chunk);
      chunk.close();
    }
    await audio.flush();
  }
  check();
  muxer.finalize();
  report('Done', 100);
  return new Blob([muxer.target.buffer], { type: 'video/mp4' });
}
