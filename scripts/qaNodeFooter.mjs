import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const appUrl = new URL(process.env.QA_APP_URL || "http://localhost:5173/megadungeon/");
const browser = await chromium.launch({
  executablePath: process.env.QA_CHROME || "/usr/bin/google-chrome",
  args: ["--no-sandbox"]
});

async function measureFooter(viewport) {
  const page = await browser.newPage({ viewport });
  try {
    await page.route("**/node-footer-qa.html", route => route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width, initial-scale=1"><body></body></html>'
    }));
    await page.goto(new URL("node-footer-qa.html", appUrl).href);

    return await page.evaluate(async () => {
      await import("./src/styles.css");
      await import("./src/controls.css");
      const footer = document.createElement("footer");
      footer.id = "nodeDialogFooter";
      footer.className = "modal-footer";
      footer.style.width = "360px";
      document.body.appendChild(footer);

      function button(className, icon, text) {
        const control = document.createElement("button");
        control.type = "button";
        control.className = `icon-button ${className}`;
        const image = new Image();
        image.src = `assets/icons/${icon}.svg`;
        image.alt = "";
        const label = document.createElement("span");
        label.textContent = text;
        control.append(image, label);
        return control;
      }

      const climate = button("modal-page-toggle is-return-toggle", "earth-arrow-left", "Clima e terreno");
      const map = button("modal-tactical-map-toggle", "game-icons--treasure-map", "Mapa tático");
      const combat = button("modal-page-toggle is-combat-toggle", "winged-sword", "Criaturas");
      const middle = rect => rect.left + rect.width / 2;

      footer.replaceChildren(climate, map, combat);
      const allButtons = [
        ["Clima e terreno à esquerda", climate.getBoundingClientRect().left - footer.getBoundingClientRect().left],
        ["Mapa tático no centro", middle(map.getBoundingClientRect()) - middle(footer.getBoundingClientRect())],
        ["Criaturas à direita", combat.getBoundingClientRect().right - footer.getBoundingClientRect().right]
      ];

      footer.replaceChildren(map);
      const mapOnly = middle(map.getBoundingClientRect()) - middle(footer.getBoundingClientRect());

      footer.replaceChildren(climate, combat);
      const withoutMap = [
        climate.getBoundingClientRect().left - footer.getBoundingClientRect().left,
        combat.getBoundingClientRect().right - footer.getBoundingClientRect().right
      ];
      return [
        ...allButtons.map(([label, distance]) => [label, [distance]]),
        ["Apenas Mapa tático no centro", [mapOnly]],
        ["Clima e terreno e Criaturas nas extremidades, sem mapa", withoutMap]
      ];
    });
  } finally {
    await page.close();
  }
}

try {
  const failures = [];
  for (const viewport of [{ width: 1138, height: 712 }, { width: 712, height: 1138 }]) {
    const checks = await measureFooter(viewport);
    for (const [label, distances] of checks) {
      try {
        assert.ok(distances.every(distance => Math.abs(distance) <= 2),
          `${viewport.width}×${viewport.height} · ${label} · desvios: ${distances.join(", ")} px`);
      } catch (error) {
        failures.push(error.message);
      }
    }
  }
  assert.deepEqual(failures, [], "Alinhamento do rodapé dentro da tolerância de 2 px");
  console.log("QA node footer OK (5 verificações em cada orientação)");
} finally {
  await browser.close();
}
