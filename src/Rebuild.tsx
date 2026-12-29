import { useState } from 'react';
import { Adjust, NO_ADJUST, Page, QrError, scanPage } from './scan';
import { makeVideo } from './video';
import Icon from './icons';
import { Flipbook } from './scenes';

export default function Rebuild({ edit }: { edit?: File }) {
  const [pages, setPages] = useState<Page[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [sound, setSound] = useState<File>();
  const [video, setVideo] = useState('');
  const [status, setStatus] = useState('');
  const [name, setName] = useState('colour-ishh-animation');
  const [busy, setBusy] = useState(false);

  const [picked, setPicked] = useState<{ p: number; i: number }>();
  const [ghost, setGhost] = useState(true);

  const info = pages[0]?.info;
  const page = pages.find((x) => x.info.p === picked?.p);
  const at = picked?.i ?? 0;
  const index = page ? pages.slice(0, pages.indexOf(page)).reduce((s, x) => s + x.frames.length, 0) + at : 0;
  const missing = info ? Array.from({ length: info.t }, (_, i) => i + 1).filter((n) => !pages.some((x) => x.info.p === n)) : [];
  const frames = pages.flatMap((x) => x.frames);

  function change(a: Adjust, wholePage = false) {
    if (!page) return;
    const chosen = (i: number) => wholePage || i === at;
    const next = {
      ...page,
      adjust: page.adjust.map((old, i) => (chosen(i) ? a : old)),
      frames: page.frames.map((old, i) => (chosen(i) ? page.recut(i, a) : old)),
    };
    setPages(pages.map((x) => (x === page ? next : x)));
    setVideo('');
  }

  const slider = (label: string, key: keyof Adjust, min: number, max: number, step: number) => (
    <label>{label}
      <input type="range" min={min} max={max} step={step} value={page!.adjust[at][key]}
        onChange={(e) => change({ ...page!.adjust[at], [key]: +e.target.value })} />
    </label>
  );

  async function add(files: File[]) {
    setBusy(true);
    setVideo('');
    let next = [...pages];
    const failed: string[] = [];
    // Photos with an unreadable code get a second go, once other sheets have been read
    const queue = files.map((file) => ({ file, retry: false }));
    for (const { file, retry } of queue) {
      setStatus(`Reading ${file.name}…`);
      await new Promise((r) => setTimeout(r, 30)); // let the message show
      try {
        const page = await scanPage(file, next[0]?.info);
        if (next[0] && next[0].info.id !== page.info.id) throw new Error('it belongs to a different project.');
        next = [...next.filter((x) => x.info.p !== page.info.p), page].sort((a, b) => a.info.p - b.info.p);
      } catch (e) {
        if (e instanceof QrError && !retry) queue.push({ file, retry: true });
        else failed.push(`${file.name}: ${(e as Error).message}`);
      }
    }
    setPages(next);
    setProblems(failed);
    setStatus('');
    setBusy(false);
  }

  async function build() {
    setBusy(true);
    setStatus('Making your video. The first time also downloads the encoder…');
    try {
      setVideo(await makeVideo(frames, info.f, info.a, sound ?? edit));
      setStatus('');
    } catch (e) {
      setStatus(`The video could not be made: ${(e as Error).message}`);
    }
    setBusy(false);
  }

  return (
    <main>
      <aside>
        <h2>Drawings in, animation out.</h2>
        <label>Photos of your drawn sheets (any order)
          <input type="file" multiple accept="image/*,.heic,.heif" disabled={busy}
            onChange={(e) => { add(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
        </label>
        <label>Your original edit, for sound (optional)
          <input type="file" accept="video/mp4" onChange={(e) => setSound(e.target.files?.[0])} />
        </label>
        {edit && !sound && <p className="note">Sound will come from your edit in the editor tab.</p>}
        {info && <p className="count">{pages.length} of {info.t} sheets read.</p>}
        {missing.length > 0 && <p className="warn">Still missing page {missing.join(', ')}.</p>}
        {problems.map((p) => <p className="warn" key={p}>{p}</p>)}
        <button className="primary" disabled={busy || !info || missing.length > 0} onClick={build}><Icon name="film" />Make video</button>
        <button disabled={busy} onClick={() => { setPages([]); setProblems([]); setVideo(''); setPicked(undefined); }}><Icon name="reset" />Start over</button>
        <p role="status" data-busy={status.endsWith('…') || undefined}>{status}</p>
      </aside>
      <section>
        {video && (
          <div className="result">
            <video src={video} controls loop />
            <label>Video file name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
            <a href={video} download={`${name.trim() || 'colour-ishh-animation'}.mp4`}><Icon name="download" />Download video</a>
          </div>
        )}
        {page && (
          <div className="fix">
            <div className="stack">
              <img src={page.frames[at]} alt={`Frame ${index + 1}`} />
              {ghost && index > 0 && <img className="ghost" src={frames[index - 1]} alt="" />}
            </div>
            <p className="meta">Frame {index + 1}</p>
            {slider('Move left or right', 'x', -8, 8, 0.25)}
            {slider('Move up or down', 'y', -8, 8, 0.25)}
            {slider('Zoom', 'zoom', 0.9, 1.2, 0.005)}
            <label><span><input type="checkbox" checked={ghost} onChange={(e) => setGhost(e.target.checked)} /> Show previous frame on top</span></label>
            <button onClick={() => change(page.adjust[at], true)}>Apply to all frames on this sheet</button>
            <button onClick={() => change(NO_ADJUST)}>Reset this frame</button>
            <button onClick={() => setPicked(undefined)}><Icon name="check" />Done</button>
          </div>
        )}
        {frames.length > 0 && <p className="hint note">Click a frame to fix its alignment.</p>}
        {pages.map((x) => x.frames.map((src, i) => (
          <button className="thumb" key={`${x.info.p}-${i}`} aria-pressed={picked?.p === x.info.p && picked.i === i} disabled={busy} onClick={() => setPicked({ p: x.info.p, i })}>
            <img src={src} alt={`Sheet ${x.info.p}, frame ${i + 1}`} />
          </button>
        )))}
        {!frames.length && <p className="empty"><Flipbook />Upload your photos to see the cropped frames.</p>}
      </section>
    </main>
  );
}
