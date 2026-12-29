import { useEffect, useRef, useState } from 'react';
import Timeline from './Timeline';
import { importFile } from './media';
import { ChevronLeft, ChevronRight, Copy, Download, Film, Link, Unlink, Magnet, MousePointer2, Music, Pause, Play, Plus, Redo2, Scissors, SkipBack, SkipForward, Slice, Trash2, Undo2, Upload, ZoomIn } from 'lucide-react';
import { endOfTrack, fits, group, isLocked, Kind, length, Media, newProject, newTrack, place, Project, split, timecode, uid } from './model';
import Inspector from './Inspector';
import ExportDialog from './ExportDialog';
import { usePlayback } from './usePlayback';

const SIZES: Record<string, [number, number]> = { '16:9': [1280, 720], '9:16': [720, 1280], '1:1': [960, 960] };

export default function Editor({ active, onImages }: { active: boolean; onImages: (file: File, shape: string) => void }) {
  const [media, setMedia] = useState<Media[]>([]);
  const [history, setHistory] = useState({ past: [] as Project[], now: newProject(), future: [] as Project[] });
  const [selected, select] = useState<string[]>([]);
  const [blade, setBlade] = useState(false);
  const [snap, setSnap] = useState(true);
  const [scale, setScale] = useState(60);
  const [shape, setShape] = useState('16:9');
  const [status, setStatus] = useState('');
  const [exporting, setExporting] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const project = history.now;
  const { time, playing, seek, toggle, pause } = usePlayback(project, media, canvas);
  const clip = project.clips.find((c) => c.id === selected[0]);

  const preview = (now: Project) => setHistory((h) => ({ ...h, now }));
  const checkpoint = () => setHistory((h) => ({ past: [...h.past.slice(-99), h.now], now: h.now, future: [] }));
  const commit = (now: Project) => setHistory((h) => (now === h.now ? h : { past: [...h.past.slice(-99), h.now], now, future: [] }));
  const undo = () => setHistory((h) => (h.past.length ? { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], future: [h.now, ...h.future] } : h));
  const redo = () => setHistory((h) => (h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) } : h));

  const own = [...new Set(project.clips.filter((c) => selected.includes(c.id)).flatMap((c) => group(project, c)))];
  const unlocked = own.length > 0 && !isLocked(project, own);
  const remove = () => { if (unlocked) commit({ ...project, clips: project.clips.filter((c) => !own.includes(c)) }); };
  const duplicate = () => {
    if (!unlocked) return;
    const pairs = new Map(own.map((c) => [c.pair, uid()]));
    const span = Math.max(...own.map((c) => c.start + c.dur)) - Math.min(...own.map((c) => c.start));
    let copies = own.map((c) => ({ ...c, id: uid(), pair: c.linked ? pairs.get(c.pair) : undefined, start: c.start + span }));
    if (!copies.every((c) => fits(project, c))) {
      const shift = Math.max(...own.map((c) => endOfTrack(project, c.track) - c.start));
      copies = copies.map((c, i) => ({ ...c, start: own[i].start + shift }));
    }
    commit({ ...project, clips: [...project.clips, ...copies] });
    select(copies.map((c) => c.id));
  };
  // Splits the selected clip (and its link), or every unlocked clip under the playhead
  const splitHere = () => {
    const targets = unlocked ? own : project.clips.filter((c) => !isLocked(project, group(project, c)));
    commit(split(project, targets.map((c) => c.id), time));
  };
  const addTrack = (kind: Kind) => commit(newTrack(project, kind));
  // Clips that have a video or audio partner to link to
  const pairs = new Set(own.map((c) => c.pair).filter(Boolean));
  const partners = project.clips.filter((c) => c.pair && pairs.has(c.pair));
  const canLink = partners.some((c) => partners.some((o) => o !== c && o.pair === c.pair)) && !isLocked(project, partners);
  const linked = own.some((c) => c.linked);
  const toggleLink = () => {
    if (canLink) commit({ ...project, clips: project.clips.map((c) => (partners.includes(c) ? { ...c, linked: !linked } : c)) });
  };
  const toggleMute = () => {
    const targets = own.filter((c) => project.tracks.find((t) => t.id === c.track)?.kind === 'audio');
    if (!targets.length || !unlocked) return;
    const muted = !targets.every((c) => c.muted);
    commit({ ...project, clips: project.clips.map((c) => (targets.includes(c) ? { ...c, muted } : c)) });
  };
  const add = (m: Media) => {
    const next = place(project, m, undefined);
    commit(next.project);
    select([next.id]);
  };

  async function load(files: File[]) {
    const failed: string[] = [];
    for (const file of files) {
      setStatus(`Importing ${file.name}…`);
      try {
        const m = await importFile(file);
        setMedia((list) => [...list, m]);
        // Videos go straight onto the timeline as separate video and audio clips
        if (m.kind === 'video') setHistory((h) => ({ past: [...h.past.slice(-99), h.now], now: place(h.now, m, undefined).project, future: [] }));
      } catch (e) {
        failed.push(`${file.name}: ${(e as Error).message}`);
      }
    }
    setStatus(failed.join(' '));
  }

  useEffect(() => { if (!active) pause(); }, [active]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!active || exporting) return;
      if ((e.target as HTMLElement).closest('input, select, textarea')) return;
      const k = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const frame = (e.shiftKey ? 10 : 1) / 30;
      let action: (() => void) | undefined;
      if (mod) action = k === 'z' ? (e.shiftKey ? redo : undo) : k === 'd' ? duplicate : undefined;
      else action = ({
        ' ': toggle, b: splitHere, a: () => setBlade(false), s: () => setSnap(!snap), delete: remove, backspace: remove,
        l: toggleLink, m: toggleMute, arrowleft: () => seek(time - frame), arrowright: () => seek(time + frame), home: () => seek(0), end: () => seek(length(project)),
      } as Record<string, () => void>)[k];
      if (action) { e.preventDefault(); (document.activeElement as HTMLElement)?.blur(); action(); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });

  const tool = (title: string, icon: JSX.Element, onClick: () => void, props: object = {}) => (
    <button title={title} aria-label={title} onClick={onClick} {...props}>{icon}</button>
  );

  return (
    <div className="editor">
      <header>
        <div className="tools">
          <label className="button primary" title="Import video or audio files"><Upload size={16} />Import media
            <input type="file" multiple accept="video/*,audio/*" hidden
              onChange={(e) => { load(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
          </label>
          {tool('Undo (Ctrl/⌘+Z)', <Undo2 size={16} />, undo, { disabled: !history.past.length })}
          {tool('Redo (Ctrl/⌘+Shift+Z)', <Redo2 size={16} />, redo, { disabled: !history.future.length })}
          {tool('Select tool (A)', <MousePointer2 size={16} />, () => setBlade(false), { 'aria-pressed': !blade })}
          {tool('Blade tool', <Slice size={16} />, () => setBlade(true), { 'aria-pressed': blade })}
          {tool('Snapping (S)', <Magnet size={16} />, () => setSnap(!snap), { 'aria-pressed': snap })}
        </div>
        <div className="tools">
          <label className="inline">Frame
            <select value={shape} onChange={(e) => setShape(e.target.value)}>{Object.keys(SIZES).map((s) => <option key={s}>{s}</option>)}</select>
          </label>
          <button className="primary" title="Export video" disabled={!project.clips.length} onClick={() => { pause(); setExporting(true); }}><Download size={16} />Export</button>
        </div>
      </header>

      <aside className="bin">
        <h2>Media</h2>
        {!media.length && <p className="note">Import video or audio, then drag it onto a track.</p>}
        {media.map((m) => (
          <div className="item" key={m.id} draggable onDragStart={(e) => e.dataTransfer.setData('media', m.id)}>
            {m.thumbs[0] ? <img src={m.thumbs[0]} alt="" draggable={false} /> : <div className="sound"><Music size={16} /></div>}
            <div><p title={m.name}>{m.name}</p><span className="meta">{timecode(m.duration)}</span></div>
            <button className="mini" aria-label={`Add ${m.name} to timeline`} title="Add to timeline" onClick={() => add(m)}><Plus size={14} /></button>
          </div>
        ))}
        <p role="status" className="note">{status}</p>
      </aside>

      <main className="viewer">
        <div className="screen"><canvas ref={canvas} width={SIZES[shape][0]} height={SIZES[shape][1]} /></div>
        <div className="transport">
          {tool('Go to start (Home)', <SkipBack size={16} />, () => seek(0))}
          {tool('Back one frame (←)', <ChevronLeft size={16} />, () => seek(time - 1 / 30))}
          {tool(playing ? 'Pause (Space)' : 'Play (Space)', playing ? <Pause size={16} /> : <Play size={16} />, toggle, { className: 'primary', disabled: !project.clips.length })}
          {tool('Forward one frame (→)', <ChevronRight size={16} />, () => seek(time + 1 / 30))}
          {tool('Go to end (End)', <SkipForward size={16} />, () => seek(length(project)))}
          <span className="meta">{timecode(time)} / {timecode(length(project))}</span>
        </div>
      </main>

      <Inspector {...{ project, time, clip, commit, checkpoint, preview, toggleLink }} />

      <footer>
        <div className="tools">
          {tool('Split at playhead (B)', <Scissors size={16} />, splitHere)}
          {tool('Duplicate (Ctrl/⌘+D)', <Copy size={16} />, duplicate, { disabled: !unlocked })}
          {tool('Delete (Del)', <Trash2 size={16} />, remove, { disabled: !unlocked })}
          {tool(linked ? 'Unlink video and audio (L)' : 'Link video and audio (L)', linked ? <Unlink size={16} /> : <Link size={16} />, toggleLink, { disabled: !canLink })}
          {tool('Add video track', <><Plus size={14} /><Film size={16} /></>, () => addTrack('video'))}
          {tool('Add audio track', <><Plus size={14} /><Music size={16} /></>, () => addTrack('audio'))}
          <label className="inline" title="Timeline zoom"><ZoomIn size={16} /><input type="range" min={10} max={200} value={scale} onChange={(e) => setScale(+e.target.value)} /></label>
        </div>
        <Timeline {...{ project, media, time, scale, snap, blade, selected, seek, select, commit, checkpoint, preview }} />
      </footer>
      {exporting && <ExportDialog project={project} media={media} size={SIZES[shape]} close={() => setExporting(false)}
        onImages={(file) => { setExporting(false); onImages(file, shape); }} />}
    </div>
  );
}
