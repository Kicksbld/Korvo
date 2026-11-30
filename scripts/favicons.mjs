#!/usr/bin/env node
/* Génère les icônes du site (portfolio et page pro) à partir de
   scripts/icons/tournette.svg :
     src/app/icon.svg        onglets des navigateurs récents
     src/app/favicon.ico     16, 32 et 48 px (anciens navigateurs, Google)
     src/app/apple-icon.png  180 px, carré plein (iOS arrondit lui-même)

   Rendu avec Chrome sans interface (macOS par défaut).
   Usage : node scripts/favicons.mjs
   Autre Chrome : CHROME="/chemin/vers/chrome" node scripts/favicons.mjs */

import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const source = join(root, "scripts/icons/tournette.svg");
const app = join(root, "src/app");
const chrome = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const tmp = mkdtempSync(join(tmpdir(), "korvo-icons-"));

/** Rend un SVG (texte) en PNG transparent de size × size. */
function render(svg, size, name) {
  const html = join(tmp, `${name}.html`);
  const png = join(tmp, `${name}.png`);
  const inline = svg.replace("<svg ", `<svg width="${size}" height="${size}" `);
  writeFileSync(html, `<!doctype html><html><body style="margin:0;background:transparent">${inline}</body></html>`);
  execFileSync(chrome, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--default-background-color=00000000",
    `--window-size=${size},${size}`,
    `--screenshot=${png}`,
    `file://${html}`,
  ], { stdio: "ignore" });
  return readFileSync(png);
}

/** Fichier .ico qui embarque directement des PNG (accepté partout depuis Vista). */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, e);
    header.writeUInt8(size >= 256 ? 0 : size, e + 1);
    header.writeUInt8(0, e + 2);
    header.writeUInt8(0, e + 3);
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(data.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((im) => im.data)]);
}

try {
  const svg = readFileSync(source, "utf8");
  copyFileSync(source, join(app, "icon.svg"));

  const sizes = [16, 32, 48];
  writeFileSync(join(app, "favicon.ico"), ico(sizes.map((size) => ({ size, data: render(svg, size, `ico-${size}`) }))));

  // iOS pose son propre masque arrondi : on retire l'arrondi du fond.
  const square = svg.replace(' rx="14"', "");
  writeFileSync(join(app, "apple-icon.png"), render(square, 180, "apple"));

  console.log("icon.svg, favicon.ico (16/32/48), apple-icon.png (180) écrits dans src/app/");
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
