/* Optional browser regressions on the built page, godot/index.html. See docs/DEVELOPMENT.md. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const game = path.resolve(__dirname, '../godot'), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname), file = path.join(game, name.endsWith('/') ? name + 'index.html' : name);
    if (!file.startsWith(game + path.sep) || !fs.existsSync(file))
        return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
});
let home = process.env.PAGE;
/** These tests are about the page. Godot, which is slow without a graphics card, stays out except in square() and recovery(). */
const withoutGodot = page => page.route(/\/square\//, route => route.fulfill({
    contentType: 'text/html',
    body: `<canvas></canvas><script>
        window.Engine = {};
        window.loadSquarePack = async () => {};
        const timer = setInterval(() => { if (parent.PracaHost.frame()) clearInterval(timer); }, 50);
    </script>`,
}));
const state = page => page.evaluate(() => JSON.parse(PracaHost.state()));

/** Godot itself starts, takes the state of the game and draws it. */
async function square(browser) {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(home + '#en');
    assert.ok(await page.evaluate(() => Loading.on && document.querySelector('#loading img').alt === Localization.t('layout.mystery_in_the_square_0')), 'a picture covers the page while the square is loaded');
    await page.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
    assert.ok(await page.evaluate(() => performance.getEntriesByType('resource').some(r => /loading\/(tall|wide)\.en\.webp$/.test(r.name))), 'the picture in the language of the page');
    await page.waitForFunction(() => document.getElementById('loadNote').hidden && !document.querySelector('.world3d').textContent, null, { timeout: 90000 });
    await page.click('#bTour');
    await page.click('#bBriefOk');
    assert.deepEqual(errors, []);
    await page.close();
    console.log('PASS: the square drawn by Godot');
}

/** Opened from disk there is no square: the page says so. */
async function disk(browser) {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(path.join(game, 'index.html')).href + '#pt-BR');
    assert.ok(await page.locator('#loadNote.bad').isVisible());
    assert.equal(await page.locator('#loadNote').textContent(), await page.evaluate(() => Localization.t('ui.square_disk')));
    await page.close();
    console.log('PASS: opened from disk');
}

// An explicit challenge leaves the first draw alone. A failed write must not repeat it.
async function valentineDraw(browser) {
    const page = await browser.newPage();
    await withoutGodot(page);
    await page.goto(home + '#en');
    const draws = await page.evaluate(() => {
        const ids = [], create = Stories.create, NativeDate = Date;
        Stories.create = (id, ui) => { ids.push(id); return create(id, ui); };
        for (const [m, d] of [[2, 14], [6, 12]]) {
            window.Date = class extends NativeDate { constructor(...args) { super(...(args.length ? args : [2027, m - 1, d])); } };
            if (m === 6) {
                const set = Storage.prototype.setItem;
                Storage.prototype.setItem = function(k, v) {
                    if (k === 'mp_last_draw') throw new DOMException('Full', 'QuotaExceededError');
                    set.call(this, k, v);
                };
            }
            document.getElementById('cSeed').value = 'P1-sundial-N-C-53';
            for (const button of ['cNew', 'cRand', 'cRand']) document.getElementById(button).click();
        }
        return ids;
    });
    assert.equal(draws.length, 6);
    for (const i of [0, 3]) {
        assert.deepEqual(draws.slice(i, i + 2), ['sundial', 'namorados']);
        assert.notEqual(draws[i + 2], 'namorados');
    }
    await page.close();
}

async function saveFailure(browser) {
    const page = await browser.newPage();
    await withoutGodot(page);
    await page.goto(home + '#en');
    await page.click('#bCfg1');
    await page.fill('#cSeed', 'P1-sundial-N-C-53');
    await page.click('#cNew');
    await page.click('#bBriefOk');
    const saved = () => page.evaluate(() => localStorage.getItem('mp_save_en'));
    const good = await saved();
    assert.ok(good);
    await page.evaluate(() => {
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, value) {
            if (key === 'mp_save_en' && !window.hasRoom) throw new DOMException('Full', 'QuotaExceededError');
            set.call(this, key, value);
        };
        document.getElementById('bWait').click();
    });
    await page.waitForSelector('#retrySave');
    assert.equal(await saved(), good);
    await page.click('#menuBtn');
    let prompted = false;
    page.once('dialog', dialog => { prompted = true; return dialog.dismiss(); });
    await page.click('#cTitle');
    assert.ok(prompted && await page.locator('#ovCfg.on').isVisible());
    await page.evaluate(() => { window.hasRoom = true; });
    await page.click('#retrySave');
    assert.ok(await page.locator('#saveWarning').isHidden());
    assert.notEqual(JSON.parse(await saved()).clock, JSON.parse(good).clock);
    await page.close();
    console.log('PASS: saving after a quota failure');
}

async function audio(browser, fallback) {
    const page = await browser.newPage();
    await withoutGodot(page);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(home + '#en');
    await page.click('#bCfg1');
    await page.evaluate(fallback => {
        const worker = window.Worker;
        window.Worker = class extends worker {
            constructor(url) {
                if (fallback) throw new DOMException('Blocked', 'SecurityError');
                super(url);
                this.addEventListener('message', () => { window.received = true; });
            }
        };
        const player = window.probe = Sound.player();
        for (const sky of ['fog', 'rain', 'hum'])
            player.set({ sky, roost: { far: 80, side: 0, dark: false } });
    }, fallback);
    await page.waitForFunction(() => probe.state.ready && probe.state.sky === 'hum');
    assert.equal(await page.evaluate(() => !!window.received), !fallback);
    await page.evaluate(() => { probe.volume(0); probe.volume(1); });
    await page.waitForFunction(() => probe.state.on);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('PASS: rapid changes of weather and volume ' + (fallback ? 'with workers blocked' : 'in the audio worker'));
}

async function recovery(browser) {
    const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
    page.setDefaultTimeout(90000);
    const errors = [], packs = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => { errors.push(dialog.message()); return dialog.dismiss(); });
    page.on('request', r => {
        const file = new URL(r.url()).pathname.split('/').pop();
        if (file.endsWith('.pck')) packs.push(file);
    });
    const fail = route => route.fulfill({ status: 404, body: 'Missing' });
    await page.route('**/square/index.html', fail, { times: 1 });
    await page.route('**/square/saucer.pck*', fail, { times: 1 });
    const retry = async () => {
        await page.click('#retrySquare');
        await page.waitForSelector('#recovery', { state: 'hidden' });
    };
    await page.goto(home + '#pt-BR');
    await retry();
    // The title answers again at once, while the square is still on its way.
    await page.waitForFunction(() => !document.getElementById('app').inert);
    for (let i = 0; i < 100 && packs.length < 2; i++) await page.waitForTimeout(100);
    assert.deepEqual(packs.slice().sort(), ['art.pck', 'index.pck']);
    await page.click('#bCfg1');
    await page.check('#eco');
    await page.waitForFunction(() => document.querySelector('.world3d iframe').contentDocument.querySelector('canvas').width === 585);
    await page.fill('#cSeed', 'P1-balao-N-C-53');
    await page.click('#cNew');
    await retry();
    await page.click('#bBriefOk');
    assert.equal(packs.filter(name => name === 'saucer.pck').length, 2);
    assert.equal(packs.filter(name => name === 'art.pck').length, 1, 'only retry the failed asset');
    const before = await state(page);
    assert.equal(before.omen.kind, 'saucer');
    await page.evaluate(() => {
        const canvas = document.querySelector('.world3d iframe').contentDocument.querySelector('canvas');
        canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
    });
    await retry();
    const after = await state(page);
    assert.equal(after.game, before.game);
    assert.deepEqual(after.me, before.me);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('PASS: retry after missing page, missing case art and WebGL loss, mobile eco mode');
}

/** A slow square leaves the title screen alone, and starting over keeps what was downloaded. */
async function slowSquare(browser) {
    const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(60000);
    const large = [];
    page.on('request', r => {
        const file = new URL(r.url()).pathname.split('/').pop();
        if (/\.(pck|wasm)$/.test(file)) large.push(file);
    });
    const url = home.replace('127.0.0.1', 'game.localhost'); // the cache is off on 127.0.0.1
    const cached = () => page.evaluate(async () => (await (await caches.open('mystery-square')).keys()).length);
    await page.goto(url + '#en');
    await page.waitForFunction(() => document.getElementById('loadNote').hidden);
    while (await cached() < 3) await page.waitForTimeout(200);
    // The next visit finds the files but never gets the loader.
    large.length = 0;
    await page.route('**/square/index.js', () => {}, { times: 1 });
    await page.reload();
    await page.waitForSelector('#retrySquare');
    assert.ok(await page.evaluate(() => !document.getElementById('app').inert), 'the title still answers');
    await page.tap('#bCfg1');
    assert.ok(await page.locator('#ovCfg.on').isVisible(), 'settings open while the square is slow');
    await page.tap('#retrySquare');
    await page.waitForFunction(() => document.getElementById('recovery').hidden && !document.getElementById('app').inert);
    // The loader takes its bar away once Godot runs.
    await page.waitForFunction(() => {
        const square = document.querySelector('.world3d iframe').contentDocument;
        return square?.querySelector('canvas') && !square.getElementById('status-progress') && document.getElementById('loadNote').hidden;
    });
    assert.deepEqual(large, [], 'starting over downloads nothing again');
    await page.close();
    console.log('PASS: a slow square leaves the menus alone and keeps its downloads');
}

async function touch(browser) {
    const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 360, height: 675 } });
    await withoutGodot(page);
    await page.goto(home + '#pt-BR');
    await page.tap('#bTour');
    await page.tap('#bBriefOk');
    for (const [width, height] of [[360, 675], [844, 390], [320, 568]]) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(300);
        const coach = await page.locator('#coach').boundingBox(), main = await page.locator('#bA').boundingBox(), pad = await page.locator('#pad').boundingBox();
        for (const box of [main, pad])
            assert.ok(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height, 'controls outside viewport');
        for (const box of [main, pad])
            assert.ok(coach.y + coach.height <= box.y || coach.x >= box.x + box.width || box.x >= coach.x + coach.width, 'tutorial overlaps controls');
    }
    await page.tap('#coachLeave');
    await page.close();
    console.log('PASS: touch controls');
}

async function check(browser, language) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await withoutGodot(page);
    await page.goto(home + '#' + language);
    const click = id => page.locator('#' + id).click();
    const start = async code => {
        await click('bCfg1');
        await page.fill('#cSeed', code);
        await click('cNew');
        await click('bBriefOk');
    };
    const title = async () => {
        await click('menuBtn');
        await click('cTitle');
    };
    await start('P1-sundial-N-L-53');
    // A bare 53 would restart as a different case.
    await click('menuBtn');
    assert.equal(await page.locator('#cSeed').inputValue(), 'P1-sundial-N-L-53');
    await click('cNew');
    await click('bBriefOk');
    assert.equal(Object.keys((await state(page)).guests).length, 2);
    assert.ok((await state(page)).scene);
    assert.equal((await state(page)).fireflies, true, 'a period case');
    // Three numbers, the verse and at most one collectible. The buried number stays hidden.
    const items = (await state(page)).items.length;
    assert.ok(items === 4 || items === 5);
    await page.keyboard.press('v');
    await title();
    const saved = () => page.evaluate(() => localStorage.getItem('mp_save_' + Localization.language));
    const original = await saved();
    assert.equal(JSON.parse(original).lead, 'lu');
    await click('bTour');
    await click('bBriefOk');
    assert.equal((await state(page)).fireflies, false, 'fireflies outside the period cases');
    await click('coachLeave');
    assert.equal(await saved(), original);
    await click('bContinue');
    await page.keyboard.press('v');
    assert.equal((await state(page)).items.length, items);
    // Enter on Wait must not also perform the first action on the map.
    await click('bKit');
    await page.focus('#bWait');
    await page.keyboard.press('Enter');
    await title();
    const minute = text => page.evaluate(s => Stories.restore('sundial', {}, JSON.parse(s).text).min, text);
    assert.equal(await minute(await saved()), (await minute(original)) + 1);
    await start('P1-balao-N-C-21');
    // The blackout of this story is shown in the square, and the last page comes when the square says it is over.
    const ended = await page.evaluate(async () => {
        const app = document.getElementById('app'), end = document.getElementById('ovEnd').classList;
        for (let i = 0; i < 240 && !app.classList.contains('beholding') && !end.contains('on'); i++)
            document.getElementById('bWait').click();
        const shown = app.classList.contains('beholding') && !end.contains('on');
        PracaHost.event('away');
        await new Promise(done => setTimeout(done, 100));
        return shown && end.contains('on');
    });
    assert.ok(ended);
    assert.equal(await saved(), null);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('PASS: browser map, tutorial, resume and ending (' + language + ')');
}

/** The credits take a whole row of the title screen, and the settings erase the progress and nothing else. */
async function wiping(browser, language) {
    const page = await browser.newPage({ viewport: { width: 983, height: 519 } }), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await withoutGodot(page);
    await page.goto(home + '#' + language);
    for (const [width, height] of [[983, 519], [1280, 900], [390, 844], [844, 390]]) {
        await page.setViewportSize({ width, height });
        // All three at one moment, once the page has taken its new size: apart, one of them may still be in the old layout.
        await page.waitForFunction(w => innerWidth === w, width);
        const [row, first, last] = await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(['bCredits', 'bStart', 'bCfg1'].map(id => { const { x, width } = document.getElementById(id).getBoundingClientRect(); return { x, width }; }))))));
        assert.ok(row.x <= Math.min(first.x, last.x) + 1 && row.x + row.width >= last.x + last.width - 1, `credits narrower than the menu at ${width}x${height}`);
    }
    await page.setViewportSize({ width: 983, height: 519 });
    const keys = () => page.evaluate(() => Object.keys(localStorage).sort());
    const settings = await keys();
    const progress = ['mp_story', 'mp_last_company', 'mp_last_sky', 'mp_memory_samman', 'mp_replay_v13', 'mp_replay_v16_en', 'mp_last_case_v5', 'mp_last_case_v16_en', 'mp_save_en', 'mp_save_pt-BR'];
    const fill = () => page.evaluate(all => { for (const k of all) localStorage.setItem(k, '{}'); localStorage.setItem('mp_key', 'kept'); }, progress);
    // From the title screen: nothing goes before the answer.
    await fill();
    const full = await keys();
    await page.click('#bCfg1');
    await page.click('#bWipe');
    await page.click('#bWipeNo');
    assert.deepEqual(await keys(), full);
    await page.click('#bWipe');
    await page.click('#bWipeYes');
    const left = [...new Set([...settings, 'mp_key'])].sort();
    assert.deepEqual(await keys(), left);
    assert.ok(await page.locator('#wipeStatus').textContent());
    // From a game: it ends, and leaving the page does not save it again.
    await page.fill('#cSeed', 'P1-balao-N-C-21');
    await page.click('#cNew');
    await page.click('#bBriefOk');
    await page.click('#menuBtn');
    await page.click('#bWipe');
    await page.click('#bWipeYes');
    await page.click('#cClose');
    assert.ok(await page.locator('#ovIntro').isVisible());
    assert.ok(await page.locator('#bContinue').isHidden());
    await page.reload();
    assert.deepEqual(await keys(), left);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('PASS: credits row and erased progress (' + language + ')');
}

/** The readings of the bench: each tells its case once that is solved, and all of them open a last text. */
async function readings(browser, language) {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await withoutGodot(page);
    await page.goto(home + '#' + language);
    const keep = (reads, done) => page.evaluate(k => localStorage.setItem('mp_story', JSON.stringify(k)), { reads, done });
    const open = async what => {
        await page.click('#bLibrary');
        await page.click(`#libFinds [${what}]`);
        const text = await page.locator('#pBody').textContent();
        await page.click('#pClose');
        await page.click('#libClose');
        return text;
    };
    const { all, says, reading, unsolved, last } = await page.evaluate(() => {
        const s = Localization.simoes, t = Localization.tale;
        return { all: Object.keys(s.passages), says: s.cases.foto.says, reading: Stories.PERIOD.vestido.clues[0].reading, unsolved: t('statue.unsolved'), last: t('statue.all').split('\n\n')[0] };
    });
    await keep(all.slice(1), {});
    for (const id of ['retina', 'faro', 'acabada']) {
        const text = await open(`data-read=${id}`);
        assert.ok(text.includes(unsolved) && !text.includes(says) && !text.includes(reading), id);
    }
    assert.equal(await page.locator('#libFinds [data-whole]').count(), 0);
    await keep(all, { foto: '23:00', vestido: '23:00', sessao: '23:00' });
    assert.ok((await open('data-read=retina')).includes(says));
    assert.ok((await open('data-read=faro')).includes(reading));
    assert.ok(!(await open('data-read=acabada')).includes(unsolved));
    // This one goes with two cases, and only one is solved.
    assert.ok((await open('data-read=sol')).includes(unsolved));
    assert.ok((await open('data-whole')).includes(last));
    // Every passage can be opened.
    await keep(all, Object.fromEntries(await page.evaluate(() => [...Object.keys(Localization.simoes.cases), ...Object.keys(Stories.PERIOD)].map(id => [id, '23:00']))));
    for (const id of all) assert.ok(!(await open(`data-read=${id}`)).match(/undefined|[{}]/), id);
    if (process.env.SHOTS) for (const [i, what] of ['data-read=retina', 'data-read=sol', 'data-whole'].entries()) {
        await page.click('#bLibrary');
        await page.click(`#libFinds [${what}]`);
        await page.screenshot({ path: `${process.env.SHOTS}/reading_${language}_${i}.png` });
        await page.click('#pClose');
        await page.click('#libClose');
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log('PASS: readings of the bench (' + language + ')');
}

/** The clear crime by its buttons: the tutorial, which rules people out by itself, and then a night where the player does. */
async function clearCrime(browser, language) {
    const page = await browser.newPage({ viewport: { width: 1024, height: 542 } }), errors = [], shots = process.env.SHOTS;
    page.on('pageerror', error => errors.push(error.message));
    if (!shots) await withoutGodot(page);
    await page.goto(home + '#' + language);
    await page.waitForSelector('#bTour', { state: 'visible' });
    // Playing as the other one loads the texts again, and this with them.
    await page.evaluate(() => { let make = Stories.create; Object.defineProperty(Stories, 'create', { set: f => { make = f; }, get: () => (...args) => window.playing = make(...args) }); });
    let shot = 0;
    const look = async () => { if (shots) { await page.waitForTimeout(500); await page.screenshot({ path: `${shots}/${language}_${String(++shot).padStart(2, '0')}.png` }); } };
    const go = x => page.evaluate(x => {
        const g = playing, at = x ? g.ent[x] : g.landmark, c = (x ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 0]]).map(([a, b]) => ({ x: at.x + a, y: at.y + b })).find(c => Engine.walkable(c.x, c.y) && c.x + ',' + c.y !== g.k(g.ent.lu));
        g.p = c; g.hp = g.san = g.en = 100; g.ui.update();
    }, x);
    const step = async () => (await page.locator('#coachHead').textContent()).match(/\d/)[0];
    const option = i => page.locator('#dlgOpts button').nth(i).click();
    const gather = async taught => {
        // The thing left in the square is seen by some: one of them tells where, and it is picked up from the ground.
        assert.ok(await page.evaluate(() => playing.searching && !playing.landmark)); await look();
        const saw = await page.evaluate(() => playing.witnesses[0]);
        await go(saw); await page.evaluate(x => playing.talk(x), saw); await look(); await option(0); await look();
        await page.evaluate(() => playing.ui.closeDialog()); if (taught) assert.equal(await step(), '2');
        await page.evaluate(() => { const g = playing, i = g.items[0]; g.p = { x: i.x, y: i.y }; g.ui.update(); }); await look();
        await page.evaluate(() => playing.take(playing.items[0])); await look(); await option(0); if (taught) assert.equal(await step(), '3');
        await go();
        await page.evaluate(() => playing.examine(playing.truth.scene)); await option(0); if (taught) assert.equal(await step(), '4');
        await page.evaluate(() => playing.sniff('ground')); await option(0); if (taught) assert.equal(await step(), '5'); await look();
        for (const x of ['bento', 'fiscal', 'tereza', 'guri', 'leitor']) {
            await go(x); await page.evaluate(x => playing.talk(x), x); await option(0); await option(0); if (x === 'tereza') await look();
            await page.evaluate(() => playing.ui.closeDialog());
        }
    };
    const accuse = async () => {
        const k = await page.evaluate(() => playing.truth.killer);
        await page.click(`#five [data-who=${k}]`); await look(); await page.click(`[data-accuse=${k}]`); await look();
        await option(await page.evaluate(k => Engine.NPCS.filter(y => y !== k).findIndex(y => Clear.conflict(playing.truth, k, y)), k));
        await page.waitForSelector('#ovEnd.on'); await look();
    };
    if (language === 'en') await page.click('#ovIntro [data-lead=lu]');
    await page.click('#bTour'); await look();
    assert.equal(await page.evaluate(() => Localization.lead), language === 'en' ? 'lu' : 'claudio'); await page.click('#bBriefOk'); assert.equal(await step(), '1'); await look();
    await gather(true); assert.equal(await step(), '7'); await look();
    const smelt = await page.evaluate(() => playing.possible.find(x => x !== playing.truth.killer));
    await go(smelt); await page.evaluate(x => playing.sniff(x), smelt); await look(); await option(0);
    assert.equal(await step(), '8'); await look();
    assert.equal(await page.locator('#five .out').count(), 4);
    await accuse();
    assert.equal(await page.evaluate(() => localStorage.getItem('mp_save_' + Localization.language)), null);
    // The way on from the tutorial is the same crime, another night, with nobody ruled out by the game.
    await page.click('#eNew'); await page.click('#bBriefOk'); assert.ok(await page.locator('#coach').isHidden());
    await gather(false); assert.equal(await page.locator('#five .out').count(), 0); await look();
    const k = await page.evaluate(() => playing.truth.killer);
    await page.click(`#five [data-who=${k}]`); await look();
    const before = await page.evaluate(() => playing.min);
    await page.click('[data-reason=shoe]'); assert.ok(await page.locator('.verdict:not(.ok)').isVisible()); await look();
    assert.equal(await page.evaluate(() => playing.min), before + 5);
    await page.click('#dClose');
    for (let n = 1; n <= 4; n++) {
        const find = () => page.evaluate(() => { const g = playing; for (const x of g.possible) for (const r of g.reasons(x)) if (!g.weigh(x, r.id).no) return [x, r.id]; return null; });
        let found = await find();
        if (!found) {
            const x = await page.evaluate(() => playing.possible.find(x => x !== playing.truth.killer));
            await go(x); await page.evaluate(x => playing.sniff(x), x); await option(0); found = await find();
        }
        await page.click(`#five [data-who=${found[0]}]`); await page.click(`[data-reason=${found[1]}]`);
        assert.ok(await page.locator('.verdict.ok').isVisible()); if (n < 3) await look();
        await page.click('#dClose'); assert.equal(await page.locator('#five .out').count(), n);
    }
    await accuse();
    assert.deepEqual(errors, []);
    await page.close();
    console.log('PASS: clear crime, taught and played by hand (' + language + ')');
}

/** The library by sections, and a campaign that goes on, waits and is resumed by itself. */
async function library(browser, language) {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await withoutGodot(page);
    await page.goto(home + '#' + language);
    await page.evaluate(() => { const create = Stories.create; Stories.create = (...a) => window.played = create(...a); });
    const begun = async (id, win) => {
        assert.equal(await page.evaluate(() => played.story.id), id);
        await page.click('#bBriefOk');
        await page.evaluate(win => { played.over = true; played.ui.end({ story: played.story.id, win, title: '-', text: ['-', '-'], face: 'lu', clock: '22:00' }); }, win);
        await page.waitForSelector('#ovEnd.on');
    };
    await page.click('#bLibrary');
    assert.equal(await page.locator('#libList [data-section]').count(), 4);
    assert.equal(await page.locator('#libList .card').count(), 0);
    await page.click('[data-section=crimes]');
    assert.equal(await page.locator('#libList [data-case]').count(), await page.evaluate(() => Engine.CASES.length));
    await page.click('#libClose');
    await page.click('[data-section=campaigns]');
    assert.equal(await page.locator('#libList [data-case]').count(), 0);
    await page.click('[data-campaign=notary]');
    await begun('firma', false);
    await page.click('#eNew');
    await begun('firma', true);
    await page.click('#eNew');
    await begun('maranhao', false);
    await page.click('#bLibraryEnd');
    await page.click('[data-campaign=notary]:not([data-over])');
    await begun('maranhao', true);
    await page.click('#eNew');
    await page.click('[data-campaign=notary]');
    assert.equal(await page.evaluate(() => played.story.id), 'firma');
    assert.deepEqual(errors, []);
    await page.close();
    console.log('PASS: library and campaigns (' + language + ')');
}

(async () => {
    if (!home) {
        await new Promise(done => server.listen(0, '127.0.0.1', done));
        home = `http://127.0.0.1:${server.address().port}/`;
    }
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--enable-unsafe-swiftshader'] });
    try {
        await Promise.all([square(browser), disk(browser), touch(browser), ...['pt-BR', 'en'].flatMap(language => [check(browser, language), library(browser, language), wiping(browser, language), readings(browser, language), clearCrime(browser, language)])]);
        await valentineDraw(browser);
        await saveFailure(browser);
        await audio(browser, false);
        await audio(browser, true);
        await recovery(browser);
        await slowSquare(browser);
    } finally {
        await browser.close();
        server.close();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
