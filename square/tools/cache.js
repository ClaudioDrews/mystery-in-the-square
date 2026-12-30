// The optional packs are copied to Godot's memory filesystem only for the selected case.
// The generated loader declares 'engine' in this window. web.sh fills in sizes and versions.
(function() {
    const packs = { /* @PACKS@ */ };
    const keys = { 'index.pck': '@PCK@', 'index.wasm': '@WASM@' };
    for (const [file, [key]] of Object.entries(packs)) keys[file] = key;
    const remote = /^https?:$/.test(location.protocol) && !/^(127\.0\.0\.1|localhost)$/.test(location.hostname);
    const get = window.fetch.bind(window);
    async function keep(store, url, copy) {
        try {
            await store.put(url.href, copy);
            for (const old of await store.keys())
                if (new URL(old.url).pathname === url.pathname && old.url !== url.href)
                    await store.delete(old);
        } catch { } // A full or disabled cache must not prevent play.
    }
    async function request(file, options, validate) {
        const url = new URL(file, location.href);
        if (remote) url.search = '?v=' + keys[file];
        let store;
        try {
            if (remote && window.caches) {
                store = await caches.open('mystery-square');
                const kept = await store.match(url.href);
                // The bridge asks for fresh files with 'retry'. The packs of a case are checked here instead.
                if (kept && (validate || !location.search.includes('retry'))) {
                    if (!validate) return kept;
                    try { return await validate(kept); }
                    catch { await store.delete(url.href); }
                }
            }
        } catch { store = null; }
        const answer = await get(url.href, options);
        const copy = store && answer.status === 200 && answer.clone();
        const result = validate ? await validate(answer) : answer;
        if (copy) keep(store, url, copy);
        return result;
    }
    if (remote) window.fetch = (what, options) =>
        typeof what === 'string' && Object.hasOwn(keys, what) ? request(what, options) : get(what, options);

    window.loadSquarePack = async name => {
        const file = name + '.pck';
        const [, size] = packs[file];
        const data = await request(file, {}, async response => {
            if (!response.ok) throw Error('HTTP ' + response.status);
            const bytes = new Uint8Array(await response.arrayBuffer());
            if (bytes.length !== size || String.fromCharCode(...bytes.subarray(0,4)) !== 'GDPC')
                throw Error(file);
            return bytes;
        });
        engine.copyToFS('/' + file, data);
    };
})();
