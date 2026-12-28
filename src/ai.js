/* OpenRouter requests: one chat call, and the retry that gives a discarded reply a second chance. */
(function (root) {
    'use strict';
    const URL_CHAT = 'https://openrouter.ai/api/v1/chat/completions';
    /** (A 404 is a route with no provider for this request; the free router may pick another.)
     *  What a failed response means: whether asking again now can help, and how long to stop asking.
     *  A 429 from one provider is momentary, and the next request may go to another. A 429 from
     *  OpenRouter itself is the account's limit: it lasts until the reset time it reports. */
    function classify(status, body, now) {
        if (status !== 429)
            return { retry: status === 404 || status === 408 || status >= 500, cooldown: 0 };
        let error = {};
        try {
            error = JSON.parse(body).error || {};
        }
        catch { }
        if (!/rate limit exceeded/i.test(error.message || ''))
            return { retry: true, cooldown: 0 };
        const reset = Number(error.metadata?.headers?.['X-RateLimit-Reset']);
        return { retry: false, cooldown: Math.max(5000, Math.min(600000, reset > now ? reset - now : 60000)) };
    }
    // Models that refuse to answer with reasoning turned off, found as they are used.
    const mustReason = new Set();
    /** One chat request. Reasoning is disabled where the model allows it: reasoning models
     *  otherwise spend the whole max_tokens budget thinking and return empty content (the default
     *  openrouter/free router selects such models). Leave all retries to ask() so each
     *  HTTP request counts against the same budget and deadline. */
    async function chat({ key, model, messages, tokens, temperature, signal, fetch = root.fetch.bind(root) }) {
        const reasons = mustReason.has(model);
        const r = await fetch(URL_CHAT, { method: 'POST', signal, headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', 'X-Title': 'Misterio na Praca' }, body: JSON.stringify({ model, reasoning: reasons ? { effort: 'low', exclude: true } : { enabled: false }, temperature, max_tokens: tokens + (reasons ? 1500 : 0), messages }) });
        if (!r.ok) {
            const body = await r.text().catch(() => '');
            if (r.status === 400 && !reasons && /reasoning is mandatory/i.test(body)) {
                mustReason.add(model);
                throw Object.assign(Error('HTTP 400'), { retry: true, cooldown: 0 });
            }
            throw Object.assign(Error('HTTP ' + r.status), classify(r.status, body, Date.now()));
        }
        const j = await r.json();
        return String(j.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    }
    /** Asks until a reply passes `parse`, at most twice. A discarded reply goes back to the model
     *  with the reason, so the second try can correct it. `take` counts a request against the
     *  game's limit and returns false when none is left. */
    async function ask({ request, messages, parse, reason, correction, take, attempts = 2 }) {
        let failure = null, talk = messages;
        for (let i = 0; i < attempts && take(); i++) {
            let raw;
            try {
                raw = await request(talk);
            }
            catch (e) {
                failure = e;
                if (!e.retry)
                    break;
                continue;
            }
            const parsed = parse(raw);
            if (parsed)
                return parsed;
            const why = reason();
            failure = Error(why);
            talk = [...messages, { role: 'assistant', content: raw.slice(0, 1500) || '-' }, { role: 'user', content: correction(why) }];
        }
        throw failure || Error('no request left');
    }
    const AI = { classify, chat, ask };
    if (typeof module !== 'undefined' && module.exports)
        module.exports = AI;
    else
        root.AI = AI;
})(typeof window !== 'undefined' ? window : globalThis);
