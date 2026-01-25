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

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const DOCS_DIR = path.join(process.cwd(), "docs");
const README_PATH = path.join(process.cwd(), "README.md");

const SUPPORTED = new Set([".svg", ".png", ".jpg", ".jpeg", ".gif", ".webp"]);

function isSupported(file) {
  return SUPPORTED.has(path.extname(file).toLowerCase());
}

function safeStat(p) {
  try {
    return fs.statSync(p);
  } catch {
    return null;
  }
}

function gitLastTouchedEpochSeconds(relPathFromCwd) {
  // Use `git log` for the specific path, no repo-root lookup.
  // Returns epoch seconds (number) or null if git unavailable/untracked/no commits.
  try {
    const out = execFileSync(
      "git",
      ["log", "-1", "--format=%ct", "--", relPathFromCwd],
      { cwd: process.cwd(), stdio: ["ignore", "pipe", "ignore"] }
    )
      .toString()
      .trim();

    if (!out) return null;
    const n = Number(out);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

function fileEpochSecondsFallback(absPath) {
  const st = safeStat(absPath);
  if (!st) return null;
  return Math.floor(st.mtimeMs / 1000);
}

function getDiagramMeta(filename) {
  const abs = path.join(DOCS_DIR, filename);
  const rel = path.posix.join("docs", filename); // for git + markdown links

  const gitTs = gitLastTouchedEpochSeconds(rel);
  const fsTs = fileEpochSecondsFallback(abs);

  return {
    filename,
    relPath: rel,
    ext: path.extname(filename).toLowerCase(),
    touchedAt: gitTs ?? fsTs ?? 0,
    source: gitTs != null ? "git" : "fs",
  };
}

function listDocsImages() {
  const st = safeStat(DOCS_DIR);
  if (!st || !st.isDirectory()) return [];

  return fs
    .readdirSync(DOCS_DIR)
    .filter((f) => {
      const abs = path.join(DOCS_DIR, f);
      const s = safeStat(abs);
      return s && s.isFile() && isSupported(f);
    })
    .sort((a, b) => a.localeCompare(b));
}

function pickLatest(diagrams) {
  if (diagrams.length === 0) return null;

  // Sort by touchedAt desc; tie-breaker: prefer svg; then name asc for stability.
  const sorted = [...diagrams].sort((a, b) => {
    if (b.touchedAt !== a.touchedAt) return b.touchedAt - a.touchedAt;

    const aSvg = a.ext === ".svg" ? 1 : 0;
    const bSvg = b.ext === ".svg" ? 1 : 0;
    if (bSvg !== aSvg) return bSvg - aSvg;

    return a.filename.localeCompare(b.filename);
  });

  // If the top isn't an svg, but there exists an svg with the same max timestamp,
  // choose the svg (matches “prefers newest SVG; otherwise newest supported image”).
  const maxTs = sorted[0].touchedAt;
  const svgAtMax = sorted.find((d) => d.touchedAt === maxTs && d.ext === ".svg");
  return svgAtMax ?? sorted[0];
}

function mdImage(relPath, alt) {
  return `![${alt}](${relPath})`;
}

function mdLink(text, relPath) {
  return `[${text}](${relPath})`;
}

function generateReadme(diagramsMeta) {
  const latest = pickLatest(diagramsMeta);

  const lines = [];
  lines.push("# Diagrams");
  lines.push("");

  if (!latest) {
    lines.push("_No diagrams found in `docs/`._");
    lines.push("");
  } else {
    lines.push("## Latest");
    lines.push("");
    lines.push(mdImage(latest.relPath, latest.filename));
    lines.push("");
    lines.push(
      `> Latest determined by ${
        latest.source === "git" ? "git commit time" : "filesystem mtime"
      }: **${latest.filename}**`
    );
    lines.push("");
  }

  lines.push("## All diagrams");
  lines.push("");

  if (diagramsMeta.length === 0) {
    lines.push("_None_");
  } else {
    for (const d of diagramsMeta.sort((a, b) => a.filename.localeCompare(b.filename))) {
      lines.push(`- ${mdLink(d.filename, d.relPath)}`);
    }
  }
  lines.push("");

  lines.push("## Resources");
  lines.push("");
  lines.push("- PlantUML: https://www.plantuml.com/plantuml/");
  lines.push("- Mermaid Live Editor: https://mermaid.live/");
  lines.push("");

  return lines.join("\n");
}

function main() {
  const files = listDocsImages();
  const meta = files.map(getDiagramMeta);

  const content = generateReadme(meta);
  fs.writeFileSync(README_PATH, content, "utf8");

  // Small, useful output.
  const latest = pickLatest(meta);
  const latestMsg = latest ? `Latest: ${latest.filename}` : "Latest: (none)";
  console.log(`Wrote README.md (${meta.length} diagram(s)). ${latestMsg}`);
}

main();
