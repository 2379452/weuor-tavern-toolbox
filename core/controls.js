// Flush pending slider edits before the page is frozen or navigated away.
export function buffered(write) {
    let timer;
    function flush() {
        if (!timer) return;
        clearTimeout(timer);
        timer = null;
        write();
    }
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
    return (defer = false) => {
        clearTimeout(timer);
        timer = null;
        if (defer === true) timer = setTimeout(flush, 180);
        else write();
    };
}

// One foreground clock for both layout and discovery.
export function foregroundClock(run, resume, pause) {
    let timer, seconds;
    function stop() {
        clearTimeout(timer);
        timer = null;
        pause();
    }
    function schedule() {
        const step = Math.min(6 - seconds % 6, 15 - seconds % 15);
        timer = setTimeout(() => {
            if (document.hidden) return stop();
            seconds += step;
            run(seconds);
            schedule();
        }, step * 1000);
    }
    function start(restored = true) {
        if (timer || document.hidden) return;
        seconds = 0;
        schedule();
        if (restored) resume();
    }
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
    window.addEventListener('pagehide', stop);
    window.addEventListener('pageshow', () => start());
    start(false);
}

export function moveReply(rows, r, c, dest, slot) {
    const from = rows[r], to = rows[dest];
    if (!from?.[c] || !to) return false;
    const [key] = from.splice(c, 1);
    if (slot === 'new') rows.splice(dest + 1, 0, [key]);
    else to.splice(slot - Number(from === to && c < slot), 0, key);
    if (!from.length) rows.splice(rows.indexOf(from), 1);
    return true;
}

// Pointer capture keeps touch drags inside the editor. No document-level drag listeners.
export function holdDrag(handle, selector, drop) {
    handle.classList.add('wt-grip');
    let pointer, timer, active, hit, startY, lastY, scrolling, blockClick = false;
    const reset = () => {
        clearTimeout(timer);
        hit?.classList.remove('wt-target');
        handle.classList.remove('wt-held');
        hit = pointer = null;
        active = false;
    };
    handle.addEventListener('pointerdown', e => {
        if (pointer != null || e.button !== 0 || e.isPrimary === false) return;
        blockClick = scrolling = false;
        startY = lastY = e.clientY;
        pointer = e.pointerId;
        handle.setPointerCapture(pointer);
        timer = setTimeout(() => {
            active = blockClick = true;
            handle.classList.add('wt-held');
        }, 320);
    });
    function locate(e) {
        hit?.classList.remove('wt-target');
        hit = document.elementFromPoint(e.clientX, e.clientY)?.closest(selector);
        hit?.classList.add('wt-target');
        const scroller = handle.closest('.bl-list, .fd-view');
        if (scroller && hit) {
            const rect = scroller.getBoundingClientRect();
            if (e.clientY < rect.top + 24) scroller.scrollTop -= 10;
            if (e.clientY > rect.bottom - 24) scroller.scrollTop += 10;
        }
    }
    handle.addEventListener('pointermove', e => {
        if (pointer !== e.pointerId) return;
        if (active) return locate(e);
        // Before the hold threshold, vertical swipes must still scroll the list.
        if (scrolling || Math.abs(e.clientY - startY) > 7) {
            clearTimeout(timer);
            scrolling = blockClick = true;
            const box = handle.closest('.bl-list, .fd-view');
            if (box) box.scrollTop += lastY - e.clientY;
            lastY = e.clientY;
        }
    });
    handle.addEventListener('pointerup', e => {
        if (pointer !== e.pointerId) return;
        if (active) locate(e);
        const target = hit;
        reset();
        if (target) drop(target, e);
    });
    for (const name of ['pointercancel','lostpointercapture']) {
        handle.addEventListener(name, e => { if (pointer === e.pointerId) reset(); });
    }
    handle.addEventListener('contextmenu', e => e.preventDefault());
    handle.addEventListener('click', e => {
        if (blockClick && e.detail) {
            e.stopImmediatePropagation();
            e.preventDefault();
            blockClick = false;
        }
    }, true);
}
