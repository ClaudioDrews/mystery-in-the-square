/* Optional local measurements for the Godot export. Requires Playwright and Chromium.
 * node tests/performance.js | tee /tmp/square.jsonl
 * RUNS=3 MBPS=10 RTT=80 CPU=4 CHROMIUM=/usr/bin/chromium node tests/performance.js
 * PROFILE=mobile AMBIENCE=off CPU=4 node tests/performance.js
 * Each pair shares one new browser profile. Only the mobile viewport gets CPU throttling.
 * The local server simulates gzip for HTML, JS and WASM. It is not a CDN measurement. */
'use strict';
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { gzipSync } = require('node:zlib');
const { CHROMIUM, RUNS = '1', CPU = '1', MBPS = '0', RTT = '0', PROFILE = 'both', AMBIENCE = 'on' } = process.env;
if (!['both', 'desktop', 'mobile'].includes(PROFILE) || !['on','off'].includes(AMBIENCE) ||
    !Number.isInteger(+RUNS) || +RUNS < 1 || ![CPU, MBPS, RTT].every(n => Number.isFinite(+n) && +n >= 0) || +CPU < 1)
    throw Error('Use PROFILE=both|desktop|mobile, AMBIENCE=on|off, integer RUNS>=1, CPU>=1, MBPS>=0 and RTT>=0.');
const base = path.resolve(__dirname, '../godot');
const types = { '.html': 'text/html; charset=utf-8', '.wasm': 'application/wasm', '.js': 'text/javascript', '.ogg': 'audio/ogg', '.png': 'image/png' };
const zipped = new Map();
for (const name of ['index.html', 'square/index.html', 'square/index.js', 'square/pace.js', 'square/cache.js', 'square/index.wasm'])
    zipped.set(name, gzipSync(fs.readFileSync(path.join(base, name))));
const server = http.createServer((req, res) => {
    const name = new URL(req.url, 'http://game.localhost').pathname.slice(1) || 'index.html';
    const file = path.resolve(base, name);
    if (!file.startsWith(base + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile())
        return res.writeHead(404).end();
    const bytes = zipped.get(name);
    res.setHeader('Content-Type', types[path.extname(name)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    if (bytes) {
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Content-Length', bytes.length);
        res.end(bytes);
    } else {
        res.setHeader('Content-Length', fs.statSync(file).size);
        fs.createReadStream(file).pipe(res);
    }
});
async function measure(context, mobile, visit, run) {
    const page = await context.newPage();
    const session = await context.newCDPSession(page);
    const requests = [], errors = [];
    page.on('request', req => requests.push(new URL(req.url()).pathname));
    page.on('pageerror', e => errors.push(e.message));
    // A GDScript exception can leave the game running and never raise a JS pageerror.
    page.on('console', msg => {
        if (/^(?:SCRIPT ERROR|ERROR):/.test(msg.text())) errors.push(msg.text());
    });
    if (mobile && +CPU > 1) await session.send('Emulation.setCPUThrottlingRate', { rate: +CPU });
    if (+MBPS || +RTT) {
        await session.send('Network.enable');
        await session.send('Network.emulateNetworkConditions', { offline: false, latency: +RTT,
            downloadThroughput: +MBPS ? +MBPS * 125000 : -1, uploadThroughput: -1 });
    }
    await page.addInitScript(ambience => {
        if (window !== top) return;
        if (ambience === 'off') localStorage.setItem('mp_sound', '0');
        const trace = window.trace = { frames: [], long: [], steps: [] };
        new PerformanceObserver(list => trace.long.push(...list.getEntries().map(e => [Math.round(e.startTime), Math.round(e.duration)])))
            .observe({ type: 'longtask', buffered: true });
        Object.defineProperty(window, 'PracaHost', { configurable: true, set(host) {
            for (const key of ['frame', 'step']) {
                const original = host[key];
                host[key] = function(...args) {
                    const start = performance.now();
                    if (key === 'frame') trace.frames.push(start);
                    const result = original.apply(this, args);
                    if (key === 'step') trace.steps.push(+(performance.now() - start).toFixed(2));
                    return result;
                };
            }
            Object.defineProperty(window, 'PracaHost', { value: host, writable: true, configurable: true });
        } });
    }, AMBIENCE);
    const timeout = 90000 + (+MBPS ? 900000 / +MBPS : 0);
    await page.goto('http://game.localhost:' + server.address().port + '/#pt-BR', { waitUntil: 'domcontentloaded', timeout });
    await page.waitForFunction(() => trace.frames.length >= 3 || document.querySelector('#loadNote.bad'), null, { timeout });
    const start = await page.evaluate(async () => {
        if (trace.frames.length < 3) throw Error(document.querySelector('#loadNote').textContent);
        const frame = document.querySelector('.world3d iframe').contentWindow;
        const canvas = frame.document.querySelector('canvas'), gl = canvas.getContext('webgl2');
        if (!gl || gl.isContextLost()) throw Error('WebGL 2 unavailable');
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const cache = await caches.open('mystery-square');
        const resources = [window, frame].flatMap(w => ['navigation', 'resource'].flatMap(type =>
            w.performance.getEntriesByType(type)
                .filter(r => r.name.startsWith('http') && r.initiatorType !== 'iframe')
                .map(r => [new URL(r.name).pathname, r.encodedBodySize,
                    Math.round(w.performance.timeOrigin - performance.timeOrigin + r.responseEnd)])));
        return {
            renderer: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
            canvas: [canvas.width, canvas.height],
            fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime),
            firstFrame: Math.round(trace.frames[0]), thirdFrame: Math.round(trace.frames[2]),
            longestTask: Math.max(0, ...trace.long.map(t => t[1])),
            cached: (await cache.keys()).map(r => new URL(r.url).pathname),
            resources, bodyBytes: resources.reduce((sum, [, bytes]) => sum + bytes, 0)
        };
    });
    const startupRequests = requests.slice();
    for (const file of ['/square/index.wasm', '/square/index.pck', '/square/art.pck']) {
        if (startupRequests.includes(file) !== (visit === 'cold'))
            errors.push('Unexpected network requests for ' + file + ' on ' + visit + ' visit');
    }
    await page.click('#bTour');
    await page.click('#bBriefOk');
    await page.waitForTimeout(600);
    await page.evaluate(() => { trace.frames.length = 0; });
    for (const key of ['ArrowRight','ArrowLeft','ArrowUp','ArrowDown']) {
        await page.keyboard.down(key);
        await page.waitForTimeout(1000);
        await page.keyboard.up(key);
    }
    const walk = await page.evaluate(() => {
        const gaps = trace.frames.slice(1).map((t,i) => t - trace.frames[i]).sort((a,b) => a-b);
        if (!gaps.length) throw Error('No Godot ticks during the walk');
        return {
            ticksPerSecond: +(1000 * gaps.length / (trace.frames.at(-1) - trace.frames[0])).toFixed(1),
            gapP95: +gaps[Math.ceil(gaps.length * .95) - 1]?.toFixed(1),
            maxGap: +gaps.at(-1)?.toFixed(1), steps: trace.steps
        };
    });
    console.log(JSON.stringify({ run, mobile, visit, ambience: AMBIENCE, cpu: mobile ? +CPU : 1, mbps: +MBPS, rtt: +RTT, ...start, startupRequests, ...walk, errors }));
    await page.close();
    if (errors.length) throw Error(errors.join('\n'));
}
(async () => {
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    let browser;
    try {
        browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--use-angle=gl-egl', '--enable-gpu'] });
        for (let run = 1; run <= +RUNS; run++) for (const mobile of [false, true]) {
            if (PROFILE !== 'both' && mobile !== (PROFILE === 'mobile')) continue;
            const context = await browser.newContext(mobile ?
                { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } :
                { viewport: { width: 1440, height: 900 } });
            for (const visit of ['cold', 'warm']) await measure(context, mobile, visit, run);
            await context.close();
        }
    } finally {
        await browser?.close();
        server.close();
    }
})().catch(e => { console.error(e); process.exitCode = 1; });
