// Lanternwood's hand-in: copy the game and its screenshots into the output
// directory the grader reads, then ask the kit's dossier builder to describe
// them, and write the dossier beside them. When the builder refuses — a
// screenshot too big, a file the game must not load — every refusal is
// printed and the run exits 1, so a bad hand-in is never silent.
//
// Run: node main.ts, with MAKEFUN_OUTPUT_DIR set to where the hand-in goes
// (the grader sets it; locally it defaults to /output).

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTree(name: string): void {
  const from = join(here, name);
  const to = join(outDir, name);
  if (!existsSync(from)) return;
  rmSync(to, { recursive: true, force: true });
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true });
}

copyTree('game');
copyTree('screenshots');

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.byteLength} bytes)`);
} catch (error) {
  if (error instanceof DossierError) {
    console.error('dossierRefusals');
    for (const refusal of error.refusals) {
      console.error(`- ${refusal}`);
    }
    process.exit(1);
  }
  throw error;
}
