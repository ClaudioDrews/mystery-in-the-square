/* The game as a program of its own: a window of Electron over the files in game/ (npm run build:linux).
 * They are served as app://game/, an address that never changes, because the saved game is kept by address.
 * The page has no access to the computer: no Node, no preload script, and nothing outside game/. */
'use strict';
const { app, BrowserWindow, Menu, protocol, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { Readable } = require('node:stream');
const GAME = path.join(__dirname, 'game'), HOME = 'app://game/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.wasm': 'application/wasm', '.png': 'image/png', '.ogg': 'audio/ogg' };
let win = null;

// The saved games stay here even if the title of the game changes.
app.setPath('userData', path.join(app.getPath('appData'), 'mystery-in-the-square-black'));
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // the theme plays as the game opens
app.commandLine.appendSwitch('password-store', 'basic'); // never asks for the keyring of the system

const empty = status => new Response(null, { status });
async function serve(request) {
    const url = new URL(request.url);
    if (url.host !== 'game')
        return empty(404);
    if (url.pathname === '/quit') {
        // The page asks whether it can offer a button that closes the game.
        if (request.method === 'POST')
            setImmediate(() => app.quit());
        return empty(204);
    }
    const file = path.join(GAME, decodeURIComponent(url.pathname), url.pathname.endsWith('/') ? 'index.html' : '');
    const stat = file.startsWith(GAME + path.sep) && await fs.promises.stat(file).catch(() => null);
    if (!stat || !stat.isFile())
        return empty(404);
    const headers = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' };
    let start = 0, end = stat.size - 1, status = 200;
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') || '');
    if (range) {
        start = Number(range[1]);
        end = range[2] ? Math.min(end, Number(range[2])) : end;
        if (start > end)
            return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${stat.size}` } });
        status = 206;
        headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`;
    }
    headers['Content-Length'] = String(end - start + 1);
    return new Response(Readable.toWeb(fs.createReadStream(file, { start, end, highWaterMark: 1 << 20 })), { status, headers });
}

/** The size of the window, and whether it filled the screen, from one time to the next. */
const placeFile = () => path.join(app.getPath('userData'), 'window.json');
function place() {
    try {
        const { width, height, maximized, full } = JSON.parse(fs.readFileSync(placeFile(), 'utf8'));
        return { width: Math.max(640, width | 0), height: Math.max(400, height | 0), maximized: !!maximized, full: !!full };
    }
    catch {
        return { width: 1280, height: 800, maximized: true, full: false };
    }
}
function open() {
    const { width, height, maximized, full } = place();
    win = new BrowserWindow({ width, height, minWidth: 640, minHeight: 400, show: false, fullscreen: full, backgroundColor: '#05060a',
        title: 'Mystery in the Square - Definitive Edition', icon: path.join(__dirname, 'icon.png'),
        webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } });
    win.once('ready-to-show', () => { if (maximized && !full) win.maximize(); win.show(); });
    win.on('close', () => {
        try {
            fs.writeFileSync(placeFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized(), full: win.isFullScreen() }));
        }
        catch { }
    });
    win.on('closed', () => { win = null; });
    win.webContents.on('before-input-event', (event, input) => {
        if (input.type === 'keyDown' && !input.isAutoRepeat && (input.key === 'F11' || input.alt && input.key === 'Enter')) {
            win.setFullScreen(!win.isFullScreen());
            event.preventDefault();
        }
    });
    // If the page ever falls, it comes back to the title screen, where the saved game waits; not over and over.
    let fell = 0;
    win.webContents.on('render-process-gone', (event, { reason }) => {
        if (reason === 'clean-exit' || Date.now() - fell < 20000)
            return;
        fell = Date.now();
        win.webContents.reload();
    });
    // Whatever is not the game opens in the browser of the system.
    const outside = url => { if (/^https:\/\//.test(url)) shell.openExternal(url); };
    win.webContents.setWindowOpenHandler(({ url }) => { outside(url); return { action: 'deny' }; });
    win.webContents.on('will-navigate', (event, url) => { if (!url.startsWith(HOME)) { event.preventDefault(); outside(url); } });
    win.loadURL(HOME);
}

if (!app.requestSingleInstanceLock())
    app.quit();
else {
    app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
    app.on('window-all-closed', () => app.quit());
    app.whenReady().then(() => {
        Menu.setApplicationMenu(null);
        protocol.handle('app', serve);
        session.defaultSession.setPermissionRequestHandler((contents, what, answer) => answer(['fullscreen', 'clipboard-sanitized-write'].includes(what)));
        open();
    });
}
