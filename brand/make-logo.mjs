import sharp from "sharp";
import { readFileSync } from "node:fs";

const svg = readFileSync(new URL("./logo.svg", import.meta.url));

// 400x400 — square, well above LinkedIn's 100px minimum.
await sharp(svg).resize(400, 400).png().toFile(
  new URL("./postpilot-logo-400.png", import.meta.url).pathname.replace(/^\//, ""),
);
console.log("wrote postpilot-logo-400.png");
