# Artem Jheleznov — Video Editor portfolio

Static site: `index.html`, `style.css`, `app.js`, `assets/`. No build step.

## Edit content
All videos live in the `VIDEOS` list at the top of `app.js`. To add one, copy a line and paste the Google Drive file id (the part after `/file/d/`). Make sure each Drive file is shared as **Anyone with the link → Viewer**, otherwise it won't play or show a thumbnail.

## Run locally
```
node tools/dev-server.mjs
```
then open http://localhost:8000

## Deploy on Render
1. Push this folder to a GitHub repo.
2. In Render: **New → Static Site**, pick the repo.
3. Build command: leave empty. Publish directory: `.`
4. Create. (Or use **New → Blueprint** — `render.yaml` is included.)

## Hover previews
Each card plays a 3-second muted clip from `assets/previews/<drive-id>.mp4` when hovered, like on YouTube.
Cards without a preview file just show the thumbnail.

Easiest way: run the local server, which adds a **Previews** button (bottom-left, local only)
that lists videos without a preview and generates them with one click:
```
node tools/dev-server.mjs
```
then open http://localhost:8000. The button never appears on the live site.

Or from the command line, after adding videos to `app.js` (needs ffmpeg on PATH):
```
node tools/make-previews.mjs
```
It reads the clip straight from Google Drive, so nothing is downloaded in full.
Shorts start at 0:01 and long-form at 0:20. To pick a different moment for one video,
add it to `START_OVERRIDES` in the script and run `node tools/make-previews.mjs <drive-id>`.
Use `--force` to redo all previews.
