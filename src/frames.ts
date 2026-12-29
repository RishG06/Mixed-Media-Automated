const wait = (el: HTMLVideoElement, name: string) =>
  new Promise<void>((resolve, reject) => {
    el.addEventListener(name, () => resolve(), { once: true });
    el.addEventListener('error', () => reject(new Error('This video could not be read. Export it as an H.264 MP4 and try again.')), { once: true });
  });

export async function extractFrames(file: File, fps: number, ratio: number, stopped: () => boolean) {
  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  try {
    video.muted = true;
    video.preload = 'auto';
    const loaded = wait(video, 'loadeddata');
    video.src = url;
    await loaded;

    // Centre crop to the chosen shape
    const sw = Math.min(video.videoWidth, video.videoHeight * ratio);
    const sh = sw / ratio;
    const sx = (video.videoWidth - sw) / 2;
    const sy = (video.videoHeight - sh) / 2;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(ratio >= 1 ? 1000 : 1000 * ratio);
    canvas.height = Math.round(canvas.width / ratio);
    const ctx = canvas.getContext('2d')!;

    const count = Math.max(1, Math.floor(video.duration * fps));
    const frames: string[] = [];
    for (let i = 0; i < count && !stopped(); i++) {
      const seeked = wait(video, 'seeked');
      video.currentTime = (i + 0.5) / fps;
      await seeked;
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      frames.push(canvas.toDataURL('image/jpeg', 0.92));
    }
    return frames;
  } finally {
    URL.revokeObjectURL(url);
  }
}
