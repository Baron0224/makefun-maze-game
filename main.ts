// Emberway hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output
// directory and writes dossier.json with the official make.fun library,
// so the judge reads exactly the game that ships. Output files are made
// world-readable (0644) and directories 0755, the output root itself
// left alone. Two runs write the same bytes: the copy is verbatim and
// buildDossier is deterministic.
//
// Local check:  MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));

// Make every handed-in file readable by the scorer's other user.
function makeReadable(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      chmodSync(path, 0o755);
      makeReadable(path);
    } else if (entry.isFile()) {
      chmodSync(path, 0o644);
    }
  }
}
makeReadable(join(out, 'game'));
makeReadable(join(out, 'screenshots'));
chmodSync(join(out, 'dossier.json'), 0o644);
console.log('Emberway handed in: game/, screenshots/ and dossier.json written.');
