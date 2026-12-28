/* Run with GAME_LANGUAGE=pt-BR or GAME_LANGUAGE=en. No network or browser required. */
const assert = require('node:assert/strict');
const E = require('../src/engine');
const G = require('../src/game');
const { language } = require('../src/localization');
const ui = { log(){}, update(){}, dialog(){}, closeDialog(){}, end(){} };
// v15: the historical rules (no HP drain). current: the rules as they are now.
const worlds = {v15: [], current: []};
for (const [set, drain] of [['v15', false], ['current', true]]) {
  G.Game.hpDrain = drain;
  E.variedStart = drain;
  E.hardEvidence = drain;
  for (const mode of ['mvp','advanced']) {
    for (let seed = 0; seed < 60; seed++) {
      const w = new G.Game(ui).start(seed, mode);
      E.checkInvariants(w);
      assert.ok(w.proof && w.boardSolution);
      assert.equal(E.suspects(E.actionList(w).flatMap(a=>a.cards),w)[0],w.A);
      if (set === 'current') {
        const physical = [
          ...E.actionList(w).filter(a => ['peg','odr','frg'].includes(a.id) || /^snf:/.test(a.id)).flatMap(a => a.cards),
          ...E.NPCS.flatMap(n => E.cardsFor(w, 'int:' + n)),
        ].filter(c => ['peg','odr','frg','snf','vis'].includes(c.k));
        const physSus = E.suspects(physical, w);
        assert.ok(physSus.length >= 2 && physSus.length <= 3, physSus.join());
        assert.ok(physSus.includes(w.A));
        const pegVis = [
          ...E.cardsFor(w, 'peg'),
          ...E.NPCS.flatMap(n => E.cardsFor(w, 'int:' + n).filter(c => c.k === 'vis')),
        ];
        assert.ok(E.suspects(pegVis, w).length >= 2);
        const snfOnly = E.NPCS.flatMap(n => E.cardsFor(w, 'snf:' + n));
        assert.ok(E.suspects(snfOnly, w).length >= 2);
      }
      // Text translations must not change the underlying world or verified solution.
      worlds[set].push({mode,seed:w.seed,caseId:w.scenario.id,killer:w.A,scene:w.S,crimeBlock:w.cb,positions:w.pos,blackout:w.blackout,rain:w.rain,fragment:w.fragNode,claims:w.claims,proof:w.proof});
      if (set === 'current') {
        const story = require('../src/localization').story(w.scenario.id);
        if (story?.motives)
          assert.equal(E.motiveFor(w), story.motives[w.secretIdx[w.A]], 'motive follows the killer secret');
        assert.ok(E.motiveFor(w).length > 10);
      }
    }
  }
}
for (const mode of ['mvp','advanced'])
  for (const c of E.CASES) assert.equal(new G.Game(ui).start(123, mode, null, c.id, c).scenario.id,c.id);
// The lights never start to go out around the fountain, and it takes any of the other turns.
{
  const turns = new Set();
  for (let seed = 0; seed < 400; seed++) {
    const { blackout } = E.generate(seed), order = [...E.QUADS].sort((a, b) => blackout[a] - blackout[b]);
    assert.notEqual(order[0], E.CENTER, 'seed ' + seed);
    assert.equal(new Set(Object.values(blackout)).size, 4);
    turns.add(order.indexOf(E.CENTER));
  }
  assert.deepEqual([...turns].sort(), [1, 2, 3]);
  for (const mode of ['mvp', 'advanced']) for (let seed = 0; seed < 40; seed++) {
    const game = new G.Game(ui); game.start(seed, mode); game.goLive(); game.accelerate();
    assert.ok(!game.dark[E.CENTER], 'nor when something hurries them');
  }
}
const english = language === 'en';
assert.equal(G.localApproach(english?'Please, could you help?':'Por favor, pode me ajudar?'),'respect');
assert.equal(G.localApproach(english?'I understand your concern':'Entendo sua preocupação'),'empathy');
const w=E.generate(42), x=E.NPCS[0], claims=w.testimony[x].self;
assert.ok(G.localIds(x,english?'Where were you?':'Onde você estava?',claims).length);
const safe=english?'I appreciate your patience.':'Agradeço a paciência.';
const response={speech:safe,ids:[],approach:'neutral',tactic:'cooperate',target:null};
assert.ok(G.parseSocial(JSON.stringify(response),x,claims,w.scenario));
assert.equal(G.parseSocial(JSON.stringify({...response,ids:['not-authorized']}),x,claims,w.scenario),null);
assert.equal(G.parseSocial(JSON.stringify({...response,speech:english?'I saw the killer.':'Vi o assassino.'}),x,claims,w.scenario),null);
assert.ok(G.parseLu(JSON.stringify({speech:safe,plans:['p0']}),[{id:'p0'}],w.scenario));
assert.ok(G.parseAmbient(JSON.stringify({lines:[safe,safe],id:null,relationship:'neutral'}),['bento','fiscal'],[],w.scenario));
// Polite or empathetic phrasing must not be classified as pressure.
assert.equal(G.localApproach(english?"I can't stop thinking about it, I'm sorry.":'Não consigo parar de pensar nisso, sinto muito.'),'empathy');
assert.equal(G.localApproach(english?'Stop lying to me!':'Pare de mentir para mim!'),'pressure');
// Lu may talk about method, but not about facts.
assert.ok(G.safeReaction(english?'Separate what was observed from what was inferred.':'Separe o que foi observado do que foi inferido.','lu',w.scenario));
assert.equal(G.safeReaction(english?'The knife is the key.':'A faca é a chave.','lu',w.scenario),null);

// Gameplay regressions from the 2026-12-13 review. A quiet UI that records the end of the game.
const play = (seed, mode='mvp') => { const r = {end: null, logs: []}; const g = new G.Game({ ...ui, log: t => r.logs.push(t), end: e => { r.end = e; } }); g.start(seed, mode); return [g, r]; };
// The fiber alone never ends the case; with another note against the wearer it only becomes evidence.
{
  let seed = 0; while (!new G.Game(ui).start(seed, 'mvp').fragNode) seed++;
  const [g, r] = play(seed), k = g.w.A;
  const frg = g.addCard({k:'frg', color:g.w.color[k], node:g.w.fragNode}, 'test');
  g.talk(k); g.showFrag(k, frg);
  assert.equal(g.over, false); assert.equal(r.end, null);
  assert.ok(!g.cards.some(c => c.k === 'note'));
  g.addCard({k:'snf', x:k, smell:g.w.smell[k], contact:true}, 'test');
  // The shrug does not spend the option: it can be shown again once another note backs it up.
  assert.ok(!g.asked[k].frg);
  g.showFrag(k, frg);
  assert.ok(g.asked[k].frg);
  assert.equal(g.over, false); assert.equal(r.end, null);
  assert.ok(g.cards.some(c => c.k === 'note'));
}
// A well-formed board is only plausible: it reports who else the notes still allow.
{
  const [g] = play(62675);
  const others = G.NPCS || E.NPCS;
  const cards = E.actionList(g.w, {publicOnly:true}).flatMap(a => a.cards).map(c => g.addCard(c, 'test')).filter(Boolean);
  const claims = cards.filter(c => c.k === 'claim');
  let tested = 0;
  for (const s of others) for (const a of claims) for (const b of claims) {
    if (tested || a.speaker !== s || !E.contradicts(a, b) || a.speaker === b.speaker) continue;
    const e = g.addCard({k:'snf', x:s, smell:g.w.smell[s], contact:true}, 'test') || g.cards.find(c => c.k === 'snf' && c.x === s);
    g.en = 100;
    const r = g.closeBoard(s, a, b, e);
    if (!r.ok) continue;
    tested++;
    assert.ok(Array.isArray(r.others) && typeof r.fits === 'boolean');
    assert.ok(g.boardVerdict().length > 0);
    assert.equal(g.over, false);
  }
  assert.ok(tested);
}
// Sanity cannot stay below zero after examining a dark place.
{
  const [g, r] = play(7); const n = E.NODE_IDS[0];
  g.dark[E.NODES[n].q] = true; g.san = 1; g.examine(n);
  assert.equal(g.over, true); assert.equal(r.end.why, 'sanity'); assert.equal(g.san, 0);
}
// Examining the crime scene cannot leave sanity below zero either.
{
  const [g, r] = play(7);
  g.san = 3; g.examine(g.w.S);
  assert.equal(g.over, true); assert.equal(r.end.why, 'sanity'); assert.equal(g.san, 0);
}
// Carrying on with no energy wears HP down until the health ending.
{
  const [g, r] = play(11);
  g.en = 0; g.hp = 5; g.advance(5);
  assert.equal(g.over, true); assert.equal(r.end.why, 'health');
}
// HP drains in the rain and sets how cooperative the regulars are.
{
  const [g] = play(3);
  g.rainOn = true; g.min = g.w.rain; const hp = g.hp; g.advance(10);
  assert.ok(g.hp < hp);
  g.hp = 90; assert.ok(g.rapport() > 1); g.hp = 50; assert.equal(g.rapport(), 1); g.hp = 20; assert.ok(g.rapport() < 1);
  assert.ok(g.pressLimit() < 40);
  const s1 = new G.SocialEngine(), s2 = new G.SocialEngine(), q = english ? 'Please, could you help?' : 'Por favor, pode me ajudar?';
  s1.apply('fiscal', q, 'respect', 4, 1.25); s2.apply('fiscal', q, 'respect', 4, 0.5);
  assert.ok(s1.states.fiscal.trust > s2.states.fiscal.trust);
}
// Ordinary small talk is no longer rejected; facts and names still are.
assert.ok(G.safeReaction(english ? 'Cold night, my coat is soaked and the square is empty.' : 'Noite fria, meu casaco está encharcado e a praça está vazia.', 'bento', w.scenario));
assert.equal(G.safeReaction(english ? 'I saw the killer.' : 'Eu vi o assassino.', 'bento', w.scenario), null);
assert.equal(G.safeReaction(english ? 'Ask Dona Tereza.' : 'Pergunta pra Dona Tereza.', 'bento', w.scenario), null);
// A deflection without a target keeps the speech and drops only the tactic.
{
  const z = G.parseSocial(JSON.stringify({...response, tactic:'deflect', target:null}), x, claims, w.scenario);
  assert.ok(z && z.speech && z.tactic === undefined);
}
// A prefix that ends a sentence is followed by a capital letter.
{
  const t = G.templateVoice('leitor', 'self', {claims: E.generate(5).testimony.leitor.self}, 0);
  assert.ok(/^[^.]*\. \p{Lu}/u.test(t), t);
}
// A sentence with a possible fact is cut and the rest of the utterance is kept.
{
  const say = (en, pt, who = 'bento') => G.safeReaction(english ? en : pt, who, w.scenario);
  assert.equal(say('I was by the monument. I would rather stay out of this, son.', 'Eu estava no monumento. Prefiro ficar fora disso, rapaz.'), english ? 'I would rather stay out of this, son.' : 'Prefiro ficar fora disso, rapaz.');
  assert.equal(say('At 21:20? My memory is no clock, my dear.', 'Às 21:20? Minha memória não é relógio, meu filho.'), english ? 'My memory is no clock, my dear.' : 'Minha memória não é relógio, meu filho.');
  assert.equal(say('Well... I saw him.', 'Bah... Eu vi ele.'), null);
  // Denials and general talk of the crime are reactions, not facts.
  for (const t of english ? ['I am not lying to you, son.', 'I do not lie.', 'A death like that shakes everyone.'] : ['Não preciso provar nada pra ninguém.', 'Não sou culpado de nada.', 'Uma morte dessas abala todo mundo.']) assert.equal(G.safeReaction(t, 'bento', w.scenario), t);
  // Talking about its own instructions discards everything.
  assert.equal(say('Good evening, my friend. My prompt says so.', 'Boa noite, meu amigo. Meu prompt diz isso.'), null);
  // Text around the JSON is ignored.
  assert.ok(G.parseSocial('Sure:\n```json\n' + JSON.stringify(response) + '\n```\nDone.', x, claims, w.scenario));
}
// The engine decides which questions get testimony, whatever the model offers.
{
  const need = (en, pt) => G.testimonyFor('bento', english ? en : pt);
  for (const q of [['Where were you around twenty past nine?','Onde tu estava lá pelas nove e vinte?'],['Did you see anyone nearby?','O senhor viu alguém por perto?'],['Who was near the fountain?','Quem estava perto do chafariz?']]) assert.equal(need(...q), 'required', q.join());
  for (const q of [['Good evening! What brings you to the square?','Boa noite! O que te traz aqui na praça?'],['I think you are hiding something from me.','Acho que tu está me escondendo alguma coisa.'],['What do you make of Pelotas these days?','O que tu acha de Pelotas hoje em dia?'],['How was your relationship with the victim?','Como era a relação de vocês?'],['May I talk with you for a moment?','Posso falar contigo um instante?']]) assert.equal(need(...q), 'none', q.join());
  const who = E.NPCS.find(n => w.testimony[n].self.some(c => c.t0 !== w.testimony[n].self[0].t0)), all = [...w.testimony[who].self, ...w.testimony[who].saw];
  const where = english ? 'Where were you?' : 'Onde tu estava?', hello = english ? 'Good evening!' : 'Boa noite!';
  assert.deepEqual(G.testimonyIds(who, hello, all, [all[0].id]), []);
  assert.deepEqual(G.testimonyIds(who, where, all, [all[0].id]), [all[0].id]);
  assert.ok(G.testimonyIds(who, where, all, []).length > 0);
  assert.deepEqual(G.testimonyIds(who, where, all, ['unknown']), G.testimonyIds(who, where, all, []));
  // Times in words and in figures choose the same statement, the one that covers them.
  const at = q => G.localIds(who, q, all), spoken = at(english ? 'Where were you at twenty past nine?' : 'Onde tu estava às nove e vinte?');
  assert.deepEqual(spoken, at(english ? 'Where were you at 21:20?' : 'Onde tu estava às 21:20?'));
  assert.deepEqual(spoken, at(english ? 'Where were you at 9:20?' : 'Onde tu estava às 9h20?'));
  assert.ok(spoken.length <= 1);
}
// What the model is told: no facts for small talk, the tie to the victim, and each way of speaking.
{
  const P = require('../src/prompts'), d = { q: 'x', claims, tie: 'TIE-TEXT' };
  assert.equal(P.social(x, { ...d, testimony: 'none' }).payload.allowedFacts.length, 0);
  assert.equal(P.social(x, { ...d, testimony: 'required' }).payload.allowedFacts.length, claims.length);
  assert.ok(P.social(x, { ...d, testimony: 'none' }).sys.includes('TIE-TEXT'));
  assert.equal(new Set(E.NPCS.map(n => P.social(n, d).sys)).size, E.NPCS.length);
}
// An interjection is not repeated reply after reply, and a cut leaves no dangling "but".
{
  const said = [{ reply: english ? 'Reaction: Bah, what a night.' : 'Reação: Bah, que noite.' }];
  assert.equal(G.freshOpening('Bah, chefe, calma.', said), 'Chefe, calma.');
  assert.equal(G.freshOpening('Bah, chefe, calma.', []), 'Bah, chefe, calma.');
  assert.equal(G.safeReaction(english ? 'I saw it. But I would rather keep quiet about that.' : 'Eu vi. Mas prefiro ficar quieto sobre isso.', 'bento', w.scenario), english ? 'I would rather keep quiet about that.' : 'Prefiro ficar quieto sobre isso.');
}
// Asked where they were, people say it, even if the model offers only who they saw.
{
  const who = E.NPCS.find(n => w.testimony[n].saw.length), all = [...w.testimony[who].self, ...w.testimony[who].saw];
  const ids = G.testimonyIds(who, english ? 'Where were you?' : 'Onde tu estava?', all, [w.testimony[who].saw[0].id]);
  assert.ok(ids.some(id => all.find(c => c.id === id).kind === 'self'));
}
// Lu knows the whole diary, walks about, talks with the regulars and may suspect the wrong person.
{
  const [g] = play(4), seen = new Set(); let texts = [];
  g.ui = { ...ui, dialog: d => texts.push(d) };
  g.goLive();
  const gap = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  assert.ok(gap(g.p, g.ent.lu) <= 3);
  g.ent.lu = { x: g.p.x + 1, y: g.p.y };
  for (const c of g.w.claims.slice(0, 8)) g.addCard(c, 'test');
  const before = g.min;
  g.talkLu();
  assert.equal(texts[0].options.length, 4);
  texts[0].options[0].fn();
  assert.ok(g.min > before && texts[1].text.includes(G.nm(g.lu.suspect)));
  assert.equal(g.luDiary.length, 8);
  assert.ok(!JSON.stringify(g.luDiary).includes('lie') && !JSON.stringify(g.luDiary).includes('fake'));
  g.p = { x: 0, y: 3 };
  let last = g.ent.lu, talks = 0, min = g.min;
  for (let i = 0; i < 3000; i++) {
    g.idle();
    assert.ok(E.walkable(g.ent.lu.x, g.ent.lu.y) && Math.abs(last.x - g.ent.lu.x) + Math.abs(last.y - g.ent.lu.y) <= 1);
    last = g.ent.lu;
    if (g.lu.with) { talks++; seen.add(g.lu.with); }
  }
  assert.equal(g.min, min);
  assert.ok(seen.size >= 4 && talks > 100, [...seen].join());
}
{
  const right = { half: 0, full: 0 }; let n = 0;
  for (let seed = 0; seed < 80; seed++) {
    const [g] = play(seed), cards = E.actionList(g.w, { publicOnly: true }).flatMap(a => a.cards); n++;
    right.half += G.luHunch(cards.slice(0, cards.length / 2 | 0), g.lu.bias)?.x === g.w.A;
    right.full += G.luHunch(cards, g.lu.bias)?.x === g.w.A;
  }
  if (process.env.SHOW) console.error('Lu right', right, 'of', n);
  assert.ok(right.half < n * .8 && right.full > n * .4 && right.full < n);
}
// Cases begin in different places, never on the scene, and the draw rests the stories played last.
{
  const places = worlds.current.map(c => { const w = E.generate(c.seed); assert.ok(E.nodeAt(E.STARTS[w.start].x, E.STARTS[w.start].y) !== w.S); return w.start; });
  assert.ok(new Set(places).size >= 7, [...new Set(places)].join());
  const recent = E.CASES.slice(0, 3).map(c => c.id), drawn = new Set(), seeds = new Set();
  for (let i = 0; i < 800; i++) { const d = E.drawCase(recent); assert.ok(!recent.includes(d.caseId)); drawn.add(d.caseId); seeds.add(d.seed); }
  assert.equal(drawn.size, E.CASES.length - 3); assert.ok(seeds.size > 790);
}
// A saved game goes on exactly as the one that never stopped, also with shared notes and dice.
{
  const act = (g, i) => {
    const x = E.NPCS[i % 5];
    if (i % 7 === 3) g.useItem('monster');
    if (i % 4 === 0) { g.asked[x] = g.asked[x] || {}; g.asked[x].self = true; g.w.testimony[x].self.forEach(c => g.addCard(c, 't')); }
    g.advance(1); g.social.apply(x, 'q' + i, 'respect', g.litCount()); g.strategy.commit(x, 'q' + i, null, g.litCount());
    for (let j = 0; j < 9; j++) g.idle();
    if (i === 6) { const c = g.cards; g.board = { locked: false, suspect: null, sel: { a: c[0], b: c[1], e: c[2] } }; }
  };
  for (const seed of [5, 77, 4000000000]) for (const stop of [0, 5, 13]) {
    const [one] = play(seed), [two] = play(seed); let g = two;
    one.goLive(null, [], true); two.goLive(null, [], true); // what is laid about is drawn, not seeded
    for (const g of [one, two]) { const dice = E.RNG(seed); g.drawSky(null, () => dice.f()); }
    for (let i = 0; i < 25 && !one.over; i++) {
      if (i === stop || i === stop + 3) { const t = g.save(); assert.ok(t); g = G.Game.load(two.ui, t); }
      act(one, i); act(g, i);
      const p = g.save(), q = one.save(), d = [...(p || '')].findIndex((c, k) => c !== q?.[k]);
      assert.ok(p === q, `seed ${seed} step ${i}: ${p?.slice(d - 60, d + 60)} | ${q?.slice(d - 60, d + 60)}`);
    }
    if (g.board.sel) assert.ok(g.cards.includes(g.board.sel.a));
  }
  assert.throws(() => G.Game.load(ui, '{"save":0}'));
  const [g] = play(5); assert.throws(() => G.Game.load(ui, g.save().replace('"save":1', '"save":99')));
}
// The weather is drawn for each game, never opens as the last one did, and changes one step at a time.
{
  const [g] = play(5), opened = new Set(), later = new Set();
  let sky = null;
  for (let i = 0; i < 300; i++) {
    g.goLive(sky);
    assert.notEqual(g.weather, sky);
    sky = g.weather; opened.add(sky);
    let from = sky, at = 0;
    for (const next of g.forecast) {
      assert.ok(next.at > at && next.sky !== from && !(next.sky === 'rain' && from !== 'drizzle'));
      from = next.sky; at = next.at; later.add(from);
    }
  }
  assert.equal(opened.size, 4); assert.equal(later.size, 4);
}
// Rain costs health and washes the footprints away; a dry night does neither.
for (const [sky, falls] of [['clear', false], ['fog', false], ['drizzle', true], ['rain', true]]) {
  const [g] = play(5);
  g.goLive(); g.forecast = []; g.soaked = false; g.setSky(sky);
  for (const q of E.QUADS) g.w.blackout[q] = 99;
  g.advance(g.w.rain - 1); assert.equal(g.tracksGone, false, sky);
  g.advance(2); assert.equal(g.tracksGone, falls, sky); assert.equal(g.hp < 100, falls, sky);
  g.forecast = [{ at: g.min + 1, sky: 'fog' }]; g.advance(2);
  assert.equal(g.weather, 'fog'); assert.equal(g.rainOn, false); assert.equal(g.tracksGone, falls);
}
// Costs are charged as they are written, everywhere in the same form.
{
  const [g]=play(12);g.goLive();g.forecast=[];g.ui={...g.ui,dialog:d=>{g.shown=d;}};for(const q of E.QUADS)g.w.blackout[q]=99;
  const x=E.NPCS[0];g.p={...g.ent[x],x:g.ent[x].x+1};
  g.menuNPC(x);assert.equal(g.price('question'),english?'1 min · −3 energy':'1 min · −3 energia');
  for(const [kind,run] of [['question',()=>g.ask(x,'self')],['about',()=>g.askAbout(x,E.NPCS[1])],['victim',()=>g.askVictim(x)],['opinion',()=>g.askOpinion(x,E.NPCS[1])],['sniff',()=>g.sniff('ground')]]){
    g.busy=false;g.en=50;const min=g.min,{min:cost,en=0}=g.cost(kind);run();
    assert.ok(Math.abs(g.min-min-cost)<1e-9&&g.en===50-en,kind);
  }
  g.busy=false;g.menuNPC(x);
  assert.ok(g.shown.options.filter(o=>!o.leave&&!o.cost).length<=2&&g.shown.options.every(o=>!/ min\b/.test(o.label)),'prices are apart from the words');
}
// Short lines go over the figures where the page can draw them, and leave the panel closed.
{
  const [g]=play(12),x=E.NPCS[0];let panels=0;g.goLive();g.forecast=[];g.ui={...g.ui,dialog:()=>panels++};for(const q of E.QUADS)g.w.blackout[q]=99;
  for(const n of E.NPCS)g.ent[n]={x:1,y:1};g.ent.lu={x:1,y:2};g.p={x:16,y:18};g.ent[x]={x:17,y:18};
  g.idle();assert.equal(g.chatter,null,'other pages keep the panel');
  g.overhead=true;g.idle();assert.equal(g.chatter.who,x,'a greeting in passing');
  const hello=g.chatter.text;g.ui={...g.ui,dialog:d=>{panels++;g.shown=d;}};g.talk(x);
  assert.equal(g.shown.text,hello,'the conversation goes on from there');assert.equal(g.chatter,null);
  for(let i=0;i<20;i++)g.idle();assert.equal(g.chatter,null,'he greets once');
  panels=0;g.refusing[x]=true;g.talk(x);assert.equal(panels,0);assert.equal(g.chatter.who,x,'a refusal is said in passing');
  g.refusing[x]=false;g.lines=[];g.ent[E.NPCS[1]]={x:18,y:18};const min=g.min,n=g.cards.length;
  g.listenAmbient();g.listenAmbient();
  setImmediate(()=>{
    assert.equal(panels,0);assert.equal(g.busy,false);assert.ok(Math.abs(g.min-min-1)<1e-9,'paid once');
    assert.ok(g.cards.length>n&&g.lines.length===3,'what they say, and the statement');
    const said=new Set();for(let i=0;i<60&&g.chatter;i++){said.add(g.chatter.text);g.sayNext();}
    assert.equal(said.size,3);assert.equal(g.chatter,null);
  });
}
// Lu opens with a worry of hers, a new one each time, and then turns to the case.
{
  const [g]=play(21),shown=[],worries=new Set();g.goLive();g.forecast=[];for(const q of E.QUADS)g.w.blackout[q]=9999;g.ui={...g.ui,dialog:d=>shown.push(d.text)};
  g.ent.lu={x:g.p.x+1,y:g.p.y};
  for(let i=0;i<16;i++){g.min+=4;g.talkLu();const parts=shown.at(-1).split('\n\n');assert.ok(parts.length>1&&parts[1].length>5,'and then the case');worries.add(parts[0].slice(0,40));}
  assert.equal(worries.size,16,'no worry twice before all are heard');
  g.talkLu();assert.ok(!worries.has(shown.at(-1).slice(0,40)),'not again right away');
  g.min+=20;g.lu.trust=20;g.talkLu();assert.ok(!shown.at(-1).includes('\n\n'),'nor when she is hurt');
  g.lu.trust=60;g.overhead=true;g.lines=[];g.lu.with=null;for(const n of E.NPCS)g.ent[n]={x:1,y:3};
  g.luHail();assert.equal(g.chatter.who,'lu');const said=g.chatter.text;g.talkLu();assert.ok(shown.at(-1).startsWith('"'+said),'the talk goes on from what she called out');
}
// People are spoken of as who they are, and what was said about the weather goes with it.
{
  const [g]=play(12),log=[];g.ui={...g.ui,log:t=>log.push(t)};
  g.w={...g.w,A:'bento'};g.goLive();g.forecast=[];g.wrongAccusation('tereza');
  assert.ok(english||log.some(t=>t.includes('Dona Tereza não é a assassina')),log.join('|'));
  assert.ok(!log.some(t=>/Tereza[^.]*(\btheir\b|\bo assassino)/.test(t)));
  const [h]=play(12);h.goLive();h.forecast=[];h.setSky('fog');h.hello={x:'bento',text:'fog',at:h.min};h.setSky('clear');assert.notEqual(h.opening('bento'),'fog');
}
// The lamps of a sector falter for two minutes before it goes out, and that is told once.
{
  const [g]=play(12),log=[];g.ui={...g.ui,log:t=>log.push(t)};assert.equal(g.failing,null,'not in the verified routes');
  g.goLive();g.forecast=[];const [q,at]=Object.entries(g.w.blackout).sort((a,b)=>a[1]-b[1])[0];
  g.advance(at-3-g.min);assert.equal(g.failing,null);g.advance(1.5);assert.equal(g.failing,q);g.advance(.5);
  assert.equal(log.filter(t=>t.startsWith('⚡')).length,1);g.advance(1.5);assert.ok(g.dark[q]);assert.equal(g.failing,null);
}
// After the first blackout the lamps wait for whoever finds nothing out, and not for whoever goes on finding.
{
  const night=busy=>{
    const [g]=play(12);g.goLive();g.forecast=[];const first=Math.min(...Object.values(g.w.blackout)),before={...g.w.blackout};
    for(let i=0;i<first-3;i++){g.san=g.hp=100;g.advance(1);}
    assert.deepEqual(g.w.blackout,before,'the first blackout never waits');
    for(let i=0;i<400&&!g.over;i++){if(busy)g.addCard({k:'note',text:'note '+i},'test');if(i===20){const b=G.Game.load(ui,g.save());assert.deepEqual([b.waited,b.idleFor,b.w.blackout],[g.waited,g.idleFor,g.w.blackout],'a saved game keeps the pace');}g.san=g.hp=100;g.advance(1);}
    assert.ok(g.over);return {min:g.min,last:Math.max(...Object.values(before))};
  },fast=night(true),slow=night(false);
  assert.ok(Math.abs(fast.min-fast.last)<=1.5,'whoever goes on finding has the plain night');
  assert.ok(slow.min>=fast.min+40&&slow.min<=fast.min+80,`it waits, but not for ever: ${fast.min} and ${slow.min}`);
}
// The replay shows what happened: the killer on the scene at the time, and only the killer's lie.
for(const seed of [1,2,3,4,5,6,7,8]){
  const [g]=play(seed),r=g.replay(),w=g.w,crime=r.frames.filter(f=>f.crime);
  assert.equal(crime.length,1);assert.equal(crime[0].time,w.time);assert.equal(crime[0].at[w.A],w.S);assert.ok(['lied','silent'].includes(crime[0].story));
  assert.ok(r.frames.length>=5&&r.frames.every(f=>E.NPCS.every(x=>E.NODES[f.at[x]])&&(f.story!=='lied'||f.claimed!==f.at[w.A])&&f.seen.every(x=>f.at[x]===f.at[w.A])));
  const v=g.reveal();assert.equal(v.who,w.A);assert.equal(v.others.length,4);
}
// Small talk without a model: the subject is recognised, nobody's testimony slips out, their own story asks for trust.
(async()=>{
  const g=play(3)[0],x='bento',talk=require('../src/localization').talk,said=[];
  g.voice=null;g.adjacentAll=()=>[x,'lu'];g.ui={...ui,dialog:d=>{if(d.text)said.push(d.text);}};
  const ask=async(pt,en,who=x)=>{g.energy=100;await(who==='lu'?g.luDiscuss(english?en:pt):g.askFree(who,english?en:pt));return said.at(-1);};
  const has=(text,key)=>talk(...key.split('.')).some(l=>text.includes(l.replace('{victim}',g.w.scenario.victim)));
  for(const [pt,en,key] of [['Mate ou café?','Mate or coffee?','bento.food'],['E o futebol?','And football?','bento.football'],['O que achas do Fiscal?','What do you think of the Fiscal?','bento.fiscal'],['Obrigado','Thank you','bento.thanks'],['Oi, tudo bem?','Hi, how are you?','bento.how'],['Tu conhecia a vítima?','Did you know the victim?','bento.victim']])
    assert.ok(has(await ask(pt,en),key),key);
  assert.equal(g.cards.filter(c=>c.k==='claim').length,0);
  g.social.states[x].trust=40;
  const life=()=>ask('Conta mais da tua vida.','Tell me more about your life.'),lines=talk(x,'life');
  assert.ok((await life()).includes(lines[0]));g.social.states[x].trust=40;assert.ok((await life()).includes(lines[1]));assert.ok(has(await life(),'bento.wait'));
  g.social.states[x].trust=80;assert.ok((await life()).includes(lines[2]));assert.ok((await life()).includes(lines[3]));
  assert.ok(has(await ask('Mate ou café?','Mate or coffee?','lu'),'lu.food'));
  await ask('Onde você estava às 21:15?','Where were you at 21:15?');assert.ok(g.cards.some(c=>c.k==='claim'));
  assert.equal(g.talkIdeas(x).length,4);
})();
// The guided case: the same story every time, clear weather, lamps that last, and everybody left to hear.
{
  const g=new G.Game(ui),c=E.CASES.find(c=>c.id==='relogio');g.start(88,'mvp',null,c.id);g.goLive();
  const before={...g.w.blackout};g.guide();
  assert.equal(g.w.scenario.id,'relogio');assert.equal(g.weather,'clear');assert.equal(g.forecast.length,0);
  assert.ok(Object.keys(before).every(q=>g.w.blackout[q]===before[q]+60));assert.equal(g.unheard().length,5);
}
// Ghosts: passing by costs a little sanity once, speaking costs more, and a glance never ends a game.
{
  const [g]=play(22),shown=[];g.ui={...g.ui,dialog:d=>shown.push(d)};let san=g.san;
  g.ghostNear('Atriz');assert.equal(g.san,san,'only in live games');g.goLive();g.forecast=[];
  g.ghostNear('Atriz');assert.equal(g.san,san-3);g.ghostNear('');assert.equal(g.ghost,null);g.ghostNear('Atriz');assert.equal(g.san,san-3,'one meeting');
  const min=g.min;san=g.san;g.setSky('clear');g.talkGhost();assert.ok(san-g.san>=6&&san-g.san<7&&g.min===min+1);assert.equal(shown[0].who,'atriz');assert.equal(shown[0].options[0].cost,'ghost');
  shown[0].options[0].fn();assert.notEqual(shown[1].text,shown[0].text);assert.ok(shown[1].text.includes(g.w.scenario.victim));
  g.ghostNear('');shown[1].options[0].fn();assert.equal(shown.length,2,'it is gone');
  g.lu.rest=999;g.san=50;g.watch(true);for(let i=0;i<12;i++)g.idle();assert.equal(g.san,47,'she drains whoever stays by the window');g.watch(false);for(let i=0;i<12;i++)g.idle();assert.equal(g.san,47);
  g.san=2;g.ghostNear('Dama da Vela');assert.equal(g.san,1);assert.ok(!g.over);g.talkGhost();assert.ok(g.over);
}
// The same case with Lu as the player: the rules do not change, names and forms of address do.
{
  const Loc=require('../src/localization.js');Loc.lead='lu';G.load();delete require.cache[require.resolve('../src/game.js')];
  const G2=require('../src/game.js');assert.equal(G2.nm('me'),'Lu');assert.equal(G2.nm('lu'),'Cláudio');
  const shown=[],log=[],g=new G2.Game({...ui,log:t=>log.push(t),dialog:d=>shown.push(d)}),w0=play(4)[0].w;g.start(4);
  assert.equal(JSON.stringify(g.w.solution),JSON.stringify(w0.solution));assert.equal(g.w.A,w0.A);
  assert.equal(g.cig,7,'the verified routes keep his pockets');g.goLive();
  assert.deepEqual([g.cig,g.monster],[0,6],'she does not smoke');const san=g.san,en=g.en;g.setSky('clear');g.useItem('monster');assert.ok(g.san>san+5&&g.en===en+30&&g.monster===5);
  assert.ok(!g.save()||G2.Game.load(g.ui,g.save()).monster===5,'not packed twice');
  g.ent.lu={x:g.p.x+1,y:g.p.y};g.talkLu();shown[0].options[0].fn();
  assert.ok(log.some(t=>t.startsWith('Lu: '))&&log.some(t=>t.startsWith('Cláudio: ')));
  const all=[...Object.values(G2.VOICES.bento).flat(),...Object.values(G2.VOICES.tereza).flat()].join(' ');
  assert.ok(!/rapaz|meu filho|meu querido|\bson\b/i.test(all));
  Loc.lead='claudio';
}
// The man on the bench hints at the next move, only to whoever is beside him, and names nobody.
{
  const [g]=play(77),logged=[],NPCS=E.NPCS;g.ui={...g.ui,log:t=>logged.push(t)};g.p={x:14,y:16};
  assert.deepEqual(g.hints,[],'only in live games');
  g.goLive();g.p={x:30,y:16};assert.deepEqual(g.hints,[]);
  g.p={x:14,y:16};const said=new Set(),hear=()=>{assert.equal(g.hints.length,3);g.hints.forEach(t=>said.add(t));return g.hints[0];};
  const scene=hear();g.found.obj=true;const sniff=hear();g.found.odr=true;const people=hear();
  for(const x of NPCS.slice(1))g.asked[x]={self:true,scene:true};const one=hear();
  g.asked[NPCS[0]]={self:true,scene:true};const after=hear();
  g.board.locked=true;g.board.suspect='bento';const confront=hear();
  g.san=20;const rest=hear();g.en=5;const energy=hear();
  assert.equal(new Set([scene,sniff,people,one,after,confront,rest,energy]).size,8,'one hint for each next move');
  assert.ok([...said].every(t=>!/Bento|Fiscal|Tereza|Guri|Leitor/.test(t)),'he names nobody');
  const before=logged.length;g.sighted('window');g.sighted('window');g.sighted('stir');assert.equal(logged.length,before+1,'a sight is noted once');
}
// Weather and birds are talked about once with each person, in every weather, and only in live games.
{
  const [g] = play(5), kinds = ['clear', 'fog', 'drizzle', 'rain'], random = Math.random;
  g.goLive(); g.forecast = [];
  try {
    Math.random = () => 0;
    const heard = new Set();
    for (const sky of kinds) for (const x of E.NPCS) {
      g.setSky(sky);
      const line = g.greeting(x);
      assert.ok(!heard.has(line)); heard.add(line);
      assert.notEqual(g.greeting(x), line, 'not twice about the same weather');
    }
    assert.equal(heard.size, 20);
    const q = g.quadAt({ x: 32, y: 16 });
    assert.equal(g.roost.dark, false); g.dark[q] = true; assert.equal(g.roost.dark, true);
    g.p = { x: 30, y: 16 }; assert.ok(g.roost.far < 3);
    assert.ok(!heard.has(g.greeting('bento')), 'the birds, once');
    Object.assign(g.lu, { with: null, goal: null, trust: 60 }); g.ent.lu = { x: 29, y: 16 };
    g.idle(); assert.equal(g.startled, true); assert.equal(g.chatter?.who, 'lu');
    const was = g.chatter.text; for (let i = 0; i < 9; i++) g.idle();
    assert.notEqual(g.chatter?.text, was, 'the remark passes');
    assert.ok(G.Game.load(ui, g.save()).startled);
  } finally { Math.random = random; }
  // Lu brings it up with the regulars, never the same twice.
  const [h] = play(77), said = []; h.goLive(); h.forecast = []; h.setSky('rain');
  for (const x of E.QUADS) h.w.blackout[x] = 9999;
  h.p = { x: 0, y: 0 };
  for (let i = 0, last = null; i < 9000; i++) { h.idle(); if (h.lu.lines && h.lu.lines !== last) said.push((last = h.lu.lines).join(' | ')); }
  const passing = Object.keys(h.said).filter(k => k.startsWith('lu:'));
  assert.ok(passing.length >= 8, passing.join()); assert.ok(passing.every(k => /:(rain|birds)$/.test(k)));
}
console.log(JSON.stringify(worlds));
