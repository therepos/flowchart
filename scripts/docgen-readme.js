#!/usr/bin/env node
/**
 * Auto-generates README.md from images in /docs.
 *
 * Shows:
 * - Latest diagram (prefers newest SVG; otherwise newest supported image)
 * - List of all diagrams with links
 * - Resources section (PlantUML + Mermaid playgrounds)
 *
 * "Latest" is determined by the most recent git commit that touched the file.
 * No git root lookup: runs git commands from process.cwd() and targets docs/<file>.
 * Falls back to filesystem mtime if git is unavailable or file is untracked.
 *
 * Supports: .svg, .png, .jpg, .jpeg, .gif, .webp
 */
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
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}

function gitLastCommitMs(relPosixPath) {
  try {
    const out = execFileSync(
      "git",
      ["log", "-1", "--format=%ct", "--", relPosixPath],
      { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
    ).trim();
    const sec = Number(out);
    return Number.isFinite(sec) ? sec * 1000 : null;
  } catch {
    return null;
  }
}

function buildInventory() {
  if (!fs.existsSync(docsDir)) return [];

  return fs
    .readdirSync(docsDir, { withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => d.name)
    .filter((name) => exts.has(path.extname(name).toLowerCase()))
    .map((name) => {
      const full = path.join(docsDir, name);
      const stat = fs.statSync(full);
      const ext = path.extname(name).toLowerCase();

      // IMPORTANT: git path should be posix and relative to repoRoot
      const rel = `docs/${name}`.replaceAll("\\", "/");
      const commitMs = gitLastCommitMs(rel);

      // sort by commit time when available, else filesystem mtime
      const sortKeyMs = commitMs ?? stat.mtimeMs;

      return { name, ext, sortKeyMs, cacheKeyMs: sortKeyMs };
    })
    .sort((a, b) => b.sortKeyMs - a.sortKeyMs);
}

function pickLatest(images) {
  if (images.length === 0) return null;
  // list is already newest-first, so the first SVG found is the newest SVG
  return images.find((img) => img.ext === ".svg") ?? images[0];
}

function writeReadme(images, latest) {
  const lines = [];

  lines.push("## Diagrams", "");

  if (!latest) {
    lines.push("_No diagrams found in docs/_", "");
  } else {
    const latestTitle = titleFromFilename(latest.name);
    const latestHref = `docs/${encodeURI(latest.name)}`;
    const cacheBust = `?v=${latest.cacheKeyMs}`;

    lines.push(`### Latest: ${latestTitle}`);
    lines.push(`<img src="${latestHref}${cacheBust}" alt="${latestTitle}" width="700" />`);
    lines.push("");

    lines.push("### All diagrams");
    for (const img of images) {
      const t = titleFromFilename(img.name);
      lines.push(`- [${t}](docs/${encodeURI(img.name)})`);
    }
    lines.push("");
  }

  lines.push("## Resources", "");
  lines.push("- [PlantUML Playground](https://editor.plantuml.com/uml/)");
  lines.push("- [Mermaid Playground](https://mermaid.live/)");
  lines.push("");

  fs.writeFileSync(readmePath, lines.join("\n"), "utf8");
}

function main() {
  const images = buildInventory();
  const latest = pickLatest(images);
  writeReadme(images, latest);

  console.log(
    latest
      ? `README.md updated. Latest: ${latest.name}. Total: ${images.length}`
      : "README.md updated (no images)."
  )
