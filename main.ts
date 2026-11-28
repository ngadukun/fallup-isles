/**
 * Fallup Isles: build the playable game and hand it in.
 *
 * The game's source lives in web/ as plain, dependency-free files (index.html plus classic scripts), so the
 * finished build is simply that tree copied to game/. Nothing is bundled or transpiled at play time: double-click
 * game/index.html and it runs offline in Chrome.
 *
 * `node main.ts` writes game/ beside the sources. With MAKEFUN_OUTPUT_DIR set (as the grader does), it instead
 * writes game/ and screenshots/ into that directory and builds dossier.json there, leaving the read-only checkout
 * untouched. The kit's reader validates the finished tree either way.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  readGameTree,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const ROOT = dirname(fileURLToPath(import.meta.url));
const WEB_DIR = join(ROOT, 'web');
const GAME_DIR = join(ROOT, 'game');
const SHOTS_DIR = join(ROOT, 'screenshots');

const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ? resolve(process.env.MAKEFUN_OUTPUT_DIR) : null;
const TARGET_DIR = OUTPUT_DIR ? join(OUTPUT_DIR, 'game') : GAME_DIR;

const GAME_MAX_FILES = 200;
const GAME_MAX_BYTES = 4 * 1024 * 1024;

/* The scorer's own dossier caps: four screenshots of at most 256 KiB, and a generous game tree. */
const DOSSIER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: GAME_PATH_MAX_BYTES,
};

function fail(message: string): never {
  console.error(`build failed: ${message}`);
  process.exit(1);
}

function copyGame(): void {
  rmSync(TARGET_DIR, { recursive: true, force: true });
  cpSync(WEB_DIR, TARGET_DIR, { recursive: true });
}

function main(): void {
  if (!existsSync(join(ROOT, 'LICENSE'))) {
    fail('missing LICENSE at the repository root (the hand-in needs the MIT license text)');
  }
  if (!existsSync(join(WEB_DIR, INDEX_HTML))) {
    fail(`missing ${relative(ROOT, join(WEB_DIR, INDEX_HTML))}; the game source should live in web/`);
  }
  if (!statSync(join(WEB_DIR, INDEX_HTML)).isFile()) {
    fail(`${relative(ROOT, join(WEB_DIR, INDEX_HTML))} is not a file`);
  }

  if (OUTPUT_DIR) {
    mkdirSync(OUTPUT_DIR, { recursive: true });
    copyGame();
    const shotTarget = join(OUTPUT_DIR, 'screenshots');
    rmSync(shotTarget, { recursive: true, force: true });
    if (existsSync(SHOTS_DIR)) {
      cpSync(SHOTS_DIR, shotTarget, { recursive: true });
    } else {
      fail('missing screenshots/; the hand-in needs its real renders');
    }
  } else {
    /* A clean build every time: no stale files left behind from an earlier run. */
    copyGame();
  }

  // Validate the finished output with the kit's own reader, so the tree obeys the same rules a hand-in does.
  const tree = readGameTree(TARGET_DIR, {
    game_max_files: GAME_MAX_FILES,
    game_max_bytes: GAME_MAX_BYTES,
    game_path_max_bytes: GAME_PATH_MAX_BYTES,
  });

  const indexPath = join(TARGET_DIR, INDEX_HTML);
  const indexFile = tree.files.find((file) => file.path === INDEX_HTML);
  if (!indexFile) fail(`${relative(ROOT, indexPath)} was not written`);
  if (indexFile.bytes > INDEX_HTML_MAX_BYTES) {
    fail(`${relative(ROOT, indexPath)} is ${indexFile.bytes} bytes, over the ${INDEX_HTML_MAX_BYTES}-byte limit`);
  }

  // Every same-folder script the page asks for must really be in the build.
  const html = readFileSync(indexPath, 'utf8');
  const scriptRefs = [...html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)].map((match) => match[1]);
  if (scriptRefs.length === 0) fail('game/index.html loads no scripts');

  const paths = new Set(tree.files.map((file) => file.path));
  for (const ref of scriptRefs) {
    if (/^[a-z]+:/i.test(ref) || ref.startsWith('//')) {
      fail(`game/index.html loads ${ref}, which is not a local file`);
    }
    const clean = ref.replace(/^\.\//, '');
    if (!paths.has(clean)) fail(`game/index.html loads ${ref}, but game/${clean} is missing`);
    if (!clean.endsWith('.js')) fail(`game/index.html loads ${ref}, which is not a script file`);
  }

  if (OUTPUT_DIR) {
    try {
      writeFileSync(join(OUTPUT_DIR, 'dossier.json'), buildDossier(OUTPUT_DIR, DOSSIER_CAPS));
    } catch (err) {
      if (err instanceof DossierError) fail(`dossier: ${err.message}`);
      throw err;
    }
  }

  const sources = tree.files.filter((file) => file.cls === 'source');
  const images = tree.files.length - sources.length;
  console.log('Fallup Isles built into ' + relative(ROOT, TARGET_DIR));
  console.log(`  files:  ${tree.files.length} (${sources.length} source, ${images} other)`);
  console.log(`  bytes:  ${tree.totalBytes}`);
  console.log(`  entry:  ${relative(ROOT, indexPath)}`);
  console.log(`  scripts: ${scriptRefs.join(', ')}`);
  if (OUTPUT_DIR) console.log(`  dossier: ${relative(ROOT, join(OUTPUT_DIR, 'dossier.json'))}`);
  console.log('Open game/index.html in Chrome to play.');
}

main();
