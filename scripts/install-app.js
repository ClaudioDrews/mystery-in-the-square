/* Put the painted game in the application menu: npm run install:app (after build:godot).
 * --remove takes it out again and keeps the saved game; --remove --all deletes that too. */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const APP = 'mystery-in-the-square', root = path.resolve(__dirname, '..');
const share = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local/share');
const data = path.join(share, APP), bin = path.join(os.homedir(), '.local/bin', APP);
const entry = path.join(share, 'applications', APP + '.desktop'), icon = path.join(share, 'icons/hicolor/256x256/apps', APP + '.png');
if (process.argv.includes('--remove')) {
    for (const file of [entry, icon, bin, path.join(data, 'game'), ...(process.argv.includes('--all') ? [data] : [])])
        fs.rmSync(file, { recursive: true, force: true });
    console.log('Removed from the menu.' + (process.argv.includes('--all') ? '' : ` The saved game stays in ${data}.`));
}
else {
    const built = path.join(root, 'godot');
    if (!fs.existsSync(path.join(built, 'square/index.html'))) {
        console.error('Run npm run build:godot first.');
        process.exit(1);
    }
    // The new copy is complete before it takes the place of the old one.
    fs.mkdirSync(data, { recursive: true });
    fs.rmSync(path.join(data, 'game.new'), { recursive: true, force: true });
    fs.cpSync(built, path.join(data, 'game.new'), { recursive: true });
    fs.rmSync(path.join(data, 'game'), { recursive: true, force: true });
    fs.renameSync(path.join(data, 'game.new'), path.join(data, 'game'));
    for (const file of [entry, icon, bin])
        fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.copyFileSync(path.join(root, 'app/icon.png'), icon);
    fs.copyFileSync(path.join(root, 'app', APP), bin);
    fs.chmodSync(bin, 0o755);
    fs.writeFileSync(entry, `[Desktop Entry]
Version=1.0
Type=Application
Name=Mystery in the Square - Definitive Edition
Name[pt_BR]=Mistério na Praça - Edição Definitiva
Comment=A detective game in Praça Coronel Pedro Osório, Pelotas
Comment[pt_BR]=Um jogo de detetive na Praça Coronel Pedro Osório, em Pelotas
Exec=${bin}
Icon=${APP}
StartupWMClass=chrome-127.0.0.1__-Default
Terminal=false
StartupNotify=true
Categories=Game;AdventureGame;
`);
    console.log(`Installed: ${entry}`);
}
try {
    execFileSync('update-desktop-database', [path.dirname(entry)], { stdio: 'ignore' });
} catch {}
