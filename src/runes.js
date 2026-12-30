/* The writing of whoever came in the saucer: an invented alphabet, drawn with strokes, one sign for each
 * letter. What it hides is the real text, so that the same word always looks the same. */
(function(root) {
    'use strict';
    // On a grid of 8 by 14, from a to z.
    const STROKES = ['M1 13V1L7 5M1 7L7 11', 'M4 13V1M1 4L4 1L7 4M1 10H7', 'M7 1L1 7L7 13M4 7H7', 'M1 13V1L7 7L1 13', 'M4 13V1M4 4L7 1M4 8L1 5M4 12L7 9',
        'M1 1V9L7 13M7 1V5', 'M1 1L7 13M7 1L1 13M4 1V4', 'M2 13V1M2 4H7V9', 'M4 1V13M2 7H6', 'M6 1V10L2 13M2 4H6', 'M1 13V1M7 1L1 7L7 13', 'M2 1V13L6 9',
        'M1 13V3L4 7L7 3V13', 'M4 1V13M1 5L7 9', 'M4 1L7 5L4 9L1 5ZM4 9V13', 'M2 13V1L6 4L2 7', 'M4 1L7 5L4 9L1 5ZM1 13H7', 'M2 13V1L6 4L2 7L7 13',
        'M6 1L2 5L6 9L2 13', 'M4 13V1M1 5L4 1L7 5', 'M1 1V13M1 4L7 8V13', 'M1 1L4 13L7 1M4 1V5', 'M1 1V13M7 1V13M1 1L7 7M7 1L1 7', 'M4 1V13M1 3L7 11M7 3L1 11',
        'M4 13V6M1 1L4 6L7 1M1 10H7', 'M1 1H7L1 13H7M2 7H6'];
    const DOT = 'M4 11L5 12L4 13L3 12Z', WIDTH = 9;
    /** A number is so many bars, one over the other. */
    const bars = n => Array.from({ length: n || 10 }, (_, i) => `M1 ${13 - i * 1.3}H7`).join('');
    const sign = c => /[a-z]/.test(c) ? STROKES[c.charCodeAt(0) - 97] : /\d/.test(c) ? bars(+c) : /[.?!]/.test(c) ? DOT : '';
    /** One drawing for each word, so that lines still break between words. */
    function html(text) {
        const plain = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        return plain.split(/\s+/).map(word => {
            const signs = [...word].map(sign).filter(Boolean);
            return signs.length ? `<svg class="rune" viewBox="0 0 ${signs.length * WIDTH} 14" style="width:${(signs.length * WIDTH / 14).toFixed(2)}em">${signs.map((d, i) => `<path d="${d}" transform="translate(${i * WIDTH})"/>`).join('')}</svg>` : '';
        }).join(' ');
    }
    /** The last page of the booklet, which needs no words: a black cat, an arrow, a sachet. */
    const DRAWING = '<svg class="doodle" viewBox="0 0 190 80"><path class="fur" d="M16 74V44L12 12L26 24H42L56 12L52 44V74Z"/><path d="M52 70C68 74 72 60 64 52"/><path class="eye" d="M20 38L26 33L32 38L26 42ZM36 38L42 33L48 38L42 42Z"/><path d="M84 42H122M112 33L122 42L112 51M94 33L84 42L94 51"/><path d="M140 66L158 12L172 17L154 71ZM156 18L170 23M142 60L156 65M154 34L163 37M151 42L160 45"/></svg>';
    const api = { html, DRAWING, STROKES };
    if (typeof module !== 'undefined' && module.exports)
        module.exports = api;
    else
        root.Runes = api;
})(typeof window !== 'undefined' ? window : globalThis);
