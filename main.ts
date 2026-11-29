// Gravity Works — the program that hands the game in to make.fun.
//
// It copies the game and its screenshots into the output directory and
// writes the dossier the judge reads. Node 22 standard library only: no
// network, no install, no build step.
//
// The grader runs this program twice and both runs must write the same
// bytes, so every step below is deterministic: the output directory is
// emptied first, entries are copied in sorted order, and the dossier is
// built from the finished output directory, never from the repository.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

/** The environment variable naming the output directory outside the grader. */
const OUTPUT_DIR_ENV = 'MAKEFUN_OUTPUT_DIR';
/** The output directory inside the grader. */
const GRADER_OUTPUT_DIR = '/output';

/** The caps the gate scores the dossier against (from the kit's RULES.txt). */
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
} as const;

/** The directory this file lives in: the repository root. */
function repoRoot(): string {
  return dirname(fileURLToPath(import.meta.url));
}

/** Where the hand-in goes: the environment's directory, or the grader's. */
function outputDir(): string {
  const named = process.env[OUTPUT_DIR_ENV];
  return resolve(named === undefined || named === '' ? GRADER_OUTPUT_DIR : named);
}

/** What one recursive copy moved. */
interface CopyTally {
  files: number;
  bytes: number;
}

/**
 * Copies a directory tree, plain files and directories only. Entries are
 * visited in sorted order so the copy is deterministic, and anything that
 * is neither a file nor a directory (a symlink, a socket) stops the run
 * with a clear error instead of silently landing in the hand-in.
 */
function copyTree(from: string, to: string, tally: CopyTally): void {
  mkdirSync(to, { recursive: true });
  const entries = readdirSync(from).sort();
  for (const name of entries) {
    const source = join(from, name);
    const target = join(to, name);
    const info = lstatSync(source);
    if (info.isDirectory()) {
      copyTree(source, target, tally);
    } else if (info.isFile()) {
      copyFileSync(source, target);
      tally.files += 1;
      tally.bytes += info.size;
    } else {
      throw new Error(`refusing to copy ${source}: not a plain file or directory`);
    }
  }
}

/** Empties a directory (creating it when missing) so a run starts clean. */
function emptyDir(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
}

/** Hands the game in: copies game/ and screenshots/, then writes dossier.json. */
function handIn(): void {
  const root = repoRoot();
  const out = outputDir();

  const gameDir = join(root, 'game');
  const shotsDir = join(root, 'screenshots');
  if (!existsSync(gameDir)) throw new Error(`no game/ directory in ${root}`);
  if (!existsSync(shotsDir)) throw new Error(`no screenshots/ directory in ${root}`);

  emptyDir(out);

  const gameTally: CopyTally = { files: 0, bytes: 0 };
  const shotsTally: CopyTally = { files: 0, bytes: 0 };
  copyTree(gameDir, join(out, 'game'), gameTally);
  copyTree(shotsDir, join(out, 'screenshots'), shotsTally);

  const dossier = buildDossier(out, DOSSIER_CAPS);
  writeFileSync(join(out, 'dossier.json'), dossier);

  // Fail loudly on a truncated or corrupted write instead of handing in
  // a dossier the gate would refuse: read it back and check its schema.
  const written = JSON.parse(readFileSync(join(out, 'dossier.json'), 'utf8')) as { schema?: unknown };
  if (written.schema !== 'makefun/dossier/v1') {
    throw new Error(`dossier.json: bad schema ${JSON.stringify(written.schema)}`);
  }

  console.log(`handed in to ${out}`);
  console.log(`game: ${gameTally.files} files, ${gameTally.bytes} bytes`);
  console.log(`screenshots: ${shotsTally.files} files, ${shotsTally.bytes} bytes`);
  console.log(`dossier.json: ${dossier.length} bytes`);
}

try {
  handIn();
} catch (err) {
  console.error(`main.ts: ${(err as Error).message}`);
  process.exit(1);
}
