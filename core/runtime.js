export const modules = [
    ['tavern-optimize-helper', '优化助手', '设置'],
    ['variable-quick-edit', '变量速改', '编辑', () => window.__VQE__.panel.open()],
    ['button-layout', '按钮排版台', '排版', () => window.ButtonLayout.open()],
    ['floating-dock', '收纳盒', '设置'],
    ['dragon', '小龙娘', '设置'],
    ['preset-stitcher', '预设缝合台', '缝合', () => window.__PST_STITCHER_V1__.open()],
    ['destiny-opening', '命定开局生成器', '开局', () => window.DestinyOpening.open()],
];

export function scheduleOpening(load) {
    const selector = 'iframe[id^="TH-message--"]';
    if (document.querySelector(selector)) return load();
    let started = false;
    function run() {
        if (started) return;
        started = true;
        observer.disconnect();
        load();
    }
    const observer = new MutationObserver(records => {
        for (const record of records) {
            for (const node of record.addedNodes) {
                if (node.nodeType === 1 && (node.matches(selector) || node.querySelector(selector))) return run();
            }
        }
    });
    observer.observe(document.querySelector('#chat') || document.body, { childList: true, subtree: true });
    if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 1500 });
    else setTimeout(run, 200);
}

// Only long-lived button observers share this stream. Chat-specific listeners
// (e.g. the opening iframe detector) must still see message updates.
export function createButtonObserver() {
    const listeners = new Set();
    const observer = new MutationObserver(records => {
        const changes = records.filter(({ target, addedNodes, removedNodes }) => {
            if (target.closest('#chat, #fd-root, #bl-panel, #weuor-toolbox')) return false;
            for (const nodes of [addedNodes, removedNodes]) {
                for (const node of nodes) {
                    if (node.nodeType === 1 && !node.matches('.bl-break, #fd-root, #bl-panel, #chat')) return true;
                }
            }
            return false;
        });
        if (!changes.length) return;
        for (const listener of listeners) {
            try { listener(changes); }
            catch (error) { console.error('[酒馆工具箱] 按钮监听失败', error); }
        }
    });
    return listener => {
        if (!listeners.size) observer.observe(document.body, { childList: true, subtree: true });
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
            if (!listeners.size) observer.disconnect();
        };
    };
}

