// Bundle the square into one script, dist/world.js, that defines window.PracaWorld.
// scripts/build.js inlines it into the game's single HTML file.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
// The bundle carries the notices of the MIT code in it, as that licence asks of every copy.
const notice = (name, file) => `${name}\n\n${readFileSync(file, 'utf8').trim()}`;
const banner = `/*!\n${[notice('Noxe Pixel Engine', 'NOXE-LICENSE'), notice('three.js', 'node_modules/three/LICENSE')].join('\n\n---\n\n')}\n*/`;
const out = await build({ entryPoints: ['src/api.js'], bundle: true, format: 'iife', globalName: 'PracaWorld', minify: true, write: false, legalComments: 'inline', banner: { js: banner }, target: 'es2020' });
mkdirSync('dist', { recursive: true });
writeFileSync('dist/world.js', out.outputFiles[0].text);
console.log(`dist/world.js ${(out.outputFiles[0].text.length / 1024).toFixed(0)} KB`);
