# colour.ishh

A mixed media animation studio in the browser. Edit a short video, print its frames on A4, draw on them by hand, photograph the sheets and get your animation back.

No logins and no backend. Your videos and photos are processed on your own computer and are not uploaded.

## How it works

1. **Edit video:** cut your clips together.
2. **Make sheets:** turn the edit into printable A4 pages.
3. Print, draw and photograph the pages.
4. **Rebuild video:** turn the photos back into an animation with sound.

## Features

### Edit video

- Import video and audio with one button
- Video and its original audio appear as separate, linked clips
- Move, trim, split, duplicate and delete, with snapping and undo/redo
- Multiple video and audio tracks, with hide, mute and lock
- Waveforms, thumbnails, per-clip volume and mute
- Position, scale and rotation, with keyframes for position and scale
- 16:9, 9:16 or 1:1 frame
- Export to MP4, or **Move to Make sheets**

### Make sheets

- Use your edit or upload an MP4
- 16:9, 9:16, 1:1 or a custom shape
- 6, 8, 10 or 12 frames per second
- Layout presets, or set 1–4 columns, 1–8 rows and a 2–10 mm gap
- Live preview with frame count, sheet count and frame size
- PDF download with corner markers and a QR code

### Rebuild video

- Upload photos in any order (JPG, PNG or HEIC)
- Automatic perspective correction and cropping
- Missing pages are listed
- Fine-tune each frame's position and zoom, with the previous frame overlaid
- MP4 output, with sound from your edit or an uploaded MP4

## Getting started

You need [Node.js](https://nodejs.org) (LTS) and a current version of Chrome or Edge.

```bash
npm install
npm run dev
```

Open http://localhost:5173.

To make a production build:

```bash
npm run build
```

The static site is written to `dist/`.

## Printing and photographing

- Print on A4 at **100% / actual size**.
- Keep the corner squares and QR code clean. Anything drawn outside a frame is cut off.
- Photograph each page whole and flat, in even light.

## Keyboard shortcuts (editor)

| Key | Action |
|---|---|
| Space | Play / pause |
| ← / → | Step one frame |
| Home / End | Go to start / end |
| A | Select tool |
| B | Split at playhead |
| S | Toggle snapping |
| L | Link / unlink audio |
| M | Mute clip audio |
| Delete | Delete clip |
| Ctrl/⌘ + D | Duplicate |
| Ctrl/⌘ + Z | Undo |
| Ctrl/⌘ + Shift + Z | Redo |

## Limitations

- Projects are not saved. Refreshing the page loses your work, so download your MP4 and PDF.
- Editor export is 30 fps and renders frame by frame, so long videos take a while.
- If the browser can't encode AAC, the editor's MP4 uses Opus audio, which some players won't play.
- Rebuilding a video needs an internet connection to download the FFmpeg core.
- There is no manual corner selection. If a photo fails, retake it.

## Project structure

```
src/
  main.tsx      tabs and shared header
  editor/       video editor, timeline, inspector, MP4 export
  App.tsx       Make sheets
  Rebuild.tsx   Rebuild video
  layout.ts     page geometry shared by printing and cropping
  pdf.ts        PDF generation
  scan.ts       marker detection and cropping
  video.ts      video assembly
```

## Built with

React, TypeScript, Vite, WebCodecs, mp4-muxer, ffmpeg.wasm, pdf-lib, qrcode, jsQR, js-aruco2, heic2any, Lucide
