/**
 * Watermark Tool Agent
 *
 * Programmatic API:
 *   import { watermark } from './agent.mjs';
 *   const buffer = await watermark({ imagePath, language });
 *
 * CLI:
 *   node agent.mjs <input-image> [language] [output-path]
 *     language: English | Hindi | Marathi | Gujarati  (default: English)
 *     HEADLESS=0 to show the browser window (default: headless)
 */

import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';
import os from 'os';

const SITE = 'https://melody-pride-56150670.figma.site/';
export const VALID_LANGS = ['English', 'Hindi', 'Marathi', 'Gujarati'];

/**
 * Run the watermark flow against the live tool and return the resulting JPG bytes.
 *
 * @param {{imagePath: string, language?: string, log?: (msg: string) => void}} opts
 * @returns {Promise<Buffer>}
 */
export async function watermark({ imagePath, language = 'English', log = () => {} }) {
  if (!imagePath || !fs.existsSync(imagePath)) {
    throw new Error(`input image not found: ${imagePath}`);
  }
  if (!VALID_LANGS.includes(language)) {
    throw new Error(`language must be one of: ${VALID_LANGS.join(', ')}`);
  }

  const headless = process.env.HEADLESS !== '0';
  log(`launching browser (headless=${headless})`);

  const browser = await chromium.launch({
    headless,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();

  try {
    log(`navigating to ${SITE}`);
    await page.goto(SITE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    log(`uploading image: ${imagePath}`);
    const fileInputs = await page.locator('input[type="file"]').all();
    if (fileInputs.length === 0) throw new Error('no file inputs found on page');
    await fileInputs[0].setInputFiles(path.resolve(imagePath));

    await page.waitForSelector('button:has-text("Crop"):not([disabled])', { timeout: 20000 });
    log('image loaded into Cover mode');

    log(`selecting language: ${language}`);
    await page.locator('button[role="combobox"]').click();
    await page.locator(`[role="option"]:has-text("${language}")`).click();

    const downloadBtn = page.locator('button:has-text("Download JPG")');
    await downloadBtn.waitFor({ state: 'visible', timeout: 20000 });
    await page.waitForTimeout(1000);

    log('clicking Download JPG');
    const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'watermark-'));
    const tmpFile = path.join(tmpDir, 'out.jpg');

    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 30000 }),
      downloadBtn.click(),
    ]);
    await download.saveAs(tmpFile);

    const buf = await fs.promises.readFile(tmpFile);
    await fs.promises.rm(tmpDir, { recursive: true, force: true });
    log(`watermarked ${buf.length} bytes`);
    return buf;
  } finally {
    await browser.close();
  }
}

// CLI entry point
const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const [, , inputImage, language = 'English', outputPath] = process.argv;
  if (!inputImage) {
    console.error('Usage: node agent.mjs <input-image> [language] [output-path]');
    process.exit(1);
  }
  const out = outputPath || path.resolve(process.cwd(), `watermarked-${Date.now()}.jpg`);
  try {
    const buf = await watermark({
      imagePath: inputImage,
      language,
      log: (m) => console.error(`[agent] ${m}`),
    });
    await fs.promises.writeFile(out, buf);
    console.error(`[agent] saved to: ${out}`);
    console.log(out);
  } catch (err) {
    console.error('[agent] error:', err.message);
    process.exit(1);
  }
}
