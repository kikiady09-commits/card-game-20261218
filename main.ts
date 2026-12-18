// Sigil Tide entrypoint (Node 22, standard library only).
// Hands the game in: copies this repository's game/ and screenshots/ folders to the
// output directory (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere) and writes
// dossier.json there with buildDossier from the vendored make.fun library, under the
// same caps the scorer applies. Run locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });

const shotsSource = join(repoRoot, 'screenshots');
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(shotsSource)) {
  cpSync(shotsSource, join(outputDir, 'screenshots'), { recursive: true });
}

// Caps mirror the bounty gate: dossier text budget, at most 4 screenshots of
// 256 KiB each, and the game tree limits (993 entries / 48 MiB / 1000-byte paths).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
console.log(`Sigil Tide: game/, screenshots/ and dossier.json written to ${outputDir}`);
