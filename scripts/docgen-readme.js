#!/usr/bin/env node
/**
 * Regenerates README.md from images in /docs.
 * - Shows the most recently modified image inline
 * - Lists ALL images (including the latest) as links
 * Supports: .svg, .png, .jpg, .jpeg, .gif, .webp
 */
const fs = require("fs");
const path = require("path");

const repoRoot = process.cwd();
const docsDir = path.join(repoRoot, "docs");
const readmePath = path.join(repoRoot, "README.md");

const exts = new Set([".svg", ".png", ".jpg", ".jpeg", ".gif", ".webp"]);

function titleFromFilename(file) {
  // asset-disposal.svg -> Asset Disposal
  const base = path.basename(file, path.extname(file));
  return base
    .split(/[-_]+/g)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

function main() {
  if (!fs.existsSync(docsDir)) {
    console.error("docs/ folder not found");
    process.exit(1);
  }

  const images = fs
    .readdirSync(docsDir, { withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => d.name)
    .filter((f) => exts.has(path.extname(f).toLowerCase()))
    .map((name) => {
      const full = path.join(docsDir, name);
      const stat = fs.statSync(full);
      return { name, mtimeMs: stat.mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs); // newest first

  const lines = [];
  lines.push("## Diagrams");
  lines.push("");

  if (images.length === 0) {
    lines.push("_No diagrams found in docs/_");
    lines.push("");
    fs.writeFileSync(readmePath, lines.join("\n"), "utf8");
    console.log("README.md updated (no images).");
    return;
  }

  
// Prefer the latest .svg; if none, fall back to latest of any type
  const latestSvg = images.find((img) => img.ext === ".svg");
  const latest = latestSvg ?? images[0];

  const latestTitle = titleFromFilename(latest.name);
  const latestHref = `docs/${encodeURI(latest.name)}`;
  const cacheBust = `?v=${latest.mtimeMs}`; // cache-busting query for GitHub CDN

  // Latest inline (SVG preferred)
  lines.push(`### Latest: ${latestTitle}`);
  lines.push(`<img src="${latestHref}${cacheBust}" alt="${latestTitle}" width="700" />`);
  lines.push("");

  // Full list as links (including latest)
  lines.push("### Others");
  for (const img of images) {
    const t = titleFromFilename(img.name);
    lines.push(`- [${t}](docs/${encodeURI(img.name)})`);
  }
  lines.push("");

  // Resources
  lines.push("## Resources");
  lines.push("");
  lines.push("- [PlantUML](https://editor.plantuml.com/uml/)");
  lines.push("- [Mermaid](https://mermaid.live/)");
  lines.push("");

fs.writeFileSync(readmePath, lines.join("\n").trimEnd() + "\n", "utf8");
  console.log(
    `README.md updated. Latest: ${latest.name}. Total: ${images.length}`
  );
}

main();
