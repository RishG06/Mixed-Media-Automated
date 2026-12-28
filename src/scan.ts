import jsQR from 'jsqr';
import { AR } from 'js-aruco2/src/aruco.js';
import { grid, MARKER, MARKERS, QR } from './layout';

export interface Info { id: string; p: number; t: number; f: number; n: number; c: number; r: number; g: number; a: number }
export interface Page { info: Info; frames: string[] }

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

export async function scanPage(file: File): Promise<Page> {
  const bitmap = await load(file);
  // The corner detector can miss squares at one size and find them at another
  let photo!: ImageData;
  let found: { id: number; corners: { x: number; y: number }[] }[] = [];
  for (const size of [2000, 1600, 2600, 1300]) {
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

  const code = cut(photo, H, QR.x - 3, QR.y - 3, QR.size + 6, QR.size + 6, 440).pixels;
  const read = jsQR(code.data, code.width, code.height);
  if (!read) throw new Error('the QR code could not be read. Keep it clear of doodles and shadows, then retake.');
  let info: Info;
  if (read.data.startsWith('{')) {
    info = JSON.parse(read.data); // sheets made with the first version
  } else {
    const [id, ...rest] = read.data.split(',');
    const [p, t, f, n, c, r, g, a] = rest.map(Number);
    info = { id, p, t, f, n, c, r, g, a };
  }

  const { w, h, cells } = grid({ cols: info.c, rows: info.r, gap: info.g, ratio: info.a });
  const count = Math.min(cells.length, info.n - (info.p - 1) * cells.length);
  const outW = Math.round(info.a >= 1 ? 1280 : 1280 * info.a);
  const inset = 0.5;
  const frames = cells.slice(0, count).map((cell) =>
    cut(photo, H, cell.x + inset, cell.y + inset, w - 2 * inset, h - 2 * inset, outW).canvas.toDataURL('image/jpeg', 0.92));
  return { info, frames };
}
