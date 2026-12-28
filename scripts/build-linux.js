/* Pack godot/ and Electron into packages for Linux on x86-64: NAME-VERSION-1-x86_64.pkg.tar.zst (Omarchy, Arch) and
 * NAME_VERSION_amd64.deb (Debian, Ubuntu, Mint). It publishes and installs nothing.
 * Run npm run build:godot first. The first argument is another folder for the packages (default ~/Downloads).
 * Needs curl, unzip, fakeroot, GNU tar, bsdtar, ar, xz and zstd. Electron is downloaded once, into ~/.cache/mystery-build. */
const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ELECTRON = '45.8.2';
const SHA256 = 'fac4e412c83c71d4fe78c098aba46486db84e76e7511bce28dfe914ee2c737a3';
const root = path.resolve(__dirname, '..'), game = path.join(root, 'godot');
const { name, version } = require('../package.json');
const TITLE = 'Mystery in the Square Reloaded', ABOUT = 'A noir detective game set in a painted square in Pelotas, Brazil', HOME = 'https://github.com/ClaudioDrews/mystery-in-the-square-reloaded';
const WHO = 'Claudio Drews <ClaudioDrews@users.noreply.github.com>';
const ARCH_NEEDS = ['gtk3', 'nss', 'alsa-lib', 'mesa', 'libxkbcommon', 'hicolor-icon-theme'];
const DEB_NEEDS = 'libasound2t64 | libasound2, libatk-bridge2.0-0t64 | libatk-bridge2.0-0, libatspi2.0-0t64 | libatspi2.0-0, libc6 (>= 2.31), libcups2t64 | libcups2, libdrm2, libgbm1, libgtk-3-0t64 | libgtk-3-0, libnss3, libxkbcommon0, libxcomposite1, libxdamage1, libxrandr2, xdg-utils';
const run = (command, args, options = {}) => execFileSync(command, args, { stdio: ['ignore', 'inherit', 'inherit'], ...options });
const stop = text => { console.error(text); process.exit(1); };

if (!fs.existsSync(path.join(game, 'square/index.pck')))
    stop('Run npm run build:godot first.');
if (!fs.readFileSync(path.join(root, 'godot/index.html'), 'utf8').includes('https?|app'))
    stop('godot/index.html is older than src/. Run npm run build:godot -- --page first.');
const out = path.resolve(process.argv[2] || path.join(os.homedir(), 'Downloads'));
const arch = path.join(out, `${name}-${version}-1-x86_64.pkg.tar.zst`), deb = path.join(out, `${name}_${version}_amd64.deb`);
for (const file of [arch, deb])
    if (fs.existsSync(file))
        stop(`${file} already exists. Move it away first.`);
const store = path.join(os.homedir(), '.cache/mystery-build'), zip = path.join(store, `electron-v${ELECTRON}-linux-x64.zip`);
fs.mkdirSync(store, { recursive: true });
if (!fs.existsSync(zip))
    run('curl', ['-fL', '--no-progress-meter', '-o', zip, `https://github.com/electron/electron/releases/download/v${ELECTRON}/${path.basename(zip)}`]);
if (crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex') !== SHA256)
    stop(`${zip} is not the expected file. Delete it and try again.`);

// On disk, not in /tmp, which is often memory.
const work = fs.mkdtempSync(path.join(store, 'work-')), tree = path.join(work, 'tree');
process.on('exit', () => fs.rmSync(work, { recursive: true, force: true }));
const put = (to, content, mode = 0o644) => { const f = path.join(tree, to); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, content, { mode }); };
const home = path.join(tree, 'opt', name), inside = path.join(home, 'resources/app');
fs.mkdirSync(home, { recursive: true });
run('unzip', ['-q', zip, '-d', home]);
fs.renameSync(path.join(home, 'electron'), path.join(home, name));
fs.rmSync(path.join(home, 'resources/default_app.asar'), { force: true });
for (const f of fs.readdirSync(path.join(home, 'locales')))
    if (!['en-US.pak', 'pt-BR.pak'].includes(f))
        fs.rmSync(path.join(home, 'locales', f));
fs.cpSync(game, path.join(inside, 'game'), { recursive: true });
fs.copyFileSync(path.join(root, 'desktop/main.js'), path.join(inside, 'main.js'));
fs.writeFileSync(path.join(inside, 'package.json'), JSON.stringify({ ...require('../desktop/package.json'), version }, null, 2) + '\n');
fs.copyFileSync(path.join(root, 'app/icon.png'), path.join(inside, 'icon.png'));
put(`usr/share/icons/hicolor/256x256/apps/${name}.png`, fs.readFileSync(path.join(root, 'app/icon.png')));
put(`usr/share/applications/${name}.desktop`, `[Desktop Entry]
Version=1.0
Type=Application
Name=${TITLE}
Name[pt_BR]=Mistério na Praça Recarregado
Comment=${ABOUT}
Comment[pt_BR]=Um jogo de detetive noir numa praça pintada de Pelotas
Exec=/opt/${name}/${name}
Icon=${name}
StartupWMClass=${name}
Terminal=false
StartupNotify=true
Categories=Game;AdventureGame;
Keywords=detective;mystery;noir;detetive;mistério;praça;Pelotas;
`);
fs.mkdirSync(path.join(tree, 'usr/bin'), { recursive: true });
fs.symlinkSync(`/opt/${name}/${name}`, path.join(tree, 'usr/bin', name));
const licenses = { LICENSE: 'LICENSE', 'LICENSE-CODE': 'LICENSE-CODE', 'LICENSE-CONTENT.md': 'LICENSE-CONTENT.md', 'NOXE-LICENSE': 'world/NOXE-LICENSE', 'RECORDINGS.md': 'src/sounds/README.md' };
for (const [as, from] of Object.entries(licenses))
    put(`opt/${name}/licenses/${as}`, fs.readFileSync(path.join(root, from)));
run('chmod', ['-R', 'u=rwX,go=rX', tree]);
// Where the system lets no ordinary program isolate itself (Ubuntu), Chromium does it through this file of root.
fs.chmodSync(path.join(home, 'chrome-sandbox'), 0o4755);
const size = Number(execFileSync('du', ['-sb', '--apparent-size', tree], { encoding: 'utf8' }).split('\t')[0]);
const time = Number(execFileSync('git', ['log', '-1', '--format=%ct'], { cwd: root, encoding: 'utf8' }));
const TAR = `tar --sort=name --mtime=@${time} --owner=0 --group=0 --numeric-owner`;

// Debian: two archives inside an ar.
const control = path.join(work, 'control');
fs.mkdirSync(control);
fs.writeFileSync(path.join(control, 'control'), `Package: ${name}
Version: ${version}
Architecture: amd64
Maintainer: ${WHO}
Installed-Size: ${Math.ceil(size / 1024)}
Depends: ${DEB_NEEDS}
Section: games
Priority: optional
Homepage: ${HOME}
Description: ${ABOUT}
 Walk through Praça Coronel Pedro Osório at night, question the regulars, collect clues and name the culprit before
 the last streetlight goes out. In English and Brazilian Portuguese. It needs no connection to play.
`);
put(`usr/share/doc/${name}/copyright`, `${TITLE}\nCopyright (c) 2026 Claudio Drews\n\nThe code is under the MIT License. The stories, characters, art and music are not: all rights reserved.\nThe full texts are in /opt/${name}/licenses. Electron and Chromium keep their own licenses, in\n/opt/${name}/LICENSE and /opt/${name}/LICENSES.chromium.html.\n`);
fs.writeFileSync(path.join(work, 'debian-binary'), '2.0\n');
run('sh', ['-euc', `
    (cd tree && find opt usr -type f -print0 | LC_ALL=C sort -z | xargs -0 md5sum) > control/md5sums
    chmod 644 control/*
    ${TAR} -C control -cf - . | xz -c > control.tar.xz
    ${TAR} -C tree -cf - . | xz -4 -T4 -c > data.tar.xz
    ar rcD "$0" debian-binary control.tar.xz data.tar.xz`, deb], { cwd: work });

// Arch: one archive, with what describes it at the top.
fs.rmSync(path.join(tree, 'usr/share/doc'), { recursive: true });
fs.mkdirSync(path.join(tree, 'usr/share/licenses'), { recursive: true });
fs.symlinkSync(`/opt/${name}/licenses`, path.join(tree, 'usr/share/licenses', name));
fs.writeFileSync(path.join(tree, '.PKGINFO'), `pkgname = ${name}
pkgbase = ${name}
pkgver = ${version}-1
pkgdesc = ${ABOUT}
url = ${HOME}
builddate = ${time}
packager = ${WHO}
size = ${size}
arch = x86_64
license = MIT
license = LicenseRef-content
${ARCH_NEEDS.map(d => `depend = ${d}\n`).join('')}`);
run('fakeroot', ['sh', '-euc', `
    find . -exec touch -h -d @${time} {} +
    bsdtar -czf .MTREE --format=mtree --options='!all,use-set,type,uid,gid,mode,time,size,sha256,link' .PKGINFO opt usr
    touch -d @${time} .MTREE
    ${TAR} -cf - .PKGINFO .MTREE opt usr | zstd -q -15 -T4 -o "$0"`, arch], { cwd: tree });
for (const file of [arch, deb])
    console.log(`${file}: ${Math.round(fs.statSync(file).size / 1024 / 1024)} MB`);
