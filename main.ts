// Lantern Hedge hand-in (Node 22, standard library only).
//
// The entry is the static game in game/ plus its screenshots. This program
// copies both beside the grader's output folder and writes dossier.json
// with the kit's own buildDossier, so the dossier the judge reads is byte
// for byte the one the gate rebuilds. Locally, MAKEFUN_OUTPUT_DIR stands
// in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps this bounty grades under: at most 4 screenshots of 256 KiB,
// game/ within 993 entries and 48 MiB, paths within 1,000 UTF-8 bytes,
// and the dossier text within 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  const shots = existsSync(join(here, 'screenshots')) ? readdirSync(join(here, 'screenshots')).length : 0;
  console.log(`Lantern Hedge: game/, ${shots} screenshot(s) and dossier.json written to`, out);
} catch (err) {
  console.error('Lantern Hedge: dossier refused —', err instanceof Error ? err.message : err);
  process.exit(1);
}
