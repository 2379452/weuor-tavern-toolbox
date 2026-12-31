import { modules, scheduleOpening, createButtonObserver } from './core/runtime.js';
import { profiles } from './core/profiles.js';
import { mountCenter } from './core/center.js';

function start() {
    if (window.__weuorToolboxStarted) return;
    window.__weuorToolboxStarted = true;
    window.__weuorWatchButtons = createButtonObserver();
    const panel = document.createElement('div');
    panel.id = 'weuor-toolbox';
    panel.className = 'inline-drawer';
    panel.innerHTML = `
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>酒馆工具箱 · 0.2.0 Beta</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content">
            <div class="weuor-center"></div><div class="weuor-controls"></div>
            <small>开关刷新后生效，请勿同时启用对应独立插件或脚本。</small>
            <div id="weuor-helper" hidden></div>
        </div>`;
    const stats = document.createElement('details');
    stats.innerHTML = '<summary>性能统计（本次页面）</summary><div></div><button type="button" class="menu_button">刷新统计</button>';
    panel.querySelector('.inline-drawer-content').append(stats);
    const samples = new Map();
    window.__weuorStats = {
        record(label, start) {
            const row = samples.get(label) || { count: 0, total: 0 };
            row.count++;
            row.total += performance.now() - start;
            samples.set(label, row);
        },
    };
    const refresh = () => {
        stats.querySelector('div').replaceChildren(...Array.from(samples, ([label, row]) => {
            const line = document.createElement('div');
            line.textContent = label + ' · ' + row.count + ' 次 · 累计 ' + row.total.toFixed(1) + ' ms';
            return line;
        }));
    };
    stats.ontoggle = () => { if (stats.open) refresh(); };
    stats.querySelector('button').onclick = refresh;
    const content = panel.querySelector('.weuor-controls');
    const helperPanel = panel.querySelector('#weuor-helper');
    const config = profiles(modules.map(([id]) => id));
    const rows = new Map();
    let center;
    window.__weuorFeatures = {dock:config.enabled('floating-dock'), dragon:config.enabled('dragon')};
    for (const [id, name, action, open] of modules) {
        const dragon = id === 'dragon';
        const dock = dragon || id === 'floating-dock';
        const helper = dock ? document.createElement('div') : helperPanel;
        if (dock) {
            helper.id = dragon ? 'weuor-dragon' : 'weuor-dock';
            helper.hidden = true;
            helper.style.gridColumn = '1 / -1';
        }
        const key = config.key(id);
        const label = document.createElement('label');
        label.className = 'checkbox_label';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = localStorage.getItem(key) !== 'off';
        const enabled = input.checked;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'menu_button';
        button.setAttribute('aria-label', name + ' · ' + action);
        if (!open) {
            button.setAttribute('aria-controls', helper.id);
            button.setAttribute('aria-expanded', 'false');
            helper.textContent = '正在加载设置…';
        }
        let ready = false, failed = false;
        let showSettings;
        const update = () => {
            const pending = input.checked !== enabled;
            if (!open && pending && !helper.hidden) {
                helper.hidden = true;
                if (dock && !dragon) window.FloatingDock?.closeSettings?.();
                button.setAttribute('aria-expanded', 'false');
            }
            button.disabled = pending || !ready;
            button.textContent = pending ? '待刷新' : !enabled ? '未启用' : failed ? '失败' : !ready ? '加载中' :
                !open && !helper.hidden ? '收起' : action;
            center?.update();
        };
        input.onchange = () => {
            try { localStorage.setItem(key, input.checked ? 'on' : 'off'); }
            catch (error) {
                input.checked = !input.checked;
                center.report(name, '保存', error);
            }
            update();
        };
        button.onclick = async () => {
            if (!open) {
                helper.hidden = !helper.hidden;
                button.setAttribute('aria-expanded', String(!helper.hidden));
                update();
                if (dock) {
                    try {
                        if (helper.hidden) { if (!dragon) window.FloatingDock.closeSettings(); }
                        else if (dragon) await window.FloatingDock.showDragonSettings(helper);
                        else await window.FloatingDock.showSettings(helper);
                    } catch (error) {
                        console.error('[酒馆工具箱] 设置', name, error);
                        center.report(name, '设置', error);
                        helper.textContent = name + '设置加载失败，请收起后重试。';
                    }
                } else if (!helper.hidden) {
                    try { await showSettings(); }
                    catch (error) { center.report(name, '设置', error); }
                }
                return;
            }
            try { await open(); }
            catch (error) {
                console.error('[酒馆工具箱]', name, error);
                center.report(name, "打开", error);
                window.toastr?.error(name + '打开失败');
            }
        };
        update();
        rows.set(id, {input, enabled, helper, button, update});
        label.append(input, name);
        content.append(label, button);
        if (dock) content.append(helper);
        if (!input.checked) continue;

        const load = () => {
            if (id === 'button-layout' || id === 'tavern-optimize-helper') {
                const css = document.createElement('link');
                css.rel = 'stylesheet';
                css.href = new URL('./' + id + '/style.css', import.meta.url).href;
                document.head.append(css);
            }
            if (dock && window.__weuorFeatures.dragon) {
                window.__weuorDockArt = new URL('./floating-dock/dragon.webp?v=13', import.meta.url).href;
                window.__weuorDockLiftArt = new URL('./floating-dock/dragon-lift.webp?v=1', import.meta.url).href;
            }
            const startTime = performance.now();
            const path = dock ? './floating-dock/index.js' : id === 'preset-stitcher' ? './preset-stitcher/entry.js' : './' + id + '/index.js';
            import(dock || id === 'button-layout' ? path + '?v=0.2.0-beta.1' : path).then(async module => {
                if (dock) await window.FloatingDock.ready;
                window.__weuorStats.record(name + '入口加载', startTime);
                showSettings = module.showSettings;
                ready = true;
                update();
            }).catch(error => {
                failed = true;
                update();
                center.report(name, '加载', error);
                console.error('[酒馆工具箱]', name, error);
            });
        };
        if (id === 'destiny-opening') scheduleOpening(load);
        else if (dock || id === 'preset-stitcher') {
            if (window.requestIdleCallback) window.requestIdleCallback(load, { timeout: 2000 });
            else setTimeout(load, 300);
        } else load();
    }
    center = mountCenter(panel, config, rows);
    const mount = () => {
        const container = document.querySelector('#extensions_settings2, #extensions_settings, #extensions_settings_content');
        if (container) container.prepend(panel);
        return !!container;
    };
    if (!mount()) {
        const observer = new MutationObserver(() => { if (mount()) observer.disconnect(); });
        observer.observe(document.body, { childList: true, subtree: true });
        setTimeout(() => observer.disconnect(), 30000);
    }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
else start();
