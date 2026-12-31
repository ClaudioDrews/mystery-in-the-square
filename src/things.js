/* Which drawing goes with each thing on the ground. The drawings are cut by tools/things.py of the
 * Godot project into one sheet, for the square and for the page (src/things.webp).
 * Everything here is looks: the rules know nothing of it. */
(function(root) {
    'use strict';
    // The curiosities, in the order of "odd.names" in the locales.
    const ODDS = ['coffee_token', 'candy_wrap', 'brass_button', 'ticket', 'old_coin', 'football_card', 'green_marble', 'postcard', 'feather', 'quindim_recipe',
        'revolver', 'shells', 'briefcase', 'silk_red', 'silk_blue', 'silk_yellow', 'handbag', 'umbrella', 'comb', 'barbecue_knife'];
    // The pieces of a tale, in the order of its clues.
    const CLUES = {
        vestido: ['lemongrass', 'letterhead_half', 'handkerchief'],
        boitata: ['blue_glass', 'coat_rag', 'tin_mug'],
        onca: ['credit_page', 'folded_note', 'pierced_coin'],
        sonho: ['bone_statue', 'page_octopus', 'page_fish', 'page_hoods', 'page_city', 'ankh'],
        homens: ['bright_metal', 'purple_beam', 'sphere'],
        sinais: ['cipher_scrap', 'cipher_scrap2', 'cipher_scrap3', 'cipher_scrap4', 'cipher_scrap5'],
        // The campaigns call their clues by name.
        sapos: { letter: 'cigarette_receipt', dye: 'dye_vial', toy: 'windup_frog', glitter: 'glitter_jar', print: 'webbed_print' },
        amarelo: { act1_mask: 'script_mask', act1_hour: 'script_hour', act1_curtain: 'script_curtain', act2_a: 'script_stained', act2_b: 'script_king' },
        quarta: { lamp: 'cut_cable', water: 'dye_bag', name: 'tape_recorder' },
        joia: { shoe: 'muddy_sandals', earring: 'gold_hoop', deck: 'marked_deck' },
        mestre: { page1: 'scene_leader', page2: 'scene_moon', page3: 'scene_table' },
        firma: { stamp: 'notary_stamp', copy: 'signed_napkin', ticket: 'duty_roster' },
        // Borrowed drawings, until those of the night are made.
        namorados: { violeta: 'dye_vial', laranja: 'rat_poison', tabaco: 'medicine_box', dog: 'glitter_jar', bouquet: 'crushed_rose', note: 'love_letter' },
        maranhao: { white: 'ransom_white', yellow: 'ransom_yellow', pink: 'ransom_pink' },
    };
    const NUMBERS = ['num_VIII', 'num_IX', 'num_X', 'num_XI', 'num_XII', 'num_I', 'num_II'];
    // Each crime: its paper, and what may lie at the scene, in the order of its "objects".
    const CASES = {
        canal: ['fishing_notebook', 'rusty_knife', 'fishing_reel', 'wallet'],
        relogio: ['repair_tag', 'clock_back', 'clock_piece', 'workshop_key'],
        arquivo: ['index_card', 'sealed_envelope', 'dossier_page', 'fountain_pen'],
        foto: ['photo_envelope', 'film_canister', 'camera_strap', 'negative'],
        teatro: ['prop_list', 'jewel_case', 'badge', 'workshop_key'],
        farmacia: ['receipt', 'medicine_box', 'prescription', 'badge'],
        assinatura: ['galley_proof', 'stained_proof', 'composing_stick', 'subscriber_list'],
        medalha: ['old_petition', 'half_medal', 'silk_blue', 'loupe'],
        enterro: ['bread_paper', 'clay_pot', 'shovel', 'treasure_map'],
        prata: ['butler_page', 'silver_knife', 'cutlery_case', 'white_glove'],
        camarote: ['love_letter', 'hand_fan', 'bent_key', 'unfinished_letter'],
        receita: ['recipe_page', 'rat_poison', 'copper_pot', 'cookbook_cover'],
        momo: ['sheet_music', 'velvet_mask', 'cash_book', 'sceptre'],
        brapel: ['score_sheet', 'flat_ball', 'whistle', 'half_photo'],
        banco: ['bank_book', 'torn_passbook', 'rubber_stamp', 'broken_glasses'],
        soneto: ['sonnet_paper', 'glass_ring_paper', 'small_ladder', 'poem_book'],
        galeria: ['tunnel_notes', 'wet_lantern', 'marked_brick', 'tunnel_plan'],
        febre: ['death_certificate', 'almond_bottle', 'blank_certificate', 'rubber_stamp'],
        serenata: ['order_page', 'guitar_string', 'order_book', 'crushed_rose'],
        bronze: ['restoration_form', 'bronze_finger', 'plaster_hammer', 'plaque_mould'],
        rima: ['rhyme_page', 'microphone', 'rhyme_book', 'loudspeaker'],
        sessao: ['repair_tag', 'negative', 'bent_key', 'white_glove'],
    };
    const PAPER = 'folded_note';
    /** The drawing of something in game.items. */
    function of(game, item) {
        if (item.kind === 'number')
            return NUMBERS[item.hour];
        if (item.clue != null)
            return CLUES[game.story?.id]?.[item.clue] || PAPER;
        if (item.id === 'evidence')
            return CASES[game.w.scenario.id]?.[game.w.scenario.objects.indexOf(game.w.object) + 1] || PAPER;
        if (item.id === 'case')
            return CASES[game.w.scenario.id]?.[0] || PAPER;
        return { reel: 'film_canister', half_1: 'torn_note', half_2: 'torn_note_end', news: 'newspaper', churu: 'churu', verse: 'glass_ring_paper' }[item.id] || ODDS[item.id] || PAPER;
    }
    /** The drawing at the crime scene, or null for tales and collected evidence. */
    function evidence(game) {
        const { scenario, object } = game.w, i = scenario.objects.indexOf(object);
        return (!game.story || game.here) && !game.found.obj && i >= 0 && CASES[scenario.id]?.[i + 1] || null;
    }
    const api = { ODDS, CLUES, NUMBERS, CASES, PAPER, of, evidence,
        all: () => [...new Set([...ODDS, ...Object.values(CLUES).flatMap(c => Object.values(c)), ...NUMBERS, ...Object.values(CASES).flat(), PAPER, 'torn_note', 'torn_note_end', 'newspaper', 'glass_ring_paper', 'tied_shoe', 'churu'])] };
    if (typeof module !== 'undefined' && module.exports)
        module.exports = api;
    else
        root.Things = api;
})(typeof window !== 'undefined' ? window : globalThis);
