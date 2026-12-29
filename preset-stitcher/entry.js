// Lightweight entry points. The editor takes over all surfaces on first open.
const host = window;
const doc = document;
const PST_ENTRY_KEY = 'pst:v1:entry';
const PST_BUTTON_NAME = '预设缝合台';
const state = { ui: { entryFloat:false, entryQuickReply:true, entryMenu:false, floatSide:'right' } };
let menuEntry, menuRetryTimer, shell, retry, pending;
const key = '__PST_STITCHER_V1__';

export function open() {
  if (host[key] && host[key] !== entry) return host[key].open();
  if (pending) return pending;
  const start = performance.now();
  pending = import('./index.js').then(() => {
    if (!host[key] || host[key] === entry) throw Error('缝合台初始化失败');
    clearTimeout(retry);
    clearTimeout(menuRetryTimer);
    quickButton?.remove();
    menuEntry?.remove();
    shell?.remove();
    host.__weuorStats?.record('缝合台编辑器加载', start);
    return host[key].open();
  }).finally(() => { pending = null; });
  return pending;
}
function toggleOpen() {
  open().catch(error => {
    console.error('[预设缝合台]', error);
    host.toastr?.error('预设缝合台加载失败，请刷新重试');
  });
}
const entry = { lazyEntry: true, open, toggle: open };
function loadEntryPrefs() {
  try {
    const raw = JSON.parse(host.localStorage.getItem(PST_ENTRY_KEY) || 'null');
    if (!raw) return;
    if (raw.entries && typeof raw.entries === 'object') {
      if (typeof raw.entries.float === 'boolean') state.ui.entryFloat = raw.entries.float;
      if (typeof raw.entries.quick === 'boolean') state.ui.entryQuickReply = raw.entries.quick;
      if (typeof raw.entries.menu === 'boolean') state.ui.entryMenu = raw.entries.menu;
    } else if (['float', 'drawer', 'menu'].includes(raw.mode)) {
      // 兼容 v1.2.x 的单选入口设置
      state.ui.entryFloat = raw.mode === 'float';
      state.ui.entryQuickReply = raw.mode === 'drawer';
      state.ui.entryMenu = raw.mode === 'menu';
    }
    if (['left', 'right'].includes(raw.side)) state.ui.floatSide = raw.side;
    if (!state.ui.entryFloat && !state.ui.entryQuickReply && !state.ui.entryMenu) {
      state.ui.entryQuickReply = true;
    }
  } catch (e) {
    /* 使用默认值 */
  }
}


function entryPoints() {
  return {
    float: Boolean(state.ui.entryFloat),
    quick: Boolean(state.ui.entryQuickReply),
    menu: Boolean(state.ui.entryMenu),
  };
}

function normalizeEntryPoints(points) {
  const next = {
    float: Boolean(points?.float),
    quick: Boolean(points?.quick),
    menu: Boolean(points?.menu),
  };
  if (!next.float && !next.quick && !next.menu) next.quick = true;
  return next;
}

let quickButton;
function setQuickButtonVisible(visible) {
  if (!visible) {
    quickButton?.remove();
    quickButton = null;
    return;
  }
  const bar = doc.querySelector('#qr--bar, .qr--buttons') || doc.querySelector('#send_form');
  if (!bar) return;
  if (!quickButton) {
    quickButton = doc.createElement('button');
    quickButton.type = 'button';
    quickButton.className = 'menu_button qr--button';
    quickButton.textContent = PST_BUTTON_NAME;
    quickButton.addEventListener('click', toggleOpen);
  }
  if (quickButton.parentNode !== bar) bar.prepend(quickButton);
}

function applyEntryPoints() {
  const points = normalizeEntryPoints(entryPoints());
  state.ui.entryFloat = points.float;
  state.ui.entryQuickReply = points.quick;
  state.ui.entryMenu = points.menu;
  if (shell) {
    shell.classList.toggle('pst-entry-float', points.float);
    shell.dataset.floatSide = state.ui.floatSide || 'right';
  }
  if (!points.menu) removeMenuEntry();
  const menuOk = points.menu ? ensureMenuEntry() : false;
  // 拓展菜单失败时自动保留快捷按钮，避免没有入口
  setQuickButtonVisible(points.quick || (points.menu && !menuOk));
  updateEntrySurfaces();
}


function updateEntrySurfaces() {
  const points = entryPoints();
  if (!points.menu) {
    removeMenuEntry();
  }
  const menuOk = points.menu ? ensureMenuEntry() : false;
  setQuickButtonVisible(points.quick || (points.menu && !menuOk));
}

function ensureMenuEntry() {
  if (menuEntry && menuEntry.isConnected) return true;
  const menu = doc.querySelector('#extensionsMenu');
  if (!menu) {
    if (!menuRetryTimer) {
      menuRetryTimer = setTimeout(() => {
        menuRetryTimer = null;
        updateEntrySurfaces();
        if (state.ui.entryMenu && !menuEntry) setQuickButtonVisible(true);
      }, 1500);
    }
    return false;
  }
  const stale = doc.getElementById('pst-ext-menu-item');
  if (stale) stale.remove();

  const item = doc.createElement('a');
  item.id = 'pst-ext-menu-item';
  item.className = 'list-group-item';
  item.href = 'javascript:void(0)';
  item.style.cssText = 'display:flex;align-items:center;gap:8px;cursor:pointer;';
  item.innerHTML = '<span style="font-size:15px;line-height:1;">✂</span><span>预设缝合台</span>';
  item.addEventListener('click', ev => {
    ev.preventDefault();
    ev.stopPropagation();
    closeExtensionMenu();
    toggleOpen();
  });
  menu.append(item);
  menuEntry = item;
  return true;
}

function closeExtensionMenu() {
  try {
    const button = doc.querySelector('#extensionsMenuButton');
    if (button) button.click();
  } catch (e) {
    /* noop */
  }
  const menu = doc.querySelector('#extensionsMenu');
  if (menu) {
    menu.classList.remove('open', 'show');
    menu.style.display = 'none';
  }
}

function removeMenuEntry() {
  if (menuRetryTimer) {
    clearTimeout(menuRetryTimer);
    menuRetryTimer = null;
  }
  if (menuEntry) {
    menuEntry.remove();
    menuEntry = null;
  }
  const stale = doc.getElementById('pst-ext-menu-item');
  if (stale) stale.remove();
}



if (!host[key]) {
  loadEntryPrefs();
  if (state.ui.entryFloat) {
    shell = doc.createElement('div');
    shell.className = 'pst-shell';
    shell.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147482990';
    shell.innerHTML = `<style>.pst-launcher {
  position: fixed;
  right: 16px;
  bottom: 148px;
  display: none;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 12px 0 10px;
  border-radius: 999px;
  border: 1px solid rgba(127, 157, 255, 0.28);
  background: linear-gradient(180deg, #1b2438, #121826);
  color: #dfe6ff;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  letter-spacing: 0.02em;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.pst-shell.pst-entry-float:not(.is-open) .pst-launcher {
  display: inline-flex;
}

.pst-shell[data-float-side='left'] .pst-launcher {
  left: 16px;
  right: auto;
}

.pst-launcher:hover {
  transform: translateY(-1px);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.5);
}

.pst-launcher-icon {
  font-size: 15px;
}

.pst-launcher-text {
  font-size: 12px;
}


.pst-shell .pst-launcher {pointer-events:auto;cursor:pointer}
@media(max-width:700px){.pst-shell .pst-launcher{right:12px;bottom:calc(128px + env(safe-area-inset-bottom,0px))}}</style>
<button type="button" class="pst-launcher" title="打开预设缝合台">✂ 缝合台</button>`;
    shell.querySelector('button').onclick = toggleOpen;
    doc.body.append(shell);
  }
  applyEntryPoints();
  retry = setTimeout(applyEntryPoints, 1500);
  host[key] = entry;
}
