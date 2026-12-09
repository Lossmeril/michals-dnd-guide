// Turns the sticker originals (assets-src/stickers/<Folder>/*.png) into small
// WebPs for the cover editor: public/img/new-web/stickers/<folder>/<nnn>.webp
// (512 px) and .../thumbs/<nnn>.webp (160 px), transparent edges trimmed, and
// writes lib/rules/stickerCatalogue.json. Run: node scripts/convert-stickers.mjs
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const SRC = "assets-src/stickers";
const OUT = "public/img/new-web/stickers";
/** Folder on disk → id and names */
const FOLDERS = {
  "Manuscript Stickers": { id: "manuscript", name: "Manuscript |cs| Iluminace" },
};

const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true });
const catalogue = [];

for (const [dir, { id, name }] of Object.entries(FOLDERS)) {
  const files = (await readdir(path.join(SRC, dir))).filter((f) => /\.(png|webp|jpe?g)$/i.test(f)).sort(natural);
  const out = path.join(OUT, id);
  await rm(out, { recursive: true, force: true });
  await mkdir(path.join(out, "thumbs"), { recursive: true });
  const stickers = [];
  for (const [i, f] of files.entries()) {
    const n = String(i + 1).padStart(3, "0");
    const trimmed = await sharp(path.join(SRC, dir, f)).trim({ threshold: 1 }).toBuffer();
    const full = await sharp(trimmed)
      .resize(512, 512, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82, alphaQuality: 90 })
      .toBuffer({ resolveWithObject: true });
    await writeFile(path.join(out, `${n}.webp`), full.data);
    await sharp(trimmed)
      .resize(160, 160, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 75 })
      .toFile(path.join(out, "thumbs", `${n}.webp`));
    // The shape (width / height) lets the cover place it before it loads
    stickers.push({ n, ratio: +(full.info.width / full.info.height).toFixed(3) });
  }
  catalogue.push({ id, name, stickers });
  console.log(`${dir}: ${files.length}`);
}

await writeFile("lib/rules/stickerCatalogue.json", JSON.stringify(catalogue, null, 1) + "\n");
