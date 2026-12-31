/* Serve godot/ on this computer only and open it in the browser: browsers do not load
 * WebAssembly from a page opened from disk. PORT picks the port; --no-open skips the browser. */
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');
const root = path.resolve(__dirname, '../godot');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.wasm': 'application/wasm', '.png': 'image/png', '.webp': 'image/webp', '.ogg': 'audio/ogg' };
if (!fs.existsSync(path.join(root, 'square/index.html'))) {
    console.error('Run npm run build:godot first.');
    process.exit(1);
}
const server = http.createServer((req, res) => {
    let file;
    try {
        file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    } catch {
        return res.writeHead(400).end();
    }
    if (file.endsWith(path.sep))
        file += 'index.html';
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile())
        return res.writeHead(404).end();
    const { size } = fs.statSync(file), headers = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' };
    // A song that does not start at its beginning is asked for in parts.
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (!range) {
        res.writeHead(200, { ...headers, 'Content-Length': size });
        return fs.createReadStream(file).pipe(res);
    }
    const start = Number(range[1]), end = range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
    if (start > end)
        return res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end();
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
    fs.createReadStream(file, { start, end }).pipe(res);
});
server.listen(Number(process.env.PORT) || 8216, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${server.address().port}/`;
    console.log(`Playing at ${url} (Ctrl+C stops it)`);
    if (!process.argv.includes('--no-open'))
        spawn('xdg-open', [url], { stdio: 'ignore', detached: true }).unref();
});
