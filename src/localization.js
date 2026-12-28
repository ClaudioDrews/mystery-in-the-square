/* Shared message and language-rule lookup. The locale is fixed per game session. */
(function(root) {
    'use strict';
    const isNode = typeof module !== 'undefined' && module.exports;
    const catalogs = isNode ? {
        'pt-BR': require('../locales/pt-BR.json'), en: require('../locales/en.json')
    } : root.GameLocales;
    function browserLanguage() {
        const hash = root.location.hash.slice(1);
        if (!hash.includes('='))
            return hash;
        let chosen = new URLSearchParams(hash).get('lang');
        try {
            chosen = chosen || root.localStorage.getItem('mp_lang');
        } catch {}
        return chosen || (/^pt\b/i.test(root.navigator.language || '') ? 'pt-BR' : 'en');
    }
    // A bare hash (#en) picks the language, as on the web. A hash of parameters, as Game Vibes
    // opens the game with (#palette=…), takes lang=, else the language chosen last, else the system's.
    const requested = isNode ? process.env.GAME_LANGUAGE : browserLanguage();
    const language = requested === 'en' ? 'en' : 'pt-BR';
    const catalog = catalogs[language];
    // Who the player is: 'claudio', or 'lu', whose texts differ where people speak to her or of her.
    // Modules that keep texts from when they were loaded are loaded again after a change.
    let lead = 'claudio';
    function t(key) {
        if (!Object.hasOwn(catalog.messages, key)) throw new Error(`Missing translation: ${key}`);
        return lead === 'lu' && catalog.lead_lu[key] || catalog.messages[key];
    }
    function regex(key) {
        const rule = catalog.rules[key];
        if (!rule) throw new Error(`Missing language rule: ${key}`);
        return new RegExp(rule.source, rule.flags);
    }
    /** What somebody has to say on a subject outside the case, as a list of lines; empty when nothing. */
    const talk = (who, topic) => catalog.talk[`${who}.${topic}`] || [];
    /** A text, or a list of texts, of the tales outside the usual cases. */
    function tale(key) {
        if (!Object.hasOwn(catalog.tale, key)) throw new Error(`Missing tale: ${key}`);
        return catalog.tale[key];
    }
    /** What is written for one case: its texts, a paper, what the regulars and a guest say of it. */
    const story = id => catalog.cases?.[id] || null;
    /** Passages of João Simões Lopes Neto, word for word, and which one goes with each case. */
    const simoes = catalog.simoes;
    /** The cases of 1912 and 1913, whole. */
    const period = catalog.period;
    /** The nights of the cult and of the saucer, whole. */
    const strange = catalog.strange;
    /** The conversations of the walk (src/stroll.js): a tree for each character. */
    const walk = catalog.walk;
    /** The campaigns, whole (src/campaigns.js). */
    const campaign = catalog.campaign;
    const api = { interview: id => catalog.interviews?.[id], interrogation: catalog.interrogation, campaign, strange, walk, language, t, regex, talk, tale, story, simoes, period, get lead() { return lead; }, set lead(who) { lead = who === 'lu' ? 'lu' : 'claudio'; } };
    if (isNode) module.exports = api;
    else root.Localization = api;
})(typeof window !== 'undefined' ? window : globalThis);
