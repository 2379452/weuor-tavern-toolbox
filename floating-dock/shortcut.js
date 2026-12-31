// The preferred slot may not exist yet (QR extension disabled, menu rebuilding).
// Keep the preference separate from the slot currently in use.
export const ownKey = key => key === 'id:fd-qr' || key === 'id:fd-wand-item';
export const protectedNode = node => !!node && (
    ownKey('id:' + node.id) ||
    !!node.closest?.('#fd-qr, #fd-wand-item, #weuor-toolbox, #fd-panel, #fd-root, #bl-panel') ||
    !!node.querySelector?.('#fd-qr, #fd-wand-item, #weuor-toolbox')
);

export function createShortcut({S, el, togglePanel, positionPanel, save}) {
    const buttons = {};
    function create(slot) {
        const menu = slot === 'menu';
        const button = el('button', {
            id: menu ? 'fd-wand-item' : 'fd-qr',
            type:'button', title:'收纳盒',
            class: menu ? 'list-group-item flex-container flexGap5 interactable' : 'qr--button menu_button interactable',
            'aria-controls':'fd-panel', 'aria-expanded':'false',
        }, '收纳盒');
        if (menu) button.innerHTML = '<span class="fa-solid fa-box-archive" aria-hidden="true"></span><span>收纳盒</span>';
        button.addEventListener('click', e => {
            e.preventDefault();
            e.stopPropagation();
            if (menu) {
                const host = button.closest('#extensionsMenu');
                if (host) {
                    host.classList.remove('open','show');
                    host.style.display = 'none';
                    host.setAttribute('aria-hidden','true');
                }
            }
            if (S.settings.enabled) togglePanel();
            else window.ButtonLayout?.open('drawer');
        });
        return button;
    }

    function mount() {
        const bar = document.getElementById('qr--bar');
        const hosts = {
            qr: bar?.querySelector('.qr--buttons') || bar,
            menu: document.getElementById('extensionsMenu')
        };
        const preferred = S.settings.shortcut === 'menu' ? 'menu' : 'qr';
        const other = preferred === 'menu' ? 'qr' : 'menu';
        const slot = hosts[preferred]?.isConnected ? preferred : other;
        const host = hosts[slot];
        if (!host?.isConnected) return;
        const button = buttons[slot] ||= create(slot);
        if (button.parentElement !== host) host.append(button);
        if (!button.isConnected || !host.contains(button)) return;
        button.classList.remove('bl-hidden','bl-ball-hidden','fd-adopted');
        button.removeAttribute('data-fd-item');
        button.hidden = false;
        button.classList.toggle('active',!!S.picking);
        const opened = S.els.panel.classList.contains('is-open');
        button.setAttribute('aria-expanded',String(opened));
        S.els.shortcut = button;
        buttons[slot === 'qr' ? 'menu' : 'qr']?.remove();
        if (opened) positionPanel();
    }

    function install() {
        mount();
        const remount = records => {
            const current = S.els.shortcut;
            const preferredId = S.settings.shortcut === 'menu' ? 'fd-wand-item' : 'fd-qr';
            if (current?.isConnected && current.id === preferredId) {
                if (current.id === 'fd-qr' && records.some(r => r.target.id === 'qr--bar')) mount();
                return;
            }
            if (!current?.isConnected || records.some(r =>
                r.target.id === 'qr--bar' || [...r.addedNodes].some(n => n.nodeType === 1 &&
                    (n.id === 'qr--bar' || n.id === 'extensionsMenu' || n.querySelector('#qr--bar,#extensionsMenu')))
            )) mount();
        };
        if (window.__weuorWatchButtons) window.__weuorWatchButtons(remount);
        else new MutationObserver(remount).observe(document.body,{childList:true,subtree:true});
    }

    function setSlot(slot) {
        if (slot !== 'qr' && slot !== 'menu') return;
        S.settings.shortcut = slot;
        mount();
        save();
    }
    return {install,mount,setSlot};
}
