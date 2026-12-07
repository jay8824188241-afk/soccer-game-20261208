// Neon Harbor FC — hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ folders to the output
// directory (/output in the grader, or MAKEFUN_OUTPUT_DIR locally) and
// writes dossier.json there with the vendored make.fun library, so the
// judge reads the same summary the gate rebuilds.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyHandInFolders(): void {
  const gameDir = join(repoRoot, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    console.error('Neon Harbor FC: game/index.html is missing, nothing to hand in');
    process.exitCode = 1;
    return;
  }
  mkdirSync(outputDir, { recursive: true });
  cpSync(gameDir, join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shotsDir = join(repoRoot, 'screenshots');
  if (existsSync(shotsDir)) {
    cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });
  }
}

function writeDossier(): void {
  if (process.exitCode === 1) return;
  const caps: DossierCaps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
  try {
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
    console.log('Neon Harbor FC: game/, screenshots/ and dossier.json written to ' + outputDir);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error('Neon Harbor FC: dossier refused: ' + err.message);
    process.exitCode = 1;
  }
}

copyHandInFolders();
writeDossier();
