const prefix = 'weuor-tavern-toolbox:';
export function profiles(ids) {
    const key = id => prefix + id;
    const enabled = id => localStorage.getItem(key(id)) !== 'off';
    // Before separate switches existed, the dragon followed the dock.
    if (localStorage.getItem(key('dragon')) === null)
        localStorage.setItem(key('dragon'), enabled('floating-dock') ? 'on' : 'off');
    const snapshot = () => ({
        schema: 'weuor-switches/1',
        switches: Object.fromEntries(ids.map(id => [id, enabled(id)]))
    });
    function apply(data) {
        if (data?.schema !== 'weuor-switches/1' ||
            ids.some(id => typeof data.switches?.[id] !== 'boolean')) throw Error('配置文件格式错误');
        const before = ids.map(id => localStorage.getItem(key(id)));
        try {
            ids.forEach(id => localStorage.setItem(key(id), data.switches[id] ? 'on' : 'off'));
        } catch (error) {
            ids.forEach((id,i) => {
                if (before[i] === localStorage.getItem(key(id))) return;
                if (before[i] === null) localStorage.removeItem(key(id));
                else localStorage.setItem(key(id), before[i]);
            });
            throw error;
        }
    }
    function cardKey() {
        const ctx = window.SillyTavern?.getContext?.();
        const avatar = ctx?.characters?.[ctx.characterId]?.avatar;
        if (!avatar || ctx.groupId != null) throw Error('请先打开单人角色卡');
        return prefix + 'profile:' + encodeURIComponent(avatar);
    }
    return {snapshot, apply, enabled, key, cardKey};
}
