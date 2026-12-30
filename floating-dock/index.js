// 悬浮收纳盒 · 工具箱模块
if (!window.FloatingDock) {
(function () {
    if (!document.getElementById('fd-style')) {
        var style = document.createElement('style');
        style.id = 'fd-style';
        style.textContent = `/* 悬浮收纳盒 · style.css\n * 一个可贴边隐藏的球 + 从球下方「向下延伸」的竖向小抽屉（再往下是它自己的设置页）\n * 自带配色，不依赖主题变量（某些手机主题下 --SmartThemeBlurTintColor 是透明的）\n */\n\n/* ---------- 被收纳的对象 ---------- */\n.fd-adopted {\n    visibility: hidden !important;\n    pointer-events: none !important;\n}\n\n/* ---------- 根 ---------- */\n#fd-ball .fd-ball-badge, #fd-ball .fd-ball-dot { display: none !important; } #fd-ball .fd-ball-badge, #fd-ball .fd-ball-dot { display: none !important; }
#fd-root {\n    --fd-size: 46px;\n    --fd-opacity: 1;\n    --fd-panel: rgba(18, 20, 30, 0.96);\n    --fd-panel-2: rgba(255, 255, 255, 0.08);\n    --fd-text: #edeff7;\n    --fd-muted: rgba(237, 239, 247, 0.55);\n    --fd-line: rgba(255, 255, 255, 0.14);\n    --fd-accent: #7aa2ff;\n    --fd-accent-ink: #0a1020;\n    --fd-shadow: 0 12px 34px rgba(0, 0, 0, 0.45);\n    position: fixed;\n    left: 0;\n    top: 0;\n    width: var(--fd-size);\n    height: calc(var(--fd-size) * 3);\n    z-index: 12000;\n    font-family: inherit;\n    color: var(--fd-text);\n    -webkit-tap-highlight-color: transparent;\n}\n\n#fd-root[data-picking=\"1\"] .fd-ball {\n    box-shadow: 0 0 0 2px var(--fd-accent), var(--fd-shadow);\n}\n\n/* 小龙娘贴边探头。只移动图像，触控区域保持不变。 */
#fd-ball.fd-ball {
    position: relative;
    display: grid;
    place-items: center;
    width: var(--fd-size);
    height: calc(var(--fd-size) * 3);
    padding: 0;
    margin: 0;
    border: 0;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
    overflow: hidden;
    cursor: grab;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    opacity: var(--fd-opacity);
    font-size: calc(var(--fd-size) * .7);
}
#fd-ball:focus-visible { outline: 2px solid #c6a7ff; outline-offset: -2px; }
#fd-root.is-dragging #fd-ball { cursor: grabbing; }
#fd-ball .fd-peek {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    pointer-events: none;
}
#fd-root[data-side="left"] .fd-peek { transform: scaleX(-1); }
#fd-ball .fd-face {
    display: block;
    position: relative;
    width: 100%;
    height: 100%;
    filter: drop-shadow(0 1px 1px #27153788);
    transition: transform 460ms cubic-bezier(.22,.75,.27,1);
}
#fd-ball .fd-dragon, #fd-ball .fd-lids {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
}
#fd-ball .fd-lids { opacity: 0; }
#fd-root.is-tucked[data-state="tucked"] #fd-ball .fd-face {
    /* The near eye ends at 57% of the artwork. */
    transform: translateX(40%);
}
/* Three brief blinks at uneven intervals. Only the eyelids move. */
@media (prefers-reduced-motion: no-preference) {
    #fd-root.is-tucked[data-state="tucked"]:not(.is-dragging) #fd-ball .fd-lids {
        animation: fd-idle-blink 18s linear infinite;
    }
}
@keyframes fd-idle-blink {
    0%, 22%, 23%, 49%, 50%, 89%, 90%, 100% { opacity: 0; }
    22.25%, 22.7%, 49.25%, 49.7%, 89.25%, 89.7% { opacity: 1; }
}
#fd-root.fd-blink #fd-ball .fd-lids { animation: fd-blink 165ms ease-in-out 460ms; }
@keyframes fd-blink {
    0%,100% { opacity: 0; }
    25%,70% { opacity: 1; }
}
@media (prefers-reduced-motion:reduce) {
    #fd-root #fd-ball .fd-face { transition: none !important; }
    #fd-root #fd-ball .fd-lids { animation: none; }
}

/* ---------- 向下延伸的面板 ---------- */\n#fd-panel.fd-panel {\n    position: fixed;\n    display: none;\n    flex-direction: column;\n    box-sizing: border-box;\n    padding: 6px;\n    border-radius: 16px;\n    border: 1px solid var(--fd-line);\n    background: var(--fd-panel);\n    backdrop-filter: blur(16px) saturate(1.15);\n    -webkit-backdrop-filter: blur(16px) saturate(1.15);\n    box-shadow: var(--fd-shadow);\n    color: var(--fd-text);\n    font-size: 13px;\n    line-height: 1.45;\n    opacity: 0.96;\n    opacity: max(0.88, var(--fd-opacity));\n    overflow: hidden;\n    overscroll-behavior: contain;\n    transform-origin: top center;\n}\n\n#fd-panel.fd-panel.is-open {\n    display: flex;\n    animation: fd-drop 180ms cubic-bezier(0.2, 0.9, 0.3, 1);\n}\n\n@keyframes fd-drop {\n    from { opacity: 0; transform: translateY(-8px) scaleY(0.92); }\n    to { transform: none; }\n}\n\n.fd-view {\n    min-height: 0;\n    overflow-y: auto;\n    overscroll-behavior: contain;\n    scrollbar-width: thin;\n    display: flex;\n    flex-direction: column;\n    gap: 5px;\n}\n\n.fd-view[hidden] {\n    display: none;\n}\n\n/* ---------- 主列表：竖着排的悬浮球 ---------- */\n.fd-view-list {\n    align-items: center;\n}\n\n.fd-dock-item {
    flex: 0 0 auto;
    width: calc(var(--fd-size) * 0.913);
    height: calc(var(--fd-size) * 0.913);
    padding: 0;
    margin: 0;
    border-radius: 50%;
    border: 1px solid var(--fd-line);
    background: var(--fd-panel-2);
    color: var(--fd-text);
    display: grid;
    place-items: center;
    font-size: calc(var(--fd-size) * 0.39);
    line-height: 1;
    cursor: pointer;
    transition: transform 120ms ease, background 120ms ease, border-color 120ms ease;
}\n\n.fd-dock-item:hover {\n    background: rgba(255, 255, 255, 0.16);\n    border-color: var(--fd-accent);\n}\n\n.fd-dock-item:active {\n    transform: scale(0.94);\n}\n\n.fd-dock-ico {
    pointer-events: none;
    font-size: calc(var(--fd-size) * 0.39);
    line-height: 1;
}\n\n.fd-dock-add {\n    color: #a8ecc0;\n    border-style: dashed;\n    border-color: rgba(168, 236, 192, 0.5);\n    font-size: 20px;\n}\n\n.fd-dock-gear {\n    font-size: 17px;\n}\n\n.fd-dock-tuck {\n    font-size: 18px;\n    opacity: 0.8;\n}\n\n.fd-dock-sep {\n    flex: 0 0 auto;\n    width: 26px;\n    height: 1px;\n    margin: 2px 0;\n    background: var(--fd-line);\n}\n\n.fd-dock-empty {
    flex: 0 0 auto;
    width: calc(var(--fd-size) * 0.87);
    height: calc(var(--fd-size) * 0.87);
    display: grid;
    place-items: center;
    border-radius: 50%;
    border: 1px dashed var(--fd-line);
    color: var(--fd-muted);
    font-size: calc(var(--fd-size) * 0.26);
}\n\n.fd-dock-item.is-pulse {\n    animation: fd-pulse-item 700ms ease-out;\n}\n\n@keyframes fd-pulse-item {\n    0% { box-shadow: 0 0 0 0 rgba(122, 162, 255, 0.75); }\n    100% { box-shadow: 0 0 0 12px rgba(122, 162, 255, 0); }\n}\n\n/* ---------- 设置页 ---------- */\n.fd-view-settings {\n    gap: 8px;\n    padding: 2px;\n    font-size: 13px;\n}\n\n.fd-set-head {\n    display: flex;\n    align-items: center;\n    gap: 6px;\n    padding-bottom: 2px;\n}\n\n.fd-set-back {\n    width: 26px;\n    height: 26px;\n    padding: 0;\n    border: 0;\n    border-radius: 8px;\n    background: transparent;\n    color: var(--fd-text);\n    font-size: 18px;\n    line-height: 1;\n    cursor: pointer;\n}\n\n.fd-set-back:hover {\n    background: var(--fd-panel-2);\n}\n\n.fd-set-title {\n    font-weight: 700;\n    font-size: 13px;\n}\n\n.fd-set-ver {\n    margin-left: auto;\n    color: var(--fd-muted);\n    font-size: 11px;\n}\n\n.fd-set-row {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    min-height: 30px;\n}\n\n.fd-set-label {\n    flex: 0 0 46px;\n    color: var(--fd-muted);\n    font-size: 12px;\n}\n\n.fd-set-row input[type=\"range\"] {\n    flex: 1 1 auto;\n    min-width: 0;\n    accent-color: var(--fd-accent);\n}\n\n.fd-set-val {\n    flex: 0 0 40px;\n    text-align: right;\n    font-size: 12px;\n    color: var(--fd-muted);\n    font-variant-numeric: tabular-nums;\n}\n\n.fd-set-check {\n    cursor: pointer;\n}\n\n.fd-set-check input {\n    accent-color: var(--fd-accent);\n    margin: 0;\n}\n\n.fd-set-btn {\n    flex: 1 1 auto;\n    min-height: 32px;\n    padding: 6px 10px;\n    border-radius: 9px;\n    border: 1px solid var(--fd-line);\n    background: var(--fd-panel-2);\n    color: var(--fd-text);\n    font: inherit;\n    font-size: 12px;\n    cursor: pointer;\n    white-space: nowrap;\n}\n\n.fd-set-btn:hover {\n    background: rgba(255, 255, 255, 0.15);\n}\n\n.fd-set-btn-primary {\n    background: var(--fd-accent);\n    color: var(--fd-accent-ink);\n    border-color: transparent;\n    font-weight: 700;\n}\n\n.fd-set-ops {\n    display: flex;\n    gap: 6px;\n    margin-top: 2px;\n}\n\n.fd-set-section {\n    margin-top: 4px;\n    font-size: 11px;\n    font-weight: 700;\n    letter-spacing: 0.06em;\n    color: var(--fd-muted);\n}\n\n.fd-set-section-new {\n    color: #ffb648;\n}\n\n.fd-set-hint {\n    font-size: 12px;\n    color: var(--fd-muted);\n}\n\n.fd-set-item {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    padding: 4px 6px;\n    border-radius: 8px;\n    background: var(--fd-panel-2);\n}\n\n.fd-set-item-name {\n    min-width: 0;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    white-space: nowrap;\n}\n\n.fd-set-mini {\n    flex: 0 0 auto;\n    padding: 4px 9px;\n    border-radius: 7px;\n    border: 1px solid var(--fd-line);\n    background: transparent;\n    color: var(--fd-text);\n    font: inherit;\n    font-size: 11px;\n    cursor: pointer;\n}\n\n.fd-set-mini:hover {\n    background: rgba(255, 255, 255, 0.14);\n}\n\n.fd-set-mini-add {\n    color: #a8ecc0;\n    border-color: rgba(168, 236, 192, 0.45);\n}\n\n/* ---------- 点选模式 ---------- */\nbody.fd-picking,\nbody.fd-picking * {\n    cursor: crosshair !important;\n}\n\nbody.fd-picking::after {\n    content: \"点一下要收纳的悬浮球 / 悬浮窗（Esc 取消）\";\n    position: fixed;\n    left: 50%;\n    top: 14px;\n    transform: translateX(-50%);\n    z-index: 2147483000;\n    padding: 8px 14px;\n    border-radius: 999px;\n    background: rgba(12, 14, 22, 0.92);\n    color: #fff;\n    font-size: 12px;\n    line-height: 1.2;\n    pointer-events: none;\n    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);\n    white-space: nowrap;\n}\n\n/* ---------- 酒馆扩展设置区 ---------- */\n.fd-settings {\n    margin: 8px 0;\n    padding: 10px 12px;\n    border-radius: 12px;\n    border: 1px solid var(--SmartThemeBorderColor, rgba(127, 127, 127, 0.3));\n    background: rgba(127, 127, 127, 0.08);\n    font-size: 13px;\n}\n\n.fd-settings-title {\n    font-weight: 700;\n    margin-bottom: 6px;\n}\n\n.fd-settings-title small {\n    font-weight: 400;\n    opacity: 0.55;\n}\n\n.fd-settings-row {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    min-height: 30px;\n}\n\n.fd-settings-btns {\n    display: flex;\n    gap: 6px;\n    margin-top: 6px;\n    flex-wrap: wrap;\n}\n\n.fd-settings .fd-btn {\n    flex: 1 1 auto;\n    min-height: 32px;\n    padding: 6px 10px;\n    border-radius: 9px;\n    border: 1px solid var(--SmartThemeBorderColor, rgba(127, 127, 127, 0.35));\n    background: rgba(127, 127, 127, 0.14);\n    color: var(--SmartThemeBodyColor, inherit);\n    font: inherit;\n    font-size: 12px;\n    cursor: pointer;\n}\n\n.fd-settings .fd-btn:hover {\n    background: rgba(127, 127, 127, 0.26);\n}\n\n.fd-hint {\n    margin: 4px 0;\n    font-size: 12px;\n    line-height: 1.6;\n    opacity: 0.65;\n}\n\n/* ---------- 窄屏 / 矮屏 ---------- */\n@media (max-width: 640px), (max-height: 500px) {\n\n    .fd-set-btn {\n        min-height: 38px;\n        font-size: 13px;\n    }\n\n    .fd-set-row {\n        min-height: 36px;\n    }\n}\n\n/* 触屏去掉 hover 效果，避免点完卡住 */\n@media (hover: none) {\n    #fd-ball.fd-ball:hover {\n        border-color: var(--fd-line);\n    }\n    .fd-dock-item:hover {\n        background: var(--fd-panel-2);\n        border-color: var(--fd-line);\n    }\n}\n\n/* 减少动效偏好 */\n@media (prefers-reduced-motion: reduce) {\n    #fd-panel.fd-panel.is-open,\n    #fd-ball.fd-ball {\n        animation: none !important;\n        transition: none !important;\n    }\n    #fd-ball.has-new .fd-ball-dot {\n        animation: none;\n    }\n}\n`;
        style.textContent += `
#weuor-dock[hidden] { display:none; }
#weuor-dock {
    min-width:0; padding:10px; border:1px solid var(--fd-line); border-radius:10px;
    --fd-line:rgba(150,150,160,.35); --fd-panel-2:rgba(150,150,160,.12);
    --fd-muted:currentColor; --fd-text:currentColor; --fd-accent:#8eafff; --fd-accent-ink:#101524;
}
#weuor-dock input[type=range] { min-width:0; width:0; }
#weuor-dock .fd-set-row, #weuor-dock .fd-set-ops { flex-wrap:wrap; }
#weuor-toolbox #weuor-dock button { width:auto; min-width:0; }
#weuor-toolbox #weuor-dock .fd-set-ico-btn { width:28px; }
#weuor-dock .fd-management { display:flex; flex-direction:column; gap:6px; margin-top:10px; }
`;
        (document.head || document.documentElement).appendChild(style);
    }
})();

/* 悬浮收纳盒 Floating Dock v1.2.0 · for SillyTavern / TauriTavern
 * 一个能贴边隐藏的球：点一下向下伸出被收纳的悬浮球，最底下是它自己的设置。
 * 设计原则：不碰别人的代码，只做「隐藏 + 代理点击」。
 */
(function () {
    'use strict';

    const dockArt = document.currentScript?.src
        ? new URL('./dragon.webp?v=13', document.currentScript.src).href
        : './dragon.webp?v=13';
    if (window.__fdLoaded) return;
    window.__fdLoaded = true;

    const EXT_ID = 'floating-dock';
    const VERSION = '1.3.1';
    const ADOPT_CLASS = 'fd-adopted';

    const DEFAULTS = {
        enabled: true,
        side: 'right',        // left | right
        top: null,            // px，null = 自动
        size: 46,
        opacity: 1,           // 0.2 ~ 1
        tucked: true,        // 是否贴边隐藏
        hidden: false,        // 是否隐藏悬浮球
        zIndex: 12000,
        autoDiscover: true,
        autoCollapse: true,   // 唤醒后自动收起
        items: [],
        ignored: [],
    };

    const S = {
        ready: false,
        settings: null,
        items: [],
        discovered: [],
        els: {},
        view: 'list',         // list | settings
        drag: null,
        picking: false,
        timers: [],
        observer: null,
        scanTimer: 0,
        lastDeepScan: 0,
        apiDefs: new Map(),
    };

    /* ============================ 小工具 ============================ */

    const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

    function ctx() {
        try {
            if (window.SillyTavern && typeof window.SillyTavern.getContext === 'function') {
                return window.SillyTavern.getContext();
            }
        } catch (e) { /* ignore */ }
        return null;
    }

    function cssEscape(s) {
        if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(String(s));
        return String(s).replace(/[^a-zA-Z0-9_\u00a0-\uffff-]/g, (ch) => '\\' + ch);
    }

    function el(tag, attrs, text) {
        const node = document.createElement(tag);
        if (attrs) {
            for (const k in attrs) {
                if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
                const v = attrs[k];
                if (v === undefined || v === null || v === false) continue;
                if (k === 'class') node.className = v;
                else if (k === 'dataset') Object.assign(node.dataset, v);
                else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
                else node.setAttribute(k, v === true ? '' : String(v));
            }
        }
        if (text !== undefined && text !== null) node.textContent = String(text);
        return node;
    }

    function uid() {
        return 'it_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    }

    function toast(msg) {
        try {
            if (window.toastr && typeof window.toastr.info === 'function') {
                window.toastr.info(String(msg), '', { timeOut: 2200, extendedTimeOut: 1200 });
                return;
            }
        } catch (e) { /* ignore */ }
        console.log('[收纳盒]', msg);
    }

    function isMobile() {
        try {
            return window.matchMedia('(max-width: 640px), (max-height: 500px)').matches;
        } catch (e) {
            return window.innerWidth <= 640 || window.innerHeight <= 500;
        }
    }

    const SHADOW_STYLE_ATTR = 'data-fd-shadow-style';

    function safeQuery(sel) {
        if (!sel) return null;
        const s = String(sel);
        if (s.indexOf(' >>> ') === -1) {
            try { return document.querySelector(s); } catch (e) { return null; }
        }
        const parts = s.split(' >>> ');
        let root = document;
        let el = null;
        for (let i = 0; i < parts.length; i++) {
            const part = parts[i].trim();
            if (!part || !root) return null;
            try { el = root.querySelector(part); } catch (e) { return null; }
            if (!el) return null;
            if (i < parts.length - 1) {
                root = el.shadowRoot;
                if (!root) return null;
            }
        }
        return el;
    }

    function ensureAdoptStyle(node) {
        if (!node || typeof node.getRootNode !== 'function') return;
        const root = node.getRootNode();
        if (!root || root === document || root.nodeType !== 11) return;
        try {
            if (root.querySelector('style[' + SHADOW_STYLE_ATTR + ']')) return;
            const st = document.createElement('style');
            st.setAttribute(SHADOW_STYLE_ATTR, '1');
            st.textContent = '.' + ADOPT_CLASS + ' { visibility: hidden !important; pointer-events: none !important; }';
            root.appendChild(st);
        } catch (e) { /* ignore */ }
    }

    /* ============================ 设置读写 ============================ */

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
        s.items = Array.isArray(raw.items) ? raw.items.filter((i) => i && i.selector) : [];
        s.ignored = Array.isArray(raw.ignored) ? raw.ignored.slice(0, 200) : [];
        s.skin = raw.skin === 'classic' ? 'classic' : 'mist';
        s.size = clamp(Number(s.size) || 46, 34, 64);
        s.opacity = clamp(Number(s.opacity) || 1, 0.2, 1);
        s.zIndex = clamp(Number(s.zIndex) || 12000, 1000, 999999);
        s.side = s.side === 'left' ? 'left' : 'right';
        s.tucked = !!s.tucked;
        s.hidden = !!s.hidden;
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
            if (it.selector === '#addon-console-fab') {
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
            st.enabled = S.settings.enabled;
            st.hidden = S.settings.hidden;
            st.side = S.settings.side;
            st.top = S.settings.top;
            st.skin = S.settings.skin;
            st.size = S.settings.size;
            st.opacity = S.settings.opacity;
            st.tucked = S.settings.tucked;
            st.zIndex = S.settings.zIndex;
            st.autoDiscover = S.settings.autoDiscover;
            st.autoCollapse = S.settings.autoCollapse;
            st.items = S.items.map((it) => ({
                id: it.id,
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

    /* ============================ 选择器 / 解析 ============================ */

    function localSelectorFor(node, root) {
        if (!node || node.nodeType !== 1) return '';
        const queryRoot = root || document;
        if (node.id) {
            const sel = '#' + cssEscape(node.id);
            try { if (queryRoot.querySelectorAll(sel).length === 1) return sel; } catch (e) { /* ignore */ }
        }
        const parts = [];
        let cur = node;
        let depth = 0;
        while (cur && cur.nodeType === 1 && cur !== document.documentElement && depth < 8) {
            if (cur.id) {
                const idSel = '#' + cssEscape(cur.id);
                try {
                    if (queryRoot.querySelectorAll(idSel).length === 1) { parts.unshift(idSel); break; }
                } catch (e) { /* ignore */ }
            }
            let part = cur.tagName.toLowerCase();
            if (cur !== document.body) {
                const parent = cur.parentElement;
                const siblingParent = parent || (queryRoot && queryRoot.nodeType === 11 ? queryRoot : null);
                const cls = Array.prototype.filter.call(cur.classList || [], (c) => c && c.indexOf('fd-') !== 0);
                let usedCls = [];
                let uniqueInParent = false;
                if (siblingParent && siblingParent.children) {
                    const same = Array.prototype.filter.call(siblingParent.children, (c) => c.tagName === cur.tagName);
                    if (same.length <= 1) {
                        uniqueInParent = true;
                        usedCls = cls.slice(0, 1);
                    } else {
                        for (const c of cls) {
                            const testSel = part + '.' + cssEscape(c);
                            const matches = same.filter((s) => { try { return s.matches(testSel); } catch (e) { return false; } });
                            if (matches.length === 1) {
                                usedCls = [c];
                                uniqueInParent = true;
                                break;
                            }
                        }
                        if (!uniqueInParent && cls.length >= 2) {
                            const pair = cls.slice(0, 2);
                            const testSel = part + '.' + pair.map(cssEscape).join('.');
                            const matches = same.filter((s) => { try { return s.matches(testSel); } catch (e) { return false; } });
                            if (matches.length === 1) {
                                usedCls = pair;
                                uniqueInParent = true;
                            }
                        }
                        if (!uniqueInParent) {
                            usedCls = cls.slice(0, 2);
                            part += ':nth-of-type(' + (same.indexOf(cur) + 1) + ')';
                        }
                    }
                } else {
                    usedCls = cls.slice(0, 1);
                }
                if (usedCls.length) part += '.' + usedCls.map(cssEscape).join('.');
                parts.unshift(part);
                if (depth >= 1 && usedCls.length) {
                    try {
                        const cand = parts.join(' > ');
                        const all = queryRoot.querySelectorAll(cand);
                        if (all.length === 1 && all[0] === node) break;
                    } catch (e) { /* ignore */ }
                }
                cur = parent;
            } else {
                parts.unshift(part);
                break;
            }
            depth++;
        }
        return parts.join(' > ');
    }

    function selectorFor(node) {
        if (!node || node.nodeType !== 1) return '';
        const rn = typeof node.getRootNode === 'function' ? node.getRootNode() : document;
        if (rn && rn !== document && rn.nodeType === 11 && rn.host) {
            const hostSel = selectorFor(rn.host);
            const innerSel = localSelectorFor(node, rn);
            if (!hostSel || !innerSel) return '';
            return hostSel + ' >>> ' + innerSel;
        }
        return localSelectorFor(node, document);
    }

    function maybeMigrateShadowItem(it, node) {
        if (!it || !node || !node.shadowRoot) return node;
        if (it.selector && it.selector.indexOf(' >>> ') !== -1) return node;
        const hr = node.getBoundingClientRect();
        if (hr.width > 0 && hr.height > 0) {
            const clickable = 'button, a, [role="button"], [onclick], input[type="button"], input[type="submit"]';
            try { if (node.matches(clickable)) return node; } catch (e) { /* ignore */ }
        }
        const inner = pickTarget(node);
        if (!inner || inner === node) return node;
        const innerSel = selectorFor(inner);
        if (!innerSel || innerSel === it.selector) return node;
        node.classList.remove(ADOPT_CLASS);
        node.removeAttribute('data-fd-item');
        it.selector = innerSel;
        const preset = presetFor(inner) || presetFor(node);
        if (preset) {
            if (!it.label || it.label === '悬浮窗' || it.label.indexOf('asteria-plan') === 0) it.label = preset.label;
            if (!it.icon || it.icon === '✦') it.icon = preset.icon;
        }
        save();
        renderPanel();
        return inner;
    }

    function resolveTarget(it) {
        const ball = safeQuery(it.selector);
        if (ball) return maybeMigrateShadowItem(it, ball);
        if (it.hostSelector) {
            const host = safeQuery(it.hostSelector);
            if (host) return pickTarget(host) || host;
        }
        return null;
    }

    function pickTarget(host) {
        if (!host) return null;
        const clickable = 'button, a, [role="button"], [onclick], input[type="button"], input[type="submit"]';
        try { if (host.matches(clickable)) return host; } catch (e) { /* ignore */ }
        try {
            const anc = host.closest(clickable);
            if (anc) return anc;
        } catch (e) { /* ignore */ }
        const hr = host.getBoundingClientRect();
        const area = Math.max(1, hr.width * hr.height);
        let best = null;
        let bestArea = 0;
        let list = [];
        try { list = host.querySelectorAll(clickable); } catch (e) { list = []; }
        for (const n of list) {
            const r = n.getBoundingClientRect();
            const a = r.width * r.height;
            if (a < area * 0.45) continue;
            if (a > bestArea) { best = n; bestArea = a; }
        }
        if (!best && host.shadowRoot) {
            try {
                const sList = host.shadowRoot.querySelectorAll(clickable);
                for (const n of sList) {
                    const cs = getComputedStyle(n);
                    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
                    const r = n.getBoundingClientRect();
                    if (r.width < 18 || r.height < 18 || r.width > 150 || r.height > 150) continue;
                    const a = r.width * r.height;
                    if (a > bestArea) { best = n; bestArea = a; }
                }
            } catch (e) { /* ignore */ }
        }
        return best || host;
    }

    function describe(node, fallback) {
        const pick = (n) => {
            if (!n) return '';
            const raw = n.getAttribute('aria-label')
                || n.getAttribute('title')
                || n.getAttribute('data-title')
                || (n.textContent || '').replace(/\s+/g, ' ').trim()
                || n.id
                || '';
            return String(raw).replace(/\s+/g, ' ').trim();
        };
        let label = pick(node);
        if ((!label || label.length > 16) && fallback) {
            const alt = pick(fallback);
            if (alt && (alt.length <= 16 || !label)) label = alt;
        }
        if (!label) label = '悬浮窗';
        return label.length > 12 ? label.slice(0, 12) + '…' : label;
    }

    const PRESETS = [
        { test: (n) => (n.id || '').indexOf('addon-console') >= 0, label: '世界简报', icon: '🌍' },
        { test: (n) => (n.id || '').indexOf('st-chatu8-fab') === 0, label: '绘图球', icon: '🎨' },
        { test: (n) => n.id === 'vertex-paygo-floating' || (n.classList && n.classList.contains('vertex-paygo-floating-ball')), label: '计价模式', icon: '💰' },
        { test: (n) => (n.id || '').indexOf('vertex-paygo-floating') === 0, label: '计价模式', icon: '💰' },
        { test: (n) => (n.id || '').toLowerCase().indexOf('quick-launcher') >= 0, label: '小白启动器', icon: '🧩' },
        { test: (n) => (n.id || '').indexOf('opf-launcher') >= 0, label: '始弦的魔法大典', icon: '📖' },
        { test: (n) => (n.id || '').indexOf('quest-helper-fab') >= 0, label: '冒险手记', icon: '📜' },
        { test: (n) => (n.classList && n.classList.contains('char-info-library-floating-button')) || (n.id || '').indexOf('char-info-library') >= 0, label: '角色列表', icon: '👥' },
        { test: (n) => (n.id || '').indexOf('asteria-planetarium-launcher') >= 0 || (n.id || '').indexOf('asteria-planetarium-host') >= 0, label: '星穹天象仪', icon: '🪐' },
    ];

    function presetFor(node) {
        let cur = node;
        let depth = 0;
        while (cur && cur.nodeType === 1 && depth < 4) {
            for (const p of PRESETS) {
                try { if (p.test(cur)) return p; } catch (e) { /* ignore */ }
            }
            if (cur.parentElement) {
                cur = cur.parentElement;
            } else {
                const rn = typeof cur.getRootNode === 'function' ? cur.getRootNode() : null;
                cur = (rn && rn.nodeType === 11 && rn.host) ? rn.host : null;
            }
            depth++;
        }
        return null;
    }

    /* ============================ 收纳 / 释放 ============================ */

    function applyHide(it) {
        if (!it.hidden) return;
        const node = resolveTarget(it);
        if (!node) return;
        ensureAdoptStyle(node);
        node.classList.add(ADOPT_CLASS);
        node.setAttribute('data-fd-item', it.id);
    }

    function releaseHide(it) {
        const node = resolveTarget(it);
        if (!node) return;
        node.classList.remove(ADOPT_CLASS);
        node.removeAttribute('data-fd-item');
    }

    function applyAll() {
        for (const it of S.items) applyHide(it);
        updateBadge();
    }

    function releaseAll() {
        for (const it of S.items) releaseHide(it);
        const all = document.querySelectorAll('.' + ADOPT_CLASS);
        for (const n of all) {
            n.classList.remove(ADOPT_CLASS);
            n.removeAttribute('data-fd-item');
        }
        if (document.body) {
            for (const c of document.body.children) {
                if (c.shadowRoot) {
                    for (const n of c.shadowRoot.querySelectorAll('.' + ADOPT_CLASS)) {
                        n.classList.remove(ADOPT_CLASS);
                        n.removeAttribute('data-fd-item');
                    }
                }
            }
        }
    }

    function simulateClick(node) {
        if (!node) return false;
        try {
            if (node.id === 'addon-console-fab' && window.__addonConsoleHost && typeof window.__addonConsoleHost.toggle === 'function') {
                window.__addonConsoleHost.toggle();
                return true;
            }
        } catch (e) { /* ignore */ }
        try {
            const r = node.getBoundingClientRect();
            const cx = r.left > 0 ? (r.left + r.width / 2) : 100;
            const cy = r.top > 0 ? (r.top + r.height / 2) : 100;
            const baseTouch = { bubbles: true, cancelable: true, composed: true, clientX: cx, clientY: cy, pointerId: 1, pointerType: 'touch' };
            node.dispatchEvent(new PointerEvent('pointerdown', baseTouch));
            node.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, baseTouch, { buttons: 0 })));
        } catch (e) { /* ignore */ }
        try {
            if (typeof node.click === 'function') {
                node.click();
                return true;
            }
        } catch (e) { /* ignore */ }
        try {
            const base = { bubbles: true, cancelable: true, composed: true, button: 0, buttons: 1, pointerId: 1, isPrimary: true, pointerType: 'mouse' };
            node.dispatchEvent(new PointerEvent('pointerdown', base));
            node.dispatchEvent(new MouseEvent('mousedown', base));
            node.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, base, { buttons: 0 })));
            node.dispatchEvent(new MouseEvent('mouseup', Object.assign({}, base, { buttons: 0 })));
            node.dispatchEvent(new MouseEvent('click', Object.assign({}, base, { buttons: 0 })));
            return true;
        } catch (e) {
            console.warn('[收纳盒] 唤醒失败', e);
            return false;
        }
    }

    function activateItem(it) {
        if (it.kind === 'panel') {
            it.hidden = !it.hidden;
            if (it.hidden) applyHide(it); else releaseHide(it);
            save();
            pulseItem(it.id);
            if (it.hidden === false && S.settings.autoCollapse) setTimeout(closePanel, 160);
            return;
        }
        if (typeof it.open === 'function') {
            try { it.open(); } catch (e) { console.warn(e); }
        } else {
            const node = resolveTarget(it);
            if (!node) {
                toast('「' + it.label + '」已经不在页面上了');
                rescan(true);
                return;
            }
            simulateClick(node);
        }
        pulseItem(it.id);
        if (S.settings.autoCollapse) setTimeout(closePanel, 180);
    }

    function pulseItem(id) {
        const btn = S.els.viewList && S.els.viewList.querySelector('[data-id="' + cssEscape(id) + '"]');
        if (!btn) return;
        btn.classList.remove('is-pulse');
        void btn.offsetWidth;
        btn.classList.add('is-pulse');
        setTimeout(() => btn.classList.remove('is-pulse'), 700);
    }

    function adopt(node, opts) {
        opts = opts || {};
        if (!node || node.nodeType !== 1) return null;
        if (isExcluded(node)) return null;
        const origin = node;
        node = pickTarget(node) || node;
        const preset = presetFor(node) || presetFor(origin);
        const rect = node.getBoundingClientRect();
        if (rect.width * rect.height > window.innerWidth * window.innerHeight * 0.6) {
            toast('这个范围太大了，选个小一点的悬浮窗吧');
            return null;
        }
        const selector = selectorFor(node);
        if (!selector) return null;
        if (S.items.some((i) => i.selector === selector)) {
            toast('已经在盒子里了');
            return null;
        }
        const small = rect.width <= 150 && rect.height <= 150;
        const it = {
            id: uid(),
            label: opts.label || (preset && preset.label) || describe(node, origin),
            icon: opts.icon || (preset && preset.icon) || '✦',
            kind: opts.kind || (small ? 'ball' : 'panel'),
            selector,
            hostSelector: opts.hostSelector || '',
            hidden: true,
            builtin: !!opts.builtin,
        };
        S.items.push(it);
        S.discovered = S.discovered.filter((d) => d.el !== node && d.el !== origin);
        applyHide(it);
        save();
        renderPanel();
        updateBadge();
        toast('已收纳：' + it.label);
        return it;
    }

    function removeItem(it) {
        releaseHide(it);
        S.items = S.items.filter((i) => i !== it);
        save();
        renderPanel();
        updateBadge();
    }

    function ignoreItem(it) {
        releaseHide(it);
        if (it.selector && S.settings.ignored.indexOf(it.selector) === -1) {
            S.settings.ignored.push(it.selector);
            if (S.settings.ignored.length > 200) S.settings.ignored.shift();
        }
        removeItem(it);
    }

    /* ============================ 自动发现 ============================ */

    const EXCLUDE_SEL = [
        '#fd-root', '#chat', '#send_form', '#form_sheld', '#top-bar', '#top-settings-holder',
        '#character_popup', '#dialogue_popup', '#right-nav-panel', '#left-nav-panel',
        '#user-settings-block', '#extensions_settings', '#extensions_settings2',
        '#world_popup', '#options', '.drawer-content', '.mes', '.toast', '.toast-container',
    ].join(',');

    function isExcluded(node) {
        let cur = node;
        while (cur && cur.nodeType === 1) {
            try {
                if (cur.closest(EXCLUDE_SEL)) return true;
                if (cur.closest('#fd-root')) return true;
            } catch (e) { /* ignore */ }
            const rn = typeof cur.getRootNode === 'function' ? cur.getRootNode() : null;
            cur = (rn && rn.nodeType === 11 && rn.host) ? rn.host : null;
        }
        return false;
    }

    function isFloating(node) {
        if (!node || !node.isConnected) return false;
        if (node.closest('#fd-root')) return false;
        let cs;
        try { cs = getComputedStyle(node); } catch (e) { return false; }
        if (!cs) return false;
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        if (parseFloat(cs.opacity || '1') < 0.05) return false;
        const pos = cs.position;
        if (pos !== 'fixed') {
            if (!(pos === 'absolute' && node.closest('#movingDivs'))) return false;
        }
        const r = node.getBoundingClientRect();
        if (r.width < 18 || r.height < 18) return false;
        if (r.width > 150 || r.height > 150) return false;
        if (r.bottom <= 4 || r.right <= 4) return false;
        if (r.top >= window.innerHeight - 4 || r.left >= window.innerWidth - 4) return false;
        const z = parseInt(cs.zIndex, 10);
        if (Number.isFinite(z) && z < 10) return false;
        return true;
    }

    function walk(root, depth, out, seen) {
        if (!root || root.nodeType !== 1 || depth > 4) return;
        if (seen.has(root)) return;
        seen.add(root);
        if (isExcluded(root)) return;
        if (root.classList && root.classList.contains(ADOPT_CLASS)) return;
        if (isFloating(root)) { out.push(root); return; }
        if (root.shadowRoot) {
            const skids = root.shadowRoot.children;
            if (skids && skids.length && skids.length <= 60) {
                for (let i = 0; i < skids.length; i++) walk(skids[i], depth + 1, out, seen);
            }
        }
        const kids = root.children;
        if (!kids || kids.length === 0) return;
        if (kids.length > 60) return;
        for (let i = 0; i < kids.length; i++) walk(kids[i], depth + 1, out, seen);
    }

    function collectRoots() {
        const roots = [];
        const body = document.body;
        if (!body) return roots;
        for (const c of body.children) {
            if (!c || c.nodeType !== 1) continue;
            const tag = c.tagName;
            if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'NOSCRIPT') continue;
            roots.push(c);
        }
        const moving = document.getElementById('movingDivs');
        if (moving) for (const c of moving.children) roots.push(c);
        return roots;
    }

    function scanDeep(force) {
        if (!S.ready || !S.settings || !S.settings.enabled) return;
        if (!S.settings.autoDiscover && !force) return;
        const now = Date.now();
        if (!force && now - S.lastDeepScan < 700) return;
        S.lastDeepScan = now;
        const started = performance.now();
        try { performScan(); }
        finally { window.__weuorStats?.record('收纳盒深度扫描', started); }
    }

    function performScan(roots = null) {

        const found = [];
        const seen = new Set();
        for (const r of roots || collectRoots()) {
            if (r.isConnected) walk(r, 0, found, seen);
        }

        const adoptedSelectors = new Set(S.items.map((i) => i.selector));
        const ignored = new Set(S.settings.ignored);
        // Keep unaffected candidates, including targets inside shadow roots.
        const list = roots ? S.discovered.filter(d =>
            d.el.isConnected && d.host.isConnected && !roots.has(d.branch) && !roots.has(branchOf(d.host))
        ) : [];
        const targets = new Set(list.map(d => d.el));
        for (const host of found) {
            if (list.length >= 12) break;
            const node = pickTarget(host) || host;
            if (targets.has(node)) continue;
            const sel = selectorFor(node);
            if (!sel || adoptedSelectors.has(sel) || ignored.has(sel)) continue;
            if (S.items.some((i) => { const t = safeQuery(i.selector); return t && (t === node || t.contains(node)); })) continue;
            if (list.some((d) => d.el.contains(node) || node.contains(d.el))) continue;
            const preset = presetFor(host) || presetFor(node);
            targets.add(node);
            list.push({
                el: node,
                host,
                branch: branchOf(host),
                selector: sel,
                label: (preset && preset.label) || describe(node, host),
                icon: (preset && preset.icon) || '✦',
            });
            if (list.length >= 12) break;
        }
        const changed = list.length !== S.discovered.length || list.some((d, i) => {
            const old = S.discovered[i];
            return old.el !== d.el || old.label !== d.label || old.selector !== d.selector || old.icon !== d.icon;
        });
        S.discovered = list;
        updateBadge();
        if (changed && S.els?.management) refreshEmbedded();
        if (changed && S.view === 'settings' && S.els.panel && S.els.panel.classList.contains('is-open')) {
            renderPanel();
        }
    }

    // Match the scan boundaries used by collectRoots, even in a shadow tree.
    function branchOf(node) {
        while (node) {
            const parent = node.parentElement || node.getRootNode?.().host;
            if (!parent || parent === document.body || parent.id === 'movingDivs') return node;
            node = parent;
        }
    }

    const dirtyBranches = new Set();
    let needsFullScan = false;
    function scheduleScan(full = true) {
        if (full) needsFullScan = true;
        if (S.scanTimer) return;
        const delay = Math.max(400, 710 - (Date.now() - S.lastDeepScan));
        S.scanTimer = setTimeout(() => {
            S.scanTimer = null;
            const roots = new Set(dirtyBranches);
            dirtyBranches.clear();
            const full = needsFullScan;
            needsFullScan = false;
            if (document.hidden) return;
            tick();
            if (!S.ready || !S.settings.enabled || !S.settings.autoDiscover) return;
            if (full) return scanDeep(true);
            const started = performance.now();
            try { performScan(roots); }
            finally { window.__weuorStats?.record('收纳盒增量扫描', started); }
        }, delay);
    }

    function startObserver() {
        if (S.observer) return;
        const onChanges = records => {
            if (document.hidden || !S.settings.enabled) return;
            let changed = false;
            for (const { target, addedNodes, removedNodes } of records) {
                if (target.closest('#qr--bar, #extensionsMenu, #bl-panel') || isExcluded(target)) continue;
                const boundary = target === document.body || target.id === 'movingDivs';
                for (const nodes of [addedNodes, removedNodes]) {
                    for (const node of nodes) {
                        if (node.nodeType !== 1 || node.matches('script, style, link, noscript, #qr--bar, #extensionsMenu, #bl-panel, .bl-break') || isExcluded(node)) continue;
                        changed = true;
                        if (S.settings.autoDiscover) {
                            if (node.id === 'movingDivs' || dirtyBranches.size >= 32) needsFullScan = true;
                            else if (!needsFullScan) dirtyBranches.add(boundary ? node : branchOf(target));
                        }
                    }
                }
            }
            if (changed) scheduleScan(false);
        };
        if (window.__weuorWatchButtons) S.observer = window.__weuorWatchButtons(onChanges);
        else {
            S.observer = new MutationObserver(onChanges);
            S.observer.observe(document.body, { childList: true, subtree: true });
        }
    }

    function tick() {
        if (!S.ready || !S.settings || !S.settings.enabled) return;
        for (const it of S.items) {
            if (!it.hidden) continue;
            const node = resolveTarget(it);
            if (node && !node.classList.contains(ADOPT_CLASS)) {
                ensureAdoptStyle(node);
                node.classList.add(ADOPT_CLASS);
                node.setAttribute('data-fd-item', it.id);
            }
        }
    }

    /* ============================ 界面 ============================ */

    // The original mist WebP has a black matte. Key it once at 4x max display size.
    let mistCanvas;
    function drawMist(img) {
        if (mistCanvas) return mistCanvas;
        const canvas = el('canvas', { class: 'fd-dragon', width: 256, height: 768 });
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, -87, 0, img.naturalWidth / 2, 768);
        const frame = ctx.getImageData(0, 0, 256, 768);
        const p = frame.data;
        for (let i = 0; i < p.length; i += 4) {
            const value = (p[i] + p[i+1] + p[i+2]) / 3;
            if (value < 24) p[i+3] = clamp((value - 9) * 17, 0, 255);
        }
        ctx.putImageData(frame, 0, 0);
        mistCanvas = canvas;
        return canvas;
    }

    function renderSkin(face, classic = S.settings.skin === 'classic') {
        const base = window.__weuorDockArt || dockArt;
        const img = el('img', { class: 'fd-dragon', alt: '', draggable: 'false' });
        const fallback = () => {
            if (!face.contains(img)) return;
            if (!classic) renderSkin(face, true);
            else face.textContent = '🐲';
        };
        img.onerror = fallback;
        if (classic) {
            face.innerHTML = '<svg class="fd-lids" viewBox="0 0 724 2172" aria-hidden="true">' +
            '<path fill="#fbe6e6" d="M300 550Q358 515 392 521L414 539Q410 574 345 577Z M481 481Q521 452 581 445L565 501Q548 525 499 524Z"/>' +
            '<path fill="#482634" d="M309 550Q358 571 410 536Q370 578 309 550 M490 497Q536 505 575 460Q546 514 490 497"/></svg>';
        } else {
            face.innerHTML = '<svg class="fd-lids" viewBox="174 0 512 1536" aria-hidden="true">' +
                '<path fill="#fce6e7" d="M437 394Q469 362 508 371L520 393Q491 424 456 413Z M565 346Q584 315 634 315L625 352Q599 377 577 373Z"/>' +
                '<path fill="#482634" d="M448 397Q482 415 516 385Q486 422 448 397 M573 353Q605 363 627 328Q610 370 573 353"/></svg>';
            if (mistCanvas) return face.prepend(mistCanvas);
            img.hidden = true;
            img.onload = () => {
                if (!face.contains(img)) return;
                try { img.replaceWith(drawMist(img)); } catch { fallback(); }
            };
        }
        face.prepend(img);
        img.src = classic ? base : base.replace(/dragon\.webp.*$/, 'dragon-mist.webp?v=14');
    }

    function buildUI() {
        if (document.getElementById('fd-root')) { S.els.root = document.getElementById('fd-root'); return; }

        const root = el('div', { id: 'fd-root', class: 'fd-root', 'data-state': 'idle', 'data-side': S.settings.side });
        root.style.zIndex = String(S.settings.zIndex);

        const ball = el('button', {
            id: 'fd-ball',
            class: 'fd-ball',
            type: 'button',
            'aria-expanded': 'false',
            'aria-controls': 'fd-panel',
            title: '收纳盒',
        });
        ball.setAttribute('aria-label', '小龙娘 · 收纳盒');
        const peek = el('span', { class: 'fd-peek', 'aria-hidden': 'true' });
        const face = el('span', { class: 'fd-face' });
        renderSkin(face);
        peek.append(face);
        ball.append(peek);

        const panel = el('div', { id: 'fd-panel', class: 'fd-panel', role: 'dialog', 'aria-label': '悬浮收纳盒' });
        const viewList = el('div', { class: 'fd-view fd-view-list', id: 'fd-view-list' });
        const viewSettings = el('div', { class: 'fd-view fd-view-settings', id: 'fd-view-settings', hidden: true });
        panel.append(viewList, viewSettings);

        root.append(ball, panel);
        document.body.append(root);

        S.els.root = root;
        S.els.ball = ball;
        S.els.panel = panel;
        S.els.viewList = viewList;
        S.els.viewSettings = viewSettings;
        S.els.badge = ball.querySelector('.fd-ball-badge');

        bindDrag();
        applyRootPos();
        applyOpacity();
        applyTucked();
        updateBadge();
        renderPanel();
        applyHidden();
    }

    function applyHidden() {
        if (!S.els.ball) return;
        S.els.ball.style.display = S.settings.hidden ? 'none' : '';
    }

    function applyRootPos() {
        if (!S.els.root) return;
        const size = S.settings.size;
        S.els.root.style.setProperty('--fd-size', size + 'px');
        S.els.root.dataset.side = S.settings.side;
        // 某些手机浏览器首帧 innerWidth/innerHeight 还是 0，退回文档尺寸
        const vw = window.innerWidth || document.documentElement.clientWidth || 360;
        const vh = window.innerHeight || document.documentElement.clientHeight || 640;
        const top = S.settings.top === null || S.settings.top === undefined
            ? Math.round(vh * 0.62)
            : S.settings.top;
        const safeTop = clamp(top, 8, Math.max(8, vh - 3 * size - 8));
        S.els.root.style.top = safeTop + 'px';
        S.els.root.style.left = S.settings.side === 'right'
            ? Math.max(0, vw - size) + 'px'
            : '0px';
        if (S.els.panel && S.els.panel.classList.contains('is-open')) positionPanel();
    }

    function applyOpacity() {
        if (!S.els.root) return;
        S.els.root.style.setProperty('--fd-opacity', String(clamp(S.settings.opacity, 0.2, 1)));
    }

    
    let idleTimer = null;
    function clearIdleTimer() {
        if (idleTimer) {
            clearTimeout(idleTimer);
            idleTimer = null;
        }
    }
    function resetIdleTimer(ms = 3000) {
        clearIdleTimer();
        if (S.settings.tucked) return;
        if (S.els.panel && S.els.panel.classList.contains('is-open')) return;
        if (S.picking || (S.els.root && S.els.root.classList.contains('is-dragging'))) return;
        idleTimer = setTimeout(() => {
            if (!S.settings.tucked && (!S.els.panel || !S.els.panel.classList.contains('is-open'))) {
                tuck();
            }
        }, ms);
    }

    function applyTucked() {
        if (!S.els.root) return;
        S.els.root.classList.toggle('is-tucked', !!S.settings.tucked);
        S.els.root.dataset.state = S.settings.tucked ? 'tucked' : (S.els.panel && S.els.panel.classList.contains('is-open') ? 'open' : 'idle');
    }

    function tuck() {
        S.els.root.classList.remove('fd-blink');
        S.settings.tucked = true;
        applyTucked();
        closePanel();
        save();
        renderPanel();
    }

    function untuck() {
        S.settings.tucked = false;
        applyTucked();
        save();
        renderPanel();
        resetIdleTimer();
    }

    function updateBadge() {
        return;
        // 已取消左上角黄点与右上角数字
        if (S.els.ball) S.els.ball.classList.remove("has-new");
        return;

        return;

        return; // 取消左上角黄点与右上角数字

        if (!S.els.badge) return;
        const n = S.items.length;
        S.els.badge.textContent = String(n);
        S.els.badge.classList.toggle('is-empty', n === 0);
        if (S.els.ball) S.els.ball.classList.toggle('has-new', S.discovered.length > 0);
    }

    /* ---------- 面板开合 ---------- */

    function openPanel() {
        if (!S.els.panel) return;
        clearIdleTimer();
        S.view = 'list';
        const p = S.els.panel;
        renderPanel();
        p.classList.add('is-open');
        p.setAttribute('aria-hidden', 'false');
        S.els.ball.setAttribute('aria-expanded', 'true');
        S.els.root.dataset.state = 'open';
        positionPanel();
    }

    function closePanel() {
        if (!S.els.panel) return;
        S.view = 'list';
        S.els.panel.classList.remove('is-open');
        S.els.panel.setAttribute('aria-hidden', 'true');
        S.els.ball.setAttribute('aria-expanded', 'false');
        S.els.root.dataset.state = S.settings.tucked ? 'tucked' : 'idle';
        setPicking(false);
        resetIdleTimer();
    }

    function togglePanel() {
        if (!S.els.panel) return;
        if (S.els.panel.classList.contains('is-open')) closePanel(); else openPanel();
    }

    // 面板从球下方「向下延伸」
    function positionPanel() {
        const p = S.els.panel;
        if (!p) return;
        const b = S.els.ball.getBoundingClientRect();
        const width = S.view === 'settings'
            ? Math.min(300, window.innerWidth - 16)
            : Math.min(Math.round(clamp(Number(S.settings.size) || 46, 34, 64) * 1.26), window.innerWidth - 16);
        p.style.width = width + 'px';
        let left, top, maxH;
        if (b.width === 0 && b.height === 0) {
            left = S.settings.side === 'right' ? window.innerWidth - width - 12 : 12;
            top = clamp(Number(S.settings.top) || 120, 12, Math.max(12, window.innerHeight - 200));
            maxH = Math.max(140, window.innerHeight - top - 12);
        } else {
            left = S.settings.side === 'right' ? b.right - width : b.left;
            left = clamp(left, 8, Math.max(8, window.innerWidth - width - 8));
            top = b.bottom + 8;
            maxH = window.innerHeight - top - 12;
            if (maxH < 140) {
                // 下方空间不够就往上翻
                maxH = Math.max(140, b.top - 20);
                top = Math.max(8, b.top - 8 - maxH);
            }
        }
        p.style.left = Math.round(left) + 'px';
        p.style.top = Math.round(top) + 'px';
        p.style.maxHeight = Math.min(maxH, 560) + 'px';
    }

    function setView(v) {
        S.view = v === 'settings' ? 'settings' : 'list';
        renderPanel();
        if (S.els.panel && S.els.panel.classList.contains('is-open')) positionPanel();
    }

    function renderPanel() {
        if (!S.els.viewList || !S.els.viewSettings) return;
        const isSettings = S.view === 'settings';
        S.els.viewList.hidden = isSettings;
        S.els.viewSettings.hidden = !isSettings;
        if (isSettings) renderSettings();
        else { renderDock(); refreshEmbedded(); }
        updateBadge();
    }

    /* ---------- 主列表：竖向的「小抽屉」 ---------- */

    function iconOf(it) {
        if (it.icon && it.icon !== '✦') return it.icon;
        const s = (it.label || '').trim();
        return s ? s.slice(0, 1) : '✦';
    }

    function renderDock() {
        const box = S.els.viewList;
        box.textContent = '';

        if (!S.items.length) {
            box.append(el('div', { class: 'fd-dock-empty', title: '还没有收纳任何悬浮球' }, '空'));
        }

        for (const it of S.items) {
            const btn = el('button', {
                class: 'fd-dock-item',
                type: 'button',
                title: it.label,
                'aria-label': it.label,
                dataset: { id: it.id },
            });
            btn.append(el('span', { class: 'fd-dock-ico' }, iconOf(it)));
            btn.addEventListener('click', (e) => { e.stopPropagation(); activateItem(it); });
            box.append(btn);
        }

        box.append(el('div', { class: 'fd-dock-sep' }));

        const add = el('button', { class: 'fd-dock-item fd-dock-add', type: 'button', title: '点选收纳', 'aria-label': '点选收纳' }, '＋');
        add.addEventListener('click', (e) => { e.stopPropagation(); setPicking(!S.picking); });
        box.append(add);

        const gear = el('button', { class: 'fd-dock-item fd-dock-gear', type: 'button', title: '设置', 'aria-label': '设置' }, '⚙');
        gear.addEventListener('click', (e) => { e.stopPropagation(); setView('settings'); });
        box.append(gear);
    }

    /* ---------- 设置页 ---------- */

    function refreshEmbedded() {
        if (S.els.management && !S.els.settingsHost.hidden) {
            drawSettings(S.els.management, true);
        }
    }

    function renderSettings() {
        if (S.view === 'settings') drawSettings(S.els.viewSettings, false);
        refreshEmbedded();
    }

    function drawSettings(box, embedded) {
        box.textContent = '';

        const head = el('div', { class: 'fd-set-head' });
        const back = el('button', { class: 'fd-set-back', type: 'button', 'aria-label': '返回' }, '‹');
        back.addEventListener('click', (e) => { e.stopPropagation(); setView('list'); });
        if (!embedded) head.append(back);
        head.append(el('span', { class: 'fd-set-title' }, '收纳设置'), el('small', { class: 'fd-set-ver' }, 'v' + VERSION));
        box.append(head);

        // 贴边隐藏与方向
        const tuckRow = el('div', { class: 'fd-set-row' });
        const tuckBtn = el('button', { class: 'fd-set-btn', type: 'button' }, S.settings.tucked ? '从侧边取出' : '贴边隐藏');
        tuckBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (S.settings.tucked) untuck(); else tuck();
        });
        const swapBtn = el('button', { class: 'fd-set-btn', type: 'button' }, '换到' + (S.settings.side === 'right' ? '左' : '右') + '边');
        swapBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            S.settings.side = S.settings.side === 'right' ? 'left' : 'right';
            applyRootPos();
            save();
            renderSettings();
            if (!embedded) positionPanel();
        });
        tuckRow.append(tuckBtn, swapBtn);
        box.append(tuckRow);

        box.append(checkRow('自动发现新的悬浮球', S.settings.autoDiscover, (v) => {
            S.settings.autoDiscover = v;
            renderSettings();
            if (v) scanDeep(true);
            save();
        }));
        box.append(checkRow('唤醒后自动收起', S.settings.autoCollapse, (v) => {
            S.settings.autoCollapse = v;
            renderSettings();
            save();
        }));

        // 已收纳
        box.append(el('div', { class: 'fd-set-section' }, '已收纳 · ' + S.items.length));
        if (!S.items.length) box.append(el('div', { class: 'fd-set-hint' }, '还没有收纳任何东西'));
        for (const it of S.items) {
            const row = el('div', { class: 'fd-set-item' });
            const icoBtn = el('button', {
                class: 'fd-set-ico-btn',
                type: 'button',
                title: '点击设置图标',
                style: 'width: 28px; height: 28px; border-radius: 6px; border: 1px solid var(--fd-line); background: var(--fd-panel-2); color: inherit; font-size: 14px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; margin-right: 8px; flex-shrink: 0;'
            }, iconOf(it));
            icoBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const next = window.prompt('为「' + it.label + '」设置图标（可输入 emoji 或文字）：', it.icon || '');
                if (next !== null) {
                    it.icon = next.trim() || '✦';
                    save();
                    renderSettings();
                }
            });
            row.append(icoBtn, el('span', { class: 'fd-set-item-name' }, it.label));
            const b = el('button', { class: 'fd-set-mini', type: 'button' }, '释放');
            b.addEventListener('click', (e) => { e.stopPropagation(); removeItem(it); });
            row.append(b);
            box.append(row);
        }

        // 发现
        if (S.discovered.length) {
            box.append(el('div', { class: 'fd-set-section fd-set-section-new' }, '发现 · ' + S.discovered.length));
            for (const d of S.discovered) {
                const row = el('div', { class: 'fd-set-item' });
                row.append(el('span', { class: 'fd-set-item-name' }, d.label));
                const b = el('button', { class: 'fd-set-mini fd-set-mini-add', type: 'button' }, '收纳');
                b.addEventListener('click', (e) => { e.stopPropagation(); adopt(d.el, { label: d.label }); scanDeep(true); });
                row.append(b);
                box.append(row);
            }
        }

        // 底部操作
        const ops = el('div', { class: 'fd-set-ops' });
        const pick = el('button', { class: 'fd-set-btn fd-set-btn-primary', type: 'button' }, S.picking ? '点选中…' : '点选收纳');
        pick.addEventListener('click', (e) => { e.stopPropagation(); setPicking(!S.picking); });
        const all = el('button', { class: 'fd-set-btn', type: 'button' }, '全部收纳');
        all.addEventListener('click', (e) => {
            e.stopPropagation();
            const listNow = S.discovered.slice();
            if (!listNow.length) { toast('没有发现新的悬浮球'); return; }
            for (const d of listNow) adopt(d.el, { label: d.label });
            scanDeep(true);
        });
        ops.append(pick, all);
        box.append(ops);
    }

    function sliderRow(label, value, min, max, step, onInput, fmt) {
        const row = el('label', { class: 'fd-set-row fd-set-slider' });
        row.append(el('span', { class: 'fd-set-label' }, label));
        const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
        const val = el('span', { class: 'fd-set-val' }, fmt ? fmt(value) : String(value));
        input.addEventListener('input', () => {
            const v = Number(input.value);
            val.textContent = fmt ? fmt(v) : String(v);
            onInput(v);
        });
        input.addEventListener('change', () => save());
        row.append(input, val);
        return row;
    }

    function checkRow(label, checked, onChange) {
        const row = el('label', { class: 'fd-set-row fd-set-check' });
        const input = el('input', { type: 'checkbox' });
        input.checked = !!checked;
        input.addEventListener('change', () => onChange(input.checked));
        row.append(input, el('span', {}, label));
        return row;
    }

    /* ============================ 拖拽 / 点击 ============================ */

    function bindDrag() {
        const ball = S.els.ball;
        let pid = null;
        let sx = 0, sy = 0, sl = 0, st = 0, moved = false, ptype = 'mouse';
        let suppressClick = false;

        // 手指比鼠标抖，阈值放宽；否则轻微抖动会被当成拖拽，表现就是「点了没反应」
        const threshold = () => (ptype === 'mouse' ? 6 : 12);

        ball.addEventListener('pointerdown', (e) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            pid = e.pointerId;
            ptype = e.pointerType || 'mouse';
            moved = false;
            suppressClick = false;
            sx = e.clientX; sy = e.clientY;
            const r = S.els.root.getBoundingClientRect();
            sl = r.left; st = r.top;
            try { ball.setPointerCapture(pid); } catch (err) { /* ignore */ }
        });

        ball.addEventListener('pointermove', (e) => {
            if (pid === null || e.pointerId !== pid) return;
            const dx = e.clientX - sx;
            const dy = e.clientY - sy;
            if (!moved && Math.hypot(dx, dy) < threshold()) return;
            if (!moved) {
                moved = true;
                ball.classList.add('is-dragging');
                S.els.root.classList.add('is-dragging');
            }
            const size = S.settings.size;
            const left = clamp(sl + dx, 8, window.innerWidth - size - 8);
            const top = clamp(st + dy, 8, window.innerHeight - 3 * size - 8);
            S.els.root.style.left = Math.round(left) + 'px';
            S.els.root.style.top = Math.round(top) + 'px';
            if (S.els.panel.classList.contains('is-open')) closePanel();
        });

        // 开合挂在 pointerup：iOS Safari 在 pointer capture 之后可能不派发 click
        const finish = (e, cancelled) => {
            if (pid === null) return;
            if (e && e.pointerId !== undefined && e.pointerId !== pid) return;
            const wasMoved = moved;
            try { ball.releasePointerCapture(pid); } catch (err) { /* ignore */ }
            pid = null;
            ball.classList.remove('is-dragging');
            S.els.root.classList.remove('is-dragging');
            if (wasMoved) {
                if (!cancelled) snapToEdge();
                else applyRootPos();
                resetIdleTimer();
            } else if (!cancelled) {
                onBallTap();
            }
            suppressClick = true;
            setTimeout(() => { suppressClick = false; }, 400);
        };

        ball.addEventListener('pointerup', (e) => finish(e, false));
        ball.addEventListener('pointercancel', (e) => finish(e, true));
        ball.addEventListener('contextmenu', (e) => e.preventDefault());

        ball.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (suppressClick) { suppressClick = false; return; }
            onBallTap();
        });
    }

    function onBallTap() {
        if (S.settings.tucked) {
            untuck();
            S.els.root.classList.add('fd-blink');
            return;
        }
        togglePanel();
    }

    function snapToEdge() {
        const r = S.els.root.getBoundingClientRect();
        const size = S.settings.size;
        const side = (r.left + size / 2) < window.innerWidth / 2 ? 'left' : 'right';
        S.settings.side = side;
        S.settings.top = Math.round(clamp(r.top, 8, Math.max(8, window.innerHeight - 3 * size - 8)));
        applyRootPos();
        save();
    }

    /* ============================ 点选收纳 ============================ */

    function setPicking(on) {
        S.picking = !!on;
        document.body.classList.toggle('fd-picking', S.picking);
        if (S.els.root) S.els.root.dataset.picking = S.picking ? '1' : '0';
        renderSettings();
    }

    function onPickPointer(e) {
        if (!S.picking) return;
        const path = typeof e.composedPath === 'function' ? e.composedPath() : null;
        const t = (path && path.length ? path[0] : null) || e.target;
        if (t?.closest?.('#weuor-toolbox')) return;
        if (!t || (S.els.root && (S.els.root === t || (path ? path.includes(S.els.root) : S.els.root.contains(t))))) return;
        e.preventDefault();
        e.stopPropagation();
        const node = (t.nodeType === 1) ? t : t.parentElement;
        setPicking(false);
        if (node) {
            adopt(node, {});
            scanDeep(true);
        }
    }

    /* ============================ 酒馆扩展设置区（统一标准抽屉格式） ============================ */

    function mountSettings(embeddedHost) {
        if (window.__weuorToolboxStarted && !embeddedHost) {
            mountWandMenu();
            return;
        }
        const host = embeddedHost || document.querySelector('#extensions_settings2') || document.querySelector('#extensions_settings');
        if (!host) return;
        const old = !embeddedHost && host.querySelector('#fd-settings');
        if (old) old.remove();

        const box = el('div', { id: 'fd-settings', class: 'extension_container' });
        const drawer = el('div', { class: 'inline-drawer' });

        const header = el('div', { class: 'inline-drawer-toggle inline-drawer-header' });
        const titleB = el('b', {}, '悬浮收纳盒');
        titleB.append(el('small', { style: 'opacity: 0.6; font-weight: normal; margin-left: 6px;' }, 'v' + VERSION));
        const icon = el('div', {
            class: 'inline-drawer-icon fa-solid fa-circle-chevron-down down interactable',
            role: 'button',
            tabindex: '0'
        });
        header.append(titleB, icon);

        const content = el('div', { class: embeddedHost ? 'fd-controls' : 'inline-drawer-content' });

        // 1. 启用与隐藏开关
        const switchRow = el('div', { class: 'flex-container flexGap10', style: 'align-items: center; flex-wrap: wrap; margin-bottom: 6px;' });

        const enabledRow = el('label', { class: 'checkbox_label flex-container', style: 'cursor: pointer;' });
        const enabled = el('input', { type: 'checkbox', id: 'fd_ext_enabled' });
        enabled.checked = S.settings.enabled !== false;
        enabled.addEventListener('change', () => {
            S.settings.enabled = !!enabled.checked;
            applyEnabled();
            save();
        });
        enabledRow.append(enabled, el('span', {}, '启用悬浮收纳盒'));

        const hiddenRow = el('label', { class: 'checkbox_label flex-container', style: 'cursor: pointer;' });
        const hiddenInput = el('input', { type: 'checkbox', id: 'fd_ext_hidden' });
        hiddenInput.checked = !!S.settings.hidden;
        hiddenInput.addEventListener('change', () => {
            S.settings.hidden = !!hiddenInput.checked;
            applyHidden();
            save();
        });
        hiddenRow.append(hiddenInput, el('span', {}, '隐藏悬浮球'));

        switchRow.append(enabledRow, hiddenRow);
        content.append(switchRow);

        // 2. 透明度与球大小调节滑块
        const curOpacity = clamp(Number(S.settings.opacity) || 0.2, 0.2, 1);
        const opacityRow = el('div', { class: 'flex-container alignItemsCenter', style: 'margin-top: 10px; gap: 8px;' });
        const opacityLabel = el('span', { style: 'font-size: 13px; min-width: 52px;' }, '透明度');
        const opacityInput = el('input', {
            type: 'range',
            id: 'fd_ext_opacity',
            min: '0.2',
            max: '1',
            step: '0.05',
            value: String(curOpacity),
            style: 'flex: 1 1 auto; accent-color: var(--fd-accent, #7aa2ff); cursor: pointer;'
        });
        const opacityVal = el('span', {
            id: 'fd_ext_opacity_val',
            style: 'min-width: 42px; text-align: right; font-size: 12px; opacity: 0.8; font-variant-numeric: tabular-nums;'
        }, Math.round(curOpacity * 100) + '%');

        opacityInput.addEventListener('input', () => {
            const val = clamp(parseFloat(opacityInput.value) || 0.2, 0.2, 1);
            S.settings.opacity = val;
            opacityVal.textContent = Math.round(val * 100) + '%';
            applyOpacity();
            save();
        });
        opacityRow.append(opacityLabel, opacityInput, opacityVal);
        content.append(opacityRow);

        const curSize = clamp(Number(S.settings.size) || 46, 34, 64);
        const sizeRow = el('div', { class: 'flex-container alignItemsCenter', style: 'margin-top: 8px; gap: 8px;' });
        const sizeLabel = el('span', { style: 'font-size: 13px; min-width: 52px;' }, '图标大小');
        const sizeInput = el('input', {
            type: 'range',
            id: 'fd_ext_size',
            min: '34',
            max: '64',
            step: '2',
            value: String(curSize),
            style: 'flex: 1 1 auto; accent-color: var(--fd-accent, #7aa2ff); cursor: pointer;'
        });
        const sizeVal = el('span', {
            id: 'fd_ext_size_val',
            style: 'min-width: 42px; text-align: right; font-size: 12px; opacity: 0.8; font-variant-numeric: tabular-nums;'
        }, Math.round(curSize) + 'px');

        sizeInput.addEventListener('input', () => {
            const val = clamp(parseInt(sizeInput.value, 10) || 46, 34, 64);
            S.settings.size = val;
            sizeVal.textContent = val + 'px';
            applyRootPos();
            if (S.els.panel && S.els.panel.classList.contains('is-open')) positionPanel();
            save();
        });
        sizeRow.append(sizeLabel, sizeInput, sizeVal);
        content.append(sizeRow);

        const skinRow = el('label', { class: 'flex-container alignItemsCenter', style: 'margin-top:10px' });
        const skin = el('select', { id: 'fd_ext_skin', style: 'flex:1;min-width:0' });
        skin.append(el('option', { value: 'mist' }, '烟霞（新版）'), el('option', { value: 'classic' }, '经典（原版）'));
        skin.value = S.settings.skin;
        skin.addEventListener('change', () => {
            S.settings.skin = skin.value;
            renderSkin(S.els.root.querySelector('.fd-face'));
            save();
        });
        skinRow.append(el('span', {}, '龙娘外观'), skin);
        content.append(skinRow);

        // 3. 操作按钮
        const btns = el('div', { class: 'flex-container gap10px', style: 'margin-top: 10px; flex-wrap: wrap;' });
        const bOpen = el('div', { class: 'menu_button interactable', role: 'button', tabindex: '0' }, '打开收纳盒');
        bOpen.addEventListener('click', () => {
            togglePanel();
        });
        const bTuck = el('div', { class: 'menu_button interactable', role: 'button', tabindex: '0' }, S.settings.tucked ? '从侧边取出' : '贴边隐藏');
        bTuck.addEventListener('click', () => {
            if (S.settings.tucked) untuck(); else tuck();
            bTuck.textContent = S.settings.tucked ? '从侧边取出' : '贴边隐藏';
        });
        const bScan = el('div', { class: 'menu_button interactable', role: 'button', tabindex: '0' }, '立即扫描悬浮窗');
        bScan.addEventListener('click', () => {
            scanDeep(true);
            toast('发现 ' + S.discovered.length + ' 个可收纳对象');
        });
        if (!embeddedHost) btns.append(bOpen, bTuck);
        btns.append(bScan);
        content.append(btns);

        // 4. 说明文字
        const note = el('p', { class: 'notes', style: 'margin-top: 8px; font-size: 12px; opacity: 0.7;' }, '提示：贴边时点一下小龙娘让她探出，再点一下打开收纳列表。拖到屏幕另一侧可换边。');
        content.append(note);

        if (embeddedHost) {
            S.els.settingsHost = host;
            S.els.management = el('div', { class: 'fd-management' });
            content.append(S.els.management);
            host.replaceChildren(content);
            refreshEmbedded();
            return;
        }
        drawer.append(header, content);
        box.append(drawer);

        host.prepend(box);
        mountWandMenu();
    }

    function mountWandMenu() {
        const menu = document.querySelector('#extensionsMenu');
        if (!menu) return;
        let item = menu.querySelector('#fd-wand-item');
        if (!item) {
            item = el('div', {
                id: 'fd-wand-item',
                class: 'list-group-item flex-container flexGap5 interactable',
                role: 'button',
                tabindex: '0'
            });
            item.innerHTML = '<span class="fa-solid fa-box-archive" style="width: 20px; text-align: center;"></span><span>悬浮收纳盒</span>';
            item.addEventListener('click', () => {
                togglePanel();
            });
            menu.append(item);
        }
    }

    function applyEnabled() {
        if (S.settings.enabled) {
            if (S.els.root) S.els.root.style.display = '';
            applyAll();
            scanDeep(true);
        } else {
            closePanel();
            if (S.els.root) S.els.root.style.display = 'none';
            releaseAll();
        }
    }

    /* ============================ 生命周期 ============================ */

    function hookEvents() {
        const c = ctx();
        if (!c || !c.eventSource || !c.event_types) return;
        const ev = c.event_types;
        try {
            if (ev.CHAT_CHANGED) c.eventSource.on(ev.CHAT_CHANGED, () => scheduleScan());
            if (ev.APP_READY) c.eventSource.on(ev.APP_READY, () => { scanDeep(true); mountSettings(); });
        } catch (e) { /* ignore */ }
    }

    function waitForContext(timeout) {
        return new Promise((resolve) => {
            const t0 = Date.now();
            (function loop() {
                const c = ctx();
                if (c) return resolve(c);
                if (Date.now() - t0 > timeout) return resolve(null);
                setTimeout(loop, 150);
            })();
        });
    }

    function boot() {
        return waitForContext(20000).then(() => {
            loadSettings();
            buildUI();
            mountSettings();
            S.ready = true;
            if (!S.settings.enabled) {
                S.els.root.style.display = 'none';
            }
            startObserver();
            scanDeep(true);
            if (S.settings.enabled) applyAll();
            hookEvents();

            S.timers.push(setInterval(() => { if (!document.hidden) tick(); }, 6000));
            S.timers.push(setInterval(() => { if (!document.hidden && S.settings.autoDiscover) scanDeep(false); }, 45000));
            document.addEventListener('visibilitychange', () => {
                if (!document.hidden) scheduleScan();
            });

            const ac = typeof AbortController === 'function' ? new AbortController() : null;
            if (ac) {
                try { window.__fdAbort = ac; } catch (e) { /* ignore */ }
            }
            const sigOpt = ac ? { signal: ac.signal } : undefined;
            const sigCapOpt = ac ? { capture: true, signal: ac.signal } : true;

            const onViewport = () => {
                applyRootPos();
                if (S.els.panel && S.els.panel.classList.contains('is-open')) positionPanel();
            };
            window.addEventListener('resize', onViewport, sigOpt);
            window.addEventListener('orientationchange', () => setTimeout(onViewport, 250), sigOpt);
            if (window.visualViewport) {
                window.visualViewport.addEventListener('resize', onViewport, sigOpt);
                window.visualViewport.addEventListener('scroll', onViewport, sigOpt);
            }
            document.addEventListener('pointerdown', onPickPointer, sigCapOpt);
            document.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape') return;
                if (S.picking) { setPicking(false); return; }
                if (S.els.panel && S.els.panel.classList.contains('is-open')) closePanel();
            }, sigOpt);
            // 点空白处收起
            document.addEventListener('pointerdown', (e) => {
                if (!S.els.panel || !S.els.panel.classList.contains('is-open')) return;
                if (S.els.root.contains(e.target)) return;
                if (e.target.closest?.("#weuor-dock, [aria-controls=weuor-dock]")) return;
                if (S.picking) return;
                closePanel();
            }, sigCapOpt);

            // 悬浮球闲置自动贴边事件监听
            if (S.els.root) {
                S.els.root.addEventListener('mouseenter', () => clearIdleTimer());
                S.els.root.addEventListener('mouseleave', () => resetIdleTimer());
                S.els.root.addEventListener('touchstart', () => clearIdleTimer(), { passive: true });
                S.els.root.addEventListener('touchend', () => resetIdleTimer(), { passive: true });
            }
            if (S.els.panel) {
                S.els.panel.addEventListener('mouseenter', () => clearIdleTimer());
                S.els.panel.addEventListener('mouseleave', () => resetIdleTimer());
            }

            S.timers.push(setTimeout(() => scanDeep(true), 2500));
            S.timers.push(setTimeout(() => scanDeep(true), 6000));
            // 手机浏览器视口经常晚一拍才稳定，补两次定位
            S.timers.push(setTimeout(applyRootPos, 300));
            S.timers.push(setTimeout(applyRootPos, 1200));
            console.log('[收纳盒] 已就绪 v' + VERSION);
        });
    }

    window.addEventListener('pagehide', () => {
        try { releaseAll(); } catch (e) { /* ignore */ }
    });

    /* ============================ 对外 API ============================ */

    function bindApiItem(it, def) {
        if (!def) return;
        it.open = typeof def.open === 'function' ? def.open : null;
        it.close = typeof def.close === 'function' ? def.close : null;
        it.isOpen = typeof def.isOpen === 'function' ? def.isOpen : null;
        if (def.label) it.label = def.label;
        if (def.icon) it.icon = def.icon;
        if (def.kind) it.kind = def.kind;
    }

    function rescan(force) { scanDeep(force !== false); }

    const API = {
        version: VERSION,
        async showSettings(host) {
            await API.ready;
            if (host.hidden) return;
            if (!S.ready) throw new Error('收纳盒尚未初始化');
            mountSettings(host);
        },
        closeSettings() {
            if (S.picking) setPicking(false);
        },
        async expand() {
            await API.ready;
            if (!S.settings.enabled) API.toggle(true);
            if (S.settings.tucked) untuck();
            openPanel();
        },
        register(def) {
            if (!def || !def.id) return false;
            S.apiDefs.set(def.id, def);
            if (S.items.some((i) => i.id === def.id)) {
                bindApiItem(S.items.find((i) => i.id === def.id), def);
                return true;
            }
            const it = {
                id: def.id,
                label: def.label || '悬浮窗',
                icon: def.icon || '✦',
                kind: def.kind || 'ball',
                selector: def.selector || '',
                hostSelector: def.hostSelector || '',
                hidden: true,
                builtin: false,
            };
            bindApiItem(it, def);
            S.items.push(it);
            if (it.selector) applyHide(it);
            save();
            renderPanel();
            return true;
        },
        unregister(id) {
            const it = S.items.find((i) => i.id === id);
            if (it) removeItem(it);
            S.apiDefs.delete(id);
        },
        adopt(target, opts) {
            const node = typeof target === 'string' ? safeQuery(target) : target;
            return adopt(node, opts);
        },
        release(id) {
            const it = S.items.find((i) => i.id === id);
            if (it) removeItem(it);
        },
        open(id) {
            const it = S.items.find((i) => i.id === id);
            if (it) activateItem(it);
        },
        rescan,
        items() {
            return S.items.map((i) => ({ id: i.id, label: i.label, selector: i.selector, hidden: i.hidden }));
        },
        toggle(force) {
            if (typeof force === 'boolean') {
                S.settings.enabled = force;
                save();
                applyEnabled();
            } else {
                if (S.settings.tucked) untuck();
                togglePanel();
            }
        },
        tuck(v) {
            if (v === false) untuck(); else tuck();
        },
        hideBall(v) {
            S.settings.hidden = v !== false;
            applyHidden();
            save();
        },
        openPanel,
        closePanel,
        setOpacity(v) {
            S.settings.opacity = clamp(Number(v) || 1, 0.2, 1);
            applyOpacity();
            save();
        },
        _state: S,
    };

    try {
        window.FloatingDock = API;
    } catch (e) { /* ignore */ }

    /* ============================ 启动 ============================ */

    API.ready = boot();
})();
}
