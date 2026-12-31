/* The picture over the page while the square, its people and the music are loaded. It comes before everything else in the
 * page, so that it is seen while the rest still arrives, and lives outside the body, which is written again (scripts/build.js).
 * Putting the square together stops the page for a while: only what the style sheet moves (transform, opacity) goes on then. */
(function(root) {
    'use strict';
    const PATIENCE = 8000; // milliseconds of download before the menu is offered
    const english = root.location.hash === '#en', language = english ? 'en' : 'pt-BR';
    const box = document.createElement('div');
    box.id = 'loading';
    box.innerHTML = `<picture><source media="(min-aspect-ratio: 1/1)" srcset="loading/wide.${language}.webp">` +
        `<img src="loading/tall.${language}.webp" alt="${english ? 'Mystery in the Square' : 'Mistério na Praça'}"></picture>` +
        '<div class="foot"><button type="button" hidden></button><p role="status"></p><div class="bar"><i></i></div></div>';
    const [skip, note, bar] = ['button', 'p', 'i'].map(x => box.querySelector(x));
    const opened = Date.now();
    let on = true;
    // Nothing behind the picture answers to the keyboard.
    const hush = e => {
        if (e.target !== skip && !e.ctrlKey && !e.metaKey && !e.altKey && !/^F\d/.test(e.key)) {
            e.stopImmediatePropagation();
            if (e.key !== 'Tab') e.preventDefault();
        }
    };
    function close() {
        if (!on) return;
        on = false;
        root.removeEventListener('keydown', hush, true);
        box.classList.add('gone');
        setTimeout(() => box.remove(), 600);
    }
    skip.onclick = close;
    root.addEventListener('keydown', hush, true);
    document.documentElement.append(box);
    root.Loading = {
        get on() { return on; },
        /** What the square says of itself (src/godot-square.js). Anything but progress leaves the page to its own notices. */
        update(what, share, text, menu) {
            if (!on) return;
            if (what !== 'loading' && what !== 'building') return close();
            note.textContent = text;
            bar.style.transform = `scaleX(${what === 'building' ? 1 : (share || 0) / 100})`;
            skip.textContent = menu;
            skip.hidden = what === 'building' || Date.now() - opened < PATIENCE;
        },
    };
})(window);
