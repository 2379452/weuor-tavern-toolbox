export function mountCenter(panel, config, rows) {
    const host = panel.querySelector('.weuor-center');
    host.innerHTML = `
        <strong></strong>
        <div class="wt-changes" hidden><span></span><button type="button" data-undo>撤销更改</button></div>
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
    }
    find('[data-undo]').onclick = () => {
        const switches = Object.fromEntries([...rows].map(([id,row]) => [id,row.enabled]));
        try {
            config.apply({...config.snapshot(), switches});
            for (const row of rows.values()) {
                if (row.input.checked === row.enabled) continue;
                row.input.checked = row.enabled;
                row.update();
            }
            status.textContent = '已恢复本页启动时的开关';
        } catch (error) {
            report('模块开关', '撤销', error);
        }
    };
    update();
    return {report, update};
}
