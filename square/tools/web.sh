#!/bin/sh
# Exports the square for the web into OUT_DIR, to run inside the game's page.
# Works on a copy, so the editor's import files never land in the project.
# Needs the export templates of the installed Godot (web_nothreads_release.zip).
set -eu
out=$(mkdir -p "$1" && cd "$1" && pwd)
cd "$(dirname "$0")/.."
copy=$(mktemp -d); trap 'rm -r -- "$copy"' EXIT
mkdir -p "$copy/strange" "$copy/scenes" "$copy/things" "$copy/screening" "$copy/cafe" "$copy/finale" "$copy/world/sprites" "$copy/bank" "$copy/paintings/cast" "$copy/paintings/detail"
cp project.godot square.tscn lines.json ./*.gdshader ./*.gdshaderinc "$copy/"
for f in ./*.gd; do [ "$f" = ./check.gd ] || cp "$f" "$copy/"; done
cp world/world.json world/flowers.json world/dusk.webp world/corner.webp world/dusk-depth.png world/mask.png "$copy/world/"
cp world/sprites/*.webp "$copy/world/sprites/"
cp bank/* "$copy/bank/"
cp strange/* "$copy/strange/"
cp scenes/* "$copy/scenes/"
cp screening/* "$copy/screening/"
cp cafe/* "$copy/cafe/"
cp finale/* "$copy/finale/"
cp things/* "$copy/things/"
cp paintings/cast/*.jpg "$copy/paintings/cast/"
for f in walk run dash terrier; do cp "paintings/detail/$f.png" "$copy/paintings/detail/"; done
touch "$copy/.export-copy"
cp tools/bake.gd "$copy/bake.gd"
godot --headless --path "$copy" --script bake.gd -- "$out" > "$copy/bake.log" 2>&1 || { cat "$copy/bake.log"; exit 1; }
if ! grep -q 'Square assets prepared' "$copy/bake.log" || grep -qE 'SCRIPT ERROR|^ERROR:' "$copy/bake.log"; then
    cat "$copy/bake.log"
    exit 1
fi
rm "$copy/bake.gd" "$copy/bake.log" "$copy/.export-copy"
cat > "$copy/export_presets.cfg" <<'P'
[preset.0]
name="Web"
platform="Web"
runnable=true
export_filter="all_resources"
include_filter="*.json,*.png,*.jpg,*.webp"
exclude_filter=""
export_path=""

[preset.0.options]
variant/extensions_support=false
variant/thread_support=false
vram_texture_compression/for_desktop=true
html/canvas_resize_policy=2
html/focus_canvas_on_start=false
html/head_include="<script src='cache.js'></script><script src='pace.js'></script>"
P
# Two exports of the same files differ in a few bytes, so the key comes from what goes in.
key=$( (godot --version; cd "$copy"; find . -type f | LC_ALL=C sort | xargs sha256sum) | sha256sum | cut -c1-16)
godot --headless --path "$copy" --import >/dev/null 2>&1 || true
godot --headless --path "$copy" --export-release Web "$out/index.html"
# Add the shared art to the same preload barrier as the main pack and the WASM.
# Fail loudly if a future web template changes its startup sequence.
grep -Fq 'this.preloadFile(pack, pack),' "$out/index.js"
grep -Fq 'const engine = new Engine(GODOT_CONFIG);' "$out/index.html"
sed -i '/this.preloadFile(pack, pack),/a\                    this.preloadFile("art.pck", "/art.pck"),' "$out/index.js"
sed -i "/const engine = new Engine(GODOT_CONFIG);/i GODOT_CONFIG.fileSizes['art.pck'] = $(wc -c < "$out/art.pck");" "$out/index.html"
# Electron's local app: scheme has no service worker registry to query for PWA updates.
sed -i 's/if("serviceWorker"in navigator)/if(location.protocol!=="app:"\&\&"serviceWorker"in navigator)/g' "$out/index.js"
cp tools/pace.js "$out/"
packs=''
for name in art walk cult saucer screening cafe finale; do
    file="$out/$name.pck"
    hash=$(sha256sum "$file" | cut -c1-16)
    packs="$packs'$name.pck': ['$hash', $(wc -c < "$file")],"
done
sed -e "s|/\\* @PACKS@ \\*/|$packs|" -e "s/@PCK@/$key/" -e "s/@WASM@/$(sha256sum "$out/index.wasm" | cut -c1-16)/" tools/cache.js > "$out/cache.js"
ls -la "$out"
