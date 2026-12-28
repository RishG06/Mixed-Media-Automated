// All positions are in mm from the top left of an A4 page.
// Phase 2 must crop using this same file.
export const PAGE = { w: 210, h: 297 };
export const AREA = { x: 11, y: 28, w: 188, h: 250 };
export const MARKER = 8;
// Marker ids 0..3: top left, top right, bottom right, bottom left
export const MARKERS = [
  { x: 8, y: 8 }, { x: 194, y: 8 }, { x: 194, y: 281 }, { x: 8, y: 281 },
];
// Fifth square: its marker id is 10 + page index
export const PAGE_MARK = { x: 101, y: 281 };
export const QR = { x: 94, y: 3, size: 22 };

export interface Layout { cols: number; rows: number; gap: number; ratio: number }

export function grid({ cols, rows, gap, ratio }: Layout) {
  const w = Math.min((AREA.w - (cols - 1) * gap) / cols, ((AREA.h - (rows - 1) * gap) / rows) * ratio);
  const h = w / ratio;
  const left = AREA.x + (AREA.w - (cols * w + (cols - 1) * gap)) / 2;
  const top = AREA.y + (AREA.h - (rows * h + (rows - 1) * gap)) / 2;
  const cells = Array.from({ length: cols * rows }, (_, i) => ({
    x: left + (i % cols) * (w + gap),
    y: top + Math.floor(i / cols) * (h + gap),
  }));
  return { w, h, cells };
}
