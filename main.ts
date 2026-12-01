// Emberwild — hand-in program for make.fun's "Make the best survival game"
// (Node 22, standard library only). It copies this repository's game/ and
// screenshots/ into the grader's output folder and writes dossier.json, the
// summary the judge reads, with the vendored make.fun library.
//
// One rule shapes the whole file: the grader runs as a user who does not
// own the filesystem root, and /output is made for it before the program
// starts. So this program NEVER deletes the output folder itself — it only
// empties what is inside game/ and screenshots/ and recreates those two
// folders. Deleting /output and making it again fails with EACCES under
// the grader, and that exact mistake cost our last site entry its round.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Empty a directory's contents without removing the directory itself, so
// a folder the grader owns (like /output, or one of its children) stays
// owned by whoever made it. Returns how many entries were removed.
function emptyDir(dir: string): number {
  mkdirSync(dir, { recursive: true });
  let removed = 0;
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
    removed++;
  }
  return removed;
}

// Count the plain files under a directory, for the summary line.
function countFiles(dir: string): number {
  let total = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) stack.push(path);
      else if (entry.isFile()) total++;
    }
  }
  return total;
}

// Loose files left at the output root by an earlier run (a stale
// dossier, a stray log) are removed too — files only, never directories,
// and never the folder itself, which the grader owns.
function clearLooseRootFiles(dir: string): number {
  let removed = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name !== 'dossier.json') {
      rmSync(join(dir, entry.name), { force: true });
      removed++;
    }
  }
  return removed;
}

mkdirSync(out, { recursive: true });
clearLooseRootFiles(out);
emptyDir(join(out, 'game'));
emptyDir(join(out, 'screenshots'));
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The playable game starts at game/index.html — if it is missing or a
// stub, the hand-in looks complete but nothing plays. Require a real
// file (a thin shell that loads src/main.js is a few hundred bytes,
// so 256 is the floor that still catches an empty or stub file).
const INDEX_MIN_BYTES = 256;
const indexPath = join(out, 'game', 'index.html');
if (!existsSync(indexPath) || statSync(indexPath).size < INDEX_MIN_BYTES) {
  const indexBytes = existsSync(indexPath) ? statSync(indexPath).size : 0;
  console.error(`main.ts: game/index.html is missing or only ${indexBytes} bytes — the playable entry point must be at least ${INDEX_MIN_BYTES} bytes.`);
  process.exitCode = 1;
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes
// the bytes; the others refuse an entry the scorer would refuse — more
// than 4 screenshots or one over 256 KiB; more than 993 files in game/ or
// 48 MiB of game files in all, or a path under game/ over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

let dossierBytes = 0;
// The gate wants 3 or 4 screenshots, each a PNG or JPEG under 256 KiB.
// Check that here, before buildDossier, so a missing or oversized shot
// fails with our own words instead of a bare refusal from the library.
const shotNames = existsSync(join(out, 'screenshots'))
  ? readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort()
  : [];
// The gate only accepts PNG or JPEG screenshots. A stray .webp or .gif
// from a later capture would fail the dossier build with a bare refusal,
// so check extensions here with our own words before anything else.
const SHOT_EXTENSIONS = ['.png', '.jpg', '.jpeg'];
for (const name of shotNames) {
  if (!SHOT_EXTENSIONS.some((ext) => name.toLowerCase().endsWith(ext))) {
    console.error(`main.ts: screenshots/${name} is not a PNG or JPEG — the gate only accepts .png, .jpg, .jpeg.`);
    process.exitCode = 1;
  }
}
if (shotNames.length < 3 || shotNames.length > 4) {
  console.error(`main.ts: screenshots/ holds ${shotNames.length} images, need 3 or 4: ${shotNames.join(', ') || '(none)'}.`);
  process.exitCode = 1;
}
for (const name of shotNames) {
  const shotBytes = statSync(join(out, 'screenshots', name)).size;
  if (shotBytes > DOSSIER_MAX_BYTES) {
    console.error(`main.ts: screenshots/${name} is ${shotBytes} bytes, over the ${DOSSIER_MAX_BYTES} byte cap.`);
    process.exitCode = 1;
  }
}
if (process.exitCode === 1) {
  console.error('main.ts: fix the screenshots above, then run again.');
} else {
  try {
    const dossier = buildDossier(out, caps);
    writeFileSync(join(out, 'dossier.json'), dossier);
    dossierBytes = Buffer.byteLength(dossier, 'utf8');
  } catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; say plainly what it refused
  // and exit 1. The grader keeps a run's output from you, so a local run
  // (above) is where you read this before you submit.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(`main.ts: game files are capped at ${caps.game_max_files} files / ${caps.game_max_bytes} bytes, ` +
    `index.html at ${INDEX_HTML_MAX_BYTES} bytes, paths at ${GAME_PATH_MAX_BYTES} bytes, ` +
    `screenshots at ${DOSSIER_MAX_IMAGES} files / ${DOSSIER_MAX_BYTES} bytes each.`);
  process.exitCode = 1;
  }
}

if (process.exitCode !== 1) {
  const gameFiles = countFiles(join(out, 'game'));
  const dossierSize = statSync(join(out, 'dossier.json')).size;
  const shotLines = shotNames
    .map((name) => `  screenshots/${name} (${statSync(join(out, 'screenshots', name)).size} bytes)`)
    .join('\n');
  console.log(`Emberwild handed in to ${out}: ${gameFiles} game files, ${shotNames.length} screenshots, dossier.json ${dossierSize} bytes (${dossierBytes} written).`);
  console.log(shotLines);
}
