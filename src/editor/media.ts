import { Media, uid } from './model';

const once = (el: HTMLMediaElement, event: string) =>
  new Promise<void>((resolve, reject) => {
    el.addEventListener(event, () => resolve(), { once: true });
    el.addEventListener('error', () => reject(new Error('This file format cannot be played here.')), { once: true });
  });

export async function importFile(file: File): Promise<Media> {
  const kind = file.type.startsWith('audio') ? 'audio' : 'video';
  const url = URL.createObjectURL(file);
  const el = document.createElement(kind);
  el.preload = 'auto';
  el.muted = true;
  const ready = once(el, 'loadeddata');
  el.src = url;
  await ready;
  const thumbs: string[] = [];
  if (el instanceof HTMLVideoElement) {
    const canvas = document.createElement('canvas');
    canvas.height = 54;
    canvas.width = Math.round((54 * el.videoWidth) / el.videoHeight) || 96;
    for (let i = 0; i < 8; i++) {
      const seeked = once(el, 'seeked');
      el.currentTime = ((i + 0.5) / 8) * el.duration;
      await seeked;
      canvas.getContext('2d')!.drawImage(el, 0, 0, canvas.width, canvas.height);
      thumbs.push(canvas.toDataURL('image/jpeg', 0.7));
    }
  }
  // Decode once: used for the waveform and the export mix. No audio stream means decoding fails.
  let audio: AudioBuffer | undefined;
  try { audio = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await file.arrayBuffer()); } catch { audio = undefined; }
  const peaks: number[] = [];
  if (audio) {
    const data = audio.getChannelData(0), size = Math.ceil(audio.sampleRate / 100);
    for (let i = 0; i < data.length; i += size) {
      let max = 0;
      for (let j = i; j < Math.min(i + size, data.length); j++) max = Math.max(max, Math.abs(data[j]));
      peaks.push(max);
    }
  }
  return { id: uid(), name: file.name, kind, url, duration: el.duration, thumbs, audio, peaks };
}
