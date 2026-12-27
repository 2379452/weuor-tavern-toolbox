/**
 * 变量速改 · 入口
 *
 * 只在「扩展菜单」（魔杖图标）里加一项，不往聊天界面塞悬浮按钮。
 */

import { VERSION } from './core.js';
import { VariableMonitor } from './monitor.js';

const INIT_FLAG = '__variable_quick_edit_initialized__';

if (!window[INIT_FLAG]) {
  window[INIT_FLAG] = true;
  boot();
}

function boot() {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
}

let styles;
function loadStyles() {
  return styles ??= new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('./style.css', import.meta.url).href;
    link.onload = () => resolve();
    link.onerror = () => {
      link.remove();
      styles = null;
      reject(new Error('变量速改样式加载失败'));
    };
    document.head.append(link);
  });
}

function init() {
  let unseen = 0;
  const monitor = new VariableMonitor({
    onChange(event) {
      if (event.reason === 'reset') unseen = 0;
      if (event.reason === 'entries') unseen = Math.min(999, unseen + (event.newCount || 0));
    },
  });
  monitor.start();

  // 首次打开前保留调试入口和未读数。连续点击只挂载一次。
  let loading;
  const api = { panel: { monitor, open }, version: VERSION };
  window.__VQE__ = api;
  injectMenu(api.panel);

  async function open() {
    try {
      loading ??= Promise.all([import('./ui.js'), loadStyles()]).then(([{ VariablePanel }]) => {
        const panel = new VariablePanel(monitor, unseen);
        panel.mount();
        api.panel = panel;
        return panel;
      });
      const panel = await loading;
      return panel.open();
    } catch (error) {
      loading = null;
      console.error('[变量速改] 面板加载失败', error);
      window.toastr?.error('变量速改面板加载失败，请重试');
    }
  }
}

function injectMenu(panel) {
  let item = null;

  const createItem = () => {
    item = document.createElement('div');
    item.id = 'vqe-menu-item';
    item.className = 'list-group-item flex-container flexGap5 interactable';
    item.tabIndex = 0;
    item.setAttribute('role', 'listitem');
    item.title = '酒馆助手变量快捷编辑';
    item.innerHTML =
      '<div class="fa-fw fa-solid fa-pen-to-square extensionsMenuExtensionButton"></div><span>变量速改</span>';

    const activate = () => panel.open();
    item.addEventListener('click', activate);
    item.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activate();
      }
    });
    return item;
  };

  // 菜单存在时只监听菜单和祖先的直接子节点，重建后重新绑定。
  let menu;
  const observer = new MutationObserver(syncMenu);
  function syncMenu() {
    if (menu?.isConnected && menu.contains(item)) return;
    observer.disconnect();
    menu = document.getElementById('extensionsMenu');
    if (!menu) {
      observer.observe(document.body, { childList: true, subtree: true });
      return;
    }
    item ??= createItem();
    if (!menu.contains(item)) menu.appendChild(item);
    for (let node = menu; node; node = node.parentElement) {
      observer.observe(node, { childList: true });
    }
  }
  syncMenu();
}
