// Only floating controls are eligible for the drawer.
export function createRegistry({S, save, renderPanel, removeItem, adopt, adoptMany, scanDeep,
    applyEnabled, shortcut, setPicking, closePanel}) {
    let layout;
    function changed() {
        save();
        renderPanel();
        layout?.apply();
    }
    function enable(value) {
        if (value) localStorage.removeItem('weuor-tavern-toolbox:drawer-paused');
        S.settings.enabled = value;
        applyEnabled();
        changed();
    }
    function move(item, offset) {
        const i = S.items.indexOf(item), j = i + offset;
        if (i < 0 || j < 0 || j >= S.items.length) return;
        S.items.splice(i,1);
        S.items.splice(j,0,item);
        changed();
    }
    return {
        get hasHiddenBalls() { return !!layout?.hasHiddenBalls(); },
        claim(node,origin) { layout?.claim(node,origin); },
        attach(api) { layout = api; },
        get enabled() { return S.settings.enabled; },
        get items() { return S.items.slice(); },
        get discovered() { return S.discovered.slice(); },
        move, enable, changed, removeItem, adoptMany, shortcut,
        scan() { scanDeep(true); },
        pick() { closePanel(); setPicking(true); },
        adopt(candidate) {
            if (!S.settings.enabled) return null;
            return adopt(candidate.el, {label:candidate.label,icon:candidate.icon,
                hostSelector:candidate.hostSelector || ''});
        },
        setOption(key,value) {
            if (key === 'columns' && ['1','2','auto'].includes(value)) {
                S.settings.columns = value;
                save();
                renderPanel();
                return;
            }
            if (key === 'drawerPosition' && ['left','center','button','right'].includes(value)) {
                S.settings.drawerPosition = value;
                shortcut.mount();
                save();
                return;
            }
            if (!['autoDiscover','autoCollapse'].includes(key)) return;
            S.settings[key] = !!value;
            if (key === 'autoDiscover' && value) scanDeep(true);
            save();
        },
        option(key) { return S.settings[key]; },
        syncBalls(list) { layout?.syncBalls(list); },
        refresh() { layout?.refresh(); },
        apply() { layout?.apply(); },
        maintain() { layout?.maintain(); },
        chatChanged() { layout?.chatChanged(); }
    };
}
