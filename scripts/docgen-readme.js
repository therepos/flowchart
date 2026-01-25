#!/usr/bin/env node
/**
 * Regenerates README.md from images in /docs.
 * Includes .svg, .png, .jpg, .jpeg, .gif, .webp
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

  const files = fs
    .readdirSync(docsDir, { withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => d.name)
    .filter((f) => exts.has(path.extname(f).toLowerCase()))
    .sort((a, b) => a.localeCompare(b));

  const lines = [];
  lines.push("## Diagrams");
  lines.push("");

  // You can group later by subfolders or naming rules if you want.
  for (const f of files) {
    const title = titleFromFilename(f);
    lines.push(`### ${title}`);
    lines.push(`![${title}](docs/${encodeURI(f)})`);
    lines.push("");
  }

  const out = lines.join("\n").trimEnd() + "\n";
  fs.writeFileSync(readmePath, out, "utf8");
  console.log(`README.md updated with ${files.length} image(s).`);
}

main();
