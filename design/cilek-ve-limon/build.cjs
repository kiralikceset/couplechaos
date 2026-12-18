const fs = require("fs"),
  esbuild = require("esbuild");
process.chdir(__dirname);
esbuild.buildSync({
  entryPoints: ["main.jsx"],
  outfile: "render.cjs",
  bundle: true,
  platform: "node",
  format: "cjs",
  jsx: "automatic",
  packages: "external",
});
const { screens, tokens } = require("./render.cjs");
fs.unlinkSync("render.cjs");
const doc =
  '<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Couple Chaos · Çilek ve Limon</title><link rel="stylesheet" href="../../client/public/fonts/fonts.css"><style>:root{' +
  tokens +
  "}</style>" +
  ["type", "core", "lobby", "round", "extras", "fit"]
    .map(t => '<link rel="stylesheet" href="' + t + '.css">')
    .join("") +
  "</head><body>" +
  screens +
  '<script src="wobble.js"></script></body></html>';
fs.writeFileSync("index.html", doc);
