/* The credits, in the order in which they roll. A heading is a key of the locales ("credits.<key>");
 * a name is a string, or [name, key of a note under it]. A section without names is not shown.
 *
 * To thank the people who tested the game, put their names in "testers". */
(function(root) {
    'use strict';
    const CREDITS = [
        { key: 'direction', names: ['Cláudio Drews'] },
        { key: 'ideas', names: ['Cláudio Drews', 'Moonshot Kimi K3.2 Flash', 'Z.ai GLM 5.3 Flash', 'Tencent Hy 4.1 Flash', 'Alibaba Qwen 3.6 Flash', 'xAI Grok 4.7', 'DeepSeek V4.1 Flash 1214'] },
        { key: 'code', names: ['Anthropic Claude Opus 5.6', 'Anthropic Claude Opus 5.5', 'Anthropic Claude Sonnet 4.8', 'OpenAI GPT Astra 6.3', 'DeepSeek V4.1 Flash 1214', 'MiniMax M4', 'MiniMax 3.1 Flash', 'Moonshot Kimi K3.1 Pro'] },
        { key: 'art', names: ['Cláudio Drews', 'Google NanoBanana 3', 'Google Gemini 3 Pro Image', 'MiniMax H3', 'OpenAI GPT Image 2.6 Flare', 'xAI Grok Imagine Image 2.0'] },
        { key: 'research', names: ['Cláudio Drews', 'Google Gemini 4 Hydrogen', 'xAI Grok 4.7', 'Meta Muse Spark 1.3'] },
        { key: 'column', names: [['Ana Cláudia Dias', 'memorias']] },
        { key: 'music', names: ['Google Lyra 4'] },
        { key: 'testers', names: [] },
        { key: 'literature', names: [['João Simões Lopes Neto', 'simoes'], ['Robert W. Chambers', 'chambers'], ['H. P. Lovecraft', 'lovecraft'], ['José de Alencar', 'alencar'], ['Eça de Queirós', 'eca'], ['D. H. Lawrence', 'lawrence'],
                ['James Salter', 'salter'], ['Julia Quinn', 'quinn'], ['Sarah Waters', 'waters'], ['Yael van der Wouden', 'wouden'], ['Mário Donato', 'donato'], ['Anaïs Nin', 'nin'], ['Cassandra Rios', 'rios']] },
        // The licences of these ask for the credit: see src/sounds/README.md.
        { key: 'recordings', names: [['Pablo H Capovilla', 'cowbirds'], ['Douglas (douglas-u-oliveira)', 'cowbirds'], ['National Park Service', 'thunder']] },
        { key: 'photo', names: [['Eugenio Hansen, OFS', 'sundial'], ['Scheridon', 'theatro']] },
        { key: 'sculpture', names: [['Antônio Caringi', 'caringi'], ['Leo Santana', 'simoes_statue'], ['Hildegardo Leão Veloso', 'veloso'], ['Antonio Campins', 'campins'], ['Sylvio Barbedo', 'barbedo'], ['Fundição Durenne', 'durenne']] },
        { key: 'technology', names: [['Godot Engine', 'godot']] },
        { key: 'sources', note: 'sources_note', small: true, names: ['Universidade Federal de Pelotas (UFPel)', 'Prefeitura de Pelotas', 'Instituto do Patrimônio Histórico e Artístico Nacional (IPHAN)', 'Instituto Brasileiro de Geografia e Estatística (IBGE)', 'Fundação Biblioteca Nacional', 'Universidade Federal do Rio Grande (FURG)', 'Universidade Federal de Minas Gerais (UFMG)', 'Associação Nacional de História (ANPUH)', 'A Casa Senhorial', 'ipatrimônio', 'Wikipédia', 'Wikisource', 'A Hora do Sul', 'GZH', 'G1', 'Pelotas Turismo', 'Pelotas de Ontem'] },
    ];
    if (typeof module !== 'undefined' && module.exports)
        module.exports = CREDITS;
    else
        root.CREDITS = CREDITS;
})(typeof window !== 'undefined' ? window : globalThis);
