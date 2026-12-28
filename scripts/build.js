/* Build a self-contained, bilingual HTML file for offline use and GitHub Pages.
 * With --godot, write godot/index.html instead, which draws the square with Godot (scripts/build-godot.js). */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const godot = process.argv.includes('--godot');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const catalogs = Object.fromEntries(['pt-BR', 'en'].map(lang => [lang, JSON.parse(read(`locales/${lang}.json`))]));
const json = value => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
const script = value => `<script>\n${value.replace(/<\/script/gi,'<\\/script')}\n</script>`;
const portraits = Object.fromEntries(['me','lu','bento','fiscal','tereza','guri','leitor','atriz','dama','antonio','coronel','orlanda','tipografo','catador','acendedor','jornaleiro','irma','bacharel','rimadora','momo','doceira','gauderio','herdeiro','vigia','ramiro','soprano','poeta','barqueiro','vedete','simoes','preto','preto2','samman','sapo','carmen','emi','osiris','hensen','rosa','rei','notarial','capanga','estagiario','menendez','terminal','noemia','flavio','jarra'].map(x => [x, 'data:image/webp;base64,' + fs.readFileSync(path.join(root, `src/portraits/${x}.webp`)).toString('base64')]));
// The things on the ground, small, for the album and the papers of the painted page.
const things = { ...JSON.parse(fs.readFileSync(path.join(root, 'src/things.json'))), sheet: 'data:image/webp;base64,' + fs.readFileSync(path.join(root, 'src/things.webp')).toString('base64') };
const sound = name => 'data:audio/mpeg;base64,' + fs.readFileSync(path.join(root, `src/sounds/${name}.mp3`)).toString('base64');
const sounds = { roost: ['roost-1','roost-2','roost-3'].map(sound), thunder: [sound('thunder')] };
// Music is streamed from files beside the painted page; the single-file version has none.
const tracks = fs.readdirSync(path.join(root, 'src/music')).filter(f => f.endsWith('.ogg')).sort();
const music = { title: 'music/theme.ogg', credits: 'music/credits.ogg', ze: 'music/ze-midnight-fever.ogg', game: tracks.filter(f => !['theme.ogg', 'credits.ogg', 'ze-midnight-fever.ogg'].includes(f)).map(f => 'music/' + f) };
// The painted page uses fonts of the system, so nothing is fetched.
const layout = godot ? read('src/layout.html').replace(/<link [^>]*fonts\.g[^>]*>\n?/g, '') : read('src/layout.html');
const [head, rest] = layout.split('<body>');
const body = rest.split('</body>')[0];
const css = read('src/style.css');
const shell = head.replace('{{language}}', 'pt-BR').replace(/<title>.*?<\/title>/s,'<title>Mistério na Praça Recarregado / Mystery in the Square Reloaded</title>').replace(/<style[^>]*><\/style>/, `<style>\n${css}\n${godot?read('src/painted.css'):''}\nhtml[lang=en] .card.key .m::after{content:" ★ trade"}\n</style>`);
const boot = `const {language,t}=window.Localization;\nwindow.Vibes.apply();\n`+
`document.documentElement.lang=language;document.title=t('layout.mystery_in_the_square_0');\n`+
`const escapeHTML=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));\n`+
`document.body.innerHTML=${json(body)}.replace(/\\{\\{([^}]+)\\}\\}/g,(_,k)=>escapeHTML(t(k)));\n`+
`const manifest=document.createElement('link');manifest.rel='manifest';manifest.href='data:application/manifest+json,'+encodeURIComponent(JSON.stringify({name:document.title,short_name:language==='en'?'Mystery':'Mistério',display:'standalone',orientation:'portrait',background_color:'#000000',theme_color:'#000000',start_url:location.pathname+location.hash}));document.head.append(manifest);\n`+
`for(const a of document.querySelectorAll('[data-language]')){a.setAttribute('aria-current',String(a.dataset.language===language));a.addEventListener('click',e=>{e.preventDefault();if(a.dataset.language===language)return;const active=!document.getElementById('ovIntro').classList.contains('on')&&!document.getElementById('ovEnd').classList.contains('on');if(active&&!confirm(language==='en'?'Changing language starts a new game. Continue?':'Alterar o idioma inicia uma nova partida. Continuar?'))return;try{localStorage.setItem('mp_lang',a.dataset.language);}catch{}if(window.Vibes.on)location.replace('#'+window.Vibes.hashWith('lang',a.dataset.language));else location.hash=a.dataset.language;location.reload();});}\n`;
const html = shell + '<body>\n' + script('window.GameLocales='+json(catalogs)+';') + script(read('src/vibes.js')) + script(read('src/localization.js')) + script(boot) + (fs.existsSync(path.join(root,'world/dist/world.js'))?script(read('world/dist/world.js'))+'\n':'')+(godot?script('window.PORTRAITS='+json(portraits)+';window.THINGS='+json(things)+';')+script(read('src/godot-square.js'))+'\n':'')+script('window.SOUND_FILES='+json(sounds)+';')+script(read('src/sound.js'))+(godot?script('window.MUSIC_FILES='+json(music)+';'):'')+script('window.REPLAY_MAP='+json('data:image/webp;base64,'+fs.readFileSync(path.join(root,'src/replay-map.webp')).toString('base64'))+';')+script(read('src/music.js'))+'\n'+['engine','game','stakeout','strange','campaigns','stroll','clear','stories','ai','prompts','credits','things','ui'].map(n=>script(read('src/'+n+'.js'))).join('\n')+'\n</body></html>\n';
const out = godot ? 'godot/index.html' : 'index.html';
fs.mkdirSync(path.dirname(path.join(root,out)),{recursive:true});
fs.writeFileSync(path.join(root,out),html);
if (godot) {
    fs.rmSync(path.join(root, 'godot/music'), { recursive: true, force: true });
    fs.mkdirSync(path.join(root, 'godot/music'));
    for (const f of tracks)
        fs.copyFileSync(path.join(root, 'src/music', f), path.join(root, 'godot/music', f));
}
console.log(`Built ${out}:`, Buffer.byteLength(html), 'bytes');
