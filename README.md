# colour.ishh: mixed media animation

Turn a video into printable frames, draw on them by hand, and (soon) turn the drawings back into an animation.

## Video editor
Timeline editing with linked audio, transforms and keyframes. Export to MP4, or send the edit to Make sheets.

## What works now (phase 1)
- Upload an MP4 (H.264)
- Choose frame shape (16:9, 9:16, 1:1 or custom) and 6, 8, 10 or 12 fps
- Pick a sheet layout and gap, with a live preview
- Download an A4 PDF with corner markers and a QR code for later cropping

## Also working (phase 2, being tested)
- Upload photos of drawn sheets in any order, crop the frames and rebuild the video with sound

## Coming next
1. Manual corner selection and optional shadow correction
2. Review screen and saving
3. Editor: text and filters
4. Home page with a sample project, then deployment

## Run it
You need [Node.js](https://nodejs.org).

```
npm install
npm run dev
```

Open http://localhost:5173. Print the PDF on A4 at 100% ("actual size").

## Built with
React, TypeScript, Vite, pdf-lib, qrcode, js-aruco2

Videos are processed in your browser and are not uploaded anywhere.

The full project spec is in `CLAUDE.md`.
