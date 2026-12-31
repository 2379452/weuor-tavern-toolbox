// Store source identities, never live DOM nodes, in the mixed drawer.
// Re-resolve on use because SillyTavern rebuilds both bars during chat changes.
export function createRegistry({S, uid, save, renderPanel, removeItem, adopt, adoptMany, scanDeep,
    applyEnabled, shortcut, setPicking, closePanel, resolveTarget}) {
    let layout;
    const matching = (source, key) => S.items.find(i => i.source === source && i.key === key);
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
    function place(source, key, label) {
        if (!S.settings.enabled || !['qr','menu'].includes(source) || !key ||
            matching(source,key) || !layout?.resolve(source,key)) return false;
        S.items.push({id:uid(),source,key,label,icon:'✦',hidden:true,kind:'button',selector:''});
        changed();
        return true;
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
        resolve(item) { return layout?.resolve(item.source,item.key) || null; },
        get enabled() { return S.settings.enabled; },
        get items() { return S.items.slice(); },
        get discovered() { return S.discovered.slice(); },
        matching, place, move, enable, changed, removeItem, adoptMany, shortcut, resolveTarget,
        scan() { scanDeep(true); },
        pick() { closePanel(); setPicking(true); },
        adopt(candidate) {
            if (!S.settings.enabled) return null;
            return adopt(candidate.el, {label:candidate.label,icon:candidate.icon,
                hostSelector:candidate.hostSelector || ''});
        },
        setOption(key,value) {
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
        apply() { layout?.apply(); }
    };
}
