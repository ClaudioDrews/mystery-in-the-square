/* Build the Omarchy Game Vibes version: Game Vibes lists every game in ~/Games/vibes/<name>/ (an
 * index.html opened from disk and an icon.svg beside it).
 *
 * The page is the regular build (index.html), whose Game Vibes behaviour switches on only when
 * Game Vibes opens it with #palette=. This script gives it the title and description Game Vibes
 * shows in its list and drops the web font, so nothing is fetched, then writes it with the icon to
 * vibes/. --install copies both to ~/Games/vibes/mystery-in-the-square/, and --out <dir> to another
 * folder, such as a clone of the repository Omarchy users install the game from.
 *
 *   node scripts/build-vibes.js [--install] [--out <dir>]
 *
 * Run `npm run build` first. */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const NAME = 'mystery-in-the-square';
const TITLE = 'Mystery in the Square';
// What Game Vibes shows under the name, read from the file with a one-line pattern.
const DESCRIPTION = 'Solve a detective case on a rainy night in a Brazilian square before the lights go out';

const source = path.join(root, 'index.html');
let html = fs.readFileSync(source, 'utf8');
const must = (re, what) => { if (!re.test(html)) { console.error(`index.html has no ${what}.`); process.exit(1); } };
const fonts = /<link[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>\n?/g;
must(fonts, 'web font links');
html = html.replace(fonts, '');
must(/<title>[^<]*<\/title>/, '<title>');
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(TITLE)}</title>\n<meta name="description" content="${esc(DESCRIPTION)}"/>`);
if (/fonts\.g/.test(html)) { console.error('A web font reference is left in the page.'); process.exit(1); }

const outDir = path.join(root, 'vibes');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'index.html'), html);
fs.copyFileSync(path.join(__dirname, 'vibes-icon.svg'), path.join(outDir, 'icon.svg'));
console.log(`vibes/index.html (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB) and vibes/icon.svg`);

const copyTo = dir => {
    fs.mkdirSync(dir, { recursive: true });
    for (const f of ['index.html', 'icon.svg'])
        fs.copyFileSync(path.join(outDir, f), path.join(dir, f));
};
const out = process.argv.indexOf('--out');
if (out >= 0) {
    const dir = process.argv[out + 1];
    if (!dir) { console.error('--out needs a folder.'); process.exit(1); }
    copyTo(path.resolve(dir));
    console.log('Copied to', path.resolve(dir));
}
if (process.argv.includes('--install')) {
    const dir = path.join(os.homedir(), 'Games', 'vibes', NAME);
    copyTo(dir);
    console.log('Installed in', dir);
}
