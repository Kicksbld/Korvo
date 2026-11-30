#!/usr/bin/env node
/* Génère les images d'aperçu (Open Graph) de la page pro :
   public/pro/og/fr.jpg et public/pro/og/en.jpg (1200 × 630).

   Rend scripts/og/pro.html avec Chrome sans interface, puis convertit en JPEG
   avec sips (macOS). Les polices viennent de Google Fonts : il faut du réseau.

   Usage : node scripts/og-images.mjs
   Autre Chrome : CHROME="/chemin/vers/chrome" node scripts/og-images.mjs */

import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = resolve(import.meta.dirname, "..");
const template = pathToFileURL(join(root, "scripts/og/pro.html")).href;
const outDir = join(root, "public/pro/og");
const chrome = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const tmp = mkdtempSync(join(tmpdir(), "korvo-og-"));

try {
  for (const lang of ["fr", "en"]) {
    const png = join(tmp, `${lang}.png`);
    execFileSync(chrome, [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--allow-file-access-from-files",
      "--force-device-scale-factor=1",
      "--virtual-time-budget=10000",
      "--window-size=1200,630",
      `--screenshot=${png}`,
      `${template}?lang=${lang}`,
    ], { stdio: "ignore" });

    const jpg = join(outDir, `${lang}.jpg`);
    execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "85", png, "--out", jpg], { stdio: "ignore" });
    const kb = Math.round(statSync(jpg).size / 1024);
    console.log(`${lang}.jpg  ${kb} Ko${kb > 300 ? "  ⚠ plus de 300 Ko : WhatsApp risque de ne pas l'afficher" : ""}`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
