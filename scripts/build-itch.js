/* Pack godot/ into one ZIP for itch.io, to be sent by hand: this script publishes nothing.
 * Run npm run build:godot first. The first argument is another folder for the ZIP (default ~/Downloads).
 * itch.io takes at most 500 MB unpacked, 200 MB per file and 1000 files, with index.html at the top. */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const root = path.resolve(__dirname, '..'), game = path.join(root, 'godot'), MB = 1024 * 1024;
const { name, version } = require('../package.json');
const stop = why => { console.error(why); process.exit(1); };
for (const need of ['index.html', 'square/index.html', 'square/index.pck', 'square/index.wasm'])
    if (!fs.existsSync(path.join(game, need)))
        stop(`godot/${need} is missing. Run npm run build:godot first.`);
const files = fs.readdirSync(game, { recursive: true }).filter(f => fs.statSync(path.join(game, f)).isFile());
const sizes = files.map(f => fs.statSync(path.join(game, f)).size), total = sizes.reduce((a, b) => a + b, 0);
if (files.length > 1000 || total > 500 * MB || Math.max(...sizes) > 200 * MB)
    stop('Too large for itch.io.');
// A key that slipped into the build must never leave this computer.
const SECRET = /sk-(?:or-v1-|ant-|proj-)?[A-Za-z0-9_-]{24,}|AIza[A-Za-z0-9_-]{30,}|gh[pousr]_[A-Za-z0-9]{30,}/;
for (const f of files.filter(f => /\.(html|js)$/.test(f)))
    if (SECRET.test(fs.readFileSync(path.join(game, f), 'utf8')) || fs.readFileSync(path.join(game, f), 'utf8').includes(os.homedir()))
        stop(`godot/${f} seems to hold a key or a path of this computer. Nothing was packed.`);
const out = path.join(path.resolve(process.argv[2] || path.join(os.homedir(), 'Downloads')), `${name}-${version}-itch.zip`);
if (fs.existsSync(out))
    stop(`${out} already exists. Move it away first.`);
execFileSync('zip', ['-q', '-X', out, ...files.sort()], { cwd: game, stdio: 'inherit' });
console.log(`${out}: ${files.length} files, ${Math.round(total / MB)} MB unpacked, ${Math.round(fs.statSync(out).size / MB)} MB to download`);
