import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = path.join(ROOT, "recursos/ideias iniciais da masmorra/Práxis.png");
const OUTPUT = path.join(ROOT, "public/assets/praxis/praxis-mapa.webp");
const MAX_WIDTH = 1600;
const MAX_BYTES = 500000;
const CHROME_PATH = process.env.CHROME_PATH || "/usr/bin/google-chrome";

async function main() {
  let png;
  try {
    png = await readFile(SOURCE);
  } catch {
    throw new Error(`Imagem fonte não encontrada: ${SOURCE}. Coloque o mapa de Práxis nesse caminho e rode de novo.`);
  }

  const browser = await chromium.launch({ executablePath: CHROME_PATH, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage();
    let quality = 0.8;
    let webp;
    let outWidth;
    for (;;) {
      const { dataUrl, outWidth: w } = await page.evaluate(async ({ source, maxWidth, q }) => {
        const img = new Image();
        img.src = source;
        await img.decode();
        const width = Math.min(maxWidth, img.naturalWidth);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = Math.round(width * img.naturalHeight / img.naturalWidth);
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        return { dataUrl: canvas.toDataURL("image/webp", q), outWidth: width };
      }, { source: `data:image/png;base64,${png.toString("base64")}`, maxWidth: MAX_WIDTH, q: quality });
      if (!dataUrl.startsWith("data:image/webp")) throw new Error("O navegador não exportou WebP.");
      webp = Buffer.from(dataUrl.split(",")[1], "base64");
      outWidth = w;
      if (webp.length < MAX_BYTES) break;
      quality = Math.round((quality - 0.05) * 100) / 100;
      if (quality < 0.1) throw new Error("Não foi possível ficar abaixo de 500.000 bytes.");
    }
    await mkdir(path.dirname(OUTPUT), { recursive: true });
    await writeFile(OUTPUT, webp);
    console.log(`praxis-mapa.webp: ${webp.length} bytes, largura ${outWidth} px, qualidade ${quality}`);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
