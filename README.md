# colour.ishh

Turn a short video into printable frames, draw over them by hand, then photograph the pages and get your drawings back as an animation.

Everything happens in your browser. There are no accounts and no server, and your videos and photos are not uploaded anywhere.

## How it works

1. The app splits your video into frames and lays them out on A4 pages.
2. You print the pages and draw or paint on them.
3. You photograph each page. The app finds the corner squares, straightens the photo and cuts out every frame.
4. It joins the drawn frames into an MP4, with sound if you want it.

Each page carries a QR code that records the page order and layout, so you can upload photos in any order.

## Run it

You need [Node.js](https://nodejs.org) (a current LTS version).

```
git clone https://github.com/RishG06/Mixed-Media-Automated.git
cd Mixed-Media-Automated
npm install
npm run dev
```

Open http://localhost:5173.

## Use it

### 1. Make sheets
1. Choose an MP4 video (H.264). A short clip is best: 5 seconds at 6 fps is 30 drawings.
2. Pick a frame shape (16:9, 9:16, 1:1 or custom) and 6, 8, 10 or 12 frames per second.
3. Pick a sheet layout and the gap between frames. The preview updates as you go.
4. Click **Download PDF**.

### 2. Draw
- Print on A4 at 100% ("actual size").
- Draw inside the frames. Anything outside a frame is cut off.
- Keep the corner squares, the QR code and the bottom square clean.

### 3. Photograph
- Lay each page flat in even light, with the whole page in shot.
- Avoid shadows, glare and blur.

### 4. Rebuild video
1. Open **Rebuild video** and upload your photos (JPG, PNG or HEIC).
2. Optionally, add your original video to use its sound.
3. Click any frame to nudge or zoom it if it looks misaligned.
4. Click **Make video**, then **Download video**.

The first video you make needs an internet connection, to download the encoder.

## If a photo won't read

- **Corner squares not found:** retake it flat, with all four corners visible.
- **Code could not be read:** retake it closer and sharper. The app first tries to work out the page from the bottom square and your other sheets or your last PDF.
- **Different project:** the photo comes from a different PDF. All pages must come from the same download.

## Project status

Making sheets works. Rebuilding video from photos is still being tested.

Planned next:
1. Manual corner selection and optional shadow correction
2. Review screen and saving projects
3. Simple editor: trim, split, reorder, text and filters
4. Home page with a sample project, then deployment

Projects are not saved yet, so keep the page open while rebuilding.

## Code

Built with React, TypeScript, Vite, pdf-lib, qrcode, js-aruco2, jsQR, heic2any and ffmpeg.wasm.

| File | What it does |
|---|---|
| `src/App.tsx` | Make sheets screen |
| `src/Rebuild.tsx` | Rebuild video screen |
| `src/frames.ts` | Extracts frames from the video |
| `src/layout.ts` | Page positions, shared by printing and cropping |
| `src/pdf.ts` | Creates the PDF |
| `src/scan.ts` | Reads photos and crops frames |
| `src/video.ts` | Builds the MP4 |
| `src/theme.css` | Colours, fonts, spacing and animation timings |
| `src/styles.css` | Component styles |
| `src/scenes.tsx` | Pixel art animations |

Fonts load from Google Fonts. The full project spec is in `CLAUDE.md`.
