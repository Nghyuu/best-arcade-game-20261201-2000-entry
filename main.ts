// NEON BREAKER hand-in.
//
// This program stages the finished game for grading. It copies the game/
// folder and the screenshots/ folder that sit next to this file into the
// output directory, then asks the kit's dossier builder to describe the
// bundle and saves that description as dossier.json in the output dir.
// It never deletes anything and never changes permissions.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// The folder this file lives in, so the run works from any working directory.
const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Every file and folder below a directory, depth-first.
function walk(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    found.push(p);
    if (entry.isDirectory()) found.push(...walk(p));
  }
  return found;
}

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const NAME_OK = /^[A-Za-z0-9._-]{1,128}$/;

// When the dossier builder refuses the bundle, look at the staged output
// ourselves and list every problem we can spot, one per line.
function diagnose(root: string): string[] {
  const problems: string[] = [];

  const gameDir = join(root, 'game');
  if (!existsSync(gameDir) || !statSync(gameDir).isDirectory()) {
    problems.push('game/ is missing or is not a directory');
  } else {
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) {
      problems.push('game/index.html is missing');
    } else if (statSync(index).size > 1024 * 1024) {
      problems.push('game/index.html is over 1 MiB');
    }
    const entries = walk(gameDir);
    if (entries.length > 993) {
      problems.push('game/ holds ' + entries.length + ' files and folders (limit 993)');
    }
    let total = 0;
    for (const p of entries) {
      if (statSync(p).isFile()) total += statSync(p).size;
      if (Buffer.byteLength(p, 'utf8') > 1000) {
        problems.push('path over 1000 bytes: ' + p);
      }
    }
    if (total > 48 * 1024 * 1024) {
      problems.push('game/ files total ' + total + ' bytes (limit 48 MiB)');
    }
  }

  const shotsDir = join(root, 'screenshots');
  if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) {
    problems.push('screenshots/ is missing or is not a directory');
  } else {
    const shots = readdirSync(shotsDir).filter((n) => statSync(join(shotsDir, n)).isFile());
    if (shots.length === 0) problems.push('screenshots/ is empty');
    if (shots.length > 4) problems.push(shots.length + ' screenshots (limit 4)');
    for (const name of shots) {
      if (!NAME_OK.test(name) || name.startsWith('.') || name.startsWith('-')) {
        problems.push('bad screenshot name: ' + name);
      }
      const p = join(shotsDir, name);
      if (statSync(p).size > 256 * 1024) {
        problems.push('screenshot over 256 KiB: ' + name);
      }
      const head = readFileSync(p).subarray(0, 8);
      const isPng = head.length >= 8 && head.equals(PNG_MAGIC);
      const isJpeg = head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) {
        problems.push('screenshot is neither PNG nor JPEG: ' + name);
      }
    }
  }

  return problems;
}

function main(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });

  const shotsSrc = join(here, 'screenshots');
  if (existsSync(shotsSrc)) {
    mkdirSync(join(out, 'screenshots'), { recursive: true });
    cpSync(shotsSrc, join(out, 'screenshots'), { recursive: true });
  }

  try {
    const dossier = buildDossier(out, CAPS);
    writeFileSync(join(out, 'dossier.json'), dossier);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error('dossier refused: ' + err.message);
      for (const line of diagnose(out)) console.error(' - ' + line);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
