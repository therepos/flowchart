#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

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

// returns unix seconds (number) or null
function gitLastCommitUnixSeconds(relPath) {
  try {
    // %ct = committer date, unix timestamp (seconds)
    const out = execFileSync("git", ["log", "-1", "--format=%ct", "--", relPath], {
      cwd: repoRoot,
      stdio: ["ignore", "pipe", "ignore"],
      encoding: "utf8",
    }).trim();
    if (!out) return null;
    const n = Number(out);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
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
      const ext = path.extname(name).toLowerCase();

      const rel = path.posix.join("docs", name); // git wants forward slashes
      const commitSec = gitLastCommitUnixSeconds(rel); // seconds
      const sortKeyMs = (commitSec ?? Math.floor(stat.mtimeMs / 1000)) * 1000;

      return { name, ext, sortKeyMs, mtimeMs: stat.mtimeMs };
    })
    .sort((a, b) => b.sortKeyMs - a.sortKeyMs); // newest by git commit time

  const lines = ["## Diagrams", ""];

  if (images.length === 0) {
    lines.push("_No diagrams found in docs/_", "");
    fs.writeFileSync(readmePath, lines.join("\n"), "utf8");
    console.log("README.md updated (no images).");
    return;
  }

  // Prefer newest SVG by *commit time* (since list already sorted by sortKeyMs)
  const latestSvg = images.find((img) => img.ext === ".svg");
  const latest = latestSvg ?? images[0];

  const latestTitle = titleFromFilename(latest.name);
  const latestHref = `docs/${encodeURI(latest.name)}`;

  // Cache-bust with commit-based key (more stable than mtime)
  const cacheBust = `?v=${latest.sortKeyMs}`;

  lines.push(`### Latest: ${latestTitle}`);
  lines.push(`<img src="${latestHref}${cacheBust}" alt="${latestTitle}" width="700" />`);
  lines.push("");

  lines.push("### Others");
  for (const img of images) {
    const t = titleFromFilename(img.name);
    lines.push(`- [${t}](docs/${encodeURI(img.name)})`);
  }
  lines.push("");

  lines.push("## Resources", "");
  lines.push("- [PlantUML](https://editor.plantuml.com/uml/)");
  lines.push("- [Mermaid](https://mermaid.live/)", "");

  fs.writeFileSync(readmePath, lines.join("\n").trimEnd() + "\n", "utf8");
  console.log(`README.md updated. Latest: ${latest.name}. Total: ${images.length}`);
}

main();
