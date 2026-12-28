/* OpenRouter request handling, with a fake network. */
const assert = require('node:assert/strict');
const AI = require('../src/ai');
const reply = (status, body) => ({ ok: status === 200, status, text: async () => JSON.stringify(body), json: async () => body });
const account = reset => ({ error: { message: 'Rate limit exceeded: free-models-per-min. ', metadata: { headers: { 'X-RateLimit-Reset': String(reset) } } } });
(async () => {
  // One provider's 429 is worth another try at once; the account's own limit is not.
  assert.deepEqual(AI.classify(429, JSON.stringify({ error: { message: 'Provider returned error' } }), 0), { retry: true, cooldown: 0 });
  assert.deepEqual(AI.classify(429, JSON.stringify(account(31000)), 1000), { retry: false, cooldown: 30000 });
  assert.deepEqual(AI.classify(429, JSON.stringify(account(1e12)), 1000), { retry: false, cooldown: 600000 });
  assert.equal(AI.classify(503, '', 0).retry, true);
  assert.equal(AI.classify(401, '', 0).retry, false);
  const chat = fetch => AI.chat({ key: 'k', model: 'm', messages: [], tokens: 1, temperature: 0, fetch });
  assert.equal(await chat(async () => reply(200, { choices: [{ message: { content: '<think>x</think>hi' } }] })), 'hi');
  await assert.rejects(chat(async () => reply(429, account(Date.now() + 20000))), e => e.message === 'HTTP 429' && !e.retry && e.cooldown > 0);
  // A model that cannot turn reasoning off is asked again with a little, and from then on at once.
  {
    const bodies = [], fetch = async (_, o) => { const b = JSON.parse(o.body); bodies.push(b); return b.reasoning.enabled === false ? reply(400, { error: { message: 'Reasoning is mandatory for this endpoint and cannot be disabled.' } }) : reply(200, { choices: [{ message: { content: 'hi' } }] }); };
    const ask = (model, budget) => AI.ask({
      request: messages => AI.chat({ key: 'k', model, messages, tokens: 500, temperature: 0, fetch }),
      messages: [], parse: text => text, take: () => budget-- > 0,
    });
    assert.equal(await ask('thinker', 2), 'hi');
    assert.equal(await ask('thinker', 1), 'hi');
    assert.deepEqual(bodies.map(b => b.max_tokens), [500, 2000, 2000]);
    // There is no extra request for model negotiation at the limit.
    await assert.rejects(ask('last-call', 1), /HTTP 400/);
    assert.equal(bodies.length, 4);
    assert.equal(await ask('last-call', 1), 'hi');
    assert.equal(bodies[4].max_tokens, 2000);
  }
  const run = (script, budget = 9) => {
    const sent = [];
    return AI.ask({ messages: [{ role: 'user', content: 'q' }], parse: r => r === 'good' ? { ok: 1 } : null, reason: () => 'bad word', correction: w => 'fix: ' + w, take: () => budget-- > 0,
      request: async m => { sent.push(m); const r = script[sent.length - 1]; if (r instanceof Error) throw r; return r; } }).then(v => ({ v, sent }), e => ({ e, sent }));
  };
  let r = await run(['good']);
  assert.ok(r.v && r.sent.length === 1);
  // The second try carries the discarded reply and the reason.
  r = await run(['bad', 'good']);
  assert.ok(r.v); assert.deepEqual(r.sent[1].slice(1).map(m => m.content), ['bad', 'fix: bad word']);
  r = await run([Object.assign(Error('HTTP 429'), { retry: true }), 'good']);
  assert.ok(r.v); assert.equal(r.sent[1].length, 1);
  r = await run([Object.assign(Error('HTTP 401'), { retry: false }), 'good']);
  assert.equal(r.e.message, 'HTTP 401'); assert.equal(r.sent.length, 1);
  r = await run(['bad', 'bad', 'good']);
  assert.equal(r.e.message, 'bad word'); assert.equal(r.sent.length, 2);
  // The game's request limit also covers the second try.
  r = await run(['bad', 'good'], 1);
  assert.equal(r.e.message, 'bad word'); assert.equal(r.sent.length, 1);
})().catch(e => { console.error(e); process.exit(1); });
