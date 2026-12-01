// main.ts — hands STAR SALVAGE in for best-arcade-game-20261201-2000.
// Node standard library only; runs as-is on Node 22 (TypeScript stripped).
// It copies game/ and screenshots/ from this repository into
// $MAKEFUN_OUTPUT_DIR and writes /output/dossier.json with buildDossier
// from ./vendor/makefun-game.ts. It throws when MAKEFUN_OUTPUT_DIR is
// unset: there is no ./output fallback, and it never deletes anything.

import { chmodSync, copyFileSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// Paths resolve from this file, never from the working directory.
const REPO_ROOT = dirname(fileURLToPath(import.meta.url));

const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR;
if (OUT_DIR === undefined || OUT_DIR === '') {
  throw new Error('main.ts: MAKEFUN_OUTPUT_DIR is unset (the grader sets it to /output; locally, set it to a directory)');
}

// A chmod that can never break the run: the output dir may be root-owned.
function safeChmod(path: string, mode: number): void {
  try {
    chmodSync(path, mode);
  } catch {
    // The grader's /output is root-owned; a failed chmod is not fatal.
  }
}

// Copy one tree (game/ or screenshots/) into the output dir.
function copyTree(srcDir: string, destDir: string): void {
  mkdirSync(destDir, { recursive: true });
  safeChmod(destDir, 0o755);
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const src = join(srcDir, entry.name);
    const dest = join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyTree(src, dest);
    } else if (entry.isFile()) {
      copyFileSync(src, dest);
      safeChmod(dest, 0o644);
    } else {
      throw new Error(`main.ts: ${src} is not a plain file or directory`);
    }
  }
}

function main(): void {
  const gameSrc = join(REPO_ROOT, 'game');
  const shotsSrc = join(REPO_ROOT, 'screenshots');
  if (!statSync(gameSrc).isDirectory()) throw new Error('main.ts: game/ is missing from the repository');
  if (!statSync(shotsSrc).isDirectory()) throw new Error('main.ts: screenshots/ is missing from the repository');

  mkdirSync(OUT_DIR, { recursive: true });
  copyTree(gameSrc, join(OUT_DIR, 'game'));
  copyTree(shotsSrc, join(OUT_DIR, 'screenshots'));

  const dossier = buildDossier(OUT_DIR, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  const dossierPath = join(OUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  safeChmod(dossierPath, 0o644);
}

main();
