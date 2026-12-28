/* Mystery 0: a walk in the square. No crime, no lamps going out, nothing to pick up and nothing to lose.
 * The clock follows the real one, a minute for a minute, until midnight. Whoever crosses the square is
 * moved by the painted square itself (square/bank.gd, parade); here is what the regulars, the companion
 * and the passers-by have to say. Texts are in the "stroll" keys of the tales. */
(function(root) {
    'use strict';
    const node = typeof module !== 'undefined' && module.exports;
    const Localization = node ? require('./localization.js') : root.Localization;
    const E = node ? require('./engine.js') : root.Engine;
    const ID = 'passeio';
    const MIDNIGHT = 24 * 60 - (21 * 60 + 43); // minutes from the start, at 21:43
    const NEVER = 1e6;
    const RAIN = 0.25;
    // Subjects of small talk that need no crime. Lu has her own answer about love, in the middle of a case.
    const SUBJECTS = ['how', 'life', 'square', 'night', 'weather', 'food', 'dog', 'football', 'love', 'ghost'];
    // The worries of the companion that are not about lamps going out or a case: hers, and with Lu as the player his.
    const WORRIES = { claudio: [1, 4, 5, 6, 7, 9, 10, 11, 13, 14, 15, 16], lu: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16] };
    // Answers of the two that belong to the middle of a case, and have another one here (stroll.calm_*).
    const CALM = ['lu.food.1', 'me.weather.1', 'me.life.3'];
    // What the ghosts of the square say that is not about the victim of a case.
    const GHOST_LINES = { atriz: [0, 3], dama: [0, 2, 3] };
    // The monuments that Antônio tells about, once each. The painted square knows where they stand (square/guide.gd).
    const WORKS = ['fonte', 'coronel', 'maes', 'yolanda', 'simoes', 'amarante', 'jogos', 'urbano', 'brusque', 'relogio', 'almeida', 'barcellos'];
    // Who has a name of their own in the painted square, and the figure of the cases it belongs to.
    const FIGURES = { 'Seu Inácio': 'tipografo', 'Dona Eulália': 'irma', 'Dr. Fabrício': 'bacharel', Jade: 'rimadora', 'Acendedor de Lampiões': 'acendedor',
        'Jornaleiro de 1931': 'jornaleiro', 'Prima-dona': 'soprano', 'Poeta de 1888': 'poeta', 'Barqueiro de 41': 'barqueiro', 'Porta-estandarte': 'vedete' };

    // Who else stops to talk on the walk, and what the painted square calls them.
    const PASSERS = { herdeiro: 'Herdeiro', doceira: 'Doceira', vigia: 'Vigia' };
    // What the two of them have heard of the other mysteries: one rumour a night.
    const RUMOURS = ['mafia_1', 'peixe_1', 'sapos_1', 'nave_1'];
    const VISITED = ['menendez', 'noemia', 'flavio']; // on any night, with a greeting of their own
    const MOST = 4; // subjects offered at a time

    function kinds(Tale, { nm, T, fill, topicOf, LU_TALK }) {
        const L = Localization.t, Game = Object.getPrototypeOf(Tale.prototype);
        class Stroll extends Tale {
            get stroll() { return true; }
            P(key, values) { return fill(T('stroll.' + key), { me: nm('me'), lu: nm('lu'), ...values }); }
            text(key) { return this.P(key === 'open' && Localization.lead === 'lu' ? 'open_me' : { context: 'blurb' }[key] || key); }
            /** The lines of a list, one after the other. */
            turn(key, lines) {
                const n = this.story.turns[key] = (this.story.turns[key] ?? -1) + 1;
                return fill(lines[n % lines.length], { me: nm('me'), lu: nm('lu') });
            }
            start(seed) {
                const scenario = { id: ID, title: this.P('title'), victim: '', context: this.P('blurb'), sound: '', objects: [''], secrets: ['', '', '', '', ''], lu: [], motive: '' };
                const w = Object.assign(E.generate(seed >>> 0, { scenario }), { mode: 'mvp', rain: NEVER });
                w.blackout = Object.fromEntries(E.QUADS.map(q => [q, NEVER]));
                this.initWorld(w, 'mvp');
                this.found = { obj: true, peg: true, frg: true, odr: true };
                this.story = { id: ID, step: 'stroll', notes: [], told: {}, tries: 0, turns: {}, asks: {} };
                return w;
            }
            goLive() {
                super.goLive(null, [], false, []);
                this.drawSky();
            }
            /** A clear night. Now and then a drizzle passes, sometimes with some real rain in the middle. */
            drawSky(last = null, dice = Math.random) {
                this.soaked = false;
                this.setSky('clear');
                this.forecast = [];
                if (dice() >= RAIN)
                    return;
                const at = 12 + Math.floor(dice() * 80), hard = dice() < 0.4;
                this.forecast = [[at, 'drizzle'], ...(hard ? [[at + 5, 'rain'], [at + 12, 'drizzle']] : []), [at + (hard ? 17 : 11), 'clear']].map(([at, sky]) => ({ at, sky }));
            }
            gather() { this.company = ['window']; }
            scatter() {}
            /** What the painted square calls the figures of the cases, in the language of the game. */
            get names() { return Object.fromEntries([...Object.entries(FIGURES), ...Object.entries(PASSERS).map(([x, name]) => [name, x])].map(([name, x]) => [name, nm(x)])); }
            // --- the clock is the real one: steps and talk take no time and nothing wears anybody out
            advance() { if (!this.over) this.ui.update(); }
            pay() {}
            affords() { return true; }
            haunt() { return ''; }
            watch() {}
            examine() {}
            useItem() {}
            /** Seconds have gone by. Midnight waits for a conversation to end. */
            tick(seconds, talking = false) {
                if (this.over || !this.socialWorld)
                    return;
                const before = Math.floor(this.min);
                this.min += seconds / 60;
                while (this.forecast.length && this.min >= this.forecast[0].at) {
                    const eased = this.weather === 'rain';
                    this.setSky(this.forecast.shift().sky);
                    this.ui.log(eased && this.sky.eases || this.sky.turns, 'dim');
                    if (!eased)
                        this.luSays(this.weather);
                }
                if (!this.story.late && this.min >= MIDNIGHT - 7) {
                    this.story.late = true;
                    this.lu.aside = { text: this.P('late'), left: 9 };
                    this.ui.log(`${nm('lu')}: ${this.P('late')}`, 'npc');
                }
                if (this.min >= MIDNIGHT) {
                    if (!talking) {
                        this.min = MIDNIGHT;
                        return this.win('midnight');
                    }
                    this.min = MIDNIGHT - 0.01;
                }
                if (Math.floor(this.min) !== before)
                    this.ui.update();
            }
            // --- what there is to do
            nearby() {
                const all = super.nearby().filter(o => o.id !== 'examine').map(({ cost, ...o }) => o);
                // These have come to talk, and do not wait behind the companion.
                if (this.ghost === 'orlanda' && !this.story.miss)
                    all.filter(o => o.id === 'ghost').forEach(o => { o.label = o.label.replace(nm('orlanda'), this.P('miss_young')); });
                return ['antonio', 'coronel', 'orlanda'].includes(this.ghost) ? all.sort((a, b) => (b.id === 'ghost') - (a.id === 'ghost')) : all;
            }
            /** With nobody around there is still the dog. */
            act(id) { return id || this.nearby().length ? super.act(id) : this.sniff(); }
            sniff() {
                if (this.over || this.busy)
                    return;
                this.ui.log(this.turn('dog', T('stroll.dog')), 'dim');
            }
            get hunted() { return []; }
            get have() { return []; }
            get landmark() { return null; }
            get progress() { return { label: this.P('hud'), text: '' }; }
            get goal() { return this.P('goal'); }
            nextLead() { return this.goal; }
            get hints() { return []; }
            // --- conversations: each character has a tree (locales, "walk"), with lines for either lead
            tree(x) { return Localization.walk.trees[x === 'lu' && Localization.lead === 'lu' ? 'claudio' : x]; }
            said(node, part) { return fill(Localization.lead === 'lu' && node[part + '_lu'] || node[part], { me: nm('me'), lu: nm('lu') }); }
            /** What is only true under a clear sky is left out of the others. */
            dry(x, part, list) {
                const only = this.tree(x).clear?.[part] || [];
                return this.weather === 'clear' ? list : list.filter((v, i) => !only.includes(part === 'greetings' ? i : v));
            }
            /** A greeting, and not the same one to begin every night with. */
            welcome(x, more = []) {
                this.story.turns['hi.' + x] ??= this.w.seed % 7;
                return this.turn('hi.' + x, [...this.dry(x, 'greetings', this.tree(x).greetings), ...more]);
            }
            /** The subjects of tonight, in an order of their own each night. */
            starts(x) {
                const all = this.tree(x).start, pair = x === 'lu', seed = this.w.seed >>> 0;
                const list = pair ? all.filter(id => !RUMOURS.includes(id)) : all, from = seed % list.length, order = [...list.slice(from), ...list.slice(0, from)];
                if (pair)
                    order.splice(2, 0, RUMOURS[seed % RUMOURS.length]);
                return this.dry(x, 'start', order);
            }
            /** The options of a conversation: how to go on from the last answer, else the subjects least touched. */
            branches(x, next, open, more = [], most = MOST) {
                const asked = this.story.asks[x] = this.story.asks[x] || {}, { nodes } = this.tree(x);
                const option = id => {
                    const label = this.said(nodes[id], 'ask');
                    return { id, label, fn: () => { asked[id] = (asked[id] || 0) + 1; open(this.said(nodes[id], 'text'), label, nodes[id].next); } };
                };
                if (next?.length)
                    return next.map(option);
                const others = more.map(([id, label, lines]) => ({ id, label, fn: () => { asked[id] = (asked[id] || 0) + 1; open(this.turnOf(x + '.' + id, lines), label); } }));
                return [...this.starts(x).map(option), ...others].map((o, i) => [(asked[o.id] || 0) * 100 + i, o]).sort((a, b) => a[0] - b[0]).slice(0, most).map(([, o]) => o);
            }
            // --- the regulars: only talk
            greeting(x) { return this.tree(x) ? this.welcome(x) : super.greeting(x); }
            talk(x) { this.menuNPC(x, null); }
            menuNPC(x, text, q, next) {
                if (this.over)
                    return;
                this.ui.dialog({ who: x, q, text: text || this.opening(x), options: [...this.branches(x, next, (said, label, on) => this.menuNPC(x, said, label, on)),
                        ...(next?.length ? [] : [{ label: L('game.free_conversation_1377'), fn: () => this.ui.freeAsk(x) }]), this.leaving()] });
            }
            smallTalk(x, topic) {
                const said = super.smallTalk(x, topic), who = this.talker(x), key = CALM.find(k => k === `${who}.${topic}.${Localization.talk(who, topic).indexOf(said)}`);
                return key ? this.P('calm_' + key.replaceAll('.', '_')) : said;
            }
            reply(x, q) {
                const topic = topicOf(x, q, '');
                return this.smallTalk(x, !topic || topic === 'victim' || topic === 'dark' || x === 'lu' && topic === 'love' ? 'unknown' : topic);
            }
            // --- the companion
            luHail() { Game.luHail.call(this); }
            luWorry() {
                if (!this.lu.worries?.length)
                    this.lu.worries = this.luRng.shuffle(WORRIES[Localization.lead]);
                return L('game.lu_worry_' + this.lu.worries.pop());
            }
            luGreeting() { return this.turn('lu', T(Localization.lead === 'lu' ? 'stroll.me_says' : 'stroll.lu_says')); }
            luNextText() { return this.luGreeting(); }
            talkLu(text, q, next) {
                if (this.over)
                    return;
                const said = this.hello?.x === 'lu' && this.min - this.hello.at < 2 ? this.hello.text : null, answer = text || this.luText || said || this.turn('lu', [...T(Localization.lead === 'lu' ? 'stroll.me_says' : 'stroll.lu_says'), ...this.dry('lu', 'greetings', this.tree('lu').greetings)]);
                this.hello = this.luText = null;
                this.lines = [];
                this.ui.dialog({ who: 'lu', q, text: answer, options: [
                        ...this.branches('lu', next, (said, label, on) => this.talkLu(said, label, on)),
                        ...(next?.length ? [] : [{ label: L('game.lu_opt_free'), fn: () => this.ui.freeAsk('lu') }]), this.leaving()
                    ] });
            }
            /** Her small talk with the Inspector about failing lamps is for other nights. */
            luStroll() {
                super.luStroll();
                if (this.lu.with === 'fiscal' && this.lu.lines?.join(' | ') === LU_TALK.fiscal[1])
                    this.lu.lines = LU_TALK.fiscal[0].split(' | ');
            }
            // --- who passes by
            visitorNear(name) {
                super.visitorNear(name);
                const x = Object.keys(PASSERS).find(k => PASSERS[k] === name);
                if (x) {
                    this.visitor = x;
                    this.ui.update();
                }
            }
            talkVisitor(text, q, next) {
                const x = this.visitor, V = Localization.campaign.visitors, own = k => Localization.lead === 'lu' && V[k + '_lu'] || V[k];
                if (this.over || this.busy)
                    return;
                if (!x) {
                    this.ui.closeDialog();
                    return this.ui.log(V.gone, 'dim');
                }
                const say = line => { const s = fill(line, { son: own('son'), sir: own('sir'), me: nm('me'), lu: nm('lu') }); return s[0].toUpperCase() + s.slice(1); };
                const open = (said, label, on) => this.talkVisitor(said, label, on);
                const more = { menendez: [['story', V.story.ask, T('stroll.menendez')]], noemia: [['calm', this.P('noemia_ask'), T('stroll.noemia')]], flavio: [['walk', this.P('flavio_ask'), T('stroll.flavio')]] }[x] || [];
                // Mãe Noemia knows whoever has just been here.
                const seen = x !== 'noemia' || next?.length ? [] : [[this.story.coronel, 'noemia_exu'], [this.story.miss === 'gone', 'noemia_miss'], [this.story.ze, 'noemia_ze']].filter(([been]) => been).map(([, key]) => {
                    const label = this.P(key + '_ask');
                    return { label, fn: () => open(this.turnOf(key, T('stroll.' + key)), label) };
                });
                this.ui.dialog({ who: x, q, text: say(text || this.welcome(x, VISITED.includes(x) ? [T('stroll.call_' + x).replace('{son}', own('son'))] : [])), options: [...seen, ...this.branches(x, next, open, more, MOST + 1 - Math.min(seen.length, 2)), this.leaving()] });
                this.ui.update();
            }
            turnOf(key, lines) { return lines[(this.story.turns[key] = (this.story.turns[key] ?? -1) + 1) % lines.length]; }
            // --- Antônio, who comes when somebody stands still before a monument
            /** The works he has told about, in order: which of the questions on each were asked. */
            get works() { return this.story.works = this.story.works || {}; }
            /** What he says out loud at each monument he has not been to yet. */
            get guide() { return this.over ? null : Object.fromEntries(WORKS.filter(id => !this.works[id]).map(id => [id, T('stroll.work_' + id)[1]])); }
            /** The painted square tells that he has come, and to which monument. */
            guideCame(id) {
                if (this.over || !WORKS.includes(id) || this.works[id])
                    return;
                this.works[id] = [];
                this.work = id;
                this.fresh = true;
                this.ui.update();
            }
            // --- the Coronel, who judges whoever passes by his monument until the Exu comes for him
            /** What the two of them say out loud. Nothing once it is over. */
            get coronel() {
                return this.over || this.story.coronel ? null : { you: T('stroll.coronel_you'), them: T('stroll.coronel_them'), fright: this.P('coronel_fright'), exu: this.P('coronel_exu') };
            }
            /** The painted square (square/colonel.gd) tells how far the scene has come. */
            coronelScene(what) {
                if (this.over || this.story.coronel)
                    return;
                if (what === 'come')
                    this.ui.log(fill(L('game.ghost_near'), { who: nm('coronel') }), 'warn');
                if (what === 'crack') {
                    if (this.ghost === 'coronel')
                        this.ghost = null;
                    this.ui.log(this.P('coronel_crack'), 'warn');
                }
                if (what === 'exu')
                    this.ui.log(this.P('coronel_smoke'), 'warn');
                if (what === 'gone') {
                    this.story.coronel = true;
                    this.ui.log(this.P('coronel_gone'), 'dim');
                    this.lu.aside = { text: this.P('coronel_lu'), left: 9 };
                    this.ui.log(`${nm('lu')}: ${this.P('coronel_lu')}`, 'npc');
                }
                this.ui.update();
            }
            // --- Zé Pilintra, who dances at the corner of the market and falls for Lu
            get ze() {
                return this.over || this.story.ze ? null : { ...Object.fromEntries(['hello', 'wow', 'bye'].map(k => [k, this.P('ze_' + k)])), talk: this.zeTalk };
            }
            /** What is said during his two dances and when he is gone: who speaks, and the line. */
            get zeTalk() {
                const turns = { first: 'clclcl', second: 'zlczlclzcl', after: 'clcl' }, who = { c: 'claudio', l: 'lu', z: 'ze' };
                return Object.fromEntries(Object.entries(turns).map(([part, order]) => [part, T('stroll.ze_' + part).map((line, i) => [who[order[i]], line])]));
            }
            /** The painted square (square/ze.gd) tells how far the scene has come. */
            zeScene(what) {
                if (this.over || this.story.ze)
                    return;
                const lead = Localization.lead === 'lu';
                if (what === 'come')
                    this.ui.log(this.P('ze_come'), 'warn');
                if (what === 'dance' && !this.jigged) {
                    this.jigged = true;
                    this.ui.log(this.P('ze_dance'), 'warn');
                }
                if (what === 'petals')
                    this.ui.log(this.P(lead ? 'ze_petals_lu' : 'ze_petals'), 'warn');
                if (what.startsWith('say:')) {
                    const [, part, i] = what.split(':'), [who, line] = this.zeTalk[part][i];
                    // The player is 'me' and the companion 'lu', whoever they are.
                    this.ui.log(`${who === 'ze' ? 'Zé Pilintra' : nm((who === 'lu') === lead ? 'me' : 'lu')}: ${line}`, 'npc');
                }
                if (what === 'gone') {
                    this.story.ze = true;
                    this.ui.log(this.P('ze_laugh'), 'hint');
                }
                this.ui.update();
            }
            // --- Orlanda, who crosses the square in black, and comes back from the hotel as a Miss
            /** Nothing once she is gone; before that, whether she has passed, and everything that is said. */
            get miss() {
                if (this.over || this.story.miss === 'gone')
                    return null;
                const praise = Object.fromEntries(Object.entries({ bento: 'Seu Bento', fiscal: 'Fiscal', tereza: 'Dona Tereza', guri: 'Guri', leitor: 'Leitor' }).map(([k, name]) => [name, this.P('miss_' + k)]));
                praise.Lu = this.P(Localization.lead === 'lu' ? 'miss_claudio' : 'miss_lu');
                return { passed: this.story.miss === 'passed', hails: this.hails || 0, wow: this.P('miss_wow'), hurry: T('stroll.miss_hurry'), crowd: T('stroll.miss_crowd'), praise, bye: this.P('miss_bye'), talk: this.missTalk };
            }
            /** Before the hotel: who speaks, and the line. */
            get missTalk() {
                const turns = { flirt: 'mcmcmcm', rival: 'lmlcmlclmm', after: 'lclcl', pose: 'fmfm', print: 'fclmf' }, who = { c: 'claudio', l: 'lu', m: 'orlanda', f: 'lambe' };
                return Object.fromEntries(Object.entries(turns).map(([part, order]) => [part, T('stroll.miss_' + part).map((line, i) => [who[order[i]], line])]));
            }
            /** The painted square (square/miss.gd) tells how far the scene has come. */
            missScene(what) {
                if (this.over || this.story.miss === 'gone')
                    return;
                const lead = Localization.lead === 'lu';
                if (what === 'come') {
                    this.ui.log(this.P('miss_come'), 'dim');
                    this.ui.log(`${nm('me')}: ${this.P('miss_wow')}`, 'npc');
                }
                if (what === 'passed') {
                    this.story.miss = 'passed';
                    this.ui.log(this.P('miss_passed'), 'dim');
                }
                if (what === 'out')
                    this.ui.log(this.P('miss_out'), 'warn');
                if (what === 'lambe')
                    this.ui.log(this.P('miss_tripod'), 'warn');
                if (what === 'flash')
                    this.ui.log(this.P('miss_flash'), 'dim');
                if (what.startsWith('say:')) {
                    const [, part, i] = what.split(':'), [who, line] = this.missTalk[part][i];
                    this.ui.log(`${who === 'lambe' ? this.P('miss_lambe') : who === 'orlanda' ? nm('orlanda') : nm((who === 'lu') === lead ? 'me' : 'lu')}: ${line}`, 'npc');
                }
                if (what === 'gone') {
                    this.story.miss = 'gone';
                    this.ui.log(this.P('miss_gone'), 'dim');
                }
                this.ui.update();
            }
            /** In black she has no time; in blue she has all of it. */
            talkMiss(text, q) {
                if (this.over || this.busy)
                    return;
                if (!this.story.miss) {
                    const lines = T('stroll.miss_hurry');
                    this.ui.log(`${this.P('miss_young')}: ${lines[(this.hails || 0) % lines.length]}`, 'npc');
                    this.hails = (this.hails || 0) + 1;
                    return this.ui.update();
                }
                const asks = T('stroll.miss_ask'), tells = T('stroll.miss_tell'), asked = this.missAsked = this.missAsked || [];
                this.ui.dialog({ who: 'orlanda', q, text: text || this.P('miss_open'), options: [
                        ...asks.map((label, i) => ({ label, i })).filter(({ i }) => !asked.includes(i)).map(({ label, i }) => ({ label, fn: () => { asked.push(i); this.talkMiss(tells[i], label); } })), this.leaving()
                    ] });
                this.ui.update();
            }
            talkCoronel(text, q) {
                const asks = T('stroll.coronel_ask'), tells = T('stroll.coronel_tell'), asked = this.story.asks.coronel = this.story.asks.coronel || [];
                if (this.over || this.busy)
                    return;
                this.ui.dialog({ who: 'coronel', q, text: text || this.P('coronel_open'), options: [
                        ...asks.map((label, i) => ({ label, i })).filter(({ i }) => !asked.includes(i)).map(({ label, i }) => ({ label, fn: () => { asked.push(i); this.talkCoronel(tells[i], label); } })),
                        this.leaving()
                    ] });
                this.ui.update();
            }
            ghostNear(name) {
                if (name === nm('orlanda')) {
                    if (this.story.miss === 'gone')
                        return;
                    this.ghost = 'orlanda';
                    return this.ui.update();
                }
                if (name === nm('coronel')) {
                    this.ghost = 'coronel';
                    return this.ui.update();
                }
                if (name !== nm('antonio'))
                    return super.ghostNear(name);
                this.ghost = this.work ? 'antonio' : null;
                if (this.over || !this.ghost)
                    return;
                if (this.fresh) {
                    this.fresh = false;
                    if (Object.keys(this.works).length === 1)
                        this.ui.log(fill(L('game.ghost_near'), { who: name }), 'warn');
                    this.ui.log(`${name}: ${T('stroll.work_' + this.work)[1]}`, 'npc');
                }
                this.ui.update();
            }
            roleOf(x) { return ['antonio', 'coronel', 'orlanda'].includes(x) ? this.P(x + '_role') : PASSERS[x] ? T('role.' + x) : super.roleOf(x); }
            talkWork(text, q) {
                const id = this.work, asked = this.works[id], asks = T(`stroll.work_${id}_ask`), tells = T(`stroll.work_${id}_tell`);
                if (this.over || this.busy)
                    return;
                this.ui.dialog({ who: 'antonio', q, text: text || T('stroll.work_' + id)[2], options: [
                        ...asks.map((label, i) => ({ label, i })).filter(({ i }) => !asked.includes(i)).map(({ label, i }) => ({ label, fn: () => { asked.push(i); this.talkWork(tells[i], label); } })),
                        { label: this.P('antonio_ask'), fn: () => this.talkWork(this.turnOf('antonio', T('stroll.antonio')), this.P('antonio_ask')) }, this.leaving()
                    ] });
                this.ui.update();
            }
            talkGhost(said, q, next) {
                const x = this.ghost;
                if (x === 'antonio')
                    return this.talkWork();
                if (x === 'coronel')
                    return this.talkCoronel();
                if (x === 'orlanda')
                    return this.talkMiss();
                if (this.over || this.busy)
                    return;
                if (!x) {
                    this.ui.closeDialog();
                    return this.ui.log(L('game.ghost_gone'), 'dim');
                }
                const again = { label: L('game.ghost_again'), fn: () => this.talkGhost(this.turnOf('ghost.' + x, [...T('stroll.ghost_' + x), ...this.ghostLines(x)]), again.label) };
                const text = said || this.welcome(x);
                this.ui.log(`${nm(x)}: ${text}`, 'npc');
                this.ui.dialog({ who: x, q, text, options: [...this.branches(x, next, (said, label, on) => this.talkGhost(said, label, on)), ...(next?.length ? [] : [again]), { ...this.leaving(), fn: () => {
                                this.ui.closeDialog();
                                if (this.passing('lu', x, 'alone'))
                                    this.luSays('alone');
                            } }] });
                this.ui.update();
            }
            diary() {
                const { passages } = Localization.simoes;
                return [{ title: this.P('d_heard'), lines: (this.heard || []).map(id => [passages[id].work, passages[id].text]) },
                    { title: this.P('d_works'), lines: Object.entries(this.works).map(([id, asked]) => [T('stroll.work_' + id)[0], [T('stroll.work_' + id)[2], ...asked.map(i => T(`stroll.work_${id}_tell`)[i])].join(' ')]) }];
            }
            ending() { return { face: 'lu', title: this.P('end_title'), text: [this.P('end'), `${nm('lu')}: ${this.P('end_lu')}`, this.P('end_last')] }; }
        }
        return { [ID]: Stroll };
    }
    const api = { ID, MIDNIGHT, SUBJECTS, RUMOURS, PASSERS, WORKS, FIGURES, GHOST_LINES, kinds };
    if (node)
        module.exports = api;
    else
        root.Stroll = api;
})(typeof window !== 'undefined' ? window : globalThis);
