# Mixed media animation website

## Goal
Edit a short video, print its frames on A4, doodle on them, photograph the sheets and get the animation back. Built for personal use and as a resume project.

## Brand and look
- The website carries the brand name colour.ishh (written exactly like that).
- Light theme: light backgrounds and an airy, uncluttered feel.
- Detailed UI design will come later from the owner, who wants a specific look. Until then keep styling minimal, don't invent a visual identity, and keep colours, fonts and spacing in one theme file so they are easy to change.

## Decisions
- Used on a laptop. Phone photos are transferred to it and uploaded.
- One frame shape per project: 16:9 (default), 9:16, 1:1 or custom. Clips that don't match are cropped to it.
- The user chooses the sheet layout for each project.
- Doodles outside a frame are cut off.
- No logins, no backend. Everything runs in the browser.

## Assumptions (change if wrong)
- Original audio is added back to the final video.
- Frame rates offered: 6, 8, 10, 12.
- Output is MP4 in the project shape, 1280 px on the long side. Each frame is held for 1/fps seconds.

## Flow
1. Import MP4 clips.
2. Edit (phase 4) and preview the combined video. The user approves it.
3. Pick fps and preview the edit at that frame rate, with frame count shown. Then pick a layout, adjust the gap and preview the sheets, with sheet count shown.
4. Download a PDF of A4 sheets.
5. Print, doodle, photograph.
6. Upload photos. The site detects, straightens and crops them.
7. Review: every frame in order, with missing pages flagged and a retake option.
8. Preview and download the video.

## Editor
- Import multiple videos.
- Drag-and-drop timeline: trim start and end, split, delete, reorder.
- Crop and frame shape: choose the project shape, then position and zoom each clip inside it.
- Text overlays.
- Filters: black and white, contrast, saturation.
- Preview the combined edit. Undo and redo.
- Crop, text and filters are baked into the printed frames.
- Not in V1: transitions, keyframes, audio mixing, complex effects.
- Changing the edit, shape or fps after downloading a PDF creates a new version, so printed sheets still match the old one.

## Sheet layout (A4 portrait, 210 x 297 mm)
The user picks a preset or sets their own, with a live preview of every sheet before downloading.

| Preset | Frames per sheet |
|---|---|
| 3 columns x 6 rows | 18 |
| 2 columns x 5 rows | 10 |
| 2 columns x 4 rows | 8 |
| 4 columns x 2 rows (suits 9:16) | 8 |

- Controls: columns (1 to 4), rows (1 to 8), gap (2 to 10 mm).
- Frames keep the project shape (r = width / height) and are sized to fit a 188 x 250 mm area (x 11 to 199, y 28 to 278 mm): width = min((188 - (columns-1) x gap) / columns, ((250 - (rows-1) x gap) / rows) x r), height = width / r.
- Preview shows real frames, frame size in mm and sheet count, all updating live. Warn if either side of a frame is under 30 mm.
- Markers and QR code stay fixed, so no setting can cover them.
- Save the exact settings with each exported PDF. Cropping uses those, even if the user later changes the layout.
- Grid centred in that area.
- Four ArUco markers, 8 mm, one per corner, 8 mm from the edges.
- One QR code, 16 mm, top centre, clear of the grid and markers. It holds project ID, page number, page count and an ID for the saved layout settings.
- Page number also printed as readable text.
- Store all positions in one layout config used by both PDF generation and cropping.

## Scanning
- Accept JPG, PNG and HEIC (convert HEIC to JPG in the browser).
- Find the four markers, correct perspective, then crop by the layout config.
- Inset each crop by 0.5 mm to avoid white slivers.
- Order by QR data, never by upload order. Handle rotated photos.
- If markers or QR are not found, say which photo failed and why if known. Offer manual corner selection.
- Optional shadow correction, off by default. A toggle on the review screen shows before and after. It evens out shadows gently without washing out pencil or paint colour, and can be switched off again because the uncorrected crops are kept.

## Saving
- Save project (ID, original clips, edit timeline, frame shape, fps, layout, audio, original frames) in IndexedDB.
- Offer a project backup file, in case browser storage is cleared.

## Stack
React, TypeScript, Vite, pdf-lib, OpenCV.js, js-aruco2 (or similar), jsQR, ffmpeg.wasm. Static hosting.

## Build order
Finish and test each phase before starting the next.
1. Upload a finished MP4, extract frames, generate the PDF.
2. Upload photos, detect, crop, rebuild the video with audio. Test with a real printed and doodled sheet.
3. Review screen, saving, error handling.
4. Editor: trim, split, delete, reorder and crop first, then undo/redo, text, filters.
5. Home page with a sample project and before/after clip, then deploy.

## Done means
- A tilted phone photo crops with no visible white edges.
- Pages uploaded in any order play in the right sequence.
- Closing the browser and returning days later loses nothing.

## Status
- One site with three tabs: Edit video, Make sheets, Rebuild video. The editor can send its render to Make sheets.
- Phase 1 runs locally.
- Phase 2 written, not yet tested. Cropping uses its own perspective code instead of OpenCV.js. Manual corner selection is still to do (phase 3).
- The QR code holds the layout settings directly (id, page, total, fps, frame count, columns, rows, gap, ratio).
