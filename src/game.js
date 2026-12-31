/* Gameplay, social and strategic behavior, and route verification. */
(function load(root) {
    'use strict';
    const Localization = typeof module !== 'undefined' && module.exports ? require('./localization.js') : root.Localization;
    const { t: L, regex: R, language, tale: T } = Localization;
    const E = (typeof module !== 'undefined' && module.exports) ? require('./engine.js') : root.Engine;
    const { NPCS, NPC_INFO, NODES, NODE_IDS, QUADS, QUAD_NAMES, MAP, W, H } = E;
    // The player is 'me'; whoever comes along is 'lu' in the code, also when the player is Lu and it is Cláudio.
    const NAMES = Localization.lead === 'lu' ? { me: 'Lu', lu: 'Cláudio' } : { me: 'Cláudio', lu: 'Lu' };
    // Guests of the painted square who are not of this world, by the name they carry there.
    const GHOSTS = { atriz: 'Atriz', dama: 'Dama da Vela' };
    /** A text written for anybody, with the gender of this person: "their coat", "o assassino". */
    const as = (x, text) => {
        if (language !== 'en')
            return x === 'tereza' ? text.replace(/\bo (assassino|culpado)\b/g, (_, w) => 'a ' + w.slice(0, -1) + 'a').replace(/\bele\b/g, 'ela') : text;
        const say = x === 'tereza' ? { their: 'her', them: 'her', they: 'she' } : { their: 'his', them: 'him', they: 'he' };
        return text.replace(/\b(their|them|they)\b/gi, w => w[0] === 'T' ? cap(say[w.toLowerCase()]) : say[w]);
    };
    // Whoever comes only for some of the cases (E.CAST).
    const GUESTS = Object.fromEntries(['tipografo', 'catador', 'acendedor', 'jornaleiro', 'irma', 'bacharel', 'rimadora', 'momo', 'doceira', 'gauderio', 'herdeiro', 'vigia', 'ramiro', 'soprano', 'poeta', 'barqueiro', 'vedete', 'preto', 'preto2', 'samman', 'sapo', 'carmen', 'emi', 'osiris', 'hensen', 'rosa', 'rei', 'notarial', 'capanga', 'estagiario', 'menendez', 'terminal', 'gato', 'piloto', 'casanova', 'cavendish'].map(x => [x, Localization.tale('name.' + x)]));
    GUESTS.simoes = Localization.tale('name.simoes');
    // The bench where Simões Lopes Neto sits in bronze, at the corner of Rua XV and Lobo da Costa.
    const STATUE = { x: 4, y: 22 };
    // A case may bring the same figures under other names: { gauderio: 'Anacleto' }.
    let aliases = {};
    // Passers-by who stop to talk on any night, and what the painted square calls them.
    const VISITORS = { menendez: 'Seu Menéndez', noemia: 'Mãe Noemia', flavio: 'Dr. Flávio' };
    // The ghosts who only come on the walk (src/stroll.js).
    const GUIDE = { antonio: 'Antônio', coronel: 'Coronel', orlanda: 'Miss Orlanda' };
    const nm = x => NAMES[x] || GHOSTS[x] || VISITORS[x] || GUIDE[x] || aliases[x] || GUESTS[x] || NPC_INFO[x].name;
    const VOICES = {
        bento: { prefix: [L("game.look_494"), L("game.so_look_495"), L("game.son_496")], key: [L("game.all_right_but_keep_this_between_us_497"), L("game.i_ll_only_say_this_once_okay_498"), L("game.listen_no_fuss_499")], empty: [L("game.didn_t_notice_at_the_school_gate_you_learn_not_to_gues_500"), L("game.i_don_t_know_son_i_m_not_making_things_up_501"), L("game.can_t_help_you_with_that_502"), L("game.empty_bento_4"), L("game.empty_bento_5")], greet: [L("game.yes_son_503"), L("game.hey_need_something_504"), L("game.looking_for_someone_505")], banter: [L("game.in_s_o_paulo_you_learn_to_walk_fast_here_even_the_cloc_506"), L("game.at_the_school_gate_the_trick_is_recognizing_who_comes__507"), L("game.from_s_o_paulo_to_here_well_long_story_best_leave_it_t_508")], topic: L("game.how_did_you_end_up_in_pelotas_509"), match: R("game.rule_16_0"), pressure: L("game.son_i_know_how_to_shut_a_gate_i_can_t_work_miracles_510"), accuse: L("game.hold_on_son_think_about_what_you_re_saying_511") },
        fiscal: { prefix: [L("game.objectively_512"), L("game.write_this_down_correctly_513"), L("game.the_information_is_as_follows_514")], key: [L("game.since_you_insist_pay_attention_515"), L("game.record_this_without_distortion_516"), L("game.i_will_be_precise_517")], empty: [L("game.i_have_no_such_information_next_question_518"), L("game.no_record_assumptions_are_not_data_519"), L("game.had_i_observed_it_i_would_have_recorded_it_520"), L("game.empty_fiscal_4"), L("game.empty_fiscal_5")], greet: [L("game.be_brief_521"), L("game.i_expect_an_objective_question_522"), L("game.i_don_t_have_all_night_523")], banter: [L("game.if_every_merchant_understood_a_line_of_the_tax_code_my_524"), L("game.everyone_wants_urban_improvements_nobody_wants_to_pay__525"), L("game.the_difference_between_a_guess_and_a_formal_opinion_is_526")], topic: L("game.what_do_you_think_of_the_city_s_administration_527"), match: R("game.rule_17_0"), pressure: L("game.repeating_the_question_does_not_create_new_information_528"), accuse: L("game.present_your_reasoning_i_have_no_patience_for_vague_ac_529") },
        tereza: { prefix: [L("game.my_dear_530"), L("game.listen_sweetheart_531"), L("game.ah_i_remember_532")], key: [L("game.come_closer_my_dear_533"), L("game.i_ll_tell_you_quietly_534"), L("game.between_you_and_me_dear_535")], empty: [L("game.oh_my_dear_i_can_t_be_sure_of_that_536"), L("game.i_d_love_to_help_dear_but_i_didn_t_see_537"), L("game.not_everything_we_hear_deserves_to_make_the_news_you_k_538"), L("game.empty_tereza_4"), L("game.empty_tereza_5")], greet: [L("game.hello_my_dear_why_the_serious_face_539"), L("game.come_here_dear_sit_for_a_bit_540"), L("game.mind_your_coat_dear_it_s_damp_541")], banter: [L("game.a_walk_and_a_little_chat_are_better_than_staring_at_wa_542"), L("game.my_father_used_to_say_that_what_is_missing_from_the_re_543"), L("game.i_ve_known_so_many_people_who_held_their_heads_high_bu_544")], topic: L("game.do_you_know_the_old_stories_of_the_city_well_545"), match: R("game.rule_18_0"), pressure: L("game.oh_my_dear_there_s_no_need_to_be_cross_with_me_546"), accuse: L("game.oh_dear_are_you_sure_look_carefully_at_your_notes_547") },
        guri: { prefix: [L("game.technically_speaking_548"), L("game.that_s_basic_stuff_549"), L("game.i_ve_got_a_method_okay_550")], key: [L("game.fine_here_s_a_free_consultation_551"), L("game.i_ll_give_you_some_insider_information_pay_attention_552"), L("game.only_because_you_seem_interested_553")], empty: [L("game.of_course_i_know_i_just_don_t_have_that_specific_infor_554"), L("game.didn_t_notice_it_was_a_strategic_decision_555"), L("game.i_d_have_seen_it_if_i_d_been_using_my_360_degree_obser_556"), L("game.empty_guri_4"), L("game.empty_guri_5")], greet: [L("game.hey_boss_want_an_expert_opinion_557"), L("game.dude_you_ve_got_to_see_my_market_vision_558"), L("game.ask_away_i_m_practically_an_expert_on_everything_559")], banter: [L("game.my_investment_method_is_foolproof_it_just_hasn_t_made__560"), L("game.property_appreciates_so_much_that_if_you_sell_now_you__561"), L("game.i_was_about_to_close_a_million_dollar_deal_turns_out_t_562")], topic: L("game.how_s_business_going_563"), match: R("game.rule_19_0"), pressure: L("game.easy_dude_i_was_getting_to_exactly_that_point_or_the_n_564"), accuse: L("game.that_s_legally_hold_on_let_me_organize_my_strategy_565") },
        leitor: { prefix: [L("game.yeah_well_566"), L("game.hmm_567"), L("game.put_this_on_record_568")], key: [L("game.write_it_down_before_they_outsource_that_too_569"), L("game.don_t_spread_it_around_570"), L("game.since_you_want_to_balance_this_account_571")], empty: [L("game.didn_t_see_my_information_balance_is_empty_572"), L("game.i_don_t_know_about_that_not_even_the_newspaper_helps_573"), L("game.couldn_t_tell_you_574"), L("game.empty_leitor_4"), L("game.empty_leitor_5")], greet: [L("game.read_the_paper_nothing_but_disasters_575"), L("game.if_you_re_selling_me_an_app_i_m_not_interested_576"), L("game.bah_what_a_night_577")], banter: [L("game.the_city_needs_jobs_not_another_presentation_announcin_578"), L("game.at_least_xavante_still_makes_me_suffer_for_a_cause_i_c_579"), L("game.funny_the_system_that_did_my_calculations_now_does_my__580"), L("game.i_open_the_newspaper_and_all_i_see_makes_me_want_to_cl_581")], topic: L("game.how_s_the_news_in_pelotas_582"), match: R("game.rule_20_0"), pressure: L("game.even_when_i_balanced_the_till_they_didn_t_demand_this__583"), accuse: L("game.bah_now_you_re_trying_to_charge_that_to_my_account_too_584") }
    };
    const pickR = arr => arr[Math.floor(Math.random() * arr.length)];
    // The authored interrogation lines of each one (locales: interrogation.<who>), when the locale has them.
    const IV = x => Localization.interrogation?.[x] || null;
    const ivFill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
    // A stable pick from a list: the same question stays the same for the same person and kind.
    const ivHash = s => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 1000003, 7);
    const VICTIM_TIES = [L("game.just_on_greeting_terms_a_sad_business_585"), L("game.barely_knew_them_why_do_you_ask_586"), L("game.i_knew_them_we_had_some_unfinished_business_but_i_don__587"), L("game.knew_them_by_sight_they_came_by_every_now_and_then_588"), L("game.we_exchanged_a_few_words_now_and_then_nothing_more_589"), L("game.we_ran_into_each_other_but_weren_t_close_590"), L("game.we_had_a_silly_argument_nothing_serious_591"), L("game.yes_i_knew_them_a_reserved_person_not_very_talkative_592")];
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    function sentence(c, x, variant) {
        const where = NODES[c.node].locationPhrase, when = E.spanLabel(c.t0, c.t1);
        const formal = x === 'fiscal';
        const arr = c.kind === 'self' ? [`${L("game.i_595")}${formal ? L("game.was_596") : L("game.was_597")} ${where} ${when}`, `${L("game.i_stayed_601")}${where} ${when}`, `${when}${L("game.i_605")}${formal ? L("game.was_606") : L("game.was_607")} ${where}`] : [`${L("game.i_saw_610")}${nm(c.subject)} ${where} ${when}`, `${nm(c.subject)} ${formal ? L("game.was_616") : L("game.was_617")} ${where}, ${when}`, `${L("game.i_remember_621")}${nm(c.subject)} ${where} ${when}`];
        const lines = IV(x)?.[c.kind];
        if ((c.kind === 'self' || c.kind === 'saw') && lines?.length)
            return ivFill(lines[variant % lines.length], { place: where, when, who: nm(c.subject) }).replace(/\.$/, '');
        return arr[variant % arr.length];
    }
    function templateVoice(x, intent, d, variant) {
        const v = VOICES[x], i = Number.isInteger(variant) ? variant : Math.floor(Math.random() * (intent === 'banter' || intent === 'free' ? (v?.banter.length || 3) : 60)), choose = a => a[i % a.length];
        if (!v)
            return d.text || '...';
        const claims = d.claims || [];
        // One characteristic turn of phrase, then the rest of the route in time order.
        // Do not stack a greeting and a punchline on every observation.
        const facts = [...claims].sort((a, b) => a.t0 - b.t0).map((c, j) => {
            if (!j) return cap(sentence(c, x, i)) + '.';
            const action = c.kind === 'self' ? L('game.i_stayed_601') : L('game.i_saw_610') + nm(c.subject) + ' ';
            return cap(action) + NODES[c.node].locationPhrase + ' ' + E.spanLabel(c.t0, c.t1) + '.';
        }).join('\n');
        const gapLine = IV(x)?.gap;
        const gapRaw = d.gap && gapLine?.length ? ivFill(gapLine[i % gapLine.length], { from: E.bLabel(d.gap[0]), to: E.hhmm(E.blockTime(d.gap[1]) + 5) }) : '';
        const gap = d.gap ? (gapRaw ? (/^\s/.test(gapRaw) ? gapRaw : ' ' + gapRaw) : `${L("game.between_631")}${E.bLabel(d.gap[0])}${L("game.and_632")}${E.hhmm(E.blockTime(d.gap[1]) + 5)}${L("game.i_wandered_around_i_won_t_pin_down_the_location_633")}`) : '';
        if (intent === 'free' && !d.selected) {
            return v.match.test(d.question || '') ? choose(v.banter) : choose(v.empty);
        }
        if (intent === 'banter')
            return choose(v.banter);
        if (intent === 'key')
            return choose(v.key) + (facts ? cap(facts) : choose(v.empty));
        if (['self', 'scene', 'other', 'saw', 'about', 'free'].includes(intent))
            return facts ? facts + gap : choose(v.empty) + gap;
        if (intent === 'victim') return d.text;
        if (d.text)
            return intent === 'confront' ? d.text : choose(v.prefix) + d.text.replace(/^"|"$/g, '');
        return choose(v.empty);
    }
    const FORMS_OF_ADDRESS = { bento: { voc: 'Seu Bento', pr: L("game.you_648") }, fiscal: { voc: 'Fiscal', pr: L("game.you_650") }, tereza: { voc: 'Dona Tereza', pr: L("game.you_652") }, guri: { voc: 'Guri', pr: L("game.you_654") }, leitor: { voc: L("game.friend_655"), pr: L("game.you_656") } };
    const QV = {
        self: [(v, p, c) => `${v}${L("game.let_s_take_this_one_step_at_a_time_where_were_658")}${p}${L("game.between_659")}${c.a}${L("game.and_660")}${c.b}?`, (v, p, c) => `${L("game.i_need_the_sequence_not_an_impression_where_did_662")}${p}${L("game.go_from_663")}${c.a}${L("game.to_664")}${c.b}?`, (v, p, c) => `${L("game.only_what_you_remember_clearly_where_were_666")}${p}${L("game.between_667")}${c.a}${L("game.and_668")}${c.b}?`],
        scene: [(v, p, c) => `${language === "en" ? v : cap(p)}${L("game.see_anyone_671")}${c.locationPhrase}${L("game.around_672")}${c.h}${L("game.what_exactly_did_you_observe_673")}`, (v, p, c) => `${L("game.at_674")}${c.h}, ${c.locationPhrase}${L("game.who_did_676")}${p}${L("game.see_personally_677")}`, (v, p, c) => `${L("game.separate_what_you_saw_from_what_you_assumed_who_was_678")}${c.locationPhrase}${L("game.at_679")}${c.h}?`],
        other: [(v, p) => `${L("game.besides_that_who_else_did_681")}${p}${L("game.see_no_inferences_for_now_682")}`, (v, p) => `${L("game.and_before_or_after_anyone_else_683")}${p}${L("game.might_have_seen_684")}`, (v, p) => L("game.let_s_reconstruct_the_sequence_who_else_passed_by_685")],
        victim: [(v, p, c) => `${language === "en" ? v : cap(p)}${L("game.know_687")}${c.victim}${L("game.under_what_circumstances_688")}`, (v, p, c) => `${L("game.what_do_689")}${p}${L("game.know_firsthand_about_690")}${c.victim}?`, (v, p, c) => `${v}${L("game.how_did_you_know_693")}${c.victim}?`],
    };
    const LU_CHAT = [
        L("game.cl_udio_look_at_me_i_ve_known_you_for_years_one_thing__695"),
        L("game.what_if_these_blackouts_start_happening_worldwide_okay_696"),
        L("game.i_read_a_discussion_about_ai_controlling_decisions_it__697"),
        L("game.what_if_those_lights_in_the_sky_are_the_start_of_an_in_698"),
        L("game.sometimes_i_think_about_a_third_world_war_and_start_im_699"),
        L("game.you_ve_got_that_look_you_get_when_you_re_trying_to_sol_700"),
        L("game.christopher_seems_more_certain_of_the_way_than_either__701"),
        L("game.remember_how_many_times_we_discussed_a_hypothesis_unti_702"),
    ];
    const FLAVOR = {
        teatro: [L("game.the_doors_of_the_theatro_sete_de_abril_are_closed_a_po_703"), L("game.on_the_theatro_steps_cigarette_butts_and_a_wet_concert_704")],
        bnorte: [L("game.old_cigarette_butts_a_crumpled_theatro_sete_de_abril_t_705"), L("game.the_bench_is_damp_someone_scratched_z_l_into_the_wood_706")],
        leitorb: [L("game.newspaper_pages_stuck_to_the_bench_by_the_drizzle_707"), L("game.a_bookmark_with_the_livraria_do_globo_logo_708")],
        lixo: [L("game.coffee_cups_a_broken_umbrella_a_sour_smell_709"), L("game.pastry_wrappers_nothing_of_interest_710")],
        monu: [L("game.the_fountain_water_is_still_and_dark_coins_at_the_bott_711"), L("game.at_the_base_of_the_monument_moss_and_an_extinguished_c_712")],
        gurib: [L("game.yerba_mate_leaves_scattered_on_the_ground_a_cracked_ma_713"), L("game.a_wet_property_advertisement_with_an_almost_illegible__714")],
        farm: [L("game.farm_cia_central_closed_at_nine_the_green_cross_flicke_715"), L("game.in_the_window_a_poster_flu_vaccine_now_available_716")],
    };
    const FRAG_SPOT = { teatro: L("game.door_handle_717"), bnorte: L("game.bench_splinter_718"), leitorb: L("game.bench_splinter_719"), lixo: L("game.bin_railing_720"), monu: L("game.fountain_railing_721"), gurib: L("game.bench_corner_722"), farm: L("game.shop_window_grille_723") };
    const APPROACHES = ["neutral", "empathy", "respect", "precision", "recognition", "discretion", "pressure", "hostility"];
    const SOCIAL_PREF = { bento: ["respect", "discretion"], fiscal: ["precision", "respect"], tereza: ["empathy", "respect"], guri: ["recognition", "precision"], leitor: ["empathy", "respect"] };
    const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const clamp = n => Math.max(0, Math.min(100, n));
    // HP lost per game minute: soaked by the drizzle, stumbling through dark sectors, and pushing on
    // with no energy left.
    // How long the night lasts for a player (goLive): the times of the verified route, stretched. After the first
    // blackout the lamps burn at the pace of the investigation: once some minutes have gone by with nothing
    // found out, only a part of each minute counts for them, up to so many minutes in all. So whoever is still
    // learning, or likes to talk, has a longer night than whoever goes straight to the point.
    const NIGHT = { stretch: 1.6, patience: 2, slow: 0.25, most: 75 };
    const HP_RAIN = 0.3, HP_DARK = 1, HP_EXHAUSTED = 1.5;
    // The weather of a live game, what it costs per minute, and what each sky may turn into.
    // The verified routes know only the seed's drizzle, from w.rain on.
    const SKY_HP = { clear: 0, fog: 0, drizzle: HP_RAIN, rain: 0.45 };
    const SKIES = Object.keys(SKY_HP);
    const SKY_NEXT = { clear: ['fog', 'drizzle'], fog: ['clear', 'drizzle'], drizzle: ['rain', 'fog', 'clear'], rain: ['drizzle', 'fog'] };
    const SKY_TEXT = {
        clear: { name: L("ui.sky_clear"), opens: L("game.sky_opens_clear"), turns: L("game.sky_turns_clear"), wait: L("ui.sky_wait_clear") },
        fog: { name: L("ui.sky_fog"), opens: L("game.sky_opens_fog"), turns: L("game.sky_turns_fog"), wait: L("ui.sky_wait_fog") },
        drizzle: { name: L("ui.drizzle_2205"), opens: L("game.sky_opens_drizzle"), turns: L("game.sky_turns_drizzle"), eases: L("game.sky_eases_drizzle"), wait: L("ui.you_wait_one_minute_listening_to_the_drizzle_2708") },
        rain: { name: L("ui.sky_rain"), opens: L("game.sky_opens_rain"), turns: L("game.sky_turns_rain"), wait: L("ui.sky_wait_rain") },
    };
    function localApproach(q) { const z = norm(q); if (R("game.rule_86_0").test(z))
        return "hostility"; if (R("game.rule_86_1").test(z))
        return "pressure"; if (R("game.rule_86_2").test(z))
        return "discretion"; if (R("game.rule_86_3").test(z))
        return "recognition"; if (R("game.rule_86_4").test(z))
        return "empathy"; if (R("game.rule_86_5").test(z))
        return "precision"; if (R("game.rule_86_6").test(z))
        return "respect"; return "neutral"; }
    function asksInfo(q) { return R("game.rule_87_0").test(norm(q)); }
    function localIds(x, q, claims) { const z = norm(q); if (!asksInfo(q))
        return []; const names = NPCS.filter(n => n !== x && norm(nm(n)).split(' ').some(t => t.length > 3 && new RegExp('\\b' + t + '\\b').test(z))); const self = R("game.rule_88_0").test(z) && !names.length; const saw = R("game.rule_88_1").test(z); let cs = claims.filter(c => names.length ? names.includes(c.subject) && c.kind === 'saw' : self ? c.kind === 'self' : saw ? c.kind === 'saw' : false); const ts = timesIn(q); if (ts.length)
        cs = cs.filter(c => ts.some(t => t >= E.bLabel(c.t0) && t < E.hhmm(E.blockTime(c.t1) + 5))); return cs.slice(0, 3).map(c => c.id); }
    // Clock times the player writes in words, as minutes past nine: the case happens between 21:05 and 21:40.
    const MINUTE_WORDS = language === "en" ? { five: 5, ten: 10, fifteen: 15, 'a quarter': 15, quarter: 15, twenty: 20, 'twenty five': 25, thirty: 30, half: 30, 'thirty five': 35, forty: 40 } : { cinco: 5, dez: 10, quinze: 15, vinte: 20, 'vinte e cinco': 25, trinta: 30, meia: 30, 'trinta e cinco': 35, quarenta: 40 };
    const MINUTES = Object.keys(MINUTE_WORDS).sort((a, b) => b.length - a.length).join('|');
    const TIME_WORDS = language === "en" ? new RegExp(`\\b(?:(${MINUTES}) past nine|nine (${MINUTES}))\\b`, 'g') : new RegExp(`\\b(?:nove|vinte e uma)(?: horas)? e (${MINUTES})\\b`, 'g');
    /** The times named in a question, as HH:MM. Nine o'clock is 21h: nothing happens in the morning. */
    function timesIn(q) {
        const digits = [...String(q).matchAll(/\b(\d{1,2})\s*[:h]\s*(\d{2})\b/g)].map(m => `${+m[1] === 9 ? 21 : m[1].padStart(2, '0')}:${m[2]}`);
        const words = [...norm(q).matchAll(TIME_WORDS)].map(m => '21:' + String(MINUTE_WORDS[m[1] || m[2]]).padStart(2, '0'));
        return [...digits, ...words];
    }
    /** Whether a question asks for testimony: 'required', 'allowed' (the model decides) or 'none'. */
    function testimonyFor(x, q) {
        const z = norm(q);
        if (R("game.rule_fact_required").test(z))
            return 'required';
        return R("game.rule_fact_allowed").test(z) || timesIn(q).length || namedTargets(q, x).length ? 'allowed' : 'none';
    }
    /** The statements that answer a question. The engine has the last word: none when no fact was
     *  asked for, and its own choice when one was asked for and the model gave none. */
    function testimonyIds(x, q, claims, proposed) {
        const need = testimonyFor(x, q), ids = (Array.isArray(proposed) ? proposed : []).filter(id => claims.some(c => c.id === id));
        if (need !== 'required')
            return need === 'none' ? [] : ids;
        // "Where were you?" is answered with the person's own whereabouts, not only with who they saw.
        const own = localIds(x, q, claims), kind = id => claims.find(c => c.id === id).kind;
        return own.length && !own.some(id => ids.some(i => kind(i) === kind(id))) ? [...own, ...ids].slice(0, 3) : ids;
    }
    const REACTION_VOCAB = {
        [L("game.presence_and_observation_764")]: [L("game.saw_765"), L("game.seen_766"), L("game.observed_767"), L("game.spotted_768"), L("game.witnessed_788"), L("game.testified_789"), L("game.lurking_790")],
        [L("game.crime_and_guilt_792")]: [L("game.killed_793"), L("game.kill_794"), L("game.killing_795"), L("game.murder_796"), L("game.guilt_797"), L("game.stole_800"), L("game.lied_801"), L("game.lie_802"), L("game.confess_804"), L("game.confession_805"), L("game.hid_813"), L("game.hidden_814"), L("game.concealed_815"), L("game.body_816"), L("game.corpse_817"), L("game.blood_818"), L("game.knife_819"), L("game.weapon_820"), L("game.escaped_825"), L("game.fled_826"), L("game.responsible_for_827"), L("game.it_was_him_828"), L("game.it_was_her_829"), L("game.killer_reaction")],
        [L("game.clothes_footwear_and_traces_830")]: [L("game.footprint_831"), L("game.fiber_832"), L("game.trace_833"), L("game.boot_843"), L("game.boots_844"), L("game.shoe_845"), L("game.shoes_846"), L("game.sneakers_847"), L("game.flip_flop_848"), L("game.footwear_849"), L("game.red_850"), L("game.scarlet_851"), L("game.blue_852"), L("game.navy_853"), L("game.gray_854"), L("game.brown_855"), L("game.green_856"), L("game.olive_857")],
        [L("game.odors_864")]: [L("game.tobacco_868"), L("game.smoke_869"), L("game.yerba_870"), L("game.chemical_871"), L("game.chemistry_872"), L("game.fish_873"), L("game.mud_874")],
        [L("game.locations_875")]: [L("game.scene_876"), L("game.monument_877"), L("game.fountain_878"), L("game.statue_879"), L("game.theater_880"), 'theatro', L("game.pharmacy_882"), L("game.bin_883"), L("game.bins_884"), L("game.north_bench_885"), L("game.canal_887"), L("game.public_market_888"), L("game.steps_889"), L("game.shop_window_890"), L("game.library_891")],
        [L("game.time_900")]: [L("game.fifteen_911"), L("game.twenty_912"), L("game.thirty_913"), L("game.forty_914"), L("game.fifty_915")],
        [L("game.system_916")]: ['prompt', 'json', L("game.language_model_919")]
    };
    const REACTION_BANNED = Object.values(REACTION_VOCAB).flat();
    const REACTION_RE = new RegExp('\\b(?:' + REACTION_BANNED.map(w => norm(w) + (w.endsWith('*') ? '\\w*' : '')).join('|') + ')\\b');
    // Words about the model itself discard the whole reply, not only their sentence.
    const SYSTEM_RE = new RegExp('\\b(?:' + REACTION_VOCAB[L("game.system_916")].map(norm).join('|') + ')\\b');
    const REACTION_OK = R("game.rule_104_0");
    // Lu discusses method, not facts: she may mention evidence, observations and timing in general terms.
    const LU_METHOD_OK = R("game.rule_lu_method");
    const REACTION_AVOID = Object.entries(REACTION_VOCAB).map(([k, ws]) => k + ': ' + ws.map(w => w.replace('*', '…')).join(', ')).join('; ');
    const REACTION_META = R("game.rule_106_0");
    const nameTokens = list => list.flatMap(n => norm(n).split(' ')).filter(n => n.length > 2 && !['seu', 'dona', 'mate', 'do'].includes(n));
    // Why the last model utterance was discarded, so the interface can tell the player.
    let lastRejection = '';
    /** Why a piece of a model utterance cannot be shown, or '' when it can. */
    function reactionFault(t, x, scenario) {
        const z = norm(t);
        if (!z || /[{}<>\[\]\d]/.test(t))
            return L("game.ai_reject_format");
        const hit = (x === 'lu' ? z.replace(LU_METHOD_OK, ' ') : z).replace(REACTION_OK, ' ').match(REACTION_RE);
        if (hit)
            return L("game.ai_reject_word") + hit[0] + '"';
        if (nameTokens([...NPCS.map(n => nm(n)), 'Lu', 'Cláudio', 'Christopher', scenario?.victim || '']).some(n => new RegExp('\\b' + n + '\\b').test(z)))
            return L("game.ai_reject_name");
        return '';
    }
    /** The part of a model utterance that can be shown, or null. A sentence that states a possible
     *  fact of the case is cut and the rest is kept; only the engine states facts. */
    function safeReaction(raw, x, scenario) {
        const reject = why => { lastRejection = why; return null; };
        if (typeof raw !== 'string')
            return reject(L("game.ai_reject_format"));
        const t = raw.replace(/\s+/g, ' ').trim();
        if (t.length < 2)
            return reject(L("game.ai_reject_format"));
        if (REACTION_META.test(norm(t)) || SYSTEM_RE.test(norm(t)))
            return reject(L("game.ai_reject_meta"));
        const fault = reactionFault(t, x, scenario);
        if (!fault && t.length <= 280)
            return t;
        let kept = '';
        for (const s of t.match(/[^.!?…]+[.!?…]*["”'’)]*\s*/g) || [])
            if (!reactionFault(s, x, scenario) && (kept + s).trim().length <= 280)
                kept += s;
        kept = kept.trim();
        // What followed a cut sentence no longer has anything to contrast with or add to.
        if (!t.startsWith(kept))
            kept = cap(kept.replace(R("game.rule_leading_conjunction"), ''));
        // A leftover such as "Well..." does not answer anyone.
        return norm(kept).split(' ').length >= 4 ? kept : reject(fault || L("game.ai_reject_format"));
    }
    /** The speech without an opening interjection ("Bah, ...") that the last two replies already used. */
    function freshOpening(speech, memory) {
        const m = speech.match(R("game.rule_opener"));
        if (!m || !memory.slice(-2).some(r => new RegExp('\\b' + norm(m[1]) + '\\b').test(norm(r.reply))))
            return speech;
        const rest = speech.slice(m[0].length);
        return rest.length > 1 ? cap(rest) : speech;
    }
    /** The JSON object in a model reply, whatever the model wrote around it. */
    function replyJSON(raw) { const s = String(raw); return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); }
    function parseSocial(raw, x, claims, scenario) { let z; try {
        z = replyJSON(raw);
    }
    catch {
        return null;
    } if (!z || typeof z !== 'object' || Array.isArray(z) || Object.keys(z).some(k => !["speech", 'ids', "approach", "tactic", "target"].includes(k)) || !APPROACHES.includes(z.approach) || !Array.isArray(z.ids) || z.ids.length > 3 || new Set(z.ids).size !== z.ids.length || z.ids.some(id => typeof id !== 'string' || !claims.some(c => c.id === id)))
        return null; const speech = safeReaction(z.speech, x, scenario);
        // An unusable tactic (unknown, or a deflection without a valid target) is dropped instead of
        // discarding the whole reply: the strategy engine then picks the tactic locally.
        const tacticOk = TACTICS.includes(z.tactic) && (z.tactic !== "deflect" || (NPCS.includes(z.target) && z.target !== x));
        return speech ? { speech, ids: z.ids, approach: z.approach, ...(tacticOk ? { tactic: z.tactic, target: z.tactic === "deflect" ? z.target : null } : {}) } : null; }
    function canonicalDeposition(c, x) { return cap(sentence(c, x, 0)) + '.'; }
    // Small talk, outside the case: the first subject that matches a question answers it.
    const TOPICS = { thanks: R("game.topic_thanks"), love: R("game.topic_love"), ghost: R("game.topic_ghost"), dog: R("game.topic_dog"), football: R("game.topic_football"), food: R("game.topic_food"), dark: R("game.topic_dark"),
        weather: R("game.topic_weather"), night: R("game.topic_night"), life: R("game.topic_life"), square: R("game.topic_square"), victim: R("game.topic_victim"), how: R("game.topic_how") };
    const TOPIC_QUESTIONS = { how: L("game.ask_how"), night: L("game.ask_night"), life: L("game.ask_life"), square: L("game.ask_square"), weather: L("game.ask_weather"), food: L("game.ask_food"), dog: L("game.ask_dog"), ghost: L("game.ask_ghost"), love: L("game.ask_love"), dark: L("game.ask_dark"), football: L("game.ask_football") };
    /** The trust each part of somebody's own story asks for. */
    const LIFE_TRUST = [0, 0, 55, 65];
    function topicOf(x, q, victim) {
        const z = norm(q), names = norm(victim).split(' ').filter(t => t.length > 2 && !['dona', 'seu'].includes(t));
        if (names.some(t => new RegExp('\\b' + t + '\\b').test(z)))
            return 'victim';
        return namedTargets(q, x)[0] || Object.keys(TOPICS).find(t => TOPICS[t].test(z)) || null;
    }
    class SocialEngine {
        constructor() { this.states = Object.fromEntries(NPCS.map(x => [x, { trust: 48, cooperation: 45, fear: 15, irritation: 10, positive: 0, seen: [], memory: [] }])); }
        context(x) { const s = this.states[x]; return { trust: s.trust, cooperation: s.cooperation, fear: s.fear, irritation: s.irritation, memory: s.memory.slice(-5).map(m => ({ question: m.q, answer: m.reply })) }; }
        remember(x, q, reply) { const s = this.states[x]; s.memory.push({ q: String(q).slice(0, 300), reply: String(reply).slice(0, 650) }); if (s.memory.length > 14)
            s.memory.shift(); }
        apply(x, q, approach, lit, rapport = 1) { const s = this.states[x], k = norm(q), up = n => Math.round(n * rapport), down = n => Math.round(n * (rapport < 1 ? 1.5 : 1)); s.fear = clamp(15 + (4 - lit) * 17); if (!k || s.seen.includes(k))
            return false; s.seen.push(k); if (s.seen.length > 60)
            s.seen.shift(); const local = localApproach(q); if (["hostility", "pressure"].includes(local))
            approach = local; const likes = SOCIAL_PREF[x].includes(approach); if (approach === "hostility") {
            s.trust = clamp(s.trust - down(12));
            s.cooperation = clamp(s.cooperation - down(10));
            s.irritation = clamp(s.irritation + down(15));
        }
        else if (approach === "pressure") {
            s.trust = clamp(s.trust - down(7));
            s.cooperation = clamp(s.cooperation - down(5));
            s.irritation = clamp(s.irritation + down(9));
        }
        else if (likes) {
            s.trust = clamp(s.trust + up(12));
            s.cooperation = clamp(s.cooperation + up(13));
            s.irritation = clamp(s.irritation - 7);
            s.positive++;
        }
        else if (approach !== "neutral") {
            s.trust = clamp(s.trust + up(4));
            s.cooperation = clamp(s.cooperation + up(5));
            s.irritation = clamp(s.irritation - 2);
        } return likes; }
        ready(x) { const s = this.states[x]; return s.positive >= 2 && s.trust >= 70 && s.cooperation >= 65 && s.irritation < 45; }
        mood(x) { const s = this.states[x]; return s.irritation >= 35 ? L("game.seems_irritated_979") : s.trust >= 70 ? L("game.seems_more_comfortable_with_you_980") : s.positive ? L("game.the_conversation_seems_to_be_going_better_981") : ''; }
    }
    const TACTICS = ["cooperate", "reassure", "reserve", "deflect", "challenge"];
    function temperament(x, role, rng) { const base = ['guri', 'bento'].includes(x) ? 24 : 32, draw = () => base + rng.int(0, 12); const first = draw(), second = draw(); const deflectAt = role === "killer" ? Math.min(first, second) : first; return { deflectAt, reserveAt: 16 + rng.int(0, 10), guarded: rng.chance(role === "informant" ? 0.6 : 0.3) }; }
    const TACTIC_LABEL = { cooperate: L("game.cooperate_992"), reassure: L("game.reduce_tension_993"), reserve: L("game.be_cautious_994"), deflect: L("game.shift_the_focus_995"), challenge: L("game.challenge_the_approach_996") };
    const RELATIONS = ["bond", "tension", "neutral"];
    const PRIVATE_GOALS = { killer: L("game.avoid_being_discovered_maintain_only_the_authorized_al_1000"), informant: L("game.protect_your_privacy_and_negotiate_cooperation_do_not__1001"), neutral: L("game.avoid_trouble_and_cooperate_according_to_your_personal_1002") };
    const OPINION_WORDS = R("game.rule_147_0");
    // "Mate" alone is the drink, not Guri do Mate.
    function namedTargets(q, x) { const z = norm(q); return NPCS.filter(n => n !== x && norm(nm(n)).split(' ').some(t => t.length > 3 && t !== 'mate' && new RegExp('\\b' + t + '\\b').test(z))); }
    class StrategyEngine {
        constructor(w) { const tr = E.RNG((w.seed ^ 0x6a09e667) >>> 0); this.actors = Object.fromEntries(NPCS.map(x => [x, { ...temperament(x, w.role[x], tr), goal: PRIVATE_GOALS[w.role[x]], pressure: 0, attention: 0, tactic: "cooperate", target: null, relations: Object.fromEntries(NPCS.filter(n => n !== x).map(n => [n, 40])), suspicions: Object.fromEntries(NPCS.filter(n => n !== x).map(n => [n, 10])), known: new Set(w.testimony[x].saw.map(c => c.subject).filter(n => n !== x)), events: [], turns: new Set(), plans: 0 }])); this.lastTick = -1; this.pairTicks = {}; this.own = Object.fromEntries(NPCS.map(x => [x, [...w.testimony[x].self, ...w.testimony[x].saw].map(c => ({ kind: c.kind, speaker: c.speaker, subject: c.subject, node: c.node, t0: c.t0, t1: c.t1, k: c.k }))])); }
        event(x, kind, detail = '', n = null) { const s = this.actors[x]; if (!s)
            return; if (n && n !== x && NPCS.includes(n))
            s.known.add(n); s.events.push({ type: kind, detail: String(detail).slice(0, 160) }); if (s.events.length > 10)
            s.events.shift(); const delta = { question: 2, interrogation: 8, pressure: 13, contradiction: 20, blackout: 7, accusation: 12, observation: 4, conversation: -2 }[kind] || 0; s.pressure = clamp(s.pressure + delta); if (["question", "interrogation", "pressure", "contradiction", "observation"].includes(kind))
            s.attention = clamp(s.attention + Math.max(1, delta)); }
        hear(x, c) { const s = this.actors[x]; if (!s || !c || c.k !== 'claim' || !NPCS.includes(c.speaker))
            return; if (c.speaker !== x)
            s.known.add(c.speaker); if (c.subject !== x && NPCS.includes(c.subject))
            s.known.add(c.subject); if (c.speaker !== x && this.own[x].some(k => E.contradicts(k, c))) {
            s.suspicions[c.speaker] = clamp(s.suspicions[c.speaker] + 18);
            s.relations[c.speaker] = clamp(s.relations[c.speaker] - 8);
        } this.event(x, "statement", L("game.i_heard_a_statement_from_1015") + nm(c.speaker), c.speaker); }
        context(x, q = '') { const s = this.actors[x]; const targets = [...new Set([...s.known, ...namedTargets(q, x)])].filter(n => NPCS.includes(n) && n !== x); return { goal: s.goal, pressure: s.pressure, attention: s.attention, lastTactic: s.tactic, events: s.events.slice(-5), targets: targets.map(n => ({ id: n, name: nm(n), affinity: s.relations[n], suspicion: s.suspicions[n] })), tactics: TACTICS.slice() }; }
        fallback(x, q, lit) { const s = this.actors[x], ctx = this.context(x, q), target = ctx.targets.slice().sort((a, b) => b.suspicion - a.suspicion || a.affinity - b.affinity)[0]?.id || null; const hostile = ["pressure", "hostility"].includes(localApproach(q)); const high = s.pressure >= s.deflectAt || hostile; let tactic = "cooperate"; if (high) {
            const suspicious = target && s.suspicions[target] >= 26;
            const deflect = target && (suspicious || s.pressure >= s.deflectAt);
            tactic = deflect ? "deflect" : s.pressure >= 55 ? "reserve" : "challenge";
        }
        else if (lit < 3)
            tactic = "reassure";
        else if (s.guarded && s.pressure >= s.reserveAt)
            tactic = "reserve"; return { tactic: tactic, target: tactic === "deflect" ? target : null }; }
        commit(x, q, proposal, lit) { const s = this.actors[x], fb = this.fallback(x, q, lit), ctx = this.context(x, q), valid = proposal && TACTICS.includes(proposal.tactic) && ((proposal.tactic === "deflect" && ctx.targets.some(a => a.id === proposal.target)) || (proposal.tactic !== "deflect" && proposal.target == null)); const p = valid ? { tactic: proposal.tactic, target: proposal.target ?? null } : fb; const key = norm(q); if (key && s.turns.has(key))
            return { tactic: s.tactic, target: s.target, fresh: false }; if (key)
            s.turns.add(key); if (s.turns.size > 80)
            s.turns.delete(s.turns.values().next().value); s.tactic = p.tactic; s.target = p.target; s.plans++; if (p.target)
            s.known.add(p.target); return { ...p, fresh: true }; }
        exchange(pair, relation, claim) { const [a, b] = pair; if (!this.actors[a] || !this.actors[b] || a === b)
            return; const d = relation === "bond" ? 9 : relation === "tension" ? -10 : 1; for (const [x, y] of [[a, b], [b, a]]) {
            const s = this.actors[x];
            s.relations[y] = clamp(s.relations[y] + d);
            s.suspicions[y] = clamp(s.suspicions[y] + (d < 0 ? 5 : d > 1 ? -3 : 0));
            this.event(x, "conversation", L("game.conversation_with_1031") + nm(y), y);
        } if (claim && pair.includes(claim.speaker))
            this.hear(pair.find(x => x !== claim.speaker), claim); }
        tick(min, ent, lit, refusing) { const slot = Math.floor(min / 5); if (slot <= this.lastTick)
            return; this.lastTick = slot; for (const x of NPCS) {
            const s = this.actors[x];
            if (refusing[x])
                continue;
            if (slot) {
                s.pressure = clamp(s.pressure - 2);
                const p = this.fallback(x, '', lit);
                s.tactic = p.tactic;
                s.target = p.target;
            }
        } if (!slot)
            return; for (let i = 0; i < NPCS.length; i++)
            for (let j = i + 1; j < NPCS.length; j++) {
                const a = NPCS[i], b = NPCS[j], key = a + ':' + b;
                if (refusing[a] || refusing[b] || !ent[a] || !ent[b] || Math.max(Math.abs(ent[a].x - ent[b].x), Math.abs(ent[a].y - ent[b].y)) > 4 || slot - (this.pairTicks[key] ?? -99) < 2)
                    continue;
                this.pairTicks[key] = slot;
                const sa = this.actors[a], sb = this.actors[b];
                const tense = sa.relations[b] < 35 || sb.relations[a] < 35 || sa.pressure + sb.pressure > 90 || ['fiscal:guri', 'fiscal:leitor'].includes(key);
                this.exchange([a, b], tense ? "tension" : "bond", null);
            } }
        opinion(x, n) { const s = this.actors[x]; if (!NPCS.includes(n) || x === n)
            return ''; const known = s.known.has(n); if (!known)
            return `${L("game.about_1039")}${nm(n)}${as(n, L("game.i_don_t_know_them_well_enough_to_form_an_opinion_1040"))}`; const a = s.relations[n], u = s.suspicions[n]; const view = u >= 26 ? as(n, L("game.i_have_reservations_i_d_like_to_understand_what_they_s_1041")) : a >= 48 ? L("game.conversation_is_usually_easy_1042") : a <= 30 ? L("game.we_don_t_get_along_very_well_1043") : L("game.i_don_t_quite_know_what_to_think_yet_1044"); return `${nm(n)}: ${view}${L("game.it_s_just_my_impression_not_proof_1047")}`; }
    }
    function tacticReaction(x, p) { const table = { bento: { reassure: L("game.son_let_s_take_it_easy_1048"), reserve: L("game.i_d_rather_speak_only_about_what_i_m_certain_of_1049"), challenge: L("game.let_s_not_jump_to_conclusions_1050") }, fiscal: { reassure: L("game.let_s_stay_objective_1051"), reserve: L("game.don_t_extrapolate_beyond_the_information_given_1052"), challenge: L("game.your_interpretation_requires_justification_1053") }, tereza: { reassure: L("game.my_dear_there_s_no_need_to_rush_1054"), reserve: L("game.dear_be_careful_with_conclusions_1055"), challenge: L("game.my_dear_aren_t_you_getting_ahead_of_yourself_1056") }, guri: { reassure: L("game.relax_boss_crisis_management_is_my_specialty_1057"), reserve: L("game.my_methodology_requires_caution_okay_1058"), challenge: L("game.that_s_a_very_basic_interpretation_1059") }, leitor: { reassure: L("game.bah_let_s_balance_one_account_at_a_time_1060"), reserve: L("game.i_d_rather_not_take_any_more_losses_1061"), challenge: L("game.that_account_hasn_t_balanced_yet_1062") } }; return table[x]?.[p.tactic] || ''; }
    const AMBIENT_TOPICS = { bento: L("game.routines_discretion_and_cold_weather_1064"), fiscal: L("game.order_precision_and_public_services_1065"), tereza: L("game.memories_and_caring_for_people_1066"), guri: L("game.business_prestige_and_self_confidence_1067"), leitor: L("game.economy_automation_and_football_1068") };
    const AMBIENT_LOCAL = { bento: [L("game.son_best_not_to_look_for_trouble_1069"), L("game.a_little_calm_never_hurt_anyone_1070")], fiscal: [L("game.the_lack_of_planning_is_evident_1071"), L("game.one_must_distinguish_opinion_from_information_1072")], tereza: [L("game.my_dear_a_good_conversation_is_worth_a_lot_1073"), L("game.some_things_only_time_can_teach_1074")], guri: [L("game.that_s_a_strategic_opportunity_dude_1075"), L("game.i_d_solve_it_with_my_exclusive_method_1076")], leitor: [L("game.always_the_same_balance_sheet_losses_1077"), L("game.bah_even_hope_is_on_clearance_1078")] };
    // Lu with each regular: small talk in lines split by " | ", never about the case.
    const LU_TALK = {
        bento: [L("game.lu_talk_bento_1"), L("game.lu_talk_bento_2"), L("game.lu_talk_bento_3")],
        fiscal: [L("game.lu_talk_fiscal_1"), L("game.lu_talk_fiscal_2"), L("game.lu_talk_fiscal_3")],
        tereza: [L("game.lu_talk_tereza_1"), L("game.lu_talk_tereza_2"), L("game.lu_talk_tereza_3")],
        guri: [L("game.lu_talk_guri_1"), L("game.lu_talk_guri_2"), L("game.lu_talk_guri_3")],
        leitor: [L("game.lu_talk_leitor_1"), L("game.lu_talk_leitor_2"), L("game.lu_talk_leitor_3")],
    };
    // What the regulars and Lu say about the weather they are in, and about the birds by the playground.
    const PASSING = [...SKIES, 'birds'], each = make => Object.fromEntries(PASSING.map(k => [k, make(k)]));
    const LU_PASSING = Object.fromEntries(NPCS.map(x => [x, each(k => L(`game.lu_talk_${x}_${k}`))]));
    const GREET_PASSING = Object.fromEntries(NPCS.map(x => [x, each(k => L(`game.greet_${x}_${k}`))]));
    const LU_SAYS = { ...each(k => L(`game.lu_says_${k}`)), ghost: L("game.lu_says_ghost"), alone: L("game.lu_says_alone") };
    // What she has read or dreamt since they last spoke. It opens a conversation, before the case.
    const LU_WORRIES = Array.from({ length: 16 }, (_, i) => L(`game.lu_worry_${i + 1}`));
    const LU_PIVOTS = [1, 2, 3, 4].map(i => L(`game.lu_pivot_${i}`));
    // Those who stroll through the painted square outside the cases, by their names there (bank.gd), and
    // the window of the hotel. ALSO: the same person as the guest of a case, who is not in two places.
    const HAUNTS = ['Atriz', 'Dama da Vela', 'window'];
    const WANDERERS = ['Ramiro Milonga', 'Perna de Pau', 'Gaudério', 'Herdeiro', 'Doceira', 'Vigia', ...Object.values(VISITORS), ...HAUNTS];
    const ALSO = { 'Ramiro Milonga': 'ramiro', 'Gaudério': 'gauderio', Herdeiro: 'herdeiro', Doceira: 'doceira', Vigia: 'vigia', 'Seu Menéndez': 'menendez', 'Dr. Flávio': 'flavio' };
    const GHOST_SAYS = Object.fromEntries(Object.keys(GHOSTS).map(x => [x, [0, 1, 2, 3].map(i => L(`game.ghost_${x}_${i}`))]));
    // Shiny cowbirds (Molothrus bonariensis) come at dusk in their hundreds to the trees by the playground. A cell of the map.
    const ROOST = { x: 32, y: 16 };
    // The bench by the fountain where a man always sits, and what he says for each next move.
    const BENCH = { x: 14, y: 16 };
    const BENCH_SAYS = Object.fromEntries(['confront', 'scene', 'sniff_scene', 'people', 'person', 'sniff', 'board', 'about', 'energy', 'rest']
        .map(k => [k, [0, 1, 2].map(i => L(`game.bench_${k}_${i}`))]));
    /** What two regulars say to each other when nothing of the case comes up. */
    const chatOf = (pair, n) => PAIR_TALK[pair.join(':')] || pair.map((x, i) => AMBIENT_LOCAL[x][(n + i) % 2]);
    const SIGHTS = { cross: L("game.sight_birds"), window: L("game.sight_window"), burst: L("game.birds_burst") };
    const PAIR_TALK = {
        'bento:fiscal': [L("game.son_nobody_likes_being_told_off_1080"), L("game.a_well_founded_warning_is_not_a_scolding_1081")],
        'bento:tereza': [L("game.we_need_to_preserve_a_little_peace_and_quiet_1083"), L("game.my_dear_too_much_quiet_can_become_loneliness_1084")],
        'bento:guri': [L("game.son_don_t_promise_what_you_can_t_deliver_1086"), L("game.that_s_just_an_optimistic_projection_of_results_1087")],
        'bento:leitor': [L("game.honest_work_demands_enough_of_us_already_1089"), L("game.and_they_still_manage_to_cut_our_jobs_1090")],
        'fiscal:tereza': [L("game.there_must_be_rules_for_things_to_work_1092"), L("game.my_dear_we_also_need_to_know_how_to_listen_1093")],
        'fiscal:guri': [L("game.your_projection_lacks_justification_1095"), L("game.you_just_haven_t_understood_the_premium_methodology_1096")],
        'fiscal:leitor': [L("game.without_revenue_there_are_no_decent_services_1098"), L("game.with_revenue_i_haven_t_seen_much_either_1099")],
        'tereza:guri': [L("game.my_dear_don_t_be_so_impressed_with_yourself_1101"), L("game.but_self_esteem_is_a_high_performance_asset_1102")],
        'tereza:leitor': [L("game.dear_ease_up_on_the_pessimism_1104"), L("game.only_when_my_team_gives_me_something_to_celebrate_1105")],
        'guri:leitor': [L("game.my_method_will_revolutionize_the_market_dude_1107"), L("game.heard_that_before_result_unemployment_1108")]
    };
    function publicSnapshot(c) { const out = { n: c.n, k: c.k }; for (const k of ['speaker', 'subject', 'kind', 'node', 't0', 't1', 'x', 'shoe', 'color', 'smell', "contact", 'name', 'text'])
        if (c[k] !== undefined)
            out[k] = c[k]; return out; }
    function publicLabel(c) { switch (c.k) {
        case 'claim': return `${nm(c.speaker)} ${c.kind === 'self' ? L("game.claims_to_have_been_1126") : L("game.claims_to_have_seen_1127") + nm(c.subject)} ${NODES[c.node].locationPhrase} (${E.spanShort(c.t0, c.t1)})`;
        case 'vis': return `${nm(c.x)}: ${c.shoe}${L("game.clothing_1134")}${c.color}`;
        case 'peg': return `${L("game.footprint_1137")}${c.shoe}`;
        case 'frg': return `${L("game.fiber_1140")}${c.color}`;
        case 'odr': return `${L("game.odor_at_the_scene_1143")}${c.smell}`;
        case 'snf': return `${L("game.christopher_and_1146")}${nm(c.x)}${L("game.odor_1147")}${c.smell}; ${c.contact ? L("game.reacted_1149") : L("game.did_not_react_1150")}`;
        case 'obj': return c.name;
        case "note": return c.text;
        default: return L("game.note_1154");
    } }
    function luPlans(cards) {
        const out = [], add = (text, refs = [], target = null) => out.push({ id: 'p' + out.length, text, refs, target });
        const cs = cards.filter(c => c.k === 'claim');
        for (let i = 0; i < cs.length; i++)
            for (let j = i + 1; j < cs.length; j++) {
                const a = cs[i], b = cs[j];
                if (a.speaker !== b.speaker && E.contradicts(a, b)) {
                    add(`${L("game.statements_1157")}${a.n}${L("game.and_1158")}${b.n}${L("game.are_incompatible_confirm_the_sequence_with_1159")}${nm(a.speaker)}${L("game.and_1160")}${nm(b.speaker)}${L("game.we_don_t_yet_know_which_is_wrong_1161")}`, [a.n, b.n], a.speaker);
                }
            }
        for (const e of cards.filter(c => ['peg', 'frg', 'odr', 'snf'].includes(c.k))) {
            for (const v of cards.filter(c => c.k === 'vis' || c.k === 'snf')) {
                let match = e.k === 'peg' && v.k === 'vis' && v.shoe === e.shoe || e.k === 'frg' && v.k === 'vis' && v.color === e.color || e.k === 'odr' && v.k === 'snf' && v.smell === e.smell;
                if (match)
                    add(`${L("game.note_1174")}${e.n}${L("game.is_compatible_with_1175")}${v.n}${L("game.from_1176")}${nm(v.x)}${L("game.it_s_a_hypothesis_to_test_not_proof_of_guilt_look_for__1177")}`, [e.n, v.n], v.x);
            }
            if (e.k === 'snf' && e.contact)
                add(`${L("game.christopher_s_reaction_in_1179")}${e.n}${L("game.suggests_contact_with_the_scene_not_necessarily_involv_1180")}${nm(e.x)}${as(e.x, L("game.about_their_movements_1181"))}`, [e.n], e.x);
        }
        for (const c of cs)
            add(`${L("game.it_s_worth_checking_statement_1182")}${c.n}${L("game.find_someone_else_who_can_confirm_or_contradict_the_mo_1183")}${nm(c.subject)}.`, [c.n], c.subject);
        add(L("game.separate_what_was_observed_from_what_was_inferred_coll_1185"));
        return [...out.slice(0, 24), out[out.length - 1]].filter((p, i, a) => a.findIndex(q => q.id === p.id) === i);
    }
    /** What an action takes, written the same way everywhere. */
    // What everything costs: charged by pay() and shown by price(), so that both always agree.
    // The verified routes keep a stricter clock for questions (questionTime).
    const COSTS = {
        question: { min: 2, en: 3 }, about: { min: 1, en: 1 }, opinion: { min: 1 }, victim: { min: 1 }, topic: { min: 1 },
        free: { min: 2 }, fiber: { min: 1 }, challenge: { min: 2, en: 2 }, insist: { min: 2, en: 6 }, trade: { min: 1 },
        ghost: { min: 1, san: 6 }, think: { min: 1 }, mind: { min: 3 }, listen: { min: 1 }, examine: { min: 2 }, grope: { min: 1 }, dark: { min: 2, san: 2 }, sniff: { min: 2, en: 2 }, statue: { min: 2 },
        wait: { min: 1 }, monster: { min: 0.5 }, cigarette: { min: 2 }, board: { min: 1, en: 10, san: 5 }, confront: { min: 3, en: 4, san: 3 },
    };
    const REFUSAL = { bento: L("game.son_after_that_accusation_i_ve_got_nothing_else_to_say_1350"), fiscal: L("game.we_re_done_i_will_provide_you_with_no_further_informat_1351"), tereza: L("game.my_dear_after_that_i_d_rather_stay_quiet_1352"), guri: L("game.my_advisers_recommend_silence_i_won_t_cooperate_anymor_1353"), leitor: L("game.i_ve_already_paid_dearly_for_something_i_didn_t_do_lea_1354") };
    // Conversations being overheard; not part of a saved game.
    const LISTENING = new WeakSet();
    /** A name with its article: "o Fiscal", or after "de": "do Fiscal". English only takes the name. */
    const THE = { bento: L("game.the_bento"), fiscal: L("game.the_fiscal"), tereza: L("game.the_tereza"), guri: L("game.the_guri"), leitor: L("game.the_leitor") };
    const named = x => ({ who: THE[x], of: language === 'en' ? THE[x] : 'd' + THE[x] });
    const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k]);
    /** Whom Lu suspects. She reads only the diary, and `bias` (how each person strikes her) weighs
     *  as much as a clue, so she can be wrong. Never pass her anything from the solution. */
    function luHunch(cards, bias, cleared = {}) {
        const claims = cards.filter(c => c.k === 'claim');
        const of = x => {
            const v = cards.find(c => c.k === 'vis' && c.x === x), d = cards.find(c => c.k === 'snf' && c.x === x), found = [];
            if (claims.some(a => a.speaker === x && a.subject === x && claims.some(b => b.speaker !== x && E.contradicts(a, b))))
                found.push([3, L("game.lu_reason_clash")]);
            else if (claims.some(a => a.speaker === x && claims.some(b => b.speaker !== x && E.contradicts(a, b))))
                found.push([1.5, L("game.lu_reason_word")]);
            if (v && cards.some(c => c.k === 'peg' && c.shoe === v.shoe))
                found.push([2, L("game.lu_reason_shoe")]);
            if (v && cards.some(c => c.k === 'frg' && c.color === v.color))
                found.push([2, L("game.lu_reason_fiber")]);
            if (d && cards.some(c => c.k === 'odr' && c.smell === d.smell))
                found.push([2, L("game.lu_reason_smell")]);
            if (d && d.contact)
                found.push([2, L("game.lu_reason_dog")]);
            found.sort((a, b) => b[0] - a[0]);
            return { x, score: bias[x] + found.reduce((t, f) => t + f[0], 0), why: found[0]?.[1] || null };
        };
        if (!claims.length)
            return null;
        return NPCS.filter(x => !cleared[x]).map(of).sort((a, b) => b.score - a.score)[0] || null;
    }
    function parseLu(raw, plans, scenario) { let z; try {
        z = replyJSON(raw);
    }
    catch {
        return null;
    } if (!z || typeof z !== 'object' || Array.isArray(z) || Object.keys(z).some(k => !["speech", "plans"].includes(k)) || !Array.isArray(z.plans) || z.plans.length > 2 || new Set(z.plans).size !== z.plans.length || z.plans.some(id => !plans.some(p => p.id === id)))
        return null; const speech = safeReaction(z.speech, 'lu', scenario); return speech ? { speech, plans: z.plans } : null; }
    function parseAmbient(raw, pair, claims, scenario) { let z; try {
        z = replyJSON(raw);
    }
    catch {
        return null;
    } if (!z || typeof z !== 'object' || Array.isArray(z) || Object.keys(z).some(k => !["lines", 'id', "relationship"].includes(k)) || !Array.isArray(z.lines) || z.lines.length !== 2 || !(z.id === null || claims.some(c => c.id === z.id)))
        return null; const lines = z.lines.map((t, i) => safeReaction(t, pair[i], scenario)); return lines.every(Boolean) && (z.relationship === undefined || RELATIONS.includes(z.relationship)) ? { lines, id: z.id, relationship: z.relationship || "neutral" } : null; }
    // --- a game in progress as text. Objects used in several places (a note on the board and in the
    // diary) stay one object. Raise SAVE when the shape of the state or its rules change: older
    // saves are then refused instead of loading half broken.
    const SAVE = 1, KINDS = { social: SocialEngine, strategy: StrategyEngine };
    function pack(root) {
        const seen = new Map(), out = [];
        const put = v => {
            if (v === undefined || typeof v === 'function')
                return ['u'];
            if (typeof v === 'number' && !Number.isFinite(v))
                return ['n', String(v)];
            if (v === null || typeof v !== 'object')
                return v;
            if (seen.has(v))
                return [seen.get(v)];
            const id = out.length;
            seen.set(v, id);
            out.push(null);
            if (typeof v.state === 'function' && typeof v.shuffle === 'function')
                out[id] = ['rng', v.state()];
            else if (v instanceof Set)
                out[id] = ['set', [...v].map(put)];
            else if (Array.isArray(v))
                out[id] = ['list', v.map(put)];
            else {
                const kind = Object.keys(KINDS).find(k => v instanceof KINDS[k]) || 'map';
                out[id] = [kind, Object.entries(v).filter(([, x]) => typeof x !== 'function').map(([k, x]) => [k, put(x)])];
            }
            return [id];
        };
        put(root);
        return out;
    }
    function unpack(all) {
        const made = [];
        const get = v => !Array.isArray(v) ? v : v[0] === 'u' ? undefined : v[0] === 'n' ? Number(v[1]) : make(v[0]);
        const make = id => {
            if (id in made)
                return made[id];
            const [kind, data] = all[id];
            if (kind === 'rng')
                return made[id] = E.RNG(data);
            if (kind === 'set') {
                made[id] = new Set();
                data.forEach(v => made[id].add(get(v)));
            }
            else if (kind === 'list') {
                made[id] = [];
                data.forEach(v => made[id].push(get(v)));
            }
            else {
                made[id] = KINDS[kind] ? Object.create(KINDS[kind].prototype) : {};
                data.forEach(([k, v]) => { made[id][k] = get(v); });
            }
            return made[id];
        };
        return make(0);
    }
    class Game {
        /** The whole game in progress, or null while something is being answered or it is over. */
        save() {
            if (!this.w || this.over || this.busy)
                return null;
            const { ui, voice, skipFree, aimed, ...state } = this;
            if (this.story && this.story.step === 'done')
                return null;
            return JSON.stringify({ save: SAVE, language, state: pack(state) });
        }
        /** Throws when the text is not a save of this version and language. */
        static load(ui, text) {
            const data = JSON.parse(text);
            if (data?.save !== SAVE || data.language !== language)
                throw Error('save of another version');
            const g = Object.assign(new this(ui), unpack(data.state));
            g.items = g.items || [];
            g.oddsCollected = g.oddsCollected || {};
            g.items.forEach(i => { if (i.kind === 'odd' && i.clue == null && i.found) g.oddsCollected[i.id] = true; });
            g.guests = g.guests || {};
            g.line = g.line || {};
            aliases = g.aliases;
            if (!g.w?.scenario || !g.p || !g.ent?.lu || !Array.isArray(g.cards))
                throw Error('incomplete save');
            // Version 0.25.0 sent one of the suspects home. All five are in every crime again.
            if (g.w.away)
                throw Error('save with a suspect missing');
            if (g.ghost)
                g.ghost = null; // the guests of the square are drawn anew
            // Proximity comes from the new frame, not from the previous walk.
            if (g.visitor)
                g.visitor = null;
            if (g.isle)
                g.isle = false;
            if (g.watched)
                g.watched = false;
            if (g.seeing)
                g.seeing = false;
            if (g.socialWorld)
                g.pack();
            // Saved before the weather had its own draw.
            if (!g.weather) {
                g.setSky(g.rainOn ? 'drizzle' : 'clear');
                g.forecast = [];
            }
            return g;
        }
        // HP drain from rain and darkness. The v15 regression test turns it off to replay
        // the historical verified routes exactly.
        static hpDrain = true;
        constructor(ui) { this.ui = ui; this.voice = null; }
        start(seed, mode = 'mvp', excludeCase = null, requiredCase = null, scenario = null) {
            const opts = { mode, excludeCase, requiredCase, scenario, verify: (w, board, sol) => verifyPlayable(w, board, sol) };
            let w = E.generateValid(seed, opts);
            // A rare dry stretch on a specific advanced case must not empty the library.
            if (!w && requiredCase && E.CASES.some(c => c.id === requiredCase))
                w = E.generateValid((seed + 3000) >>> 0, opts);
            if (!w)
                throw new Error(L("game.could_not_generate_a_game_with_a_verified_route_try_an_1200"));
            return this.initWorld(w, mode);
        }
        initWorld(w, mode = w.mode) {
            this.w = w;
            this.mode = mode;
            this.busy = false;
            this.qt = {};
            this.rng = E.RNG((w.seed ^ 0x99a1) >>> 0);
            this.min = 0;
            this.over = false;
            const start = E.STARTS[w.start];
            this.p = { x: start.x, y: start.y };
            const [dx, dy] = [[-1, 0], [1, 0], [0, 1], [0, -1]].find(([dx, dy]) => E.walkable(start.x + dx, start.y + dy));
            this.dog = { x: start.x + dx, y: start.y + dy };
            this.hp = 100;
            this.hpBand = 2;
            this.san = 78;
            this.en = 64;
            this.monster = 2;
            this.cig = 7;
            this.monsterUntil = -1;
            this.emberUntil = -1;
            this.cards = [];
            this.ncard = 0;
            this.guided = null;
            this.findRolled = this.recognized = false;
            this.interview = this.previousEncounter = null;
            this.oddsCollected = {};
            this.asked = {};
            this.keyGot = {};
            this.sniffed = {};
            this.seen = {};
            this.examined = {};
            this.found = { obj: false, peg: false, frg: false, odr: false };
            this.dark = {};
            this.rainOn = false;
            this.soaked = false; // water has fallen since the game began
            this.weather = null;
            this.forecast = [];
            this.lu = { trust: 60, story: 0, lastChat: -99, suspect: null, read: 0, told: new Set(), memory: [], goal: null, rest: 4, beat: 0, with: null, lines: null, waited: 0 };
            this.board = { locked: false, suspect: null, sel: null };
            this.fled = {};
            this.fleeCount = 0;
            this.confronted = {};
            this.hinted = {};
            this.lastNode = null;
            this.stats = { boardFails: 0, wrongAccusations: 0 };
            this.dealt = {};
            this.secretGot = {};
            this.tie = Object.fromEntries(NPCS.map((x, i, all) => [x, null]));
            {
                const ties = E.RNG((w.seed ^ 0x2545f491) >>> 0).shuffle(VICTIM_TIES);
                NPCS.forEach((x, i) => this.tie[x] = ties[i]);
            }
            this.refusing = {};
            this.dialogRevision = 0;
            this.finalAccused = null;
            this.social = new SocialEngine();
            this.strategy = new StrategyEngine(w);
            // Her own dice: walking about must not change what the seed decides.
            this.luRng = E.RNG((w.seed ^ 0x3c6ef372) >>> 0);
            this.lu.bias = Object.fromEntries(NPCS.map(x => [x, this.luRng.f() * 4.5]));
            this.lu.thoughts = this.luRng.shuffle(LU_CHAT);
            this.ambientSeen = new Set();
            this.ambientHeard = new Set();
            this.ambientLast = -99;
            this.socialWorld = false;
            this.items = []; // on the ground, to be found
            this.guests = {}; // who only comes for this case
            this.line = {}; // how far each guest has gone in what they say
            this.ent = {};
            const occ = new Set([this.k(this.p), this.k(this.dog)]);
            for (const x of NPCS)
                this.ent[x] = this.placeIn(w.now[x], occ);
            this.ent.lu = this.placeIn(w.luNode, occ);
            this.npcNode = Object.assign({}, w.now, { lu: w.luNode });
            return w;
        }
        k(p) { return p.x + ',' + p.y; }
        placeIn(node, occ) {
            const [x0, y0, x1, y1] = NODES[node].zone, [cx, cy] = NODES[node].c;
            const cells = [];
            for (let y = y0; y <= y1; y++)
                for (let x = x0; x <= x1; x++)
                    if (E.walkable(x, y) && !occ.has(x + ',' + y))
                        cells.push({ x, y, d: Math.abs(x - cx) + Math.abs(y - cy) + this.rng.f() * 3 });
            cells.sort((a, b) => a.d - b.d);
            const c = cells[0] || { x: cx, y: cy };
            occ.add(c.x + ',' + c.y);
            return { x: c.x, y: c.y };
        }
        occupied(exceptDog) {
            const s = new Set(Object.values(this.ent).map(p => this.k(p)));
            for (const g of Object.values(this.guests || {}))
                if (g.here && !g.ghost)
                    s.add(this.k(g));
            if (!exceptDog)
                s.add(this.k(this.dog));
            return s;
        }
        get clock() { return E.nowLabel(this.min); }
        quadAt(p) { return MAP.Q[p.y][p.x]; }
        isDark(q) { return !!this.dark[q]; }
        /** Whether there is other light where the lamps are out: then the dark wears nobody down. */
        get candles() { return false; }
        /** The sector whose lamps are about to go out, in the last two minutes before it. */
        get failing() { return this.socialWorld && !this.over && QUADS.find(q => !this.dark[q] && this.w.blackout[q] - this.min <= 2) || null; }
        litCount() { return QUADS.filter(q => !this.dark[q]).length; }
        advance(m) {
            if (this.over)
                return;
            const steps = Math.max(1, Math.round(m * 4));
            for (let i = 0; i < steps && !this.over; i++) {
                const dt = m / steps;
                this.min += dt;
                // A longer night does not wear him down more: the dark, the rain and tiredness are spread over it.
                const wear = this.socialWorld ? dt / this.stretch : dt, drain = Game.hpDrain ? 1 : 0;
                if (!this.candles && this.isDark(this.quadAt(this.p))) {
                    this.san -= 0.8 * wear;
                    this.hp -= HP_DARK * wear * drain;
                }
                if (this.rainOn)
                    this.hp -= (SKY_HP[this.weather] ?? HP_RAIN) * wear * drain;
                if (this.en <= 0)
                    this.hp -= HP_EXHAUSTED * wear * drain;
                if (this.weather) {
                    if (this.forecast.length && this.min >= this.forecast[0].at) {
                        const eased = this.weather === 'rain';
                        this.setSky(this.forecast.shift().sky);
                        this.ui.log(eased && this.sky.eases || this.sky.turns, 'dim');
                        if (!eased)
                            this.luSays(this.weather);
                    }
                }
                else if (!this.rainOn && this.min >= this.w.rain) {
                    this.rainOn = true;
                    this.ui.log(L("game.the_drizzle_grows_heavier_the_sidewalks_turn_to_mirror_1204"), 'dim');
                }
                this.pace(dt);
                for (const q of QUADS)
                    if (!this.dark[q] && this.min >= this.w.blackout[q])
                        this.blackout(q);
                const failing = this.failing;
                if (failing && !this.warned?.[failing]) {
                    this.warned = { ...this.warned, [failing]: true };
                    this.ui.log(`${L("game.the_streetlights_in_the_1208")}${E.QUAD_OF[failing]}${L("game.lights_failing")}`, 'warn');
                }
                this.checkDeath();
            }
            this.noteVigor();
            if (this.socialWorld && !this.over)
                this.strategy.tick(this.min, this.ent, this.litCount(), this.refusing);
            if (this.socialWorld && !this.over)
                this.meetApparitions();
            // Publish the clock and the changes it triggered in the same frame.
            if (this.socialWorld && !this.over)
                this.afterAdvance();
            this.ui.update();
        }
        afterAdvance() {}
        /** How much longer than in the verified route the lamps last. */
        get stretch() { return NIGHT.stretch; }
        /** What has been found out so far, as a text that changes with each discovery. Finds, monuments and small talk do not count. */
        get trail() {
            const size = o => Object.keys(o || {}).length, s = this.story;
            return [this.cards.length, size(this.keyGot), this.items?.filter(i => i.found && (i.kind !== 'odd' || i.clue != null)).length, this.reel?.step, this.board?.locked,
                ...(s ? [s.step, s.facts?.length, s.notes?.length, size(s.told), size(s.asked), size(s.answers), s.cleared?.length, this.progress?.text] : [])].join();
        }
        /** The lamps wait for whoever is not getting anywhere (NIGHT). What already flickers goes out when it said. */
        pace(dt) {
            if (!this.socialWorld || this.guided || this.litCount() === 4 || this.failing)
                return;
            const trail = this.trail;
            this.idleFor = trail === this.lastTrail ? (this.idleFor || 0) + dt : 0;
            this.lastTrail = trail;
            if (this.idleFor <= NIGHT.patience || (this.waited || 0) >= NIGHT.most)
                return;
            const more = dt * (1 - NIGHT.slow);
            this.waited = (this.waited || 0) + more;
            for (const q of QUADS)
                if (!this.dark[q])
                    this.w.blackout[q] += more;
        }
        /** Name and lines of the weather now. */
        get sky() { return SKY_TEXT[this.weather || (this.rainOn ? 'drizzle' : 'clear')]; }
        setSky(sky) {
            if (this.weather !== sky) {
                this.hello = null;
                this.lines = [];
                if (this.lu?.aside)
                    this.lu.aside = null;
            }
            this.weather = sky;
            this.rainOn = SKY_HP[sky] > 0;
            this.soaked ||= this.rainOn;
        }
        /** Draws the weather of the night: how it opens and up to two changes. Its dice are not the
         *  seed's, so the same case may be played under another sky. */
        drawSky(last = null, dice = Math.random) {
            const pick = all => all[Math.floor(dice() * all.length)];
            this.soaked = false;
            this.setSky(pick(SKIES.filter(x => x !== last)));
            this.forecast = [];
            let sky = this.weather, at = 0;
            for (let changes = Math.floor(dice() * 3); changes > 0; changes--) {
                at += 9 + Math.floor(dice() * 12);
                sky = pick(SKY_NEXT[sky]);
                this.forecast.push({ at, sky });
            }
        }
        /** Footprints last at least as long as in the verified route, and longer on a dry night. */
        get tracksGone() { return this.min >= this.w.rain && (!this.weather || this.soaked); }
        /** Whoever walks behind somebody else does not run from the dark on their own. */
        follows() { return false; }
        blackout(q) {
            this.dark[q] = true;
            for (const x of NPCS)
                this.strategy.event(x, "blackout", L("game.another_sector_has_lost_its_lights_1207"));
            this.ui.log(`${L("game.the_streetlights_in_the_1208")}${E.QUAD_OF[q]}${L("game.sector_flicker_and_go_out_1209")}`, 'warn');
            if (this.socialWorld && q === this.quadAt(ROOST))
                this.ui.log(L("game.birds_blackout"), 'warn');
            const occ = this.occupied(); // includes the dog, so nobody is hidden under it
            occ.add(this.k(this.p));
            const talking = this.socialWorld && this.ui.talking?.();
            for (const x of [...NPCS, 'lu']) {
                // A witness answering a question stays in reach for the next one.
                if (x === talking || this.follows(x) || this.ent[x].here === false || NODES[this.npcNode[x]].q !== q)
                    continue;
                if (x === 'lu' && this.socialWorld) {
                    this.luLeave();
                    continue;
                }
                const opts = NODE_IDS.filter(n => n !== this.npcNode[x]);
                const dest = this.rng.f() < 0.6 ? this.rng.pick(opts) : this.npcNode[x];
                occ.delete(this.k(this.ent[x]));
                this.ent[x] = this.placeIn(dest, occ);
                this.npcNode[x] = dest;
            }
            // Whoever she was with may have left.
            if (this.lu.with && !this.luBeside(this.lu.with))
                this.luLeave();
            if (this.socialWorld)
                this.inTheDark(q);
            if (this.litCount() === 0)
                this.lose("blackout");
        }
        accelerate() {
            if (this.over)
                return;
            const pend = QUADS.filter(q => !this.dark[q]).sort((a, b) => this.w.blackout[a] - this.w.blackout[b]);
            if (pend.length) {
                this.w.blackout[pend[0]] = this.min;
                this.blackout(pend[0]);
            }
        }
        checkDeath() {
            if (this.over)
                return;
            this.san = Math.min(100, this.san);
            this.hp = Math.min(100, this.hp);
            this.en = Math.max(0, Math.min(100, this.en));
            if (this.san <= 0) {
                this.san = 0;
                this.lose("sanity");
            }
            else if (this.hp <= 0) {
                this.hp = 0;
                this.lose("health");
            }
        }
        // HP is how composed Cláudio still looks: the regulars cooperate more with him while it is high.
        vigorBand() { return this.hp >= 70 ? 2 : this.hp >= 40 ? 1 : 0; }
        rapport() { return [0.5, 1, 1.25][this.vigorBand()]; }
        pressLimit() { return [30, 40, 50][this.vigorBand()]; }
        hpMood() { return this.vigorBand() === 0 ? L("game.hp_mood_worn") : ''; }
        noteVigor() {
            const band = this.vigorBand();
            if (this.over || band >= this.hpBand) {
                this.hpBand = Math.max(this.hpBand, band);
                return;
            }
            this.hpBand = band;
            this.ui.log(band === 1 ? L("game.hp_band_worn") : L("game.hp_band_exhausted"), 'warn');
        }
        // The player gets more time than the verified route allowed itself: walking takes half as long
        // and a question one minute instead of two. The proof stays on the strict clock.
        cost(kind) { return kind === 'question' ? { ...COSTS.question, min: this.questionTime } : COSTS[kind]; }
        /** The one way a cost is written: "1 min · −3 energy". */
        price(kind) {
            const { min, en, san } = this.cost(kind);
            return [min < 1 ? min * 60 + ' s' : min + ' min', en && `−${en} ${L("game.unit_energy")}`, san && `−${san} ${L("game.unit_sanity")}`].filter(Boolean).join(' · ');
        }
        affords(kind) { return this.en >= (this.cost(kind).en || 0); }
        pay(kind) {
            const { min, en = 0, san = 0 } = this.cost(kind);
            this.en -= en;
            this.san -= san;
            this.advance(min);
        }
        get questionTime() { return this.socialWorld ? 1 : 2; }
        stepCost() { let s = E.STEP_SEC / 60 * (this.socialWorld ? 0.5 : 1); if (this.min < this.monsterUntil)
            s *= 0.6; if (this.en <= 0)
            s *= 2; return s; }
        /** Where somebody is: a regular, the companion or a guest of this case. */
        at(x) { return this.ent[x] || this.guests?.[x]; }
        visible(x) {
            const p = this.at(x);
            if (!p || p.here === false)
                return false;
            if (p.ghost)
                return true;
            if (this.fled[x])
                return Math.max(Math.abs(p.x - this.p.x), Math.abs(p.y - this.p.y)) <= 1;
            return !this.isDark(this.quadAt(p)) || Math.max(Math.abs(p.x - this.p.x), Math.abs(p.y - this.p.y)) <= 2;
        }
        adjacentAll() {
            return [...NPCS, 'lu'].filter(x => { const p = this.ent[x]; return this.visible(x) && Math.max(Math.abs(p.x - this.p.x), Math.abs(p.y - this.p.y)) <= 1; });
        }
        adjacent() { return this.adjacentAll()[0] || null; }
        get node() { return E.nodeAt(this.p.x, this.p.y); }
        /** Free cells connected to the player and the occupied cells along their edges. */
        reachableEdges(blocked) {
            const touched = new Set([this.k(this.p)]), queue = [this.p], sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
            for (const c of queue)
                for (const [dx, dy] of sides) {
                    const n = { x: c.x + dx, y: c.y + dy }, k = this.k(n);
                    if (!E.walkable(n.x, n.y) || touched.has(k))
                        continue;
                    touched.add(k);
                    if (!blocked.has(k))
                        queue.push(n);
                }
            return touched;
        }
        /** Whether somebody at this cell leaves no way around: then they change places with him. */
        shutsTheWay(x, y, touched = this.reachableEdges(this.occupied(true))) {
            const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
            return sides.some(([dx, dy]) => E.walkable(x + dx, y + dy) && !touched.has((x + dx) + ',' + (y + dy)));
        }
        move(dx, dy) {
            if (this.over || this.busy)
                return;
            const nx = this.p.x + dx, ny = this.p.y + dy;
            if (!E.walkable(nx, ny))
                return;
            if (this.occupied(true).has(nx + ',' + ny)) {
                if (!this.socialWorld || !this.shutsTheWay(nx, ny))
                    return;
                const k = nx + ',' + ny, who = [...Object.values(this.ent), ...Object.values(this.guests || {})].find(p => this.k(p) === k && p.here !== false && !p.ghost);
                Object.assign(who, { x: this.p.x, y: this.p.y });
            }
            const prev = { x: this.p.x, y: this.p.y };
            this.p = { x: nx, y: ny };
            this.dog = prev;
            const n = this.node;
            if (n && n !== this.lastNode) {
                const dark = this.isDark(NODES[n].q);
                this.ui.log(`${NODES[n].name}${dark ? L("game.in_darkness_1219") : ''}.`, 'dim');
                if ((n === this.w.S && !this.found.odr) || (n === this.w.fragNode && !this.found.frg)) {
                    if (!this.hinted[n]) {
                        this.hinted[n] = true;
                        this.ui.log(L("game.christopher_plants_his_paws_perks_up_his_ears_and_insi_1223"), 'hint');
                    }
                }
            }
            this.lastNode = n;
            this.advance(this.stepCost());
            if (!this.over && this.statueNear && this.statueSpeaks && !this.guided && this.passing('me', 'simoes', 'near'))
                this.ui.log(T('statue.near'), 'hint');
            const thing = !this.over && this.itemNear;
            if (thing && this.noticed !== thing.id && !this.isDark(this.quadAt(this.p))) {
                this.noticed = thing.id;
                this.ui.log(Localization.tale('spy.next_piece'), 'hint');
            }
            this.checkAmbient();
        }
        nearbyPair() { const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
            if (LISTENING.has(this)) return null;
            const own = this.lu.with, luKey = 'lu:' + own;
            if (own && !this.ambientHeard.has(luKey) && this.visible('lu') && this.visible(own) && dist(this.p, this.ent.lu) <= 4 && dist(this.p, this.ent[own]) <= 4)
                return { pair: ['lu', own], key: luKey };
            for (let i = 0; i < NPCS.length; i++)
            for (let j = i + 1; j < NPCS.length; j++) {
                const a = NPCS[i], b = NPCS[j], key = a + ':' + b;
                if (this.ambientHeard.has(key) || this.refusing[a] || this.refusing[b] || !this.visible(a) || !this.visible(b))
                    continue;
                if (dist(this.ent[a], this.ent[b]) <= 4 && dist(this.p, this.ent[a]) <= 4 && dist(this.p, this.ent[b]) <= 4)
                    return { pair: [a, b], key };
            } return null; }
        checkAmbient() {
            if (!this.socialWorld || this.over || this.busy)
                return;
            const e = this.nearbyPair();
            if (!e || this.ambientSeen.has(e.key) || this.min - this.ambientLast < 3)
                return;
            this.ambientSeen.add(e.key);
            this.ambientLast = this.min;
            const [a, b] = e.pair;
            // Bento's first line addresses a young man.
            const opening = a === 'lu' ? this.lu.lines[0] : AMBIENT_LOCAL[a][e.key === 'bento:tereza' ? 1 : 0];
            this.ui.log(`💬 ${nm(a)}${L("game.and_1227")}${nm(b)}${L("game.are_talking_quietly_1228")}${nm(a)}: “${opening}${L("game.use_listen_to_follow_the_conversation_1230")}`, 'hint');
            if (this.overhead && a !== 'lu' && !this.lines?.length) {
                this.say(a, opening);
                this.say(b, AMBIENT_LOCAL[b][0]);
            }
            this.ui.update();
        }
        idle() {
            if (this.socialWorld && !this.over && !this.busy) {
                if (this.lu.aside && --this.lu.aside.left <= 0) {
                    this.lu.aside = null;
                    this.ui.update();
                }
                if (this.overhead) {
                    this.sayNext();
                    this.luHail();
                    this.hail();
                }
                // The living guests call out once, as he comes near.
                const x = this.overhead && !this.lines?.length && Object.keys(this.guests).find(x => !this.guests[x].ghost && this.visible(x) && Math.max(Math.abs(this.guests[x].x - this.p.x), Math.abs(this.guests[x].y - this.p.y)) <= 2 && this.passing('me', x, 'called'));
                if (x) {
                    this.say(x, this.callOf(x));
                    this.ui.update();
                }
                // About one point every three seconds.
                if (this.watched && ++this.gaze % 4 === 0) {
                    this.haunt(1);
                    this.ui.update();
                }
                this.luStroll();
                // Once a game: the birds scream above whoever walks under them in the dark.
                if (!this.startled && this.roost.dark && this.roost.far < 5) {
                    this.startled = true;
                    this.ui.log(L("game.birds_near"), 'warn');
                    this.luSays('birds');
                    this.ui.update();
                }
            }
            this.checkAmbient();
        }
        /** The birds as Cláudio hears them: how far, in cells, on which side, and whether in the dark. */
        get roost() {
            const dx = ROOST.x - this.p.x, dy = (ROOST.y - this.p.y) * 0.9;
            return { far: Math.hypot(dx, dy), side: dx, dark: this.isDark(this.quadAt(ROOST)) };
        }
        /** Lu, close to Cláudio, remarks on the weather that has just turned or on the birds. */
        luSays(about) {
            const at = this.ent.lu;
            if (!this.socialWorld || this.lu.with || this.lu.trust < 30 || Math.max(Math.abs(at.x - this.p.x), Math.abs(at.y - this.p.y)) > 5)
                return;
            this.lu.aside = { text: LU_SAYS[about], left: 9 };
            this.ui.log(nm('lu') + ': ' + LU_SAYS[about], 'npc');
        }
        /** Whether a passing subject is still new between Cláudio or Lu and this person; marks it. */
        passing(who, x, about) {
            this.said = this.said || {};
            const key = who + ':' + x + ':' + about;
            return !this.said[key] && (this.said[key] = true);
        }
        /** What a regular says when Cláudio comes up: the birds that have just screamed, the weather or a greeting. */
        greeting(x) {
            const { far, dark } = this.roost;
            if (this.weather && dark && far < 9 && this.passing('me', x, 'birds'))
                return GREET_PASSING[x].birds;
            if (this.weather && Math.random() < 0.6 && this.passing('me', x, this.weather))
                return GREET_PASSING[x][this.weather];
            return pickR(VOICES[x].greet);
        }
        // --- Lu about the square. Called every 0.7 s while nobody talks to Cláudio; it costs no
        // game time. She goes to a regular, talks a while, goes on, and waits when Cláudio comes up.
        /** From here on somebody is playing: the regulars live on, and the lamps last longer than in the
         *  verified route (NIGHT), so that there is time to hear everybody and to look around. */
        goLive(lastSky = null, odds = [], alone = false, lastCompany = []) {
            this.socialWorld = true;
            aliases = this.aliases;
            this.pack();
            this.drawSky(lastSky);
            if (!alone)
                this.dress();
            const longer = at => Math.round(at * this.stretch);
            for (const q of QUADS)
                this.w.blackout[q] = longer(this.w.blackout[q]);
            this.w.rain = longer(this.w.rain); // the footprints keep up with the lamps
            this.luArrive(); // the story opens with her pulling his arm
            this.scatter(alone || this.guided ? [] : odds);
            this.company = []; // the guided case keeps to the people it needs
            if (!alone)
                this.gather(lastCompany);
        }
        /** Who else may cross the painted square tonight. Never everybody, so that no two nights have the same
         *  company: a few of them, rather not those of the last night, and at most one that haunts. */
        gather(last = [], dice = Math.random) {
            const order = WANDERERS.filter(x => !this.guests[ALSO[x]]).map(x => [last.includes(x) + dice(), x]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
            const many = [2, 3, 3, 4][Math.floor(dice() * 4)];
            this.company = [];
            for (const x of order)
                if (this.company.length < many && !(HAUNTS.includes(x) && this.company.some(y => HAUNTS.includes(y))))
                    this.company.push(x);
        }
        /** What this case brings to the square besides the crime: its guests, a paper of its own and a
         *  note torn in two, which one of the regulars wrote to the victim. Nothing here is needed to
         *  solve it, and the verified routes know nothing of it. */
        dress(dice = Math.random) {
            const s = this.w.scenario, story = Localization.story(s.id), [guest, ghost, sky] = E.CAST[s.id] || [], occ = this.occupied();
            if (sky && dice() < 0.65)
                this.setSky(sky);
            occ.add(this.k(this.p));
            (this.items || []).forEach(i => i.x != null && occ.add(this.k(i)));
            const spots = NODE_IDS.filter(n => n !== 'teatro').map(n => [dice(), n]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
            if (guest)
                this.guests[guest] = { ...this.placeIn(spots[0], occ), here: true };
            if (ghost)
                this.guests[ghost] = { x: 0, y: 0, here: false, ghost: true };
            const lay = (id, node) => {
                const [x0, y0, x1, y1] = NODES[node].zone, cells = [];
                for (let y = y0; y <= y1; y++)
                    for (let x = x0; x <= x1; x++)
                        if (MAP.T[y][x] === 'g' && !occ.has(x + ',' + y) && Math.max(Math.abs(x - this.p.x), Math.abs(y - this.p.y)) > 2)
                            cells.push({ x, y });
                if (!cells.length)
                    return;
                const cell = cells[Math.floor(dice() * cells.length)];
                occ.add(this.k(cell));
                this.items.push({ id, kind: 'paper', found: false, node, ...cell });
            };
            // Mostly somebody who has more to tell; at times anyone, whoever that may be.
            const all = dice() < 0.65 ? this.w.informants : NPCS;
            this.torn = { x: all[Math.floor(dice() * all.length)], shown: false, echoed: {} };
            lay('half_1', spots[1]);
            lay('half_2', spots[2]);
            if (story)
                lay('case', spots[3]);
        }
        /** Both halves of the torn note are in his hand. */
        get mended() { return !!this.torn && ['half_1', 'half_2'].every(id => this.items.some(i => i.id === id && i.found)); }
        /** Whether an item is one of the collectible finds of the square, not a quest object. */
        isFind(item) { return Number.isInteger(item?.id) && item.kind === 'odd' && item.clue == null; }
        /** Small things of the square that have nothing to do with the case: at most one, and only
         *  now and then. The tutorial lays none. */
        scatter(odds = [], dice = Math.random) {
            this.items = this.items || [];
            this.oddsCollected = this.oddsCollected || {};
            if (this.findRolled || this.guided || this.items.some(i => this.isFind(i)))
                return;
            const left = [...new Set(Array.isArray(odds) ? odds : [])].filter(id => !this.oddsCollected[id] && !this.items.some(i => i.kind === 'odd' && i.clue == null && i.id === id));
            if (!left.length)
                return;
            this.findRolled = true;
            if (dice() >= 0.25)
                return;
            const pick = all => all.splice(Math.floor(dice() * all.length), 1)[0];
            const busy = this.occupied();
            busy.add(this.k(this.p));
            this.items.forEach(i => busy.add(this.k(i)));
            const cells = [];
            for (let y = 4; y <= 22; y++)
                for (let x = 0; x < W; x++)
                    if (MAP.T[y][x] === 'g' && !busy.has(x + ',' + y) && Math.max(Math.abs(x - this.p.x), Math.abs(y - this.p.y)) > 3)
                        cells.push({ x, y });
            if (!cells.length)
                return;
            this.items.push({ id: pick(left), kind: 'odd', collectible: true, found: false, ...pick(cells) });
        }
        /** Whether something on the ground can be seen at all; darkness is the page's business. */
        inSight(item) { return !item.found && item.x != null; }
        get itemNear() { return this.items.find(i => this.inSight(i) && Math.max(Math.abs(i.x - this.p.x), Math.abs(i.y - this.p.y)) <= 1); }
        take(item) {
            item.found = true;
            if (item.kind === 'paper')
                return this.read(item);
            if (this.isFind(item)) {
                (this.oddsCollected = this.oddsCollected || {})[item.id] = true;
                this.ui.log(Localization.tale('spy.find').replace('{what}', Localization.tale('odd.texts')[item.id]), 'item');
                this.ui.found?.(item.id);
            }
            this.ui.update();
        }
        /** What else can be done from here, besides the people and the place. */
        things() {
            const list = Object.entries(this.guests).filter(([x]) => this.guestNear(x)).map(([x, g]) => ({ who: x, label: nm(x), cost: g.ghost ? 'ghost' : undefined, talk: true, fn: () => this.talkGuest(x) }));
            if (this.statueNear && this.statueSpeaks)
                list.push({ label: T('statue.sit'), fn: () => this.menuStatue() });
            return list;
        }
        // --- the man of bronze: he says only what he wrote
        get aliases() { return {}; }
        roleOf(x) { return x === 'simoes' || this.guests[x] ? T('role.' + x) : VISITORS[x] ? Localization.campaign.common.role[x] : ''; }
        callOf(x) { return T('call.' + x); }
        get statueNear() { return !!this.socialWorld && Math.max(Math.abs(STATUE.x - this.p.x), Math.abs(STATUE.y - this.p.y)) <= 1; }
        /** What he has to say tonight: the passage of this case, with what the companion makes of it. Most nights have one. */
        get bench() { return Localization.simoes.cases[this.w.scenario.id]; }
        get statueSpeaks() { return !!this.bench; }
        get benchFirst() { return T('statue.first'); }
        get benchCalm() { return 8; }
        /** A passage as it is shown: his words, then where they are from. It goes to the readings kept by the page. */
        quote(id) {
            const { work, book, text } = Localization.simoes.passages[id];
            if (!(this.heard = this.heard || []).includes(id))
                this.heard.push(id);
            this.ui.read?.(id);
            return `“${text}”\n— ${fill(T('statue.source'), { work, book })}`;
        }
        menuStatue() {
            if (this.over || this.busy || !this.statueNear || !this.statueSpeaks)
                return this.ui.closeDialog();
            this.lines = [];
            const heard = this.heard?.includes(this.bench.passage);
            this.ui.dialog({ who: 'simoes', text: heard ? this.benchText() : this.benchFirst, options: [
                    ...(heard ? [] : [{ label: T('statue.listen'), cost: 'statue', hot: true, fn: () => this.listenStatue() }]),
                    this.leaving()
                ] });
        }
        /** The passage and the remark; a companion who was taken away makes none. */
        benchText() {
            const { passage, says } = this.bench;
            return this.quote(passage) + (this.ent.lu.here === false ? '' : `\n\n${nm('lu')}: ${says}`);
        }
        listenStatue() {
            this.pay('statue');
            if (this.over)
                return;
            // A pause that does good, once a night.
            const before = this.san;
            this.san = Math.max(before, Math.min(100, before + this.benchCalm));
            const calm = Math.round(this.san - before);
            this.ui.log(this.quote(this.bench.passage) + (calm ? fill(T('statue.calm'), { n: calm }) : ''), 'npc');
            this.menuStatue();
            this.ui.update();
        }
        read(item) {
            const { victim, id } = this.w.scenario, story = Localization.story(id), values = { victim, who: nm(this.torn.x), secret: this.w.secret[this.torn.x] };
            if (item.id === 'case') {
                this.addCard({ k: 'note', text: `${story.paper.title}. ${story.paper.text.replace(/\s*\n+\s*/g, ' ')}` }, T('case.paper_src'));
                this.ui.log(fill(T('case.paper_got'), values), 'clue');
                this.ui.paper?.(story.paper, item);
                return this.ui.update();
            }
            this.ui.log(fill(T('case.' + item.id), values), 'clue');
            if (this.mended) {
                const text = fill(T('case.joined'), values);
                this.addCard({ k: 'note', text }, T('case.note_src'));
                this.ui.log(text, 'clue');
            }
            this.ui.update();
        }
        /** The mended note in front of whoever wrote it: they say what they have not said yet. */
        showNote(x) {
            if (this.over || this.busy || !this.mended || this.torn.x !== x || this.torn.shown)
                return this.menuNPC(x);
            this.pay('trade');
            if (this.over)
                return;
            this.torn.shown = true;
            this.menuNPC(x, `${fill(T('case.shown'), { who: nm(x) })} ${this.confession(x, T('case.note_src'))}`, T('case.show'));
            this.ui.update();
        }
        // --- who only comes for this case
        guestNear(x) { const g = this.guests[x]; return !!g?.here && Math.max(Math.abs(g.x - this.p.x), Math.abs(g.y - this.p.y)) <= 1; }
        /** The next of these lines, for this guest. */
        next(x, lines) {
            const n = this.line[x] = (this.line[x] ?? -1) + 1;
            return lines[n % lines.length];
        }
        leaving() { return { label: L("game.leave_1381"), leave: true, fn: () => this.ui.closeDialog() }; }
        talkGuest(x) {
            if (this.over || this.busy || !this.guestNear(x))
                return this.ui.closeDialog();
            this.lines = [];
            if (this.guests[x].ghost)
                this.talkApparition(x);
            else
                this.menuGuest(x);
        }
        /** Somebody of today who knew the victim: two things about that, what lies on the ground, and small talk. */
        menuGuest(x, text, q) {
            const { id, victim } = this.w.scenario, story = Localization.story(id), told = this.guests[x].told || 0, o = [];
            const say = (label, answer) => ({ label, cost: 'topic', fn: () => {
                    this.pay('topic');
                    if (!this.over)
                        this.menuGuest(x, answer(), label);
                } });
            if (!text && this.previousEncounter && !this.interview && !this.recognized) {
                this.recognized = true;
                text = L(this.previousEncounter === 'trust' ? 'field.again_warm' : 'field.again_cold');
            }
            const scene = Localization.interview(id);
            if (scene && E.CAST[id]?.[0] === x) {
                const state = this.interview;
                if (!state)
                    o.push({ ...say(scene.ask, () => {
                        this.interview = 'listening';
                        this.addCard({ k: 'note', text: scene.answer }, nm(x));
                        return scene.answer;
                    }), hot: true });
                if (state === 'listening') {
                    text ||= scene.answer;
                    for (const choice of ['trust', 'press'])
                        o.push(say(scene[choice], () => {
                            this.interview = choice;
                            const answer = choice === 'trust' ? scene.after : scene.silence;
                            this.addCard({ k: 'note', text: answer }, nm(x));
                            return answer;
                        }));
                }
            }
            // Not everybody will hand over a document. It remains available on foot.
            const paper = this.items.find(i => i.id === 'case' && !i.found);
            if (this.interview === 'trust' && paper)
                o.push({label: L('field.document'), hot:true, fn: () => {
                    this.ui.closeDialog();
                    this.take(paper);
                }});
            if (story.follow && !this.guests[x].followed && (told || this.interview === 'trust'))
                o.push(say(story.follow[0], () => {
                    this.guests[x].followed = true;
                    return story.follow[1];
                }));
            if (told < story.guest.length)
                o.push({ ...say(told ? L('field.continue') : fill(T('case.ask'), { victim }), () => {
                        this.guests[x].told = told + 1;
                        return story.guest[told];
                    }), hot: true });
            else if (story.way && !this.guests[x].way)
                o.push({ label: story.way.ask, cost: 'topic', hot: true, fn: () => {
                        this.pay('topic');
                        if (!this.over)
                            this.askWay(x);
                    } });
            const left = this.items.find(i => i.kind === 'paper' && !i.found), groundSig = left ? left.id : '';
            // While the thing of a crime still lies about, nobody says that the ground is empty.
            if ((left || !this.searching) && (this.guests[x].groundSig ?? null) !== groundSig)
                o.push({ label: T('case.ground'), cost: 'topic', fn: () => {
                        this.pay('topic');
                        if (this.over)
                            return;
                        this.guests[x].groundSig = groundSig;
                        this.menuGuest(x, left ? fill(T('case.ground_yes'), { place: NODES[left.node].locationPhrase }) : T('case.ground_no'), T('case.ground'));
                    } });
            o.push(say(T('sundial.talk'), () => this.next(x, T('chat.' + x))));
            o.push(this.leaving());
            this.ui.dialog({ who: x, q, text: text || this.callOf(x), learn: text ? '' : this.arrival(x), options: o });
        }
        /** What has to be known of a guest before anything they say. */
        arrival() { return ''; }
        /** How much is written down: what Lu knew of the victim comes up as it grows. */
        get noted() { return this.cards.length; }
        /** In some cases the guest has one more thing to say, and only to whoever asks well: who wrote the torn
         *  note. The first of the three ways is the good one; after two bad ones the subject is closed. */
        askWay(x) {
            const { way } = Localization.story(this.w.scenario.id), g = this.guests[x], tried = g.tried = g.tried || [], who = nm(this.torn.x);
            const order = [0, 1, 2].map(n => (n + this.w.seed) % 3).filter(n => !tried.includes(n));
            this.ui.dialog({ who: x, q: way.ask, text: way.hold, options: [...order.map(n => ({ label: way.says[n], hot: true, fn: () => {
                            const text = fill(way.replies[n], { who });
                            if (!n) {
                                g.way = 'won';
                                this.addCard({ k: 'note', text: fill(way.gift, { who }) }, nm(x));
                            }
                            else if (tried.push(n) > 1)
                                g.way = 'lost';
                            this.ui.log(`${nm(x)}: ${text}`, n ? 'npc' : 'clue');
                            this.menuGuest(x, text, way.says[n]);
                            this.ui.update();
                        } })), this.leaving()] });
        }
        /** What this case stirs in one of the regulars, once the player knows what the victim was after. */
        echoOf(x) {
            const echo = this.torn && this.socialWorld && Localization.story(this.w.scenario.id)?.echo?.[x];
            const open = this.items.some(i => i.id === 'case' && i.found) || Object.values(this.guests).some(g => g.told);
            return echo && open && !this.torn.echoed?.[x] ? echo : null;
        }
        /** They say it, and how it is taken counts: with care they trust more, with a jab they close up. */
        hearEcho(x) {
            const echo = this.echoOf(x);
            if (!echo || this.busy)
                return this.menuNPC(x);
            this.pay('topic');
            if (this.over)
                return;
            const answer = kind => ({ label: echo[kind], hot: true, fn: () => {
                    const text = echo[kind + 'ly'], state = this.social.states[x];
                    (this.torn.echoed = this.torn.echoed || {})[x] = kind;
                    state.trust = clamp(state.trust + (kind === 'kind' ? 10 : -8));
                    if (kind === 'hard')
                        this.strategy.event(x, 'pressure', echo[kind]);
                    this.social.remember(x, echo[kind], text);
                    this.ui.log(`${nm(x)}: ${text}`, 'npc');
                    this.menuNPC(x, text, echo[kind]);
                    this.ui.update();
                } });
            this.ui.log(`${nm(x)}: ${echo.text}`, 'npc');
            this.ui.dialog({ who: x, q: echo.ask, text: echo.text, options: [answer('kind'), answer('hard'), this.leaving()] });
            this.ui.update();
        }
        /** Somebody from another century: they know the square, not the case, and leave when they are done. */
        talkApparition(x) {
            this.pay('ghost');
            if (this.over)
                return;
            const lines = T('ghost.' + x), text = this.next(x, lines), last = this.line[x] >= lines.length - 1;
            this.ui.log(`${nm(x)}: ${text}`, 'npc');
            const go = () => {
                this.ui.closeDialog();
                if (last)
                    this.vanish(x);
                else if (this.passing('lu', x, 'alone'))
                    this.luSays('alone');
                this.ui.update();
            };
            this.ui.dialog({ who: x, text, options: [
                    ...(last ? [] : [{ label: T('case.ghost_more'), cost: 'ghost', fn: () => this.talkGuest(x) }]),
                    { ...this.leaving(), fn: go }
                ] });
            this.ui.update();
        }
        vanish(x) {
            Object.assign(this.guests[x], { here: false, gone: true });
            this.ui.log(T('out.' + x), 'dim');
        }
        appear(x, at) {
            const g = this.guests[x];
            if (!g || g.here || g.gone || this.over)
                return;
            Object.assign(g, at, { here: true });
        }
        /** The apparitions he comes upon cost a little, once. */
        meetApparitions() {
            for (const [x, g] of Object.entries(this.guests))
                if (g.ghost && g.here && Math.max(Math.abs(g.x - this.p.x), Math.abs(g.y - this.p.y)) <= 3 && this.passing('me', x, 'seen')) {
                    this.ui.log(T('in.' + x) + this.haunt(3), 'warn');
                    this.luSays('ghost');
                }
        }
        /** Who of the past comes when the first lamps go out, beside one of them. */
        get darkling() { return Object.keys(this.guests).find(x => this.guests[x].ghost); }
        inTheDark(q) {
            const x = this.darkling;
            if (!x || this.over || this.guests[x].here || this.guests[x].gone)
                return;
            const busy = this.occupied(), cells = [], far = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
            busy.add(this.k(this.p));
            for (let y = 4; y <= 22; y++)
                for (let x = 0; x < W; x++)
                    if (E.walkable(x, y) && MAP.Q[y][x] === q && !busy.has(x + ',' + y) && far({ x, y }, this.p) > 2 && !this.items.some(i => i.x === x && i.y === y))
                        cells.push({ x, y, d: Math.min(...E.POLES.filter(p => p.q === q).map(p => far(p, { x, y }))) });
            const spot = cells.sort((a, b) => a.d - b.d)[0];
            if (spot)
                this.appear(x, { x: spot.x, y: spot.y });
        }
        /** A case to learn on: clear weather and lamps that last. The page shows the steps. */
        guide() {
            this.guided = { step: 0, diary: false };
            if (Array.isArray(this.items))
                this.items = this.items.filter(i => !this.isFind(i));
            this.setSky('clear');
            this.forecast = [];
            for (const q of QUADS)
                this.w.blackout[q] += 60;
        }
        /** Who has not answered both opening questions yet, the nearest first. */
        unheard() {
            const far = x => Math.abs(this.ent[x].x - this.p.x) + Math.abs(this.ent[x].y - this.p.y);
            return NPCS.filter(x => !this.refusing[x] && !(this.asked[x]?.self && this.asked[x]?.scene)).sort((a, b) => far(a) - far(b));
        }
        /** Lu does not smoke: she brings more cans instead. The verified routes keep Cláudio's pockets. */
        pack() {
            if (Localization.lead === 'lu' && this.cig) {
                this.monster += 4;
                this.cig = 0;
            }
        }
        /** She arrives two cells away, as far as can be from the nearest regular, to leave the way to them clear. */
        luArrive() {
            const occ = this.occupied(), spots = [], { p } = this, gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
            const first = NPCS.map(x => this.ent[x]).filter(e => e.here !== false).reduce((a, b) => a && gap(a, p) <= gap(b, p) ? a : b, null);
            occ.add(this.k(this.p));
            occ.delete(this.k(this.ent.lu));
            for (let y = this.p.y - 3; y <= this.p.y + 3; y++)
                for (let x = this.p.x - 3; x <= this.p.x + 3; x++)
                    if (E.walkable(x, y) && !occ.has(x + ',' + y))
                        spots.push({ x, y, d: Math.abs(Math.max(Math.abs(x - this.p.x), Math.abs(y - this.p.y)) - 2), off: first ? gap({ x, y }, first) : 0 });
            spots.sort((a, b) => a.d - b.d || b.off - a.off);
            if (spots[0])
                this.ent.lu = { x: spots[0].x, y: spots[0].y };
            this.lu.rest = 2;
        }
        luBeside(x) { const a = this.ent.lu, b = this.ent[x]; return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 2; }
        luLeave() { Object.assign(this.lu, { goal: null, with: null, lines: null, rest: 0 }); }
        luRoute(done) {
            const from = this.ent.lu, blocked = this.occupied(), q = [[from.x, from.y, null]], seen = new Set([this.k(from)]);
            blocked.add(this.k(this.p));
            for (const [x, y, first] of q) {
                if (done(x, y))
                    return { first };
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const a = x + dx, b = y + dy, k = a + ',' + b;
                    if (!E.walkable(a, b) || blocked.has(k) || seen.has(k))
                        continue;
                    seen.add(k);
                    q.push([a, b, first || [dx, dy]]);
                }
            }
            return null;
        }
        luStroll() {
            const lu = this.lu, at = this.ent.lu, near = Math.max(Math.abs(at.x - this.p.x), Math.abs(at.y - this.p.y));
            // A step or a line of talk every third call.
            if (++lu.beat % 3)
                return;
            if (lu.with) {
                if (--lu.rest > 0 && this.luBeside(lu.with) && !this.refusing[lu.with] && !this.fled[lu.with])
                    return this.ui.update();
                this.luLeave();
            }
            if (lu.rest > 0) {
                lu.rest--;
                return;
            }
            // She has seen Cláudio beside her: she waits for him, but not forever.
            if (near <= 2 && lu.waited < 3) {
                lu.waited++;
                return;
            }
            if (near > 2)
                lu.waited = 0;
            if (!lu.goal) {
                const people = NPCS.filter(x => x !== lu.last && !this.refusing[x] && !this.fled[x] && !this.isDark(this.quadAt(this.ent[x])));
                const places = NODE_IDS.filter(n => !this.isDark(NODES[n].q) && E.nodeAt(at.x, at.y) !== n);
                lu.goal = people.length && (this.luRng.f() < 0.75 || !places.length) ? { x: this.luRng.pick(people) } : places.length ? { node: this.luRng.pick(places) } : null;
                if (!lu.goal)
                    return;
            }
            const { x, node } = lu.goal, to = x && this.ent[x];
            // She may step over a thing on the ground, but does not stop on it.
            const bare = (a, b) => !this.items?.some(i => this.inSight(i) && i.x === a && i.y === b);
            const way = this.luRoute((a, b) => (x ? Math.max(Math.abs(a - to.x), Math.abs(b - to.y)) <= 1 : E.nodeAt(a, b) === node) && bare(a, b));
            if (!way)
                return this.luLeave();
            if (way.first) {
                this.ent.lu = { x: at.x + way.first[0], y: at.y + way.first[1] };
                this.npcNode.lu = E.nodeAt(this.ent.lu.x, this.ent.lu.y) || this.npcNode.lu;
            }
            else {
                lu.goal = null;
                lu.rest = x ? 9 : 4;
                if (x) {
                    lu.last = lu.with = x;
                    lu.talks = lu.talks || {};
                    lu.talks[x] = (lu.talks[x] ?? this.luRng.int(0, 2)) + 1;
                    // Half of the time about the weather or the birds, while that is still new to them.
                    const about = this.luRng.f() < 0.5 && this.weather ? (this.luRng.f() < 0.3 ? 'birds' : this.weather) : null;
                    const text = about && this.passing('lu', x, about) ? LU_PASSING[x][about] : LU_TALK[x][lu.talks[x] % LU_TALK[x].length];
                    lu.lines = text.split(' | ');
                }
            }
            this.ui.update();
        }
        // --- Short lines said out loud, drawn over whoever speaks. Only where the page can draw them
        // (overhead); elsewhere they stay in the panel. They take no game time.
        say(who, text) {
            (this.lines = this.lines || []).push({ who, text, left: Math.ceil((1.6 + text.length * 0.055) / 0.7) });
        }
        /** Moves the lines on, and drops those of whoever Cláudio has left behind. */
        sayNext() {
            const lines = this.lines || [];
            if (!lines.length)
                return;
            const far = x => Math.max(Math.abs(this.at(x).x - this.p.x), Math.abs(this.at(x).y - this.p.y));
            lines[0].left--;
            this.lines = lines.filter((l, i) => (i || l.left > 0) && this.visible(l.who) && far(l.who) <= 7);
            this.ui.update();
        }
        /** A regular greets Cláudio as he comes up, now and then, without stopping him. */
        hail() {
            if (this.chatter)
                return;
            const hailed = this.hailed = this.hailed || {};
            const x = NPCS.find(n => !this.refusing[n] && !this.fled[n] && this.visible(n) && this.min - (hailed[n] ?? -99) >= 10
                && Math.max(Math.abs(this.ent[n].x - this.p.x), Math.abs(this.ent[n].y - this.p.y)) <= 2);
            if (!x)
                return;
            hailed[x] = this.min;
            this.hello = { x, text: this.greeting(x), at: this.min };
            this.say(x, this.hello.text);
            this.ui.update();
        }
        /** Lu calls out a worry when he comes near and she is not busy with somebody. */
        luHail() {
            const lu = this.lu, at = this.ent.lu;
            if (this.chatter || lu.with || lu.trust < 45 || this.min - (lu.worried ?? -99) < 10 || !this.visible('lu') || Math.max(Math.abs(at.x - this.p.x), Math.abs(at.y - this.p.y)) > 2)
                return;
            lu.worried = this.min;
            lu.rest = Math.max(lu.rest, 4); // and waits for an answer
            this.hello = { x: 'lu', text: this.luWorry(), at: this.min };
            this.say('lu', this.hello.text);
            this.ui.update();
        }
        /** The first words of a conversation: those just called out, if any. */
        opening(x) {
            const said = this.hello;
            (this.hailed = this.hailed || {})[x] = this.min;
            this.hello = null;
            this.lines = [];
            return said && said.x === x && this.min - said.at < 2 ? said.text : this.greeting(x);
        }
        /** The line being said out loud between Lu and a regular, if any. */
        get chatter() {
            const lu = this.lu;
            if (lu.aside && this.visible('lu'))
                return { who: 'lu', text: lu.aside.text };
            if (this.lines?.length && this.visible(this.lines[0].who))
                return { who: this.lines[0].who, text: this.lines[0].text };
            if (!lu.with || !lu.lines || !this.visible('lu') || !this.visible(lu.with))
                return null;
            const turn = Math.floor((9 - lu.rest) / 2);
            return turn < lu.lines.length ? { who: turn % 2 ? lu.with : 'lu', text: lu.lines[turn] } : null;
        }
        async listenAmbient() {
            if (this.over || this.busy || LISTENING.has(this))
                return;
            const e = this.nearbyPair();
            if (!e)
                return;
            const pair = e.pair;
            // A save made while waiting for a reply must still allow this pair to be heard.
            const claims = pair.flatMap(x => x === 'lu' ? [] : this.w.testimony[x].saw).filter(c => !this.cards.some(k => k.id === c.id));
            const fb = { lines: pair[0] === 'lu' ? this.lu.lines.slice(0, 2) : PAIR_TALK[e.key] || pair.map((x, i) => AMBIENT_LOCAL[x][(this.ambientHeard.size + 1 + i) % 2]), id: claims[0]?.id || null, relationship: pair[0] === 'lu' ? "neutral" : this.strategy.actors[pair[0]].relations[pair[1]] < 35 || e.key === 'fiscal:guri' || e.key === 'fiscal:leitor' ? "tension" : "bond" };
            this.pay('listen');
            if (this.over)
                return;
            const rev = ++this.dialogRevision;
            // Over their heads, Cláudio stays free to move while they talk.
            const open = !!this.overhead;
            if (open) {
                this.ui.closeDialog();
                LISTENING.add(this);
                this.lines = [];
                if (this.voice)
                    this.say(pair[0], '…');
                this.ui.update();
            }
            else {
                this.busy = true;
                this.ui.dialog({ who: null, text: null, options: [], freePending: true });
            }
            const result = this.voice ? await Promise.race([Promise.resolve().then(() => this.voice(null, 'ambient', { pair, claims, lit: this.litCount(), relations: pair.includes('lu') ? [] : pair.map(x => ({ id: x, affinity: this.strategy.actors[x].relations[pair.find(y => y !== x)], suspicion: this.strategy.actors[x].suspicions[pair.find(y => y !== x)], pressure: this.strategy.actors[x].pressure })) }, fb)).catch(() => fb), new Promise(resolve => { if (!open) this.skipFree = () => resolve(fb); })]) : fb;
            LISTENING.delete(this);
            if (this.over || (!open && rev !== this.dialogRevision) || this.ui.active?.(this) === false)
                return;
            this.ambientHeard.add(e.key);
            if (!open) {
                this.busy = false;
                this.skipFree = null;
            }
            const r = result && Array.isArray(result.lines) && result.lines.length === 2 ? result : fb;
            // A model reply without a statement keeps the one the local version would have revealed.
            const c = claims.find(c => c.id === (r.id ?? fb.id));
            let text = pair.map((x, i) => `${nm(x)}: ${r.lines[i]}`).join('\n\n');
            if (c) {
                this.addCard(c, nm(c.speaker) + L("game.overheard_conversation_1241"));
                text += L("game.overheard_statement_1242") + nm(c.speaker) + ': ' + canonicalDeposition(c, c.speaker);
            }
            this.strategy.exchange(pair, RELATIONS.includes(r.relationship) ? r.relationship : fb.relationship, c);
            for (const x of pair.filter(x => x !== 'lu')) {
                const other = pair.find(y => y !== x);
                this.social.remember(x, L("game.conversation_with_1244") + nm(other), text);
            }
            this.ui.log(text, c ? 'clue' : 'npc');
            if (open) {
                this.lines = [];
                pair.forEach((x, i) => this.say(x, r.lines[i]));
                if (c)
                    this.say(c.speaker, canonicalDeposition(c, c.speaker));
                return this.ui.update();
            }
            this.ui.dialog({ who: null, text, options: [{ label: L("game.return_to_the_square_1246"), leave: true, fn: () => this.ui.closeDialog() }, ...pair.filter(x => this.adjacentAll().includes(x)).map(x => ({ label: L("game.talk_to_1247") + nm(x), fn: () => x === 'lu' ? this.talkLu() : this.talk(x) }))] });
            this.ui.update();
        }
        addCard(c, src) {
            const sig = c.k === 'claim' ? c.id : c.k + ':' + (c.x || '') + (c.shoe || '') + (c.color || '') + (c.smell || '') + (c.text || '');
            if (this.cards.find(o => o.sig === sig))
                return null;
            const card = Object.assign({}, c, { sig, n: ++this.ncard, src: src || '', at: this.clock });
            this.cards.push(card);
            if (this.socialWorld && c.k === 'claim')
                this.luNotice(card);
            return card;
        }
        hallucinate(speaker) {
            if (this.san >= 35 || Math.random() > 0.4)
                return;
            const others = NPCS.filter(n => n !== speaker);
            const b = this.w.w0 + Math.floor(Math.random() * (this.w.w1 - this.w.w0 + 1));
            const c = { k: 'claim', id: 'h' + this.ncard, kind: 'saw', speaker, subject: others[Math.floor(Math.random() * others.length)],
                node: NODE_IDS[Math.floor(Math.random() * NODE_IDS.length)], t0: b, t1: b, fake: true };
            this.addCard(c, nm(speaker));
        }
        get real() { return this.cards.filter(c => !c.fake); }
        has(k) { return this.real.some(c => c.k === k); }
        async speak(x, intent, d) {
            const fb = templateVoice(x, intent, d);
            return fb;
        }
        knownBy(x) {
            const t = this.w.testimony[x];
            return { claims: [...t.self, ...t.saw, ...(this.keyGot[x] && t.key ? [t.key] : [])], gap: t.gap };
        }
        /** E takes the first action: to pick up what lies here, then what the goal at the top asks for when it can be done
         *  here, then to talk, then the rest. */
        nearby() {
            const all = this.atHand();
            if (!this.story || this.stroll) return all;
            const first = [...new Set([...all[0]?.id === 'pick' ? ['pick'] : [], ...this.aims(all)])].map(a => all.find(o => o.id === a) || this.sniffing(a)).filter(Boolean);
            return [...first, ...all.filter(o => !first.includes(o))];
        }
        /** The ids that answer the goal: whoever or whatever its arrow points to, then what a place is there for. */
        aims(all) {
            this.aimed = null;
            this.nextLead();
            const to = this.aimed, main = all.filter(o => o.main).map(o => o.id);
            if (!to) return main;
            const same = o => o && o.x === to.x && o.y === to.y, d = Math.max(Math.abs(to.x - this.p.x), Math.abs(to.y - this.p.y));
            const item = this.items.find(i => !i.found && same(i));
            if (item) return d > 1 ? main : [item.how === 'dig' ? 'sniff' : 'pick'];
            const who = all.find(o => same(this.at(o.id)));
            if (who) return [who.id];
            const here = all.filter(o => o.thing);
            return [...main, ...(d <= 3 ? here.filter(o => o.hot) : []), ...(d <= 1 ? here : [])].map(o => o.id || o);
        }
        /** Christopher has a button of his own; he takes the first place only when the goal needs him. */
        sniffing(aim) {
            const [id, who] = aim.split(':');
            return id !== 'sniff' ? null : { id: aim, cost: 'sniff', fn: () => this.sniff(who),
                label: who ? fill(L('field.sniff_what'), { what: who === 'ground' ? L('field.footprint') : nm(who) }) : L('field.sniff') };
        }
        /** Something the player has put there on purpose: to take it back is not the first thing on offer. */
        laid(item) { return false; }
        /** Everything that can be done from this cell. What lies on the ground comes before the people nearby. */
        atHand() {
            const found = this.itemNear, heard = this.socialWorld && this.nearbyPair(), things = this.things(), talk = L("ui.talk_2239");
            const gap = x => { const p = this.at(x); return Math.hypot(p.x - this.p.x, p.y - this.p.y); };
            const guests = things.filter(t => t.talk), people = [
                ...this.adjacentAll().map(x => ({ id: x, label: talk + nm(x), far: gap(x) + (x === 'lu' ? 9 : 0), fn: () => x === 'lu' ? this.talkLu() : this.talk(x) })),
                ...guests.filter(t => !t.cost).map(t => ({ ...t, id: t.who, label: talk + t.label, far: gap(t.who) }))
            ].sort((a, b) => a.far - b.far);
            const pick = found ? [{ id: 'pick', label: Localization.tale('spy.pick'), fn: () => this.take(found) }] : [], last = found && this.laid(found);
            return [
                ...(last ? [] : pick),
                ...people,
                ...(last ? pick : []),
                ...things.filter(t => !t.talk).map(t => ({ ...t, id: t.label, thing: true })),
                ...(heard ? [{ id: 'listen', label: L("game.listen_to_1260") + heard.pair.map(nm).join(L("game.and_1261")), cost: 'listen', fn: () => this.listenAmbient() }] : []),
                ...(this.node ? [{ id: 'examine', label: L("ui.examine_2241") + NODES[this.node].shortName, cost: this.examineKind, fn: () => this.examine(this.node) }] : []),
                ...guests.filter(t => t.cost).map(t => ({ ...t, id: t.who, label: talk + t.label })),
                ...(this.visitor && !this.guests?.[this.visitor] ? [{ id: 'visitor', label: talk + nm(this.visitor), fn: () => this.talkVisitor() }] : []),
                ...(this.ghost ? [{ id: 'ghost', label: talk + nm(this.ghost), cost: 'ghost', fn: () => this.talkGhost() }] : [])
            ];
        }
        /** Does one of the things at hand: the first, or the one with this id if it is still there. */
        act(id) {
            if (this.over || this.busy)
                return;
            const all = this.nearby(), one = id ? all.find(o => o.id === id) : all[0];
            if (one)
                return one.fn();
            if (!id)
                this.ui.log(L("game.there_s_nothing_to_examine_here_1267"), 'dim');
        }
        get examineKind() { return this.node && this.isDark(NODES[this.node].q) ? 'grope' : 'examine'; }
        examine(n) {
            const w = this.w, dark = this.isDark(NODES[n].q);
            if (dark) {
                this.pay('grope');
                this.san -= 2;
                this.ui.log(L("game.too_dark_to_see_anything_your_heart_races_1269"), 'warn');
                this.checkDeath();
                return this.ui.update();
            }
            this.pay('examine');
            if (this.over || this.isDark(NODES[n].q))
                return;
            let got = false;
            if (n === w.S) {
                if (!this.found.obj) {
                    this.found.obj = true;
                    got = true;
                    this.addCard({ k: 'obj', name: w.object, node: n }, L("game.scene_1272"));
                    this.ui.log(`${L("game.hidden_1273")}${NODES[n].locationPhrase}: ${w.object}.`, 'clue');
                    this.san -= 4;
                }
                if (!this.found.peg) {
                    if (!this.tracksGone) {
                        this.found.peg = true;
                        got = true;
                        this.addCard({ k: 'peg', shoe: w.shoe[w.A], node: n }, L("game.scene_1278"));
                        this.ui.log(`${L("game.in_the_mud_nearby_fresh_footprints_from_1279")}${w.shoe[w.A]}.`, 'clue');
                    }
                    else if (!this.examined['peg']) {
                        this.examined['peg'] = true;
                        this.ui.log(L("game.if_there_were_footprints_here_the_drizzle_has_washed_t_1284"), 'dim');
                    }
                }
            }
            if (n === w.fragNode && !this.found.frg) {
                this.found.frg = true;
                got = true;
                this.addCard({ k: 'frg', color: w.color[w.A], node: n }, L("game.scene_1287"));
                this.ui.log(`${L("game.caught_on_the_1288")}${FRAG_SPOT[n]}${L("game.a_clothing_fiber_1289")}${w.color[w.A]}.`, 'clue');
            }
            if (!got)
                this.ui.log(pickR(FLAVOR[n]), 'dim');
            this.checkDeath();
            this.ui.update();
        }
        sniff(target) {
            if (this.over || this.busy)
                return;
            if (!this.affords('sniff'))
                return this.ui.log(L("game.not_enough_energy_even_to_hold_the_leash_1293"), 'warn');
            const w = this.w;
            const d = x => Math.max(Math.abs(this.ent[x].x - this.p.x), Math.abs(this.ent[x].y - this.p.y));
            const cands = ['lu', ...NPCS].filter(x => this.visible(x) && d(x) <= 1);
            if (!target && cands.length)
                return this.ui.dialog({ who: null, text: L("game.sniff_whom_1296"), options: [
                        ...cands.map(x => ({ label: nm(x), cost: 'sniff', fn: () => { this.ui.closeDialog(); this.sniff(x); } })),
                        { label: L("game.sniff_the_ground_1297"), cost: 'sniff', fn: () => { this.ui.closeDialog(); this.sniff('ground'); } },
                        { label: L("game.leave_1299"), leave: true, fn: () => this.ui.closeDialog() }
                    ] });
            const near = target === 'ground' ? null : target || cands[0];
            // Christopher needs a reason to approach a stranger. A witness can supply it.
            if (near && near !== 'lu' && this.socialWorld && !this.story && !this.seen[near]
                && !this.real.some(c => c.k === 'claim' && (c.subject === near || c.speaker === near)))
                return this.ui.log(fill(L('field.introduce'), { who: nm(near) }), 'hint');
            this.pay('sniff');
            if (this.over)
                return;
            if (near === 'lu')
                return this.ui.log(L("game.christopher_runs_up_to_lu_wags_his_tail_and_tries_to_l_1302"), 'dim');
            if (near) {
                const c = this.addCard({ k: 'snf', x: near, smell: w.smell[near], contact: w.contact[near] }, L("game.dog_1305"));
                this.sniffed[near] = true;
                this.ui.log(`${L("game.christopher_stretches_his_bearded_muzzle_toward_1306")}${nm(near)}${L("game.odor_of_1307")}${w.smell[near]}. ` + (w.contact[near] ? L("game.he_growls_softly_hair_standing_on_end_and_keeps_sniffi_1309") : L("game.he_wags_his_tail_and_soon_looks_for_something_else_to__1310")), c ? 'clue' : 'dim');
                return this.ui.update();
            }
            const n = this.node;
            if (n === w.S) {
                const c = this.addCard({ k: 'odr', smell: w.smell[w.A], node: n }, L("game.dog_1314"));
                this.found.odr = true;
                this.ui.log(`${L("game.christopher_circles_1315")}${NODES[n].locationPhrase}${L("game.stubborn_as_ever_the_scene_smells_of_1316")}${w.smell[w.A]}.`, c ? 'clue' : 'dim');
            }
            else if (n && n === w.fragNode && !this.found.frg)
                this.ui.log(L("game.christopher_scratches_the_ground_plants_his_paws_and_r_1320"), 'hint');
            else
                this.ui.log(pickR([L("game.christopher_sniffs_the_damp_air_sneezes_and_sniffs_aga_1322"), L("game.christopher_excitedly_chases_a_leaf_blown_along_by_the_1323"), L("game.christopher_perks_up_his_ears_shakes_his_wet_beard_and_1324"), L("game.christopher_insists_on_sniffing_the_same_corner_nothin_1325")]), 'dim');
            this.ui.update();
        }
        /** Up to two notes that he only imagined leave the diary. Returns the remark about it. */
        clearHead() {
            const fakes = this.cards.filter(c => c.fake).slice(0, 2);
            this.cards = this.cards.filter(c => !fakes.includes(c));
            return fakes.length ? `${L("game.the_smoke_settles_your_thoughts_1335")}${fakes.length}${L("game.false_note_s_vanish_from_the_diary_1336")}` : '';
        }
        useItem(type) {
            if (this.over || this.busy)
                return;
            if (type === 'monster') {
                if (!this.monster)
                    return this.ui.log(L("game.no_monster_left_1328"), 'warn');
                this.monster--;
                this.en = Math.min(100, this.en + 30);
                this.monsterUntil = this.min + 10;
                if (Localization.lead === 'lu') {
                    this.san = Math.min(100, this.san + 6);
                    this.ui.log(L("game.ice_cold_monster_ultra_white_30_energy_faster_steps_fo_1330") + this.clearHead(), 'item');
                    this.pay('monster');
                    this.checkDeath();
                    return this.ui.update();
                }
                this.san -= 4;
                this.ui.log(L("game.ice_cold_monster_ultra_white_30_energy_faster_steps_fo_1330"), 'item');
                this.pay('monster');
            }
            else {
                if (!this.cig)
                    return this.ui.log(L("game.no_cigarettes_left_1332"), 'warn');
                this.cig--;
                this.san = Math.min(100, this.san + 12);
                this.hp -= 4;
                this.emberUntil = this.min + 3;
                this.ui.log(L("game.you_light_a_cigarette_the_ember_glows_in_the_darkness__1334") + this.clearHead(), 'item');
                this.pay('cigarette');
            }
            this.checkDeath();
            this.ui.update();
        }
        talk(x) {
            if (this.socialWorld && !this.over) {
                for (const n of NPCS) {
                    if (n === x || this.refusing[n] || !this.visible(n) || Math.max(Math.abs(this.ent[n].x - this.p.x), Math.abs(this.ent[n].y - this.p.y)) > 4)
                        continue;
                    const st = this.strategy.actors[n];
                    if (st.lastObserved === x && this.min - (st.lastObservedAt ?? -99) < 5)
                        continue;
                    st.lastObserved = x;
                    st.lastObservedAt = this.min;
                    this.strategy.event(n, "observation", L("game.i_noticed_cl_udio_approaching_1340") + nm(x), x);
                }
            }
            if (this.refusing[x] && this.overhead) {
                this.ui.closeDialog();
                this.lines = [];
                this.say(x, REFUSAL[x]);
                this.ui.log(`${nm(x)}: ${REFUSAL[x]}`, 'npc');
                return this.ui.update();
            }
            if (this.refusing[x])
                return this.menuNPC(x);
            if (!this.socialWorld)
                this.observe(x);
            this.menuNPC(x, null);
        }
        observe(x) {
            const w = this.w;
            if (!this.seen[x]) {
                this.seen[x] = true;
                this.addCard({ k: 'vis', x, shoe: w.shoe[x], color: w.color[x] }, L("game.observation_1342"));
                this.ui.log(`${L("game.you_notice_1343")}${nm(x)}: ${w.shoe[x]}${L("game.clothing_1345")}${w.color[x]}.`, 'clue');
            }
        }
        qtext(x, kind) {
            const qt = this.qt || (this.qt = {});
            const key = x + ':' + kind;
            if (!qt[key]) {
                const w = this.w, T = FORMS_OF_ADDRESS[x];
                const c = { a: E.bLabel(w.w0), b: E.hhmm(E.blockTime(w.w1) + 5), locationPhrase: NODES[w.S].locationPhrase, h: w.time, victim: w.scenario.victim };
                const list = kind === 'self' ? IV(x)?.ask_self : kind === 'other' ? IV(x)?.ask_saw : null;
                qt[key] = kind === 'scene' ? fill(L('field.scene_' + x), c)
                    : list?.length ? list[ivHash(key + w.seed) % list.length] : pickR(QV[kind])(T.voc, T.pr, c);
            }
            return qt[key];
        }
        sceneSet(x) {
            const t = this.w.testimony[x], S = this.w.S, cb = this.w.cb;
            return t.saw.filter(c => (c.node === S || E.ADJ[S].includes(c.node)) && c.t0 <= cb + 1 && c.t1 >= cb - 1);
        }
        otherSet(x) { const sc = this.sceneSet(x); return this.w.testimony[x].saw.filter(c => !sc.includes(c)); }
        confrontables(x) { return this.real.filter(c => c.k === 'claim' && c.subject === x && c.speaker !== x && !(this.asked[x].conf || {})[c.id]); }
        // The document opens one case-specific conversation. This is a memory,
        // never an alibi or a way to learn the identity of the culprit.
        get paperLead() {
            const lead = Localization.story(this.w.scenario.id)?.inquiry;
            return lead && !this.asked[lead.who]?.paper && !this.refusing[lead.who]
                && this.items.some(i => i.id === 'case' && i.found) ? lead : null;
        }
        askPaper({ who, ask, answer }) {
            if (this.over || this.busy || this.paperLead?.who !== who) return;
            this.pay('topic');
            if (this.over) return;
            this.asked[who].paper = true;
            this.social.remember(who, ask, answer);
            this.addCard({ k: 'note', text: answer }, nm(who));
            this.menuNPC(who, answer, ask);
            this.ui.update();
        }
        /** What a night with a way of its own adds to the conversation (src/stakeout.js). */
        extras() { return []; }
        menuNPC(x, text, q) {
            if (this.over)
                return;
            if (this.refusing[x])
                return this.ui.dialog({ who: x, text: REFUSAL[x], options: [{ label: L("game.leave_1355"), leave: true, fn: () => this.ui.closeDialog() }], accusable: true });
            // Keep open leads up front. Opinions and small talk stay one level down.
            const a = this.asked[x] || (this.asked[x] = {}), o = [];
            const ask = kind => ({ label: this.qtext(x, kind), cost: 'question', fn: () => this.ask(x, kind) });
            const frg = this.real.find(c => c.k === 'frg');
            o.push(...this.extras(x));
            if (this.mended && this.torn.x === x && !this.torn.shown)
                o.push({ label: T('case.show'), cost: 'trade', fn: () => this.showNote(x), hot: true });
            const echo = this.echoOf(x);
            if (echo)
                o.push({ label: echo.ask, cost: 'topic', fn: () => this.hearEcho(x), hot: true });
            if (this.board.locked && this.board.suspect === x)
                o.push({ label: L("game.confront_with_evidence_1380"), cost: 'confront', fn: () => this.confront(x), hot: true });
            const lead = this.paperLead;
            if (lead?.who === x)
                o.push({ label: lead.ask, hot: true, cost: 'topic', fn: () => this.askPaper(lead) });
            if (!a.victim && this.socialWorld && Localization.story(this.w.scenario.id) && !this.talked?.[x + '.victim'])
                o.push({ label: this.qtext(x, 'victim'), cost: 'victim', fn: () => this.askVictim(x) });
            const witnessed = this.sceneSet(x).length;
            for (const kind of (witnessed ? ['scene', 'self', 'other'] : ['self', 'other', 'scene']))
                if (!a[kind] && (kind !== 'other' || (witnessed ? a.scene : a.self) && this.unrecorded(this.otherSet(x)).length))
                    o.push(ask(kind));
            if (frg && !a.frg && a.frgTry !== this.fiberSig(x))
                o.push({ label: `${L("game.show_the_fiber_1375")}${frg.color}${L("game.fiber_after_color")}`, cost: 'fiber', fn: () => this.showFrag(x, frg) });
            if (this.confrontables(x).length)
                o.push({ label: L("game.challenge_with_a_diary_statement_1372"), fn: () => this.menuConfrontClaim(x) });
            // A confidence opens a way to the same evidence without pressure or gifts.
            if (!this.dealt[x] && (this.interview === 'trust' || a.paper) && (a.self || a.scene)) {
                const label = L('field.trust_' + x);
                o.push({ label, cost: 'topic', hot: true, fn: () => {
                    this.pay('topic');
                    if (this.over) return;
                    const reply = this.confession(x, label);
                    this.social.remember(x, label, reply);
                    this.menuNPC(x, reply, label);
                } });
            }
            if (!this.dealt[x] && a.self && a.scene)
                o.push({ label: L("game.insist_6_en_1373"), cost: 'insist', fn: () => this.press(x) });
            o.push({ label: L("game.free_conversation_1377"), cost: 'free', fn: () => this.ui.freeAsk(x), hot: true });
            o.push({ label: L("game.more_subjects"), fn: () => this.menuMore(x) });
            o.push({ label: L("game.leave_1381"), leave: true, fn: () => this.ui.closeDialog() });
            this.ui.dialog({ who: x, q, text: text || (this.strategy.actors[x].pressure >= 20 && tacticReaction(x, { tactic: this.strategy.actors[x].tactic })) || this.opening(x), options: o, accusable: true });
        }
        menuMore(x) {
            if (this.over || this.busy || this.refusing[x] || !this.adjacentAll().includes(x))
                return;
            const a = this.asked[x] || (this.asked[x] = {}), o = [];
            if (!a.victim && !(this.socialWorld && Localization.story(this.w.scenario.id)))
                o.push({ label: this.qtext(x, 'victim'), cost: 'victim', fn: () => this.askVictim(x) });
            if (this.aboutTargets(x).length)
                o.push({ label: L("game.ask_about_someone_else_1370"), fn: () => this.menuAbout(x) });
            if (this.opinionTargets(x).length)
                o.push({ label: L("game.hear_impressions_of_others_1_min_1371"), fn: () => this.menuOpinions(x) });
            if (!a.banter)
                o.push({ label: VOICES[x].topic, cost: 'topic', fn: () => this.askBanter(x) });
            o.push({ label: L("game.back_1383"), leave: true, fn: () => this.menuNPC(x) });
            this.ui.dialog({ who: x, text: L("game.more_subjects_with") + nm(x) + '.', accusable: true, options: o });
        }
        opinionTargets(x) { const a = this.asked[x] || (this.asked[x] = {}); return NPCS.filter(n => n !== x && a.opinion?.[n] !== this.strategy.opinion(x, n)); }
        aboutClaims(x, n) { const t = this.w.testimony[x]; return [...t.saw, ...(this.keyGot[x] && t.key ? [t.key] : [])].filter(c => c.subject === n); }
        unrecorded(claims) { return claims.filter(c => !this.real.some(k => k.id === c.id)); }
        aboutSig(x, n) { return this.aboutClaims(x, n).map(c => c.id).join('|'); }
        aboutTargets(x) { const a = this.asked[x] || (this.asked[x] = {}); return NPCS.filter(n => n !== x && this.unrecorded(this.aboutClaims(x, n)).length && a.about?.[n] !== this.aboutSig(x, n)); }
        fiberSig(x) { const s = this.fiberSupport(x); return s ? (s.sig || s.id || '') : ''; }
        menuOpinions(x) { if (this.over || this.busy || this.refusing[x] || !this.adjacentAll().includes(x))
            return; this.ui.dialog({ who: x, text: L("game.whose_personal_impressions_do_you_want_to_hear_this_is_1382"), options: [...this.opinionTargets(x).map(n => ({ label: nm(n), cost: 'opinion', fn: () => this.askOpinion(x, n) })), { label: L("game.back_1383"), leave: true, fn: () => this.menuNPC(x) }] }); }
        askOpinion(x, n) { if (this.over || this.busy || this.refusing[x] || !this.adjacentAll().includes(x) || !NPCS.includes(n) || n === x)
            return; this.pay('opinion'); if (this.over)
            return; const q = L("game.what_s_your_impression_of_1384") + nm(n) + '?', text = L("game.personal_impression_not_testimony_1386") + this.strategy.opinion(x, n), a = this.asked[x] || (this.asked[x] = {}); (a.opinion = a.opinion || {})[n] = this.strategy.opinion(x, n); this.strategy.event(x, "question", L("game.question_about_relationships_1388")); this.social.remember(x, q, text); this.menuNPC(x, text, q); }
        askBanter(x) {
            this.asked[x].banter = true;
            this.pay('topic');
            if (this.over)
                return;
            this.converse(x, VOICES[x].topic, 'banter', { claims: [] });
        }
        async converse(x, q, intent, d, after) {
            this.ui.log(`${nm('me')}: ${q}`, 'me');
            this.busy = true;
            this.ui.dialog({ who: x, q, text: null, options: [] });
            const revision = this.dialogRevision;
            const txt = await this.speak(x, intent, Object.assign({ q }, d));
            if (revision !== this.dialogRevision || this.over)
                return;
            this.busy = false;
            if (after)
                after();
            this.social.remember(x, q, txt);
            this.menuNPC(x, txt, q);
        }
        async ask(x, intent) {
            if (!this.affords('question'))
                return this.menuNPC(x, L("game.you_re_too_exhausted_a_monster_might_help_1393"));
            const t = this.w.testimony[x], a = this.asked[x];
            const first = !a[intent];
            a[intent] = true;
            this.pay('question');
            if (this.over)
                return;
            this.observe(x);
            if (first)
                this.strategy.event(x, "interrogation", L("game.question_about_1395") + (intent === 'self' ? L("game.my_movements_1397") : L("game.what_i_observed_1398")));
            const claims = intent === 'self' ? t.self : intent === 'scene' ? this.sceneSet(x) : this.unrecorded(this.otherSet(x));
            if (first) {
                claims.forEach(c => this.addCard(c, nm(x)));
                if (intent !== 'self')
                    this.hallucinate(x);
            }
            this.converse(x, this.qtext(x, intent), intent, { claims, gap: intent === 'self' ? t.gap : null });
        }
        menuAbout(x) {
            const opts = this.aboutTargets(x).map(n => ({ label: `${L("game.and_1403")}${nm(n)}? ${language === "en" ? "Did you" : cap(FORMS_OF_ADDRESS[x].pr)}${L("game.notice_1405")}${n === 'tereza' ? L("game.her_1407") : L("game.him_1408")}?`, cost: 'about', fn: () => this.askAbout(x, n) }));
            opts.push({ label: L("game.back_1410"), leave: true, fn: () => this.menuNPC(x, '...') });
            this.ui.dialog({ who: x, text: L("game.who_is_cl_udio_asking_about_1_en_1_min_1412"), options: opts });
        }
        askAbout(x, n) {
            if (!this.affords('about'))
                return this.menuNPC(x, L("game.you_re_out_of_energy_1413"));
            const a = this.asked[x] || (this.asked[x] = {});
            a.about = a.about || {};
            this.pay('about');
            if (this.over)
                return;
            const claims = this.unrecorded(this.aboutClaims(x, n)), sig = this.aboutSig(x, n), fresh = a.about[n] !== sig;
            if (fresh)
                this.strategy.event(x, "question", L("game.cl_udio_asked_about_1415") + nm(n), n);
            if (fresh) {
                a.about[n] = sig;
                claims.forEach(c => this.addCard(c, nm(x)));
            }
            this.converse(x, `${L("game.and_1416")}${nm(n)}? ${language === "en" ? "Did you" : cap(FORMS_OF_ADDRESS[x].pr)}${L("game.notice_1418")}${n === 'tereza' ? L("game.her_1420") : L("game.him_1421")}?`, 'about', { claims, target: n });
        }
        askVictim(x) {
            (this.asked[x] || (this.asked[x] = {})).victim = true;
            this.pay('victim');
            if (this.over)
                return;
            const text = this.socialWorld && Localization.story(this.w.scenario.id) ? this.smallTalk(x, 'victim') : this.tie[x];
            this.converse(x, this.qtext(x, 'victim'), 'victim', { claims: [], text });
        }
        menuConfrontClaim(x) {
            const opts = this.confrontables(x).map(c => ({ label: `#${c.n}: ${nm(c.speaker)}${L("game.said_that_1430")}${x === 'guri' ? L("game.saw_you_1432") : L("game.saw_1433") + FORMS_OF_ADDRESS[x].pr} ${NODES[c.node].locationPhrase} ${E.spanShort(c.t0, c.t1)}`, cost: 'challenge', fn: () => this.confrontClaim(x, c) }));
            opts.push({ label: L("game.back_1437"), leave: true, fn: () => this.menuNPC(x, '...') });
            this.ui.dialog({ who: x, text: L("game.which_statement_does_cl_udio_present_2_en_2_min_1439"), options: opts });
        }
        confrontClaim(x, c) {
            if (!this.affords('challenge'))
                return this.menuNPC(x, L("game.you_re_out_of_energy_1440"));
            const w = this.w, a = this.asked[x];
            (a.conf = a.conf || {})[c.id] = true;
            this.pay('challenge');
            if (this.over)
                return;
            this.strategy.event(x, "contradiction", L("game.cl_udio_presented_a_statement_from_1442") + nm(c.speaker), c.speaker);
            this.strategy.hear(x, c);
            const q = `${nm(c.speaker)}${L("game.said_that_1444")}${x === 'guri' ? L("game.saw_you_1446") : L("game.saw_1447") + FORMS_OF_ADDRESS[x].pr} ${NODES[c.node].locationPhrase} ${E.spanLabel(c.t0, c.t1)}${L("game.is_that_true_1450")}`;
            let isTrue = true;
            for (let b = c.t0; b <= c.t1; b++)
                if (w.pos[x][b] !== c.node)
                    isTrue = false;
            const mine = w.testimony[x].self;
            const clash = mine.some(m => E.contradicts(m, c)) || (c.node === w.S && c.t0 <= w.cb && c.t1 >= w.cb);
            let text, extra, note = null, times = [];
            if (x === w.A && isTrue && clash) {
                text = IV(x)?.caught?.length ? pickR(IV(x).caught) : pickR([L("game.swallows_nervously_must_have_confused_me_with_someone__1451"), `"${nm(c.speaker)}${L("game.that_person_sees_things_i_no_it_wasn_t_me_1453")}`]);
                extra = L("game.you_were_caught_in_a_contradiction_deny_it_nervously_a_1454");
                note = `${nm(x)}${L("game.faltered_upon_hearing_statement_1456")}${c.n}${L("game.from_1457")}${nm(c.speaker)}.`;
                this.san -= 1;
                this.checkDeath();
                if (this.over)
                    return;
            }
            else if (isTrue) {
                text = IV(x)?.confirm?.length ? pickR(IV(x).confirm) : pickR([L("game.yes_i_passed_by_so_what_1459"), L("game.right_i_was_there_1460"), L("game.i_was_there_sure_i_didn_t_hide_it_1461")]);
                extra = L("game.confirm_naturally_that_you_were_there_without_adding_f_1462");
            }
            else {
                const real = w.testimony[x].self.find(m => m.t0 <= c.t1 && m.t1 >= c.t0) || { node: w.pos[x][c.t0], t0: c.t0, t1: c.t0 };
                text = IV(x)?.deny?.length ? ivFill(pickR(IV(x).deny), { place: NODES[real.node].locationPhrase, when: E.spanLabel(real.t0, real.t1) }) : `${L("game.a_lie_1463")}${E.spanLabel(real.t0, real.t1).replace(/^./, s => s.toUpperCase())}${L("game.i_was_1464")}${NODES[real.node].locationPhrase}${L("game.whoever_told_you_that_is_making_things_up_1465")}`;
                extra = `${L("game.deny_firmly_and_indignantly_say_you_were_1466")}${NODES[real.node].locationPhrase} ${E.spanLabel(real.t0, real.t1)}.`;
                times = [E.bLabel(real.t0), E.hhmm(E.blockTime(real.t1) + 5)];
                note = `${nm(x)}${L("game.firmly_denied_statement_1470")}${c.n}${L("game.from_1471")}${nm(c.speaker)}${L("game.and_seemed_sincere_1472")}`;
            }
            this.converse(x, q, 'confront', { claims: [], text, extra, times }, () => {
                if (note) {
                    this.addCard({ k: "note", text: note }, L("game.reaction_1475"));
                    this.ui.log(note, 'clue');
                }
            });
        }
        press(x) {
            if (!this.affords('insist'))
                return this.menuNPC(x, L("game.you_don_t_have_the_energy_to_insist_right_now_1477"));
            this.pay('insist');
            if (this.over)
                return;
            this.strategy.event(x, "pressure", L("game.cl_udio_insisted_on_getting_information_1479"));
            if (!this.dealt[x]) {
                if (this.social.states[x].irritation >= this.pressLimit()) {
                    this.san -= 1;
                    this.checkDeath();
                    if (this.over)
                        return;
                    return this.menuNPC(x, `${nm(x)}${as(x, L("game.crosses_their_arms_1481"))}${VOICES[x].pressure}"`);
                }
                const phys = this.real.filter(c => ['obj', 'peg', 'frg', 'odr'].includes(c.k));
                const opts = [];
                const gift = Localization.lead === 'lu' && this.socialWorld ? 'monster' : 'cig';
                if (this[gift] > 0)
                    opts.push({ label: L("game.offer_a_cigarette_1487"), cost: 'trade', fn: () => { this[gift]--; this.confide(x, L("game.the_cigarette_disappears_into_the_coat_pocket_1488")); } });
                if (phys.length)
                    opts.push({ label: L("game.show_a_physical_clue_1489"), cost: 'trade', fn: () => this.confide(x, L("game.their_expression_changes_at_the_sight_of_the_clue_1490")) });
                opts.push({ label: L("game.let_it_go_1491"), leave: true, fn: () => this.menuNPC(x, L("game.all_right_then_1492")) });
                return this.ui.dialog({ who: x, text: `${nm(x)}${L("game.looks_away_i_can_tell_you_something_but_there_s_a_pric_1494")}`, options: opts });
            }
            this.san -= 1;
            this.checkDeath();
            if (!this.over)
                this.menuNPC(x, VOICES[x].pressure);
        }
        showFrag(x, frg) {
            const w = this.w;
            this.pay('fiber');
            if (this.over)
                return;
            // The option leaves the menu after a shrug and comes back only once another note backs
            // the fiber up; it is spent by a conclusive reaction or a mismatch of colour.
            const a = this.asked[x] || (this.asked[x] = {});
            if (w.color[x] !== frg.color) {
                a.frg = true;
                return this.menuNPC(x, `${nm(x)}${L("game.looks_at_the_fiber_1496")}${frg.color}${L("game.fiber_after_color")}${as(x, L("game.and_opens_their_coat_it_s_1497"))}${w.color[x]}${L("game.that_s_not_mine_1498")}`);
            }
            // The fiber alone never closes the case: the wearer only falters when another piece of
            // evidence in the diary already points to them, and the player must still accuse.
            const support = this.fiberSupport(x);
            if (!support) {
                a.frgTry = this.fiberSig(x);
                return this.menuNPC(x, `${nm(x)}${L("game.fiber_shrugs_a")}${frg.color}${L("game.fiber_after_color")}${L("game.fiber_shrugs_b")}`);
            }
            a.frg = true;
            const note = `${nm(x)}${L("game.fiber_falter_note_a")}${frg.color}${L("game.fiber_after_color")}${L("game.fiber_falter_note_b")}${support.n}).`;
            this.addCard({ k: "note", text: note }, L("game.reaction_1475"));
            this.ui.log(note, 'clue');
            this.ui.log(L("game.fiber_accuse_hint"), 'hint');
            this.menuNPC(x, `${nm(x)}${as(x, L("game.takes_a_step_back_their_hand_goes_to_the_tear_in_their_1724"))}${frg.color}${L("game.fiber_falter_speech")}`);
        }
        // A real diary note, other than the fiber, that independently points to x.
        fiberSupport(x) {
            const cs = this.real, vis = cs.find(c => c.k === 'vis' && c.x === x), snf = cs.find(c => c.k === 'snf' && c.x === x);
            return cs.find(c => c.k === 'snf' && c.x === x && c.contact)
                || (vis && cs.find(c => c.k === 'peg' && c.shoe === vis.shoe))
                || (snf && cs.find(c => c.k === 'odr' && c.smell === snf.smell))
                || cs.find(c => c.k === 'claim' && c.speaker === x && cs.some(o => o.k === 'claim' && o.speaker !== x && E.contradicts(c, o)))
                || null;
        }
        collectKey(x) {
            if (this.over || this.keyGot[x] || !this.w.testimony[x].key)
                return null;
            this.keyGot[x] = true;
            this.dealt[x] = true;
            const k = this.w.testimony[x].key;
            this.addCard(k, nm(x) + L("game.trade_1499"));
            this.pay('trade');
            return k;
        }
        confession(x, via) {
            this.dealt[x] = true;
            const k = this.story ? null : this.w.testimony[x].key; // in a clear crime nobody has a second statement
            if (k && !this.keyGot[x]) {
                this.keyGot[x] = true;
                this.addCard(k, nm(x) + ' (' + via + ')');
                return templateVoice(x, 'key', { claims: [k] });
            }
            const s = this.w.secret[x];
            if (s && !this.secretGot[x]) {
                this.secretGot[x] = true;
                this.addCard({ k: "note", text: `${nm(x)}${L("game.confided_i_1505")}${s}${L("game.claims_it_has_nothing_to_do_with_the_death_1506")}` }, nm(x) + ' (' + via + ')');
                const pre = pickR(IV(x)?.secret?.length ? IV(x).secret : VOICES[x].key);
                return (/\s$/.test(pre) ? pre : pre + ' ') + `${L("game.i_1509")}${s}${L("game.but_that_has_nothing_to_do_with_the_death_you_know_1510")}`;
            }
            return pickR(VOICES[x].empty);
        }
        confide(x, intro) {
            if (this.over)
                return;
            this.pay('trade');
            if (this.over)
                return;
            const txt = this.confession(x, L("game.trade_1511"));
            this.social.remember(x, L("game.come_on_tell_me_what_you_know_1512"), txt);
            this.menuNPC(x, intro + ' ' + txt);
        }
        /** Who answers small talk: the companion has the lines of whoever they are. */
        talker(x) { return x === 'lu' && Localization.lead === 'lu' ? 'me' : x; }
        /** A line of x on a subject, in turn; their own story comes in order and asks for trust. */
        smallTalk(x, topic) {
            // A question about a named regular has no dedicated reply from the companion.
            if (!Localization.talk(this.talker(x), topic).length)
                topic = 'unknown';
            const who = this.talker(x), lines = Localization.talk(who, topic), said = this.talked = this.talked || {}, key = `${x}.${topic}`;
            const n = said[key] || 0, trust = x === 'lu' ? this.lu.trust : this.social.states[x].trust;
            let line;
            if (topic === 'life') {
                if (n < lines.length && trust < LIFE_TRUST[n])
                    return Localization.talk(who, 'wait')[0];
                line = lines[n % lines.length];
            }
            else
                line = lines[(n + this.w.seed) % lines.length];
            // First what this case makes of them.
            if (topic === 'victim' && !n && this.socialWorld)
                line = Localization.story(this.w.scenario.id)?.says[x] || line;
            said[key] = n + 1;
            // Whoever is asked about something other than the crime warms up a little, once for each subject.
            if (!n && x !== 'lu' && topic !== 'unknown')
                this.social.states[x].trust = clamp(this.social.states[x].trust + 3);
            return line.replace('{victim}', this.w.scenario.victim);
        }
        /** Subjects not yet touched with x, to suggest beside the text box; their own story stays while it goes on. */
        talkIdeas(x, count = 4) {
            const said = this.talked || {}, all = Object.keys(TOPIC_QUESTIONS), open = all.filter(t => t === 'life' ? (said[x + '.life'] || 0) < 4 : !said[`${x}.${t}`]);
            return open.slice(0, count).map(t => TOPIC_QUESTIONS[t]);
        }
        async askFree(x, q) {
            if (this.over || this.busy || !NPCS.includes(x) || this.refusing[x] || !this.adjacentAll().includes(x))
                return;
            q = String(q || '').trim().slice(0, 300);
            if (!q)
                return;
            this.pay('free');
            if (this.over)
                return;
            const revision = ++this.dialogRevision, claims = this.knownBy(x).claims;
            this.strategy.event(x, ["pressure", "hostility"].includes(localApproach(q)) ? "pressure" : "question", nm('me') + ': ' + q);
            const testimony = testimonyFor(x, q), rough = ["pressure", "hostility"].includes(localApproach(q));
            const subject = rough ? null : topicOf(x, q, this.w.scenario.victim), seen = R("game.rule_seen").test(norm(q));
            // "Whom do you support?" is not a question about that night; "who saw the Leitor?" asks for more than an opinion of them.
            const ids = !seen && testimony !== 'required' && ['football', 'food', 'love', 'dog', 'ghost', 'life', 'weather', 'thanks'].includes(subject) ? [] : testimonyIds(x, q, claims, localIds(x, q, claims));
            const topic = ids.length || seen && NPCS.includes(subject) ? null : subject;
            const fb = { speech: ids.length ? VOICES[x].prefix[0] + L("game.let_s_take_it_one_step_at_a_time_1520") : topic ? this.smallTalk(x, topic) : seen && subject ? templateVoice(x, 'saw', {}) : rough ? VOICES[x].greet[0] : VOICES[x].match.test(q) ? templateVoice(x, 'banter', {}) : this.smallTalk(x, 'unknown'), ids, approach: localApproach(q), ...this.strategy.fallback(x, q, this.litCount()) };
            this.ui.log(`${nm('me')}: ${q}`, 'me');
            this.busy = true;
            this.ui.dialog({ who: x, q, text: null, options: [], freePending: true });
            const result = this.voice ? await Promise.race([Promise.resolve().then(() => this.voice(x, 'free', { q, claims, testimony, tie: this.tie[x], social: this.social.context(x), strategy: this.strategy.context(x, q), scenario: this.w.scenario }, fb)).catch(() => fb), new Promise(resolve => { this.skipFree = () => resolve(fb); })]) : fb;
            if (revision !== this.dialogRevision || this.over)
                return;
            this.skipFree = null;
            this.busy = false;
            const reply = result && typeof result === 'object' && APPROACHES.includes(result.approach) ? result : fb;
            const chosen = reply === fb ? ids : testimonyIds(x, q, claims, reply.ids);
            const selected = claims.filter(c => chosen.includes(c.id)).slice(0, 3);
            this.social.apply(x, q, reply.approach, this.litCount(), this.rapport());
            const plan = this.strategy.commit(x, q, reply, this.litCount());
            if (plan.fresh) {
                const s = this.social.states[x];
                s.cooperation = clamp(s.cooperation + (plan.tactic === "cooperate" ? 2 : plan.tactic === "reserve" ? -2 : 0));
            }
            const diversion = !(topic && !NPCS.includes(topic)) && plan.tactic === "deflect" && plan.target && OPINION_WORDS.test(norm(q)) ? L("game.personal_impression_not_testimony_perhaps_it_s_worth_t_1530") + nm(plan.target) + L("game.it_s_only_an_impression_1531") : '';
            let unlocked = null, confided = '';
            if (!["hostility", "pressure"].includes(reply.approach) && !["hostility", "pressure"].includes(localApproach(q)) && asksInfo(q) && this.social.ready(x) && !this.dealt[x]) {
                const k = this.w.testimony[x].key;
                if (k && !this.keyGot[x]) {
                    unlocked = k;
                    this.keyGot[x] = true;
                    this.dealt[x] = true;
                    selected.push(k);
                }
                else
                    confided = this.confession(x, L("game.persuasion_1538"));
            }
            selected.forEach(c => this.addCard(c, nm(x) + (c === unlocked ? L("game.persuasion_1539") : '')));
            const facts = selected.length ? L("game.recorded_statement_1541") + selected.map(c => canonicalDeposition(c, x)).join('\n') : '';
            const response = L("game.reaction_1544") + (reply === fb ? fb.speech : freshOpening(String(reply.speech || fb.speech), this.social.states[x].memory)) + (reply === fb && !topic && tacticReaction(x, plan) ? ' ' + tacticReaction(x, plan) : '') + diversion + (unlocked ? '\n\n' + VOICES[x].key[0] + L("game.you_ve_earned_my_trust_1548") : '') + (confided ? L("game.you_ve_earned_my_trust_1550") + confided : '') + facts;
            this.social.remember(x, q, response);
            this.ui.update();
            this.menuNPC(x, response, q);
        }
        /** Lu knows the whole diary: whatever Cláudio wrote down, he has told her. */
        get luDiary() { return this.cards.map(publicSnapshot); }
        luNear() { return !this.over && !this.busy && this.adjacentAll().includes('lu'); }
        talkLu(item) {
            const opts = [...this.luExtras(),
                { label: L("game.lu_opt_think"), cost: 'think', fn: () => this.luThink(), hot: true },
                { label: L("game.lu_opt_mind"), cost: 'mind', fn: () => this.luMind() },
                { label: L("game.lu_opt_free"), cost: 'free', fn: () => this.ui.freeAsk('lu') },
                { label: L("game.leave_1560"), leave: true, fn: () => this.ui.closeDialog() },
            ];
            this.ui.dialog({ who: 'lu', item, text: this.luText || this.luOpening(), options: opts });
            this.luText = null;
        }
        /** What only this case has to ask of the companion. */
        luExtras() { return []; }
        /** The next worry; none comes twice before all have come. */
        luWorry() {
            const lu = this.lu;
            if (!lu.worries?.length)
                lu.worries = this.luRng.shuffle(LU_WORRIES.map((_, i) => i));
            return LU_WORRIES[lu.worries.pop()];
        }
        /** She starts with a worry of hers, said when he comes up or now, and then turns to the case. */
        luOpening() {
            const said = this.hello?.x === 'lu' && this.min - this.hello.at < 2 ? this.hello.text : null;
            if (this.lu.trust < 45 || !said && this.min - (this.lu.worried ?? -99) < 3)
                return this.luGreeting();
            this.lu.worried = this.min;
            this.hello = null;
            this.lines = [];
            return `"${said || this.luWorry()} ${pickR(LU_PIVOTS)}"\n\n${this.luGreeting()}`;
        }
        luGreeting() {
            if (this.lu.trust < 30)
                return L("game.lu_doesn_t_even_look_at_you_1565");
            if (this.lu.trust < 45)
                return L("game.lu_crosses_her_arms_what_is_it_1564");
            const fresh = this.cards.length > this.lu.read, last = this.cards[this.cards.length - 1];
            this.lu.read = this.cards.length;
            return !last ? L("game.lu_greet_empty") : fresh ? fill(L("game.lu_greet_fresh"), { note: publicLabel(last), n: last.n }) : this.weather && this.passing('me', 'lu', this.weather) ? L(`game.lu_greet_${this.weather}`)
                : pickR([L("game.lu_greet_1"), L("game.lu_greet_2"), L("game.lu_greet_3")]);
        }
        luRemember(q, reply) { this.lu.memory.push({ q: String(q).slice(0, 300), reply: String(reply).slice(0, 900) }); if (this.lu.memory.length > 18)
            this.lu.memory.shift(); }
        /** Pairs of notes that cannot both be true, those about her suspect first. */
        luClashes() {
            const cs = this.luDiary.filter(c => c.k === 'claim'), out = [], who = this.lu.suspect;
            cs.forEach((a, i) => cs.slice(i + 1).forEach(b => {
                if (a.speaker !== b.speaker && E.contradicts(a, b))
                    out.push({ key: a.n + ':' + b.n, a, b, weight: (a.subject === who ? 2 : 0) + (a.kind === 'self' || b.kind === 'self' ? 1 : 0) });
            }));
            return out.sort((p, q) => q.weight - p.weight);
        }
        luClashText({ a, b }, again) {
            return fill(again ? L("game.lu_clash_again") : L("game.lu_clash"), { a: publicLabel(a), b: publicLabel(b), n: a.n, m: b.n });
        }
        /** She remarks on a new note that contradicts an old one, if she is close enough to talk. */
        luNotice(card) {
            const at = this.ent.lu;
            if (this.over || Math.max(Math.abs(at.x - this.p.x), Math.abs(at.y - this.p.y)) > 4)
                return;
            const old = this.cards.find(c => c !== card && c.speaker !== card.speaker && E.contradicts(c, card));
            if (old)
                this.ui.log(fill(L("game.lu_aside"), { n: old.n, m: card.n }), 'npc');
        }
        luHunchText(commit = true) {
            const h = luHunch(this.luDiary, this.lu.bias, this.refusing);
            if (!h)
                return L("game.lu_hunch_none");
            const before = this.lu.suspect, lead = before === h.x ? L("game.lu_hunch_same") : before ? L("game.lu_hunch_changed") : L("game.lu_hunch_first");
            if (commit)
                this.lu.suspect = h.x;
            const gut = [L("game.lu_reason_gut_1"), L("game.lu_reason_gut_2"), L("game.lu_reason_gut_3")];
            return fill(lead, named(h.x)) + (h.why || gut[NPCS.indexOf(h.x) % gut.length]) + L("game.lu_hunch_doubt");
        }
        /** One next step, from what the diary still lacks. */
        luNextText() {
            const { kind, who, n, place } = this.nextMove();
            return fill(L("game.lu_next_" + kind), { ...(who ? named(who) : {}), n, place });
        }
        // Store only text, never callback closures, so a save can reopen at the same line.
        get sceneBusy() { return !!this.pagesToRead?.length; }
        sceneLines(lines) {
            const pages = lines.filter(Boolean);
            if (!Object.hasOwn(this.ui, 'scene')) {
                pages.forEach(text => this.ui.log(text, 'npc'));
                return;
            }
            (this.pagesToRead ||= []).push(...pages);
            this.ui.scene();
        }
        // A direction is always relative to the player, including a moving witness.
        bearing(at) {
            if (!at || at.x == null) return '';
            this.aimed = at;
            const dx = at.x - this.p.x, dy = at.y - this.p.y;
            if (Math.max(Math.abs(dx), Math.abs(dy)) <= 1) return ' · ' + L('field.here');
            return this.ui.arrow?.(dx, dy) || '';
        }
        leadTo(x, action = 'talk') {
            return fill(L('field.' + action), { who: nm(x) }) + this.bearing(this.at(x));
        }
        nextLead() {
            if (this.story) return this.goal;
            if (this.board.locked) return this.leadTo(this.board.suspect, 'confront');
            const guest = E.CAST[this.w.scenario.id]?.[0];
            if (this.guests[guest]?.here && (!this.interview || this.interview === 'listening')
                && Localization.interview(this.w.scenario.id) && !this.real.some(c => c.k === 'claim'))
                return this.leadTo(guest);
            const paper = this.paperLead;
            if (paper) return this.leadTo(paper.who, 'paper');
            const s = NODES[this.w.S];
            if (!this.found.obj && !this.isDark(s.q))
                return fill(L('field.examine'), { place: s.shortName }) + this.bearing({ x:s.c[0], y:s.c[1] });
            const cards = this.real;
            const real = new Set(cards.map(c => c.n));
            const clashes = this.luClashes().filter(({ a, b }) => real.has(a.n) && real.has(b.n));
            const evidence = cards.filter(c => ['peg', 'frg', 'snf', 'odr'].includes(c.k));
            const ready = clashes.find(({ a, b }) => [a.speaker, b.speaker].some(x =>
                NPCS.includes(x) && !this.refusing[x] && evidence.some(e => E.validateBoard(this.w, cards, x, a, b, e).ok)));
            if (ready) return fill(L('field.board'), { a: ready.a.n, b: ready.b.n });
            if (clashes.length && !this.found.odr && !this.isDark(s.q))
                return fill(L('field.dig'), { place: s.shortName }) + this.bearing({ x:s.c[0], y:s.c[1] });
            const missing = this.unheard();
            const next = missing.find(x => this.real.some(c => c.k === 'claim' && c.subject === x && c.speaker !== x)) || missing[0];
            if (next) return this.leadTo(next, 'hear');
            const pending = NPCS.find(x => !this.refusing[x] && !this.dealt[x]);
            return pending ? this.leadTo(pending, 'press') : L('field.review');
        }
        /** What Cláudio's diary asks for now: a kind of move, and for some of them a person or a place. */
        nextMove() {
            const S = this.w.S, place = NODES[S].locationPhrase, open = !this.isDark(NODES[S].q);
            const missing = this.unheard();
            const h = luHunch(this.luDiary, this.lu.bias, this.refusing);
            if (this.board.locked)
                return { kind: 'confront', who: this.board.suspect };
            if (open && !this.found.obj)
                return { kind: 'scene', place };
            if (open && !this.found.odr)
                return { kind: 'sniff_scene', place };
            if (missing.length)
                return { kind: missing.length > 1 ? 'people' : 'person', who: missing[0], n: missing.length };
            if (h && !this.cards.some(c => c.k === 'snf' && c.x === h.x))
                return { kind: 'sniff', who: h.x };
            if (h && h.why && this.luClashes().some(c => c.a.speaker === h.x || c.b.speaker === h.x))
                return { kind: 'board', who: h.x };
            return { kind: 'about' };
        }
        /** His lines for the steps of a tale. */
        benchSays() { return []; }
        /** What he says of a usual step, in the cases that have it too. */
        benchUsual(kind) { return BENCH_SAYS[kind]; }
        /** What the man on the bench says to Cláudio beside him: the same next move, never by name. */
        get hints() {
            if (!this.socialWorld || this.over || Math.max(Math.abs(this.p.x - BENCH.x), Math.abs(this.p.y - BENCH.y)) > 5)
                return [];
            if (this.en < 15) return BENCH_SAYS.energy;
            if (Math.min(this.san, this.hp) < 35) return BENCH_SAYS.rest;
            return this.story ? this.benchSays() : BENCH_SAYS[this.nextMove().kind];
        }
        /** What the painted square has just shown: the birds crossing it, or the window of the hotel. */
        sighted(what) {
            this.sights = this.sights || {};
            if (!this.socialWorld || this.over || this.sights[what] || !SIGHTS[what])
                return;
            this.sights[what] = true;
            this.ui.log(SIGHTS[what] + (what === 'window' ? this.haunt(2) : ''), 'dim');
            this.ui.update();
        }
        /** A ghost costs some sanity, though the sight alone never ends a game. Returns the note of it. */
        haunt(much) {
            const before = this.san;
            this.san = Math.min(before, Math.max(1, before - much));
            const lost = Math.round(before - this.san);
            return lost ? ` (−${lost} ${L("game.unit_sanity")})` : '';
        }
        /** The painted square tells which ghost, if any, he is next to. Passing by costs a little;
         *  the same ghost again within a few minutes, nothing. */
        ghostNear(name) {
            const x = Object.keys(GHOSTS).find(k => GHOSTS[k] === name) || null;
            this.ghost = x;
            if (!this.socialWorld || this.over)
                return;
            const met = this.haunted = this.haunted || {};
            if (x && this.min - (met[x] ?? -99) >= 5) {
                this.ui.log(fill(L("game.ghost_near"), { who: nm(x) }) + this.haunt(3), 'warn');
                this.luSays('ghost');
            }
            if (x)
                met[x] = this.min;
            this.ui.update();
        }
        /** The painted square tells which passer-by, if any, is close enough to talk to. */
        visitorNear(name) {
            this.visitor = Object.keys(VISITORS).find(k => VISITORS[k] === name) || null;
            this.ui.update();
        }
        /** What to say of now: the next move of the case, or how a tale stands. */
        get counselKind() {
            return this.en < 15 ? 'energy' : Math.min(this.san, this.hp) < 35 ? 'rest' : !this.story ? this.nextMove().kind : this.hint === 'find' ? 'find' : 'tale';
        }
        /** What Mãe Noemia said, for the diary, which sees the point once it has been acted on. */
        get counsels() {
            for (const c of this.counsel || [])
                c.met = c.met || c.at !== this.counselAt;
            return (this.counsel || []).map(c => ({ text: c.text, met: !!c.met }));
        }
        get counselAt() { return [this.counselKind, this.story ? this.hint || this.story.step : ''].join('.'); }
        /** Seu Menéndez, Mãe Noemia and Dr. Flávio: no case needs them, and what they say of it is true. */
        talkVisitor(text, q) {
            const x = this.visitor, V = Localization.campaign.visitors, own = k => Localization.lead === 'lu' && V[k + '_lu'] || V[k];
            if (this.over || this.busy)
                return;
            if (!x) {
                this.ui.closeDialog();
                return this.ui.log(V.gone, 'dim');
            }
            const met = this.met = this.met || {}, mine = met[x] = met[x] || {}, S = (line, values) => cap(fill(line, { ...Object.fromEntries(line.match(/\{\w+\}/g)?.map(k => [k.slice(1, -1), k]) || []), son: own('son'), sir: own('sir'), ...values }));
            const option = (label, answer, extra) => ({ label, cost: 'topic', fn: () => {
                    this.pay('topic');
                    if (this.over)
                        return;
                    const said = answer();
                    this.talkVisitor(said, label);
                }, ...extra });
            const turn = (key, lines) => lines[(mine[key] = (mine[key] ?? -1) + 1) % lines.length];
            const o = [], tonight = !mine.night && this.visitorAsk(x);
            let last = false;
            if (tonight)
                o.push(option(tonight[0], () => { mine.night = true; return S(tonight[1]); }, { hot: true }));
            if (x === 'menendez') {
                if (!mine.snack)
                    o.push(option(V.snack.ask, () => {
                        mine.snack = true;
                        const en = Math.min(25, 100 - Math.ceil(this.en));
                        this.en += en;
                        return S(V.snack.give, { en });
                    }, { hot: true }));
                if (!mine.told)
                    o.push(option(V.story.ask, () => {
                        mine.told = true;
                        const w = this.w, who = NPCS[Math.floor(this.min * 7) % NPCS.length];
                        return this.story || !w.color ? S(V.story.tale) : who.length % 2 ? S(V.story.coat, { color: w.color[who] }) : S(V.story.shoe, { shoe: w.shoe[who] });
                    }));
                o.push(option(V.futsal.ask, () => S(turn('futsal', V.futsal.says))));
            }
            else if (x === 'noemia') {
                o.push(option(V.noemia.ask, () => {
                    if (this.counsels.some(c => !c.met))
                        return S(V.noemia.wait);
                    const line = S(V.noemia.says[this.counselKind]);
                    this.counsel = [...(this.counsel || []), { at: this.counselAt, text: line }];
                    return line;
                }, { hot: true }));
                o.push(option(V.noemia.talk, () => S(turn('life', V.noemia.life))));
            }
            else {
                const F = V.flavio, ask = (label, answer) => option(label, () => { mine.asked = (mine.asked || 0) + 1; return answer(); });
                last = (mine.asked || 0) >= 3;
                if (last)
                    text = text ? text + '\n\n' + F.end : F.closed;
                else {
                    o.push(ask(F.next, () => {
                        const kind = this.counselKind, move = this.story && !this.faces ? {} : this.nextMove();
                        return S(F.says[kind], { who: move.who ? named(move.who).who : '', n: move.n });
                    }), ask(F.proof, () => {
                        const n = this.cards.filter(c => c.k === 'claim').length, m = this.cards.length - n;
                        return this.faces ? this.X('proof_law') : this.story ? S(F.tale) : S(n && m ? F.both : n ? F.hearsay : m ? F.mute : F.none, { n, m });
                    }), ask(F.lamps, () => {
                        const q = QUADS.filter(z => !this.dark[z]).sort((a, b) => this.w.blackout[a] - this.w.blackout[b])[0];
                        if (!q)
                            return S(F.dark);
                        const n = Math.max(1, Math.round(this.w.blackout[q] - this.min));
                        return S(n === 1 ? F.left_one : F.left, { where: E.QUAD_OF[q], n });
                    }), ask(F.vague, () => S(turn('lecture', F.lecture))));
                }
            }
            o.push({ label: L("game.leave_1265"), leave: true, fn: () => this.ui.closeDialog() });
            this.ui.dialog({ who: x, q, text: text || S(V.call[x]), options: o });
            this.ui.update();
        }
        /** Close to the window of the hotel while she is there. It drains him as long as he stays (see idle). */
        watch(on) {
            this.watched = on && this.socialWorld && !this.over;
            if (!this.watched)
                return;
            this.gaze = 0;
            if (this.passing('me', 'window', 'near'))
                this.ui.log(L("game.window_near"), 'warn');
        }
        ghostLines(x) { return GHOST_SAYS[x]; }
        /** What a night of its own lets one ask the three visitors, once each: the question and the answer. */
        visitorAsk() { return null; }
        /** Speaking to one costs more, each time. */
        talkGhost() {
            const x = this.ghost;
            if (this.over || this.busy)
                return;
            if (!x) {
                this.ui.closeDialog();
                return this.ui.log(L("game.ghost_gone"), 'dim');
            }
            this.pay('ghost');
            if (this.over)
                return;
            const told = this.ghostTold = this.ghostTold || {}, n = told[x] = (told[x] ?? -1) + 1;
            const lines = this.ghostLines(x);
            const text = fill(lines[n % lines.length], { victim: this.w.scenario.victim });
            this.ui.log(`${nm(x)}: ${text}`, 'npc');
            this.ui.dialog({ who: x, text, options: [
                    { label: L("game.ghost_again"), cost: 'ghost', fn: () => this.talkGhost() },
                    { label: L("game.leave_1265"), leave: true, fn: () => {
                            this.ui.closeDialog();
                            if (this.passing('lu', x, 'alone'))
                                this.luSays('alone');
                        } }
                ] });
            this.ui.update();
        }
        /** "Vamos pensar juntos": the strongest contradiction, her hunch and one next step. */
        luThink() {
            if (!this.luNear())
                return;
            this.pay('think');
            if (this.over)
                return;
            this.lu.read = this.cards.length;
            const hunch = this.lu.trust >= 30 ? this.luHunchText() : L("game.lu_hunch_refuse");
            const clashes = this.luClashes(), fresh = clashes.find(c => !this.lu.told.has(c.key)), clash = fresh || clashes[0];
            if (fresh)
                this.lu.told.add(fresh.key);
            const text = [clash ? this.luClashText(clash, !fresh) : this.cards.some(c => c.k === 'claim') ? L("game.lu_clash_none") : '', hunch, this.luNextText()].filter(Boolean).join('\n\n');
            this.luSay(L("game.lu_ask_think"), text);
        }
        /** `item`: what she hands over, drawn beside the words. */
        luSay(q, text, item) {
            this.luRemember(q, text);
            this.ui.log(nm('me') + ': ' + q, 'me');
            this.ui.log(nm('lu') + ': ' + text, 'npc');
            this.luText = text;
            this.ui.update();
            this.talkLu(item);
        }
        /** "No que tens pensado?": Lu herself, the victim, the night. A rest for Cláudio. */
        luMind() {
            if (!this.luNear())
                return;
            const rested = this.min - this.lu.lastChat >= 8;
            this.pay('mind');
            if (this.over)
                return;
            const story = this.w.scenario.lu;
            // What she knew of the victim comes up by itself as the diary grows.
            const text = this.lu.story < story.length && this.noted >= this.lu.story * 5
                ? fill(L("game.lu_mind_victim"), { victim: this.w.scenario.victim, story: story[this.lu.story++] })
                : this.lu.thoughts[this.lu.thought = ((this.lu.thought ?? -1) + 1) % this.lu.thoughts.length];
            if (rested) {
                this.lu.lastChat = this.min;
                this.san = Math.min(100, this.san + 6);
                this.hp = Math.min(100, this.hp + 4);
                this.lu.trust = Math.min(100, this.lu.trust + 4);
            }
            this.luSay(L("game.lu_ask_mind"), text + (rested ? ` (+6 ${L("game.unit_sanity")} · +4 ${L("game.unit_health")})` : ''));
        }
        async luDiscuss(q) {
            if (!this.luNear())
                return;
            q = String(q || '').trim().slice(0, 300);
            if (!q)
                return;
            this.pay('free');
            if (this.over)
                return;
            const diary = this.luDiary, query = norm(q), clash = this.luClashes()[0];
            const own = [{ id: 'hunch', text: this.lu.trust >= 30 ? this.luHunchText(false) : L("game.lu_hunch_refuse"), refs: [] }, { id: 'next', text: this.luNextText(), refs: [] },
                ...(clash ? [{ id: 'clash', text: this.luClashText(clash, this.lu.told.has(clash.key)), refs: [clash.a.n, clash.b.n] }] : [])];
            const about = luPlans(diary), plans = [...own, ...about];
            const target = namedTargets(q, 'lu')[0];
            const wantsHunch = R("game.rule_lu_hunch").test(query);
            const preferred = wantsHunch ? own[0] : R("game.rule_lu_next").test(query) ? own[1] : target && about.find(p => p.target === target) || own[2] || own[1];
            const personal = !wantsHunch && R("game.rule_655_0").test(query) && !R("game.rule_655_1").test(query);
            const topic = wantsHunch || target || ["pressure", "hostility"].includes(localApproach(q)) || R("game.rule_lu_next").test(query) || R("game.rule_655_1").test(query) ? null : topicOf('lu', q, this.w.scenario.victim);
            const fb = topic ? { speech: this.smallTalk('lu', topic), plans: [] } : { speech: personal ? L("game.it_worries_me_too_but_a_hypothesis_doesn_t_become_fact_1599") : this.lu.trust >= 50 ? L("game.let_s_put_the_pieces_together_without_confusing_certai_1600") : L("game.i_can_help_but_don_t_pressure_me_1601"), plans: personal ? [] : [preferred.id] };
            const rev = ++this.dialogRevision;
            this.busy = true;
            this.ui.log(nm('me') + ': ' + q, 'me');
            this.ui.dialog({ who: 'lu', q, text: null, options: [], freePending: true });
            const result = this.voice ? await Promise.race([Promise.resolve().then(() => this.voice('lu', 'lu', { q, plans, notes: diary.map(c => ({ n: c.n, text: publicLabel(c) })), memory: this.lu.memory.slice(-5), trust: this.lu.trust, lit: this.litCount() }, fb)).catch(() => fb), new Promise(resolve => { this.skipFree = () => resolve(fb); })]) : fb;
            if (this.over || rev !== this.dialogRevision)
                return;
            this.busy = false;
            this.skipFree = null;
            const r = result && Array.isArray(result.plans) ? result : fb;
            // Asked whom she suspects, she says it, whatever the model chose.
            const ids = wantsHunch ? ['hunch', ...r.plans.filter(id => id !== 'hunch')] : r.plans;
            const selected = ids.map(id => plans.find(p => p.id === id)).filter(Boolean).slice(0, 2);
            if (ids.includes('hunch') && this.lu.trust >= 30)
                this.luHunchText();
            const approach = localApproach(q);
            this.lu.trust = clamp(this.lu.trust + (["hostility", "pressure"].includes(approach) ? -8 : ["empathy", "respect", "precision"].includes(approach) ? 2 : 0));
            const text = (r === fb ? fb.speech : freshOpening(r.speech, this.lu.memory)) + (selected.length ? '\n\n' + selected.map(p => p.text).join('\n\n') : '');
            this.luRemember(q, text);
            this.luText = text;
            this.ui.log(nm('lu') + ': ' + text, 'npc');
            this.talkLu();
            this.ui.update();
        }
        closeBoard(s, a, b, e) {
            if (this.over)
                return { ok: false, why: L("game.the_game_is_over_1637"), cost: false };
            if (!NPCS.includes(s) || !a || !b || !e || a.n === b.n || ![a, b, e].every(c => this.cards.includes(c)))
                return { ok: false, why: L("game.select_a_suspect_two_different_statements_and_a_piece__1638"), cost: false };
            if (this.refusing[s])
                return { ok: false, why: `${nm(s)}${L("game.has_already_been_ruled_out_by_an_earlier_accusation_no_1640")}`, cost: false };
            if (this.board.locked)
                return { ok: false, why: L("game.the_board_is_already_locked_go_confront_the_suspect_1641") };
            if (!this.affords('board'))
                return { ok: false, why: L("game.not_enough_energy_to_close_the_board_10_1642"), cost: false };
            this.pay('board');
            if (this.over)
                return { ok: false, why: L("game.the_square_went_dark_before_the_deduction_1643") };
            const r = E.validateBoard(this.w, this.cards, s, a, b, e);
            if (r.ok) {
                // A well-formed board is only plausible. Tell the player who else the notes still
                // allow, so the accusation stays their own decision.
                const open = E.suspects(this.cards, this.w).filter(n => !this.refusing[n]);
                r.fits = open.includes(s);
                r.others = open.filter(n => n !== s);
                this.board = { locked: true, suspect: s, sel: { a, b, e }, fits: r.fits, others: r.others };
                this.ui.log(`${L("game.eureka_the_board_locks_on_1644")}${nm(s)}${as(s, L("game.go_confront_them_1645"))} ${this.boardVerdict()}`, 'win');
            }
            else {
                this.stats.boardFails++;
                this.san -= 20;
                this.ui.log(L("game.a_collapse_of_doubt_nothing_fits_20_san_the_clock_adva_1647"), 'warn');
                this.advance(8);
                this.accelerate();
            }
            this.checkDeath();
            this.ui.update();
            return r;
        }
        boardVerdict() {
            const b = this.board;
            if (!b.locked)
                return '';
            if (!b.fits)
                return L("game.board_contradicted");
            return b.others.length ? L("game.board_still_consistent") + b.others.map(nm).join(', ') + '.' : `${L("game.board_only_one_a")}${nm(b.suspect)}${L("game.board_only_one_b")}`;
        }
        evidenceLine(e) {
            const w = this.w;
            if (e.k === 'peg')
                return `${L("game.the_footprint_from_1650")}${e.shoe}${L("game.at_the_scene_matches_your_footwear_1651")}`;
            if (e.k === 'frg')
                return `${L("game.the_fiber_1653")}${e.color}${L("game.caught_1654")}${NODES[e.node].locationPhrase}${L("game.is_from_your_clothing_1655")}`;
            if (e.k === 'odr')
                return `${L("game.the_scene_smells_of_1657")}${e.smell}${L("game.just_like_you_1658")}`;
            if (e.k === 'snf')
                return L("game.the_dog_growled_at_you_you_had_contact_with_the_scene_1660");
            return L("game.the_clues_point_to_you_1661");
        }
        contradictionLine(a, b, s) {
            const mine = a.speaker === s ? a : b, other = mine === a ? b : a;
            return `${L("game.you_said_that_1662")}${mine.subject === s ? L("game.were_1663") : nm(mine.subject) + L("game.was_1664")} ${NODES[mine.node].locationPhrase} ${E.spanLabel(mine.t0, mine.t1)}${L("game.but_1667")}${nm(other.speaker)} ${other.subject === other.speaker ? L("game.was_there_1669") : (other.subject === s ? L("game.saw_you_confront") : L("game.saw_1670") + nm(other.subject))} ${NODES[other.node].locationPhrase}${L("game.at_that_time_1673")}`;
        }
        payConfront() {
            if (this.over || !this.affords('confront'))
                return false;
            this.pay('confront');
            return !this.over;
        }
        confront(x) {
            if (this.over || !this.board.locked || this.board.suspect !== x)
                return;
            if (this.refusing[x]) {
                this.board = { locked: false, suspect: null, sel: null };
                return this.menuNPC(x);
            }
            if (!this.payConfront()) {
                if (!this.over)
                    this.menuNPC(x, L("game.not_enough_energy_to_confront_4_en_1674"));
                return;
            }
            const w = this.w, role = w.role[x], { a, b, e } = this.board.sel;
            const other = a.speaker === x ? b.speaker : a.speaker;
            const step3 = (text, after) => this.ui.dialog({ who: x, text, modal: true, options: [{ label: L("game.continue_1675"), fn: after }] });
            const end = (msg) => { this.ui.log(msg, 'warn'); this.wrongAccusation(x); };
            const opener = VOICES[x].accuse;
            this.ui.dialog({ who: x, text: opener, modal: true, options: [
                    { label: L("game.present_the_contradiction_1677"), fn: () => ex2() },
                    { label: L("game.stare_in_silence_1678"), fn: () => { this.san -= 2; this.checkDeath(); if (!this.over) ex2(); } },
                ] });
            const ex2 = () => {
                if (role === "killer") {
                    const psych = this.san < 40
                        ? L("game.look_at_you_cl_udio_shaking_you_don_t_even_know_what_s_1680")
                        : `${L("game.why_don_t_you_ask_lu_where_she_was_at_1681")}${w.time}${L("game.she_knows_more_about_this_case_than_anyone_1682")}`;
                    const opts = [
                        { label: `"${this.contradictionLine(a, b, x)}${L("game.and_1684")}${this.evidenceLine(e)}."`, fn: () => step3(`${nm(x)}${as(x, L("game.opens_their_mouth_but_nothing_comes_out_their_shoulder_1687"))}${E.motiveFor(w)}."`, () => this.win("confrontation")) },
                        this.san < 40
                            ? { label: L("game.i_saw_you_in_the_dark_the_voices_told_me_1690"), fn: () => this.flee(x) }
                            : { label: L("game.lu_she_s_always_been_too_close_to_this_case_1691"), fn: () => { this.lu.trust = clamp(this.lu.trust - 20); this.flee(x); } },
                        { label: L("game.i_m_calling_the_brigada_militar_right_now_1692"), fn: () => this.flee(x) },
                    ].sort(() => Math.random() - 0.5);
                    this.ui.dialog({ who: x, text: psych, modal: true, options: opts });
                }
                else if (role === "neutral") {
                    const alibi = w.witness.find(ev => ev.target === x && ev.t === w.cb && ev.strong);
                    step3(`${L("game.at_1694")}${w.time}${L("game.i_was_1695")}${NODES[w.pos[x][w.cb]].locationPhrase}.${alibi ? ` ${nm(alibi.observer)}${as(alibi.observer, L("game.was_beside_me_ask_them_1698"))}` : ''}"`, () => step3(`${L("game.if_anyone_lied_in_this_story_it_was_1701")}${nm(other)}${L("game.i_told_the_truth_and_your_evidence_matches_me_by_chanc_1702")}`, () => end(`${nm(x)}${as(x, L("game.proves_their_innocence_the_deduction_failed_because_of_1704"))}${nm(other)}.`)));
                }
                else {
                    const k = w.testimony[x].key;
                    step3(`${L("game.okay_fine_i_1706")}${w.secret[x]}${L("game.but_kill_someone_never_1707")}`, () => {
                        if (k && !this.keyGot[x]) {
                            this.keyGot[x] = true;
                            this.addCard(k, nm(x) + L("game.confession_1708"));
                        }
                        step3(`${L("game.and_there_s_more_1709")}${k ? templateVoice(x, 'key', { claims: [k] }) : ''}${L("game.whoever_told_you_that_1716")}${nm(other)}${L("game.is_playing_you_1717")}`, () => end(`${nm(x)}${as(x, L("game.confesses_a_separate_secret_but_is_not_the_killer_1719"))}`));
                    });
                }
            };
        }
        flee(x) {
            this.fleeCount++;
            this.fled[x] = true;
            this.san -= 15;
            this.hp -= 8; // shoved aside in the escape
            this.ui.closeDialog();
            if (this.fleeCount >= 2) {
                this.ui.log(`${nm(x)}${L("game.vanishes_into_the_shadows_for_good_1734")}`, 'warn');
                return this.lose("escape");
            }
            const dark = NODE_IDS.filter(n => this.isDark(NODES[n].q));
            const dest = dark.length ? dark[Math.floor(Math.random() * dark.length)] : NODE_IDS[Math.floor(Math.random() * NODE_IDS.length)];
            const occ = this.occupied();
            occ.add(this.k(this.p));
            occ.delete(this.k(this.ent[x]));
            this.ent[x] = this.placeIn(dest, occ);
            this.npcNode[x] = dest;
            this.ui.log(`${nm(x)}${L("game.steps_back_and_blends_into_the_shadows_the_blackout_ac_1738")}`, 'warn');
            this.accelerate();
            this.checkDeath();
            this.ui.update();
        }
        reveal() {
            const w = this.w;
            const route = w.pos[w.A].slice(w.w0, w.w1 + 1).map((n, i) => `${E.bLabel(w.w0 + i)} ${NODES[n].shortName}`).join(' · ');
            const tr = { int: L("game.question_1744"), key: L("game.get_the_secret_from_1745"), snf: L("game.sniff_1746"), peg: L("game.examine_the_scene_1747"), odr: L("game.dog_at_the_scene_1748"), frg: L("game.find_the_fiber_1749") };
            const sol = (w.proof?.order || w.solution.order).map(id => { const [a, x] = id.split(':'); return (tr[a] || (a === 'monster' ? L("game.use_monster_1752") : a === 'cig' ? L("game.smoke_cigarette_1754") : a)) + (x ? ' ' + nm(x) : ''); }).join(' → ') + L("game.close_board_confront_1758") + (w.proof ? ` (${w.proof.t} min; HP ${w.proof.hp}, SAN ${w.proof.san}, EN ${w.proof.en})` : '');
            const lie = language === 'en' ? w.lie.description : w.lie.description.replace(/ em (?=(?:Seu Bento|Fiscal|Guri do Mate|Leitor)$)/, ' no ').replace(/ em (?=Dona Tereza$)/, ' na ');
            return { case: w.scenario.title, who: w.A, others: NPCS.filter(n => n !== w.A).map(n => ({ who: n, secret: w.secret[n] })), place: NODES[w.S].locationPhrase, killer: nm(w.A), scene: NODES[w.S].name, time: w.time, lie, route: route,
                informants: w.informants.map(nm).join(L("game.and_1765")), neutrals: w.neutrals.map(nm).join(L("game.and_1766")), solution: sol, seed: w.seed, mode: w.mode, motive: E.motiveFor(w), caseId: w.scenario.id, secrets: NPCS.map(n => `${nm(n)}${L("game.i_1768")}${w.secret[n]}"`).join(' · ') };
        }
        /** The minutes around the crime, five at a time: where each one was, and what the killer said. */
        replay() {
            const w = this.w, frames = [];
            for (let b = Math.max(0, w.w0 - 1); b <= Math.min(11, w.w1 + 1); b++) {
                const own = w.testimony[w.A].self.find(c => c.t0 <= b && b <= c.t1), asked = b >= w.w0 && b <= w.w1;
                frames.push({ time: E.bLabel(b), crime: b === w.cb, at: Object.fromEntries(NPCS.map(n => [n, w.pos[n][b]])),
                    claimed: own ? own.node : null, story: !asked ? null : !own ? 'silent' : own.node === w.pos[w.A][b] ? 'true' : 'lied',
                    seen: w.witness.filter(e => e.t === b && e.target === w.A && e.strong).map(e => e.observer) });
            }
            return { killer: w.A, scene: w.S, sound: w.scenario.sound, frames };
        }
        directAccuse(x) {
            if (this.over || !NPCS.includes(x))
                return { ok: false, reason: "unavailable" };
            if (this.refusing[x])
                return { ok: false, reason: "ruled_out" };
            this.finalAccused = x;
            this.ui.log(`${L("game.cl_udio_formally_accuses_1773")}${nm(x)}.`, 'warn');
            if (x === this.w.A) {
                this.win("accusation");
                return { ok: true, win: true };
            }
            return this.wrongAccusation(x);
        }
        wrongAccusation(x) {
            if (this.over || !NPCS.includes(x) || x === this.w.A || this.refusing[x])
                return { ok: false };
            this.finalAccused = x;
            this.stats.wrongAccusations++;
            this.dialogRevision++;
            this.skipFree?.();
            this.skipFree = null;
            this.busy = false;
            this.board = { locked: false, suspect: null, sel: null };
            this.refusing[x] = true;
            for (const n of NPCS)
                if (n === x || Math.max(Math.abs(this.ent[n].x - this.p.x), Math.abs(this.ent[n].y - this.p.y)) <= 4)
                    this.strategy.event(n, "accusation", L("game.there_was_a_public_accusation_1778"));
            this.ui.closeDialog();
            if (this.stats.wrongAccusations >= 2) {
                this.ui.log(`${L("game.second_incorrect_accusation_1779")}${nm(x)}${as(x, L("game.was_not_the_culprit_1780"))}`, 'warn');
                this.lose("wrong_accusation");
                return { ok: true, win: false, over: true };
            }
            this.san = Math.max(0, this.san - 25);
            this.hp -= 10; // jostled in the commotion of a public accusation
            this.addCard({ k: "note", text: `${L("game.incorrect_accusation_1784")}${nm(x)}${L("game.was_ruled_out_as_the_perpetrator_1785")}` }, L("game.accusation_1786"));
            this.ui.log(`${L("game.wrong_accusation_1_2_1787")}${nm(x)}${as(x, L("game.is_not_the_killer_25_san_1788"))}`, 'warn');
            this.ui.log(`${nm(x)}${L("game.refuses_to_cooperate_from_now_on_1791")}`, 'warn');
            this.accelerate();
            if (!this.over) {
                const occ = this.occupied();
                occ.add(this.k(this.p));
                const group = NPCS.filter(n => n !== x);
                for (const n of group)
                    occ.delete(this.k(this.ent[n]));
                for (const n of group) {
                    const spots = [];
                    for (let yy = 0; yy < H; yy++)
                        for (let xx = 0; xx < W; xx++) {
                            if (!E.walkable(xx, yy) || occ.has(xx + ',' + yy) || !this.isDark(MAP.Q[yy][xx]))
                                continue;
                            const node = E.nodeAt(xx, yy);
                            if (node && this.isDark(NODES[node].q))
                                spots.push({ x: xx, y: yy, node, d: Math.max(Math.abs(xx - this.p.x), Math.abs(yy - this.p.y)) });
                        }
                    const far = spots.filter(p => p.d > 3), dest = this.rng.pick(far.length ? far : spots);
                    if (dest) {
                        this.ent[n] = { x: dest.x, y: dest.y };
                        this.npcNode[n] = dest.node;
                        occ.add(this.k(dest));
                    }
                    else
                        occ.add(this.k(this.ent[n]));
                }
                this.ui.log(L("game.in_the_confusion_the_other_regulars_scatter_through_th_1794"), 'warn');
                this.checkDeath();
            }
            this.ui.update();
            return { ok: true, win: false, over: this.over };
        }
        win(how) {
            if (this.over)
                return;
            this.over = true;
            this.dialogRevision++;
            this.skipFree?.();
            this.skipFree = null;
            this.busy = false;
            this.ui.closeDialog();
            this.ui.end({ win: true, how, reveal: this.reveal(), clock: this.clock });
        }
        lose(why) {
            if (this.over)
                return;
            this.over = true;
            this.dialogRevision++;
            this.skipFree?.();
            this.skipFree = null;
            this.busy = false;
            this.ui.closeDialog && this.ui.closeDialog();
            let victim = null;
            if (why === "blackout" || why === "escape") {
                const pool = [];
                NPCS.filter(n => n !== this.w.A).forEach(n => pool.push([nm(n), 1]));
                pool.push([nm('lu'), 1 + (this.lu.trust < 30 ? 3 : 0)]);
                pool.push([nm('me'), 1 + (this.san < 30 ? 2 : 0) + (this.hp < 40 ? 1 : 0)]);
                let tot = pool.reduce((s, p) => s + p[1], 0), r = Math.random() * tot;
                for (const [n, wt] of pool) {
                    r -= wt;
                    if (r <= 0) {
                        victim = n;
                        break;
                    }
                }
            }
            this.ui.end({ win: false, why, victim, accused: this.finalAccused ? nm(this.finalAccused) : null, reveal: this.reveal(), clock: this.clock });
        }
    }
    function verifyPlayable(w, board, solution) {
        const noop = () => { };
        let dialog = null, result = null;
        const ui = { log: noop, update: noop, dialog: d => { dialog = d; }, closeDialog: () => { dialog = null; }, end: r => { result = r; } };
        const options = [board.order, [...new Set([...solution.order, ...board.order])], [...new Set([...board.order, ...solution.order])]];
        for (const order of options) {
            dialog = null;
            result = null;
            const g = new Game(ui);
            g.initWorld(w);
            g.converse = noop;
            const steps = [];
            let moves = 0;
            const navigate = (target, person) => {
                for (let i = 0; i < 150 && !g.over; i++) {
                    const blocked = g.occupied(true);
                    const p = g.p;
                    const goal = (x, y) => person ? (Math.max(Math.abs(x - g.ent[target].x), Math.abs(y - g.ent[target].y)) <= 1) : E.nodeAt(x, y) === target && !g.isDark(NODES[target].q);
                    if (goal(p.x, p.y))
                        return true;
                    const q = [[p.x, p.y, null]], seen = new Set([g.k(p)]);
                    let first = null;
                    for (let j = 0; j < q.length; j++) {
                        const [x, y, f] = q[j];
                        if (goal(x, y)) {
                            first = f;
                            break;
                        }
                        for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                            const a = x + d[0], b = y + d[1], k = a + ',' + b;
                            if (!E.walkable(a, b) || blocked.has(k) || seen.has(k))
                                continue;
                            seen.add(k);
                            q.push([a, b, f || d]);
                        }
                    }
                    if (!first)
                        return false;
                    g.move(...first);
                    moves++;
                }
                return false;
            };
            const resource = (en = 0) => { if (g.en < en && g.monster > 0) {
                g.useItem('monster');
                steps.push('monster');
            } if (g.san < 28 && g.cig > 2) {
                g.useItem('cig');
                steps.push('cig');
            } return !g.over && g.en >= en; };
            let ok = true;
            for (const id of order) {
                const [a, x] = id.split(':');
                const person = ['int', 'key', 'snf'].includes(a), target = person ? x : a === 'frg' ? w.fragNode : w.S;
                const cost = a === 'int' ? 9 : a === 'key' ? 6 : a === 'snf' || a === 'odr' ? 2 : 0;
                if (!resource(cost + 14) || !navigate(target, person)) {
                    ok = false;
                    break;
                }
                if (a === 'int') {
                    g.talk(x);
                    g.ask(x, 'self');
                    g.ask(x, 'scene');
                    g.ask(x, 'other');
                }
                else if (a === 'key') {
                    if (!g.cig) {
                        ok = false;
                        break;
                    }
                    g.talk(x);
                    g.press(x);
                    g.cig--;
                    g.collectKey(x);
                }
                else if (a === 'snf')
                    g.sniff(x);
                else if (a === 'odr')
                    g.sniff('ground');
                else
                    g.examine(target);
                steps.push(id);
                g.checkDeath();
                if (g.over) {
                    ok = false;
                    break;
                }
            }
            if (!ok || g.over || !resource(14))
                continue;
            const cs = g.real, a = cs.find(c => c.id === board.pair[0]), b = cs.find(c => c.id === board.pair[1]), e = cs.find(c => c.k === board.evidence && (c.k !== 'snf' || c.x === w.A));
            const suspects = E.suspects(cs, w);
            if (suspects.length !== 1 || suspects[0] !== w.A || !E.validateBoard(w, cs, w.A, a, b, e).ok)
                continue;
            if (!g.closeBoard(w.A, a, b, e).ok || !navigate(w.A, true) || !resource(4))
                continue;
            g.confront(w.A);
            if (g.over || !dialog)
                continue;
            dialog.options.find(o => o.label === L("game.present_the_contradiction_1823"))?.fn();
            const answer = dialog?.options.find(o => o.label.includes(g.contradictionLine(a, b, w.A)) && o.label.includes(g.evidenceLine(e)));
            if (!answer)
                continue;
            answer.fn();
            if (g.hp <= 0 || g.san < 10 || g.en < 0 || g.min + 2 >= Math.max(...Object.values(w.blackout)))
                continue;
            dialog?.options.find(o => o.label === L("game.continue_1824"))?.fn();
            if (!result?.win)
                continue;
            return { order: steps, moves, t: Math.round(g.min * 100) / 100, hp: Math.round(g.hp), san: Math.round(g.san * 10) / 10, en: g.en, cig: g.cig, monster: g.monster, pair: board.pair, evidence: board.evidence };
        }
        return null;
    }
    const GameAPI = { load: () => load(root), chatOf, namedTargets, STATUE, as, GHOSTS, VISITORS, GUESTS, topicOf, localApproach, lastRejection: (clear = false) => { const r = lastRejection; if (clear) lastRejection = ''; return r; }, Game, templateVoice, nm, verifyPlayable, VOICES, SocialEngine, parseSocial, safeReaction, REACTION_AVOID, freshOpening, localIds, testimonyFor, testimonyIds, localApproach, parseLu, parseAmbient, luPlans, luHunch, LU_TALK, publicSnapshot, publicLabel, AMBIENT_TOPICS, StrategyEngine, TACTICS, RELATIONS };
    if (typeof module !== 'undefined' && module.exports)
        module.exports = GameAPI;
    else
        root.GameAPI = GameAPI;
})(typeof window !== 'undefined' ? window : globalThis);
