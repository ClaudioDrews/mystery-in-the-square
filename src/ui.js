/* Browser UI, persistence, controls and OpenRouter integration. */
{
    const { t: L, regex: R, language } = window.Localization;
    const E = window.Engine;
    let { Game, nm } = window.GameAPI;
    const Stories = window.Stories, T = window.Localization.tale;
    const { NPCS, NPC_INFO, NODES, MAP, W, H, QUADS, QUAD_NAMES } = E;
    const $ = id => document.getElementById(id);
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const store = { get(k) { try {
            return localStorage.getItem(k);
        }
        catch (e) {
            return null;
        } }, set(k, v) { try {
            localStorage.setItem(k, v);
        }
        catch (e) { } }, del(k) { try {
            localStorage.removeItem(k);
        }
        catch (e) { } } };
    const TITLE = L("ui.title_art");
    const PORTRAIT = {
        bento: [' _______ ', '|_______|', ' (o   o) ', '  \\ ~ /  ', ' ~|||||~ '],
        fiscal: ['  .---.  ', ' ( o o ) ', '  \\ - /  ', ' [|###|] ', '  |_|_|  '],
        tereza: ['  .~~~.  ', ' ( ^ ^ ) ', '  \\ o /  ', '  /|T|\\  ', '  _/ \\_  '],
        guri: ['   ___   ', '  (* *)  ', '  ( - )  ', '  /|U|\\~ ', '   / \\   '],
        leitor: ['  _____  ', ' [o]-[o] ', '   \\_/   ', ' |=NEWS=|', ' |______|'],
        lu: ['  ,~~~,  ', ' ((o o)) ', '  )\\-/(  ', ' /=|=|=\\ ', '  ~ ~ ~  '],
        null: ['   ___   ', '  /   \\  ', ' |  ?  | ', '  \\___/  ', '         '],
    };
    const EMOJI = { me: '🕵️', dog: '🐕', orlanda: '👸🏻', lu: '🕵️‍♀️', fiscal: '👮', bento: '👴🏾', tereza: '👵🏻', guri: '👦🏻', leitor: '👳‍♂️', tipografo: '👨🏻‍🦳', catador: '🧔🏽', acendedor: '🕯️', jornaleiro: '📰', irma: '👵🏻', bacharel: '🎓', rimadora: '🎤', momo: '👑', doceira: '🍮', gauderio: '🧉', herdeiro: '🎩', vigia: '🔦', ramiro: '🎸', soprano: '🎭', poeta: '🪶', barqueiro: '🛶', vedete: '🚩', simoes: '📖', antonio: '🗿', coronel: '🌾', preto: '🕴️', preto2: '🕶️', samman: '👩🏻‍⚕️', sapo: '🐸', carmen: '🔮', emi: '👨🏻‍🔬', osiris: '🧑🏻‍💻', hensen: '👨🏼‍💼', rosa: '🧴', rei: '🟡', notarial: '🖋️', capanga: '🕴🏻', estagiario: '📎', menendez: '👨🏻‍🍳', terminal: '🖥️', noemia: '👵🏿', flavio: '⚖️' };
    let game, cfg = { key: store.get('mp_key') || '', model: store.get('mp_model') || 'openrouter/free' };
    // Portraits come with the page of the painted square, which has its own look (src/painted.css).
    const FACES = window.PORTRAITS || null;
    $('app').classList.toggle('paint', !!FACES);
    // In the game's code the player is 'me' and the companion 'lu'; with Lu as the player their looks change places.
    const looks = x => window.Localization.lead === 'lu' && { me: 'lu', lu: 'me' }[x] || x;
    const smokes = () => window.Localization.lead !== 'lu';
    const face = x => FACES ? `<img alt="${esc(nm(x))}" src="${FACES[looks(x)]}">` : EMOJI[looks(x)];
    let mode = 'mvp', curSeed = null, aiState = 'off', logLines = [];
    const HISTORY_CAP = 400;
    /** Lines said within a second of each other are one beat; the desktop box shows the last beat only. */
    const pushLog = (t, cls) => { const now = Date.now(), prev = logLines[logLines.length - 1];
        logLines.push({ t, cls: cls || '', at: now, beat: prev ? (prev.beat || 0) + (now - (prev.at || 0) > 1000 ? 1 : 0) : 0 }); if (logLines.length > HISTORY_CAP)
        logLines.shift(); };
    const ui = {
        log(t, cls) { pushLog(t, cls); renderLog(); },
        scene() { queueMicrotask(showScene); },
        dialog(d) { openDialog(d); saveSoon(); },
        talking: () => $('dlg').classList.contains('on') ? dlgWhoCur || 'me' : null,
        active: g => game === g && !$('ovIntro').classList.contains('on'),
        closeDialog() { const was = $('dlg').classList.contains('on'); $('dlg').classList.remove('on'); $('log').style.display = ''; $('controls').style.display = ''; if (was) {
            fitMap();
            render();
            renderLog();
        } },
        update() { render(); saveSoon(); },
        end(r) { if (!game.guided) dropSave(); r.vision ||= r.reveal?.vision; if (r.vision && worldOn() && world3d.visions) behold(r); else showEnd(r); },
        freeAsk(x) { freeAsk(x); },
        paper(p, item) { openPaper(p, item && window.Things.of(game, item)); },
        table() { openTable(); },
        read(id) { keep(k => { if (!k.reads.includes(id)) k.reads.push(id); }); },
        found(id) {
            keep(k => { if (!k.odds.includes(id)) k.odds.push(id); });
            openFind(id);
            const set = setOf(id);
            if (set.left === 0)
                ui.log(fillIn(T('odd.done'), { set: set.name }), 'clue');
        },
        arrow(dx, dy) { return '\u00a0' + arrowTo(dx, dy); },
    };
    /** What stays from one game to the next: cases solved, how far each campaign has come, small things found. */
    function kept() { let k = null; try { k = JSON.parse(store.get('mp_story')); } catch { } return { done: k?.done || {}, camp: k?.camp || {}, odds: Array.isArray(k?.odds) ? k.odds : [], reads: Array.isArray(k?.reads) ? k.reads : [] }; }
    function keep(change) { const k = kept(); change(k); store.set('mp_story', JSON.stringify(k)); }
    /** The collection a find belongs to, and how many of it are still to be found. */
    function setOf(id) { const set = T('odd.sets').find(s => s.items.includes(id)), odds = kept().odds; return { ...set, left: set.items.filter(i => !odds.includes(i)).length }; }
    /** A find with the story it keeps. */
    function openFind(id) {
        const { name, items, left } = setOf(id);
        openPaper({ title: T('odd.names')[id], text: [T('odd.texts')[id], T('odd.stories')[id], fillIn(T('odd.set'), { set: name, n: items.length - left, all: items.length })].join('\n\n') }, window.Things.ODDS[id]);
    }
    /** The company of the last night, so that the next one is another. */
    const lastCompany = () => { try { return JSON.parse(store.get('mp_last_company')) || []; } catch { return []; } };
    const oddsLeft = () => T('odd.names').map((_, i) => i).filter(i => !kept().odds.includes(i));
    let lastAIError = '', aiCalls = 0, aiCooldownUntil = 0;
    const REPLAY_KEY = language === 'en' ? 'mp_replay_v16_en' : 'mp_replay_v13';
    function readJSON(k, fb) { try {
        return JSON.parse(store.get(k)) ?? fb;
    }
    catch {
        return fb;
    } }
    let replayMap = readJSON(REPLAY_KEY, {});
    if (!replayMap || typeof replayMap !== 'object' || Array.isArray(replayMap))
        replayMap = {};
    replayMap = Object.fromEntries(Object.entries(replayMap).map(([key,id]) => [key.replace(/^avancado:/,'advanced:'), id]));
    // One list for the library and for the draw, whatever way each case is played.
    // The walk needs the people who cross the painted square, which only Godot draws.
    /** One of the crimes has a way of its own. */
    const allCases = () => [...(FACES ? [Stories.STROLL] : []), ...E.CASES, ...Stories.STORIES];
    const getCase = id => allCases().find(c => c.id === id) || null;
    function rememberReplay(w) { const key = w.mode + ':' + w.seed; delete replayMap[key]; replayMap[key] = w.scenario.id; const entries = Object.entries(replayMap).slice(-300); replayMap = Object.fromEntries(entries); store.set(REPLAY_KEY, JSON.stringify(replayMap)); }
    let libStatus = '';
    /** Runs `job(request)` against one deadline; request(messages) is one chat call. */
    async function withDeadline(ctl, timeout, tokens, temperature, job) {
        const to = setTimeout(() => ctl.abort(), timeout);
        try {
            return await job(async messages => {
                try {
                    return await window.AI.chat({ key: cfg.key, model: cfg.model || 'openrouter/free', messages, tokens, temperature, signal: ctl.signal });
                }
                catch (e) {
                    if (e.cooldown)
                        aiCooldownUntil = Date.now() + e.cooldown;
                    throw e;
                }
            });
        }
        finally {
            clearTimeout(to);
        }
    }
    const chatMessages = (sys, payload) => [{ role: 'system', content: sys }, { role: 'user', content: JSON.stringify(payload) }];
    const AI_LIMIT = 25;
    /** One line of dialogue: a discarded reply or a passing failure gets a second try within the
     *  same deadline. */
    function askDialogue(sys, payload, parse, invalid) {
        const owner = game, revision = owner.dialogRevision, pending = owner.busy;
        const { key, model } = cfg;
        return withDeadline(new AbortController(), DIALOG_TIMEOUT, 500, .75, request => window.AI.ask({
            request, messages: chatMessages(sys, payload),
            parse: raw => { window.GameAPI.lastRejection(true); return parse(raw); },
            reason: () => invalid + rejectionNote(),
            correction: why => L("ui.ai_correction") + why,
            take() {
                // A skipped answer must not retry in another case or with a new key.
                if (game !== owner || owner.dialogRevision !== revision || (pending && !owner.busy)
                    || cfg.key !== key || cfg.model !== model || aiBlocked())
                    return false;
                aiCalls++;
                saveSoon();
                return true;
            },
        }));
    }
    /** Why no request can be made now, or ''. */
    const aiBlocked = () => aiCalls >= AI_LIMIT ? L("ui.request_limit_for_this_game_reached_1901") : Date.now() < aiCooldownUntil ? L("ui.temporary_openrouter_limit_try_again_later_1902") : '';
    const DIALOG_TIMEOUT = 20000;
    /** How many episodes of a campaign have been solved in this round of it. Those solved before there were campaigns count from the first on. */
    function reached(c) {
        const { camp, done } = kept();
        if (camp[c.id] != null)
            return camp[c.id];
        const n = c.cases.findIndex(id => !done[id]);
        return n < 0 ? c.cases.length : n;
    }
    /** Starts the episode the campaign has come to; a finished one starts over. */
    function playCampaign(c, over = false) {
        if (over || reached(c) >= c.cases.length)
            keep(k => { k.camp[c.id] = 0; });
        newGame(undefined, getCase(c.cases[reached(c)]));
    }
    const episodeText = (c, n) => fillIn(T('library.episode'), { n, all: c.cases.length });
    /** The section open in the library; null for the list of sections. */
    let section = null;
    function renderLibrary() {
        const { done } = kept(), solved = ids => fillIn(T('library.solved'), { n: ids.filter(id => done[id]).length, all: ids.length });
        const cases = { crimes: E.CASES.map(c => c.id), ...Stories.SECTIONS };
        $('libTitle').textContent = section ? T(`library.${section}`) : L("layout.mystery_library_11");
        $('libStatus').textContent = libStatus || T(section ? `library.${section}_about` : 'library.about');
        $('libRandom').hidden = !!section;
        $('libFinds').hidden = !!section;
        if (!section) {
            renderFinds();
            const { CAMPAIGNS } = Stories, shelf = (id, progress) => `<button class="shelf" data-section="${id}" type="button"><b>${esc(T(`library.${id}`))}</b><span>${esc(T(`library.${id}_about`))}</span>${progress ? `<small>${esc(progress)}</small>` : ''}</button>`;
            // The walk stays on top.
            $('libList').innerHTML = (FACES ? `<button class="shelf" data-case="${Stories.STROLL.id}" type="button"><b>${esc(Stories.STROLL.title)}</b><span>${esc(Stories.STROLL.context)}</span></button>` : '') +
                shelf('crimes', solved(cases.crimes)) +
                shelf('campaigns', fillIn(T('library.finished'), { n: CAMPAIGNS.filter(c => reached(c) >= c.cases.length).length, all: CAMPAIGNS.length })) +
                shelf('period', solved(cases.period)) + shelf('special', solved(cases.special));
        }
        else if (section === 'campaigns')
            $('libList').innerHTML = Stories.CAMPAIGNS.map(c => {
                const n = reached(c), whole = n >= c.cases.length;
                return `<div class="card"><div class="m">${esc(whole ? T('library.whole') : episodeText(c, n + 1))}</div><b>${esc(T(`library.campaign_${c.id}`))}</b><p>${esc(T(`library.campaign_${c.id}_about`))}</p>` +
                    `<button data-campaign="${c.id}" type="button">${esc(T(whole ? 'library.over' : n ? 'library.go_on' : 'library.start'))}</button>${n && !whole ? `<button data-campaign="${c.id}" data-over="1" type="button">${esc(T('library.over'))}</button>` : ''}</div>`;
            }).join('');
        else
            $('libList').innerHTML = cases[section].map(getCase).map(c => `<div class="card">${done[c.id] ? `<div class="m">${esc(T('case.solved'))} ${esc(done[c.id])}</div>` : ''}<b>${esc(c.title)}</b><p>${esc(c.context)}</p><button data-case="${esc(c.id)}" ${L("ui.new_game_with_this_case_1936")}${c.sheet && done[c.id] ? `<button data-sheet="${c.id}" type="button">${esc(T('sundial.end_read'))}</button>` : ''}</div>`).join('');
    }
    function showSection(id) {
        section = id;
        libStatus = '';
        renderLibrary();
        $('ovLibrary').querySelector('.body').scrollTop = 0;
    }
    function openLibrary() {
        stopMove();
        if (game?.busy)
            return;
        $('ovLibrary').classList.add('on');
        showSection(null);
    }
    /** Out of a section to the list of sections, and from there out of the library. */
    function leaveLibrary() {
        if (!section)
            return closeLibrary();
        const from = section;
        showSection(null);
        $('libList').querySelector(`[data-section="${from}"]`)?.focus();
    }
    function closeLibrary() { $('ovLibrary').classList.remove('on'); }
    // --- the credits roll as in a film; only the button on the title screen opens them
    let roll = null;
    /** Sends the names up from below the screen until the last card is in the middle. share: how much of the way is done. */
    function rollCredits(share = 0) {
        const tall = $('crScreen').clientHeight, last = $('crRoll').lastElementChild, end = (tall - last.offsetHeight) / 2 - last.offsetTop;
        roll?.cancel();
        roll = $('crRoll').animate([{ transform: `translateY(${tall}px)` }, { transform: `translateY(${end}px)` }], { duration: (tall - end) / 36 * 1000, fill: 'both' });
        roll.currentTime = share * roll.effect.getTiming().duration;
        if (document.hidden)
            roll.pause();
    }
    function openCredits() {
        const say = key => esc(L('credits.' + key)), name = n => typeof n === 'string' ? `<p>${esc(n)}</p>` : `<p>${esc(n[0])}<small>${say(n[1])}</small></p>`;
        $('crRoll').innerHTML = `<h1>${esc(L("layout.mystery_in_the_square_0"))}</h1>` +
            window.CREDITS.filter(s => s.names.length).map(s => `<section${s.small ? ' class="small"' : ''}><h2>${say(s.key)}</h2>${s.names.map(name).join('')}${s.note ? `<small>${say(s.note)}</small>` : ''}</section>`).join('') +
            `<div class="last"><h1>${esc(L("layout.mystery_in_the_square_0"))}</h1><p>${say('end')}</p><small>${say('rights')}</small></div>`;
        $('ovCredits').classList.add('on');
        $('crScreen').scrollTop = 0;
        // They roll for everybody: phones also ask for less motion to save the battery. A touch holds them.
        rollCredits();
        $('crClose').focus();
        hear();
    }
    function closeCredits() {
        $('ovCredits').classList.remove('on');
        roll?.cancel();
        roll = crDrag = null;
        $('bCredits').focus();
        hear();
    }
    // A drag takes the credits up or down, and they go on from there; a tap holds them, and another lets them go.
    let crDrag = null;
    $('crScreen').addEventListener('pointerdown', e => {
        if (!roll || crDrag)
            return;
        crDrag = { id: e.pointerId, y: e.clientY, from: e.clientY, held: roll.playState === 'paused', moved: false };
        $('crScreen').setPointerCapture(e.pointerId);
        roll.pause();
    });
    $('crScreen').addEventListener('pointermove', e => {
        if (!roll || crDrag?.id !== e.pointerId)
            return;
        crDrag.moved ||= Math.abs(e.clientY - crDrag.from) > 8;
        if (crDrag.moved)
            roll.currentTime = Math.max(0, Math.min(roll.effect.getTiming().duration, roll.currentTime + (crDrag.y - e.clientY) / 36 * 1000));
        crDrag.y = e.clientY;
    });
    for (const end of ['pointerup', 'pointercancel'])
        $('crScreen').addEventListener(end, e => {
            if (crDrag?.id !== e.pointerId)
                return;
            const { held, moved } = crDrag;
            crDrag = null;
            // play() at the very end would start them over.
            if (roll && (moved || held) && roll.currentTime < roll.effect.getTiming().duration)
                roll.play();
        });
    $('bCredits').onclick = openCredits;
    $('crClose').onclick = closeCredits;
    window.addEventListener('resize', () => { if (roll) rollCredits(roll.currentTime / roll.effect.getTiming().duration); });
    document.addEventListener('visibilitychange', () => { if (roll && roll.playState !== 'finished') document.hidden ? roll.pause() : roll.play(); });
    $('bLibrary').onclick = $('bLibraryCfg').onclick = openLibrary;
    $('libClose').onclick = leaveLibrary;
    $('libRandom').onclick = () => { closeLibrary(); newGame(); };
    $('libList').onclick = e => {
        if (e.target.closest('[data-sheet]'))
            return openPaper({ title: T('sundial.sheet_title'), text: T('sundial.sheet') });
        const shelf = e.target.closest('[data-section]'), go = e.target.closest('[data-campaign]');
        if (shelf)
            return showSection(shelf.dataset.section);
        if (go) {
            closeLibrary();
            return playCampaign(Stories.CAMPAIGNS.find(c => c.id === go.dataset.campaign), !!go.dataset.over);
        }
        const b = e.target.closest('[data-case]'), c = b && getCase(b.dataset.case);
        if (c) {
            closeLibrary();
            newGame(undefined, c);
        }
    };
    const rejectionNote = () => { const r = window.GameAPI.lastRejection(); return r ? ' (' + r + ')' : ''; };
    async function llmVoice(x, intent, d, fallback) {
        if (intent === 'lu' || intent === 'ambient')
            return llmSocialExtra(intent, d, fallback);
        if (!cfg.key)
            return fallback;
        const blocked = aiBlocked();
        if (blocked) {
            aiState = 'fallback';
            lastAIError = blocked;
            return fallback;
        }
        const owner = game, rev = owner?.dialogRevision;
        const claims = d.testimony === 'none' ? [] : d.claims || [];
        if (!NPC_INFO[x])
            return fallback;
        const { sys, payload } = window.Prompts.social(x, d);
        try {
            const parsed = await askDialogue(sys, payload, raw => window.GameAPI.parseSocial(raw, x, claims, d.scenario), L("ui.invalid_response_format_or_factual_content_in_reaction_2078"));
            if (parsed?.tactic === "deflect" && !d.strategy?.targets.some(a => a.id === parsed.target)) {
                delete parsed.tactic;
                delete parsed.target;
            }
            if (game === owner && owner.dialogRevision === rev && !owner.over && (!d.social || owner.busy)) {
                aiState = 'on';
                lastAIError = '';
                render();
            }
            return parsed;
        }
        catch (e) {
            if (game === owner && owner.dialogRevision === rev && !owner.over && (!d.social || owner.busy)) {
                lastAIError = String(e.message || e);
                aiState = 'fallback';
                render();
            }
            return fallback;
        }
    }
    async function llmSocialExtra(intent, d, fallback) {
        if (!cfg.key)
            return fallback;
        const blocked = aiBlocked();
        if (blocked) {
            aiState = 'fallback';
            lastAIError = blocked;
            return fallback;
        }
        const owner = game, rev = owner?.dialogRevision, api = window.GameAPI;
        const { sys, payload } = intent === 'lu' ? window.Prompts.lu(d) : window.Prompts.ambient(d);
        try {
            const parsed = await askDialogue(sys, payload, raw => intent === 'lu' ? api.parseLu(raw, d.plans, owner.w.scenario) : api.parseAmbient(raw, d.pair, d.claims, owner.w.scenario), L("ui.invalid_social_response_2101"));
            if (game === owner && owner.dialogRevision === rev && owner.busy && !owner.over) {
                aiState = 'on';
                lastAIError = '';
                render();
            }
            return parsed;
        }
        catch (e) {
            if (game === owner && owner.dialogRevision === rev && owner.busy && !owner.over) {
                aiState = 'fallback';
                lastAIError = String(e.message || e);
                render();
            }
            return fallback;
        }
    }
    const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
    function baseCell(x, y, dark) {
        const t = MAP.T[y][x], g = MAP.G[y][x];
        let ch, c;
        switch (t) {
            case 'g':
                ch = hash(x, y) % 4 === 0 ? '.' : ' ';
                c = 'd2';
                break;
            case 's':
                ch = hash(x, y) % 3 === 0 ? '░' : ' ';
                c = 'd3';
                break;
            case 'w':
                ch = g || '█';
                c = /[A-ZÃÁÉÍÓÚÇ+]/.test(ch) ? 'n' : 'd2';
                break;
            case 'c':
                ch = hash(x, y) % 3 === 0 ? ',' : '"';
                c = 'd2';
                break;
            case 't':
                ch = '♣';
                c = 'n';
                break;
            case 'b':
                ch = '=';
                c = 'n';
                break;
            case 'm':
                ch = g;
                c = 'n';
                break;
            case 'l':
                ch = '¤';
                c = 'n';
                break;
            case 'p': {
                const pole = E.POLES.find(p => p.x === x && p.y === y);
                const off = game.isDark(pole.q);
                const soon = !off && game.w.blackout[pole.q] - game.min < 1.5;
                ch = off ? '¡' : '¥';
                c = off ? 'd3' : (soon && Math.random() < 0.5 ? 'd2' : 'b');
                return [ch, c];
            }
            default:
                ch = '?';
                c = 'n';
        }
        if (dark)
            c = c === 'b' || c === 'n' ? 'd2' : 'd3';
        return [ch, c];
    }
    function comparisonPairs(cards) {
        const cs = cards.filter(c => c.k === 'claim'), out = [];
        for (let i = 0; i < cs.length; i++)
            for (let j = i + 1; j < cs.length; j++) {
                const a = cs[i], b = cs[j];
                if (a.speaker !== b.speaker && E.contradicts(a, b))
                    out.push({ a, b, from: Math.max(a.t0, b.t0), to: Math.min(a.t1, b.t1) });
            }
        return out.sort((p, q) => p.a.subject.localeCompare(q.a.subject) || p.from - q.from || p.a.n - q.a.n);
    }
    function hasAccusation(g) {
        if (!g || !g.w || g.over)
            return false;
        const cs = g.cards.filter(c => !c.fake), evidence = cs.filter(c => ['peg', 'frg', 'snf', 'odr'].includes(c.k));
        for (const { a, b } of comparisonPairs(cs))
            for (const x of new Set([a.speaker, b.speaker])) {
                if (!NPCS.includes(x) || g.refusing[x])
                    continue;
                if (evidence.some(e => E.validateBoard(g.w, cs, x, a, b, e).ok))
                    return true;
            }
        return false;
    }
    function updateAccusationNotice() {
        if (!game || !game.w)
            return;
        const ready = hasAccusation(game), locked = game.board.locked;
        $('bDirectMap').textContent = game.stats.wrongAccusations ? L("ui.accuse_last_chance_2150") : L("ui.accuse_now_2151");
        const btn = $('bDiary');
        btn.textContent = locked ? L("ui.board_2153") : ready ? L("ui.diary_2154") : L("ui.diary_2155");
        btn.classList.toggle('ready', ready || locked);
        $('bKit').classList.toggle('ready', ready || locked);
        if (ready && !game.accusationNotified && !locked && !game.over && !document.getElementById('ovIntro').classList.contains('on')) {
            game.accusationNotified = true;
            ui.log(L("ui.there_is_enough_information_to_support_an_accusation_s_2159"), 'hint');
        }
    }
    // The square in pixel art (world/dist/world.js), drawn in place of the text map when the build
    // carries it. The game keeps its grid and rules; the world only draws the state it is given.
    // V switches between the two views.
    let world3d = null, worldWanted = !!FACES || store.get('mp_world') !== '0';
    const worldOn = () => !!world3d && worldWanted;
    function setupWorld() {
        if (!world3d && worldWanted && window.PracaWorld) {
            try {
                world3d = window.PracaWorld.mount($('mapwrap'), {
                    W, H, top: 3, bottom: 23, language,
                    quadAt: (x, y) => MAP.Q[y][x],
                    canMove: () => canWalk(),
                    canEnter: (x, y) => canWalkThrough(x, y, game.occupied(true), true),
                    onStep(dx, dy) {
                        if (!canWalk()) return null;
                        game.move(dx, dy);
                        return { x: game.p.x, y: game.p.y };
                    },
                    talking: ui.talking,
                    side() {
                        const d = $('dlg');
                        return sideQuery.matches && !isDesk() && d.classList.contains('on') ? d.offsetWidth / window.innerWidth : 0;
                    },
                    covered: () => !!document.querySelector('.ov.on:not(#ovScene)'),
                    ready: () => !music || music.settled,
                    onStatus: squareStatus,
                    tune: () => music?.state.place === 'ze' && music.state.playing ? music.state.at : -1,
                    onCell: c => clickCell(c, false),
                    onEvent: squareEvent,
                });
                world3d.canvas.addEventListener('click', e => { const c = world3d.pick(e.clientX, e.clientY); if (c) clickCell(c, true); });
            }
            catch (err) {
                console.warn('pixel world unavailable', err);
                world3d = null;
                worldWanted = false;
            }
        }
        if (world3d) world3d.show(worldWanted);
        $('app').classList.toggle('world', worldOn());
    }
    function squareEvent(what) {
        if (what === 'away') return beheld?.();
        if (what.startsWith('ghost:')) return game.ghostNear(what.slice(6));
        if (what.startsWith('coronel:')) {
            if (what === 'coronel:exu') sound.flock('blast');
            return game.coronelScene?.(what.slice(8));
        }
        if (what.startsWith('ze:')) {
            if (what === 'ze:tune' || what === 'ze:hush') {
                tuned = what === 'ze:tune' ? game : null;
                return hear();
            }
            return game.zeScene?.(what.slice(3));
        }
        if (what.startsWith('miss:')) return game.missScene?.(what.slice(5));
        if (what.startsWith('guide:')) return game.guideCame?.(what.slice(6));
        if (what.startsWith('watch:')) return game.watch(what === 'watch:1');
        if (what.startsWith('near:')) return game.visitorNear(what.slice(5));
        if (what.startsWith('isle:')) {
            game.isle = what === 'isle:1';
            return render();
        }
        if (what === 'speak:visitor') return canWalk() && game.visitor && game.talkVisitor();
        if (what === 'speak:ghost') return canWalk() && game.ghost && game.talkGhost();
        if (what === 'speak') return canWalk() && (game.ghost ? game.talkGhost() : game.talkVisitor());
        if (what !== 'window') sound.flock(what);
        game.sighted(what);
    }
    /** How the loading of the painted square goes, on the title screen and over the empty square. */
    const opened = Date.now();
    function squareStatus(what, detail, show) {
        // A square that comes quickly needs no notice, nor one that is already on this computer (desktop/main.js).
        if ((what === 'loading' || what === 'building') && (location.protocol === 'app:' || Date.now() - opened < 2000))
            return;
        const el = $('loadNote'), text = what === 'ready' ? '' : fillIn(L('ui.square_' + what), { n: detail });
        el.hidden = !text;
        el.textContent = text;
        el.classList.toggle('bad', what === 'failed');
        show?.(text);
    }
    const WORLD_DIR = { arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right' };
    document.addEventListener('keyup', e => {
        if (!world3d) return;
        const k = e.key.toLowerCase();
        if (WORLD_DIR[k]) world3d.hold(WORLD_DIR[k], false);
        if (k === 'shift') world3d.hold('run', false);
    });
    window.addEventListener('blur', () => world3d && world3d.release());
    function toggleWorld() {
        // The painted square has no text map: its names and sides are those of the picture.
        if (FACES)
            return world3d?.map();
        if (!window.PracaWorld) return;
        worldWanted = !worldWanted;
        store.set('mp_world', worldWanted ? '1' : '0');
        setupWorld();
        fitMap();
        render();
    }
    const SIGNS = {
        hp: '<path d="M12 20s-7-4.500-7-10a4 4 0 0 1 7-2.500a4 4 0 0 1 7 2.500c0 5.500-7 10-7 10z"/>',
        san: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.500"/>',
        en: '<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>',
    };
    /** Clock, place and how the player holds up, for the page of the painted square. The lamps show once one is out. */
    function paintedHud(g) {
        const el = $('hudText');
        if (!el.querySelector('.pName'))
            el.innerHTML = '<div class="pWhen"><b></b><span class="pName"><i></i></span></div><div class="pRest"></div>';
        const bar = (cls, name, v, low) => `<div class="pBar ${cls}${v < low ? ' low' : ''}" title="${name}"><svg aria-label="${name}" role="img" viewBox="0 0 24 24">${SIGNS[cls]}</svg><u><i style="width:${Math.max(0, Math.min(100, v))}%"></i></u><span>${Math.round(v)}</span></div>`;
        const dark = g.node && g.isDark(NODES[g.node].q), out = QUADS.filter(q => g.isDark(q));
        el.querySelector('.pWhen b').textContent = g.clock;
        // The name keeps its element, so that it does not start sliding again at every minute.
        const name = el.querySelector('.pName i'), place = (g.node ? NODES[g.node].name : L("ui.the_square")) + (dark ? L("ui.dark_2231") : '');
        if (name.textContent !== place) {
            name.textContent = name.parentElement.title = place;
            slideName();
        }
        const lamps = esc(fillIn(L("ui.lamps_out"), { names: out.map(q => QUAD_NAMES[q]).join(', ') }));
        el.querySelector('.pRest').innerHTML = bar('hp', L("ui.bar_health"), g.hp, 30) + bar('san', L("ui.bar_sanity"), g.san, 35) + bar('en', L("ui.bar_energy"), g.en, 10) +
            (out.length ? `<div class="pLamps" role="img" aria-label="${lamps}" title="${lamps}">${QUADS.map(q => `<i${g.isDark(q) ? ' class="out"' : ''}></i>`).join('')}</div>` : '');
        $('kitNote').textContent = g.stroll ? g.sky.name : [g.sky.name, `Monster ${g.monster}`, smokes() && `${L("ui.cigarettes")} ${g.cig}`].filter(Boolean).join(' · ');
    }
    /** A name wider than its room goes from one side to the other, with a pause at each end. */
    function slideName() {
        const room = document.querySelector('.pName'), name = room?.firstElementChild;
        if (!name)
            return;
        name.classList.remove('slides');
        const over = room.clientWidth ? Math.ceil(name.scrollWidth - room.clientWidth) : 0;
        if (over <= 0)
            return;
        name.style.setProperty('--over', -over - 2 + 'px');
        name.style.animationDuration = Math.max(7, over / 26 * 5) + 's';
        void name.offsetWidth;
        name.classList.add('slides');
    }
    // The sounds follow the game: silent on the title and end screens, low behind a menu.
    const sound = window.Sound.player();
    const music = window.Music.open();
    let hush = 0; // until when the music makes room for the birds
    let lampsOut = false;
    let tuned = null; // the game in which Zé Pilintra's music is on
    let sampling = 0; // until when a sound is heard for its volume, whatever is on the screen
    function hear() {
        const g = game, roost = g?.w && g.socialWorld && !g.over ? g.roost : null;
        // On the painted square the east of the old map is on the left (Museu do Doce).
        if (Date.now() < sampling)
            sound.set({ sky: 'clear', roost: { far: 99, side: 0, dark: false }, quiet: false });
        else
            sound.set(roost && { sky: { cult: 'deep', saucer: 'hum', yellow: 'deep', migo: 'hum' }[g.omen?.kind] || g.weather || (g.rainOn ? 'drizzle' : 'clear'), roost: { ...roost, side: FACES ? -roost.side : roost.side }, quiet: !!document.querySelector('.ov.on') });
        if (!music)
            return;
        // Browsers keep a page silent until it is touched.
        $('soundNote').hidden = !(isDesk() && music.state.blocked && $('ovIntro').classList.contains('on'));
        if ($('ovCredits').classList.contains('on')) {
            music.set('credits');
            // The last card stays until the song is over.
            if (music.state.over && roll?.playState === 'finished')
                closeCredits();
            return;
        }
        if ($('ovIntro').classList.contains('on'))
            return music.set('title');
        if (!roost)
            return music.set(null);
        if (tuned === g)
            return music.set('ze', document.querySelector('.ov.on') ? 0.6 : 1);
        // The lamps by the playground go out: the music steps back and lets the birds scream.
        if (roost.dark && !lampsOut)
            hush = Date.now() + 14000;
        lampsOut = roost.dark;
        music.set('game', Date.now() < hush || roost.dark && roost.far < 7 ? 0.25 : document.querySelector('.ov.on') ? 0.6 : 1);
    }
    /** What the crime left at its place, until somebody examines it there. It is only seen: the clue still comes from examining. */
    function proof(g) {
        const art = window.Things.evidence(g), { zone: [x0, y0, x1, y1], c: [cx, cy], q } = NODES[g.w.S], cells = [];
        if (!art || g.isDark(q) && g.node !== g.w.S)
            return [];
        for (let y = y0; y <= y1; y++)
            for (let x = x0; x <= x1; x++)
                if (E.walkable(x, y) && (x !== cx || y !== cy) && !g.items.some(i => i.x === x && i.y === y))
                    cells.push({ x, y, d: Math.hypot(x - cx, y - cy) });
        // One of the closest, always the same one in the same game.
        const at = cells.sort((a, b) => a.d - b.d)[g.w.seed % Math.min(4, cells.length)];
        return at ? [{ x: at.x, y: at.y, art }] : [];
    }
    function render() {
        coach();
        hear();
        if (!game || !game.w)
            return;
        if (worldWanted && !world3d) setupWorld();
        const g = game, rows = [];
        // Only the square drawn by Godot shows what people say over their heads.
        g.overhead = !!world3d?.free && worldOn();
        const ents = {};
        const dk = p => g.isDark(g.quadAt(p)) ? ' dk' : '';
        for (const x of NPCS)
            if (g.visible(x))
                ents[g.k(g.ent[x])] = [EMOJI[x], `e e-${x}${dk(g.ent[x])}${g.board.suspect === x ? ' sus' : ''}`];
        if (g.visible('lu'))
            ents[g.k(g.ent.lu)] = [EMOJI[looks('lu')], 'e e-lu' + dk(g.ent.lu)];
        const lying = g.items.filter(i => g.inSight(i) && (!g.isDark(g.quadAt(i)) || Math.max(Math.abs(i.x - g.p.x), Math.abs(i.y - g.p.y)) <= 2));
        for (const i of lying)
            ents[g.k(i)] = ents[g.k(i)] || ['◆', 'b' + (g.story ? ' blink' : '')];
        for (const [x, at] of Object.entries(g.guests || {}))
            if (at.here && g.visible(x))
                ents[g.k(at)] = [EMOJI[x], 'e' + dk(at)];
        ents[g.k(g.dog)] = [EMOJI.dog, 'e e-dog' + dk(g.dog)];
        ents[g.k(g.p)] = [EMOJI[looks('me')], 'e e-me' + (g.min < g.emberUntil ? ' blink' : '')];
        if (worldOn()) {
            const adjNow = g.adjacentAll();
            world3d.sync({
                game: gameCount, lead: window.Localization.lead,
                me: g.p, dog: g.dog, minutes: g.min, rain: g.rainOn, weather: g.weather || (g.rainOn ? 'drizzle' : 'clear'), ember: g.min < g.emberUntil,
                ents: Object.fromEntries([...NPCS, 'lu'].map(x => [x, g.ent[x] && { x: g.ent[x].x, y: g.ent[x].y, vis: g.visible(x), name: nm(x), near: adjNow.includes(x), suspect: g.board.suspect === x }])),
                dark: Object.fromEntries(QUADS.map(q => [q, g.isDark(q)])), failing: g.failing,
                anyDark: g.isDark(g.quadAt(g.p)),
                chatter: g.chatter, hints: g.hints,
                items: [...lying.map(i => ({ x: i.x, y: i.y, art: window.Things.of(g, i) })), ...proof(g)],
                guests: Object.fromEntries(Object.entries(g.guests || {}).filter(([x, at]) => at.here && (FACES || g.visible(x))).map(([x, at]) => [x, { x: at.x, y: at.y, name: nm(x), icon: EMOJI[x] || '●', ghost: !!(at.ghost || at.shade) }])),
                landmark: !FACES && g.story ? g.landmark : null,
                bait: g.lookout || null, screening: g.screening || null, omen: g.omen, company: g.quiet ? [] : g.company, stroll: !!g.stroll, escort: !!g.escort, guide: g.guide, coronel: g.coronel, ze: g.ze, miss: g.miss, names: g.names,
                scene: g.story ? g.landmark : { x: NODES[g.w.S].c[0], y: NODES[g.w.S].c[1], name: L("ui.map_scene") },
            });
        }
        else {
        const cam = rowsVis < H;
        const r0 = cam ? Math.max(0, Math.min(H - rowsVis, g.p.y - Math.floor(rowsVis / 2))) : 0, r1 = cam ? r0 + rowsVis : H;
        const c0 = colsVis < W ? Math.max(0, Math.min(W - colsVis, g.p.x - Math.floor(colsVis / 2))) : 0, c1 = c0 + colsVis;
        mapOrigin = { x: c0, y: r0 };
        for (let y = r0; y < r1; y++) {
            let row = '';
            for (let x = c0; x < c1; x++) {
                const dark = g.isDark(MAP.Q[y][x]) && Math.max(Math.abs(x - g.p.x), Math.abs(y - g.p.y)) > 2;
                let [ch, c] = ents[x + ',' + y] || baseCell(x, y, dark);
                if (g.rainOn && !ents[x + ',' + y] && E.walkable(x, y) && Math.random() < .035) {
                    ch = Math.random() < .5 ? "'" : ',';
                    c = 'd2';
                }
                row += `<span class="mapcell ${c}">${esc(ch)}</span>`;
            }
            rows.push(`<div class="maprow">${row}</div>`);
        }
        $('map').innerHTML = rows.join('');
        }
        const bar = (v, n = 8) => { const f = Math.max(0, Math.round(v / 100 * n)); return '█'.repeat(f) + '░'.repeat(n - f); };
        const streetlights = QUADS.map(q => QUAD_NAMES[q][0] + (g.isDark(q) ? '·' : '¥')).join(' ');
        const here = L("ui.pra_a_cel_pedro_os_rio_2193") + (g.node ? ' › ' + NODES[g.node].shortName : '');
        const ai = cfg.key ? (aiState === 'fallback' ? L("ui.ai_local_2197") : aiState === 'on' ? L("ui.ai_on_2199") : L("ui.ai_ready_2200")) : L("ui.ai_off_2201");
        updateObjective(g);
        if (FACES)
            paintedHud(g);
        else
            $('hudText').innerHTML =
            `<span class="b">${g.clock}${L("ui.fri_20_11_2204")}${g.sky.name}  ${streetlights}\n` +
                `HP <span class="${g.hp < 30 ? 'b blink' : 'n'}">${bar(g.hp)}</span>${String(Math.round(g.hp)).padStart(4)}  SAN <span class="${g.san < 35 ? 'b blink' : 'n'}">${bar(g.san)}</span>${String(Math.round(g.san)).padStart(4)}\n` +
                `EN <span class="${g.en < 10 ? 'b blink' : 'n'}">${bar(g.en)}</span>${String(Math.round(g.en)).padStart(4)}  M×${g.monster}${smokes() ? ` C×${g.cig}` : ''} <span class="d2"${aiState === 'fallback' && lastAIError ? ` title="${esc(lastAIError)}"` : ''}>${ai}</span>\n` +
                `<span class="d2">@ ${esc(here)}${g.node && g.isDark(NODES[g.node].q) ? L("ui.dark_2231") : ''}${g.board.locked ? L("ui.board_2234") + esc(nm(g.board.suspect)) : ''}</span>`;
        renderNear();
        setPrice($('bDog'), 'sniff');
        setPrice($('bWait'), 'wait');
        updateAccusationNotice();
    }
    let zoom = store.get('mp_zoom') !== '0', rowsVis = H, colsVis = W, mapOrigin = { x: 0, y: 0 };
    // Desktop layout: a mouse (or touchpad) and a wide window. The map then sits on the left at full
    // size, and the HUD, the log or dialog and a keyboard toolbar sit on the right.
    const deskQuery = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 900px)');
    // On a phone held sideways a conversation is a column at the right (painted.css).
    const sideQuery = window.matchMedia('(orientation: landscape) and (max-height: 560px)');
    const isDesk = () => $('app').classList.contains('desk');
    function applyLayout() {
        $('app').classList.toggle('desk', deskQuery.matches);
        $('keysHelp').hidden = !deskQuery.matches;
        if (game && game.w) {
            fitMap();
            render();
        }
    }
    deskQuery.addEventListener('change', applyLayout);
    function fitMap() {
        const split = !FACES && !isDesk() && sideQuery.matches && window.innerWidth >= 568;
        $('app').classList.toggle('split', split);
        if (worldOn()) {
            if (!isDesk() && !FACES && !split) {
                const app = $('app'), inDlg = $('dlg').classList.contains('on'), h = app.clientHeight || window.innerHeight;
                const floor = h < 560 ? 72 : 100;
                $('mapwrap').style.height = Math.max(floor, h - $('top').offsetHeight - (inDlg ? Math.max(220, h * .62) : $('controls').offsetHeight + Math.max(48, h * .24)) - 12) + 'px';
            }
            else $('mapwrap').style.height = '';
            world3d.resize();
            return;
        }
        $('mapwrap').style.height = '';
        if (isDesk()) {
            const wrap = $('mapwrap'), cell = Math.max(8, Math.min((wrap.clientWidth - 16) / W, (wrap.clientHeight - 16) / H / 1.25, 30));
            colsVis = W;
            rowsVis = H;
            $('map').style.setProperty('--cell', cell + 'px');
            $('map').style.setProperty('--cellh', cell * 1.25 + 'px');
            $('map').style.fontSize = (cell * 1.5) + 'px';
            return;
        }
        const app = $('app'), inDlg = $('dlg').classList.contains('on');
        const h = app.clientHeight || window.innerHeight, w = $('mapwrap').clientWidth - 4;
        const hAvail = split ? $('mapwrap').clientHeight - 6 : Math.max(h < 560 ? 60 : 100, h - $('top').offsetHeight - (inDlg ? Math.max(220, h * .62) : $('controls').offsetHeight + Math.max(48, h * .24)) - 12);
        const fullCell = Math.min(w / W, hAvail / H / 1.25);
        let cell = zoom || inDlg ? Math.min(w / W, 18) : fullCell;
        colsVis = W;
        // On narrow screens the width already caps the cell size, so zoom enlarges the cells and
        // follows Cláudio horizontally as well.
        if (zoom && !inDlg && w / W < 14) {
            cell = 16;
            // Leave room for the emoji in the last column, which is wider than its cell.
            colsVis = Math.max(12, Math.floor((w - 8) / cell));
        }
        const ch = cell * 1.25;
        rowsVis = zoom || inDlg ? Math.max(4, Math.min(H, Math.floor(hAvail / ch))) : H;
        $('map').style.setProperty('--cell', cell + 'px');
        $('map').style.setProperty('--cellh', ch + 'px');
        $('map').style.fontSize = (cell * 1.5) + 'px';
    }
    $('zoomBtn').onclick = () => {
        zoom = !zoom;
        store.set('mp_zoom', zoom ? '1' : '0');
        if (worldOn()) world3d.zoom(zoom ? -1 : 1);
        fitMap();
        render();
    };
    // The log follows new lines unless the player has scrolled up to reread something.
    let logHold = false, logAuto = false;
    $('log').addEventListener('scroll', () => {
        const el = $('log');
        if (logAuto) {
            logAuto = false;
            return;
        }
        logHold = el.scrollHeight - el.scrollTop - el.clientHeight > 36;
    });
    function scrollLog(top) {
        const el = $('log'), target = top === undefined ? el.scrollHeight - el.clientHeight : top;
        if (Math.abs(el.scrollTop - target) > 1) {
            logAuto = true;
            el.scrollTop = target;
        }
    }
    let noticeTimer;
    function renderLog() {
        const el = $('log');
        const last = logLines.slice(-60);
        if (FACES && !isDesk() && last.length && !document.querySelector('.ov.on, #dlg.on')) {
            clearTimeout(noticeTimer);
            el.classList.add('fresh');
            noticeTimer = setTimeout(() => el.classList.remove('fresh'), 6400);
        }
        const beat = last[last.length - 1]?.beat;
        el.innerHTML = last.map((l, i) => `<p class="${l.cls}${i < last.length - 6 ? ' old' : ''}${l.beat !== beat ? ' past' : ''}">${esc(l.t)}</p>`).join('');
        if (!logHold)
            scrollLog();
    }
    /** The short line that says what to do now: the game's own lead when there is one, else a concrete first step. */
    function nextLeadOf(g) {
        if (!g || !g.w)
            return '';
        if (typeof g.nextLead === 'function') {
            try {
                const lead = g.nextLead();
                if (lead != null && String(lead).trim())
                    return String(lead).trim();
            }
            catch (e) { }
        }
        if (g.story)
            return String(g.goal || (typeof g.text === 'function' ? g.text('open_hint') : '') || '').trim();
        if (g.board?.locked && g.board.suspect)
            return fillIn(L("ui.objective_case_locked"), { who: nm(g.board.suspect) });
        if (hasAccusation(g))
            return L("ui.objective_case_ready");
        const claims = (g.cards || []).filter(c => c.k === 'claim').length;
        if (claims)
            return fillIn(L("ui.objective_case_statements"), { time: g.w.time });
        return fillIn(L("ui.objective_case_start"), { place: NODES[g.w.S]?.locationPhrase || '', time: g.w.time });
    }
    let objShown = '', facesShown = '';
    /** The five of a clear crime, always in sight: whoever has been ruled out goes dim. A touch opens the diary. */
    function showFaces(g) {
        const all = g.faces?.() || [], sign = all.map(f => f.who + f.out).join() + (g.over ? '' : '.');
        $('five').hidden = !all.length;
        if (sign === facesShown)
            return;
        facesShown = sign;
        $('five').innerHTML = all.map(f => `<button class="${f.out ? 'out' : ''}" data-who="${f.who}" title="${esc(f.name)}: ${esc(f.state)}" aria-label="${esc(f.name)}: ${esc(f.state)}" type="button">${face(f.who)}</button>`).join('');
    }
    /** Whose face was touched, and what came of the last reason tried: the diary opens on them. */
    let suspect = null, verdict = null;
    $('five').onclick = e => {
        if (!game?.faces || game.busy)
            return;
        const x = e.target.closest('[data-who]')?.dataset.who;
        if (game.over)
            return $('bDiary').click();
        verdict = null;
        $('bDiary').click();
        suspect = x || null;
        renderDiary();
        $('dBody').querySelector('.suspect.on')?.scrollIntoView({ block: 'nearest' });
    };
    /** What was heard and read of the victim: it says who they were, and rules nobody out. */
    const about = g => g.cards.length ? `<h3>${esc(g.X('about'))}</h3><p class="note">${esc(g.X('about_note'))}</p>` + g.cards.map(c => `<p>${c.src ? `<b>${esc(c.src)}:</b> ` : ''}${esc(c.text)}</p>`).join('') : '';
    /** The page of a clear crime: what is known, and the five. Ruling somebody out is choosing the fact that does it. */
    function suspectsPage(g, body) {
        const say = T('clear.text'), all = g.faces(), top = body.scrollTop;
        const card = f => {
            const on = f.who === suspect, picking = on && f.rule, reasons = picking ? g.reasons(f.who) : [];
            const lines = [on && verdict?.ok ? '' : f.why, f.says, f.marks.join(' · ')].filter(Boolean).map(t => `<p${t === f.why ? ' class="why"' : ''}>${esc(t)}</p>`).join('');
            const pick = picking ? `<div class="pick"><b>${esc(g.X(reasons.length ? 'pick' : 'pick_none', { who: T('clear.names')[f.who] }))}</b>${reasons.map(r => `<button data-reason="${r.id}" type="button">${esc(r.text)}</button>`).join('')}</div>` : '';
            const buttons = [f.rule && !picking && `<button data-rule="${f.who}" type="button">${esc(say.rule_out)}</button>`, picking && `<button data-rule="" type="button">${esc(say.pick_back)}</button>`,
                f.accuse && `<button data-accuse="${f.who}" type="button">${esc(L("ui.accuse_2293"))}</button>`].filter(Boolean).join('');
            return `<div class="suspect${f.out ? ' out' : ''}${on ? ' on' : ''}${picking ? ' picking' : ''}">${face(f.who)}<div><b>${esc(f.name)}</b> <span class="state">${esc(f.state)}</span>${on && verdict ? `<p class="verdict${verdict.ok ? ' ok' : ''}" role="status">${esc(verdict.text)}</p>` : ''}${lines}${pick}${buttons}</div></div>`;
        };
        body.innerHTML = `<h3>${esc(g.question)}</h3><p>${esc(g.text('rule'))}</p>` + g.traces().map(t => `<p class="trace">${esc(t)}</p>`).join('') + `<div class="suspects">${all.map(card).join('')}</div>` + about(g);
        body.scrollTop = top;
        const again = () => { renderDiary(); body.querySelector('.suspect.on')?.scrollIntoView({ block: 'nearest' }); };
        body.querySelectorAll('[data-rule]').forEach(b => b.onclick = () => { suspect = b.dataset.rule || null; verdict = null; again(); });
        body.querySelectorAll('[data-reason]').forEach(b => b.onclick = () => {
            verdict = g.rule(suspect, b.dataset.reason);
            if (g.over)
                return closeDiary();
            again();
        });
        body.querySelectorAll('[data-accuse]').forEach(b => b.onclick = () => { closeDiary(); g.accuse(b.dataset.accuse); });
    }
    function updateObjective(g) {
        const el = $('objText');
        if (!el)
            return;
        const text = nextLeadOf(g) || L("ui.objective_story_default");
        if (text !== objShown) {
            objShown = text;
            el.textContent = text;
            el.title = text;
        }
        showFaces(g);
        if (g.question)
            document.querySelector('#objective .objLabel').textContent = g.question;
        else if (FACES)
            document.querySelector('#objective .objLabel').textContent = [L("layout.objective")[0] + L("layout.objective").slice(1).toLowerCase(), g.story && `${g.progress.label} ${g.progress.text}`, g.board?.locked && `${L("ui.board_name")}: ${nm(g.board.suspect)}`].filter(Boolean).join(' · ');
    }
    const briefOpen = () => $('ovBrief').classList.contains('on');
    /** Before the clock starts: name, description and a concrete first lead over the square, with the time stopped. */
    function openBriefing(g) {
        if (!g || !g.w)
            return;
        const sc = g.w.scenario || {}, title = sc.title || (typeof g.text === 'function' ? g.text('title') : '') || '';
        const desc = sc.context || '';
        const premise = g.story ? g.text('open') : fillIn(L('field.sound'), {
            sound: sc.sound, time: g.w.time, place: NODES[g.w.S].locationPhrase
        });
        const lead = g.stroll ? '' : nextLeadOf(g);
        $('briefKind').textContent = g.stroll ? g.text('kind') : g.story && Stories.campaignOf(g.story.id) ? episodeOf(g.story.id) : g.story && !g.faces ? L("ui.brief_kind_story") : L("ui.brief_kind_case");
        $('briefTitle').textContent = title;
        $('briefDesc').textContent = [desc, premise].filter(Boolean).join('\n\n');
        $('briefLeadLabel').textContent = L("ui.brief_first_lead");
        $('briefLeadText').textContent = lead;
        $('briefLeadBox').hidden = !lead;
        $('briefNote').textContent = g.stroll ? g.text('open_hint') : L("ui.brief_hint");
        $('bBriefOk').textContent = L("ui.brief_ok");
        $('log').classList.remove('fresh');
        $('ovBrief').classList.add('on');
        $('ovBrief').querySelector('.briefCard').scrollTop = 0;
        setTimeout(() => { if (briefOpen())
            $('bBriefOk').focus({ preventScroll:true }); }, 0);
        hear();
    }
    function closeBriefing() {
        if (!briefOpen())
            return;
        $('ovBrief').classList.remove('on');
        queueMicrotask(showScene);
        try {
            document.activeElement?.blur?.();
        }
        catch (e) { }
        if (game?.w) {
            fitMap();
            render();
            saveSoon();
        }
        hear();
    }
    $('bBriefOk').onclick = closeBriefing;
    /** Everything written so far, in a panel of its own, so the bottom of the screen is not the only place to reread it. */
    function showScene() {
        if (!game?.pagesToRead?.length || game.over || briefOpen()) return;
        stopMove();
        const [line] = game.pagesToRead;
        const colon = line.indexOf(': ');
        const prefix = colon > 0 && colon < 30 ? line.slice(0, colon) : '';
        const who = prefix && Object.keys(EMOJI).find(x => x !== 'dog' && nm(x) === prefix), pic = $('sceneFace');
        const speaker = who ? prefix : '';
        pic.hidden = !who;
        if (who)
            pic.innerHTML = face(who);
        $('sceneTitle').textContent = speaker || game.w.scenario.title;
        $('sceneText').textContent = speaker ? line.slice(colon + 2) : line;
        $('sceneNext').textContent = L(game.pagesToRead.length > 1 ? 'field.next' : 'field.finish');
        $('ovScene').classList.add('on');
        $('sceneText').parentElement.scrollTop = 0;
        $('sceneNext').focus({ preventScroll:true });
        saveNow();
    }
    $('sceneNext').onclick = () => {
        ui.log(game.pagesToRead.shift(), 'npc');
        if (game.pagesToRead.length) return showScene();
        $('ovScene').classList.remove('on');
        saveNow();
    };
    function renderHistory() {
        const rows = logLines.map(l => `<p class="${l.cls}">${esc(l.t)}</p>`).join('');
        $('hBody').innerHTML = rows || `<p class="note">${esc(L("ui.history_empty"))}</p>`;
    }
    function openHistory() {
        stopMove();
        renderHistory();
        $('ovHistory').classList.add('on');
        $('hBody').scrollTop = $('hBody').scrollHeight;
        $('hClose').focus();
        hear();
    }
    function closeHistory() {
        if (!$('ovHistory').classList.contains('on'))
            return;
        $('ovHistory').classList.remove('on');
        $('bHistory')?.focus();
        hear();
    }
    $('bHistory').onclick = openHistory;
    $('hClose').onclick = closeHistory;
    /** What an action costs, always written and placed the same way; marked when the energy is short. */
    function priceTag(kind) {
        const tag = document.createElement('small');
        tag.className = 'price' + (game.affords(kind) ? '' : ' low');
        tag.textContent = game.price(kind);
        return tag;
    }
    function setPrice(button, kind) {
        button.querySelector('.price')?.remove();
        if (kind && !game?.stroll)
            button.append(priceTag(kind));
    }
    /** One button for each thing at hand, so that nobody stands in the way of anything: E does the first, 2 to 9 the others. */
    let nearShown = '', fold = null;
    /** On the painted page only the main action is in sight; the others and the bag open above it, one at a time. */
    function openFold(which) {
        fold = which;
        for (const [button, id] of [['bMore', 'near'], ['bKit', 'kit']]) {
            $(id).classList.toggle('open', fold === id);
            $(button).setAttribute('aria-expanded', fold === id);
        }
    }
    if (FACES) {
        $('bKit').hidden = false;
        $('bHistory').textContent = L("layout.history");
        $('bHistory').dataset.key = 'H';
        $('kit').insertBefore($('bHistory'), $('bDirectMap'));
        $('bMore').onclick = () => openFold(fold === 'near' ? null : 'near');
        $('bKit').onclick = () => openFold(fold === 'kit' ? null : 'kit');
        // Whatever is chosen there closes it, and so does a touch anywhere else.
        document.addEventListener('click', e => { if (fold && !e.target.closest('#bMore, #bKit, #kitNote')) openFold(null); });
        new ResizeObserver(slideName).observe($('hudText'));
        new ResizeObserver(() => $('app').style.setProperty('--top-height', $('top').offsetHeight + 'px')).observe($('top'));
    }
    function renderNear() {
        const all = game.nearby().slice(0, 9), shown = !!game.stroll + JSON.stringify(all.map(o => [o.id, o.label, o.cost && game.price(o.cost), o.cost && game.affords(o.cost)]));
        if (shown === nearShown)
            return;
        nearShown = shown;
        const [first, ...others] = all;
        $('bA').textContent = first ? first.label.toUpperCase() : game.stroll ? 'CHRISTOPHER' : L("ui.examine_2242");
        setPrice($('bA'), first?.cost);
        const rows = $('near').children.length, n = others.length;
        $('bMore').textContent = n === 1 ? L("ui.more_action") : fillIn(L("ui.more_actions"), { n });
        $('bMore').hidden = !FACES || !n;
        if (!n && fold === 'near')
            openFold(null);
        $('near').replaceChildren(...others.map((o, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.dataset.key = i + 2;
            b.textContent = o.label;
            setPrice(b, o.cost);
            b.onclick = () => { b.blur(); game.act(o.id); };
            return b;
        }));
        if (!isDesk() && rows !== others.length)
            fitMap();
    }
    let dlgModal = false, dlgWhoCur = null;
    function openDialog(d) {
        stopMove();
        const was = $('dlg').classList.contains('on');
        $('log').style.display = 'none';
        $('controls').style.display = 'none';
        $('dlg').classList.add('on');
        if (!was) {
            fitMap();
            render();
        }
        const who = d.who;
        if (FACES)
            $('portrait').innerHTML = `<img alt="" src="${game.omen?.jars?.includes(who) ? FACES.jarra : FACES[looks(who)] || FACES[looks('me')]}">`;
        else
            $('portrait').textContent = EMOJI[looks(who)] || EMOJI[looks('me')];
        updateObjective(game);
        $('dlgWho').textContent = nm(who || 'me');
        const COL = VB.on ? VB.npcColors : { bento: '#55dcff', fiscal: '#ffe14a', tereza: '#ff8ae0', guri: '#ffa04a', leitor: '#bba4ff', lu: '#ff5a5a' };
        $('dlgWho').style.color = $('portrait').style.color = (who && COL[who]) || '';
        $('dlgRole').textContent = NPCS.includes(who) ? (game.social.mood(who) || game.hpMood()) : window.GameAPI.GHOSTS[who] || game.guests?.[who]?.ghost ? L("game.ghost_role") : who && who !== 'lu' ? game.roleOf(who) : '';
        const ab = $('bAccuse');
        dlgModal = !!d.modal;
        dlgWhoCur = who;
        ab.hidden = game.over || dlgModal;
        $('bDlgDiary').hidden = game.over || dlgModal;
        // Leave stays at the end of the list; the header ✕ reaches it without scrolling.
        $('bDlgClose').hidden = !(d.options || []).some(o => o.leave);
        const lockedHere = game.board.locked && game.board.suspect === who;
        ab.textContent = L("ui.accuse_2293");
        const ready = hasAccusation(game);
        ab.classList.toggle('ready', ready || lockedHere);
        if (d.accusable && ready && !game.board.locked)
            $('dlgRole').textContent = L("ui.enough_information_to_accuse_2296");
        ab.onclick = () => { if (game.over || ab.hidden)
            return; openDirectAccuse(NPCS.includes(who) ? who : null); };
        updateAccusationNotice();
        const qh = d.q ? `<div class="cq">${nm('me')}: ${esc(d.q)}</div>` : '';
        if (d.text === null)
            $('dlgText').innerHTML = qh + L("ui.thinking_2301");
        else {
            $('dlgText').innerHTML = qh + esc(d.text) + (d.learn ? `<div class="learn">${esc(d.learn)}</div>` : '');
            if (who && d.text) {
                const line = `${nm(who)}: ${d.text}`;
                if (!logLines.length || logLines[logLines.length - 1].t !== line) {
                    pushLog(line, 'npc');
                    renderLog();
                }
            }
        }
        $('dlgText').scrollTop = 0;
        const box = $('dlgOpts');
        box.innerHTML = '';
        box.scrollTop = 0;
        if (d.freePending) {
            const skip = document.createElement('button');
            skip.textContent = L("ui.answer_without_ai_2311");
            skip.onclick = () => game.skipFree?.();
            box.appendChild(skip);
        }
        (d.options || []).forEach((o, i) => {
            const b = document.createElement('button');
            b.textContent = i < 10 ? `${(i + 1) % 10}. ${o.label}` : o.label;
            if (o.cost)
                game.stroll || b.append(priceTag(o.cost));
            if (o.hot)
                b.className = 'hot';
            if (o.leave)
                b.dataset.leave = '1';
            b.onclick = () => { if (game.busy)
                return; o.fn(); };
            box.appendChild(b);
        });
    }
    function freeAsk(x) {
        if (game.over || game.busy || game.refusing[x])
            return;
        const lu = x === 'lu';
        openDialog({ who: x, text: lu ? L("ui.discuss_a_hypothesis_or_ask_for_a_suggestion_lu_rememb_2318") : L("ui.speak_freely_ask_empathize_argue_or_challenge_the_char_2319"), options: [] });
        const box = $('dlgOpts'), row = document.createElement('div');
        row.className = 'row';
        const inp = document.createElement('input');
        inp.maxLength = 300;
        inp.placeholder = L("ui.type_your_message_2324");
        inp.setAttribute('aria-label', L("ui.cl_udio_s_message_2326"));
        const send = document.createElement('button');
        send.textContent = L("ui.send_2328");
        if (!game.stroll)
            send.append(priceTag('free'));
        send.style.flex = 'none';
        send.style.padding = '0 10px';
        const go = () => { const q = inp.value.trim(); if (!q || game.busy)
            return; send.disabled = true; lu ? game.luDiscuss(q) : game.askFree(x, q); };
        send.onclick = go;
        inp.onkeydown = e => { if (e.key === 'Enter')
            go(); };
        row.append(inp, send);
        box.appendChild(row);
        const ideas = document.createElement('div');
        ideas.className = 'chips row ideas';
        ideas.setAttribute('role', 'group');
        ideas.setAttribute('aria-label', L("ui.talk_about"));
        for (const text of game.talkIdeas(x)) {
            const b = document.createElement('button');
            b.textContent = text;
            b.onclick = () => { inp.value = text; go(); };
            ideas.append(b);
        }
        box.appendChild(ideas);
        const back = document.createElement('button');
        back.textContent = L("ui.back_2333");
        back.dataset.leave = '1';
        $('bDlgClose').hidden = false;
        back.onclick = () => lu ? game.talkLu() : game.menuNPC(x, '...');
        box.appendChild(back);
        const mem = (lu ? game.lu.memory : game.social.states[x].memory).slice(-5);
        if (mem.length) {
            const hist = document.createElement('details');
            const summary = document.createElement('summary');
            summary.textContent = L("ui.recent_conversations_2337");
            hist.appendChild(summary);
            for (const m of mem) {
                const p = document.createElement('p');
                p.textContent = nm('me') + ': ' + m.q + '\n' + nm(x) + ': ' + m.reply;
                p.style.whiteSpace = 'pre-wrap';
                hist.appendChild(p);
            }
            box.appendChild(hist);
        }
        setTimeout(() => inp.focus(), 50);
    }
    let dTab = "facts", fFilter = null, bsel = { s: null, a: null, b: null, e: null }, bMsg = '', boardOnlyPairs = false, accuseFrom = null;
    // A false note is corrupted the same way every time it is drawn (seeded by its number).
    const glitch = (s, seed) => { let i = 0; return s.replace(/[aeos]/g, ch => (hash(seed, i++) % 100) < 35 ? ({ a: '@', e: '3', o: '0', s: '$' })[ch] : ch); };
    function claimText(c) {
        const who = c.kind === 'self' ? `${nm(c.speaker)}${L("ui.claims_to_have_been_2351")}` : `${nm(c.speaker)}${L("ui.saw_2353")}${nm(c.subject)}`;
        const t = `${who} ${NODES[c.node].locationPhrase} · ${E.spanShort(c.t0, c.t1)}`;
        return c.fake ? glitch(t, c.n) : t;
    }
    function evText(c) {
        switch (c.k) {
            case 'vis': return `${nm(c.x)}${L("ui.footwear_2361")}${c.shoe}${L("ui.clothing_2362")}${c.color}`;
            case 'snf': return `${L("ui.dog_with_2365")}${nm(c.x)}${L("ui.odor_of_2366")}${c.smell} · ${c.contact ? L("ui.growled_contact_with_scene_2368") : L("ui.indifferent_2369")}`;
            case 'peg': return `${L("ui.footprint_at_scene_2372")}${c.shoe}`;
            case 'odr': return `${L("ui.odor_at_scene_2375")}${c.smell}`;
            case 'frg': return `${L("ui.fiber_2378")}${c.color} ${NODES[c.node].locationPhrase}`;
            case 'obj': return `${L("ui.crime_object_2382")}${c.name}`;
            case "note": return `${L("ui.reaction_2385")}${c.text}`;
        }
        return '?';
    }
    let directSelected = null;
    function renderDirectAccuse() {
        if (game.refusing[directSelected])
            directSelected = null;
        $('directSuspects').innerHTML = NPCS.map(x => `<button type="button" data-direct="${x}" class="${x === directSelected ? 'on' : ''}" aria-pressed="${x === directSelected}"${game.refusing[x] ? ' disabled' : ''}>${face(x)} ${esc(nm(x))}${game.refusing[x] ? L("ui.ruled_out_innocent_2400") : ''}</button>`).join('');
        $('bConfirmAccuse').disabled = !NPCS.includes(directSelected);
        const n = game.stats.wrongAccusations;
        const risk = n ? L("ui.last_chance_another_error_ends_the_game_2405") : L("ui.first_error_25_san_one_sector_goes_dark_the_innocent_s_2406");
        $('accuseWarning').textContent = (directSelected ? `${L("ui.you_accuse_2408")}${nm(directSelected)}. ` : L("ui.select_a_suspect_2410")) + `${L("ui.errors_2411")}${n}${L("ui.2_a_correct_accusation_wins_2412")}${risk}`;
    }
    function openDirectAccuse(x = null) {
        if (game.story)
            return;
        if (!game || game.over || $('ovIntro').classList.contains('on'))
            return;
        stopMove();
        directSelected = NPCS.includes(x) ? x : null;
        renderDirectAccuse();
        $('ovAccuse').classList.add('on');
        $('ovAccuse').querySelector('.body').scrollTop = 0;
    }
    function closeDirectAccuse() { $('ovAccuse').classList.remove('on'); directSelected = null; }
    $('directSuspects').addEventListener('click', e => { const b = e.target.closest('[data-direct]'); if (b && !b.disabled && !game.refusing[b.dataset.direct]) {
        directSelected = b.dataset.direct;
        renderDirectAccuse();
    } });
    $('bCancelAccuse').onclick = closeDirectAccuse;
    $('bConfirmAccuse').onclick = () => { const x = directSelected; if (game.over || !NPCS.includes(x) || game.refusing[x])
        return; closeDirectAccuse(); ['ovDiary', 'ovCfg', 'ovItems'].forEach(id => $(id).classList.remove('on')); accuseFrom = null; game.directAccuse(x); };
    $('bAccuseBoard').onclick = () => { const x = directSelected; closeDirectAccuse(); $('ovCfg').classList.remove('on'); $('ovItems').classList.remove('on'); openAccusation(x); };
    $('bDirectMap').onclick = () => openDirectAccuse();
    $('bDirectDiary').onclick = () => openDirectAccuse(game.board.locked ? game.board.suspect : bsel.s);
    $('bDirectItems').onclick = () => openDirectAccuse();
    $('bDirectCfg').onclick = () => openDirectAccuse();
    function openAccusation(x = null) {
        stopMove();
        if (game.over || game.busy)
            return;
        if (game.refusing[x])
            x = null;
        accuseFrom = x;
        dTab = "board";
        bMsg = '';
        if (x && !game.board.locked) {
            if (bsel.s !== x)
                bsel = { s: x, a: null, b: null, e: null };
        }
        $('ovDiary').classList.add('on');
        renderDiary();
        $('dBody').scrollTop = 0;
    }
    function closeDiary() {
        $('ovDiary').classList.remove('on');
        suspect = verdict = null;
        const x = accuseFrom;
        accuseFrom = null;
        if (x && !game.over && $('dlg').classList.contains('on')) {
            if (game.adjacentAll().includes(x))
                game.menuNPC(x, '...');
            else
                ui.closeDialog();
        }
        render();
    }
    function pairMarkup(p, selectable = true) {
        const side = c => `<div class="pairSide"><b>#${c.n} · ${esc(nm(c.speaker))}</b>${esc(claimText(c))}</div>`;
        return `<div class="aPair"><div class="note">${esc(nm(p.a.subject))}${L("ui.same_time_2455")}${esc(E.spanShort(p.from, p.to))}${p.a.fake || p.b.fake ? L("ui.pair_blurry") : ''}</div><div class="pairRow">${side(p.a)}${side(p.b)}</div>${selectable ? `<button data-pair="${p.a.n},${p.b.n}${L("ui.use_both_statements_2461")}` : ''}</div>`;
    }
    function renderDiary() {
        const g = game, body = $('dBody');
        if (g.story)
            return storyPage(g, body);
        document.querySelectorAll('#dTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === dTab));
        const said = counsel(g);
        const claims = g.cards.filter(c => c.k === 'claim'), evs = g.cards.filter(c => c.k !== 'claim');
        const card = (c, sel, txt) => `<div class="card${sel ? ' sel' : ''}${c.key ? ' key' : ''}" data-n="${c.n}" ${dTab === "board" && !g.board.locked ? 'role="button" tabindex="0" aria-pressed="' + (!!sel) + '"' : ''}><div class="m">#${c.n} · ${esc(c.src)}${L("ui.noted_2483")}${c.at}</div>${esc(txt)}</div>`;
        const pairs = comparisonPairs(claims), locked = g.board.locked;
        const find = n => g.cards.find(c => c.n === n);
        const selected = locked ? { s: g.board.suspect, a: g.board.sel.a.n, b: g.board.sel.b.n, e: g.board.sel.e.n } : bsel;
        const A = find(selected.a), B = find(selected.b), Ev = find(selected.e);
        const complete = !!(selected.s && A && B && Ev && A.n !== B.n);
        const nearLocked = locked && g.adjacentAll().includes(g.board.suspect);
        $('bClose').hidden = dTab !== "board" || locked;
        $('bClose').disabled = !complete || g.over;
        setPrice($('bClose'), 'board');
        setPrice($('bGoConfront'), 'confront');
        $('bGoConfront').hidden = dTab !== "board" || !nearLocked || g.over;
        $('dClose').textContent = locked ? L("ui.return_to_the_square_2492") : accuseFrom ? L("ui.return_to_conversation_2493") : L("ui.close_diary_2494");
        if (dTab === "facts") {
            const chips = `<div class="chips"><button data-f="" class="${!fFilter ? 'on' : ''}${L("ui.all_2499")}${NPCS.map(x => `<button data-f="${x}" class="${fFilter === x ? 'on' : ''}${L("ui.about_span_class_e_e_2504")}${x}">${face(x)}</span></button>`).join('')}</div>`;
            const list = claims.filter(c => !fFilter || c.subject === fFilter).sort((a, b) => a.subject.localeCompare(b.subject) || a.t0 - b.t0);
            const compared = pairs.filter(p => !fFilter || p.a.subject === fFilter);
            body.innerHTML = chips + `${L("ui.incompatible_statements_2509")}${compared.length})</div>` + (compared.length ? compared.map(p => pairMarkup(p, !locked)).join('') : L("ui.no_incompatible_pair_in_this_filter_continue_investiga_2512")) + L("ui.all_statements_2513") + (list.length ? list.map(c => card(c, false, claimText(c))).join('') : L("ui.no_statements_yet_talk_to_the_regulars_2515")) +
                L("ui.tip_filter_by_person_and_look_for_the_same_person_in_t_2516");
        }
        else if (dTab === "clues") {
            body.innerHTML = evs.length ? evs.map(c => card(c, false, evText(c))).join('') : L("ui.no_physical_or_sensory_clues_examine_locations_and_use_2519");
        }
        else if (dTab === "board") {
            const count = [selected.s, A, B, Ev].filter(Boolean).length;
            const missing = [!selected.s ? L("ui.suspect_2521") : null, !A ? L("ui.first_statement_2522") : null, !B ? L("ui.second_statement_2523") : null, !Ev ? L("ui.evidence_2524") : null].filter(Boolean);
            const linked = A && B && E.contradicts(A, B) && A.speaker !== B.speaker;
            const available = hasAccusation(g);
            const supported = evs.filter(c => ['peg', 'frg', 'snf', 'odr', 'obj'].includes(c.k));
            const displayed = boardOnlyPairs && selected.s ? pairs.filter(p => [p.a.speaker, p.b.speaker].includes(selected.s)) : pairs;
            const status = locked ? `${L("ui.accusation_validated_2530")}${esc(nm(selected.s))}</b><br>${esc(g.boardVerdict())}<br>${nearLocked ? L("ui.you_re_nearby_tap_confront_now_2532") : L("ui.return_to_the_square_find_this_person_and_choose_confr_2533")}${L("ui.during_confrontation_present_the_contradiction_and_sup_2534")}<div class="aTools"><button id="bUnlock">${L("ui.discard_hypothesis")}</button></div>` :
                `<div class="aStatus"><b>${count}${L("ui.4_elements_selected_div_class_aprogress_aria_label_2536")}${count}${L("ui.of_4_elements_2537")}${[selected.s, A, B, Ev].map(v => `<span class="${v ? 'done' : ''}"></span>`).join('')}</div>${missing.length ? L("ui.missing_2544") + missing.join(', ') + '.' : L("ui.all_fields_filled_check_before_validating_2547")}<br><span class="note">${available ? L("ui.the_diary_contains_enough_information_to_formulate_an__2549") : L("ui.keep_questioning_examining_the_setting_and_using_chris_2550")}</span></div>`;
            body.innerHTML = status + (bMsg ? `<div class="aStatus" role="status">${esc(bMsg)}</div>` : '') +
                `${L("ui.1_who_do_you_accuse_2555")}${NPCS.map(x => `<button data-s="${x}" ${locked || g.refusing[x] ? 'disabled' : ''} class="${selected.s === x ? 'on' : ''}">${face(x)} ${esc(nm(x))}${g.refusing[x] ? L("ui.ruled_out_2566") : ''}</button>`).join('')}</div>` +
                `${L("ui.2_what_is_the_contradiction_statement_1_2571")}${A ? '#' + A.n + ' ' + esc(claimText(A)) : '—'}${L("ui.statement_2_2575")}${B ? '#' + B.n + ' ' + esc(claimText(B)) : '—'}</b></div>` +
                (A && B ? `<p class="note">${linked ? L("ui.the_statements_contradict_each_other_in_time_and_place_2581") : L("ui.these_statements_do_not_form_a_contradiction_between_t_2582")}${L("ui.the_contradiction_must_involve_a_statement_by_the_susp_2583")}` : L("ui.choose_two_statements_about_the_same_person_in_differe_2584")) +
                `${L("ui.3_what_is_the_evidence_evidence_2585")}${Ev ? '#' + Ev.n + ' ' + esc(evText(Ev)) : '—'}</b></div>` +
                (locked ? '' : `${L("ui.compare_footprint_fabric_or_odor_to_the_suspect_or_use_2591")}${displayed.length})</div><div class="aTools"><button id="bPairFilter" ${selected.s ? '' : 'disabled'}>${boardOnlyPairs ? L("ui.show_all_2596") : L("ui.filter_by_suspect_2597")}</button></div>${displayed.length ? displayed.map(p => pairMarkup(p)).join('') : L("ui.no_pairs_in_this_filter_yet_see_all_statements_below_2600")}${L("ui.select_statements_individually_2601")}${claims.length})</summary>${claims.map(c => card(c, c.n === selected.a || c.n === selected.b, claimText(c))).join('') || L("ui.no_statements_2604")}${L("ui.choose_evidence_2605")}${supported.length})</div>${supported.map(c => card(c, c.n === selected.e, evText(c))).join('') || L("ui.no_physical_or_sensory_evidence_examine_the_scene_and__2608")}${L("ui.clothing_footwear_and_other_reactions_remain_available_2609")}`);
        }
        else {
            const w = g.w;
            body.innerHTML = said + `${L("ui.the_case_2610")}${esc(w.scenario.title)}</b><br>${esc(w.scenario.context)}${L("ui.today_at_2612")}${w.time}${L("ui.lu_heard_2613")}${esc(w.scenario.sound)}${L("ui.coming_from_2614")}${esc(NODES[w.S].locationPhrase)}</b>${L("ui.among_the_five_regulars_there_are_1_killer_2_informant_2616")}${w.seed}${L("ui.mode_2617")}${w.mode === 'mvp' ? 'normal' : L("ui.advanced_2620")}${L("ui.notes_2621")}${g.cards.length}</p>`;
        }
    }
    function handleDiaryClick(e) {
        const f = e.target.closest('[data-f]');
        if (f) {
            fFilter = f.dataset.f || null;
            return renderDiary();
        }
        const pair = e.target.closest('[data-pair]');
        if (pair && !game.board.locked) {
            const [a, b] = pair.dataset.pair.split(',').map(Number);
            bsel.a = a;
            bsel.b = b;
            dTab = "board";
            bMsg = '';
            renderDiary();
            $('dBody').scrollTop = 0;
            return;
        }
        if (e.target.id === 'bUnlock' && game.board.locked && !game.over) {
            const { suspect: s, sel } = game.board;
            game.board = { locked: false, suspect: null, sel: null };
            bsel = { s: game.refusing[s] ? null : s, a: sel.a.n, b: sel.b.n, e: sel.e.n };
            bMsg = '';
            render();
            return renderDiary();
        }
        if (game.board.locked)
            return;
        const suspect = e.target.closest('[data-s]');
        if (suspect) {
            if (suspect.disabled || game.refusing[suspect.dataset.s])
                return;
            bsel.s = suspect.dataset.s;
            bMsg = '';
            return renderDiary();
        }
        if (e.target.id === 'bReset') {
            bsel = { s: accuseFrom || null, a: null, b: null, e: null };
            bMsg = '';
            return renderDiary();
        }
        if (e.target.id === 'bPairFilter') {
            boardOnlyPairs = !boardOnlyPairs;
            return renderDiary();
        }
        if (e.target.id === 'bJumpEvidence') {
            document.getElementById('evidenceList')?.scrollIntoView({ block: 'start' });
            return;
        }
        const c = e.target.closest('.card');
        if (!c || dTab !== "board")
            return;
        const n = +c.dataset.n, card = game.cards.find(x => x.n === n);
        if (!card)
            return;
        const scroll = $('dBody').scrollTop, expanded = $('dBody').querySelector('details')?.open;
        if (card.k === 'claim') {
            if (bsel.a === n)
                bsel.a = null;
            else if (bsel.b === n)
                bsel.b = null;
            else if (!bsel.a)
                bsel.a = n;
            else if (!bsel.b)
                bsel.b = n;
            else {
                bsel.a = bsel.b;
                bsel.b = n;
            }
        }
        else
            bsel.e = bsel.e === n ? null : n;
        bMsg = '';
        renderDiary();
        const details = $('dBody').querySelector('details');
        if (details && expanded)
            details.open = true;
        $('dBody').scrollTop = scroll;
    }
    $('dBody').addEventListener('click', handleDiaryClick);
    $('dBody').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.card[role=button]')) {
        e.preventDefault();
        e.target.click();
    } });
    $('bClose').onclick = () => {
        if (game.over || game.busy || game.board.locked)
            return;
        const find = n => game.cards.find(c => c.n === n);
        const r = game.closeBoard(bsel.s, find(bsel.a), find(bsel.b), find(bsel.e));
        if (game.over) {
            $('ovDiary').classList.remove('on');
            return;
        }
        bMsg = r.ok ? L("ui.eureka_now_confront_the_accused_2657") + ' ' + game.boardVerdict() : r.why;
        if (r.ok) {
            $('app').classList.add('flick');
            setTimeout(() => $('app').classList.remove('flick'), 1600);
        }
        renderDiary();
        $('dBody').scrollTop = 0;
    };
    $('bGoConfront').onclick = () => {
        const x = game.board.suspect;
        if (game.over || !game.board.locked || game.refusing[x] || !game.adjacentAll().includes(x))
            return;
        $('ovDiary').classList.remove('on');
        accuseFrom = null;
        game.confront(x);
    };
    document.querySelectorAll('#dTabs button').forEach(b => b.onclick = () => { dTab = b.dataset.t; renderDiary(); $('dBody').scrollTop = 0; });
    $('bDlgDiary').onclick = () => $('bDiary').click();
    $('bDlgClose').onclick = () => { if (game.busy) game.skipFree?.(); else $('dlgOpts').querySelector('button[data-leave]')?.click(); };
    $('bDiary').onclick = () => { stopMove(); if (game.over)
        return; accuseFrom = null; if (game.board.locked || hasAccusation(game))
        dTab = "board"; $('ovDiary').classList.add('on'); renderDiary(); $('dBody').scrollTop = 0; };
    $('dClose').onclick = closeDiary;
    function renderItems() {
        const g = game;
        $('iBody').innerHTML = `${L("ui.monster_ultra_white_2675")}${g.monster} ${priceTag('monster').outerHTML}${smokes() ? `${L("ui.30_energy_and_faster_steps_for_10_min_agitation_4_san__2676")}${g.cig} ${priceTag('cigarette').outerHTML}${L("ui.12_san_clears_up_to_2_false_diary_notes_4_hp_ember_vis_2677")}` : L("ui.monster_for_lu")}${Math.round(g.hp)} · ${L("ui.bar_sanity")} ${Math.round(g.san)} · ${L("ui.bar_energy")} ${Math.round(g.en)}${L("ui.san_below_35_causes_your_mind_to_invent_notes_2680")}${L("ui.hp_role_note")}`;
    }
    $('iBody').addEventListener('click', e => { const c = e.target.closest('[data-i]'); if (!c)
        return; game.useItem(c.dataset.i); renderItems(); $('iBody').querySelector(`[data-i=${c.dataset.i}]`)?.focus(); });
    $('iBody').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-i]')) {
        e.preventDefault();
        e.target.click();
    } });
    $('bItems').onclick = () => { stopMove(); if (game.over || game.stroll)
        return; renderItems(); $('ovItems').classList.add('on'); };
    $('iClose').onclick = () => $('ovItems').classList.remove('on');
    let rep = null, stickPointer = null, direction = null;
    function startMove(dx, dy) { if (!canWalk())
        return;
        // The Godot square is seen from the other side of the grid, so it is told the way on screen.
        if (worldOn() && world3d.free) {
            world3d.release();
            world3d.hold(dx ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up', true);
            return;
        }
        game.move(dx, dy); }
    function stopMove() { stopWalk(); if (worldOn())
        world3d.release(); if (rep)
        clearInterval(rep); rep = null; direction = null; stickPointer = null; $('pad').classList.remove('run'); $('stick').style.transform = 'translate(-50%,-50%)'; }
    const padEl = $('pad');
    function steer(e) {
        if (e.pointerId !== stickPointer)
            return;
        const r = padEl.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, dist = Math.hypot(dx, dy), limit = r.width * .32, scale = dist > limit ? limit / dist : 1;
        $('stick').style.transform = `translate(calc(-50% + ${dx * scale}px),calc(-50% + ${dy * scale}px))`;
        const still = dist < r.width * .1;
        // The Godot square takes any angle; pushed to the edge, he runs, and a little slack keeps it from flickering.
        if (worldOn() && world3d.steer) {
            const run = !still && dist > r.width * (direction?.run ? .36 : .42);
            padEl.classList.toggle('run', run);
            direction = still ? null : { x: dx / dist, y: dy / dist, run };
            return pushOn();
        }
        const next = still ? null : (Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
        if (String(next) !== String(direction)) {
            direction = next;
            pushOn();
        }
    }
    /** Goes on in the direction the stick is held, also after something has made him stop. */
    function pushOn() {
        if (!direction)
            return worldOn() && world3d.release();
        if (Array.isArray(direction))
            startMove(...direction);
        else if (canWalk()) {
            stopWalk();
            world3d.steer(direction.x, direction.y, direction.run);
        }
    }
    padEl.addEventListener('pointerdown', e => {
        e.preventDefault();
        // A new touch always takes over: the end of the last one may never have come.
        stopMove();
        stickPointer = e.pointerId;
        try {
            padEl.setPointerCapture(e.pointerId);
        }
        catch (err) { }
        rep = setInterval(() => { if (direction) pushOn(); }, 145);
        steer(e);
    });
    padEl.addEventListener('pointermove', steer);
    for (const evt of ['pointerup', 'pointercancel', 'lostpointercapture'])
        padEl.addEventListener(evt, e => { if (e.pointerId === stickPointer)
            stopMove(); });
    padEl.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('blur', stopMove);
    document.addEventListener('visibilitychange', () => { if (document.hidden)
        stopMove(); });
    // Mouse: click the map to walk there, click a person to walk up and talk, click Cláudio to
    // interact with the place and click the dog to sniff. Each step costs the same as a key press.
    /** The diary of a tale: what is left to do, what was found and what was said. */
    function storyPage(g, body) {
        tellStory(g, body);
        body.insertAdjacentHTML('beforeend', counsel(g));
    }
    /** What Mãe Noemia has said, and whether it has made sense since. */
    function counsel(g) {
        const V = window.Localization.campaign.visitors.noemia, all = g.counsels;
        return all.length ? `<h3>${esc(V.diary)}</h3>` + all.map(c => `<p>${esc(c.text)}${c.met ? ` <i>${esc(V.now)}</i>` : ''}</p>`).join('') : '';
    }
    function tellStory(g, body) {
        const S = Stories.text, h = t => `<h3>${esc(t)}</h3>`;
        $('bClose').hidden = $('bGoConfront').hidden = true;
        $('dClose').textContent = L("ui.close_diary_2494");
        if (g.faces) {
            suspectsPage(g, body);
            return;
        }
        const goal = h(g.stroll ? g.text('hud') : S('d_goal')) + `<p>${esc(g.goal)}</p><p class="note">${esc(g.text('open_hint'))}</p>`;
        if (g.diary) {
            body.innerHTML = goal + g.diary().map(({ title, lines }) => h(title) +
                (lines.map(([who, text, ask]) => (ask ? `<p class="note">${esc(ask)}</p>` : '') + `<p><b>${esc(who)}${/[?!]$/.test(who) ? "" : ":"}</b> ${esc(text)}</p>`).join('') || '<p>—</p>')).join('');
            return;
        }
        body.innerHTML = goal +
            h(S('d_have', { have: g.have.length })) + (g.have.length ? `<div class="sBacks">${g.have.map(i => `<span><b>${Stories.HOURS[i.hour]}</b>${esc(g.backs[i.hour])}</span>`).join('')}</div>` : '<p>—</p>') +
            h(S('d_notes')) + (g.story.notes.map(n => `<p><b>${esc(nm(n.x))}:</b> ${esc(n.text)}</p>`).join('') || `<p>${esc(S('d_none'))}</p>`) +
            (g.papers.length ? h(S('d_papers')) + `<button data-paper="verse" type="button">${esc(S('verse_title'))}</button>` : '');
        body.querySelector('[data-paper]')?.addEventListener('click', () => openPaper({ title: S('verse_title'), text: S('verse') }));
    }
    /** A small drawing of a thing; only the painted page carries them. */
    const picture = art => {
        const { names, columns, sheet } = window.THINGS || {}, i = names ? names.indexOf(art) : -1;
        if (i < 0)
            return '';
        if (!document.documentElement.style.getPropertyValue('--things'))
            document.documentElement.style.setProperty('--things', `url(${sheet})`);
        const rows = Math.ceil(names.length / columns);
        return `<i class="thing" style="background-size:${columns * 100}% auto;background-position:${i % columns / (columns - 1) * 100}% ${Math.floor(i / columns) / (rows - 1) * 100}%"></i>`;
    };
    function openPaper({ title, text }, art) {
        stopMove();
        $('pTitle').textContent = title;
        $('pBody').innerHTML = `<div class="sheet">${picture(art)}${text.split('\n\n').map(p => `<p>${esc(p)}</p>`).join('')}</div>`;
        $('pBody').scrollTop = 0;
        $('ovPaper').classList.add('on');
    }
    $('pClose').onclick = () => { $('ovPaper').classList.remove('on'); render(); };
    // --- the sundial: a number in the hand goes to the place that is touched
    let inHand = null, tableSays = '';
    function openTable() { stopMove(); inHand = null; tableSays = ''; $('ovTable').classList.add('on'); renderTable(); }
    function renderTable() {
        const g = game, S = Stories.text, slots = g.story.slots, left = g.have.filter(i => !slots.includes(i.hour)), missing = 7 - g.have.length;
        if (!left.some(i => i.hour === inHand) && !slots.includes(inHand))
            inHand = null;
        // The hours of the morning are on the right: here the shadow turns against the clock.
        const at = hour => { const a = (12 - hour) * 15 * Math.PI / 180; return `left:${50 + Math.sin(a) * 43}%;top:${85 - Math.cos(a) * 73}%`; };
        const fixed = [[6, 'VI'], [7, 'VII'], [15, 'III'], [16, 'IV'], [17, 'V']].map(([h, t]) => `<span class="hour" style="${at(h)}">${t}</span>`).join('');
        const places = slots.map((h, i) => `<button class="slot${h == null ? '' : ' full'}${h != null && h === inHand ? ' held' : ''}" data-slot="${i}" style="${at(8 + i)}" type="button">${h == null ? '·' : `<b>${Stories.HOURS[h]}</b>`}</button>`).join('');
        $('tBody').innerHTML = `<p>${esc(S('table'))}${missing ? ' ' + esc(S('table_wait', { n: missing })) : ''}</p>` +
            `<div id="dial"><i class="gnomon"></i>${fixed}${places}</div>` +
            `<p class="reads"><b>${esc(S('table_reads'))}:</b> ${esc(g.reading)}</p>` + (tableSays ? `<p class="says" role="status">${esc(tableSays)}</p>` : '') +
            (left.length ? `<p><b>${esc(S('table_hand'))}</b></p><div class="sBacks">${left.map(i => `<button class="${i.hour === inHand ? 'held' : ''}" data-hour="${i.hour}" type="button"><b>${Stories.HOURS[i.hour]}</b>${esc(g.backs[i.hour])}</button>`).join('')}</div>` : '');
        $('tSet').disabled = slots.some(h => h == null);
        setPrice($('tSet'), 'examine');
    }
    $('tBody').addEventListener('click', e => {
        const hour = e.target.closest('[data-hour]'), slot = e.target.closest('[data-slot]');
        if (!hour && !slot)
            return;
        tableSays = '';
        if (hour)
            inHand = inHand === +hour.dataset.hour ? null : +hour.dataset.hour;
        else {
            const i = +slot.dataset.slot, there = game.story.slots[i];
            if (inHand == null)
                inHand = there;
            else {
                if (inHand === there)
                    game.put(i, null); // touched twice, it comes back to the hand
                else
                    game.put(i, inHand);
                inHand = null;
            }
        }
        renderTable();
        $('tBody').querySelector(hour ? `[data-hour="${hour.dataset.hour}"]` : `[data-slot="${slot.dataset.slot}"]`)?.focus();
        saveSoon();
    });
    $('tClear').onclick = () => { game.clearTable(); tableSays = ''; renderTable(); saveSoon(); };
    $('tSet').onclick = () => { const wrong = game.setNumbers(); if (wrong && !game.over) { tableSays = wrong; renderTable(); render(); saveSoon(); } };
    $('tClose').onclick = () => { $('ovTable').classList.remove('on'); render(); };
    // --- the chapters, and what was found on the way
    /** What was found on the way, from one game to the next. */
    function renderFinds() {
        const { odds } = kept(), names = T('odd.names');
        $('libFinds').innerHTML = `<h3>${esc(T('spy.album'))} (${odds.length}/${names.length})</h3>` +
            `<p class="note">${esc(T(odds.length ? 'spy.album_note' : 'spy.album_empty'))}</p>` +
            T('odd.sets').map((s, k) => {
                const have = s.items.filter(i => odds.includes(i)).length;
                return `<h4>${esc(s.name)} (${have}/${s.items.length})</h4><div class="album">` +
                    s.items.map(i => odds.includes(i) ? `<button data-odd="${i}" type="button">${picture(window.Things.ODDS[i])}${esc(names[i])}</button>` : '<span>?</span>').join('') +
                    (have === s.items.length ? `<button class="whole" data-set="${k}" type="button">${esc(fillIn(T('odd.whole'), { set: s.name }))}</button>` : '') + '</div>';
            }).join('') + readings();
    }
    /** The passages of Simões Lopes Neto heard on his bench, by the story they come from. */
    function readings() {
        const { passages } = window.Localization.simoes, reads = kept().reads.filter(id => passages[id]);
        const button = id => `<button data-read="${id}" type="button">${esc(passages[id].work)}<small>${esc(passages[id].text.replace(/^[^\p{L}]+/u, '').slice(0, 34))}…</small></button>`;
        return `<h3>${esc(T('statue.album'))} (${reads.length}/${Object.keys(passages).length})</h3><p class="note">${esc(T(reads.length ? 'statue.album_note' : 'statue.album_empty'))}</p>` +
            (reads.length ? `<div class="album">${reads.sort((a, b) => passages[a].work.localeCompare(passages[b].work)).map(button).join('')}</div>` : '');
    }
    $('libFinds').addEventListener('click', e => {
        const read = window.Localization.simoes.passages[e.target.closest('[data-read]')?.dataset.read];
        if (read)
            return openPaper({ title: read.work, text: [read.text, read.original, `João Simões Lopes Neto, ${read.book}`].filter(Boolean).join('\n\n') });
        const i = e.target.closest('button')?.dataset.odd;
        if (i)
            return openFind(+i);
        const set = T('odd.sets')[e.target.closest('[data-set]')?.dataset.set];
        if (set)
            openPaper({ title: set.name, text: set.text });
    });
    let walkTimer = null;
    function stopWalk() { if (walkTimer)
        clearInterval(walkTimer); walkTimer = null; }
    const canWalk = () => game && game.w && !game.over && !game.busy && !game.sceneBusy && !document.querySelector('.ov.on') && !$('dlg').classList.contains('on');
    function canWalkThrough(x, y, blocked, through) {
        return E.walkable(x, y) && (!blocked.has(x + ',' + y) || (through && game.shutsTheWay(x, y)));
    }
    /** The first step of the way there; `through` goes past people who shut the only way. */
    function nextStep(tx, ty, reach, through) {
        const blocked = game.occupied(true), start = [game.p.x, game.p.y, null], q = [start], seen = new Set([game.p.x + ',' + game.p.y]);
        for (let i = 0; i < q.length; i++) {
            const [x, y, first] = q[i];
            if (Math.max(Math.abs(x - tx), Math.abs(y - ty)) <= reach && (first || reach))
                return first;
            for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const a = x + d[0], b = y + d[1], k = a + ',' + b;
                if (seen.has(k) || !canWalkThrough(a, b, blocked, through))
                    continue;
                seen.add(k);
                q.push([a, b, first || d]);
            }
        }
        return null;
    }
    function walkTo(tx, ty, person, then) {
        stopMove();
        const reach = person || then ? 1 : E.walkable(tx, ty) ? 0 : 1;
        const step = () => {
            if (!canWalk())
                return stopWalk();
            if (then && Math.max(Math.abs(tx - game.p.x), Math.abs(ty - game.p.y)) <= 1) {
                stopWalk();
                return then();
            }
            if (person) {
                if (!game.visible(person))
                    return stopWalk();
                if (game.guests?.[person]) {
                    if (game.guestNear(person)) {
                        stopWalk();
                        return game.talkGuest(person);
                    }
                }
                else if (game.adjacentAll().includes(person)) {
                    stopWalk();
                    return person === 'lu' ? game.talkLu() : game.talk(person);
                }
                ({ x: tx, y: ty } = game.at(person));
            }
            const d = nextStep(tx, ty, reach) || nextStep(tx, ty, reach, true);
            if (!d)
                return stopWalk();
            const before = game.k(game.p);
            game.move(...d);
            if (game.k(game.p) === before)
                stopWalk();
        };
        // in the 3D square each step is walked, not jumped
        walkTimer = setInterval(step, worldOn() ? world3d.stepTime || 560 : 110);
        step();
    }
    function mapCellAt(e) {
        const row = $('map').querySelector('.maprow');
        if (!row)
            return null;
        const r = row.getBoundingClientRect(), cw = r.width / row.children.length, chh = r.height;
        const x = mapOrigin.x + Math.floor((e.clientX - r.left) / cw), y = mapOrigin.y + Math.floor((e.clientY - r.top) / chh);
        return x >= 0 && y >= 0 && x < W && y < H ? { x, y } : null;
    }
    const everybody = () => [...NPCS, 'lu', ...Object.keys(game.guests || {})];
    function personAt(c) { return everybody().find(x => game.visible(x) && game.at(x).x === c.x && game.at(x).y === c.y) || null; }
    // in the 3D view a click lands on a figure's feet or body, so a regular one cell off counts
    const personNear = c => personAt(c) || everybody().find(x => game.visible(x) && Math.abs(game.at(x).x - c.x) <= 1 && Math.abs(game.at(x).y - c.y) <= 1) || null;
    $('map').addEventListener('click', e => clickCell(mapCellAt(e), false));
    function clickCell(c, loose) {
        if (!c || !canWalk())
            return;
        // A marker identifies the object even when a character stands on its cell.
        const who = c.item || c.art ? null : loose ? personNear(c) : personAt(c);
        if (who)
            return walkTo(c.x, c.y, who);
        const thing = game.items.find(i => game.inSight(i) && Math.max(Math.abs(i.x - c.x), Math.abs(i.y - c.y)) <= (loose ? 1 : 0));
        if (thing)
            return walkTo(thing.x, thing.y, null, () => { if (game.inSight(thing)) game.take(thing); });
        if (c.x === game.p.x && c.y === game.p.y)
            return game.act();
        if (c.x === game.dog.x && c.y === game.dog.y)
            return game.sniff();
        walkTo(c.x, c.y, null);
    }
    $('map').addEventListener('mousemove', e => {
        const c = game && game.w && mapCellAt(e), who = c && personAt(c);
        const title = who ? nm(who) : c && c.x === game.p.x && c.y === game.p.y ? nm('me') : c && c.x === game.dog.x && c.y === game.dog.y ? 'Christopher' : '';
        if ($('map').title !== title)
            $('map').title = title;
    });
    $('bMap').hidden = !FACES;
    $('bMap').onclick = () => { stopMove(); toggleWorld(); };
    $('bWait').onclick = () => { if (game.stroll) return; game.pay('wait'); ui.log(game.sky.wait, 'dim'); };
    $('bA').onclick = () => { $('bA').blur(); game.act(); };
    $('bDog').onclick = () => game.sniff();
    // In Game Vibes, Esc or P pauses (the menu is the pause screen), Q there goes back to the
    // Game Vibes list, and Esc on the title or end screen goes back too. Accusing moves to X.
    const VB = window.Vibes, ACCUSE_KEY = VB.on ? 'x' : 'q';
    if (VB.on)
        $('bDirectMap').dataset.key = 'X';
    document.addEventListener('keydown', e => {
        if (!game || (document.activeElement.tagName === 'INPUT' && e.key !== 'Escape'))
            return;
        if (e.key === 'Escape' && $('ovCredits').classList.contains('on')) {
            e.preventDefault();
            return closeCredits();
        }
        const sceneOpen = $('ovScene').classList.contains('on');
        if (sceneOpen || briefOpen()) {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const button = $(sceneOpen ? 'sceneNext' : 'bBriefOk');
            const card = button.closest('.briefCard');
            e.preventDefault();
            if (e.key === 'Tab') button.focus();
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
                if (!e.repeat) button.click();
                return;
            }
            // A sticky footer can cover the last few lines on a short screen.
            const page = Math.max(40, card.clientHeight - 90);
            const by = { ArrowUp: -40, ArrowDown: 40, PageUp: -page, PageDown: page };
            if (Object.hasOwn(by, e.key)) card.scrollTop += by[e.key];
            if (e.key === 'Home') card.scrollTop = 0;
            if (e.key === 'End') card.scrollTop = card.scrollHeight;
            return;
        }
        if (VB.on) {
            const open = [...document.querySelectorAll('.ov.on')].map(o => o.id), top = open.filter(id => id !== 'ovIntro' && id !== 'ovEnd');
            if (e.key === 'Escape' && open.length && !top.length && VB.leave()) {
                e.preventDefault();
                return;
            }
            // Enter or Space starts a game from the title screen and a new one from the end screen.
            if ((e.key === 'Enter' || e.key === ' ') && open.length && !top.length && document.activeElement.tagName !== 'BUTTON') {
                e.preventDefault();
                $(open.includes('ovEnd') ? 'eNew' : 'bStart').click();
                return;
            }
            if (e.key.toLowerCase() === 'q' && top.length === 1 && top[0] === 'ovCfg' && document.activeElement.tagName !== 'INPUT' && VB.leave()) {
                e.preventDefault();
                return;
            }
            if ((e.key === 'Escape' || e.key.toLowerCase() === 'p') && !open.length && !$('dlg').classList.contains('on')) {
                e.preventDefault();
                stopWalk();
                openCfg();
                return;
            }
        }
        if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey && !$('dlg').classList.contains('on') && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))
            return mute();
        if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
            const openOv = document.querySelector('.ov.on');
            if (!openOv || $('ovHistory').classList.contains('on')) {
                e.preventDefault();
                if ($('ovHistory').classList.contains('on'))
                    closeHistory();
                else
                    openHistory();
                return;
            }
        }
        if (document.querySelector('.ov.on')) {
            if (e.key === 'Escape') {
                if ($('ovPaper').classList.contains('on'))
                    $('pClose').click();
                else if ($('ovLibrary').classList.contains('on'))
                    leaveLibrary();
                else if ($('ovAccuse').classList.contains('on'))
                    closeDirectAccuse();
                else if ($('ovHistory').classList.contains('on'))
                    closeHistory();
                else if ($('ovDiary').classList.contains('on'))
                    closeDiary();
                else
                    document.querySelectorAll('.ov.on').forEach(o => o.id !== 'ovIntro' && o.id !== 'ovEnd' && o.classList.remove('on'));
            }
            return;
        }
        if (game.over || game.sceneBusy)
            return;
        stopWalk();
        if (e.key === 'Escape' && fold)
            openFold(null);
        if (e.key === 'Escape' && FACES)
            world3d?.map(false);
        const k = e.key.toLowerCase(), inDlg = $('dlg').classList.contains('on');
        if (k === ACCUSE_KEY) {
            e.preventDefault();
            if (!(inDlg && dlgModal))
                openDirectAccuse(inDlg && NPCS.includes(dlgWhoCur) ? dlgWhoCur : null);
            return;
        }
        if (k === 'tab' || (k === 'j' && document.activeElement.tagName !== 'INPUT')) {
            e.preventDefault();
            if (!(inDlg && dlgModal))
                $('bDiary').click();
            return;
        }
        if (inDlg) {
            if (e.key === 'Escape') {
                e.preventDefault();
                if (game.busy)
                    game.skipFree?.();
                else
                    $('dlgOpts').querySelector('button[data-leave]')?.click();
                return;
            }
            const n = e.key === '0' ? 10 : parseInt(e.key);
            if (n) {
                const b = [...$('dlgOpts').querySelectorAll('button')].filter(b => /^\d\. /.test(b.textContent))[n - 1];
                b && b.click();
            }
            return;
        }
        const mv = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] }[k];
        if (mv) {
            e.preventDefault();
            // in the 3D square the arrows are held, and the world walks him (see world/src/api.js)
            if (worldOn()) {
                world3d.hold(WORLD_DIR[k], true);
                world3d.hold('run', e.shiftKey);
            }
            else
                game.move(...mv);
        }
        else if (k === 'e' || k === 'enter') {
            // Enter activates a focused button natively. Never also charge a map action.
            if (k === 'enter' && document.activeElement.tagName === 'BUTTON') return;
            e.preventDefault();
            if (!e.repeat) game.act();
        }
        else if (/^[2-9]$/.test(k) && !e.repeat)
            $('near').children[k - 2]?.click();
        else if (k === 'f')
            game.sniff();
        else if (k === 'i')
            $('bItems').click();
        else if (k === 'z')
            $('bWait').click();
        else if (k === 'g' && !$('bMore').hidden)
            $('bMore').click();
        else if (k === 'b' && !$('bKit').hidden)
            $('bKit').click();
        else if (k === 'm')
            openCfg();
        else if (k === 'v')
            toggleWorld();
        else if ((k === '+' || k === '=' || k === '-') && worldOn())
            world3d.zoom(k === '-' ? 1 : -1);
    });
    for (const el of document.querySelectorAll('.vibesLeave'))
        el.hidden = !VB.canLeave();
    function openCfg() {
        stopMove();
        $('cKey').value = cfg.key;
        $('cModel').value = cfg.model;
        $('cSeed').value = curSeed ?? '';
        $('cStatus').textContent = cfg.key ? `${L("ui.key_loaded_requests_this_game_2744")}${aiCalls}/25.` + (aiState === 'fallback' && lastAIError ? ' ' + L("ui.last_ai_error") + lastAIError : '') : L("ui.no_key_conversation_uses_local_rules_2746");
        $('bDirectCfg').hidden = $('cTitle').hidden = $('ovIntro').classList.contains('on');
        $('ovCfg').classList.add('on');
    }
    $('menuBtn').onclick = openCfg;
    $('bCfg1').onclick = openCfg;
    $('cClose').onclick = () => { $('ovCfg').classList.remove('on'); render(); };
    $('cSave').onclick = () => { cfg.key = $('cKey').value.trim(); cfg.model = $('cModel').value.trim() || 'openrouter/free'; store.set('mp_key', cfg.key); store.set('mp_model', cfg.model); aiState = 'off'; $('cStatus').textContent = L("ui.saved_2765"); };
    $('cClear').onclick = () => { cfg.key = ''; $('cKey').value = ''; store.del('mp_key'); $('cStatus').textContent = L("ui.key_deleted_2772"); };
    $('cTest').onclick = async () => {
        cfg.key = $('cKey').value.trim();
        cfg.model = $('cModel').value.trim() || 'openrouter/free';
        if (!cfg.key) {
            $('cStatus').textContent = L("ui.enter_your_key_2778");
            return;
        }
        $('cStatus').textContent = L("ui.testing_2780");
        const fb = '__fallback__';
        const t = await llmVoice('bento', 'free', { claims: [], q: L("ui.do_you_prefer_calm_conversations_2784"), scenario: game.w.scenario }, fb);
        $('cStatus').textContent = t === fb ? L("ui.failed_2786") + (lastAIError || L("ui.no_response_or_limit_reached_2787")) + L("ui.the_game_will_use_local_mode_2788") : L("ui.ok_seu_bento_replies_2789") + t.speech;
    };
    // A challenge identifies the written case, perspective, difficulty and verified seed.
    // It carries neither the solution nor any local settings or account data.
    function challenge(g) {
        const id = g.w.scenario.id;
        if (!E.CASES.some(c => c.id === id) && !Stories.STORIES.some(c => c.id === id)) return;
        return ['P1', id, g.mode === 'advanced' ? 'A' : 'N', window.Localization.lead === 'lu' ? 'L' : 'C', g.w.seed].join('-');
    }
    function offerChallenge(g) {
        const code = challenge(g);
        if (!code) return;
        const btn = document.createElement('button');
        btn.id = 'eShare';
        btn.textContent = L('field.share') + ' · ' + code;
        btn.onclick = async () => {
            try {
                await navigator.clipboard.writeText(code);
                btn.textContent = L('field.copied') + ' · ' + code;
            } catch { window.prompt(L('field.code'), code); }
        };
        $('eBody').append(btn);
    }
    $('cNew').onclick = () => {
        const input = $('cSeed'), value = input.value.trim();
        const m = /^P1-([a-z]+)-([AN])-([LC])-(\d{1,10})$/i.exec(value);
        const selected = m && getCase(m[1].toLowerCase());
        const c = selected && Stories.campaignOf(selected.id);
        if (c && c.cases.indexOf(selected.id) > reached(c) && !kept().done[selected.id]) {
            input.setCustomValidity(T('library.code'));
            input.reportValidity();
            return;
        }
        if (m && selected && +m[4] <= 0xffffffff) {
            mode = m[2].toUpperCase() === 'A' ? 'advanced' : 'mvp';
            chosenLead = m[3].toUpperCase() === 'L' ? 'lu' : 'claudio';
            markLead();
            newGame(+m[4], selected);
        } else if (/^\d{1,10}$/.test(value) && +value <= 0xffffffff) newGame(+value);
        else {
            input.setCustomValidity(L('field.invalid'));
            input.reportValidity();
            return;
        }
        $('ovCfg').classList.remove('on');
    };
    $('cSeed').oninput = e => e.target.setCustomValidity('');
    $('cRand').onclick = () => { newGame(); $('ovCfg').classList.remove('on'); };
    // Mode chips on the intro, the menu and the end screen; the choice applies to the next game.
    document.querySelectorAll('button[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; document.querySelectorAll('button[data-m]').forEach(x => x.classList.toggle('on', x.dataset.m === mode)); });
    /** The texts of the title screen and the menu that name the player. */
    function introduce() {
        const keys = FACES ? L("ui.keys_painted") : VB.on ? L("ui.keys_legend_vibes") : L("ui.keys_legend");
        $('legend').innerHTML = (FACES ? '' : L("ui.legend_cl_udio_christopher_lu_seu_bento_fiscal_dona_te_2738") + '\n\n') + esc(keys);
        $('keysHelp').textContent = keys;
        if (FACES) {
            $('title').innerHTML = `${esc(L("layout.mystery_in_the_square_0"))}<small>${esc(L("ui.painted_subtitle"))}</small>`;
            $('introText').innerHTML = `${L("ui.painted_intro")}<details><summary>${L("ui.how_to_play")}</summary>${L("ui.painted_how")}<p class="note">${esc(L(deskQuery.matches ? "ui.keys_painted" : "ui.touch_painted"))}</p></details>`;
        }
        else {
            $('title').textContent = TITLE;
            $('introText').innerHTML = L("ui.friday_november_20_2026_21_43_fine_drizzle_in_pra_a_co_2802");
        }
    }
    // Who the player is: Cláudio or Lu. The other one comes along. A game keeps the choice it began with.
    let chosenLead = store.get('mp_lead') === 'lu' ? 'lu' : 'claudio';
    const leads = document.querySelectorAll('button[data-lead]');
    for (const b of leads) {
        const who = b.dataset.lead, name = who === 'lu' ? 'Lu' : 'Cláudio', part = who === 'lu' ? 'lu' : 'me';
        b.innerHTML = `${FACES ? `<img alt="" src="${FACES[part]}">` : EMOJI[part]}<span><b>${name}</b>${b.closest('#leadCards') ? `<small>${esc(L("ui.lead_" + who))}</small>` : ''}</span>`;
        b.onclick = () => chooseLead(who);
    }
    function markLead() { leads.forEach(b => { const on = b.dataset.lead === chosenLead; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }
    function chooseLead(who) {
        chosenLead = who;
        store.set('mp_lead', who);
        markLead();
        if ($('ovIntro').classList.contains('on'))
            castLead(who);
    }
    /** Gives the parts out. The modules with texts of their own are loaded again, now in the other voice. */
    function castLead(who) {
        if (window.Localization.lead !== who) {
            window.Localization.lead = who;
            window.GameAPI.load();
            window.Stakeout.load();
            window.Clear.load();
            Stories.load();
            Object.assign(Stories, window.Stories);
            window.Prompts.load();
            ({ Game, nm } = window.GameAPI);
            // The case waiting behind the title screen goes on with the new parts.
            if (game?.w && !game.socialWorld) {
                const next = new Game(ui);
                next.initWorld(game.w, game.mode);
                game = next;
            }
        }
        introduce();
        render();
    }
    const sizes = document.querySelectorAll('button[data-size]');
    const setSize = v => { $('app').style.setProperty('--ts', v); store.set('mp_text', v); sizes.forEach(b => b.classList.toggle('on', b.dataset.size === v)); };
    sizes.forEach(b => b.onclick = () => setSize(b.dataset.size));
    setSize([...sizes].some(b => b.dataset.size === store.get('mp_text')) ? store.get('mp_text') : '1');
    $('sizeRow').hidden = !FACES;
    // Some phones, and some pages around the game, do not turn it: this asks for the whole screen and turns it.
    $('bTurn').hidden = !FACES || deskQuery.matches || !document.documentElement.requestFullscreen || !window.screen.orientation?.lock;
    $('bTurn').onclick = async () => {
        const to = window.innerWidth > window.innerHeight ? 'portrait' : 'landscape';
        try {
            if (!document.fullscreenElement)
                await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
            await window.screen.orientation.lock(to);
            $('turnNote').hidden = true;
            $('cClose').click();
        }
        catch (e) {
            $('turnNote').hidden = false;
        }
    };
    // The sliders go from 0 to 100, with the normal level, 1, in the middle.
    const slider = (id, name, apply) => {
        const el = $(id), show = v => { apply(v); store.set(name, String(v)); el.value = Math.round(v * 50); $(id + 'Now').textContent = el.value + '%'; };
        el.oninput = () => show(el.value / 50);
        const kept = store.get(name);
        show(kept !== null && kept !== '' && +kept >= 0 && +kept <= 2 ? +kept : 1);
        return show;
    };
    const setSound = slider('soundVolume', 'mp_sound', v => sound.volume(v));
    const setMusic = slider('musicVolume', 'mp_music', v => music?.volume(v));
    $('soundVolume').onchange = () => { sampling = Date.now() + 5000; hear(); sound.sample(); };
    $('musicRow').hidden = !music;
    /** N: sound and music off together, and back as they were. */
    let before = null;
    function mute() {
        const on = +store.get('mp_sound') || music && +store.get('mp_music');
        if (on)
            before = [+store.get('mp_sound'), +store.get('mp_music')];
        const [s, m] = on ? [0, 0] : before || [1, 1];
        setSound(s);
        setMusic(m);
        if (!document.querySelector('.ov.on'))
            ui.log(on ? L("ui.sound_muted") : L("ui.sound_back"), 'dim');
    }
    const lastCaseKey = language === 'en' ? 'mp_last_case_v16_en' : 'mp_last_case_v5';
    // The stories played last, newest first, and where the last one began.
    let recentCases = String(store.get(lastCaseKey) || '').split(',').filter(Boolean), lastPlace = null;
    const openingSelection = E.drawCase(recentCases, Stories.DRAWN);
    // The game in progress is kept by itself, so closing the window loses nothing. One at a time.
    const saveKey = 'mp_save_' + language;
    let saveTimer = null;
    function saveNow() {
        clearTimeout(saveTimer);
        saveTimer = null;
        if (!game?.socialWorld || game.over || game.guided || $('ovIntro').classList.contains('on'))
            return;
        const text = game.save();
        if (text)
            store.set(saveKey, JSON.stringify({ text, mode, lead: window.Localization.lead, title: game.w.scenario.title, story: game.story?.id, crime: game.w.scenario.id, clock: game.clock, log: logLines.slice(-150), aiCalls }));
    }
    function saveSoon() { if (!saveTimer && game?.socialWorld && !game.over) saveTimer = setTimeout(saveNow, 0); }
    function dropSave() { clearTimeout(saveTimer); saveTimer = null; store.del(saveKey); }
    window.addEventListener('pagehide', saveNow);
    document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
    function offerSave() {
        let saved = null;
        try {
            saved = JSON.parse(store.get(saveKey));
        }
        catch {}
        $('bContinue').hidden = !saved;
        if (saved)
            $('bContinue').textContent = `${L("ui.continue_case")} · ${saved.title}, ${saved.clock} · ${L("ui.saved_as")}${saved.lead === 'lu' ? 'Lu' : 'Cláudio'}`;
        return saved;
    }
    $('bContinue').onclick = () => {
        const saved = offerSave();
        try {
            castLead(saved.lead === 'lu' ? 'lu' : 'claudio');
            const back = Stories.restore(saved.story, ui, saved.text);
            back.items = back.items.filter(i => i.kind !== 'odd' || i.found || !kept().odds.includes(i.id));
            enter(back, saved.mode);
            logLines = saved.log;
            aiCalls = saved.aiCalls || 0;
        }
        catch (e) {
            dropSave();
            offerSave();
            castLead(chosenLead);
            $('introText').insertAdjacentHTML('afterbegin', `<p class="note">${esc(L("ui.save_refused"))}</p>`);
            return;
        }
        ui.log(L("ui.save_back"), 'dim');
        showScene();
        fitMap();
        render();
    };
    const TOUR_SEED = 4292, TOUR_CASE = 'relogio';
    let firstStart = true;
    var gameCount = 0; // tells the drawn square one case from the next
    /** Puts a game, new or saved, on the screen. */
    function enter(g, m) {
        game = g;
        mode = m;
        gameCount++;
        g.voice = g.story && !g.faces ? null : llmVoice; // the tales are written, down to the last answer
        $('app').classList.toggle('story', !!g.story);
        $('app').classList.toggle('stroll', !!g.stroll);
        $('app').classList.toggle('past', !!Stories.PERIOD[g.story?.id]);
        aiCalls = 0;
        aiState = 'off';
        firstStart = false;
        curSeed = g.w.seed;
        logLines = [];
        bsel = { s: null, a: null, b: null, e: null };
        bMsg = '';
        fFilter = null;
        dTab = "facts";
        accuseFrom = null;
        boardOnlyPairs = false;
        ui.closeDialog();
        ['ovIntro', 'ovEnd', 'ovDiary', 'ovItems', 'ovAccuse', 'ovCfg', 'ovLibrary', 'ovReplay', 'ovPaper', 'ovTable', 'ovBrief', 'ovHistory', 'ovScene'].forEach(id => $(id).classList.remove('on'));
        document.querySelectorAll('button[data-m]').forEach(x => x.classList.toggle('on', x.dataset.m === mode));
    }
    /** The case just begun waits for the others before it is drawn again. */
    function restCase({ scenario: { id }, start }) {
        recentCases = [id, ...recentCases.filter(z => z !== id)].slice(0, 12);
        lastPlace = start;
        store.set(lastCaseKey, recentCases.join());
    }
    function newGame(seed, chosen = null) {
        stopMove();
        if (game) {
            game.dialogRevision++;
            game.skipFree?.();
            game.skipFree = null;
            game.busy = false;
        }
        castLead(chosenLead);
        const automatic = seed == null;
        const selection = chosen ? { seed: automatic ? E.randomSeed() : Number(seed) >>> 0, caseId: chosen.id } : automatic ? (firstStart ? openingSelection : E.drawCase(recentCases, Stories.DRAWN)) : { seed: Number(seed) >>> 0, caseId: replayMap[mode + ':' + (Number(seed) >>> 0)] || null };
        return playStory(selection.caseId || E.caseFor(selection.seed).id, automatic ? null : selection.seed);
    }
    /** Starts a case that is not an accusation. */
    function playStory(id, seed = null, guided = false) {
        stopMove();
        if (game) {
            game.dialogRevision++;
            game.skipFree?.();
            game.busy = false;
        }
        castLead(chosenLead);
        const next = Stories.create(id, ui), S = key => next.text(key);
        for (let i = 0; i < 6 && (!next.w || (seed == null && next.w.start === lastPlace)); i++)
            next.start(seed ?? E.randomSeed());
        next.goLive(store.get('mp_last_sky'), oddsLeft(), false, lastCompany());
        const guest = next.faces && E.CAST[id]?.[0];
        if (guest)
            next.previousEncounter = store.get('mp_memory_' + guest);
        if (guided)
            next.guide();
        else if (!next.stroll) {
            store.set('mp_last_sky', next.weather);
            store.set('mp_last_company', JSON.stringify(next.company));
        }
        enter(next, mode);
        if (!guided)
            restCase(next.w);
        ui.log(`${L("ui.case_2822")}${S('title')}. ${S('context')}`, 'clue');
        ui.log(S('open'), 'npc');
        ui.log(game.sky.opens, 'dim');
        ui.log(S('open_hint'), 'hint');
        logHold = false;
        scrollLog();
        fitMap();
        render();
        saveNow();
        openBriefing(game);
    }
    /** "Carmen · Episode 2 of 4". */
    const episodeOf = id => { const c = Stories.campaignOf(id); return `${T(`library.campaign_${c.id}`)} · ${episodeText(c, c.cases.indexOf(id) + 1)}`; };
    /** What the end of a game offers: another game, or in a campaign the next episode, the same again, or the way out. */
    let afterEnd = null;
    function offerNext(r) {
        if (game.guided) {
            $('eSame').hidden = $('bLibraryEnd').hidden = false;
            $('eNew').textContent = T('clear.text').your_turn;
            $('bLibraryEnd').textContent = L("layout.library_53");
            $('bLibraryEnd').onclick = openLibrary;
            afterEnd = () => newGame(undefined, getCase(TOUR_CASE));
            return null;
        }
        const c = r.story && !game.stroll ? Stories.campaignOf(r.story) : null, n = c ? c.cases.indexOf(r.story) : 0, whole = c && r.win && n + 1 >= c.cases.length;
        $('eSame').hidden = !!c;
        $('eNew').textContent = c ? T(whole ? 'library.others' : r.win ? 'library.next' : 'library.retry') : L("layout.new_game_55");
        $('bLibraryEnd').textContent = c ? T('library.leave') : L("layout.library_53");
        $('bLibraryEnd').hidden = !!whole;
        const list = () => { openLibrary(); showSection('campaigns'); };
        $('bLibraryEnd').onclick = c ? list : openLibrary;
        afterEnd = !c ? null : whole ? list : () => newGame(undefined, getCase(c.cases[r.win ? n + 1 : n]));
        return c && { line: episodeOf(r.story), whole: whole && fillIn(T('library.whole_end'), { campaign: T(`library.campaign_${c.id}`) }) };
    }
    /** How a chapter ends: no killer, no replay, and a sheet to read. */
    function storyEnd(r) {
        if (r.win && !game.stroll && !game.guided)
            keep(k => {
                k.done[r.story] = r.clock;
                const c = Stories.campaignOf(r.story);
                if (c && c.cases[reached(c)] === r.story)
                    k.camp[c.id] = reached(c) + 1;
            });
        const episode = offerNext(r);
        $('eTitle').textContent = r.title;
        const last = r.win ? r.text.at(-1) : '', body = r.win ? r.text.slice(0, -1) : r.text;
        $('eBody').innerHTML = (episode ? `<p class="note">${esc(episode.line)}</p>` : '') + `<div class="eTop"><span class="eFace">${face(r.face)}</span><div>${body.map((t, i) => `<p${i ? '' : ' class="eResult"'}>${esc(t)}</p>`).join('')}</div></div>` +
            (last ? `<p class="lines">${esc(last)}</p>` : '') + (episode?.whole ? `<p class="eResult">${esc(episode.whole)}</p>` : '') + (r.sheet ? `<button class="hot" id="eSheet" type="button">${esc(Stories.text('end_read'))}</button>` : '');
        if (r.secrets)
            $('eBody').insertAdjacentHTML('beforeend', `<details><summary>${esc(L("ui.end_secrets"))}</summary><ul>${r.secrets.map(o => `<li><b>${esc(nm(o.who))}</b>: “${esc(L("ui.end_i") + o.secret)}”</li>`).join('')}</ul></details>`);
        if (r.met)
            store.set('mp_memory_' + r.met.who, r.met.how);
        if (r.sheet)
            $('eSheet').onclick = () => openPaper(r.sheet);
        $('eBody').scrollTop = 0;
        if (game.guided && r.win)
            $('eBody').insertAdjacentHTML('afterbegin', `<p class="note">${esc(L("ui.tour_done"))}</p>`);
        $('eSame').textContent = game.guided ? T('clear.text').lesson_again : game.stroll ? game.text('again') : Stories.text(r.win ? 'again' : 'try_again');
        offerChallenge(game);
        $('ovEnd').classList.add('on');
    }
    /** What happens over the square when a strange night ends is seen before the last page. A key or a touch goes on when the night ends in calm, or once the saucer has left without its pilot. */
    let beheld = null;
    function behold(r) {
        // Who rises and what flies away are seen to the end: no key or touch cuts them short, or reaches the end page by accident.
        const from = Date.now(), g = game, free = { calm: 900, without: 9000, film: 2500, blank: 2500 }[r.vision] ?? Infinity, types = ['pointerdown', 'click', 'keydown'];
        const go = () => {
            clearTimeout(timer);
            beheld = null;
            types.forEach(type => document.removeEventListener(type, skip, true));
            $('app').classList.remove('beholding');
            if (game === g)
                showEnd(r);
        };
        const skip = e => { e.preventDefault(); e.stopImmediatePropagation(); if (e.type !== 'click' && Date.now() - from >= free) go(); };
        // He needs 4.6 s to come up (strange.gd), and stays for a moment; the King first runs up (king.gd). The square says when the saucer is
        // out of sight ('away'), after some 6 to 8 s; the time here is only in case it never does.
        const timer = setTimeout(go, { rise: 7000, king: 12800, grid: 9500, leave: 15000, without: 26000, calm: 3500, film: 17800, blank: 9000 }[r.vision]);
        types.forEach(type => document.addEventListener(type, skip, true));
        beheld = r.vision === 'leave' || r.vision === 'without' ? go : null;
        stopMove();
        ui.closeDialog();
        world3d.map?.(false);
        render();
        $('app').classList.add('beholding');
    }
    function showEnd(r) {
        stopMove();
        coach();
        ['ovDiary', 'ovAccuse', 'ovCfg', 'ovItems', 'ovTable', 'ovPaper'].forEach(id => $(id).classList.remove('on'));
        directSelected = null;
        accuseFrom = null;
        if (r.win && !r.story && r.reveal?.caseId)
            keep(k => { k.done[r.reveal.caseId] = game.clock; });
        if (r.story)
            return storyEnd(r);
        offerNext(r);
        $('eSame').textContent = L("layout.same_seed_54");
        const v = r.reveal;
        const whyTxt = {
            blackout: `${L("ui.the_last_streetlight_goes_out_the_square_plunges_into__2841")}${r.victim === nm('me') ? L("ui.cl_udio_s_body_by_the_monument_the_dog_never_left_his__2843") : L("ui.the_body_of_2844") + r.victim + L("ui.near_2845") + L("ui.the_benches_2846")}`,
            wrong_accusation: `${L("ui.you_were_wrong_for_the_second_time_in_accusing_2848")}${r.accused}${L("ui.the_real_culprit_escaped_while_the_investigation_follo_2849")}`,
            sanity: L("ui.sanity_loss_ending_2850"),
            health: L("ui.cl_udio_collapses_breathless_on_the_wet_pavement_2851"),
            escape: `${L("ui.the_killer_disappears_into_the_shadows_in_the_darkness_2852")}${r.victim}.`,
        }[r.why];
        $('eTitle').textContent = r.win ? L("ui.case_closed_2857") : r.why === "wrong_accusation" ? L("ui.wrong_accusation_2859") : L("ui.the_square_went_dark_2860");
        if (FACES)
            $('eTitle').textContent = $('eTitle').textContent.replace(/[<>]/g, '').trim();
        const g = game, as = window.GameAPI.as, put = (key, values) => esc(L(key).replace(/\{(\w+)\}/g, (_, k) => values[k]));
        const result = !r.win ? whyTxt : r.how === "accusation" ? `${L("ui.correct_accusation_2863")}${v.killer}${as(v.who, L("ui.was_the_killer_case_closed_at_2864"))}${r.clock}.` : `${v.killer}${L("ui.confesses_at_2867")}${r.clock}${L("ui.the_remaining_lights_flicker_but_hold_2868")}`;
        const mood = r.win ? (g.lu.trust >= 50 ? L("ui.lu_allows_herself_a_tired_smile_christopher_shakes_his_2885") : L("ui.cl_udio_remains_thoughtful_the_case_is_solved_but_the__2886")) : (r.victim === nm('lu') || r.victim === nm('me') ? L("ui.the_drizzle_continues_the_silence_left_behind_is_heavi_2889") : L("ui.the_tension_does_not_disappear_with_the_end_of_the_inv_2890"));
        const word = r.win && g.lu.trust >= 50 ? [L("ui.end_word_1"), L("ui.end_word_2"), L("ui.end_word_3")][v.seed % 3] : '';
        const detail = [[L("ui.end_case"), `${v.case} (${v.caseId})`], [L("ui.end_route"), v.route], [L("ui.end_informants"), v.informants], [L("ui.end_neutrals"), v.neutrals],
            [L("ui.end_solution"), v.solution], [L("ui.end_seed"), v.seed], [L("ui.end_mode"), v.mode === 'mvp' ? 'normal' : L("ui.advanced_2883")]];
        const witness = E.CAST[v.caseId]?.[0];
        const personal = witness && ['trust', 'press'].includes(g.interview)
            ? fillIn(L(g.interview === 'trust' ? 'field.confident' : 'field.cold'), { who: nm(witness) }) : '';
        if (personal) store.set('mp_memory_' + witness, g.interview);
        const record = r.win && L(r.how === 'accusation' && !g.board.locked ? 'field.closed' : 'field.proven');
        const fates = { bento: L("ui.end_fate_bento"), fiscal: L("ui.end_fate_fiscal"), tereza: L("ui.end_fate_tereza"), guri: L("ui.end_fate_guri"), leitor: L("ui.end_fate_leitor") };
        $('eBody').innerHTML = `<div class="eTop"><span class="eFace">${face(v.who)}</span><div><p class="eResult">${esc(result.trim())}</p>` +
            [record, personal, r.win && fates[v.who], mood, word].filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('') + `</div></div>` +
            (v.coda ? v.coda.split('\n').map(t => `<p>${esc(t)}</p>`).join('') : '') +
            `<button id="eReplay" type="button">▶ ${esc(L("ui.end_replay"))}</button>` +
            `<h3>${esc(L("ui.end_motive"))}</h3><p>${put("ui.end_motive_text", { who: v.killer, motive: v.motive.replace(/[.\s]*$/, '') + '.' })}</p>` +
            `<h3>${esc(L("ui.end_lie"))}</h3><p>${put("ui.end_lie_text", { place: v.place, time: v.time, who: v.killer, lie: as(v.who, v.lie) })}</p>` +
            `<h3>${esc(L("ui.end_secrets"))}</h3><ul>${v.others.map(o => `<li><b>${esc(nm(o.who))}</b>: “${esc(L("ui.end_i") + o.secret)}”</li>`).join('')}</ul>` +
            `<details><summary>${esc(L("ui.end_details"))}</summary><dl>${detail.map(([k, t]) => `<dt>${esc(k)}</dt><dd>${esc(String(t))}</dd>`).join('')}</dl></details>`;
        $('eBody').scrollTop = 0;
        $('eReplay').onclick = () => openReplay(g);
        offerChallenge(game);
        $('ovEnd').classList.add('on');
    }
    // --- the guided case: one thing at a time, each step done when the game says so
    const fillIn = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k]);
    /** On the painted map the grid runs from right to left and from bottom to top. */
    function arrowTo(dx, dy) {
        const turn = FACES ? -1 : 1, a = Math.round(Math.atan2(turn * dy, turn * dx) / (Math.PI / 4));
        return '→↘↓↙←↖↑↗'[(a + 8) % 8];
    }
    /** Where something is from the player, as an arrow on the screen and a number of steps. */
    function wayTo(g, { x, y }) {
        const n = Math.max(Math.abs(x - g.p.x), Math.abs(y - g.p.y));
        if (n <= 1)
            return L("ui.tour_here");
        return fillIn(L("ui.tour_far"), { arrow: arrowTo(x - g.p.x, y - g.p.y), n });
    }
    const TOUR = [
        { done: g => !g.searching || g.told.length, text: () => L(isDesk() ? "ui.tour_walk" : "ui.tour_walk_touch"), who: g => g.witnesses[0] },
        { done: g => !g.searching, text: () => L("ui.tour_find"), to: g => g.items.find(i => i.id === 'evidence') },
        { done: g => g.known.shoe, text: () => L("ui.tour_examine"), to: g => g.landmark },
        { done: g => g.known.smell, bag: true, text: () => L("ui.tour_ground"), to: g => g.landmark },
        { done: g => g.known.with.length, text: () => L("ui.tour_ask"), who: g => g.unheard()[0] },
        { done: g => !g.unheard().length, text: () => L("ui.tour_people"), who: g => g.unheard()[0], n: g => g.unheard().length },
        { done: g => g.possible.length === 1, text: () => L("ui.tour_dog"), who: g => g.unsmelt[0], n: g => g.possible.length },
        { done: () => false, text: () => L("ui.tour_accuse"), who: g => g.possible[0] },
    ];
    function coach() {
        const g = game, on = !!g?.guided && !g.over && !$('ovIntro').classList.contains('on');
        $('coach').hidden = !on;
        $('app').classList.toggle('touring', on);
        if (!on)
            return;
        const at = g.guided;
        while (at.step < TOUR.length - 1 && TOUR[at.step].done(g))
            at.step++;
        const now = TOUR[at.step], who = now.who?.(g), goal = now.to?.(g) || g.ent[who] || g.p;
        const text = fillIn(now.text(), { place: NODES[g.w.S].locationPhrase, where: wayTo(g, goal), who: who ? T('clear.names')[who] : '', n: now.n?.(g) });
        const head = `${L("ui.tour_title")} · ${at.step + 1}/${TOUR.length}`, full = text + (g.en < 25 && g.monster ? ' ' + L("ui.tour_tired") : '') + (!isDesk() && now.bag ? ' ' + L("ui.tour_bag") : '');
        if ($('coachHead').textContent !== head) {
            $('coachHead').textContent = head;
            $('coach').scrollTop = 0;
        }
        if ($('coachText').textContent !== full)
            $('coachText').textContent = full;
    }
    if (!FACES) $('bottom').prepend($('coach'));
    /** Leaves the game for the title screen. A case still open is saved first and can be continued from there. */
    function toTitle() {
        stopMove();
        stopReplay();
        game.dialogRevision++;
        game.skipFree?.();
        game.skipFree = null;
        game.busy = false;
        saveNow();
        ui.closeDialog();
        document.querySelectorAll('.ov.on').forEach(o => o.classList.remove('on'));
        $('ovIntro').classList.add('on');
        castLead(chosenLead);
        offerSave();
        coach();
        hear();
        document.activeElement?.blur();
    }
    $('coachLeave').onclick = $('cTitle').onclick = $('eTitleScreen').onclick = toTitle;
    // Only the installed game can close its own window: its launcher answers here. Game Vibes goes back to its list.
    if (VB.on)
        $('bQuit').hidden = !VB.canLeave();
    else if (FACES && (location.origin === 'http://127.0.0.1:8217' || location.protocol === 'app:'))
        fetch('quit').then(r => { $('bQuit').hidden = r.status !== 204; }).catch(() => {});
    $('bQuit').onclick = () => {
        if (VB.on) return VB.leave();
        fetch('quit', { method: 'POST', headers: { 'X-Mystery': 'quit' } }).catch(() => {});
    };
    const startTour = () => { mode = 'mvp'; playStory(TOUR_CASE, TOUR_SEED, true); };
    $('bTour').onclick = startTour;
    // --- what really happened, five minutes at a time, on the map of the square
    let replayTimer = null;
    // From the game's grid to the painted map, as a share of its width and height (link of the square: sectors.gd).
    const onMap = ({ x, y }) => [(3200 - (x * 2 - 33) * 64) / 6400 * 100, (2232 - ((y - 3) * 3.6 - 36) * 32) / 3648 * 100];
    function stopReplay() { clearInterval(replayTimer); replayTimer = null; $('rPlay').textContent = '▶'; $('rPlay').setAttribute('aria-label', L("ui.replay_play")); }
    function openReplay(g) {
        const { killer, scene, sound, frames } = g.replay(), stage = $('rStage'), fill = (key, values) => L(key).replace(/\{(\w+)\}/g, (_, k) => values[k]);
        const spot = (node, i = 0, n = 1) => { const [x, y] = onMap({ x: NODES[node].c[0], y: NODES[node].c[1] }), a = i / n * Math.PI * 2 + Math.PI / 2, far = n > 1 ? 1 : 0; return `left:${x + Math.cos(a) * 4.6 * far}%;top:${y + Math.sin(a) * 5.6 * far}%`; };
        stage.style.backgroundImage = `url(${window.REPLAY_MAP})`;
        stage.innerHTML = `<i class="rScene" style="${spot(scene)}"></i>` + NPCS.map(x => `<div class="rWho${x === killer ? ' killer' : ''}" data-r="${x}">${face(x)}<small>${esc(nm(x))}</small></div>`).join('') +
            `<div class="rWho said" data-r="said" hidden>${face(killer)}<small>${esc(L("ui.replay_said"))}</small></div>`;
        const slide = $('rTime');
        slide.max = frames.length - 1;
        const show = i => {
            const f = frames[i], here = {};
            slide.value = i;
            $('rClock').textContent = f.time;
            for (const x of NPCS)
                (here[f.at[x]] = here[f.at[x]] || []).push(x);
            const lied = f.story === 'lied';
            if (lied)
                (here[f.claimed] = here[f.claimed] || []).push('said');
            for (const [node, all] of Object.entries(here))
                all.forEach((x, k) => stage.querySelector(`[data-r=${x}]`).style.cssText = spot(node, k, all.length));
            stage.querySelector('[data-r=said]').hidden = !lied;
            stage.querySelector('.rScene').classList.toggle('now', f.crime);
            const values = { who: nm(killer), place: NODES[f.at[killer]].locationPhrase, sound, claimed: f.claimed ? NODES[f.claimed].locationPhrase : '', names: f.seen.map(nm).join(', ') };
            $('rText').textContent = [fill(f.crime ? "ui.replay_crime" : "ui.replay_at", values), f.story && window.GameAPI.as(killer, fill("ui.replay_" + f.story, values)), f.seen.length && fill("ui.replay_seen", values)].filter(Boolean).join(' ');
        };
        const play = () => {
            if (replayTimer)
                return stopReplay();
            if (+slide.value >= frames.length - 1)
                show(0);
            $('rPlay').textContent = '❚❚';
            $('rPlay').setAttribute('aria-label', L("ui.replay_pause"));
            replayTimer = setInterval(() => {
                if (!$('ovReplay').classList.contains('on'))
                    return stopReplay();
                show(+slide.value + 1);
                if (+slide.value >= frames.length - 1)
                    stopReplay();
            }, 3200);
        };
        const step = d => { stopReplay(); show(Math.max(0, Math.min(frames.length - 1, +slide.value + d))); };
        $('rPlay').onclick = play;
        $('rBack').onclick = () => step(-1);
        $('rNext').onclick = () => step(1);
        slide.oninput = () => step(0);
        $('ovReplay').classList.add('on');
        stopReplay();
        show(0);
        play();
    }
    $('rClose').onclick = () => { stopReplay(); $('ovReplay').classList.remove('on'); };
    $('bStart').onclick = () => newGame();
    $('eSame').onclick = () => game.guided ? startTour() : game.story ? playStory(game.story.id) : newGame(curSeed, game.w.scenario);
    $('eNew').onclick = () => afterEnd ? afterEnd() : newGame();
    window.addEventListener('resize', () => { fitMap(); render(); });
    // The walk goes by the real clock, which stands still behind a menu or in a hidden page.
    let ticked = Date.now();
    setInterval(() => {
        const now = Date.now(), gone = Math.min(2, (now - ticked) / 1000);
        ticked = now;
        if (game?.stroll && !document.hidden && !document.querySelector('.ov.on'))
            game.tick(gone, $('dlg').classList.contains('on'));
    }, 700);
    setInterval(() => { hear(); if (game && game.w && !game.over && !document.querySelector('.ov.on')) {
        if (!$('dlg').classList.contains('on'))
            game.idle();
        // The drops of the text map; the drawn square moves by itself.
        if (game.rainOn && !worldOn() && !$('dlg').classList.contains('on'))
            render();
    } }, 700);
    applyLayout();
    {
        const c = getCase(openingSelection.caseId);
        game = new Game(ui); // the square behind the title
        game.start(openingSelection.seed, mode, null, c?.objects ? c.id : null);
    }
    markLead();
    castLead(chosenLead);
    fitMap();
    offerSave();
}
