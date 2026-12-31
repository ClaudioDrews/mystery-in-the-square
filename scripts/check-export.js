/* The offline game must have every case, even those that the web page loads later. */
const fs = require('node:fs');
const path = require('node:path');

module.exports = function checkExport(game) {
    const packs = ['index', 'art', 'walk', 'cult', 'saucer', 'screening', 'cafe', 'finale'];
    const required = ['index.html', 'sound-worker.js', 'icon.png', 'icon-512.png', 'icon-small.png',
        ...['tall', 'wide'].flatMap(shape => ['pt-BR', 'en'].map(language => `loading/${shape}.${language}.webp`)),
        'square/index.html', 'square/index.js',
        'square/cache.js', 'square/pace.js', 'square/index.wasm', ...packs.map(name => 'square/' + name + '.pck')];
    for (const file of required) {
        const info = fs.statSync(path.join(game, file), { throwIfNoEntry: false });
        if (!info?.isFile() || !info.size)
            throw Error(`Missing godot/${file}. Run npm run build:godot first.`);
    }
};
