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
cp world/world.json world/dusk.webp world/corner.webp world/dusk-depth.png world/mask.png "$copy/world/"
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
# The scripts read the original image files, so they are packed as they are.
find "$copy" -name '*.png' -o -name '*.jpg' -o -name '*.webp' | while read -r f; do
    printf '[remap]\n\nimporter="keep"\n' > "$f.import"
done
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
cp tools/pace.js "$out/"
sed -e "s/@PCK@/$key/" -e "s/@WASM@/$(sha256sum "$out/index.wasm" | cut -c1-16)/" tools/cache.js > "$out/cache.js"
ls -la "$out"
