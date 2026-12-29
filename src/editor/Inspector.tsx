import { useEffect, useState } from 'react';
import { Diamond, Link, RotateCcw, Unlink, Volume2, VolumeX } from 'lucide-react';
import { Clip, group, isLocked, near, Project, Prop, putKey, transform, valueAt } from './model';

interface Props {
  project: Project; time: number; clip?: Clip; toggleLink: () => void;
  commit: (p: Project) => void; checkpoint: () => void; preview: (p: Project) => void;
}

export default function Inspector({ project, time, clip, commit, checkpoint, preview, toggleLink }: Props) {
  const kindOf = (c: Clip) => project.tracks.find((t) => t.id === c.track)!.kind;
  const [tab, setTab] = useState('video');
  useEffect(() => { if (clip) setTab(kindOf(clip)); }, [clip?.id]);
  if (!clip) return <aside className="inspector"><p className="note">Select a clip to edit it.</p></aside>;

  const own = group(project, clip);
  const video = own.find((c) => kindOf(c) === 'video');
  const audio = own.find((c) => kindOf(c) === 'audio');
  const pair = !!clip.pair && project.clips.filter((c) => c.pair === clip.pair).length > 1;
  const locked = isLocked(project, own);
  const patch = (c: Clip, change: Partial<Clip>) => ({ ...project, clips: project.clips.map((o) => (o.id === c.id ? { ...o, ...change } : o)) });
  // Source time at the playhead, held inside the clip
  const at = (c: Clip) => c.offset + Math.max(0, Math.min(c.dur, time - c.start));

  const within = (c: Clip) => time >= c.start && time <= c.start + c.dur;
  const volume = audio ? valueAt(audio, 'volume', at(audio)) : 0;

  const set = (c: Clip, props: Prop[], v: number) => {
    const change: Partial<Clip> = {};
    const keys = { ...c.keys };
    for (const p of props) {
      if (keys[p]?.length) keys[p] = putKey(keys[p]!, at(c), v);
      else change[p] = v;
    }
    commit(patch(c, { ...change, keys }));
  };
  const keyed = (c: Clip, p: Prop) => !!c.keys[p]?.some((k) => near(k.t, at(c)));
  const toggleKey = (c: Clip, props: Prop[]) => {
    const on = keyed(c, props[0]);
    const keys = { ...c.keys };
    const change: Partial<Clip> = {};
    for (const p of props) {
      const list = keys[p] ?? [];
      keys[p] = on ? list.filter((k) => !near(k.t, at(c))) : putKey(list, at(c), valueAt(c, p, at(c)));
      // Removing the last keyframe leaves its value behind
      if (on && !keys[p]!.length) change[p] = valueAt(c, p, at(c));
    }
    commit(patch(c, { ...change, keys }));
  };

  const field = (c: Clip, label: string, value: number, apply: (v: number) => void, keys?: Prop[]) => {
    const shown = Math.round(value * 10) / 10;
    return (
      <div className="row" key={label}>
        <span className="meta">{label}</span>
        <input type="number" key={`${c.id}${shown}`} defaultValue={shown}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          onBlur={(e) => { const v = e.target.valueAsNumber; if (Number.isFinite(v) && v !== shown) apply(v); }} />
        {keys ? (
          <button className="mini" disabled={!within(c)} aria-pressed={keyed(c, keys[0])} title={`Add or remove ${label} keyframe at playhead`} onClick={() => toggleKey(c, keys)}><Diamond size={12} /></button>
        ) : <span />}
      </div>
    );
  };

  return (
    <aside className="inspector">
      <div className="tools">
        {['video', 'audio'].map((t) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t === 'video' ? 'Video' : 'Audio'}</button>)}
      </div>
      <fieldset disabled={locked}>
        {tab === 'video' && (video ? (
          <>
            {field(video, 'Position X', valueAt(video, 'x', at(video)), (v) => set(video, ['x'], v), ['x'])}
            {field(video, 'Position Y', valueAt(video, 'y', at(video)), (v) => set(video, ['y'], v), ['y'])}
            {field(video, video.uniform ? 'Scale' : 'Scale X', valueAt(video, 'sx', at(video)), (v) => set(video, video.uniform ? ['sx', 'sy'] : ['sx'], v), ['sx', 'sy'])}
            {!video.uniform && field(video, 'Scale Y', valueAt(video, 'sy', at(video)), (v) => set(video, ['sy'], v))}
            <label className="inline"><input type="checkbox" checked={video.uniform}
              onChange={() => commit(patch(video, video.uniform ? { uniform: false } : { uniform: true, sy: video.sx, keys: { ...video.keys, sy: video.keys.sx } }))} />Uniform scale</label>
            {field(video, 'Rotation', video.rotation, (v) => commit(patch(video, { rotation: v })))}
            <button title="Reset transform" aria-label="Reset transform" onClick={() => commit(patch(video, transform()))}><RotateCcw size={16} /></button>
          </>
        ) : <p className="note">No video for this selection.</p>)}
        {tab === 'audio' && (
          <>
            {audio ? (
              <>
                <label className="inline">Volume
                  <input type="range" min={0} max={1} step={0.01} value={volume} onPointerDown={checkpoint} onKeyDown={checkpoint}
                    onChange={(e) => preview(patch(audio, audio.keys.volume?.length
                      ? { keys: { ...audio.keys, volume: putKey(audio.keys.volume, at(audio), +e.target.value) } }
                      : { volume: +e.target.value }))} />
                  <span className="meta">{Math.round(volume * 100)}%</span>
                </label>
                <button disabled={!within(audio)} aria-pressed={keyed(audio, 'volume')} title="Add or remove volume keyframe at playhead" aria-label="Volume keyframe" onClick={() => toggleKey(audio, ['volume'])}><Diamond size={14} /></button>
                <button title={`${audio.muted ? 'Unmute' : 'Mute'} (M)`} aria-label="Mute" aria-pressed={!!audio.muted} onClick={() => commit(patch(audio, { muted: !audio.muted }))}>
                  {audio.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </button>
              </>
            ) : <p className="note">No linked audio for this selection.</p>}
            {pair && (
              <button title={`${clip.linked ? 'Unlink' : 'Link'} audio and video (L)`} aria-label={clip.linked ? 'Unlink' : 'Link'} onClick={toggleLink}>
                {clip.linked ? <Unlink size={16} /> : <Link size={16} />}
              </button>
            )}
          </>
        )}
      </fieldset>
    </aside>
  );
}
