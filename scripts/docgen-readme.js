#!/usr/bin/env node
/**
 * Regenerates README.md from images in /docs.
 * - Shows the most recently changed image inline (by git commit time)
 * - Prefers the most recently changed .svg for inline display (if any)
 * - Lists ALL images (including the latest) as links
 * Supports: .svg, .png, .jpg, .jpeg, .gif, .webp
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const exts = new Set([".svg", ".png", ".jpg", ".jpeg", ".gif", ".webp"]);

function titleFromFilename(file) {
  const base = path.basename(file, path.extname(file));
  return base
    .split(/[-_]+/g)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

function gitRootDir() {
  try {
    return execFileSync("git", ["rev-parse", "--show-toplevel"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return process.cwd();
  }
}

function toPosix(p) {
  return p.split(path.sep).join(path.posix.sep);
}

// returns unix seconds (number) or null
function gitLastCommitUnixSeconds(repoRoot, relPathPosix) {
  try {
    const out = execFileSync(
      "git",
      ["log", "-1", "--format=%ct", "--", relPathPosix],
      { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
    ).trim();
    if (!out) return null;
    const n = Number(out);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

function main() {
  const repoRoot = gitRootDir();
  const docsDir = path.join(repoRoot, "docs");
  const readmePath = path.join(repoRoot, "README.md");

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

      // path relative to git repo root, using forward slashes (important on Windows)
      const rel = toPosix(path.relative(repoRoot, full)); // e.g. docs/procurement.svg

      const commitSec = gitLastCommitUnixSeconds(repoRoot, rel); // seconds
      const sortKeyMs = (commitSec ?? Math.floor(stat.mtimeMs / 1000)) * 1000;

      return { name, ext, rel, sortKeyMs, mtimeMs: stat.mtimeMs, commitSec };
    })
    .sort((a, b) => b.sortKeyMs - a.sortKeyMs); // newest first (by git time, fallback mtime)

  const lines = [];
  lines.push("## Diagrams", "");

  if (images.length === 0) {
    lines.push("_No diagrams found in docs/_", "");
    fs.writeFileSync(readmePath, lines.join("\n"), "utf8");
    console.log("README.md updated (no images).");
    return;
  }

  // Prefer newest SVG (by git time due to sorting)
  const latestSvg = images.find((img) => img.ext === ".svg");
  const latest = latestSvg ?? images[0];

  const latestTitle = titleFromFilename(latest.name);
  const latestHref = `docs/${encodeURI(latest.name)}`;

  // cache bust by git time when available, else mtime
  const cacheBust = `?v=${latest.sortKeyMs}`;

  lines.push(`### Latest: ${latestTitle}`);
  lines.push(
    `<img src="${latestHref}${cacheBust}" alt="${latestTitle}" width="700" />`
  );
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
  console.log(
    `README.md updated. Latest: ${latest.name}. Total: ${images.length}`
  );
}

main();
