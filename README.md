# Artem Jheleznov — Video Editor portfolio

Static site: `index.html`, `style.css`, `app.js`, `assets/`. No build step.

## Edit content
All videos live in the `VIDEOS` list at the top of `app.js`. To add one, copy a line and paste the Google Drive file id (the part after `/file/d/`). Make sure each Drive file is shared as **Anyone with the link → Viewer**, otherwise it won't play or show a thumbnail.

## Run locally
```
python3 -m http.server 8000
```
then open http://localhost:8000

## Deploy on Render
1. Push this folder to a GitHub repo.
2. In Render: **New → Static Site**, pick the repo.
3. Build command: leave empty. Publish directory: `.`
4. Create. (Or use **New → Blueprint** — `render.yaml` is included.)

## Hover previews (optional)
Put a short muted MP4 in `assets/previews/`, named after the video's Drive id, e.g.
`assets/previews/1WpcgGln2euytrUNKoQx7dLABxDVSPrSO.mp4`. It plays when someone hovers the card.
Cards without a preview file just show the thumbnail.

Make one with ffmpeg (3 seconds starting at 0:05, 360px wide, no audio):
```
ffmpeg -ss 5 -t 3 -i input.mp4 -vf "scale=360:-2,fps=24" -an -c:v libx264 -crf 28 -preset veryfast -movflags +faststart -pix_fmt yuv420p 1WpcgGln2euytrUNKoQx7dLABxDVSPrSO.mp4
```
