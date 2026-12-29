import { useEffect, useState } from 'react';
import { extractFrames } from './frames';
import { makePdf } from './pdf';
import Icon from './icons';
import { Flipbook } from './scenes';
import { grid, MARKER, MARKERS, PAGE, PAGE_MARK, QR } from './layout';

const PRESETS = [[3, 6], [2, 5], [2, 4], [4, 2]];
const pct = (x: number, y: number, w: number, h: number) => ({
  left: `${(x / PAGE.w) * 100}%`, top: `${(y / PAGE.h) * 100}%`,
  width: `${(w / PAGE.w) * 100}%`, height: `${(h / PAGE.h) * 100}%`,
});

export default function App({ edit }: { edit?: { file: File; shape: string } }) {
  const [file, setFile] = useState<File>();
  const [shape, setShape] = useState('16:9');
  const [custom, setCustom] = useState('4:3');
  const [fps, setFps] = useState(6);
  const [cols, setCols] = useState(3);
  const [rows, setRows] = useState(6);
  const [gap, setGap] = useState(4);
  const [frames, setFrames] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [name, setName] = useState('colour-ishh-sheets');

  const [a, b] = (shape === 'custom' ? custom : shape).split(':').map(Number);
  const ratio = a > 0 && b > 0 ? Math.min(4, Math.max(0.25, a / b)) : 16 / 9;
  const layout = { cols, rows, gap, ratio };
  const { w, h, cells } = grid(layout);
  const sheets = Math.ceil(frames.length / cells.length);

  // An edit sent over from the editor tab
  useEffect(() => {
    if (edit) { setFile(edit.file); setShape(edit.shape); }
  }, [edit]);

  useEffect(() => {
    if (!file) return;
    let stopped = false;
    setFrames([]);
    setStatus('Reading frames…');
    extractFrames(file, fps, ratio, () => stopped)
      .then((f) => { if (!stopped) { setFrames(f); setStatus(''); } })
      .catch((e: Error) => { if (!stopped) setStatus(e.message); });
    return () => { stopped = true; };
  }, [file, fps, ratio]);

  async function download() {
    setStatus('Making your PDF…');
    try {
      const bytes = await makePdf(frames, layout, fps);
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${name.trim() || 'colour-ishh-sheets'}.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setStatus('PDF downloaded. Print it on A4.');
    } catch (e) {
      setStatus(`The PDF could not be made: ${(e as Error).message}`);
    }
  }

  const number = (label: string, value: number, set: (n: number) => void, min: number, max: number) => (
    <label>{label}: {value}
      <input type="range" min={min} max={max} value={value} onChange={(e) => set(+e.target.value)} />
    </label>
  );

  return (
    <main>
      <aside>
        <h2>Video in, drawing pages out.</h2>
        <label>Your video (MP4)
          <input type="file" accept="video/mp4" onChange={(e) => setFile(e.target.files?.[0])} />
        </label>
        {edit && file === edit.file && <p className="note">Using your edit from the editor.</p>}
        <div className="pair">
        <label>Frame shape
          <select value={shape} onChange={(e) => setShape(e.target.value)}>
            {['16:9', '9:16', '1:1', 'custom'].map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>Frames per second
          <select value={fps} onChange={(e) => setFps(+e.target.value)}>
            {[6, 8, 10, 12].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        </div>
        {shape === 'custom' && <label>Width:height<input value={custom} onChange={(e) => setCustom(e.target.value)} /></label>}
        <div className="group">
        <p className="meta">Sheet layout</p>
        <div className="presets">
          {PRESETS.map(([c, r]) => (
            <button key={`${c}x${r}`} aria-pressed={c === cols && r === rows} onClick={() => { setCols(c); setRows(r); }}>{c} × {r}</button>
          ))}
        </div>
        {number('Columns', cols, setCols, 1, 4)}
        {number('Rows', rows, setRows, 1, 8)}
        {number('Gap (mm)', gap, setGap, 2, 10)}
        </div>
        <div className="group">
        <p className="note">{frames.length} frames on {sheets} sheets. Each frame is {w.toFixed(0)} × {h.toFixed(0)} mm.</p>
        {Math.min(w, h) < 30 && <p className="warn">These frames are small to draw on. Try fewer columns or rows.</p>}
        {sheets > 6 && <p className="warn">That’s more than 6 sheets. Try a lower fps or a shorter clip.</p>}
        <label>PDF file name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <button className="primary" disabled={!frames.length} onClick={download}><Icon name="download" />Download PDF</button>
        <p role="status" data-busy={status.endsWith('…') || undefined}>{status}</p>
        </div>
      </aside>

      <section>
        {!frames.length && <p className="empty"><Flipbook />Choose a video to see your sheets.</p>}
        {Array.from({ length: sheets }, (_, p) => (
          <div className="sheet" key={p}>
            {[...MARKERS, PAGE_MARK].map((m, i) => <div key={i} className="mark" style={pct(m.x, m.y, MARKER, MARKER)} />)}
            <div className="qr" style={pct(QR.x, QR.y, QR.size, QR.size)}>QR</div>
            {frames.slice(p * cells.length, (p + 1) * cells.length).map((src, i) => (
              <img key={i} src={src} alt={`Frame ${p * cells.length + i + 1}`} style={pct(cells[i].x, cells[i].y, w, h)} />
            ))}
          </div>
        ))}
      </section>
    </main>
  );
}
