import { buffered, foregroundClock, holdDrag } from '../core/controls.js?v=0.2.0-beta.12';
import { createShortcut, protectedNode } from './shortcut.js';
import { createRegistry } from './registry.js?v=0.2.0-beta.12';
import { createStorage } from './storage.js?v=0.2.0-beta.12';
import { createMotion } from './motion.js';
import { createInteraction } from './interaction.js';
import { createDialogue } from './dialogue.js';
import { createVoice } from './voice.js';
import { installStyles } from './styles.js?v=0.2.0-beta.12';
// 收纳盒 · 工具箱模块
if (!window.FloatingDock) {
    installStyles();

/* 收纳盒 Floating Dock v1.9.3 · for SillyTavern / TauriTavern
 * 一个能贴边隐藏的球：点一下向上展开被收纳的悬浮球，最底下是它自己的设置。
 * 设计原则：不碰别人的代码，只做「隐藏 + 代理点击」。
 */
(function () {
    'use strict';

    const dockArt = document.currentScript?.src
        ? new URL('./dragon.webp?v=13', document.currentScript.src).href
        : './dragon.webp?v=13';
    const dockLiftArt = document.currentScript?.src
        ? new URL('./dragon-lift.webp?v=1', document.currentScript.src).href
        : './dragon-lift.webp?v=1';
    if (window.__fdLoaded) return;
    window.__fdLoaded = true;

    const VERSION = '2.0.0-beta.12';
    const hasDragon = window.__weuorFeatures?.dragon !== false;
    const hasDock = window.__weuorFeatures?.dock !== false;
    const layoutModule = hasDock ? import('../button-layout/index.js?v=0.2.0-beta.12').then(
        module => ({module}), error => ({error})) : null;
    const ADOPT_CLASS = 'fd-adopted';

    const S = {
        ready: false,
        settings: null,
        items: [],
        discovered: [],
        els: {},
        drag: null,
        picking: false,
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
            st.textContent = '.' + ADOPT_CLASS + ', .bl-ball-hidden { visibility: hidden !important; pointer-events: none !important; }';
            root.appendChild(st);
        } catch (e) { /* ignore */ }
    }

    /* ============================ 设置读写 ============================ */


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
                const cls = Array.prototype.filter.call(cur.classList || [], (c) => c && c !== 'bl-ball-hidden' && c.indexOf('fd-') !== 0);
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
        if (ball) return protectedNode(ball) ? null : maybeMigrateShadowItem(it, ball);
        if (it.hostSelector) {
            const host = safeQuery(it.hostSelector);
            if (host && !protectedNode(host)) return pickTarget(host) || host;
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
                    if (cs.display === 'none' || (cs.visibility === 'hidden' && !host.classList.contains('bl-ball-hidden'))) continue;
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
        if (!node || protectedNode(node)) return;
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

    // Clicks on a child icon must resolve to the floating host. Never accept
    // an arbitrary fixed panel, a QR button or a menu item as a drawer target.
    function floatingHost(node) {
        if (!node || isExcluded(node) || protectedNode(node)) return null;
        for (let current = node; current && current !== document.body;
             current = current.parentElement || current.getRootNode?.()?.host) {
            if (current.nodeType === 1 && isFloating(current) && !protectedNode(current)) return current;
        }
        return null;
    }

    // Match only explicit stable metadata. Display names may be edited or duplicated.
    function identity(node) {
        const key = node.getAttribute('data-extension-id') || node.getAttribute('data-plugin-id');
        const title = node.getAttribute('aria-label') || node.getAttribute('title');
        if (!key && !title) return '';
        const classes = String(node.className || '').split(/\s+/)
            .filter(c => c && c !== ADOPT_CLASS && c !== 'bl-ball-hidden').sort();
        if (!key && !classes.length) return '';
        return JSON.stringify([node.tagName, key, title, classes]);
    }

    function adopt(node, opts, batch = false) {
        opts = opts || {};
        if (!hasDock || !S.settings?.enabled || opts.source || (opts.kind && opts.kind !== 'ball')) return null;
        const origin = floatingHost(node);
        if (!origin) return null;
        node = pickTarget(origin) || origin;
        if (isExcluded(node) || protectedNode(node)) return null;
        const preset = presetFor(node) || presetFor(origin);
        const selector = selectorFor(node);
        if (!selector) return null;
        if (S.items.some((i) => i.selector === selector)) {
            toast('已经在盒子里了');
            return null;
        }
        const it = {
            id: uid(),
            identity: identity(node),
            label: opts.label || (preset && preset.label) || describe(node, origin),
            icon: opts.icon || (preset && preset.icon) || '✦',
            kind: 'ball',
            selector,
            hostSelector: opts.hostSelector || '',
            hidden: true,
            builtin: !!opts.builtin,
        };
        S.items.push(it);
        registry.claim(node, origin);
        S.discovered = S.discovered.filter((d) => d.el !== node && d.el !== origin);
        applyHide(it);
        if (batch) return it;
        save();
        renderPanel();
        registry.refresh();
        toast('已收纳：' + it.label);
        return it;
    }

    function adoptMany(candidates) {
        if (!S.settings.enabled) return 0;
        let count = 0;
        try {
            for (const d of candidates) {
                if (d.el.isConnected && adopt(d.el,{label:d.label,icon:d.icon},true)) count++;
            }
        } finally {
            if (count) {
                save();
                renderPanel();
                registry.syncBalls(S.discovered);
                registry.refresh();
            }
        }
        return count;
    }

    function removeItem(it) {
        releaseHide(it);
        S.items = S.items.filter((i) => i !== it);
        save();
        renderPanel();
        registry.refresh();
    }

    /* ============================ 自动发现 ============================ */

    const EXCLUDE_SEL = [
        '#bl-panel', '.bl-backdrop', '#extensionsMenu', '#qr--bar', '#fd-root', '#fd-panel', '#fd-qr', '#chat', '#send_form', '#form_sheld', '#top-bar', '#top-settings-holder',
        '#character_popup', '#dialogue_popup', '#right-nav-panel', '#left-nav-panel',
        '#user-settings-block', '#extensions_settings', '#extensions_settings2',
        '#world_popup', '#options', '.drawer-content', '.mes', '.toast', '.toast-container',
    ].join(',');

    function isExcluded(node) {
        let cur = node;
        while (cur && cur.nodeType === 1) {
            try {
                if (cur.closest(EXCLUDE_SEL)) return true;
                if (cur.closest('#fd-root, #fd-panel, #fd-qr, #fd-wand-item')) return true;
            } catch (e) { /* ignore */ }
            const rn = typeof cur.getRootNode === 'function' ? cur.getRootNode() : null;
            cur = (rn && rn.nodeType === 11 && rn.host) ? rn.host : null;
        }
        return false;
    }

    function isFloating(node) {
        if (!node || !node.isConnected) return false;
        if (node.closest('#fd-root, #fd-panel, #fd-qr, #fd-wand-item')) return false;
        let cs;
        try { cs = getComputedStyle(node); } catch (e) { return false; }
        if (!cs) return false;
        if (cs.display === 'none' || (cs.visibility === 'hidden' && !node.classList.contains('bl-ball-hidden'))) return false;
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

    function shouldScan() {
        return (S.settings.enabled && S.settings.autoDiscover) || registry.hasHiddenBalls;
    }

    function scanDeep(force) {
        if (!hasDock || document.hidden) return;
        if (!S.ready || !S.settings) return;
        if (!force && !shouldScan()) return;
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
        const resolved = S.items.map(it => safeQuery(it.selector));
        const unresolved = S.items.filter((it,i) => !resolved[i] && it.identity && !it.builtin && !it.open);
        const ignored = new Set(S.settings.ignored);
        // Keep unaffected candidates, including targets inside shadow roots.
        const list = roots ? S.discovered.filter(d =>
            d.el.isConnected && d.host.isConnected && !roots.has(d.branch) && !roots.has(branchOf(d.host))
        ) : [];
        const targets = new Set(list.map(d => d.el));
        for (const host of found) {

            ensureAdoptStyle(host);
            const node = pickTarget(host) || host;
            if (targets.has(node)) continue;
            const sel = selectorFor(node);
            if (!sel || adoptedSelectors.has(sel) || ignored.has(sel)) continue;
            if (resolved.some(t => t && (t === node || t.contains(node)))) continue;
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

        }
        // Partial scans cannot establish uniqueness across the whole document.
        if (!roots && S.settings.enabled && unresolved.length) {
            let repaired = false;
            const byIdentity = new Map();
            for (const d of list) {
                const key = identity(d.el);
                if (key) byIdentity.set(key, byIdentity.has(key) ? null : d);
            }
            unresolved.forEach(it => {
                if (safeQuery(it.hostSelector)) return;
                if (S.items.filter(v => v.identity === it.identity).length !== 1) return;
                const d = byIdentity.get(it.identity);
                if (!d) return;
                if (protectedNode(d.el) || safeQuery(d.selector) !== d.el) return;
                it.selector = d.selector;
                it.hostSelector = '';
                applyHide(it);
                list.splice(list.indexOf(d),1);
                repaired = true;
            });
            if (repaired) { save(); renderPanel(); }
        }
        if (roots && unresolved.length && list.some(d => unresolved.some(it => it.identity === identity(d.el)))) {
            scheduleScan(true);
        }
        const changed = list.length !== S.discovered.length || list.some((d, i) => {
            const old = S.discovered[i];
            return old.el !== d.el || old.label !== d.label || old.selector !== d.selector || old.icon !== d.icon;
        });
        S.discovered = list;
        registry.syncBalls(list);
        if (changed) registry.refresh();
        updateBadge();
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
        if (!hasDock || document.hidden) return;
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
            if (!S.ready || !shouldScan()) return;
            if (full) return scanDeep(true);
            const started = performance.now();
            try { performScan(roots); }
            finally { window.__weuorStats?.record('收纳盒增量扫描', started); }
        }, delay);
    }

    function startObserver() {
        if (S.observer) return;
        const onChanges = records => {
            if (document.hidden || (!S.settings.enabled && !registry.hasHiddenBalls)) return;
            let changed = false;
            for (const { target, addedNodes, removedNodes } of records) {
                if (target.closest('#qr--bar, #extensionsMenu, #bl-panel') || isExcluded(target)) continue;
                const boundary = target === document.body || target.id === 'movingDivs';
                for (const nodes of [addedNodes, removedNodes]) {
                    for (const node of nodes) {
                        if (node.nodeType !== 1 || node.matches('script, style, link, noscript, #qr--bar, #extensionsMenu, #bl-panel, .bl-break') || isExcluded(node)) continue;
                        changed = true;
                        if (shouldScan()) {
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
            if (node && !protectedNode(node) && !node.classList.contains(ADOPT_CLASS)) {
                ensureAdoptStyle(node);
                node.classList.add(ADOPT_CLASS);
                node.setAttribute('data-fd-item', it.id);
            }
        }
    }

    /* ============================ 界面 ============================ */

    function buildUI() {
        if (document.getElementById('fd-root')) { S.els.root = document.getElementById('fd-root'); return; }

        const root = el('div', { id: 'fd-root', class: 'fd-root', 'data-state': 'idle', 'data-side': S.settings.side });
        root.style.zIndex = String(S.settings.zIndex);

        const ball = el('button', {
            id: 'fd-ball',
            class: 'fd-ball',
            type: 'button',
            title: '小龙娘',
            'aria-label': '小龙娘 · 探头或收回',
        });
        const peek = el('span', { class: 'fd-peek', 'aria-hidden': 'true' });
        const dragon = el('img', { class: 'fd-dragon', alt: '', draggable: 'false' });
        dragon.onerror = () => { peek.textContent = '🐲'; };

        const face = el('span', { class: 'fd-face' });
        // Closed eyelids in dragon.webp coordinates; mirror with the portrait.
        face.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="fd-lids" viewBox="0 0 360 1080" aria-hidden="true">
<defs>
<clipPath id="fd-lid-near-cut"><path d="M153 275 L160 266 L165 259 L166 261 L173 255 L178 258 L176 254 L184 251 L193 256 L190 252 L200 257 L197 251 Q205 260 216 264 L217 290 L177 292 L169 287 L160 279Z"/></clipPath>
<clipPath id="fd-lid-far-cut"><path d="M239 248 L245 240 L242 248 L249 232 L258 225 L261 229 L263 224 L270 221 L271 225 L274 223 L279 225 L284 221 L282 226 Q287 227 295 223 L289 232 Q287 239 289 248 L281 262 L245 269Z"/></clipPath>
<linearGradient id="fd-lid-near" x1="0%" y1="60%" x2="100%" y2="48%">
<stop stop-color="#ce9999"/><stop offset=".28" stop-color="#f2caca"/><stop offset=".75" stop-color="#f8dfdd"/><stop offset="1" stop-color="#fae7e6"/>
</linearGradient>
<linearGradient id="fd-lid-far" gradientUnits="userSpaceOnUse" x1="241" y1="0" x2="296" y2="0">
<stop stop-color="#f9e3e2"/><stop offset=".57" stop-color="#f5d1cf"/><stop offset=".76" stop-color="#ebc0bd"/><stop offset=".83" stop-color="#dcaaa8"/><stop offset=".875" stop-color="#684d54"/><stop offset="1" stop-color="#382f38"/>
</linearGradient>
<filter id="fd-lid-soft" x="-30%" y="-50%" width="160%" height="200%">
<feGaussianBlur stdDeviation="1.45"/>
</filter>
</defs>
<g clip-path="url(#fd-lid-near-cut)">
<path fill="url(#fd-lid-near)" filter="url(#fd-lid-soft)" d="M153 275 Q171 248 205 256 L214 267 Q210 284 179 290 Q162 286 153 275Z"/>
<path fill="#ad797b" opacity=".28" d="M164 271 Q182 257 204 263 Q183 259 164 271"/>
<path fill="#482634" d="M151 274 C164 279 189 278 207 267 Q194 279 174 280 Q163 280 158 277Z"/>
</g>
<g class="fd-far-lid" clip-path="url(#fd-lid-far-cut)">
<path fill="url(#fd-lid-far)" filter="url(#fd-lid-soft)" d="M241 247 Q250 223 286 223 L296 222 Q288 262 258 264 L246 260Z"/>
<path fill="#ad797b" opacity=".31" d="M246 243Q259 229 281 231Q260 231 246 243"/>
<path fill="#482634" d="M246 249 Q270 250 292 228 C282 245 262 255 246 249 M280 239l10-5 -6 6 5-1 -11 5 5-1 -12 3Z"/>
</g></svg>`;
        face.insertAdjacentHTML('beforeend', `<svg class="fd-expression" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 1080" aria-hidden="true">
<defs>
<radialGradient id="fd-blush"><stop stop-color="#ec6579" stop-opacity=".67"/><stop offset="1" stop-color="#ea6783" stop-opacity="0"/></radialGradient>
</defs>
<g class="fd-cheeks" transform="rotate(-16 231 272)">
<ellipse fill="url(#fd-blush)" cx="184" cy="282" rx="28" ry="14"/>
<ellipse fill="url(#fd-blush)" cx="278" cy="282" rx="24" ry="14"/>
<path stroke="#bd586c" stroke-width="2" opacity=".7" d="M177 285l4-7m3 7 4-7m3 7 4-7m74 7 4-7m3 7 4-7m3 7 4-7"/>
</g>
<g transform="rotate(-16 241 291)" stroke-linecap="round">
<ellipse cx="241" cy="291" rx="11" ry="6" fill="#fbe7e6"/>
<path class="fd-upturn" d="M234 291q7 5 14-1" fill="none" stroke="#91495a" stroke-width="2.5"/>
<path class="fd-angry" d="M230 294q5-9 11-4 6-5 11 4" fill="none" stroke="#733344" stroke-width="3"/>
<ellipse class="fd-surprise" cx="241" cy="292" rx="6" ry="8" fill="#8a4055" stroke="#6c3244" stroke-width="2"/>
</g>
<g class="fd-angry" stroke-linecap="round">
<path d="M165 246Q189 243 207 253M245 240Q258 220 279 215" fill="none" stroke="#492636" stroke-width="5"/>
<path d="M95 151q13 0 13-13m10 0q0 13 13 13m0 10q-13 0-13 13m-10 0q0-13-13-13" fill="none" stroke="#fa9c9c" stroke-width="7"/>
</g>
<g class="fd-surprise" fill="#ffe6ae" stroke="#6c3847" stroke-width="3" transform="rotate(-16 63 200)">
<path d="M53 168Q63 159 73 168L67 206H59Z"/><circle cx="63" cy="219" r="7"/>
</g>
</svg>
`);
        face.prepend(dragon);
        peek.append(face);
        ball.append(peek);

        const panel = el('div', { id: 'fd-panel', class: 'fd-panel', role: 'dialog', 'aria-label': '收纳盒' });
        const viewList = el('div', { class: 'fd-view fd-view-list', id: 'fd-view-list' });
        panel.append(viewList);

        const notice = el('span', { class: 'fd-notice', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
        S.els.notice = notice;
        const lift = el('img', {class:'fd-lift', alt:'', draggable:'false', 'aria-hidden':'true'});
        const kickCanvas = el('canvas', {class:'fd-lift fd-kick', 'aria-hidden':'true'});
        kickCanvas.width=740; kickCanvas.height=900;
        lift.onload = () => root.classList.add('lift-ready');
        lift.onerror = () => root.classList.remove('lift-ready');
        const edgeTail = el('img', {alt:'', draggable:'false', 'aria-hidden':'true'});
        const atlas = new Image();
        atlas.onload = () => {
            const tailCrop = [1106, 274, 249, 526];
            const tailCanvas = document.createElement('canvas');
            tailCanvas.width=249; tailCanvas.height=526;
            tailCanvas.getContext('2d').drawImage(atlas,...tailCrop,0,0,249,526);
            edgeTail.src=tailCanvas.toDataURL('image/png');
            function compose(mirror) {
                // The tail is fixed behind the character, never mirrored.
                const c=document.createElement('canvas'); c.width=740; c.height=900;
                const p=c.getContext('2d');
                p.drawImage(atlas,...tailCrop,425,240,216,450);
                p.save();
                if (mirror) { p.translate(570,0); p.scale(-1,1); }
                else p.translate(10,0);
                // Keep the same upper-body scale and compress the skirt only.
                p.drawImage(atlas,250,0,560,460,0,0,560,460);
                p.drawImage(atlas,250,460,560,564,0,460,560,440);
                p.restore();
                return c;
            }
            const right=compose(false),left=compose(true);
            S.els.liftArts = {right:right.toDataURL('image/png'),left:left.toDataURL('image/png')};
            // Build the foot masks on first drag, not during startup.
            S.els.kickSources={right,left};
            S.els.kickRigs={};
            lift.src=S.els.liftArts[S.settings.side] || S.els.liftArts.right;
        };
        atlas.onerror = () => root.classList.remove('lift-ready');
        S.els.loadArt = () => {
            if (!hasDragon || S.settings.hidden || document.hidden) return;
            if (!dragon.src) dragon.src = window.__weuorDockArt || dockArt;
            // The left edge needs the tail immediately. On the right, wait for interaction.
            if (S.settings.side === 'left') S.els.loadLift();
        };
        S.els.loadLift = () => {
            if (hasDragon && !atlas.src) atlas.src = window.__weuorDockLiftArt || dockLiftArt;
        };
        const tailLayer = el('span', {class:'fd-edge-tail','aria-hidden':'true'});
        tailLayer.append(edgeTail);
        face.prepend(tailLayer);
        root.append(ball, lift, kickCanvas, notice);
        if (hasDock) document.body.append(panel);
        S.els.lift = lift;
        S.els.kickCanvas=kickCanvas;
        if (hasDragon) document.body.append(root);

        S.els.root = root;
        S.els.ball = ball;
        S.els.panel = panel;
        S.els.viewList = viewList;

        S.els.badge = ball.querySelector('.fd-ball-badge');

        if (hasDragon) {
            bindDrag();
            ball.addEventListener('pointerenter', S.els.loadLift, {once:true});
        }
        applyRootPos();
        applyOpacity();
        applyTucked();
        updateBadge();
        renderPanel();
        applyHidden();
    }

    function applyHidden() {
        if (S.settings.hidden) { clearGeneration(); stopKick(); }
        if (!S.els.ball) return;
        S.els.loadArt?.();
        S.els.ball.style.display = S.settings.hidden ? 'none' : '';
        S.els.root.dataset.artHidden = String(!!S.settings.hidden);
        resetMood();
    }

    const { bodyZone, reactAt, resetMood } = createInteraction({ S, speak });
    function viewportBounds() {
        const v = window.visualViewport;
        const x = v?.offsetLeft || 0, y = v?.offsetTop || 0;
        return { x, y, right: x + (v?.width || window.innerWidth || 360),
            bottom: y + (v?.height || window.innerHeight || 640) };
    }

    function applyRootPos() {
        if (!S.els.root) return;
        const size = S.settings.size;
        S.els.root.style.setProperty('--fd-size', size + 'px');
        S.els.root.dataset.side = S.settings.side;
        if (S.settings.side === 'left') S.els.loadArt?.();
        S.els.root.dataset.motion = S.settings.motion ? 'on' : 'off';
        const { x, y, right, bottom } = viewportBounds();
        const top = S.settings.top ?? Math.round(window.innerHeight * 0.62);
        S.els.root.style.top = clamp(top, y + 8, Math.max(y + 8, bottom - 3 * size - 8)) + 'px';
        S.els.root.style.left = (S.settings.side === 'right' ? Math.max(x, right - size) : x) + 'px';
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
    function resetIdleTimer(ms = S.settings.peekSeconds * 1000) {
        clearIdleTimer();
        if (S.settings.tucked) return;
        if (S.els.root?.classList.contains('is-dragging')) return;
        idleTimer = setTimeout(() => {
            if (voice.pending || S.els.root.dataset.notice === 'touch') {
                resetIdleTimer(350);
            } else if (!S.settings.tucked) {
                tuck();
            }
        }, ms);
    }

    function applyTucked() {
        if (!S.els.root) return;
        resetMood();
        if (S.els.tuckBtn) S.els.tuckBtn.textContent = S.settings.tucked ? '从侧边取出' : '贴边隐藏';
        S.els.root.classList.toggle('is-tucked', !!S.settings.tucked);
        S.els.root.dataset.state = S.settings.tucked ? 'tucked' : 'idle';
    }

    function tuck() {
        S.els.root.classList.remove('fd-blink');
        S.settings.tucked = true;
        applyTucked();

        save();

    }

    function untuck() {
        S.settings.tucked = false;
        applyTucked();
        save();

        resetIdleTimer();
    }

    function updateBadge() {} // Keep legacy API hooks silent.

    /* ---------- 面板开合 ---------- */

    let drawerScroll = 0;
    function openPanel() {
        if (!hasDock || !S.settings.enabled) return;
        if (!S.els.panel) return;

        const p = S.els.panel;
        const wasOpen = p.classList.contains('is-open');
        if (!wasOpen) renderPanel();
        p.classList.add('is-open');
        p.setAttribute('aria-hidden', 'false');
        S.els.shortcut?.setAttribute('aria-expanded', 'true');
        positionPanel();
        if (!wasOpen) S.els.viewList.scrollTop = drawerScroll;
    }

    function closePanel() {
        if (!S.els.panel) return;
        if (S.els.panel.classList.contains('is-open')) drawerScroll = S.els.viewList.scrollTop || 0;
        S.els.panel.classList.remove('is-open');
        S.els.panel.setAttribute('aria-hidden', 'true');
        S.els.shortcut?.setAttribute('aria-expanded', 'false');
        if (S.picking) setPicking(false);
    }

    function togglePanel() {
        if (!S.els.panel) return;
        if (S.els.panel.classList.contains('is-open')) closePanel(); else openPanel();
    }

    // Measure the actual composer, including multiline QR rows and mobile keyboards.
    const composerParts = ['qr--bar','send_textarea','send_form'];
    const watchedParts = new Set();
    let panelObserver;
    function positionPanel() {
        const p = S.els.panel;
        const {x,y,right,bottom} = viewportBounds();
        const pref = S.settings.columns;
        const two = right-x >= 128 && (pref === '2' ||
            (pref === 'auto' && S.items.length >= 2 && (S.items.length >= 6 || bottom-y < 480)));
        const width = Math.min(two ? 112 : 62, right-x-16);
        p.dataset.columns = two ? '2' : '1';
        const mode = S.settings.drawerPosition;
        let limit = bottom;
        for (const node of watchedParts) {
            if (!node.isConnected) {
                panelObserver?.unobserve(node);
                watchedParts.delete(node);
            }
        }
        for (const id of composerParts) {
            const node = document.getElementById(id);
            if (!node) continue;
            if (panelObserver && !watchedParts.has(node)) {
                panelObserver.observe(node);
                watchedParts.add(node);
            }
            const r = node.getBoundingClientRect();
            if (r.width > 0 && r.height > 0 && r.right > x && r.left < right &&
                r.top > y && r.top < limit && r.bottom > y) limit = r.top;
        }
        const b = mode === 'button' ? S.els.shortcut?.getBoundingClientRect() : null;
        const anchored = b?.width && b.height && b.bottom > y && b.top < bottom &&
            b.right > x && b.left < right;
        // A shortcut near the top may leave less than one row above it.
        // Keep horizontal alignment but use the composer boundary in that case.
        const minPanelHeight = 56; // 42px item + 14px padding and border
        const anchorTop = anchored && b.top - y >= minPanelHeight + 16 ? b.top : bottom;
        const left = mode === 'left' ? x+12 : mode === 'right' ? right-12-width :
            anchored ? b.left+(b.width-width)/2 : (x+right-width)/2;
        const edge = Math.min(limit, anchorTop)-8;
        const space = edge-y-8;
        p.style.width = width+'px';
        p.style.left = clamp(left,x+8,right-width-8)+'px';
        p.style.maxHeight = Math.max(0,Math.min(560,space))+'px';
        p.style.top = Math.max(y+8,edge-p.offsetHeight)+'px';
        p.style.transformOrigin = 'bottom center';
        p.style.setProperty('--fd-slide','8px');
    }

    function renderPanel() {
        if (hasDock && S.els.viewList) renderDock();
        updateBadge();
    }

    /* ---------- 主列表：竖向的「小抽屉」 ---------- */

    function iconOf(it) {
        if (it.icon && it.icon !== '✦') return it.icon;
        const s = (it.label || '').trim();
        return s ? s.slice(0, 1) : '✦';
    }

    const dockNodes = new Map();
    function renderDock() {
        const box = S.els.viewList;
        const next = [];
        function use(key, create) {
            if (!dockNodes.has(key)) dockNodes.set(key, create());
            const node = dockNodes.get(key);
            next.push(node);
            return node;
        }
        if (!S.items.length) use('empty', () => el('div', {class:'fd-dock-empty', title:'还没有收纳任何悬浮球'}, '空'));
        let previous = '';
        const grouped = S.items.some(it => it.group);
        for (const it of S.items) {
            const group = it.group || '未分组';
            if (grouped && group !== previous) {
                const heading = use('group:'+it.id, () => el('div', {class:'fd-group'}));
                if (heading.textContent !== group) heading.textContent = heading.title = group;
            }
            previous = group;
            const btn = use(it, () => {
                const button = el('button', {class:'fd-dock-item', type:'button', dataset:{id:it.id}});
                button.append(el('span', {class:'fd-dock-ico'}));
                holdDrag(button, '#fd-view-list [data-id]', target => {
                    const index = S.items.findIndex(v => v.id === target.dataset.id);
                    if (index >= 0 && S.items[index] !== it) registry.move(it,index-S.items.indexOf(it));
                });
                button.addEventListener('click', e => { e.stopPropagation(); activateItem(it); });
                return button;
            });
            if (btn.title !== it.label) {
                btn.title = it.label;
                btn.setAttribute('aria-label',it.label);
            }
            const icon = iconOf(it);
            if (btn.children[0].textContent !== icon) btn.children[0].textContent = icon;
        }
        use('sep', () => el('div',{class:'fd-dock-sep'}));
        function tool(key,label,text,action) {
            use(key, () => {
                const btn = el('button',{class:'fd-dock-item fd-dock-'+key,type:'button',title:label,'aria-label':label},text);
                btn.addEventListener('click', e => { e.stopPropagation(); action(); });
                return btn;
            });
        }
        tool('add','点选收纳悬浮球','＋', () => setPicking(!S.picking));
        tool('gear','设置','⚙', () => { closePanel(); window.ButtonLayout?.open('drawer'); });
        const keep = new Set(next);
        for (const [key,node] of dockNodes) {
            if (!keep.has(node)) { node.remove(); dockNodes.delete(key); }
        }
        next.forEach((node,i) => {
            if (box.children[i] !== node) box.insertBefore(node,box.children[i] || null);
        });
        if (S.els.panel.classList.contains('is-open')) positionPanel();
    }

    /* ---------- 设置页 ---------- */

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

    const { stopKick, moveFeet } = createMotion({ S, clamp });
    function bindDrag() {
        const ball = S.els.ball;
        let pid = null;
        let sx = 0, sy = 0, sl = 0, st = 0, moved = false, ptype = 'mouse';
        let hitX, hitY, zone;
        let lastX = 0, settle, lastMoveTime = 0;

        // 手指比鼠标抖，阈值放宽；否则轻微抖动会被当成拖拽，表现就是「点了没反应」
        const threshold = () => (ptype === 'mouse' ? 6 : 12);

        S.els.root.addEventListener('pointerdown', (e) => {
            const tail = e.target.classList.contains('fd-edge-tail');
            if (!tail && !ball.contains(e.target)) return;
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            if (pid !== null) return;
            S.els.loadLift();
            pid = e.pointerId;
            S.els.root.dataset.liftSide = S.settings.side;
            const liftArt = S.els.liftArts?.[S.settings.side];
            if (liftArt && S.els.lift.src !== liftArt) S.els.lift.src = liftArt;
            ptype = e.pointerType || 'mouse';
            moved = false;
            clearIdleTimer();
            lastX = sx = e.clientX; sy = e.clientY; lastMoveTime=performance.now();
            const r = S.els.root.getBoundingClientRect();
            sl = r.left; st = r.top;
            hitX = (sx - sl) / r.width;
            if (S.settings.side === 'left') hitX = 1 - hitX;
            hitY = (sy - st) / r.height;
            if (S.settings.tucked) hitX -= .40;
            zone = bodyZone(hitX, hitY, tail);
            try { ball.setPointerCapture(pid); } catch (err) { /* ignore */ }
        });

        ball.addEventListener('pointermove', (e) => {
            if (pid === null || e.pointerId !== pid) return;
            const dx = e.clientX - sx;
            const dy = e.clientY - sy;
            if (!moved && Math.hypot(dx, dy) < threshold()) return;
            if (!moved) {
                clearIdleTimer();
                resetMood();
                cancelVoice();
                moved = true;
                ball.classList.add('is-dragging');
                S.els.root.classList.add('is-dragging');
                if (S.settings.reactions) speak('lifted');
            }
            const size = S.settings.size;
            const { x, y, right, bottom } = viewportBounds();
            ball.style.setProperty('--fd-lean', clamp(dx / 12, -5, 5) + 'deg');
            const left = clamp(sl + dx, x, right - size);
            const top = clamp(st + dy, y + 8, Math.max(y + 8, bottom - 3 * size - 8));
            S.els.root.style.left = Math.round(left) + 'px';
            S.els.root.style.top = Math.round(top) + 'px';
            // Keep the full figure inside the visual viewport without moving the hit area.
            const h = Math.min(size * 3.00, (bottom-y)*.87, (right-x)*.95);
            const w = h*(740/900), margin = h*.085;
            const cx = left + size/2;
            const pad = Math.min(108,(right-x)*.29);
            S.els.root.style.setProperty('--talk-x', (clamp(cx,x+pad,right-pad)-left)+'px');
            const art = S.els.lift.style;
            art.setProperty('--lift-width', w+'px');
            // Align the eye anchor in the peek and lifted sprites.
            const peekEyeX = left + size * (S.settings.side === 'left' ? .375 : .625);
            const peekEyeY = top + size * (258/360);
            const liftEyeX = S.els.root.dataset.liftSide === "left" ? (10+560-(523-250))/740 : (10+(523-250))/740;
            const anchorCx = peekEyeX + (.5 - liftEyeX) * w;
            const anchorTop = peekEyeY - h * (194/900);
            art.setProperty('--lift-x', (clamp(anchorCx,x+w/2+margin,right-w/2-margin)-cx)+'px');
            art.setProperty('--lift-y', (clamp(anchorTop,y+margin*.5,bottom-h-margin*.5)-top)+'px');
            const step=e.clientX-lastX,now=performance.now();
            art.setProperty('--lift-angle', clamp(step*.42,-4,4)+'deg');
            if (S.els.kickCanvas) S.els.kickCanvas.style.cssText=art.cssText;
            moveFeet(step,now-lastMoveTime,now);
            lastMoveTime=now; lastX = e.clientX;
            clearTimeout(settle);
            settle = setTimeout(()=>art.setProperty('--lift-angle','0deg'),95);

        });

        // 开合挂在 pointerup：iOS Safari 在 pointer capture 之后可能不派发 click
        const finish = (e, cancelled) => {
            if (pid === null) return;
            if (e && e.pointerId !== undefined && e.pointerId !== pid) return;
            const wasMoved = moved;
            try { ball.releasePointerCapture(pid); } catch (err) { /* ignore */ }
            pid = null;
            clearTimeout(settle);
            S.els.lift.style.setProperty('--lift-angle', '0deg');
            ball.classList.remove('is-dragging');
            S.els.root.classList.remove('is-dragging');
            stopKick();
            if (wasMoved) {
                resetMood();
                if (!cancelled) {
                    const before = S.els.root.getBoundingClientRect().left;
                    const oldSide = S.settings.side;
                    snapToEdge();
                    if (oldSide !== S.settings.side) scene('moved');
                    const shift = before - S.els.root.getBoundingClientRect().left;
                    if (S.settings.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
                        S.els.root.animate?.([{translate: shift + 'px 0'}, {translate:'0px 0'}],
                            {duration:240, easing:'cubic-bezier(.2,.8,.32,1.06)'});
                    }
                }
                else applyRootPos();
                resetIdleTimer();
            } else if (cancelled || Math.hypot(e.clientX-sx, e.clientY-sy) >= threshold()) {
                resetIdleTimer();
            } else if (S.settings.reactions) {
                if (S.settings.tucked) untuck();
                reactAt(hitX, hitY, zone);
                resetIdleTimer();
            } else {
                onBallTap();
            }
        };

        ball.addEventListener('pointerup', (e) => finish(e, false));
        ball.addEventListener('lostpointercapture', e => finish(e, true));
        ball.addEventListener('pointercancel', (e) => finish(e, true));
        ball.addEventListener('contextmenu', (e) => e.preventDefault());

        ball.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            // Pointer gestures finish on pointerup. Keep keyboard and assistive activation.
            if (e.detail === 0 && !e.pointerType) onBallTap();
        });
    }

    function onBallTap() {
        if (S.settings.tucked) {
            untuck();
            S.els.root.classList.add('fd-blink');
            return;
        }
        tuck();
    }

    function snapToEdge() {
        const r = S.els.root.getBoundingClientRect();
        const size = S.settings.size;
        const {x, right} = viewportBounds();
        const side = (r.left + size / 2) < (x + right) / 2 ? 'left' : 'right';
        S.settings.side = side;
        S.settings.top = Math.round(clamp(r.top, 8, Math.max(8, window.innerHeight - 3 * size - 8)));
        applyRootPos();
        save();
    }

    /* ============================ 点选收纳 ============================ */

    function setPicking(on) {
        S.picking = !!on;
        document.body.classList.toggle('fd-picking', S.picking);
        S.els.shortcut?.classList.toggle('active', S.picking);
        registry.refresh();
    }

    function onPickPointer(e) {
        if (!S.picking) return;
        const path = typeof e.composedPath === 'function' ? e.composedPath() : null;
        const t = (path && path.length ? path[0] : null) || e.target;
        if (t?.closest?.('#weuor-toolbox')) return;
        if (!t || (S.els.root && (S.els.root === t || (path ? path.includes(S.els.root) : S.els.root.contains(t))))) return;
        if (t?.closest?.('#fd-panel, #fd-qr, #fd-wand-item')) return;
        e.preventDefault();
        e.stopPropagation();
        const node = (t.nodeType === 1) ? t : t.parentElement;
        setPicking(false);
        if (node) {
            if (!adopt(node, {})) toast('请点选页面上的悬浮球');
            scanDeep(true);
        }
    }

    /* ============================ 酒馆扩展设置区（统一标准抽屉格式） ============================ */


    function applyEnabled() {
        if (!hasDock) return;
        shortcut.mount();
        if (S.settings.enabled) {
            applyAll();
            scanDeep(true);
        } else {
            closePanel();

            releaseAll();
        }
    }

    /* ============================ 生命周期 ============================ */

    // 生成联动仅保留布尔状态，不保存对话内容。
    const { lines, lastLine, parseLines, chooseLine, greetingKey, defaultPersona } = createDialogue({ S });
    const {loadSettings, save:writeSettings} = createStorage({ S, ctx, clamp, uid, bindApiItem, lines });
    const save = buffered(writeSettings);
    let nextTalk = 0, previousTouch = '', busyLineTimer;


    function promptEditor() {
        const box = el('div', {class:'fd-dialogue'});
        const input = el('textarea', {id:'fd-dragon-prompt',rows:5,maxlength:2000,placeholder:defaultPersona});
        input.value = S.settings.dragonPrompt;
        const note = el('small', {}, '可设置性格、称呼和说话风格。自动保存，留空使用默认人设。启用 API 后会随场景发送，请勿填写密钥。');
        const reset = el('button',{type:'button',class:'fd-set-btn'},'恢复默认人设');
        const update = () => {
            cancelVoice();
            S.settings.dragonPrompt = input.value;
            save();
        };
        input.addEventListener('input', update);
        reset.addEventListener('click', () => { input.value = ''; update(); });
        box.append(el('label',{for:'fd-dragon-prompt'},'小龙娘提示词'), input, note, reset);
        return box;
    }

    const voice = createVoice({ S, el, lines, defaultPersona, showNotice, generating: () => !!generation });
    const { voiceSettings, sayDragon, cancelVoice } = voice;
    let lastScene = -Infinity;
    function scene(key) {
        const {root} = S.els;
        const s = S.settings;
        if (!s.dragonTalk || !s.proactive || s.hidden || document.hidden || generation ||
            root.dataset.notice || S.picking || root.classList.contains('is-dragging') ||
            performance.now() < nextTalk || performance.now()-lastScene < s.sceneGap*60000 ||
            document.activeElement?.matches('input,textarea:not(#send_textarea),[contenteditable="true"],[role="textbox"]:not(#send_textarea)') ||
            document.querySelector('#send_textarea')?.value?.trim()) return;
        const line = chooseLine(key);
        if (!line) return;
        lastScene = performance.now();
        sayDragon('scene', key, line);
    }

    function installScenes() {
        let away = document.hidden ? Date.now() : null;
        let idle, pending, lastActivity = performance.now();
        const started = lastActivity;
        function activity() {
            lastActivity = performance.now();
            if (idle == null && !document.hidden) idle = setTimeout(checkIdle, 300000);
        }
        function checkIdle() {
            idle = null;
            if (document.hidden) return;
            const remaining = 300000 - (performance.now() - lastActivity);
            if (remaining > 0) idle = setTimeout(checkIdle, remaining);
            else scene('idle');
        }
        function later(key, delay) {
            clearTimeout(pending);
            pending = setTimeout(() => scene(key || greetingKey(new Date().getHours())), delay);
        }
        for (const event of ['pointerdown','keydown','input','scroll']) {
            document.addEventListener(event, activity, {capture:true, passive:true});
        }
        document.addEventListener('visibilitychange', () => {
            clearTimeout(pending);
            clearTimeout(idle);
            idle = null;
            if (document.hidden) {
                cancelVoice();
                away = Date.now();
                if (S.els.root.dataset.notice === 'scene') showNotice('');
                return;
            }
            activity();
            if (away !== null && Date.now()-away >= 180000) later('welcomeBack', 1200);
            away = null;
        });
        const c = ctx();
        const changed = (c?.event_types || c?.eventTypes)?.CHAT_CHANGED;
        if (changed && c.eventSource) c.eventSource.on(changed, () => {
            if (performance.now()-started > 6000 && !document.hidden) later('switchChat', 1500);
        });
        if (!document.hidden) {
            activity();
            later(null, 3000);
        }
    }

    function speak(mood) {
        const { root } = S.els;
        if (!S.settings.dragonTalk || !root || root.dataset.notice && !['touch','scene'].includes(root.dataset.notice)) return;
        const now = performance.now();
        if (now < nextTalk && !(mood === 'angry' && previousTouch === 'shy')) return;
        const line = chooseLine(mood);
        if (!line) return;
        previousTouch = mood;
        sayDragon('touch', mood, line);
        nextTalk = now + S.settings.talkGap * 1000;
    }

    function dialogueEditor() {
        const box = el('details', { class: 'fd-dialogue' });
        const toggle = checkRow('启用小龙娘台词', S.settings.dragonTalk, v => {
            S.settings.dragonTalk = v;
            nextTalk = 0;
            if (!v) {
                cancelVoice();
                clearTimeout(busyLineTimer);
                const k = S.els.root.dataset.notice;
                if (k) S.els.notice.textContent = notices[k] || '';
                if (k === 'touch' || k === 'scene') showNotice('');
            }
            save();
        });
        const gap = sliderRow('互动间隔', S.settings.talkGap, 0, 30, 1, v => {
            S.settings.talkGap = v;
            nextTalk = 0;
        }, v => v + ' 秒');
        const pick = el('select', { 'aria-label': '触发场景' });
        for (const [key, entry] of Object.entries(lines)) pick.append(el('option', { value:key }, entry[0]));
        const editor = el('textarea', { rows:4, 'aria-label':'每行一句台词', placeholder:'留空可静音当前场景' });
        const note = el('small', { role:'status' });
        const preview = el('div', { class:'fd-sample', role:'status' });
        const test = el('button', { type:'button', class:'fd-set-btn' }, '试读一句');
        const reset = el('button', { type:'button', class:'fd-set-btn' }, '恢复本项默认');
        function load() {
            test.disabled = false;
            const k = pick.value;
            editor.value = (S.settings.dragonLines[k] ?? lines[k].slice(1)).join('\n');
            note.textContent = editor.value ? '每行一句，最多 9 句，每句 28 字。' : '已静音此场景';
            preview.textContent = '';
        }
        pick.addEventListener('change', load);
        editor.addEventListener('input', () => {
            const values = parseLines(editor.value);
            const bad = values.length > 9 || values.some(x => Array.from(x).length > 28);
            note.textContent = bad ? '超出限制，未保存。最多 9 句，每句 28 字。' :
                values.length ? '已更新，共 ' + values.length + ' 句。' : '已静音此场景';
            test.disabled = bad;
            preview.textContent = '';
            if (bad) return;
            S.settings.dragonLines[pick.value] = [...new Set(values)];
            save();
        });
        test.addEventListener('click', () => {
            preview.textContent = chooseLine(pick.value) || '此场景已静音';
        });
        reset.addEventListener('click', () => {
            delete S.settings.dragonLines[pick.value];
            save();
            load();
        });
        box.append(el('summary', {}, '小龙娘 · 气泡台词'), toggle, gap,
            checkRow('主动问候与情景台词', S.settings.proactive, v => {
                S.settings.proactive = v;
                if (!v && S.els.root.dataset.notice === 'scene') showNotice('');
                save();
            }),
            sliderRow('主动间隔', S.settings.sceneGap, 1, 30, 1, v => {
                S.settings.sceneGap = v;
            }, v => v + ' 分钟'),
            el('small', {}, '打开酒馆按时段问候。离开页面至少 3 分钟后返回、切换聊天、拖动换边或停留 5 分钟无操作时可能说话。主动台词共用最短间隔。'),
            el('small', {}, '从害羞转为生气时会立即回应。清空某项可关闭该场景的台词，酒馆状态提示仍保留。'),
            pick, editor, note, test, reset, preview);
        load();
        return box;
    }

    let generation = null, noticeTimer, finishTimer, staleTimer;
    const notices = { busy: '生成中', reply: '收到回复', stopped: '已停止', empty: '未收到回复' };

    function showNotice(kind, line = "") {
        cancelVoice();
        clearTimeout(busyLineTimer);
        const { root, notice } = S.els;
        clearTimeout(noticeTimer);
        if (!notice) return;
        root.dataset.notice = kind;
        const label = notices[kind] || '';
        if (label && S.settings.dragonTalk) line = chooseLine(kind);
        notice.textContent = [label, line].filter(Boolean).join('\n');
        if (kind === 'busy' && line) {
            busyLineTimer = setTimeout(() => { notice.textContent = label; }, S.settings.noticeSeconds * 1000);
        }
        if (kind && kind !== 'busy') {
            noticeTimer = setTimeout(() => showNotice(''), S.settings.noticeSeconds * 1000);
        }
    }

    function clearGeneration() {
        generation = null;
        clearTimeout(finishTimer);
        clearTimeout(staleTimer);
        showNotice('');
    }

    function generationHooks(bus, ev) {
        const listen = (key, fn) => { if (ev[key]) bus.on(ev[key], fn); };
        listen('CHAT_CHANGED', () => {
            nextTalk = 0;
            lastLine.clear();
            clearGeneration();
        });
        if (!ev.GENERATION_ENDED || !ev.MESSAGE_RECEIVED) return;
        // AFTER_COMMANDS excludes slash commands that never reached the model.
        listen(ev.GENERATION_AFTER_COMMANDS ? 'GENERATION_AFTER_COMMANDS' : 'GENERATION_STARTED',
            (type, opts, dryRun) => {
                if (dryRun || type === 'quiet' || type === 'impersonate' || opts?.quiet_prompt ||
                    S.settings.hidden) return;
                clearGeneration();
                generation = { received: false, ending: false };
                if (S.settings.generationHints) showNotice('busy');
                // No polling. Clear a stale indicator if the host misses its end event.
                staleTimer = setTimeout(clearGeneration, 15 * 60 * 1000);
            });
        listen('MESSAGE_RECEIVED', (id, type) => {
            if (!generation || type === 'first_message' || type === 'quiet' || type === 'impersonate') return;
            const msg = ctx()?.chat?.[id];
            if (!msg || msg.is_user || msg.is_system) return;
            const text = typeof msg.mes === 'string' ? msg.mes.trim() : '';
            if ((text && text !== '...' && text !== '…') || msg.extra?.image || msg.extra?.media?.length) {
                generation.received = true;
            }
        });
        listen('GENERATION_STOPPED', () => {
            if (!generation) return;
            clearGeneration();
            if (S.settings.generationHints) showNotice('stopped');
        });
        listen('GENERATION_ENDED', () => {
            if (!generation || generation.ending) return;
            generation.ending = true;
            // Streaming can unlock the UI before MESSAGE_RECEIVED or GENERATION_STOPPED.
            finishTimer = setTimeout(() => {
                const received = generation?.received;
                clearGeneration();
                if (S.settings.generationHints) showNotice(received ? 'reply' : 'empty');
            }, 400);
        });
    }

    function hookEvents() {
        const c = ctx();
        if (!c || !c.eventSource || !(c.event_types || c.eventTypes)) return;
        const ev = c.event_types || c.eventTypes;
        if (hasDragon) generationHooks(c.eventSource, ev);
        if (!hasDock) return;
        try {
            if (ev.CHAT_CHANGED) c.eventSource.on(ev.CHAT_CHANGED, () => {
                registry.chatChanged();
                scheduleScan();
            });
            if (ev.APP_READY) c.eventSource.on(ev.APP_READY, () => { scanDeep(true); shortcut.mount(); });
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
            if (hasDock) {
                let migrated = false;
                for (const it of S.items) {
                    if (it.identity || it.builtin) continue;
                    const node = safeQuery(it.selector);
                    if (!node || protectedNode(node)) continue;
                    it.identity = identity(node);
                    if (it.identity) migrated = true;
                }
                if (migrated) save(true);
            }
            if (hasDock && localStorage.getItem('weuor-tavern-toolbox:drawer-paused') === 'yes')
                S.settings.enabled = false;
            buildUI();
            S.ready = true;
            if (hasDock) {
                shortcut.install();
                if (window.ResizeObserver) {
                    panelObserver = new ResizeObserver(() => {
                        if (S.els.panel.classList.contains('is-open')) positionPanel();
                    });
                    panelObserver.observe(S.els.panel);
                }
                window.__weuorWatchButtons?.(records => {
                    if (!S.els.panel.classList.contains('is-open')) return;
                    if (records.some(r => r.target.closest('#send_form,#qr--bar') ||
                        [...r.addedNodes,...r.removedNodes].some(n => n.nodeType === 1 &&
                        (composerParts.includes(n.id) || n.querySelector('#qr--bar,#send_form,#send_textarea')))))
                        positionPanel();
                });
                startObserver();
                scanDeep(true);
                if (S.settings.enabled) applyAll();
                foregroundClock(seconds => {
                    if (seconds % 6 === 0 && S.items.length) tick();
                    if (seconds % 15 === 0) registry.maintain();
                    if (seconds % 45 === 0) scanDeep(false);
                }, () => {
                    panelObserver?.observe(S.els.panel);
                    registry.maintain();
                    scheduleScan();
                }, () => {
                    clearTimeout(S.scanTimer);
                    S.scanTimer = null;
                    dirtyBranches.clear();
                    needsFullScan = false;
                    panelObserver?.disconnect();
                    watchedParts.clear();
                });
            }
            hookEvents();
            if (hasDragon) installScenes();
            document.addEventListener('visibilitychange', () => {
                S.els.root.dataset.paused = String(document.hidden);
                resetMood();
                if (!document.hidden) {
                    S.els.loadArt?.();
                    applyRootPos();
                }
            });

            const ac = typeof AbortController === 'function' ? new AbortController() : null;
            if (ac) {
                try { window.__fdAbort = ac; } catch (e) { /* ignore */ }
            }
            const sigOpt = ac ? { signal: ac.signal } : undefined;
            const sigCapOpt = ac ? { capture: true, signal: ac.signal } : true;

            // Mobile keyboards often fire window and visualViewport events together.
            let viewportPending = false;
            const onViewport = () => {
                if (viewportPending) return;
                viewportPending = true;
                requestAnimationFrame(() => {
                    viewportPending = false;
                    if (!S.els.root.classList.contains("is-dragging")) applyRootPos();
                });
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
        if (S.els.root.contains(e.target) || e.target.closest?.('#fd-panel, #fd-qr, #fd-wand-item')) return;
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


            // visualViewport events handle later changes. Cancel startup work on suspension.
            if (!document.hidden) {
                const pending = new Set();
                function cancelStartup() {
                    for (const handle of pending) clearTimeout(handle);
                    pending.clear();
                    document.removeEventListener('visibilitychange',cancelStartup);
                    window.removeEventListener('pagehide',cancelStartup);
                }
                function once(fn, delay) {
                    const handle = setTimeout(() => {
                        pending.delete(handle);
                        if (!pending.size) cancelStartup();
                        if (!document.hidden) fn();
                    }, delay);
                    pending.add(handle);
                }
                document.addEventListener('visibilitychange',cancelStartup);
                window.addEventListener('pagehide',cancelStartup);
                if (hasDock) once(() => scanDeep(false),3000);
                once(onViewport,300);
                once(onViewport,1200);
            }
            console.log('[收纳盒] 已就绪 v' + VERSION);
        });
    }

    document.addEventListener('visibilitychange', () => { if (document.hidden) stopKick(); });
    window.addEventListener('blur', stopKick);
    window.addEventListener('pagehide', () => {
        stopKick();
        try { releaseAll(); } catch (e) { /* ignore */ }
    });

    /* ============================ 对外 API ============================ */

    function bindApiItem(it, def) {
        if (!def) return;
        it.open = typeof def.open === 'function' ? def.open : null;
        it.close = typeof def.close === 'function' ? def.close : null;
        it.isOpen = typeof def.isOpen === 'function' ? def.isOpen : null;
        if (!it.custom && def.label) it.label = def.label;
        if (!it.custom && def.icon) it.icon = def.icon;
        if (def.kind) it.kind = def.kind;
    }

    function rescan(force) { scanDeep(force !== false); }

    const shortcut = createShortcut({S, el, togglePanel, positionPanel, save});
    const registry = createRegistry({S, save, renderPanel, removeItem, adopt, adoptMany, scanDeep,
        applyEnabled, shortcut, setPicking, closePanel});
    const API = {
        version: VERSION,
        async showDragonSettings(host) {
            await API.ready;
            if (!hasDragon || host.hidden) return;
            const {mountDragonSettings} = await import('./dragon-settings.js?v=0.2.0-beta.12');
            if (!host.hidden) mountDragonSettings(host, {
                S, el, clamp, applyHidden, save, applyOpacity, applyRootPos, positionPanel,
                tuck, untuck, checkRow, resetMood, notices, showNotice, sliderRow,
                resetIdleTimer, promptEditor, dialogueEditor, voiceSettings
            });
        },
        async showSettings(host) {
            await API.ready;
            if (host.hidden) return;
            if (!S.ready) throw new Error('收纳盒尚未初始化');
            await API.layoutReady;
            const button = el('button',{type:'button',class:'menu_button'},'管理收纳盒');
            button.onclick = () => window.ButtonLayout.open();
            host.replaceChildren(button);
        },
        closeSettings() {
            if (S.picking) setPicking(false);
        },
        async expand() {
            await API.ready;
            if (!S.settings.enabled) registry.enable(true);

            openPanel();
        },
        register(def) {
            if (!hasDock || !def?.id || def.source || (def.kind && def.kind !== 'ball')) return false;
            const node = safeQuery(def.selector);
            if (typeof def.selector !== 'string' || !floatingHost(node)) return false;
            S.apiDefs.set(def.id, def);
            if (S.items.some((i) => i.id === def.id)) {
                bindApiItem(S.items.find((i) => i.id === def.id), def);
                renderPanel();
                return true;
            }
            const it = {
                id: def.id,
                label: def.label || '悬浮窗',
                icon: def.icon || '✦',
                kind: def.kind || 'ball',
                selector: def.selector || '',
                hostSelector: '',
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
                registry.enable(force);
            } else {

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
    API.layoutReady = hasDock ? API.ready.then(async () => {
        const {module,error} = await layoutModule;
        if (error) throw error;
        module.installLayout(registry);
        registry.syncBalls(S.discovered);
    }) : Promise.resolve();
    API.layoutReady.catch(error => console.error('[收纳盒] 排版组件启动失败', error));
})();
}
