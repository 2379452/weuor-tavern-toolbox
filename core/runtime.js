export const modules = [
    ['tavern-optimize-helper', '优化助手', '设置'],
    ['variable-quick-edit', '变量速改', '编辑', () => window.__VQE__.panel.open()],
    ['floating-dock', '收纳盒', '管理', () => window.ButtonLayout.open('drawer')],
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
            if (target.closest('#chat, #fd-root, #fd-panel, #bl-panel, #weuor-toolbox')) return false;
            for (const nodes of [addedNodes, removedNodes]) {
                for (const node of nodes) {
                    if (node.nodeType === 1 && !node.matches('.bl-break, #fd-root, #fd-panel, #bl-panel, #chat')) return true;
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
    const restart = () => {
        if (listeners.size && !document.hidden)
            observer.observe(document.body, { childList:true, subtree:true });
    };
    document.addEventListener('visibilitychange', () => document.hidden ? observer.disconnect() : restart());
    window.addEventListener('pagehide', () => observer.disconnect());
    window.addEventListener('pageshow', restart);
    return listener => {
        listeners.add(listener);
        if (listeners.size === 1) restart();
        return () => {
            listeners.delete(listener);
            if (!listeners.size) observer.disconnect();
        };
    };
}

