// VEIN RUSH — main.ts
// Hands this entry in: copies game/ and screenshots/ from beside this file
// into $MAKEFUN_OUTPUT_DIR and writes dossier.json there with the vendored
// make.fun library. Node 22, standard library only, no build step.
//
//   MAKEFUN_OUTPUT_DIR=/tmp/vein-out ~/workspace/makefun/node22/node-v22.23.5-linux-x64/bin/node main.ts
//
// The output directory must come from the environment: without it the
// program refuses to run rather than guessing a location. It never deletes
// anything under the output directory; it only creates what it hands in.

import { chmodSync, closeSync, cpSync, existsSync, mkdirSync, openSync, readdirSync, readSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));

const outDir = process.env.MAKEFUN_OUTPUT_DIR;
if (!outDir) {
  throw new Error('main.ts: MAKEFUN_OUTPUT_DIR is not set — refusing to guess where to write');
}

// The scorer's caps for this bounty: the text budget shapes the dossier,
// the rest refuse an entry the scorer would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Make a directory and, right away, make it readable (0755). */
function makeDir(path: string): void {
  mkdirSync(path, { recursive: true });
  try {
    chmodSync(path, 0o755);
  } catch {
    // A filesystem that does not allow chmod: the files still go in.
  }
}

/** Give every plain file under a tree mode 0644, ignoring chmod failures. */
function chmodFiles0644(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) chmodFiles0644(path);
    else if (entry.isFile()) {
      try {
        chmodSync(path, 0o644);
      } catch {
        // Leave the file's mode as copied.
      }
    }
  }
}

makeDir(outDir);
makeDir(join(outDir, 'game'));
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
chmodFiles0644(join(outDir, 'game'));
makeDir(join(outDir, 'screenshots'));
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}
chmodFiles0644(join(outDir, 'screenshots'));

// The dossier is built from what was just copied, so it describes exactly
// what is handed in. buildDossier stops at its first refusal; the helper
// below re-checks the common ones so the operator sees all of them at once.
function listRefusals(dir: string): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    found.push('dossier: game/index.html is missing');
  }
  let entries = 0;
  const walk = (d: string): void => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      entries++;
      if (entry.isDirectory()) walk(join(d, entry.name));
    }
  };
  try {
    walk(gameDir);
  } catch {
    found.push('dossier: game/ cannot be read');
  }
  if (entries > 993) found.push(`dossier cap: game/ holds ${entries} entries (max 993)`);
  const shotsDir = join(dir, 'screenshots');
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) found.push(`dossier cap: screenshots/ holds ${shots.length} files (max 4)`);
    for (const name of shots) {
      const path = join(shotsDir, name);
      const size = statSync(path).size;
      if (size > 262144) found.push(`dossier cap: screenshots/${name} is ${size} bytes (max 262144)`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name} has a name outside letters, digits and . _ -`);
      }
    }
  } catch {
    found.push('dossier: screenshots/ cannot be read');
  }
  return found;
}

try {
  const dossier = buildDossier(outDir, caps);
  const dossierPath = join(outDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  try {
    chmodSync(dossierPath, 0o644);
  } catch {
    // Leave the file's mode as written.
  }
  console.log(`main.ts: handed in ${dossier.length} bytes of dossier to ${outDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = listRefusals(outDir);
  if (found.length === 0) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
  } else {
    console.error(`main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} reason${found.length === 1 ? '' : 's'}):`);
    for (const line of found) console.error(`  ${line}`);
    console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  }
  process.exitCode = 1;
}
