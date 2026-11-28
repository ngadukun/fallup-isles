/**
 * Fallup Isles: build the playable game into game/.
 *
 * The game's source lives in web/ as plain, dependency-free files (index.html plus classic scripts), so the
 * finished build is simply that tree copied to game/. Nothing is bundled or transpiled at play time: double-click
 * game/index.html and it runs offline in Chrome.
 *
 * Run with: node main.ts
 */
import { cpSync, existsSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GAME_PATH_MAX_BYTES,
  INDEX_HTML,
  INDEX_HTML_MAX_BYTES,
  readGameTree,
} from './vendor/makefun-game.ts';

const ROOT = dirname(fileURLToPath(import.meta.url));
const WEB_DIR = join(ROOT, 'web');
const GAME_DIR = join(ROOT, 'game');

const GAME_MAX_FILES = 200;
const GAME_MAX_BYTES = 4 * 1024 * 1024;

function fail(message: string): never {
  console.error(`build failed: ${message}`);
  process.exit(1);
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

  // A clean build every time: no stale files left behind from an earlier run.
  rmSync(GAME_DIR, { recursive: true, force: true });
  cpSync(WEB_DIR, GAME_DIR, { recursive: true });

  // Validate the finished output with the kit's own reader, so the tree obeys the same rules a hand-in does.
  const tree = readGameTree(GAME_DIR, {
    game_max_files: GAME_MAX_FILES,
    game_max_bytes: GAME_MAX_BYTES,
    game_path_max_bytes: GAME_PATH_MAX_BYTES,
  });

  const indexPath = join(GAME_DIR, INDEX_HTML);
  const indexFile = tree.files.find((file) => file.path === INDEX_HTML);
  if (!indexFile) fail(`game/${INDEX_HTML} was not written`);
  if (indexFile.bytes > INDEX_HTML_MAX_BYTES) {
    fail(`game/${INDEX_HTML} is ${indexFile.bytes} bytes, over the ${INDEX_HTML_MAX_BYTES}-byte limit`);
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

  const sources = tree.files.filter((file) => file.cls === 'source');
  const images = tree.files.length - sources.length;
  console.log('Fallup Isles built into game/');
  console.log(`  files:  ${tree.files.length} (${sources.length} source, ${images} other)`);
  console.log(`  bytes:  ${tree.totalBytes}`);
  console.log(`  entry:  game/${INDEX_HTML}`);
  console.log(`  scripts: ${scriptRefs.join(', ')}`);
  console.log('Open game/index.html in Chrome to play.');
}

main();
