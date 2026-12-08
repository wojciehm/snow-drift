import { build } from "esbuild";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gzipSync, brotliCompressSync } from "node:zlib";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const distDir = resolve(root, "dist");
const demoDir = resolve(root, "demo");

mkdirSync(distDir, { recursive: true });
mkdirSync(demoDir, { recursive: true });

const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
const banner = `/*! @wojcieh/snow-drift v${pkg.version} | MIT License | (c) 2026 Wojciech Marusiak (https://www.wojcieh.net) */`;

await Promise.all([
  build({
    entryPoints: [resolve(root, "src/snow-drift.js")],
    outfile: resolve(distDir, "snow-drift.js"),
    bundle: true,
    format: "esm",
    target: ["es2020"],
    banner: { js: banner },
  }),
  build({
    entryPoints: [resolve(root, "src/snow-drift.js")],
    outfile: resolve(distDir, "snow-drift.cjs"),
    bundle: true,
    format: "cjs",
    target: ["es2020"],
    banner: { js: banner },
  }),
  build({
    entryPoints: [resolve(root, "src/snow-drift.js")],
    outfile: resolve(distDir, "snow-drift.min.js"),
    bundle: true,
    minify: true,
    mangleProps: /^_[^_]/,
    format: "iife",
    globalName: "SnowDrift",
    target: ["es2020"],
    banner: { js: banner },
  }),
]);

copyFileSync(resolve(root, "src/snow-drift.d.ts"), resolve(distDir, "snow-drift.d.ts"));
copyFileSync(resolve(distDir, "snow-drift.min.js"), resolve(demoDir, "snow-drift.min.js"));
copyFileSync(resolve(root, "llms.txt"), resolve(demoDir, "llms.txt"));

const minBuf = readFileSync(resolve(distDir, "snow-drift.min.js"));
const hash8 = createHash("sha256").update(minBuf).digest("hex").slice(0, 8);
const demoHtmlPath = resolve(demoDir, "index.html");
const demoHtml = readFileSync(demoHtmlPath, "utf8")
  .replace(
    /src="\.\/snow-drift\.min\.js(?:\?v=[^"]*)?"/,
    `src="./snow-drift.min.js?v=${hash8}"`
  )
  .replace(
    /&lt;snow-drift&gt;\s*v\d+\.\d+\.\d+/,
    `&lt;snow-drift&gt; v${pkg.version}`
  );
writeFileSync(demoHtmlPath, demoHtml, "utf8");

const gzBuf = gzipSync(minBuf, { level: 9 });
const brBuf = brotliCompressSync(minBuf);

console.log(
  `Built snow-drift bundles: raw=${(minBuf.length / 1024).toFixed(2)} KB | gzip=${(
    gzBuf.length / 1024
  ).toFixed(2)} KB | brotli=${(brBuf.length / 1024).toFixed(2)} KB`
);
