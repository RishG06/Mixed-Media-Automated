import jsQR from 'jsqr';
import { AR } from 'js-aruco2/src/aruco.js';
import { grid, MARKER, MARKERS, QR } from './layout';

export interface Info { id: string; p: number; t: number; f: number; n: number; c: number; r: number; g: number; a: number }
// x and y move the picture, in mm
export interface Adjust { x: number; y: number; zoom: number }
export const NO_ADJUST: Adjust = { x: 0, y: 0, zoom: 1 };
export interface Page { info: Info; frames: string[]; adjust: Adjust[]; recut: (i: number, a: Adjust) => string }

function canvasOf(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d', { willReadFrequently: true })! };
}

async function load(file: File) {
  let blob: Blob = file;
  if (/\.hei[cf]$/i.test(file.name)) {
    const heic2any = (await import('heic2any')).default;
    blob = (await heic2any({ blob: file, toType: 'image/jpeg' })) as Blob;
  }
  return createImageBitmap(blob);
}

function resize(bitmap: ImageBitmap, longSide: number) {
  const scale = longSide / Math.max(bitmap.width, bitmap.height);
  const { canvas, ctx } = canvasOf(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

// Perspective transform from page millimetres to photo pixels
function homography(from: number[][], to: number[][]) {
  const m = from.flatMap(([x, y], i) => {
    const [u, v] = to[i];
    return [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]];
  });
  for (let c = 0; c < 8; c++) {
    let best = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(m[r][c]) > Math.abs(m[best][c])) best = r;
    [m[c], m[best]] = [m[best], m[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const k = m[r][c] / m[c][c];
      for (let j = c; j < 9; j++) m[r][j] -= k * m[c][j];
    }
  }
  return m.map((row, i) => row[8] / row[i]);
}

// Straightens one rectangle of the page (in mm) out of the photo
function cut(photo: ImageData, H: number[], x: number, y: number, w: number, h: number, outW: number) {
  const outH = Math.round((outW * h) / w);
  const { canvas, ctx } = canvasOf(outW, outH);
  const out = ctx.createImageData(outW, outH);
  const { data, width, height } = photo;
  for (let j = 0; j < outH; j++) {
    for (let i = 0; i < outW; i++) {
      const X = x + ((i + 0.5) / outW) * w;
      const Y = y + ((j + 0.5) / outH) * h;
      const d = H[6] * X + H[7] * Y + 1;
      const u = Math.max(0, Math.min(width - 2, (H[0] * X + H[1] * Y + H[2]) / d));
      const v = Math.max(0, Math.min(height - 2, (H[3] * X + H[4] * Y + H[5]) / d));
      const u0 = Math.floor(u), v0 = Math.floor(v), du = u - u0, dv = v - v0;
      const s = (v0 * width + u0) * 4, t = (j * outW + i) * 4;
      for (let k = 0; k < 3; k++) {
        out.data[t + k] =
          (data[s + k] * (1 - du) + data[s + 4 + k] * du) * (1 - dv) +
          (data[s + width * 4 + k] * (1 - du) + data[s + width * 4 + 4 + k] * du) * dv;
      }
      out.data[t + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  return { canvas, pixels: out };
}

export class QrError extends Error {}
const RETAKE = 'the sheet’s code could not be read. Retake it closer, flat and in even light.';

// Every sheet in a project shares its settings, so a sheet with an unreadable QR code can borrow them
function borrowed(page: number, known?: Info): Info {
  const text = localStorage.getItem('lastSheets');
  const settings = known ?? (text ? JSON.parse(text) : undefined);
  if (!settings || page > settings.t) throw new QrError(RETAKE);
  return { ...settings, p: page };
}

// Tries a few crops and sizes, because a code that fails at one can read at another
function readQr(photo: ImageData, H: number[]) {
  for (const pad of [3, 1, 6]) {
    for (const size of [440, 300, 620]) {
      const code = cut(photo, H, QR.x - pad, QR.y - pad, QR.size + 2 * pad, QR.size + 2 * pad, size).pixels;
      const read = jsQR(code.data, code.width, code.height);
      if (read) return read;
    }
  }
  return null;
}

export async function scanPage(file: File, known?: Info): Promise<Page> {
  const bitmap = await load(file);
  // The corner detector can miss squares at one size and find them at another
  let photo!: ImageData;
  let found: { id: number; hammingDistance: number; corners: { x: number; y: number }[] }[] = [];
  for (const size of [2000, 1600, 2600, 1300, 1000]) {
    photo = resize(bitmap, size);
    found = new AR.Detector({ dictionaryName: 'ARUCO_MIP_36h12' }).detect(photo);
    if (MARKERS.every((_, id) => found.some((m) => m.id === id))) break;
  }
  const points = MARKERS.map((_, id) => {
    const marker = found.find((m) => m.id === id);
    if (!marker) throw new Error('not all four corner squares were found. Retake it flat, in even light, with the whole page visible.');
    const c = marker.corners;
    return [c.reduce((s, q) => s + q.x, 0) / 4, c.reduce((s, q) => s + q.y, 0) / 4];
  });
  const H = homography(MARKERS.map((m) => [m.x + MARKER / 2, m.y + MARKER / 2]), points);

  const read = readQr(photo, H);
  // If the QR code is unreadable, the fifth square still gives the page number
  const mark = found.find((m) => m.id >= 10 && m.hammingDistance <= 2);
  let info: Info;
  if (!read) {
    if (!mark) throw new QrError(RETAKE);
    info = borrowed(mark.id - 9, known);
  } else if (read.data.startsWith('{')) {
    info = JSON.parse(read.data); // sheets made with the first version
  } else {
    const [id, ...rest] = read.data.split(',');
    const [p, t, f, n, c, r, g, a] = rest.map(Number);
    info = { id, p, t, f, n, c, r, g, a };
  }

  const { w, h, cells } = grid({ cols: info.c, rows: info.r, gap: info.g, ratio: info.a });
  const count = Math.min(cells.length, info.n - (info.p - 1) * cells.length);
  const outW = Math.round(info.a >= 1 ? 1280 : 1280 * info.a);
  const inset = 1;
  const recut = (i: number, a: Adjust) => {
    const cw = w - 2 * inset, ch = h - 2 * inset;
    const sw = cw / a.zoom, sh = ch / a.zoom;
    const x = cells[i].x + inset + (cw - sw) / 2 - a.x;
    const y = cells[i].y + inset + (ch - sh) / 2 - a.y;
    return cut(photo, H, x, y, sw, sh, outW).canvas.toDataURL('image/jpeg', 0.92);
  };
  const adjust = Array.from({ length: count }, () => NO_ADJUST);
  return { info, adjust, recut, frames: adjust.map((a, i) => recut(i, a)) };
}
