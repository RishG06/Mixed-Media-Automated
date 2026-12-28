import { PDFDocument, PDFPage, StandardFonts, rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import { AR } from 'js-aruco2/src/aruco.js';
import { grid, Layout, MARKER, MARKERS, PAGE, PAGE_MARK, QR } from './layout';

const pt = (mm: number) => (mm * 72) / 25.4;

function box(page: PDFPage, x: number, y: number, w: number, h: number, shade = 0) {
  page.drawRectangle({ x: pt(x), y: pt(PAGE.h - y - h), width: pt(w), height: pt(h), color: rgb(shade, shade, shade) });
}

export async function makePdf(frames: string[], layout: Layout, fps: number) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const dictionary = new AR.Dictionary('ARUCO_MIP_36h12');
  const { w, h, cells } = grid(layout);
  const total = Math.ceil(frames.length / cells.length);
  const project = Math.random().toString(36).slice(2, 8);

  for (let p = 0; p < total; p++) {
    const page = doc.addPage([pt(PAGE.w), pt(PAGE.h)]);

    [...MARKERS, PAGE_MARK].forEach((m, k) => {
      const id = k < 4 ? k : 10 + p;
      const unit = MARKER / 8; // 6x6 bits plus a black border
      box(page, m.x, m.y, MARKER, MARKER);
      [...dictionary.codeList[id]].forEach((bit, i) => {
        if (bit === '1') box(page, m.x + ((i % 6) + 1) * unit, m.y + (Math.floor(i / 6) + 1) * unit, unit, unit, 1);
      });
    });

    // The layout travels in the QR code, so cropping needs no saved settings
    // id, page, pages, fps, frames, columns, rows, gap, ratio (kept short so the code is easy to read)
    const data = [project, p + 1, total, fps, frames.length, layout.cols, layout.rows, layout.gap, +layout.ratio.toFixed(4)].join(',');
    const qr = await doc.embedPng(await QRCode.toDataURL(data, { margin: 0, width: 600 }));
    page.drawImage(qr, { x: pt(QR.x), y: pt(PAGE.h - QR.y - QR.size), width: pt(QR.size), height: pt(QR.size) });

    const slice = frames.slice(p * cells.length, (p + 1) * cells.length);
    for (let i = 0; i < slice.length; i++) {
      const image = await doc.embedJpg(slice[i]);
      page.drawImage(image, { x: pt(cells[i].x), y: pt(PAGE.h - cells[i].y - h), width: pt(w), height: pt(h) });
    }

    page.drawText(`Page ${p + 1} of ${total}  (${project})`, { x: pt(130), y: pt(9), size: 9, font });
  }
  // Remembered so a page can still be cropped if its QR code cannot be read
  try {
    localStorage.setItem('lastSheets', JSON.stringify({
      id: project, t: total, f: fps, n: frames.length, c: layout.cols, r: layout.rows, g: layout.gap, a: +layout.ratio.toFixed(4),
    }));
  } catch { /* storage unavailable: the QR code still works */ }
  return doc.save();
}
