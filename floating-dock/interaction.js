export function createInteraction({ S, speak }) {
    let moodTimer, lastCheek = -Infinity;
    function resetMood() {
        clearTimeout(moodTimer);
        const root = S.els.root;
        if (!root) return;
        root.dataset.mood = '';
        if (S.settings.tucked) lastCheek = -Infinity;
    }

    function bodyZone(x, y, tail) {
        if (tail) return 'tail';
        if (y < .32) return '';
        if (y >= .62) return 'skirt';
        return y < .46 ? 'chest' : 'waist';
    }

    function reactAt(x, y, zone) {
        const now = performance.now();
        const cheek = !zone && y >= .215;
        const mood = zone ? ({chest:'smile', waist:'shy', tail:'surprise', skirt:'smile'})[zone] : cheek ? (now - lastCheek < 2400 ? 'angry' : 'shy')
            : y < .15 && (x < .38 || x > .65) ? 'surprise' : 'smile';
        lastCheek = cheek ? now : -Infinity;
        clearTimeout(moodTimer);
        S.els.root.classList.remove('fd-blink');
        S.els.root.dataset.mood = mood;
        if (S.settings.dragonTalk) speak(zone || mood);
        moodTimer = setTimeout(resetMood, 1600);
    }


    return { bodyZone, reactAt, resetMood };
}
