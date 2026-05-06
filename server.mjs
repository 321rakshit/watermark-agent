import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { fileURLToPath } from 'url';
import { watermark, VALID_LANGS } from './agent.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 8080;

const upload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB
});

const app = express();

app.get('/healthz', (_req, res) => res.send('ok'));

app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use(express.static(path.join(__dirname, 'public')));

/**
 * POST /api/watermark
 *   multipart/form-data:
 *     image: file (required)
 *     language: "English" | "Hindi" | "Marathi" | "Gujarati" (optional, default: English)
 *
 *   200 image/jpeg — the watermarked file
 *   4xx application/json { error }
 */
app.post('/api/watermark', upload.single('image'), async (req, res) => {
  const cleanup = () => {
    if (req.file?.path) fs.promises.unlink(req.file.path).catch(() => {});
  };

  try {
    if (!req.file) return res.status(400).json({ error: 'image file is required (multipart field "image")' });

    const language = req.body.language || 'English';
    if (!VALID_LANGS.includes(language)) {
      cleanup();
      return res.status(400).json({ error: `language must be one of: ${VALID_LANGS.join(', ')}` });
    }

    console.log(`[req] ${req.file.originalname} (${req.file.size} bytes) lang=${language}`);

    const buf = await watermark({
      imagePath: req.file.path,
      language,
      log: (m) => console.log(`  ${m}`),
    });

    res.set({
      'Content-Type': 'image/jpeg',
      'Content-Disposition': `attachment; filename="watermarked-${Date.now()}.jpg"`,
      'Content-Length': buf.length,
    });
    res.send(buf);
  } catch (err) {
    console.error('[err]', err);
    res.status(500).json({ error: err.message });
  } finally {
    cleanup();
  }
});

app.listen(PORT, () => {
  console.log(`Watermark API listening on :${PORT}`);
});
