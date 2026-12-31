import { ownKey } from '../floating-dock/shortcut.js';
// Layout editor and compatibility API. The dock owns discovery and the mixed drawer.
export function installLayout(dock) {
  if (window.ButtonLayout?.integrated) return;

  const EXT_ID = 'button-layout';
  const VERSION = '0.2.0-beta.4';
  const LS_KEY = 'button-layout:config';
  const MENU_ENTRY_ID = 'bl-ext-menu-item';
  const layoutKey = 'weuor-tavern-toolbox:button-layout';
  const HIDDEN_CLS = 'bl-hidden';
  const BALL_HIDDEN_CLS = 'bl-ball-hidden';
  const QR_HOVER_CLASS = 'bl-qr-hover-show';
  const QR_HEIGHT_AUTO_CLASS = 'bl-qr-height-auto';

  const log = (...args) => console.debug('[按钮排版台]', ...args);
  const warn = (...args) => console.warn('[按钮排版台]', ...args);

  /* ============================== 排版容器 ============================== */

  const TARGETS = {
    qr: {
      id: 'qr',
      label: '快捷回复栏',
      layout: true,
      hint: '输入框上方那排快捷回复按钮（含酒馆助手脚本按钮）；勾掉哪个就收纳哪个',
      root: () => document.querySelector('#qr--bar'),
      items(root) {
        return Array.from(root.querySelectorAll('.qr--button'));
      },
    },
    menu: {
      id: 'menu',
      label: '魔杖菜单',
      layout: false,
      hint: '魔杖菜单保持原生的一列，只做「保留 / 收纳」',
      root: () => document.querySelector('#extensionsMenu'),
      items(root) {
        const out = [];
        for (const child of Array.from(root.children)) {
          if (child.classList.contains('bl-row')) {
            out.push(...Array.from(child.children));
            continue;
          }
          if (child.id === MENU_ENTRY_ID) continue;
          if (child.classList.contains('extension_container')) {
            out.push(...Array.from(child.children));
            continue;
          }
          out.push(child);
        }
        return out;
      },
    },
  };

  const TABS = [
    { id: 'qr', label: '快捷回复' },
    { id: 'menu', label: '魔杖菜单' },
    { id: 'drawer', label: '我的抽屉' },
  ];

  /* ============================== 指纹 ============================== */

  function textOf(el) {
    return (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  }

  function keyOf(el) {
    if (!el || el.nodeType !== 1) return '';
    if (el.id) return 'id:' + el.id;
    const i18n = el.getAttribute('data-i18n');
    if (i18n) return 'i18n:' + i18n;
    const text = textOf(el);
    if (text) return 'text:' + text;
    const title = el.getAttribute('title');
    if (title) return 'title:' + title;
    const cls = String(el.className || '')
      .split(/\s+/)
      .filter((name) => name && name !== HIDDEN_CLS)
      .slice(0, 2)
      .join('.');
    return 'class:' + cls;
  }

  function labelOf(key) {
    const idx = key.indexOf(':');
    return idx >= 0 ? key.slice(idx + 1) : key;
  }

  /* ============================== 配置 ============================== */

  function defaults() {
    return {
      version: VERSION,
      enabled: true,
      containers: {
        qr: { rows: [], hidden: [] },
        menu: { rows: [], hidden: [] },
      },
      balls: { hidden: [] },
      qrHoverShow: false,
      qrHeightEnabled: false,
      qrHeight: 30,
      qrHeightAuto: false,
      panel: { tab: 'qr' },
    };
  }

  function getCtx() {
    try {
      return window.SillyTavern?.getContext?.() ?? null;
    } catch {
      return null;
    }
  }

  function store() {
    const ctx = getCtx();
    if (ctx?.extensionSettings) return ctx.extensionSettings;
    if (ctx?.extension_settings) return ctx.extension_settings;
    if (window.extension_settings) return window.extension_settings;
    window.__BL_LOCAL__ = window.__BL_LOCAL__ || {};
    return window.__BL_LOCAL__;
  }

  function sanitizeRows(raw) {
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(Array.isArray)
      .map((row) => row.filter((key) => typeof key === 'string' && key).map(String))
      .filter((row) => row.length);
  }

  function stringList(raw) {
    return Array.isArray(raw) ? raw.filter((k) => typeof k === 'string' && k).map(String) : [];
  }

  function qrHeightValue(value) {
    if (value === null || value === undefined || value === '') return 30;
    const number = Number(value);
    if (!Number.isFinite(number)) return 30;
    return Math.min(60, Math.max(20, Math.round(number)));
  }

  function loadCfg() {
    const base = defaults();
    let saved = null;
    // 本地存档优先：extension_settings 不一定有人帮我们触发保存，
    // 但 localStorage 一定能活过刷新（这正是「每次打开都要重收一遍」的根因）。
    try {
      saved = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
    } catch {
      saved = null;
    }
    if (!saved) {
      try {
        saved = store()[EXT_ID] ?? null;
      } catch {
        saved = null;
      }
    }
    if (saved && typeof saved === 'object') {
      base.enabled = saved.enabled !== false;
      for (const id of Object.keys(base.containers)) {
        const src = saved.containers?.[id];
        if (!src) continue;
        base.containers[id].rows = sanitizeRows(src.rows);
        base.containers[id].hidden = stringList(src.hidden).filter(k => !ownKey(k));
      }
      if (saved.balls) base.balls.hidden = stringList(saved.balls.hidden).filter(k => !ownKey(k));
      base.qrHoverShow = saved.qrHoverShow === true;
      base.qrHeightEnabled = saved.qrHeightEnabled === true;
      base.qrHeight = qrHeightValue(saved.qrHeight);
      base.qrHeightAuto = saved.qrHeightAuto === true;
      if (base.qrHeightAuto) base.qrHeightEnabled = false;
      if (saved.panel?.tab === 'menu' || saved.panel?.tab === 'qr' || saved.panel?.tab === 'balls' || saved.panel?.tab === 'drawer') {
        base.panel.tab = saved.panel.tab === 'balls' ? 'drawer' : saved.panel.tab;
      }
    }
    // 魔杖菜单不参与分行：历史规则直接丢掉
    for (const target of Object.values(TARGETS)) {
      if (!target.layout) base.containers[target.id].rows = [];
    }
    store()[EXT_ID] = base;
    return base;
  }

  let stSave = null;

  /** 酒馆的设置保存函数藏在模块里，用动态 import 拿一次；拿不到就只靠本地存档 */
  function resolveStSave() {
    if (stSave) return;
    import('/scripts/extensions.js')
      .then((mod) => {
        if (typeof mod?.saveSettingsDebounced === 'function') stSave = mod.saveSettingsDebounced;
      })
      .catch(() => {
        /* 标准酒馆以外（比如测试页）拿不到，忽略 */
      });
  }

  function save() {
    store()[EXT_ID] = cfg;
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(cfg));
    } catch (err) {
      warn('写本地存档失败：', err);
    }
    try {
      if (typeof stSave === 'function') {
        stSave();
        return;
      }
      const ctx = getCtx();
      if (typeof ctx?.saveSettingsDebounced === 'function') ctx.saveSettingsDebounced();
      else if (typeof window.saveSettingsDebounced === 'function') window.saveSettingsDebounced();
      else if (typeof ctx?.saveSettings === 'function') ctx.saveSettings();
    } catch (err) {
      warn('写酒馆设置失败：', err);
    }
  }

  /* ============================== 状态 ============================== */

  let cfg = null;
  let panel = null;
  let backdrop = null;
  let listEl = null;
  let activeTab = 'qr';
  let applying = false;
  let scheduled = false;
  let ballCache = [];
  const ballEls = new Map(); // key -> 最近一次见到的元素（藏起来之后就扫不到了，得靠它记住）

  /* ============================== 收集 / 规划 ============================== */

  function collect(target) {
    const root = target.root();
    if (!root) return null;
    const seen = new Set();
    const items = [];
    for (const el of target.items(root)) {
      if (!(el instanceof HTMLElement) || seen.has(el) || el.id === "fd-wand-item" || el.id === MENU_ENTRY_ID) continue;
      seen.add(el);
      items.push(el);
    }
    return { root, items };
  }

  function buildRows(items, conf) {
    const queues = new Map();
    for (const el of items) {
      const key = keyOf(el);
      if (!queues.has(key)) queues.set(key, []);
      queues.get(key).push(el);
    }
    const rows = [];
    const taken = new Set();
    for (const row of conf.rows) {
      const out = [];
      for (const key of row) {
        const queue = queues.get(key);
        const el = queue && queue.length ? queue.shift() : null;
        if (el && !taken.has(el)) {
          out.push(el);
          taken.add(el);
        }
      }
      if (out.length) rows.push(out);
    }
    const rest = items.filter((el) => !taken.has(el));
    return { rows, rest };
  }

  /* ============================== 渲染 ============================== */

  function resolve(source, key) {
    if (!Object.hasOwn(TARGETS,source)) return null;
    const target = TARGETS[source];
    if (!target || ownKey(key)) return null;
    const matches = (collect(target)?.items || []).filter(el => keyOf(el) === key);
    return matches.length === 1 ? matches[0] : null;
  }

  function setPlacement(source, key, mode) {
    if (!Object.hasOwn(TARGETS,source) || ownKey(key)) return false;
    const conf = cfg.containers[source];
    const old = dock.matching(source,key);
    if (mode === 'drawer') {
      const node = resolve(source,key);
      if (!node || !dock.enabled) return false;
      if (!old && !dock.place(source,key,textOf(node) || labelOf(key))) return false;
    } else if (mode === 'original' || mode === 'hidden') {
      if (old) dock.removeItem(old);
    } else return false;
    conf.hidden = conf.hidden.filter(k => k !== key);
    if (mode === 'hidden') conf.hidden.push(key);
    commit();
    return true;
  }

  function placement(source, key) {
    if (ownKey(key)) return h('span','bl-check','抽屉入口');
    const select = h('select','bl-placement');
    select.setAttribute('aria-label', labelOf(key)+' 显示位置');
    const current = dock.matching(source,key) ? 'drawer' :
      cfg.containers[source].hidden.includes(key) ? 'hidden' : 'original';
    for (const [value,label] of [['original','原位显示'],['drawer','移入抽屉'],['hidden','仅隐藏']]) {
      const option = h('option','',value === 'drawer' && current === value ? '抽屉中' : label);
      option.value = value;
      option.disabled = value === 'drawer' && (!dock.enabled || !uniqueKeys.has(key));
      select.append(option);
    }
    select.value = current;
    select.addEventListener('change', () => {
      if (!setPlacement(source,key,select.value)) {
        select.value = current;
        toast('请启用抽屉，并检查按钮是否存在或重名');
      }
    });
    return select;
  }

  let uniqueKeys = new Set();
  function counts(items) {
    const result = new Map();
    for (const el of items) {
      const key = keyOf(el);
      result.set(key, (result.get(key) || 0) + 1);
    }
    return result;
  }

  function applyQrOrder(root, items, conf) {
    const oldBreaks = Array.from(root.querySelectorAll(':scope > .bl-break'));

    if (!conf.rows.length) {
      // 只在确实有排布痕迹时才动 DOM，避免无意义的 childList 变化
      for (const el of oldBreaks) el.remove();
      root.classList.remove('bl-qr-layout');
      for (const el of items) el.style.removeProperty('order');
      return;
    }

    const { rows, rest } = buildRows(items, conf);
    if (rest.length) rows.push(rest);
    root.classList.add('bl-qr-layout');

    // 只改 flex order + 断行占位，绝不把按钮搬出它自己的容器：
    // 酒馆助手按"清空自己的子容器"来销毁按钮，节点被搬走就会变成关不掉的幽灵按钮。
    // 断行占位要复用它已有的节点，只增删差额：以前每次先全删再重加，
    // MutationObserver 会因此反复收到 childList 变化，导致每帧 applyAll + renderPanel，
    // 面板里的勾选框每帧都被替换，鼠标按下和抬起落在不同节点上，点击就全没反应了。
    let seq = 0;
    let breakIdx = 0;
    rows.forEach((row, r) => {
      for (const el of row) {
        const order = String(seq++);
        if (el.style.order !== order) el.style.order = order;
      }
      if (r === rows.length - 1) return;
      let br = oldBreaks[breakIdx++];
      if (!br) {
        br = document.createElement('div');
        br.className = 'bl-break';
        root.append(br);
      }
      const order = String(seq++);
      if (br.style.order !== order) br.style.order = order;
    });
    for (let i = breakIdx; i < oldBreaks.length; i++) oldBreaks[i].remove();
  }

  function applyTarget(target) {
    const got = collect(target);
    if (!got) return;
    const { root, items } = got;
    const conf = cfg.containers[target.id];
    const hidden = new Set(cfg.enabled ? conf.hidden : []);
    const moved = new Set(dock.enabled ? dock.items.filter(i => i.source === target.id).map(i => i.key) : []);
    const frequency = moved.size ? counts(items) : null;
    for (const el of items) {
      const key = keyOf(el);
      el.classList.toggle(HIDDEN_CLS, !ownKey(key) &&
        (hidden.has(key) || (moved.has(key) && frequency.get(key) === 1)));
    }
    if (target.id === 'qr') applyQrOrder(root, items, cfg.enabled ? conf : {rows:[]});
  }

  /* ============================== 悬浮球 ============================== */

  function ballKey(el) {
    if (el.id) return 'id:' + el.id;
    const title = el.getAttribute('title') || el.getAttribute('aria-label');
    const text = textOf(el);
    const tag = el.tagName.toLowerCase();
    const cls = String(el.className || '')
      .split(/\s+/)
      .filter(c => c && c !== BALL_HIDDEN_CLS && c !== 'fd-adopted')
      .slice(0, 3)
      .join('.');
    return 'ball:' + tag + (cls ? '.' + cls : '') + (title ? '|' + title : '') + (text ? '|' + text : '');
  }

  function ballLabel(el) {
    const title = el.getAttribute('title') || el.getAttribute('aria-label');
    const text = textOf(el);
    if (text && text.length <= 16) return text;
    if (title) return title;
    if (el.id) return '#' + el.id;
    const cls = String(el.className || '').split(/\s+/).filter(Boolean).slice(0, 2).join('.');
    return cls ? '.' + cls : el.tagName.toLowerCase();
  }

  function syncBalls(candidates) {
    ballCache = candidates.map(d => ({key:ballKey(d.host), label:d.label || ballLabel(d.host),
      el:d.host, candidate:d}));
    applyBalls();
  }

  function scanBalls() {
    const adopted = new Set(dock.items.map(item => item.selector));
    return ballCache.filter(b => b.el.isConnected && !adopted.has(b.candidate.selector));
  }

  function applyBalls() {
    const hidden = new Set(cfg.enabled ? cfg.balls.hidden.filter(k => !ownKey(k)) : []);
    // No saved rules to replay: the panel and explicit scan still discover on demand.
    if (hidden.size === 0) {
      for (const el of ballEls.values()) {
        if (el.isConnected) el.classList.remove(BALL_HIDDEN_CLS);
      }
      ballEls.clear();
      return;
    }
    const list = scanBalls();
    for (const ball of list) if (hidden.has(ball.key)) ballEls.set(ball.key, ball.el);
    for (const ball of list) ball.el.classList.toggle(BALL_HIDDEN_CLS, hidden.has(ball.key));

    // 已经被藏起来的元素会被 isFloating 跳过，只能靠记住的元素把它放回来
    for (const [key, el] of Array.from(ballEls)) {
      if (!el.isConnected) {
        ballEls.delete(key);
        continue;
      }
      if (hidden.has(key)) el.classList.add(BALL_HIDDEN_CLS);
      else { el.classList.remove(BALL_HIDDEN_CLS); ballEls.delete(key); }
    }
    return { total: new Set([...list.map((b) => b.key), ...cfg.balls.hidden]).size, hidden: cfg.balls.hidden.length };
  }

  function listBalls() {
    const scan = scanBalls();
    const seen = new Set(scan.map((b) => b.key));
    const list = scan.map((b) => ({ ...b, hidden: cfg.balls.hidden.includes(b.key), ghost: false }));
    for (const key of cfg.balls.hidden) {
      if (seen.has(key)) continue;
      const el = ballEls.get(key);
      const alive = Boolean(el && el.isConnected);
      list.push({
        key,
        el: alive ? el : null,
        label: alive ? ballLabel(el) : labelOf(key).replace(/^ball:/, ''),
        hidden: true,
        ghost: !alive,
      });
    }
    return list;
  }

  function toggleBall(key) {
    const i = cfg.balls.hidden.indexOf(key);
    if (i >= 0) cfg.balls.hidden.splice(i, 1);
    else cfg.balls.hidden.push(key);
    save();
    applyAll();
    renderPanel();
  }

  function hideAllBalls() {
    for (const ball of scanBalls()) {
      if (!cfg.balls.hidden.includes(ball.key)) cfg.balls.hidden.push(ball.key);
    }
    save();
    applyAll();
    renderPanel();
    toast('已隐藏 ' + cfg.balls.hidden.length + ' 个悬浮球');
  }

  function restoreAllBalls() {
    cfg.balls.hidden = [];
    save();
    applyAll();
    renderPanel();
    toast('已全部放回');
  }

  /* ============================== 应用 ============================== */

  function applyQrHoverShow() {
    const body = document.body;
    if (!body) return;
    const on = !!(cfg && cfg.enabled && cfg.qrHoverShow);
    body.classList.toggle(QR_HOVER_CLASS, on);
    body.classList.toggle(QR_HEIGHT_AUTO_CLASS, !!(on && cfg.qrHeightAuto));
    if (on && cfg.qrHeightEnabled) {
      body.style.setProperty('--bl-qr-height', `${qrHeightValue(cfg.qrHeight)}px`);
    } else {
      body.style.removeProperty('--bl-qr-height');
    }
  }

  function applyAll(areas = null) {
    if (!cfg) return;
    applyQrHoverShow();
    if (applying) return;
    const started = performance.now();
    applying = true;
    try {
      for (const target of Object.values(TARGETS)) {
        if (!areas || areas.has(target.id)) applyTarget(target);
      }
      if (!areas) applyBalls();
    } catch (err) {
      warn('排版失败：', err);
    } finally {
      applying = false;
      window.__weuorStats?.record("按钮排版", started);
    }
  }

  const dirtyAreas = new Set();
  function schedule(area) {
    dirtyAreas.add(area);
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      const areas = new Set(dirtyAreas);
      dirtyAreas.clear();
      if (areas.has('menu')) ensureMenuEntry();
      applyAll(areas.has('all') ? null : areas);
      if (panel && !panel.hidden && (areas.has('all') || areas.has(activeTab))) renderPanel();
    });
  }

  /* ============================== 编辑 ============================== */

  function baselineRows(id, got = collect(TARGETS[id])) {
    if (!got) return [];
    const groups = new Map();
    for (const el of got.items) {
      const host = id === 'qr' ? el.closest('.qr--buttons') || el.parentElement : el.parentElement;
      if (!groups.has(host)) groups.set(host, []);
      groups.get(host).push(keyOf(el));
    }
    return Array.from(groups.values()).filter((row) => row.length);
  }

  function ensureRows(id) {
    const conf = cfg.containers[id];
    if (TARGETS[id].layout && !conf.rows.length) conf.rows = baselineRows(id);
    return conf.rows;
  }

  function rescanQr() {
    const got = collect(TARGETS.qr);
    const conf = cfg.containers.qr;
    const items = got?.items || [];
    // 与实际排版共用逐个匹配的队列，同名按钮只补超出历史数量的部分。
    const { rest } = buildRows(items, conf);
    if (!conf.rows.length) conf.rows = baselineRows('qr', got);
    else if (rest.length) conf.rows.push(rest.map(keyOf));
    const missing = conf.rows.flat().length - items.length;
    commit();
    toast('扫描到 ' + items.length + ' 个按钮 · 新增 ' + rest.length + ' 个 · 未找到 ' + missing + ' 个');
  }

  function itemIndex(id) {
    const got = collect(TARGETS[id]);
    const map = new Map();
    for (const el of got?.items || []) {
      const key = keyOf(el);
      if (!map.has(key)) map.set(key, { text: textOf(el) || labelOf(key), count: 0 });
      map.get(key).count += 1;
    }
    return map;
  }

  function commit() {
    save();
    applyAll();
    renderPanel();
  }

  function moveItem(r, c, dir) {
    const rows = cfg.containers[activeTab].rows;
    const row = rows[r];
    if (!row || row[c] === undefined) return;
    if (dir < 0) {
      if (c > 0) [row[c - 1], row[c]] = [row[c], row[c - 1]];
      else if (r > 0) {
        const prev = rows[r - 1];
        prev.push(row.shift());
        if (!row.length) rows.splice(r, 1);
      }
    } else if (c < row.length - 1) {
      [row[c + 1], row[c]] = [row[c], row[c + 1]];
    } else if (r < rows.length - 1) {
      const next = rows[r + 1];
      next.unshift(row.pop());
      if (!row.length) rows.splice(r, 1);
    }
    commit();
  }

  function toggleBreak(r, c) {
    const rows = cfg.containers[activeTab].rows;
    const row = rows[r];
    if (!row) return;
    if (c >= row.length - 1) {
      if (r >= rows.length - 1) return;
      rows[r] = row.concat(rows[r + 1]);
      rows.splice(r + 1, 1);
    } else {
      rows.splice(r + 1, 0, row.splice(c + 1));
    }
    commit();
  }

  function dropKey(key, r, c) {
    const conf = cfg.containers[activeTab];
    conf.rows[r].splice(c, 1);
    if (!conf.rows[r].length) conf.rows.splice(r, 1);
    if (!conf.rows.some(row => row.includes(key))) {
      conf.hidden = conf.hidden.filter((k) => k !== key);
    }
    commit();
  }

  function mergeAll() {
    if (!TARGETS[activeTab]?.layout) return;
    const got = collect(TARGETS[activeTab]);
    const keys = (got?.items || []).map(keyOf);
    cfg.containers[activeTab].rows = keys.length ? [keys] : [];
    commit();
  }

  function resetCurrent() {
    cfg.containers[activeTab].rows = [];
    cfg.containers[activeTab].hidden = [];
    commit();
    toast('已还原「' + TARGETS[activeTab].label + '」');
  }

  /* ============================== 面板 ============================== */

  function h(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function toast(message) {
    const el = h('div', 'bl-toast', message);
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('is-out'), 1600);
    setTimeout(() => el.remove(), 2200);
  }

  function closeExtensionMenu() {
    const menu = document.querySelector('#extensionsMenu');
    if (!menu) return;
    // popup-menu.js 判断开/关的唯一依据就是 menu.style.display 是不是 'none'，
    // 所以关菜单只要写成 'none' 就够了——这正好等于它自己的"已关闭"状态，
    // 下次点魔法棒它会读到 none、判定为"要打开"，照常展开。
    // 千万别在这里做"点魔法棒时再恢复 display"的事：那一下会在它的判断之前把状态改掉。
    menu.classList.remove('open', 'show');
    menu.style.display = 'none';
    menu.setAttribute('aria-hidden', 'true');
  }

  function buildPanel() {
    if (panel) return panel;

    backdrop = h('div', 'bl-backdrop');
    backdrop.hidden = true;
    backdrop.dataset.blAct = 'close';
    backdrop.title = '点空白处关闭';
    document.body.append(backdrop);

    panel = h('section', 'bl-panel');
    panel.id = 'bl-panel';
    panel.hidden = true;

    const head = h('header', 'bl-head');
    head.append(h('span', 'bl-title', '收纳盒'));
    const close = h('button', 'bl-icon-btn', '✕');
    close.type = 'button';
    close.title = '关闭';
    close.dataset.blAct = 'close';
    head.append(close);
    panel.append(head);

    const tabs = h('nav', 'bl-tabs');
    for (const tab of TABS) {
      const btn = h('button', 'bl-tab', tab.label);
      btn.type = 'button';
      btn.dataset.blTab = tab.id;
      tabs.append(btn);
    }
    panel.append(tabs);
    panel.append(h('div', 'bl-toolbar'));
    const options = h('div', 'bl-options');
    options.hidden = true;
    panel.append(options);
    listEl = h('div', 'bl-list');
    panel.append(listEl);
    panel.append(h('footer', 'bl-foot'));

    panel.addEventListener('click', onPanelClick);
    panel.addEventListener('input', onPanelInput);
    backdrop.addEventListener('click', () => togglePanel(false));
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && panel && !panel.hidden) togglePanel(false);
    });
    document.body.append(panel);
    return panel;
  }

  function opButton(act, text, title, data) {
    const b = h('button', 'bl-op', text);
    b.type = 'button';
    b.dataset.blAct = act;
    b.title = title || text;
    Object.assign(b.dataset, data || {});
    return b;
  }

  function renderToolbar() {
    if (!panel) return;
    const bar = panel.querySelector('.bl-toolbar');
    if (!bar) return;
    bar.replaceChildren();
    const add = (act, text, title) => {
      const b = h('button', 'bl-btn', text);
      b.type = 'button';
      b.dataset.blAct = act;
      b.title = title || '';
      bar.append(b);
      return b;
    };
    if (activeTab === 'drawer') {
      function choice(label,key,options,change) {
        const row = h('label','bl-slot',label);
        const select = h('select','bl-placement');
        select.setAttribute('aria-label',label);
        for (const [value,text] of options) {
          const option = h('option','',text);
          option.value = value;
          select.append(option);
        }
        select.value = dock.option(key);
        select.addEventListener('change', () => { change(select.value); renderPanel(); });
        row.append(select);
        bar.append(row);
      }
      choice('收纳盒入口','shortcut',[['qr','快捷回复栏'],['menu','魔杖菜单']],dock.shortcut.setSlot);
      choice('抽屉位置','drawerPosition',[
        ['left','左下角 · 向上展开'],['center','居中 · 向上展开'],['button','跟随按钮 · 向上展开'],['right','右侧 · 向下展开']
      ],value => dock.setOption('drawerPosition',value));
      const toggle = (name, value, fn) => {
        const button = h('button','bl-btn',name + (value ? ' · 开' : ' · 关'));
        button.type = 'button';
        button.setAttribute('aria-pressed',String(value));
        button.onclick = () => { fn(!value); renderPanel(); };
        bar.append(button);
      };
      toggle('快捷抽屉',dock.enabled, v => dock.enable(v));
      toggle('自动发现',dock.option('autoDiscover'), v => dock.setOption('autoDiscover',v));
      toggle('唤醒后收起',dock.option('autoCollapse'), v => dock.setOption('autoCollapse',v));
      return;
    }
    if (!cfg.enabled) {
      add('resume-layout','启用原排版规则','恢复旧版排序和隐藏设置');
      return;
    }
    if (activeTab === 'menu') {
      add('rescan', '↻ 重新扫描', '重新读取菜单条目');
      add('reset', '↺ 还原本栏', '清掉本栏的收纳记录');
      return;
    }
    add('rescan', '↻ 重新扫描', '重新读取当前按钮');
    add('merge', '⇥ 一键并排', '把本栏所有按钮并到一行');
    add('reset', '↺ 还原本栏', '清掉本栏规则');
  }

  function renderPanel() {
    if (!panel || panel.hidden) return;
    for (const tab of panel.querySelectorAll('[data-bl-tab]')) {
      tab.classList.toggle('is-active', tab.dataset.blTab === activeTab);
    }
    renderToolbar();
    if (!cfg.enabled && activeTab !== 'drawer') {
      panel.querySelector('.bl-options').hidden = true;
      listEl.replaceChildren(h('p','bl-empty','旧版排版台已停用。启用后将恢复之前的分行、排序与隐藏规则。'));
      renderFooter();
      return;
    }
    renderOptions();
    if (TARGETS[activeTab]) uniqueKeys = new Set([...counts(collect(TARGETS[activeTab])?.items || [])]
      .filter(([,n]) => n === 1).map(([key]) => key));
    if (activeTab === 'drawer') renderDrawer();
    else if (TARGETS[activeTab]?.layout) renderRowsList();
    else renderFlatList(activeTab);
    renderFooter();
  }

  function renderOptions() {
    if (!panel) return;
    const box = panel.querySelector('.bl-options');
    if (!box) return;
    const isQr = activeTab === 'qr';
    box.hidden = !isQr;
    box.replaceChildren();
    if (!isQr) return;

    const label = h('label', 'bl-option');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.dataset.blAct = 'toggle-qr-hover';
    cb.title = '快捷回复栏平时收起，鼠标移到输入区时展开';
    label.append(cb, h('span', '', '悬停显示（仅鼠标，收纳盒在栏内时常显）'));

    const sub = h('div', 'bl-qr-height');
    const toggles = h('div', 'bl-qr-height-toggles');

    const fixedLabel = h('label', 'bl-option');
    const fixedCb = document.createElement('input');
    fixedCb.type = 'checkbox';
    fixedCb.dataset.blAct = 'toggle-qr-height-enabled';
    fixedCb.title = '勾选后可用滑块指定展开高度；不勾选时默认 30px';
    fixedLabel.append(fixedCb, h('span', '', '固定展开高度'));

    const autoLabel = h('label', 'bl-option');
    const autoCb = document.createElement('input');
    autoCb.type = 'checkbox';
    autoCb.dataset.blAct = 'toggle-qr-height-auto';
    autoCb.title = '按快捷回复栏内容自动撑开，适合多行排版';
    autoLabel.append(autoCb, h('span', '', '自动高度'));
    toggles.append(fixedLabel, autoLabel);

    const row = h('div', 'bl-qr-height-row');
    const range = document.createElement('input');
    range.type = 'range';
    range.min = '20';
    range.max = '60';
    range.step = '1';
    range.dataset.blAct = 'qr-height';
    range.title = '快捷回复栏展开高度（20–60px）';
    range.setAttribute('aria-label', '快捷回复栏展开高度');
    const value = h('span', 'bl-qr-height-value', `${qrHeightValue(cfg.qrHeight)}px`);
    row.append(range, value);
    sub.append(toggles, row);

    box.append(
      label,
      h('span', 'bl-option-hint', '平时收起，鼠标移到输入区时展开；默认 30px，多行建议自动高度。和 QR 助手的「按钮自动折叠」二选一。'),
      sub,
    );
    syncOptionControls();
  }

  function syncOptionControls() {
    if (!panel || !cfg) return;
    const box = panel.querySelector('.bl-options');
    if (!box) return;
    const setChecked = (act, value) => {
      const el = box.querySelector(`input[data-bl-act="${act}"]`);
      if (el) el.checked = !!value;
    };
    setChecked('toggle-qr-hover', cfg.qrHoverShow);
    setChecked('toggle-qr-height-enabled', cfg.qrHeightEnabled);
    setChecked('toggle-qr-height-auto', cfg.qrHeightAuto);

    const sub = box.querySelector('.bl-qr-height');
    if (sub) sub.hidden = !cfg.qrHoverShow;
    const row = box.querySelector('.bl-qr-height-row');
    if (row) row.hidden = !cfg.qrHeightEnabled;
    const range = box.querySelector('input[data-bl-act="qr-height"]');
    if (range) {
      range.value = String(qrHeightValue(cfg.qrHeight));
      range.disabled = !cfg.qrHeightEnabled;
    }
    const value = box.querySelector('.bl-qr-height-value');
    if (value) value.textContent = `${qrHeightValue(cfg.qrHeight)}px`;
  }

  /** 不参与分行的容器（魔杖菜单）：只列条目 + 保留/收纳 */
  function renderFlatList(id) {
    const conf = cfg.containers[id];
    const got = collect(TARGETS[id]);
    const entries = got?.items || [];
    listEl.replaceChildren();

    if (!entries.length) {
      listEl.append(h('p', 'bl-empty', '这个容器里现在没有条目。'));
      return;
    }

    const box = h('div', 'bl-rowbox');
    const head = h('div', 'bl-rowhead');
    head.append(h('span', 'bl-rowtag', '条目 ' + entries.length + ' 个'), h('span', 'bl-rowcount', '隐藏 ' + conf.hidden.length));
    box.append(head);

    for (const el of entries) {
      const key = keyOf(el);
      const hidden = conf.hidden.includes(key);
      const item = h('div', 'bl-item' + (hidden ? ' is-hidden' : ''));
      item.append(h('span', 'bl-item-label', textOf(el) || labelOf(key)));
      const ops = h('div', 'bl-ops');
      ops.append(placement(id,key));
      item.append(ops);
      box.append(item);
    }
    listEl.append(box);
  }

  function renderRowsList() {
    const id = activeTab;
    const map = itemIndex(id);
    const rows = ensureRows(id);
    const conf = cfg.containers[id];
    listEl.replaceChildren();

    if (!rows.length) {
      listEl.append(h('p', 'bl-empty', '这个容器里现在没有可排的按钮。'));
      return;
    }

    rows.forEach((row, r) => {
      const box = h('div', 'bl-rowbox');
      const head = h('div', 'bl-rowhead');
      head.append(h('span', 'bl-rowtag', '行 ' + (r + 1)), h('span', 'bl-rowcount', row.length + ' 个'));
      box.append(head);

      row.forEach((key, c) => {
        const entry = map.get(key);
        const info = entry && entry.count > 0 ? entry : null;
        if (info) info.count -= 1;
        const hidden = conf.hidden.includes(key);
        const item = h('div', 'bl-item' + (info ? '' : ' is-missing') + (hidden ? ' is-hidden' : ''));
        item.append(h('span', 'bl-item-label', info ? info.text : labelOf(key) + '（未找到）'));

        const ops = h('div', 'bl-ops');
        if (info) ops.append(placement(id,key));
        ops.append(
          opButton('up', '↑', '上移', { blR: String(r), blC: String(c), blKey: key }),
          opButton('down', '↓', '下移', { blR: String(r), blC: String(c), blKey: key }),
          opButton('break', '↵', '在此按钮之后断行 / 或把下一行接回来', { blR: String(r), blC: String(c), blKey: key }),
        );
        if (!info) ops.append(opButton('drop', '✕', '规则里的这个按钮已不存在，清掉它', { blKey: key, blR: String(r), blC: String(c) }));
        item.append(ops);
        box.append(item);
      });

      const tail = h('div', 'bl-rowtail');
      const tailBtn = opButton('break', '在后面断开一行', '', {
        blR: String(r),
        blC: String(row.length - 1),
        blKey: row[row.length - 1],
      });
      tailBtn.classList.add('bl-op-wide');
      tail.append(tailBtn);
      box.append(tail);
      listEl.append(box);
    });
  }

  function renderBalls() {
    const balls = listBalls();
    const actions = h('div','bl-toolbar');
    for (const [act,label,disabled] of [
      ['scan-balls','重新扫描'], ['pick-ball','点选收纳',!dock.enabled],
      ['adopt-all','可见项移入抽屉',!dock.enabled || !balls.some(b => b.candidate && !b.hidden)],
      ...(cfg.enabled ? [['hide-all-balls','全部隐藏',!balls.length],
        ['restore-all-balls','取消隐藏',!cfg.balls.hidden.length]] : [['resume-layout','启用原排版规则']])
    ]) {
      const btn = h('button','bl-btn',label);
      btn.type = 'button';
      btn.dataset.blAct = act;
      btn.disabled = !!disabled;
      actions.append(btn);
    }
    listEl.append(h('div','bl-rowhead','页面悬浮球 · '+balls.length),actions);

    if (!balls.length) {
      listEl.append(h('p', 'bl-empty', '暂无可收纳的悬浮球。'));
      return;
    }

    const box = h('div', 'bl-rowbox');


    for (const ball of balls) {
      const item = h('div', 'bl-item' + (ball.hidden ? ' is-hidden' : ''));
      item.append(h('span', 'bl-item-icon', '🎈'), h('span', 'bl-item-label', ball.label || ball.key));
      const ops = h('div', 'bl-ops');
      if (ball.ghost) {
        ops.append(opButton('forget-ball', '✕', '元素已不在页面上，从收纳记录里去掉', { blKey: ball.key }));
      } else {
        const hide = opButton('toggle-visibility',ball.hidden ? '放回' : '隐藏','仅隐藏',{blKey:ball.key});
        hide.classList.add('bl-op-wide');
        const move = h('button','bl-btn','移入抽屉');
        move.type = 'button';
        move.disabled = !dock.enabled || !ball.candidate;
        move.onclick = () => moveBall(ball);
        if (cfg.enabled) ops.append(hide);
        ops.append(move);
      }
      item.append(ops);
      box.append(item);
    }
    listEl.append(box);
  }

  function moveBall(ball) {
    if (!ball.candidate || !ball.el.isConnected || !dock.enabled) return;
    const wasHidden = cfg.balls.hidden.includes(ball.key);
    if (wasHidden) {
      cfg.balls.hidden = cfg.balls.hidden.filter(k => k !== ball.key);
      applyBalls();
    }
    if (!dock.adopt(ball.candidate) && wasHidden) cfg.balls.hidden.push(ball.key);
    commit();
  }

  function renderDrawer() {
    listEl.replaceChildren();
    const all = dock.items;
    listEl.append(h('div','bl-rowhead','抽屉顺序 · '+all.length));
    if (!all.length) listEl.append(h('p','bl-empty','可从下方收纳悬浮球，也可从快捷回复或魔杖菜单移入按钮。'));
    all.forEach((entry,index) => {
      const row = h('div','bl-item');
      const icon = h('button','bl-btn',entry.icon === '✦' ? entry.label.slice(0,1) : entry.icon);
      icon.type = 'button';
      icon.title = '修改图标';
      icon.onclick = () => {
        const next = window.prompt('设置图标',entry.icon);
        if (next !== null) { entry.icon = next.trim() || '✦'; dock.changed(); renderPanel(); }
      };
      const source = TARGETS[entry.source]?.label;
      row.append(icon,h('span','bl-item-label',source ? entry.label+' · '+source : entry.label));
      const ops = h('div','bl-ops');
      for (const [label,step] of [['↑',-1],['↓',1],['放回',0]]) {
        const btn = h('button','bl-btn',label);
        btn.type = 'button';
        btn.disabled = index+step < 0 || index+step >= all.length;
        btn.onclick = () => {
          if (step) dock.move(entry,step);
          else if (entry.source) setPlacement(entry.source,entry.key,'original');
          else { dock.removeItem(entry); dock.scan(); }
          renderPanel();
        };
        ops.append(btn);
      }
      row.append(ops);
      listEl.append(row);
    });
    renderBalls();
  }

  function renderFooter() {
    const foot = panel.querySelector('.bl-foot');
    foot.replaceChildren();
    const hint = activeTab === 'drawer' ? '首选入口未加载时自动借用另一处。关闭抽屉后，入口仍可打开管理。' :
      !cfg.enabled ? '旧排版规则已暂停。' :
      !dock.enabled ? '请在「我的抽屉」启用快捷抽屉。' :
      '重名且无法区分的按钮不能移入抽屉。';
    foot.append(h('span','bl-hint',hint),h('span','bl-stat','抽屉 '+dock.items.length+' 项'));
  }

  function onPanelClick(ev) {
    const tab = ev.target.closest('[data-bl-tab]');
    if (tab) {
      activeTab = tab.dataset.blTab;
      cfg.panel.tab = activeTab;
      save();
      if (cfg.enabled && TARGETS[activeTab]) ensureRows(activeTab);
      if (activeTab === 'drawer') dock.scan();
      renderPanel();
      return;
    }

    if (ev.target.matches('input[data-bl-act="toggle-qr-hover"]')) {
      cfg.qrHoverShow = ev.target.checked;
      save();
      applyQrHoverShow();
      syncOptionControls();
      return;
    }
    if (ev.target.matches('input[data-bl-act="toggle-qr-height-enabled"]')) {
      cfg.qrHeightEnabled = ev.target.checked;
      if (cfg.qrHeightEnabled) cfg.qrHeightAuto = false;
      save();
      applyQrHoverShow();
      syncOptionControls();
      return;
    }
    if (ev.target.matches('input[data-bl-act="toggle-qr-height-auto"]')) {
      cfg.qrHeightAuto = ev.target.checked;
      if (cfg.qrHeightAuto) cfg.qrHeightEnabled = false;
      save();
      applyQrHoverShow();
      syncOptionControls();
      return;
    }
    const btn = ev.target.closest('[data-bl-act]');
    if (!btn) return;
    const act = btn.dataset.blAct;
    if (act === 'close') return togglePanel(false);
    if (act === 'rescan') {
      if (activeTab === 'qr') return rescanQr();
      commit();
      return toast('已重新扫描');
    }
    if (act === 'merge') return mergeAll();
    if (act === 'reset') return resetCurrent();
    if (act === 'resume-layout') {
      localStorage.setItem(layoutKey,'on');
      cfg.enabled = true;
      commit();
      return;
    }
    if (act === 'toggle-visibility') return toggleBall(btn.dataset.blKey);
    if (act === 'pick-ball') { togglePanel(false); return dock.pick(); }
    if (act === 'adopt-all') {
      const candidates = listBalls().filter(b => b.candidate && !b.hidden).map(b => b.candidate);
      return toast('已移入抽屉 '+dock.adoptMany(candidates)+' 项');
    }
    if (act === 'scan-balls') {
      dock.scan();
      renderPanel();
      return toast('扫到 ' + ballCache.length + ' 个悬浮球');
    }
    if (act === 'hide-all-balls') return hideAllBalls();
    if (act === 'restore-all-balls') return restoreAllBalls();
    if (act === 'forget-ball') {
      cfg.balls.hidden = cfg.balls.hidden.filter((k) => k !== btn.dataset.blKey);
      save();
      applyAll();
      renderPanel();
      return;
    }

    const r = Number(btn.dataset.blR);
    const c = Number(btn.dataset.blC);
    const key = btn.dataset.blKey || '';
    if (act === 'up') moveItem(r, c, -1);
    else if (act === 'down') moveItem(r, c, 1);
    else if (act === 'break') toggleBreak(r, c);
    else if (act === 'drop') dropKey(key, r, c);
  }

  function onPanelInput(ev) {
    if (!ev.target.matches('input[data-bl-act="qr-height"]')) return;
    cfg.qrHeight = qrHeightValue(ev.target.value);
    save();
    applyQrHoverShow();
    if (!panel) return;
    const value = panel.querySelector('.bl-qr-height-value');
    if (value) value.textContent = `${cfg.qrHeight}px`;
  }

  function togglePanel(force) {
    buildPanel();
    const next = force === undefined ? panel.hidden : Boolean(force);
    panel.hidden = !next;
    if (backdrop) backdrop.hidden = !next;
    if (next) {
      closeExtensionMenu();
      activeTab = TABS.some((t) => t.id === cfg.panel.tab) ? cfg.panel.tab : 'qr';
      if (cfg.enabled && TARGETS[activeTab]) ensureRows(activeTab);
      if (activeTab === 'drawer') dock.scan();
      renderPanel();
    }
  }

  /* ============================== 入口 ============================== */

  function ensureMenuEntry() {
    dock.shortcut.mount();
  }

  /* ============================== 观察器 ============================== */

  function watch() {
    const onChanges = records => {
      for (const { target, addedNodes, removedNodes } of records) {
        if (target.closest('#chat, #fd-root, #bl-panel')) continue;
        const root = target.closest('#qr--bar, #extensionsMenu');
        if (root) {
          if ([...addedNodes, ...removedNodes].some(n => n.nodeType === 1 && !n.classList.contains('bl-break'))) {
            schedule(root.id === 'qr--bar' ? 'qr' : 'menu');
          }
          continue;
        }
        for (const node of addedNodes) {
          if (node.nodeType !== 1 || node.id === 'chat') continue;
          if (node.id === 'qr--bar' || node.querySelector('#qr--bar')) schedule('qr');
          if (node.id === 'extensionsMenu' || node.querySelector('#extensionsMenu')) schedule('menu');
        }
      }
    };
    if (window.__weuorWatchButtons) window.__weuorWatchButtons(onChanges);
    else new MutationObserver(onChanges).observe(document.body, { childList: true, subtree: true });

    setInterval(() => {
      if (document.hidden) return;
      ensureMenuEntry();
      if (cfg && (cfg.enabled || dock.enabled)) applyAll();
    }, 15000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        ensureMenuEntry();
        schedule('all');
      }
    });
  }

  /* ============================== 启动 ============================== */

  function boot() {
    cfg = loadCfg();
    if (localStorage.getItem(layoutKey) === 'off') cfg.enabled = false;
    dock.attach({
      resolve, syncBalls, apply:applyAll, refresh:renderPanel,
      hasHiddenBalls: () => cfg.enabled && cfg.balls.hidden.length > 0,
      claim(node,origin) {
        const key = ballCache.find(b => b.candidate.el === node || b.el === origin)?.key;
        if (key && cfg.balls.hidden.includes(key)) {
          cfg.balls.hidden = cfg.balls.hidden.filter(k => k !== key);
          applyBalls();
          save();
        }
      }
    });
    resolveStSave();
    activeTab = TABS.some((t) => t.id === cfg.panel.tab) ? cfg.panel.tab : 'qr';
    ensureMenuEntry();
    watch();
    applyAll();
    log('v' + VERSION + ' 已就绪');
  }

  window.ButtonLayout = {
    version: VERSION,
    integrated:true,
    open(tab) {
      if (tab === 'balls') tab = 'drawer';
      if (TABS.some(t => t.id === tab)) cfg.panel.tab = tab;
      togglePanel(true);
    },
    setPlacement,
    close: () => togglePanel(false),
    apply: applyAll,
    save,
    getConfig: () => cfg,
    setQrHoverShow(value) {
      cfg.qrHoverShow = !!value;
      save();
      applyQrHoverShow();
      if (panel && !panel.hidden) renderPanel();
    },
    snapshot(id) {
      const got = collect(TARGETS[id]);
      return (got?.items || []).map((el) => ({ key: keyOf(el), text: textOf(el), hidden: el.classList.contains(HIDDEN_CLS) }));
    },
    setRows(id, rows) {
      if (!TARGETS[id]?.layout) return;
      cfg.containers[id].rows = sanitizeRows(rows);
      save();
      applyAll();
      if (panel && !panel.hidden) renderPanel();
    },
    reset(id) {
      cfg.containers[id] = { rows: [], hidden: [] };
      save();
      applyAll();
    },
    baseline: (id) => baselineRows(id),
    scanBalls() {
      dock.scan();
      return scanBalls().map((b) => ({ key: b.key, label: b.label }));
    },
    hideBall(key) {
      if (ownKey(key)) return;
      if (!cfg.balls.hidden.includes(key)) cfg.balls.hidden.push(key);
      save();
      applyAll();
    },
    showBall(key) {
      cfg.balls.hidden = cfg.balls.hidden.filter((k) => k !== key);
      save();
      applyAll();
    },
    hideAllBalls() { dock.scan(); hideAllBalls(); },
    restoreAllBalls,
  };

  boot();
}
