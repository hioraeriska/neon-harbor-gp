// Neon Harbor GP — hand-in program. Copies the playable game and its
// screenshots into the output directory and writes the dossier the
// judge reads, using the kit's own library unchanged.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

for (const required of ['game/index.html', 'screenshots']) {
  if (!existsSync(join(here, required))) {
    throw new Error(`neon-harbor-gp: missing ${required} beside main.ts`);
  }
}
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`neon-harbor-gp: dossier ${dossier.length} bytes written to ${out}`);
