import { useEffect, useRef, useState } from 'react';
import { Download, Images, X } from 'lucide-react';
import { FPS, Media, Project, timecode } from './model';
import { exportRange, exportVideo } from './render';

export default function ExportDialog({ project, media, size, close, onImages }: { project: Project; media: Media[]; size: [number, number]; close: () => void; onImages: (file: File) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const job = useRef<AbortController>();
  const [state, setState] = useState({ status: '', percent: 0, busy: false, url: '' });
  useEffect(() => { if (!dialog.current!.open) dialog.current!.showModal(); return () => job.current?.abort(); }, []);
  useEffect(() => () => { if (state.url) URL.revokeObjectURL(state.url); }, [state.url]);

  const [from, to] = exportRange(project);
  const [name, setName] = useState('colour-ishh');

  async function start(images = false) {
    job.current = new AbortController();
    setState({ status: 'Starting', percent: 0, busy: true, url: '' });
    try {
      const blob = await exportVideo(project, media, size, job.current.signal, (status, percent) => setState({ status, percent, busy: true, url: '' }));
      if (images) return onImages(new File([blob], 'colour-ishh-edit.mp4', { type: 'video/mp4' }));
      setState({ status: 'Your video is ready.', percent: 100, busy: false, url: URL.createObjectURL(blob) });
    } catch (e) {
      setState({ status: (e as Error).message, percent: 0, busy: false, url: '' });
    }
  }

  return (
    <dialog ref={dialog} onCancel={close}>
      <h2>Export video</h2>
      <label className="row"><span className="meta">File name</span><input value={name} onChange={(e) => setName(e.target.value)} /></label>
      <p className="row"><span className="meta">Format</span><span>MP4</span></p>
      <p className="row"><span className="meta">Resolution</span><span>Match project ({size[0]}×{size[1]})</span></p>
      <p className="row"><span className="meta">Frame rate</span><span>Match project ({FPS} fps)</span></p>
      <p className="row"><span className="meta">Length</span><span>{timecode(to - from)} ({timecode(from)} to {timecode(to)})</span></p>
      {state.busy && <><progress max={100} value={state.percent} /><p className="meta">{state.percent}%</p></>}
      <p role="status">{state.status}</p>
      <div className="tools">
        {state.url
          ? <a className="button primary" href={state.url} download={`${name.trim() || 'colour-ishh'}.mp4`} title="Download video"><Download size={16} />Download</a>
          : <button className="primary" disabled={state.busy} onClick={() => start()}><Download size={16} />Download MP4</button>}
        <button disabled={state.busy} title="Render this video and open it in Make sheets" onClick={() => state.url
          ? fetch(state.url).then((r) => r.blob()).then((b) => onImages(new File([b], 'colour-ishh-edit.mp4', { type: 'video/mp4' })))
          : start(true)}><Images size={16} />Move to Make sheets</button>
        <button onClick={close}><X size={16} />{state.url ? 'Close' : 'Cancel'}</button>
      </div>
    </dialog>
  );
}
