export function mountCenter(panel, config, rows) {
    const host = panel.querySelector('.weuor-center');
    host.innerHTML = `
        <div class="wt-bar"><strong></strong><button type="button" data-api>台词 API</button></div>
        <div class="wt-changes" hidden><span></span><button type="button" data-undo>撤销更改</button></div>
        <details><summary>开关方案与备份</summary>
            <p>仅保存六项开关。角色方案手动应用，刷新后影响本站所有角色。不会导出密钥、聊天或模块内部配置。</p>
            <div class="wt-actions">
                <button type="button" data-save>保存到当前角色</button>
                <button type="button" data-apply>应用当前角色方案</button>
                <button type="button" data-export>导出开关</button>
                <button type="button" data-import>导入开关</button>
                <input hidden type="file" accept=".json,application/json">
            </div>
        </details>
        <div role="status"></div>`;
    const find = selector => host.querySelector(selector);
    const status = find('[role=status]');
    function report(name, stage, error) {
        console.error('[酒馆工具箱]', name, stage, error);
        status.textContent = name+' · '+stage+'失败，请重试。';
    }
    function update() {
        const list = [...rows.values()];
        const pending = list.filter(r => r.input.checked !== r.enabled).length;
        find('strong').textContent = list.filter(r => r.input.checked).length+' / '+list.length+' 项已选';
        find('.wt-changes').hidden = !pending;
        find('.wt-changes span').textContent = pending+' 项待刷新，请先保存工作';
        find('[data-api]').disabled = rows.get('dragon').button.disabled;
    }
    function apply(data) {
        config.apply(data);
        for (const [id,r] of rows) {
            r.input.checked = config.enabled(id);
            r.update();
        }
        update();
        status.textContent = '开关已保存';
    }
    function action(name, run) {
        find('[data-'+name+']').onclick = async () => {
            status.textContent = '';
            try { await run(); }
            catch (error) { status.textContent = error.message === '请先打开单人角色卡' ? error.message : '操作失败，请检查配置格式或浏览器存储。'; }
        };
    }
    action('undo', () => apply({...config.snapshot(),switches:Object.fromEntries([...rows].map(([id,r])=>[id,r.enabled]))}));
    action('save', () => {
        localStorage.setItem(config.cardKey(), JSON.stringify(config.snapshot()));
        status.textContent = '已保存当前角色的开关方案';
    });
    action('apply', () => {
        const saved = localStorage.getItem(config.cardKey());
        if (!saved) { status.textContent = '当前角色尚未保存方案'; return; }
        apply(JSON.parse(saved));
    });
    action('export', () => {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([JSON.stringify(config.snapshot(),null,2)],{type:'application/json'}));
        link.download = 'weuor-switches.json';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    });
    const file = find('input');
    action('import', () => file.click());
    file.onchange = async () => {
        const item = file.files[0];
        file.value = '';
        if (!item) return;
        try {
            if (item.size > 16384) throw Error();
            apply(JSON.parse(await item.text()));
        } catch { status.textContent = '导入失败，请使用工具箱导出的开关文件。'; }
    };
    action('api', async () => {
        const {helper,button} = rows.get('dragon');
        if (helper.hidden) await button.onclick();
        const api = helper.querySelector('[data-voice-settings]');
        if (!api) throw Error();
        api.open = true;
        api.scrollIntoView({block:'nearest'});
    });
    update();
    return {report, update};
}
