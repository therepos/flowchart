#!/usr/bin/env node
/**
 * README.md:
 * - Shows the most recently modified image in /docs inline
 * - Lists all other images as links
 */
const fs = require("fs");
const path = require("path");

const repoRoot = process.cwd();
const docsDir = path.join(repoRoot, "docs");
const readmePath = path.join(repoRoot, "README.md");

const exts = new Set([".svg", ".png", ".jpg", ".jpeg", ".gif", ".webp"]);

function titleFromFilename(file) {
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

  const latest = images[0];
  const latestTitle = titleFromFilename(latest.name);

  // Show latest inline
  lines.push(`### Latest: ${latestTitle}`);
  lines.push(`![${latestTitle}](docs/${encodeURI(latest.name)})`);
  lines.push("");

  // Rest as links
  const rest = images.slice(1);
  if (rest.length) {
    lines.push("### Other diagrams");
    for (const img of rest) {
      const t = titleFromFilename(img.name);
      lines.push(`- [${t}](docs/${encodeURI(img.name)})`);
    }
    lines.push("");
  }

  fs.writeFileSync(readmePath, lines.join("\n").trimEnd() + "\n", "utf8");
  console.log(
    `README.md updated. Latest: ${latest.name}. Others: ${rest.length}`
  );
}

main();
