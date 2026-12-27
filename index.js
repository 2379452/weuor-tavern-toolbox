const modules = [
    ['tavern-optimize-helper', '优化助手'],
    ['variable-quick-edit', '变量速改'],
    ['button-layout', '按钮排版台'],
    ['destiny-opening', '命定开局生成器'],
];

function start() {
    const panel = document.createElement('details');
    panel.innerHTML = '<summary>酒馆工具箱</summary><p>模块开关保存在当前浏览器，刷新后生效。请先停用对应独立插件。</p>';
    for (const [id, name] of modules) {
        const key = 'weuor-tavern-toolbox:' + id;
        const label = document.createElement('label');
        label.className = 'checkbox_label';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = localStorage.getItem(key) !== 'off';
        input.onchange = () => localStorage.setItem(key, input.checked ? 'on' : 'off');
        label.append(input, name);
        panel.append(label);
        if (!input.checked) continue;

        const load = () => {
            const css = document.createElement('link');
            css.rel = 'stylesheet';
            css.href = new URL('./' + id + '/style.css', import.meta.url).href;
            document.head.append(css);
            import('./' + id + '/index.js').catch(error => {
                label.append('（加载失败）');
                console.error('[酒馆工具箱]', name, error);
            });
        };
        if (id !== 'destiny-opening') load();
        else if (window.requestIdleCallback) window.requestIdleCallback(load, { timeout: 1500 });
        else setTimeout(load, 200);
    }
    document.querySelector('#extensions_settings2, #extensions_settings')?.prepend(panel);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
else start();
