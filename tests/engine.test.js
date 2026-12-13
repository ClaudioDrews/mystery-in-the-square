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
  for (const mode of ['mvp','advanced']) {
    for (let seed = 0; seed < 60; seed++) {
      const w = new G.Game(ui).start(seed, mode);
      E.checkInvariants(w);
      assert.ok(w.proof && w.boardSolution);
      assert.equal(E.suspects(E.actionList(w).flatMap(a=>a.cards),w)[0],w.A);
      // Text translations must not change the underlying world or verified solution.
      worlds[set].push({mode,seed:w.seed,caseId:w.scenario.id,killer:w.A,scene:w.S,crimeBlock:w.cb,positions:w.pos,blackout:w.blackout,rain:w.rain,fragment:w.fragNode,claims:w.claims,proof:w.proof});
    }
  }
}
for (const mode of ['mvp','advanced'])
  for (const c of E.CASES) assert.equal(new G.Game(ui).start(123, mode, null, c.id, c).scenario.id,c.id);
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
const generated = english ? {title:'The Hidden Ledger',victim:'Nestor',occupation:'a musician',scheme:'fraud in a charity fund',sound:'a muffled cry',objects:['a torn envelope','a broken pendant','a damaged notebook'],secrets:['owed a small debt','hid an old receipt','borrowed a guitar','sold a damaged watch','argued over a payment'],lu:['He played beautifully.','He seemed worried.','I kept his letter.'],motive:'prevent the disclosure of the fraud'} : {title:'O livro escondido',victim:'Nestor',occupation:'músico',scheme:'fraude em um fundo beneficente',sound:'um grito abafado',objects:['um envelope rasgado','um pingente quebrado','um caderno danificado'],secrets:['devia uma pequena dívida','escondi um recibo antigo','peguei um violão emprestado','vendi um relógio danificado','discuti por um pagamento'],lu:['Ele tocava lindamente.','Ele parecia preocupado.','Guardei uma carta dele.'],motive:'impedir a divulgação da fraude'};
// Polite or empathetic phrasing must not be classified as pressure.
assert.equal(G.localApproach(english?"I can't stop thinking about it, I'm sorry.":'Não consigo parar de pensar nisso, sinto muito.'),'empathy');
assert.equal(G.localApproach(english?'Stop lying to me!':'Pare de mentir para mim!'),'pressure');
// The defeat epilogue may name the person who died in the blackout, but no other regular.
const lossText=english?'We could not save Seu Bento tonight.':'Não salvamos o Seu Bento esta noite.';
assert.ok(G.safeEpilogue(lossText,{win:false,caseVictim:'Zeca',endVictim:'Seu Bento'}));
assert.equal(G.safeEpilogue(lossText,{win:false,caseVictim:'Zeca',endVictim:'Lu'}),null);
// Lu may talk about method, but not about facts.
assert.ok(G.safeReaction(english?'Separate what was observed from what was inferred.':'Separe o que foi observado do que foi inferido.','lu',w.scenario));
assert.equal(G.safeReaction(english?'The knife is the key.':'A faca é a chave.','lu',w.scenario),null);
// Lu's memories may quote the victim calling her by name; other fields may not mention her.
const luMemory={...(english?{lu:['He used to say: trust your instincts, Lu.','He seemed worried.','I kept his letter.']}:{lu:['Ele dizia: confia no teu faro, Lu.','Ele parecia preocupado.','Guardei uma carta dele.']})};
const generatedBase = english ? {title:'The Hidden Ledger',victim:'Nestor',occupation:'a musician',scheme:'fraud in a charity fund',sound:'a muffled cry',objects:['a torn envelope','a broken pendant','a damaged notebook'],secrets:['owed a small debt','hid an old receipt','borrowed a guitar','sold a damaged watch','argued over a payment'],motive:'prevent the disclosure of the fraud'} : {title:'O livro escondido',victim:'Nestor',occupation:'músico',scheme:'fraude em um fundo beneficente',sound:'um grito abafado',objects:['um envelope rasgado','um pingente quebrado','um caderno danificado'],secrets:['devia uma pequena dívida','escondi um recibo antigo','peguei um violão emprestado','vendi um relógio danificado','discuti por um pagamento'],motive:'impedir a divulgação da fraude'};
assert.ok(E.parseCase({...generatedBase,...luMemory}));
assert.throws(()=>E.parseCase({...generatedBase,...luMemory,title:english?'The Secret of Lu':'O segredo da Lu'}));
const c=E.parseCase(generated);for (const mode of ['mvp','advanced']) assert.ok(new G.Game(ui).start(123,mode,null,c.id,c).proof);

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
// Generated cases: errors name the field; a scheme that repeats "signs of" is not doubled.
assert.throws(() => E.parseCase({...generated, scheme:'x'}), /^Error: scheme:/);
{
  const dup = E.parseCase({...generated, scheme:(english ? 'signs of ' : 'indícios de ') + generated.scheme});
  assert.ok(!/(signs of signs of|indícios de indícios de)/.test(dup.context), dup.context);
}
// A prefix that ends a sentence is followed by a capital letter.
{
  const t = G.templateVoice('leitor', 'self', {claims: E.generate(5).testimony.leitor.self}, 0);
  assert.ok(/^[^.]*\. \p{Lu}/u.test(t), t);
}
console.log(JSON.stringify(worlds));
