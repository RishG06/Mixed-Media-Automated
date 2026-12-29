import { RefObject, useEffect, useRef, useState } from 'react';
import { length, Media, Project, valueAt } from './model';
import { drawClip } from './render';

// Draws the timeline at the playhead. One hidden media element per clip.
export function usePlayback(project: Project, media: Media[], canvas: RefObject<HTMLCanvasElement>) {
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const els = useRef(new Map<string, HTMLMediaElement>());
  const state = useRef({ time, playing, project, media });
  state.current = { time, playing, project, media };

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const s = state.current;
      let t = s.time;
      if (s.playing) {
        t += Math.max(0, now - last) / 1000;
        if (t >= length(s.project)) { t = length(s.project); setPlaying(false); }
        s.time = t;
        setTime(t);
      }
      last = now;

      for (const [id, el] of els.current) {
        if (!s.project.clips.some((c) => c.id === id)) { el.pause(); els.current.delete(id); }
      }
      const ctx = canvas.current?.getContext('2d');
      if (ctx) {
        const { width: W, height: H } = ctx.canvas;
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, W, H);
        // Lower tracks first, so higher tracks are drawn on top
        for (const track of [...s.project.tracks].reverse()) {
          for (const clip of s.project.clips.filter((c) => c.track === track.id)) {
            const source = s.media.find((m) => m.id === clip.media)!;
            let el = els.current.get(clip.id);
            if (!el) {
              el = document.createElement(track.kind);
              el.preload = 'auto';
              el.src = source.url;
              els.current.set(clip.id, el);
            }
            const active = t >= clip.start && t < clip.start + clip.dur;
            const want = clip.offset + Math.max(0, t - clip.start);
            el.muted = track.kind === 'video' || !!track.muted || !!clip.muted;
            el.volume = Math.max(0, Math.min(1, valueAt(clip, 'volume', want)));
            if (active && s.playing) {
              if (Math.abs(el.currentTime - want) > 0.2) el.currentTime = want;
              if (el.paused) el.play().catch(() => {});
            } else {
              if (!el.paused) el.pause();
              if (active && !el.seeking && Math.abs(el.currentTime - want) > 0.02) el.currentTime = want;
            }
            if (active && !track.hidden && el instanceof HTMLVideoElement && el.videoWidth) {
              drawClip(ctx, el, clip, want);
            }
          }
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); els.current.forEach((el) => el.pause()); };
  }, [canvas]);

  const seek = (t: number) => {
    const next = Math.max(0, Math.min(t, length(state.current.project)));
    state.current.time = next;
    setTime(next);
  };
  const toggle = () => {
    if (!playing && time >= length(project)) seek(0);
    setPlaying(!playing);
  };
  const pause = () => setPlaying(false);
  return { time, playing, seek, toggle, pause };
}
