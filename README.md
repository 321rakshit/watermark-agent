# Watermark Agent

A small web service that wraps the [DB A.I. Watermark Compositor](https://melody-pride-56150670.figma.site/) so you can call it as an HTTP API.

Under the hood it drives a real browser (Playwright + Chromium), uploads your image into Cover mode, picks a language, clicks **Download JPG**, and streams the resulting file back.

## Web UI

Open the deployed URL in a browser, drop in an image, pick a language, click generate.

## API

```
POST /api/watermark
  Content-Type: multipart/form-data
    image:    file (required, max 15 MB)
    language: "English" | "Hindi" | "Marathi" | "Gujarati"  (default: English)

→ 200 image/jpeg
→ 4xx application/json { "error": "..." }
```

### curl

```bash
curl -X POST https://YOUR-DEPLOY.fly.dev/api/watermark \
  -F image=@/path/to/cover.jpg \
  -F language=English \
  --output watermarked.jpg
```

### Node

```js
import fs from 'fs';
const form = new FormData();
form.append('image', new Blob([fs.readFileSync('./cover.jpg')]), 'cover.jpg');
form.append('language', 'English');

const res = await fetch('https://YOUR-DEPLOY.fly.dev/api/watermark', {
  method: 'POST',
  body: form,
});
const buf = Buffer.from(await res.arrayBuffer());
fs.writeFileSync('./watermarked.jpg', buf);
```

## Run locally

```bash
npm install
npx playwright install chromium
npm start
# → http://localhost:8080
```

## Deploy to Fly.io

```bash
brew install flyctl    # one-time
fly auth login         # one-time
fly launch --copy-config --no-deploy   # creates the app
fly deploy
```

Each request takes ~15–25s (browser cold start + page load + render + download). Fly machines auto-stop when idle (configured in `fly.toml`) so you only pay for active time.

## Notes

- This is a thin scraper of someone else's site. If their UI changes, the agent breaks.
- No auth or rate limiting — add it before sharing widely.
- CLI usage of just the agent: `node agent.mjs <image> [language] [output]`.
