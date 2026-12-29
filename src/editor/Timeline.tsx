import { PointerEvent as ReactPointerEvent, useState } from 'react';
import { Eye, EyeOff, Link, Lock, LockOpen, Volume2, VolumeX, X } from 'lucide-react';
import { Clip, fits, group, isLocked, length, Media, MIN, place, Project, split, timecode, Track, valueAt } from './model';

function Wave({ clip, source }: { clip: Clip; source: Media }) {
  const part = source.peaks.slice(Math.floor(clip.offset * 100), Math.ceil((clip.offset + clip.dur) * 100));
  const size = Math.max(1, Math.ceil(part.length / 600));
  const bars = Array.from({ length: Math.ceil(part.length / size) }, (_, i) => Math.max(0.02, ...part.slice(i * size, (i + 1) * size)) * valueAt(clip, 'volume', clip.offset + ((i + 0.5) * size) / 100));
  return (
    <svg className="wave" viewBox={`0 -1 ${bars.length || 1} 2`} preserveAspectRatio="none">
      <path d={bars.map((v, i) => `M${i + 0.5} ${-v}V${v}`).join('')} />
    </svg>
  );
}

interface Props {
  project: Project; media: Media[]; time: number; scale: number; snap: boolean; blade: boolean; selected: string[];
  seek: (t: number) => void; select: (ids: string[]) => void;
  commit: (p: Project) => void; checkpoint: () => void; preview: (p: Project) => void;
}

export default function Timeline({ project, media, time, scale, snap, blade, selected, seek, select, commit, checkpoint, preview }: Props) {
  const width = Math.max(900, (length(project) + 10) * scale);
  const step = scale > 60 ? 1 : scale > 25 ? 5 : 10;

  const [box, setBox] = useState<{ left: number; top: number; width: number; height: number }>();
  const together = (ids: string[]) => project.clips.filter((c) => ids.includes(c.id)).flatMap((c) => group(project, c));

  const follow = (move: (e: PointerEvent) => void, done?: () => void) => {
    const up = () => { done?.(); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  };

  const snapped = (t: number, clip: Clip) => {
    if (!snap) return t;
    const own = [...group(project, clip), ...together(selected)];
    const points = [0, time, ...project.clips.filter((c) => !own.includes(c)).flatMap((c) => [c.start, c.start + c.dur])];
    return points.find((p) => Math.abs(p - t) * scale < 8) ?? t;
  };

  function grab(e: ReactPointerEvent, clip: Clip, track: Track, edge: 'move' | 'left' | 'right') {
    e.stopPropagation();
    e.preventDefault();
    // Dragging a clip that is already selected moves the whole selection
    const many = edge === 'move' && !blade && together(selected).includes(clip);
    const own = many ? [...new Set(together(selected))] : group(project, clip);
    if (isLocked(project, own)) return;
    if (!many) select([clip.id]);
    if (blade) {
      const box = (e.currentTarget as HTMLElement).closest('.lane')!.getBoundingClientRect();
      commit(split(project, own.map((c) => c.id), (e.clientX - box.left) / scale));
      return;
    }
    const x = e.clientX;
    const source = media.find((m) => m.id === clip.media)!;
    let saved = false;
    follow((ev) => {
      const d = (ev.clientX - x) / scale;
      let change: (c: Clip) => Clip;
      if (edge === 'move') {
        let start = snapped(clip.start + d, clip);
        if (start === clip.start + d) start = snapped(start + clip.dur, clip) - clip.dur;
        const delta = Math.max(start - clip.start, ...own.map((c) => -c.start));
        const id = document.elementsFromPoint(ev.clientX, ev.clientY).find((el) => el.classList.contains('lane'))?.getAttribute('data-track');
        const target = project.tracks.find((t) => t.id === id);
        const to = target && target.kind === track.kind && !target.locked ? target.id : track.id;
        change = (c) => ({ ...c, start: c.start + delta, track: c.id === clip.id ? to : c.track });
      } else if (edge === 'left') {
        const delta = Math.max(...own.flatMap((c) => [-c.offset, -c.start]), Math.min(...own.map((c) => c.dur - MIN), snapped(clip.start + d, clip) - clip.start));
        change = (c) => ({ ...c, start: c.start + delta, offset: c.offset + delta, dur: c.dur - delta });
      } else {
        const want = snapped(clip.start + clip.dur + d, clip) - clip.start - clip.dur;
        const delta = Math.max(...own.map((c) => MIN - c.dur), Math.min(...own.map((c) => source.duration - c.offset - c.dur), want));
        change = (c) => ({ ...c, dur: c.dur + delta });
      }
      const next = { ...project, clips: project.clips.map((c) => (own.includes(c) ? change(c) : c)) };
      if (!next.clips.filter((c) => own.some((o) => o.id === c.id)).every((c) => fits(next, c))) return;
      if (!saved) { checkpoint(); saved = true; }
      preview(next);
    });
  }

  // Drag across empty timeline space to select every clip the box touches
  function marquee(e: ReactPointerEvent) {
    select([]);
    if (blade || e.button !== 0) return;
    e.preventDefault();
    const x = e.clientX, y = e.clientY;
    const clips = Array.from(e.currentTarget.parentElement!.querySelectorAll<HTMLElement>('.clip'));
    follow((ev) => {
      const left = Math.min(x, ev.clientX), top = Math.min(y, ev.clientY);
      const width = Math.abs(ev.clientX - x), height = Math.abs(ev.clientY - y);
      setBox({ left, top, width, height });
      select(clips.filter((el) => {
        const r = el.getBoundingClientRect();
        const c = project.clips.find((o) => o.id === el.dataset.id)!;
        return r.left < left + width && r.right > left && r.top < top + height && r.bottom > top && !isLocked(project, [c]);
      }).map((el) => el.dataset.id!));
    }, () => setBox(undefined));
  }

  function scrub(e: ReactPointerEvent) {
    const left = e.currentTarget.getBoundingClientRect().left;
    seek((e.clientX - left) / scale);
    follow((ev) => seek((ev.clientX - left) / scale));
  }

  function drop(id: string, track: Track, x: number) {
    const source = media.find((m) => m.id === id);
    if (!source || source.kind !== track.kind || track.locked) return;
    const at = Math.max(0, x / scale);
    const points = [0, time, ...project.clips.flatMap((c) => [c.start, c.start + c.dur])];
    const next = place(project, source, track.id, (snap && points.find((p) => Math.abs(p - at) * scale < 8)) || at);
    commit(next.project);
    select([next.id]);
  }

  const flag = (track: Track, key: 'hidden' | 'muted' | 'locked', label: string, Off: typeof Eye, On: typeof Eye) => (
    <button className="mini" aria-pressed={!!track[key]} title={label} aria-label={label}
      onClick={() => commit({ ...project, tracks: project.tracks.map((t) => (t.id === track.id ? { ...t, [key]: !t[key] } : t)) })}>{track[key] ? <On size={14} /> : <Off size={14} />}</button>
  );
  const lit = together(selected);

  return (
    <div className="timeline">
      <div className="heads">
        <div className="ruler" />
        {project.tracks.map((track) => (
          <div className={`head ${track.kind}`} key={track.id}>
            <strong>{track.name}</strong>
            {track.kind === 'video' && flag(track, 'hidden', 'Show or hide track', Eye, EyeOff)}
            {track.kind === 'audio' && flag(track, 'muted', 'Mute or unmute track', Volume2, VolumeX)}
            {flag(track, 'locked', 'Lock or unlock track', LockOpen, Lock)}
            <button className="mini" aria-label={`Remove track ${track.name}`} title="Remove empty track"
              disabled={project.clips.some((c) => c.track === track.id)}
              onClick={() => commit({ ...project, tracks: project.tracks.filter((t) => t.id !== track.id) })}><X size={14} /></button>
          </div>
        ))}
      </div>
      <div className="scroll">
        <div className="lanes" style={{ width }}>
          <div className="ruler" onPointerDown={scrub}>
            {Array.from({ length: Math.ceil(width / scale / step) }, (_, i) => (
              <span key={i} style={{ left: i * step * scale }}>{timecode(i * step).slice(0, 5)}</span>
            ))}
          </div>
          {project.tracks.map((track) => (
            <div className={`lane ${track.kind}`} data-track={track.id} key={track.id}
              onPointerDown={marquee}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); drop(e.dataTransfer.getData('media'), track, e.clientX - e.currentTarget.getBoundingClientRect().left); }}>
              {project.clips.filter((c) => c.track === track.id).map((clip) => {
                const source = media.find((m) => m.id === clip.media)!;
                return (
                  <div key={clip.id} data-id={clip.id} className={`clip ${lit.includes(clip) ? 'selected' : ''} ${blade ? 'blade' : ''}`}
                    style={{ left: clip.start * scale, width: clip.dur * scale }}
                    onPointerDown={(e) => grab(e, clip, track, 'move')}>
                    {track.kind === 'audio' ? <Wave clip={clip} source={source} /> : (
                    <div className="thumbs">
                      {source.thumbs.filter((_, i) => {
                        const at = ((i + 0.5) / source.thumbs.length) * source.duration;
                        return at >= clip.offset && at <= clip.offset + clip.dur;
                      }).map((src, i) => <img key={i} src={src} alt="" draggable={false} />)}
                    </div>
                    )}
                    <span>{clip.linked && <Link size={10} />}{clip.muted && <VolumeX size={10} />} {track.kind === 'video' ? 'Video' : 'Audio'} · {source.name}</span>
                    <i className="edge left" onPointerDown={(e) => grab(e, clip, track, 'left')} />
                    <i className="edge right" onPointerDown={(e) => grab(e, clip, track, 'right')} />
                  </div>
                );
              })}
            </div>
          ))}
          <div className="playhead" style={{ left: time * scale }} />
          {box && <div className="marquee" style={box} />}
        </div>
      </div>
    </div>
  );
}
