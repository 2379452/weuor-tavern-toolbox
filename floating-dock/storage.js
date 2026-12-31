export function createStorage({ S, ctx, clamp, uid, bindApiItem, lines }) {
    const EXT_ID = 'floating-dock';
    const DEFAULTS = {
        enabled: true,
        side: 'right',        // left | right
        top: null,            // px，null = 自动
        size: 46,
        opacity: 1,           // 0.2 ~ 1
        tucked: true,        // 是否贴边隐藏
        hidden: false,        // 是否隐藏小龙娘
        zIndex: 12000,
        autoDiscover: true,
        autoCollapse: true,   // 唤醒后自动收起
        items: [],
        ignored: [],
    };

    function store() {
        const c = ctx();
        if (c && c.extensionSettings) {
            if (!c.extensionSettings[EXT_ID]) c.extensionSettings[EXT_ID] = {};
            return c.extensionSettings[EXT_ID];
        }
        if (window.extension_settings) {
            if (!window.extension_settings[EXT_ID]) window.extension_settings[EXT_ID] = {};
            return window.extension_settings[EXT_ID];
        }
        return null;
    }

    function loadSettings() {
        const raw = store() || {};
        const s = Object.assign({}, DEFAULTS, raw);
        s.enabled = raw.enabled !== false;
        s.drawerPosition = ['left','button','center'].includes(raw.drawerPosition) ? raw.drawerPosition : 'right';
        s.columns = ['1','2','auto'].includes(raw.columns) ? raw.columns : '1';
        s.shortcut = raw.shortcut === 'menu' ? 'menu' : 'qr';
        // Beta 2–4 used source/key rows for QR and wand buttons. Their original
        // layout is kept separately. Do not convert these rows to hidden rules.
        s.items = Array.isArray(raw.items) ? raw.items.filter(i =>
            i && !i.source && (!i.kind || i.kind === 'ball') &&
            typeof i.selector === 'string' && i.selector.trim() &&
            !['#fd-qr','#fd-wand-item'].includes(i.selector)) : [];
        s.ignored = Array.isArray(raw.ignored) ? raw.ignored.slice(0, 200) : [];
        s.size = clamp(Number(s.size) || 46, 34, 64);
        s.opacity = clamp(Number(s.opacity) || 1, 0.2, 1);
        s.zIndex = clamp(Number(s.zIndex) || 12000, 1000, 999999);
        s.side = s.side === 'left' ? 'left' : 'right';
        s.tucked = !!s.tucked;
        s.hidden = !!s.hidden;
        s.peekSeconds = clamp(Number(s.peekSeconds) || 3, 1, 15);
        s.motion = raw.motion !== false;
        s.reactions = raw.reactions !== false;
        s.generationHints = raw.generationHints !== false;
        s.proactive = raw.proactive !== false;
        s.sceneGap = clamp(Number(raw.sceneGap) || 3, 1, 30);
        s.dragonPrompt = typeof raw.dragonPrompt === 'string' ? raw.dragonPrompt.slice(0, 2000) : '';
        s.dragonTalk = raw.dragonTalk !== false;
        s.talkGap = clamp(Number.isFinite(raw.talkGap) ? raw.talkGap : 3, 0, 30);
        s.dragonLines = {};
        for (const key of Object.keys(lines)) {
            const list = raw.dragonLines?.[key];
            if (Array.isArray(list)) s.dragonLines[key] = list.filter(v => typeof v === 'string' && v.trim() && Array.from(v).length <= 28).slice(0,9);
        }
        s.noticeSeconds = clamp(Number(raw.noticeSeconds) || 3, 1, 8);
        S.settings = s;
        S.items = s.items.map((d) => Object.assign({
            id: uid(),
            label: '悬浮窗',
            icon: '✦',
            kind: 'ball',
            hidden: true,
            builtin: false,
        }, d));
        for (const it of S.items) {
            if (!it.custom && it.selector === '#addon-console-fab') {
                it.label = '世界简报';
                if (!it.icon || it.icon === '✦' || it.icon === '打') it.icon = '🌍';
            }
            if (it.selector === '#opf-launcher') {
                if (!it.icon || it.icon === '✦' || it.icon === '始') it.icon = '📖';
            }
            if (it.selector === '#quest-helper-fab') {
                if (!it.icon || it.icon === '✦' || it.icon === '打') it.icon = '📜';
            }
            if (it.selector && it.selector.indexOf('char-info-library') >= 0) {
                if (!it.icon || it.icon === '✦' || it.icon === '打') it.icon = '👥';
            }
            if (S.apiDefs.has(it.id)) bindApiItem(it, S.apiDefs.get(it.id));
        }
    }

    function save() {
        const st = store();
        if (st) {
            st.columns = S.settings.columns;
            st.enabled = S.settings.enabled;
            st.drawerPosition = S.settings.drawerPosition;
            st.shortcut = S.settings.shortcut;
            st.hidden = S.settings.hidden;
            st.side = S.settings.side;
            st.top = S.settings.top;
            st.size = S.settings.size;
            st.opacity = S.settings.opacity;
            st.tucked = S.settings.tucked;
            st.zIndex = S.settings.zIndex;
            st.autoDiscover = S.settings.autoDiscover;
            st.motion = S.settings.motion;
            st.reactions = S.settings.reactions;
            st.generationHints = S.settings.generationHints;
            st.proactive = S.settings.proactive;
            st.sceneGap = S.settings.sceneGap;
            st.dragonPrompt = S.settings.dragonPrompt;
            st.dragonTalk = S.settings.dragonTalk;
            st.dragonLines = { ...S.settings.dragonLines };
            st.talkGap = S.settings.talkGap;
            st.noticeSeconds = S.settings.noticeSeconds;
            st.peekSeconds = S.settings.peekSeconds;
            st.autoCollapse = S.settings.autoCollapse;
            st.items = S.items.map((it) => ({
                id: it.id,
                group: it.group || '',
                custom: !!it.custom,
                identity: it.identity || '',
                label: it.label,
                icon: it.icon,
                kind: it.kind,
                selector: it.selector,
                hostSelector: it.hostSelector || '',
                hidden: !!it.hidden,
                builtin: !!it.builtin,
            }));
            st.ignored = S.settings.ignored;
        }
        const c = ctx();
        if (c && typeof c.saveSettingsDebounced === 'function') {
            try { c.saveSettingsDebounced(); } catch (e) { /* ignore */ }
        }
    }
    return {loadSettings, save};
}
