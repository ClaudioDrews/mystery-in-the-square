/* The offline game must have every case, even those that the web page loads later. */
const fs = require('node:fs');
const path = require('node:path');

module.exports = function checkExport(game) {
    const packs = ['index', 'art', 'walk', 'cult', 'saucer', 'screening', 'cafe', 'finale'];
    const required = ['index.html', 'sound-worker.js', 'square/index.html', 'square/index.js',
        'square/cache.js', 'square/pace.js', 'square/index.wasm', ...packs.map(name => 'square/' + name + '.pck')];
    for (const file of required) {
        const info = fs.statSync(path.join(game, file), { throwIfNoEntry: false });
        if (!info?.isFile() || !info.size)
            throw Error(`Missing godot/${file}. Run npm run build:godot first.`);
    }
};
