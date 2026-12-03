import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REF_DIR = path.join(ROOT, "recursos/ideias para faixas de andares futuros/31-40/referencias");
const OUT_DIR = path.join(ROOT, "public/assets/planes");
const CHROME_PATH = process.env.CHROME_PATH || "/usr/bin/google-chrome";

const HALL_WIDTH = 1536;
const HALL_MAX_BYTES = 260000;
const FIRE_CROP = { x: 48, y: 470, width: 134, height: 84, scale: 4 };

async function encodeWebp(page, pngBuffer, { maxWidth, crop = null, maxBytes = null, initialQuality = 0.8 }) {
  let quality = initialQuality;
  for (;;) {
    const { dataUrl, outWidth, outHeight } = await page.evaluate(
      async ({ source, targetWidth, cropRect, q }) => {
        const img = new Image();
        img.src = source;
        await img.decode();
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingQuality = "high";
        if (cropRect) {
          canvas.width = cropRect.width * cropRect.scale;
          canvas.height = cropRect.height * cropRect.scale;
          ctx.drawImage(
            img,
            cropRect.x,
            cropRect.y,
            cropRect.width,
            cropRect.height,
            0,
            0,
            canvas.width,
            canvas.height
          );
        } else {
          const width = Math.min(targetWidth, img.naturalWidth);
          canvas.width = width;
          canvas.height = Math.round((width * img.naturalHeight) / img.naturalWidth);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }
        return {
          dataUrl: canvas.toDataURL("image/webp", q),
          outWidth: canvas.width,
          outHeight: canvas.height
        };
      },
      {
        source: `data:image/png;base64,${pngBuffer.toString("base64")}`,
        targetWidth: maxWidth,
        cropRect: crop,
        q: quality
      }
    );
    if (!dataUrl.startsWith("data:image/webp")) throw new Error("O navegador não exportou WebP.");
    const webp = Buffer.from(dataUrl.split(",")[1], "base64");
    if (!maxBytes || webp.length <= maxBytes) {
      return { webp, outWidth, outHeight, quality };
    }
    quality = Math.round((quality - 0.05) * 100) / 100;
    if (quality < 0.1) throw new Error(`Não foi possível ficar abaixo de ${maxBytes} bytes.`);
  }
}

async function main() {
  const closedPng = await readFile(path.join(REF_DIR, "salao-portas-fechadas.png"));
  const openPng = await readFile(path.join(REF_DIR, "salao-portas-abertas.png"));

  const browser = await chromium.launch({ executablePath: CHROME_PATH, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage();
    await mkdir(OUT_DIR, { recursive: true });

    const closed = await encodeWebp(page, closedPng, { maxWidth: HALL_WIDTH, maxBytes: HALL_MAX_BYTES });
    await writeFile(path.join(OUT_DIR, "salao-fechado.webp"), closed.webp);
    console.log(`salao-fechado.webp: ${closed.webp.length} bytes, ${closed.outWidth}x${closed.outHeight}, q=${closed.quality}`);

    const open = await encodeWebp(page, openPng, { maxWidth: HALL_WIDTH, maxBytes: HALL_MAX_BYTES });
    await writeFile(path.join(OUT_DIR, "salao-aberto.webp"), open.webp);
    console.log(`salao-aberto.webp: ${open.webp.length} bytes, ${open.outWidth}x${open.outHeight}, q=${open.quality}`);

    const fire = await encodeWebp(page, openPng, { crop: FIRE_CROP });
    await writeFile(path.join(OUT_DIR, "paisagem-fogo.webp"), fire.webp);
    console.log(`paisagem-fogo.webp: ${fire.webp.length} bytes, ${fire.outWidth}x${fire.outHeight}, q=${fire.quality}`);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
