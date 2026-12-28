// Keeps the two large files of the square in the browser. Its own cache may forget them, or ask for them
// again on every visit. The keys change with the files; tools/web.sh writes them.
(function() {
    const KEYS = { 'index.pck': '@PCK@', 'index.wasm': '@WASM@' }, STORE = 'mystery-square';
    // On this computer there is nothing to download.
    if (!window.caches || !/^https?:$/.test(location.protocol) || /^(127\.0\.0\.1|localhost)$/.test(location.hostname))
        return;
    const get = window.fetch.bind(window);
    async function keep(store, url, copy) {
        try {
            for (const old of await store.keys())
                if (new URL(old.url).pathname === url.pathname && old.url !== url.href)
                    await store.delete(old);
            await store.put(url.href, copy);
        }
        catch (e) { } // no room: it is downloaded again next time
    }
    window.fetch = async (what, options) => {
        const key = typeof what === 'string' && KEYS[what.split('/').pop()];
        if (!key)
            return get(what, options);
        const url = new URL(what, location.href);
        url.search = '?v=' + key;
        let store = null;
        try {
            store = await window.caches.open(STORE);
            const kept = await store.match(url.href);
            if (kept)
                return kept;
        }
        catch (e) {
            store = null;
        }
        const answer = await get(url.href, options);
        if (store && answer.ok)
            keep(store, url, answer.clone());
        return answer;
    };
})();
