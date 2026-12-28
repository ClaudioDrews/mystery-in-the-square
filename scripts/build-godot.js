/* Build the game with the square drawn by Godot into godot/ (not kept in Git):
 * godot/index.html is the regular page and godot/square/ the exported square.
 * The square project is in square/; set GODOT_SQUARE for another copy.
 * --page rebuilds only the page. */
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const square = process.env.GODOT_SQUARE || path.join(root, 'square');
execFileSync(process.execPath, [path.join(__dirname, 'build.js'), '--godot'], { stdio: 'inherit' });
if (!process.argv.includes('--page'))
    execFileSync(path.join(square, 'tools/web.sh'), [path.join(root, 'godot/square')], { stdio: 'inherit' });
