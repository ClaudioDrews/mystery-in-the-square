/* The passers-by who stop to talk: Seu Menéndez, Mãe Noemia and Dr. Flávio, in crimes and in tales, for either lead. */
const assert = require('node:assert/strict');
const Localization = require('../src/localization.js'), E = require('../src/engine.js'), Game = require('../src/game.js'), Stories = require('../src/stories.js');
const V = Localization.campaign.visitors;
// The question itself takes a minute. Count what is left when Flávio answers.
for (const left of [1, 2]) {
    const ui = { log() {}, update() {}, closeDialog() {}, dialog(d) { this.last = d; } };
    const g = Stories.create('medalha', ui);
    g.start(1); g.goLive();
    g.advance(Math.min(...Object.values(g.w.blackout)) - left - 1);
    g.visitorNear(Game.VISITORS.flavio); g.talkVisitor();
    ui.last.options.find(o => o.label === V.flavio.lamps).fn();
    assert.match(ui.last.text, left === 1 ? /\b(one minute|um minuto)\b/ : /\b2 (minutes|minutos)\b/);
}
let talks = 0;
function visit(g, who, ui, lead) {
    g.visitorNear(Game.VISITORS[who]);
    const entry = g.nearby().find(n => n.id === 'visitor');
    if (g.guests?.[who])
        return assert.ok(!entry, 'nobody is offered twice');
    assert.ok(entry, `${who} can be talked to`);
    entry.fn();
    for (let i = 0; i < 12 && !g.over; i++) {
        const d = ui.last;
        assert.equal(d.who, who);
        assert.ok(d.text && !/[{}]|undefined|null|NaN/.test(d.text), `${who}: ${d.text}`);
        assert.ok(d.options.at(-1).leave);
        assert.ok(g.roleOf(who), 'a role under the name');
        if (lead === 'lu' && Localization.language === 'pt-BR')
            assert.ok(!/meu filho|O senhor/.test(d.text), d.text);
        const o = d.options.filter(o => !o.leave);
        if (!o.length)
            break;
        o[i % o.length].fn();
        talks++;
    }
}
for (const lead of ['claudio', 'lu']) {
    Localization.lead = lead;
    Game.load?.();
    const make = [...E.CASES.slice(0, 6).map(c => ui => { const g = new Game.Game(ui); g.start('VIS', 'mvp', null, c.id); return g; }), ...Stories.STORIES.map(s => s.id || s).map(id => ui => { const g = Stories.create(id, ui); g.start('VIS'); return g; })];
    assert.ok(make.length > 20, 'crimes and tales');
    for (const build of make) for (const spoilt of [false, true]) {
        const ui = { log() {}, update() {}, closeDialog() {}, dialog(d) { this.last = d; }, end() {} };
        const g = build(ui);
        g.goLive?.();
        const start = { min: g.min, en: g.en };
        if (spoilt) g.en = 10;
        const kind = g.counselKind, en = g.en;
        assert.ok(V.noemia.says[kind] && V.flavio.says[kind], `words for ${kind}`);
        assert.equal(spoilt, kind === 'energy');
        visit(g, 'noemia', ui, lead);
        assert.ok(g.counsels.length && g.counsels.slice(0, -1).every(c => c.met), 'no new advice until the last has been used');
        visit(g, 'flavio', ui, lead);
        // Where he is one of those to be asked he does not pass by as well.
        assert.equal(g.met.flavio?.asked, g.guests.flavio ? undefined : 3, 'three questions a night');
        if (!g.guests.flavio) assert.equal(ui.last.options.length, 1);
        visit(g, 'menendez', ui, lead);
        if (g.met.menendez && !g.over) assert.ok(g.met.menendez.snack && g.en <= 100, 'one snack');
        if (spoilt && g.en >= 15 && !g.over && Math.min(g.san, g.hp) >= 35) assert.ok(g.counsels[0].met, 'eaten: the advice makes sense');
        assert.ok(g.min > start.min, 'talk takes time');
        g.visitorNear('');
        assert.ok(!g.nearby().some(n => n.id === 'visitor'));
    }
}
console.log(`PASS: visitors (${Localization.language}): ${talks} answers of Seu Menéndez, Mãe Noemia and Dr. Flávio.`);
