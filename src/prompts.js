/* What the model is told: the character, how that character talks, and what it may use. */
(function load(root) {
    'use strict';
    const node = typeof module !== 'undefined' && module.exports;
    const { t: L } = node ? require('./localization.js') : root.Localization;
    const E = node ? require('./engine.js') : root.Engine;
    const G = node ? require('./game.js') : root.GameAPI;
    const REACTION_RULE = `${L("ui.each_utterance_is_rejected_if_it_contains_any_of_these_2049")}${G.REACTION_AVOID}${L("ui.do_not_use_names_digits_brackets_braces_or_line_breaks_2050")}`;
    /** How each person talks: address, expressions, what to avoid, and sample lines. */
    const SPEECH = { bento: L("voice.bento"), fiscal: L("voice.fiscal"), tereza: L("voice.tereza"), guri: L("voice.guri"), leitor: L("voice.leitor"), lu: L("voice.lu") };
    // Models copy sample lines, so each request carries a single one, drawn at random, and
    // conversations between regulars carry none.
    const parts = x => { const [manner, samples = ''] = SPEECH[x].split(L("voice.samples")); return { manner, samples: samples.split(' / ') }; };
    function speech(x) {
        const { manner, samples } = parts(x);
        return L("voice.intro") + manner + L("voice.samples") + samples[Math.floor(Math.random() * samples.length)] + L("voice.outro");
    }
    /** A regular answering Cláudio. d.testimony says whether the question asks for facts:
     *  'none' (no fact is offered to the model), 'allowed' or 'required'. */
    function social(x, d) {
        const info = E.NPC_INFO[x], claims = d.testimony === 'none' ? [] : d.claims || [];
        const facts = claims.map(c => ({ id: c.id, type: c.kind, person: c.kind === 'self' ? L("ui.i_2055") : G.nm(c.subject), place: E.NODES[c.node].name, time: E.spanShort(c.t0, c.t1) }));
        const sys = `${L("ui.play_2056")}${info.name}${L("ui.a_fictional_character_in_pelotas_november_2026_interna_2057")}${info.bio}${speech(x)}${d.tie ? L("voice.tie") + d.tie + L("voice.tie_rule") : ''}${L("ui.do_not_reveal_this_direction_speak_in_english_the_utte_2060")}${facts.length ? L(d.testimony === 'required' ? "voice.testimony_required" : "voice.testimony_allowed") : L("voice.testimony_none")}${REACTION_RULE}${L("ui.return_only_json_speech_up_to_280_characters_1_or_2_se_2061")}`;
        const s = d.social;
        return { sys, payload: { question: d.q || '', memory: s?.memory || [], state: s ? { trust: s.trust, cooperation: s.cooperation, fear: s.fear, irritation: s.irritation } : null, allowedFacts: facts, strategy: d.strategy || null } };
    }
    function lu(d) {
        return { sys: `${L("ui.play_lu_cl_udio_s_longtime_friend_supportive_analytica_2083")}${speech('lu')}${REACTION_RULE}${L("ui.return_only_json_speech_subjective_reaction_up_to_280__2084")}`,
            payload: { question: d.q, memory: d.memory, trust: d.trust, litSectors: d.lit, notes: d.notes, plans: d.plans.map(({ id, text }) => ({ id, text })) } };
    }
    /** Two regulars overheard talking to each other. */
    function ambient(d) {
        return { sys: `${L("ui.write_a_casual_conversation_between_two_fictional_char_2085")}${L("voice.pair")}${REACTION_RULE}${L("ui.return_only_json_lines_first_line_second_line_id_null__2086")}`,
            payload: { characters: d.pair.map((x, i) => ({ line: i + 1, name: G.nm(x), direction: x === 'lu' ? L("voice.lu_bio") : E.NPC_INFO[x].bio, speech: parts(x).manner, topic: G.AMBIENT_TOPICS[x] || L("voice.lu_topic") })), litSectors: d.lit, relations: d.relations || [], allowedFacts: d.claims.map(c => ({ id: c.id, statement: G.publicLabel({ ...c, n: 0 }) })) } };
    }
    const Prompts = { social, lu, ambient, load: () => load(root) };
    if (node)
        module.exports = Prompts;
    else
        root.Prompts = Prompts;
})(typeof window !== 'undefined' ? window : globalThis);
