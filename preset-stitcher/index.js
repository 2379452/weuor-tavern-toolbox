(function () {
'use strict';

/* =========================================================================
 * 预设缝合台 · 核心逻辑
 * 从酒馆页面动态获取酒馆助手接口。
 * ========================================================================= */

const PST_VERSION = '1.4.4';
const PST_ROOT_ID = 'pst-stitcher-root';
const PST_INSTANCE_KEY = '__PST_STITCHER_V1__';
const PST_STORE_KEY = 'pst:v1:state';
const PST_ENTRY_KEY = 'pst:v1:entry';
const PST_MAX_UNDO = 12;
const PST_BUTTON_NAME = '预设缝合台';

const host = window;
const doc = host.document;

const SYSTEM_IDS = ['main', 'nsfw', 'jailbreak', 'enhanceDefinitions'];
const PLACEHOLDER_IDS = [
  'worldInfoBefore',
  'personaDescription',
  'charDescription',
  'charPersonality',
  'scenario',
  'worldInfoAfter',
  'dialogueExamples',
  'chatHistory',
];

/* ----------------------------- 基础工具 ----------------------------- */

const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

const uid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : 'pst-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);

const now = () => Date.now();

const fmtInt = n => Number(n || 0).toLocaleString('zh-CN');

const fmtTime = ts => {
  if (!ts) return '—';
  const d = new Date(ts);
  const p = x => String(x).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

const debounce = (fn, ms) => {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
};

const normName = s => String(s ?? '').trim().toLowerCase();

const clampInt = (v, min, max, fallback) => {
  const n = parseInt(v, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

const hashStr = s => {
  let h = 2166136261;
  const str = String(s ?? '');
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
};

const isSpecialId = id => SYSTEM_IDS.includes(id) || PLACEHOLDER_IDS.includes(id);
const promptType = p => (SYSTEM_IDS.includes(p?.id) ? 'system' : PLACEHOLDER_IDS.includes(p?.id) ? 'placeholder' : 'normal');

const roleLabel = r => ({ system: '系统', user: '用户', assistant: '助手' })[r] || r || '系统';

const positionLabel = p => {
  if (p?.position?.type === 'in_chat') return `深度 ${p.position.depth ?? 4} · 顺序 ${p.position.order ?? 100}`;
  return '相对位置';
};

const promptMetaLabel = p => {
  const t = promptType(p);
  if (t === 'placeholder') return '占位';
  if (t === 'system') return '系统';
  return '普通';
};

const shortSourceName = name => {
  if (!name) return '手写';
  if (name === 'in_use') return '使用中';
  const head = String(name).split(/[-_·\s]+/)[0] || String(name);
  return head.length > 8 ? head.slice(0, 7) + '…' : head;
};

const sourceBadgeStyle = name => {
  const hue = parseInt(hashStr(name || 'blank'), 36) % 360;
  return `color:hsl(${hue} 72% 76%);background:hsla(${hue}, 62%, 56%, 0.10);border-color:hsla(${hue}, 62%, 60%, 0.24)`;
};

const metaText = p => {
  const t = promptType(p);
  const len = String(p.content ?? '').length;
  if (t === 'placeholder') return `占位 · ${positionLabel(p)}`;
  if (t === 'system') return `系统提示词 · ${fmtInt(len)} 字 · ≈${fmtInt(estimateTokens(p.content))} tok`;
  return `${roleLabel(p.role)} · ${positionLabel(p)} · ${fmtInt(len)} 字 · ≈${fmtInt(estimateTokens(p.content))} tok`;
};

const estimateTokens = text => {
  const s = String(text ?? '');
  let cjk = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0x2e80) cjk++;
  }
  const rest = Math.max(0, s.length - cjk);
  return Math.round(cjk * 0.95 + rest / 3.6);
};

const countLines = text => String(text ?? '').split(/\r?\n/).length;

const escapeRegExp = s => String(s ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* ----------------------------- 酒馆助手 API ----------------------------- */

function presetAPI() {
  return host.TavernHelper ?? host;
}

const TH = {
  names() {
    const api = presetAPI();
    if (!api.getPresetNames) throw new Error('请启用支持预设接口的酒馆助手');
    return Array.from(api.getPresetNames());
  },
  get: name => presetAPI().getPreset(name),
  create: (name, preset) => presetAPI().createPreset(name, preset),
  createOrReplace: (name, preset) => presetAPI().createOrReplacePreset(name, preset),
  replace: (name, preset) => presetAPI().replacePreset(name, preset),
  load: name => presetAPI().loadPreset?.(name) ?? false,
  loadedName: () => presetAPI().getLoadedPresetName?.() ?? '',
  async delete(name) {
    const api = presetAPI();
    if (api.deletePreset) return api.deletePreset(name);
    const pm = host.SillyTavern?.getContext?.()?.getPresetManager?.();
    if (pm && typeof pm.deletePreset === 'function') {
      return await pm.deletePreset(name);
    }
    throw new Error('当前环境未找到删除预设的方法');
  },
};

/* ----------------------------- 状态 ----------------------------- */

const state = {
  ready: false,
  open: false,
  apiError: '',
  presetNames: [],
  cache: new Map(),
  drafts: [],
  activeId: null,
  busy: '',
  localPayloadAt: 0,
  userTouched: false,
  persistWarned: false,
  ui: {
    leftTab: 'presets',
    selPreset: null,
    sourceQuery: '',
    sourceFilter: 'all',
    selUid: null,
    draftQuery: '',
    compareA: '',
    compareB: '',
    compareResult: null,
    narrowPane: '',
    entryFloat: false,
    entryQuickReply: true,
    entryMenu: false,
    floatSide: 'right',
  },
};

const presetCache = {
  get(name, force = false) {
    if (!force && state.cache.has(name)) return state.cache.get(name);
    const preset = TH.get(name);
    state.cache.set(name, preset);
    return preset;
  },
  delete(name) {
    state.cache.delete(name);
  },
  clear() {
    state.cache.clear();
  },
};

function activeDraft() {
  return state.drafts.find(d => d.id === state.activeId) || state.drafts[0] || null;
}

function findEntry(uidValue) {
  const d = activeDraft();
  return d ? d.entries.find(e => e.uid === uidValue) || null : null;
}

function defaultSettings() {
  return {
    max_context: 128000,
    max_completion_tokens: 4096,
    reply_count: 1,
    should_stream: true,
    temperature: 1,
    frequency_penalty: 0,
    presence_penalty: 0,
    top_p: 1,
    repetition_penalty: 1,
    min_p: 0,
    top_k: 0,
    top_a: 0,
    seed: -1,
    squash_system_messages: false,
    reasoning_effort: 'auto',
    request_thoughts: false,
    request_images: false,
    enable_function_calling: false,
    enable_web_search: false,
    allow_sending_images: 'disabled',
    allow_sending_videos: false,
    character_name_prefix: 'none',
    wrap_user_messages_in_quotes: false,
  };
}

function draftShape(name) {
  return {
    id: uid(),
    name: name || '未命名缝合',
    createdAt: now(),
    updatedAt: now(),
    basePreset: null,
    settings: defaultSettings(),
    extensions: { tavern_helper: { scripts: [], variables: {} } },
    unused: [],
    entries: [],
    notes: '',
    savedAt: 0,
    appliedAt: 0,
    _undo: [],
    _redo: [],
  };
}

function newDraft(name) {
  let basePreset = null;
  let settings = null;
  let extensions = null;
  try {
    const current = TH.get('in_use');
    basePreset = 'in_use';
    settings = clone(current.settings);
    extensions = clone(current.extensions || {});
  } catch (e) {
    /* 没有接口时使用默认值 */
  }
  const draft = draftShape(name);
  if (basePreset) {
    draft.basePreset = basePreset;
    draft.settings = settings;
    draft.extensions = extensions;
  }
  return draft;
}

function makeEntry(prompt, source) {
  const p = clone(prompt);
  return {
    uid: uid(),
    source: source || '',
    sourceId: p.id,
    origin: source ? 'source' : 'blank',
    prompt: p,
    original: clone(p),
    addedAt: now(),
  };
}

/* ----------------------------- 本地存储 ----------------------------- */

const PST_IDB_NAME = 'pst-stitcher';
const PST_IDB_STORE = 'kv';

function serializeDraft(draft) {
  return {
    id: draft.id,
    name: draft.name,
    createdAt: draft.createdAt,
    updatedAt: draft.updatedAt,
    basePreset: draft.basePreset,
    settings: draft.settings,
    extensions: draft.extensions,
    unused: draft.unused,
    entries: draft.entries,
    notes: draft.notes,
    savedAt: draft.savedAt || 0,
    appliedAt: draft.appliedAt || 0,
  };
}

let idbPromise = null;

function getIDB() {
  if (idbPromise) return idbPromise;
  idbPromise = new Promise((resolve, reject) => {
    try {
      const idb = host.indexedDB;
      if (!idb) {
        reject(new Error('浏览器没有 IndexedDB'));
        return;
      }
      const req = idb.open(PST_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(PST_IDB_STORE)) db.createObjectStore(PST_IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB 打开失败'));
      req.onblocked = () => reject(new Error('IndexedDB 被阻塞'));
    } catch (err) {
      reject(err);
    }
  });
  return idbPromise;
}

async function idbGetState() {
  const db = await getIDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PST_IDB_STORE, 'readonly');
    const req = tx.objectStore(PST_IDB_STORE).get('state');
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error('读取草稿失败'));
  });
}

async function idbPutState(payload) {
  const db = await getIDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PST_IDB_STORE, 'readwrite');
    tx.objectStore(PST_IDB_STORE).put(payload, 'state');
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error || new Error('写入草稿失败'));
    tx.onabort = () => reject(tx.error || new Error('写入草稿被中止'));
  });
}

function currentPayload() {
  return {
    v: PST_VERSION,
    at: Date.now(),
    activeId: state.activeId,
    drafts: state.drafts.map(serializeDraft),
    ui: {
      leftTab: state.ui.leftTab,
      selPreset: state.ui.selPreset,
      compareA: state.ui.compareA,
      compareB: state.ui.compareB,
      entryFloat: state.ui.entryFloat,
      entryQuickReply: state.ui.entryQuickReply,
      entryMenu: state.ui.entryMenu,
      floatSide: state.ui.floatSide,
    },
  };
}

function warnPersistOnce(err) {
  if (state.persistWarned) return;
  state.persistWarned = true;
  toast('草稿自动保存失败：' + (err?.message || err) + '。请在「草稿」页导出 JSON。', 'error');
}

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

function saveEntryPrefs() {
  try {
    host.localStorage.setItem(
      PST_ENTRY_KEY,
      JSON.stringify({
        entries: {
          float: state.ui.entryFloat,
          quick: state.ui.entryQuickReply,
          menu: state.ui.entryMenu,
        },
        side: state.ui.floatSide,
      }),
    );
  } catch (e) {
    /* 本地设置写不进去也不影响当前会话 */
  }
}

function persistNow() {
  if (!state.ready) return;
  const payload = currentPayload();
  state.localPayloadAt = payload.at;
  let json = '';
  try {
    json = JSON.stringify(payload);
  } catch (err) {
    warnPersistOnce(err);
    return;
  }

  let localOk = false;
  // 小体量：同步写 localStorage，作为 IndexedDB 不可用时的兜底与快速首屏
  if (json.length < 2_500_000) {
    try {
      host.localStorage.setItem(PST_STORE_KEY, json);
      localOk = true;
    } catch (e) {
      localOk = false;
    }
  }

  idbPutState(payload).catch(err => {
    state.idbError = String(err?.message || err);
    if (localOk) return;
    try {
      host.localStorage.setItem(PST_STORE_KEY, json);
    } catch (err2) {
      warnPersistOnce(err2 || err);
    }
  });
}

const persist = debounce(persistNow, 900);

function applyStatePayload(payload) {
  if (!payload || !Array.isArray(payload.drafts)) return false;
  state.drafts = payload.drafts
    .filter(d => d && d.id)
    .map(d => ({
      ...draftShape(d.name),
      ...d,
      settings: d.settings && typeof d.settings === 'object' ? d.settings : defaultSettings(),
      extensions:
        d.extensions && typeof d.extensions === 'object'
          ? d.extensions
          : { tavern_helper: { scripts: [], variables: {} } },
      entries: Array.isArray(d.entries) ? d.entries.filter(e => e && e.uid && e.prompt) : [],
      unused: Array.isArray(d.unused) ? d.unused : [],
      _undo: [],
      _redo: [],
    }));
  state.activeId = state.drafts.some(d => d.id === payload.activeId) ? payload.activeId : state.drafts[0]?.id || null;
  if (payload.ui) {
    if (payload.ui.leftTab) state.ui.leftTab = payload.ui.leftTab;
    if (payload.ui.selPreset) state.ui.selPreset = payload.ui.selPreset;
    if (payload.ui.compareA) state.ui.compareA = payload.ui.compareA;
    if (payload.ui.compareB) state.ui.compareB = payload.ui.compareB;
  }
  state.localPayloadAt = Number(payload.at) || 0;
  return true;
}

function loadLocalState() {
  let payload = null;
  try {
    payload = JSON.parse(host.localStorage.getItem(PST_STORE_KEY) || 'null');
  } catch (e) {
    payload = null;
  }
  if (payload) applyStatePayload(payload);
  if (!state.drafts.length) {
    const d = newDraft();
    state.drafts = [d];
    state.activeId = d.id;
  }
}

/**
 * 首屏先用 localStorage 的轻量快照渲染，再异步用 IndexedDB 中的完整草稿覆盖。
 * IndexedDB 能容纳 4~6 MB 的大预设草稿，localStorage 只作为兜底。
 */
async function hydrateFromIDB() {
  let remote = null;
  try {
    remote = await idbGetState();
  } catch (e) {
    remote = null;
  }
  if (
    remote &&
    Array.isArray(remote.drafts) &&
    remote.drafts.length &&
    Number(remote.at || 0) > Number(state.localPayloadAt || 0) &&
    !state.userTouched
  ) {
    applyStatePayload(remote);
    try {
      refreshPresetNames();
    } catch (e) {
      /* noop */
    }
    render();
  }
  if (!state.userTouched) persistNow();
}

function refreshPresetNames() {
  try {
    state.apiError = '';
    const names = TH.names();
    state.presetNames = names;
    if (!state.ui.selPreset || !names.includes(state.ui.selPreset)) {
      state.ui.selPreset = names.find(n => n !== 'in_use') || names[0] || null;
    }
    if (!state.ui.compareA || !names.includes(state.ui.compareA)) {
      state.ui.compareA = names.find(n => n !== 'in_use') || names[0] || '';
    }
    if (!state.ui.compareB || state.ui.compareB === state.ui.compareA || !names.includes(state.ui.compareB)) {
      state.ui.compareB =
        names.find(n => n !== state.ui.compareA && n !== 'in_use') || names.find(n => n !== state.ui.compareA) || '';
    }
    return true;
  } catch (err) {
    state.apiError = String(err?.message || err);
    state.presetNames = [];
    return false;
  }
}

/* ----------------------------- 草稿操作 ----------------------------- */

function touch(draft) {
  draft.updatedAt = now();
  persist();
}

function pushHistory(draft, label) {
  if (!draft) return;
  let snapshot;
  try {
    snapshot = {
      label,
      at: now(),
      entries: clone(draft.entries),
      unused: clone(draft.unused),
      settings: clone(draft.settings),
      basePreset: draft.basePreset,
      extensions: clone(draft.extensions),
    };
    if (JSON.stringify(snapshot).length > 30 * 1024 * 1024) return;
  } catch (e) {
    return;
  }
  draft._redo = [];
  draft._undo.push(snapshot);
  if (draft._undo.length > PST_MAX_UNDO) draft._undo.shift();
}

function undo() {
  const d = activeDraft();
  if (!d || !d._undo.length) return;
  const snap = d._undo.pop();
  d._redo.push({
    label: snap.label,
    entries: clone(d.entries),
    unused: clone(d.unused),
    settings: clone(d.settings),
    basePreset: d.basePreset,
    extensions: clone(d.extensions),
  });
  d.entries = snap.entries;
  d.unused = snap.unused;
  d.settings = snap.settings;
  if ('basePreset' in snap) d.basePreset = snap.basePreset;
  if ('extensions' in snap) d.extensions = snap.extensions;
  if (!d.entries.some(e => e.uid === state.ui.selUid)) state.ui.selUid = null;
  touch(d);
  render();
  toast(`已撤销：${snap.label}`, 'info');
}

function redo() {
  const d = activeDraft();
  if (!d || !d._redo.length) return;
  const snap = d._redo.pop();
  d._undo.push({
    label: snap.label,
    entries: clone(d.entries),
    unused: clone(d.unused),
    settings: clone(d.settings),
    basePreset: d.basePreset,
    extensions: clone(d.extensions),
  });
  d.entries = snap.entries;
  d.unused = snap.unused;
  d.settings = snap.settings;
  if ('basePreset' in snap) d.basePreset = snap.basePreset;
  if ('extensions' in snap) d.extensions = snap.extensions;
  if (!d.entries.some(e => e.uid === state.ui.selUid)) state.ui.selUid = null;
  touch(d);
  render();
  toast(`已重做：${snap.label}`, 'info');
}

function entryModified(entry) {
  if (!entry?.original) return false;
  const a = entry.prompt || {};
  const b = entry.original || {};
  return (
    String(a.content ?? '') !== String(b.content ?? '') ||
    String(a.name ?? '') !== String(b.name ?? '') ||
    String(a.role ?? '') !== String(b.role ?? '') ||
    Boolean(a.enabled) !== Boolean(b.enabled) ||
    JSON.stringify(a.position || {}) !== JSON.stringify(b.position || {})
  );
}

function setActiveDraft(id) {
  if (!state.drafts.some(d => d.id === id)) return;
  state.activeId = id;
  state.ui.selUid = null;
  state.ui.draftQuery = '';
  persistNow();
  render();
}

function createDraftFromCurrent(name) {
  const d = newDraft(name || `缝合 ${state.drafts.length + 1}`);
  state.drafts.push(d);
  state.activeId = d.id;
  state.ui.selUid = null;
  persistNow();
  render();
  toast('已新建空白草稿，参数继承自当前预设。', 'info');
}

function duplicateDraft(id) {
  const source = state.drafts.find(d => d.id === id);
  if (!source) return;
  const copy = clone(serializeDraft(source));
  copy.id = uid();
  copy.name = `${source.name} 副本`;
  copy.createdAt = now();
  copy.updatedAt = now();
  copy.savedAt = 0;
  copy._undo = [];
  copy._redo = [];
  state.drafts.push(copy);
  state.activeId = copy.id;
  persistNow();
  render();
  toast('草稿已复制。', 'info');
}

function deleteDraft(id) {
  const idx = state.drafts.findIndex(d => d.id === id);
  if (idx < 0) return;
  if (state.drafts.length === 1) {
    toast('至少保留一个草稿。', 'warn');
    return;
  }
  confirmDialog('删除草稿', `确定删除「${state.drafts[idx].name}」？此操作不可撤销（不会影响任何已保存预设）。`, '删除').then(ok => {
    if (!ok) return;
    state.drafts.splice(idx, 1);
    if (state.activeId === id) state.activeId = state.drafts[0].id;
    state.ui.selUid = null;
    persistNow();
    render();
  });
}

function seedFromPreset(presetName) {
  const d = activeDraft();
  if (!d) return;
  let preset;
  try {
    preset = presetCache.get(presetName, true);
  } catch (err) {
    toast('读取预设失败：' + (err?.message || err), 'error');
    return;
  }
  const apply = () => {
    pushHistory(d, '以预设为底');
    d.basePreset = presetName;
    d.settings = clone(preset.settings);
    d.extensions = clone(preset.extensions || {});
    d.entries = preset.prompts.map(p => makeEntry(p, presetName));
    d.unused = clone(preset.prompts_unused || []);
    d.name = d.name && d.name !== '未命名缝合' ? d.name : `${presetName} · 缝合`;
    d.savedAt = 0;
    state.ui.selUid = null;
    touch(d);
    render();
    if (isNarrow()) setNarrowPane('center');
    toast(`已载入「${presetName}」的 ${d.entries.length} 个条目作为底稿。`, 'success');
  };
  if (d.entries.length) {
    confirmDialog('覆盖当前草稿', `这会清空当前草稿的 ${d.entries.length} 个条目，并用「${presetName}」重建。可使用“撤销”恢复。`, '载入底板').then(ok => {
      if (ok) apply();
    });
  } else {
    apply();
  }
}

async function appendUniqueFromPreset(presetName) {
  const d = activeDraft();
  if (!d) return;
  let preset;
  try {
    preset = presetCache.get(presetName, true);
  } catch (err) {
    toast('读取预设失败：' + (err?.message || err), 'error');
    return;
  }
  const existingNames = new Set(d.entries.map(e => normName(e.prompt.name)));
  const additions = [];
  const conflicts = [];
  preset.prompts.forEach(p => {
    if (isSpecialId(p.id)) return;
    const key = normName(p.name);
    if (!key) return;
    if (existingNames.has(key)) conflicts.push(p);
    else additions.push(p);
  });
  if (!additions.length) {
    toast(conflicts.length ? `没有新条目；有 ${conflicts.length} 个同名条目需要手动处理。` : '没有可追加的条目。', 'info');
    return;
  }
  pushHistory(d, '追加独有条目');
  additions.forEach(p => d.entries.push(makeEntry(p, presetName)));
  touch(d);
  render();
  toast(`追加了 ${additions.length} 个独有条目${conflicts.length ? `；跳过 ${conflicts.length} 个同名条目` : ''}。`, 'success');
}

function sameNameInsertIndex(draft, prompt) {
  if (!draft || !prompt || isSpecialId(prompt.id)) return null;
  const key = normName(prompt.name);
  if (!key) return null;
  let last = -1;
  draft.entries.forEach((entry, index) => {
    if (!isSpecialId(entry.prompt.id) && normName(entry.prompt.name) === key) last = index;
  });
  return last >= 0 ? last + 1 : null;
}

async function addEntryFromPreset(presetName, promptId, index, { silent = false } = {}) {
  const d = activeDraft();
  if (!d) return;
  let preset;
  try {
    preset = presetCache.get(presetName, true);
  } catch (err) {
    toast('读取预设失败：' + (err?.message || err), 'error');
    return;
  }
  const prompt = [...preset.prompts, ...(preset.prompts_unused || [])].find(p => p.id === promptId);
  if (!prompt) {
    toast('找不到该条目，预设可能已变化。', 'warn');
    return;
  }
  if (isSpecialId(prompt.id)) {
    const existing = d.entries.find(e => e.prompt.id === prompt.id);
    if (existing) {
      const ok = await confirmDialog(
        '替换特殊条目',
        `草稿中已有「${existing.prompt.name}」（${promptMetaLabel(existing.prompt)}）。要用「${presetName}」的版本替换它的名称、内容、角色与位置吗？`,
        '替换',
      );
      if (!ok) return;
      pushHistory(d, '替换特殊条目');
      existing.source = presetName;
      existing.sourceId = prompt.id;
      existing.origin = 'source';
      existing.prompt = clone(prompt);
      existing.original = clone(prompt);
      state.ui.selUid = existing.uid;
      touch(d);
      render();
      return;
    }
  }
  pushHistory(d, '添加条目');
  const entry = makeEntry(prompt, presetName);
  const explicit = Number.isInteger(index) && index >= 0 && index < d.entries.length;
  let at;
  let snapped = false;
  if (explicit) {
    at = index;
  } else {
    const sameNameAt = sameNameInsertIndex(d, prompt);
    at = sameNameAt === null ? d.entries.length : sameNameAt;
    snapped = sameNameAt !== null;
  }
  d.entries.splice(at, 0, entry);
  state.ui.selUid = entry.uid;
  touch(d);
  render();
  scrollEntryIntoView(entry.uid);
  if (!silent) {
    toast(
      `已加入「${prompt.name || prompt.id}」${snapped ? '，紧贴在同名条目之后' : ''}。`,
      'success',
    );
  }
}

function duplicateEntry(uidValue) {
  const d = activeDraft();
  const entry = d?.entries.find(e => e.uid === uidValue);
  if (!entry) return;
  if (isSpecialId(entry.prompt.id)) {
    toast('特殊条目（系统/占位）不能重复，否则保存时会被拒绝。', 'warn');
    return;
  }
  pushHistory(d, '复制条目');
  const copy = makeEntry(entry.prompt, entry.source);
  copy.original = clone(entry.original);
  copy.origin = entry.origin;
  const idx = d.entries.indexOf(entry);
  d.entries.splice(idx + 1, 0, copy);
  state.ui.selUid = copy.uid;
  touch(d);
  render();
}

function deleteEntry(uidValue) {
  const d = activeDraft();
  const idx = d?.entries.findIndex(e => e.uid === uidValue);
  if (!d || idx < 0) return;
  const entry = d.entries[idx];
  const isRequired = ['chatHistory', 'main'].includes(entry.prompt.id);
  const doDelete = () => {
    pushHistory(d, '删除条目');
    d.entries.splice(idx, 1);
    if (state.ui.selUid === uidValue) state.ui.selUid = null;
    touch(d);
    render();
    if (isNarrow() && state.ui.narrowPane === 'right') setNarrowPane('center');
  };
  if (isRequired) {
    confirmDialog(
      '删除关键条目',
      `「${entry.prompt.name}」是预设运行所必需的（${entry.prompt.id}）。删除后预设可能无法正常工作，仍要删除吗？`,
      '仍然删除',
    ).then(ok => ok && doDelete());
  } else {
    doDelete();
  }
}

function moveEntry(uidValue, delta) {
  const d = activeDraft();
  const idx = d?.entries.findIndex(e => e.uid === uidValue);
  if (!d || idx < 0) return;
  const to = idx + delta;
  if (to < 0 || to >= d.entries.length) return;
  pushHistory(d, '调整顺序');
  const [entry] = d.entries.splice(idx, 1);
  d.entries.splice(to, 0, entry);
  touch(d);
  render();
  scrollEntryIntoView(uidValue);
}

function moveToIndex(uidValue, targetIndex) {
  const d = activeDraft();
  const idx = d?.entries.findIndex(e => e.uid === uidValue);
  if (!d || idx < 0) return;
  const to = Math.max(0, Math.min(d.entries.length - 1, targetIndex));
  if (to === idx) return;
  pushHistory(d, '调整顺序');
  const [entry] = d.entries.splice(idx, 1);
  d.entries.splice(to, 0, entry);
  touch(d);
  render();
  scrollEntryIntoView(uidValue);
}

function showMoveToDialog(uidValue) {
  const d = activeDraft();
  const idx = d?.entries.findIndex(e => e.uid === uidValue);
  if (!d || idx < 0) return;
  const entry = d.entries[idx];
  const total = d.entries.length;
  const currentPos = idx + 1;

  const body = `
    <div style="display:flex; flex-direction:column; gap:12px;">
      <div class="pst-note">调整条目：<b>${esc(entry.prompt.name || entry.prompt.id)}</b>（当前在第 <b>${currentPos}</b> / ${total} 位）</div>
      <div style="display:flex; align-items:center; gap:8px;">
        <span>跳转至序号：</span>
        <input class="pst-input" id="pst-move-target-input" type="number" min="1" max="${total}" value="${currentPos}" style="width:100px; text-align:center;">
        <span class="pst-muted">（1 ~ ${total}）</span>
      </div>
      <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:4px;">
        <button type="button" class="pst-btn pst-btn-xs" data-quick-pos="1">置顶 (第 1 位)</button>
        <button type="button" class="pst-btn pst-btn-xs" data-quick-pos="${Math.max(1, currentPos - 5)}">-5 位</button>
        <button type="button" class="pst-btn pst-btn-xs" data-quick-pos="${Math.min(total, currentPos + 5)}">+5 位</button>
        <button type="button" class="pst-btn pst-btn-xs" data-quick-pos="${total}">置底 (第 ${total} 位)</button>
      </div>
    </div>`;

  const { bodyEl, close } = openModal({
    title: '调整条目位置',
    subtitle: '直接输入序号或选择快捷选项精准调整顺序',
    width: 460,
    body,
    actions: [
      { label: '取消' },
      {
        label: '确定移动',
        kind: 'primary',
        onClick: () => {
          const inp = bodyEl.querySelector('#pst-move-target-input');
          const targetPos = parseInt(inp?.value, 10);
          if (Number.isFinite(targetPos) && targetPos >= 1 && targetPos <= total) {
            moveToIndex(uidValue, targetPos - 1);
            close();
          } else {
            toast(`请输入 1 ~ ${total} 之间的有效序号`, 'warn');
          }
        },
      },
    ],
  });

  const inp = bodyEl.querySelector('#pst-move-target-input');
  inp?.select();
  inp?.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const targetPos = parseInt(inp.value, 10);
      if (Number.isFinite(targetPos) && targetPos >= 1 && targetPos <= total) {
        moveToIndex(uidValue, targetPos - 1);
        close();
      }
    }
  });
  bodyEl.querySelectorAll('[data-quick-pos]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (inp) inp.value = btn.dataset.quickPos;
    });
  });
}

async function deletePresetByName(name) {
  if (!name || name === 'in_use') {
    toast('不能删除「当前使用中」的虚拟预设。', 'warn');
    return;
  }
  const ok = await confirmDialog(
    '删除预设',
    `确定要从酒馆中永久删除预设「${name}」？\n\n此操作不可撤销，正在编辑的草稿不受影响。`,
    '删除预设'
  );
  if (!ok) return;

  try {
    await TH.delete(name);
    presetCache.delete(name);
    state.presetNames = state.presetNames.filter(n => n !== name);
    if (state.ui.selPreset === name) {
      state.ui.selPreset = state.presetNames[0] || null;
    }
    if (state.ui.compareA === name) state.ui.compareA = '';
    if (state.ui.compareB === name) state.ui.compareB = '';
    persistNow();
    renderPresetsTab();
    renderCompareTab();
    toast(`已删除预设「${name}」。`, 'success');
  } catch (err) {
    toast(`删除预设失败：${err?.message || err}`, 'error');
  }
}

function reorderEntry(uidValue, toIndex) {
  const d = activeDraft();
  const idx = d?.entries.findIndex(e => e.uid === uidValue);
  if (!d || idx < 0) return;
  let to = Math.max(0, Math.min(d.entries.length, toIndex));
  if (to === idx || to === idx + 1) return;
  pushHistory(d, '拖拽排序');
  const [entry] = d.entries.splice(idx, 1);
  if (to > idx) to--;
  d.entries.splice(to, 0, entry);
  touch(d);
  render();
}

function updateEntryPrompt(uidValue, patch, { history = true, label = '编辑条目' } = {}) {
  const d = activeDraft();
  const entry = d?.entries.find(e => e.uid === uidValue);
  if (!entry) return;
  if (history) pushHistory(d, label);
  Object.assign(entry.prompt, patch);
  touch(d);
}

function revertEntry(uidValue) {
  const d = activeDraft();
  const entry = d?.entries.find(e => e.uid === uidValue);
  if (!entry || !entry.original) {
    toast('没有可还原的来源快照（可能来自本地缓存的精简数据）。', 'warn');
    return;
  }
  pushHistory(d, '还原条目');
  entry.prompt = clone(entry.original);
  touch(d);
  render();
  toast('已还原为来源版本。', 'info');
}

function conflictGroups(draft = activeDraft()) {
  if (!draft) return [];
  const map = new Map();
  draft.entries.forEach(e => {
    // 系统/占位条目按 ID 唯一，同名（如 main 与 nsfw 都叫 System Prompt）是合法的，不算冲突
    if (isSpecialId(e.prompt.id)) return;
    const key = normName(e.prompt.name) || e.prompt.id;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(e);
  });
  return [...map.entries()].filter(([, list]) => list.length > 1).map(([key, list]) => ({ key, entries: list }));
}

function mergeEntries(uidA, uidB, mode = 'concat', separator = '\n\n') {
  const d = activeDraft();
  const a = d?.entries.find(e => e.uid === uidA);
  const b = d?.entries.find(e => e.uid === uidB);
  if (!a || !b || a === b) return;
  if (isSpecialId(a.prompt.id) || isSpecialId(b.prompt.id)) {
    toast('特殊条目不能合并。', 'warn');
    return;
  }
  pushHistory(d, '合并同名条目');
  if (mode === 'last') {
    a.prompt.content = String(b.prompt.content ?? '');
  } else if (mode === 'concat') {
    const left = String(a.prompt.content ?? '').trimEnd();
    const right = String(b.prompt.content ?? '').trimStart();
    a.prompt.content = [left, right].filter(Boolean).join(separator);
  }
  if (b.prompt.enabled) a.prompt.enabled = true;
  a.origin = 'merged';
  a.mergeNote = `${a.source || '草稿'} + ${b.source || '草稿'}`;
  const idx = d.entries.indexOf(b);
  d.entries.splice(idx, 1);
  state.ui.selUid = a.uid;
  touch(d);
  render();
  toast('已合并两条同名条目。', 'success');
}

function dedupeByName() {
  const d = activeDraft();
  if (!d) return;
  const groups = conflictGroups(d);
  if (!groups.length) {
    toast('没有发现同名条目。', 'info');
    return;
  }
  confirmDialog(
    '按名称去重',
    `将保留每组的第一条（优先保留已启用的条目），删除其余 ${groups.reduce((n, g) => n + g.entries.length - 1, 0)} 条。可使用“撤销”恢复。`,
    '去重',
  ).then(ok => {
    if (!ok) return;
    pushHistory(d, '按名称去重');
    const remove = new Set();
    groups.forEach(g => {
      const ordered = [...g.entries].sort((x, y) => Number(y.prompt.enabled) - Number(x.prompt.enabled));
      ordered.slice(1).forEach(e => remove.add(e.uid));
    });
    d.entries = d.entries.filter(e => !remove.has(e.uid));
    if (!d.entries.some(e => e.uid === state.ui.selUid)) state.ui.selUid = null;
    touch(d);
    render();
    toast(`已删除 ${remove.size} 条重复条目。`, 'success');
  });
}

function missingSpecialIds(draft = activeDraft()) {
  if (!draft) return [];
  const present = new Set(draft.entries.map(e => e.prompt.id));
  return [...SYSTEM_IDS, ...PLACEHOLDER_IDS].filter(id => !present.has(id));
}

function fillMissingSpecials() {
  const d = activeDraft();
  if (!d) return;
  const missing = missingSpecialIds(d);
  if (!missing.length) {
    toast('系统与占位条目已经齐全。', 'info');
    return;
  }
  const candidates = [d.basePreset, 'in_use'].filter(Boolean);
  let source = null;
  let sourceName = '';
  for (const name of candidates) {
    try {
      const preset = presetCache.get(name, true);
      if (missing.some(id => (preset.prompts || []).some(p => p.id === id))) {
        source = preset;
        sourceName = name;
        break;
      }
    } catch (e) {
      /* try next */
    }
  }
  if (!source) {
    toast('当前底板里找不到缺失的占位条目，请从左侧其他预设手动加入。', 'warn');
    return;
  }
  const sourcePrompts = source.prompts || [];
  const additions = [];
  missing.forEach(id => {
    const p =
      sourcePrompts.find(x => x.id === id) || (source.prompts_unused || []).find(x => x.id === id);
    if (p) additions.push(p);
  });
  if (!additions.length) {
    toast('没有可补齐的条目。', 'warn');
    return;
  }
  pushHistory(d, '补齐占位条目');
  additions.forEach(p => {
    const srcIdx = sourcePrompts.findIndex(x => x.id === p.id);
    let insertAt = d.entries.length;
    if (srcIdx >= 0) {
      for (let k = srcIdx + 1; k < sourcePrompts.length; k++) {
        const idx = d.entries.findIndex(e => e.prompt.id === sourcePrompts[k].id);
        if (idx >= 0) {
          insertAt = idx;
          break;
        }
      }
    }
    d.entries.splice(insertAt, 0, makeEntry(p, sourceName));
  });
  touch(d);
  render();
  toast(`已从「${sourceName === 'in_use' ? '当前使用中' : sourceName}」补齐 ${additions.length} 个占位条目。`, 'success');
}

function clearDraft() {
  const d = activeDraft();
  if (!d) return;
  confirmDialog('清空草稿', `确定移除草稿中的全部 ${d.entries.length} 个条目？采样参数与扩展数据仍会保留。`, '清空').then(ok => {
    if (!ok) return;
    pushHistory(d, '清空草稿');
    d.entries = [];
    d.unused = [];
    state.ui.selUid = null;
    touch(d);
    render();
  });
}

/* ----------------------------- 预设构建 ----------------------------- */

function normalizePrompt(p) {
  const out = {
    id: String(p.id || uid()),
    name: String(p.name ?? '').trim() || '未命名条目',
    enabled: p.enabled !== false,
    role: ['system', 'user', 'assistant'].includes(p.role) ? p.role : 'system',
  };
  if (p.extra && typeof p.extra === 'object') out.extra = clone(p.extra);
  if (SYSTEM_IDS.includes(out.id)) {
    out.content = String(p.content ?? '');
  } else if (PLACEHOLDER_IDS.includes(out.id)) {
    if (out.id === 'dialogueExamples' || out.id === 'chatHistory') {
      out.position = { type: 'relative' };
    } else if (p.position?.type === 'in_chat') {
      out.position = {
        type: 'in_chat',
        depth: clampInt(p.position.depth, 0, 9999, 4),
        order: clampInt(p.position.order, 0, 99999, 100),
      };
    } else {
      out.position = { type: 'relative' };
    }
  } else {
    out.content = String(p.content ?? '');
    if (p.position?.type === 'in_chat') {
      out.position = {
        type: 'in_chat',
        depth: clampInt(p.position.depth, 0, 9999, 4),
        order: clampInt(p.position.order, 0, 99999, 100),
      };
    } else {
      out.position = { type: 'relative' };
    }
  }
  return out;
}

function buildPresetPayload(draft) {
  const errors = [];
  const warnings = [];
  const entries = draft.entries || [];
  if (!entries.length) errors.push('草稿里还没有任何条目。');

  const usedIds = new Set();
  const seenSpecial = new Set();
  const prompts = [];

  entries.forEach(entry => {
    const p = normalizePrompt(entry.prompt);
    if (!String(entry.prompt.name ?? '').trim()) warnings.push(`有条目缺少名称（ID: ${p.id}），保存时会用「未命名条目」。`);

    if (isSpecialId(p.id)) {
      if (seenSpecial.has(p.id)) {
        errors.push(`特殊条目重复：${p.name}（ID: ${p.id}）。系统/占位条目每种只能有一个。`);
        return;
      }
      seenSpecial.add(p.id);
      if (SYSTEM_IDS.includes(p.id) && !String(p.content ?? '').trim()) {
        warnings.push(`系统提示词「${p.name}」内容为空。`);
      }
    } else {
      if (usedIds.has(p.id)) p.id = uid();
      usedIds.add(p.id);
      if (!String(p.content ?? '').trim()) warnings.push(`条目「${p.name}」内容为空。`);
    }
    prompts.push(p);
  });

  if (!seenSpecial.has('chatHistory')) {
    errors.push('缺少「聊天记录」占位条目（chatHistory），预设无法正确插入对话。可在左侧任意完整预设中把它加回来。');
  }
  if (!seenSpecial.has('main')) warnings.push('缺少系统提示词 main，预设可能缺少主系统指令。');
  if (!seenSpecial.has('charDescription')) warnings.push('缺少角色描述占位条目（charDescription）。');

  const unused = [];
  (draft.unused || []).forEach(raw => {
    const p = normalizePrompt(raw);
    // 未使用区只保留普通条目：系统/占位条目已在主列表占位，放入 unused 只会造成歧义
    if (isSpecialId(p.id)) return;
    if (usedIds.has(p.id)) p.id = uid();
    usedIds.add(p.id);
    unused.push(p);
  });

  const settings = clone(draft.settings || defaultSettings());
  const extensions = clone(draft.extensions || { tavern_helper: { scripts: [], variables: {} } });

  return {
    preset: {
      settings,
      prompts,
      prompts_unused: unused,
      extensions,
    },
    errors,
    warnings,
  };
}

/* ----------------------------- 差异 ----------------------------- */

function diffLines(oldText, newText) {
  const A = String(oldText ?? '').split(/\r?\n/);
  const B = String(newText ?? '').split(/\r?\n/);
  let start = 0;
  while (start < A.length && start < B.length && A[start] === B[start]) start++;
  let endA = A.length - 1;
  let endB = B.length - 1;
  while (endA >= start && endB >= start && A[endA] === B[endB]) {
    endA--;
    endB--;
  }
  const midA = A.slice(start, endA + 1);
  const midB = B.slice(start, endB + 1);
  const ops = [];
  const pushCtx = line => ops.push({ t: 'ctx', s: line });

  if (midA.length * midB.length > 4_000_000) {
    midA.forEach(s => ops.push({ t: 'del', s }));
    midB.forEach(s => ops.push({ t: 'add', s }));
  } else {
    const n = midA.length;
    const m = midB.length;
    const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i][j] = midA[i] === midB[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (midA[i] === midB[j]) {
        pushCtx(midA[i]);
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        ops.push({ t: 'del', s: midA[i++] });
      } else {
        ops.push({ t: 'add', s: midB[j++] });
      }
    }
    while (i < n) ops.push({ t: 'del', s: midA[i++] });
    while (j < m) ops.push({ t: 'add', s: midB[j++] });
  }

  const result = [];
  for (let k = 0; k < start; k++) result.push({ t: 'ctx', s: A[k] });
  result.push(...ops);
  for (let k = endA + 1; k < A.length; k++) result.push({ t: 'ctx', s: A[k] });

  const stats = result.reduce(
    (acc, op) => {
      if (op.t === 'add') acc.add++;
      else if (op.t === 'del') acc.del++;
      else acc.same++;
      return acc;
    },
    { add: 0, del: 0, same: 0 },
  );
  return { ops: result, stats, oldLines: A.length, newLines: B.length };
}

function buildMergeSegments(oldText, newText) {
  const { ops } = diffLines(oldText, newText);
  const segments = [];
  let hunk = null;
  const flushHunk = () => {
    if (hunk) {
      segments.push(hunk);
      hunk = null;
    }
  };
  ops.forEach(op => {
    if (op.t === 'ctx') {
      flushHunk();
      const last = segments[segments.length - 1];
      if (last && last.type === 'ctx') last.text += '\n' + op.s;
      else segments.push({ type: 'ctx', text: op.s });
      return;
    }
    if (!hunk) hunk = { type: 'hunk', left: [], right: [] };
    if (op.t === 'del') hunk.left.push(op.s);
    else hunk.right.push(op.s);
  });
  flushHunk();
  return segments;
}

function composeMergeText(segments, choices = {}) {
  const lines = [];
  segments.forEach((segment, index) => {
    if (segment.type === 'ctx') {
      if (segment.text) lines.push(...segment.text.split('\n'));
      return;
    }
    const side = choices[index] === 'right' ? 'right' : 'left';
    const chosen = segment[side];
    if (Array.isArray(chosen)) {
      lines.push(...chosen);
    }
  });
  return lines.join('\n');
}

function comparePresets(nameA, nameB) {
  const A = presetCache.get(nameA, true);
  const B = presetCache.get(nameB, true);
  const index = preset => {
    const map = new Map();
    (preset.prompts || []).forEach(p => {
      const key = normName(p.name) || p.id;
      if (!map.has(key)) map.set(key, p);
    });
    return map;
  };
  const mapA = index(A);
  const mapB = index(B);
  const onlyA = [];
  const onlyB = [];
  const changed = [];
  const same = [];
  mapA.forEach((p, key) => {
    if (!mapB.has(key)) {
      onlyA.push(p);
      return;
    }
    const q = mapB.get(key);
    const reasons = [];
    if (String(p.content ?? '') !== String(q.content ?? '')) reasons.push('内容');
    if (String(p.role ?? '') !== String(q.role ?? '')) reasons.push('角色');
    if (Boolean(p.enabled) !== Boolean(q.enabled)) reasons.push('启停');
    if (JSON.stringify(p.position || {}) !== JSON.stringify(q.position || {})) reasons.push('位置');
    if (reasons.length) changed.push({ a: p, b: q, reasons });
    else same.push(p);
  });
  mapB.forEach((p, key) => {
    if (!mapA.has(key)) onlyB.push(p);
  });
  const settingsKeys = [
    'temperature',
    'top_p',
    'frequency_penalty',
    'presence_penalty',
    'repetition_penalty',
    'min_p',
    'top_k',
    'max_context',
    'max_completion_tokens',
    'should_stream',
  ];
  const settingsDiff = settingsKeys
    .filter(k => String(A.settings?.[k]) !== String(B.settings?.[k]))
    .map(k => ({ key: k, a: A.settings?.[k], b: B.settings?.[k] }));
  return {
    nameA,
    nameB,
    onlyA,
    onlyB,
    changed,
    same,
    settingsDiff,
    totalA: A.prompts.length,
    totalB: B.prompts.length,
  };
}

/* ----------------------------- 保存 ----------------------------- */

async function savePresetTo(name, mode, options = {}) {
  const d = activeDraft();
  if (!d) return false;
  const { preset, errors, warnings } = buildPresetPayload(d);
  if (errors.length) {
    toast('无法保存：' + errors[0], 'error');
    return false;
  }
  state.busy = '正在保存…';
  renderStatus();
  try {
    if (mode === 'in_use') {
      await TH.replace('in_use', preset);
      toast('已应用到当前使用中的预设（尚未写回预设文件）。', 'success');
    } else if (mode === 'new') {
      const exists = state.presetNames.includes(name) && name !== 'in_use';
      if (exists) {
        const ok = await confirmDialog('覆盖同名预设', `已存在名为「${name}」的预设，要覆盖它吗？`, '覆盖保存');
        if (!ok) {
          state.busy = '';
          renderStatus();
          return false;
        }
        await TH.createOrReplace(name, preset);
      } else {
        const created = await TH.create(name, preset);
        if (created === false) {
          const ok = await confirmDialog('覆盖同名预设', `酒馆中已存在名为「${name}」的预设，要覆盖它吗？`, '覆盖保存');
          if (!ok) {
            state.busy = '';
            renderStatus();
            return false;
          }
            await TH.createOrReplace(name, preset);
        }
      }
      if (!state.presetNames.includes(name)) state.presetNames.push(name);
      state.ui.selPreset = name;
      toast(`已保存为新预设「${name}」。可在酒馆预设列表中切换使用。`, 'success');
    } else if (mode === 'overwrite') {
      await TH.replace(name, preset);
      toast(`已覆盖预设「${name}」。`, 'success');
    }
    if (mode === 'in_use') d.appliedAt = now();
    else d.savedAt = now();
    d.updatedAt = now();
    presetCache.clear();
    refreshPresetNames();
    persistNow();
    render();
    if (warnings.length) {
      toast(`保存成功；有 ${warnings.length} 条提示：${warnings[0]}`, 'warn');
    }
    if (options.loadAfter && mode !== 'in_use' && name) {
      try {
        const loaded = TH.load(name);
        if (loaded) toast(`已切换到「${name}」。`, 'info');
      } catch (err) {
        console.warn('[预设缝合台] 切换预设失败', err);
      }
    }
    return true;
  } catch (err) {
    console.error('[预设缝合台] 保存失败', err);
    toast('保存失败：' + (err?.message || err), 'error');
    return false;
  } finally {
    state.busy = '';
    renderStatus();
  }
}


/* =========================================================================
 * 预设缝合台 · 界面与交互
 * ========================================================================= */

const CSS = ":host,\n.pst-shell {\n  --pst-bg: #0d1118;\n  --pst-bg2: #111722;\n  --pst-panel: #121722;\n  --pst-elev: #171e2b;\n  --pst-elev2: #1c2434;\n  --pst-border: #263044;\n  --pst-border-soft: #1d2534;\n  --pst-text: #e8ecf5;\n  --pst-muted: #8a94a9;\n  --pst-dim: #626d82;\n  --pst-accent: #7f9dff;\n  --pst-accent-soft: rgba(127, 157, 255, 0.14);\n  --pst-violet: #a78bfa;\n  --pst-green: #4ade80;\n  --pst-amber: #f5b547;\n  --pst-red: #f87171;\n  --pst-radius: 12px;\n  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', 'PingFang SC', 'Hiragino Sans GB', sans-serif;\n  font-size: 13px;\n  line-height: 1.45;\n  color: var(--pst-text);\n  -webkit-font-smoothing: antialiased;\n}\n\n* {\n  box-sizing: border-box;\n}\n\nbutton,\ninput,\nselect,\ntextarea {\n  font: inherit;\n  color: inherit;\n}\n\nbutton {\n  cursor: pointer;\n}\n\nbutton:disabled {\n  cursor: not-allowed;\n  opacity: 0.42;\n}\n\n/* ---------------- shell ---------------- */\n\n.pst-shell {\n  position: fixed;\n  inset: 0;\n  z-index: 2147482990;\n  display: grid;\n  place-items: center;\n  pointer-events: none;\n}\n\n.pst-shell * {\n  pointer-events: auto;\n}\n\n.pst-backdrop {\n  position: fixed;\n  inset: 0;\n  background: radial-gradient(circle at 50% 20%, rgba(30, 40, 66, 0.42), rgba(4, 6, 10, 0.78));\n  backdrop-filter: blur(4px);\n  display: none;\n}\n\n.pst-panel {\n  position: relative;\n  width: min(1500px, calc(100vw - 44px));\n  height: min(940px, calc(100vh - 44px));\n  display: none;\n  flex-direction: column;\n  overflow: hidden;\n  border-radius: 16px;\n  border: 1px solid rgba(127, 157, 255, 0.16);\n  background:\n    radial-gradient(1200px 500px at 12% -10%, rgba(84, 111, 190, 0.16), transparent 60%),\n    radial-gradient(900px 480px at 100% 0%, rgba(126, 88, 190, 0.1), transparent 55%),\n    linear-gradient(180deg, #131926 0%, #0e1320 100%);\n  box-shadow:\n    0 40px 120px rgba(0, 0, 0, 0.62),\n    0 0 0 1px rgba(255, 255, 255, 0.03) inset;\n}\n\n.pst-shell.is-open .pst-backdrop {\n  display: block;\n}\n\n.pst-shell.is-open .pst-panel {\n  display: flex;\n}\n\n/* ---------------- launcher ---------------- */\n\n.pst-launcher {\n  position: fixed;\n  right: 16px;\n  bottom: 148px;\n  display: none;\n  align-items: center;\n  gap: 6px;\n  height: 38px;\n  padding: 0 12px 0 10px;\n  border-radius: 999px;\n  border: 1px solid rgba(127, 157, 255, 0.28);\n  background: linear-gradient(180deg, #1b2438, #121826);\n  color: #dfe6ff;\n  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);\n  letter-spacing: 0.02em;\n  transition: transform 0.15s ease, box-shadow 0.15s ease;\n}\n\n.pst-shell.pst-entry-float:not(.is-open) .pst-launcher {\n  display: inline-flex;\n}\n\n.pst-shell[data-float-side='left'] .pst-launcher {\n  left: 16px;\n  right: auto;\n}\n\n.pst-launcher:hover {\n  transform: translateY(-1px);\n  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.5);\n}\n\n.pst-launcher-icon {\n  font-size: 15px;\n}\n\n.pst-launcher-text {\n  font-size: 12px;\n}\n\n/* ---------------- header ---------------- */\n\n.pst-header {\n  flex: none;\n  display: flex;\n  align-items: center;\n  gap: 18px;\n  padding: 12px 16px;\n  border-bottom: 1px solid var(--pst-border-soft);\n  background: rgba(13, 17, 24, 0.55);\n  backdrop-filter: blur(8px);\n}\n\n.pst-brand {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  min-width: 210px;\n}\n\n.pst-logo {\n  width: 34px;\n  height: 34px;\n  display: grid;\n  place-items: center;\n  border-radius: 10px;\n  background: linear-gradient(135deg, rgba(127, 157, 255, 0.9), rgba(167, 139, 250, 0.9));\n  color: #0b1020;\n  font-weight: 800;\n  font-size: 16px;\n  box-shadow: 0 6px 18px rgba(88, 110, 200, 0.35);\n}\n\n.pst-title {\n  font-size: 14px;\n  font-weight: 650;\n  letter-spacing: 0.02em;\n}\n\n.pst-ver {\n  font-size: 10px;\n  font-weight: 500;\n  color: var(--pst-dim);\n  margin-left: 4px;\n}\n\n.pst-sub {\n  font-size: 11px;\n  color: var(--pst-muted);\n  margin-top: 1px;\n}\n\n.pst-header-mid {\n  flex: 1;\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  min-width: 0;\n}\n\n.pst-draft-name {\n  max-width: 420px;\n  font-weight: 600;\n  background: rgba(255, 255, 255, 0.03);\n  border-color: transparent;\n}\n\n.pst-draft-name:hover {\n  border-color: var(--pst-border);\n}\n\n.pst-save-state {\n  flex: none;\n  font-size: 11px;\n  color: var(--pst-green);\n  padding: 2px 8px;\n  border-radius: 999px;\n  background: rgba(74, 222, 128, 0.08);\n  border: 1px solid rgba(74, 222, 128, 0.18);\n}\n\n.pst-save-state.dirty {\n  color: var(--pst-amber);\n  background: rgba(245, 181, 71, 0.08);\n  border-color: rgba(245, 181, 71, 0.2);\n}\n\n.pst-header-actions {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n}\n\n.pst-narrow-tabs {\n  display: none;\n  gap: 4px;\n  margin-right: 4px;\n}\n\n.pst-save-full {\n  display: inline;\n}\n\n.pst-save-short {\n  display: none;\n}\n\n.pst-mobile-head,\n.pst-mobile-bar,\n.pst-mobile-back {\n  display: none;\n}\n\n/* ---------------- buttons & fields ---------------- */\n\n.pst-btn {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 5px;\n  height: 30px;\n  padding: 0 12px;\n  border-radius: 8px;\n  border: 1px solid var(--pst-border);\n  background: linear-gradient(180deg, #1a2232, #151c2a);\n  color: var(--pst-text);\n  font-size: 12px;\n  white-space: nowrap;\n  transition: background 0.14s ease, border-color 0.14s ease, transform 0.1s ease;\n}\n\n.pst-btn:hover:not(:disabled) {\n  border-color: #35425c;\n  background: linear-gradient(180deg, #1f283b, #18202f);\n}\n\n.pst-btn:active:not(:disabled) {\n  transform: translateY(1px);\n}\n\n.pst-btn-primary {\n  border-color: rgba(127, 157, 255, 0.45);\n  background: linear-gradient(180deg, #6f8dfa, #5a77e6);\n  color: #0a1020;\n  font-weight: 650;\n}\n\n.pst-btn-primary:hover:not(:disabled) {\n  background: linear-gradient(180deg, #82a0ff, #6a86f0);\n  border-color: rgba(160, 184, 255, 0.7);\n}\n\n.pst-btn-danger,\n.pst-btn.danger {\n  color: #ffb4b4;\n  border-color: rgba(248, 113, 113, 0.28);\n  background: rgba(248, 113, 113, 0.08);\n}\n\n.pst-btn.danger:hover:not(:disabled) {\n  background: rgba(248, 113, 113, 0.14);\n}\n\n.pst-btn-sm {\n  height: 26px;\n  padding: 0 9px;\n  font-size: 11.5px;\n}\n\n.pst-btn-xs {\n  height: 23px;\n  padding: 0 8px;\n  font-size: 11px;\n  border-radius: 6px;\n}\n\n.pst-icon-btn {\n  width: 28px;\n  height: 28px;\n  flex: none;\n  display: inline-grid;\n  place-items: center;\n  border-radius: 7px;\n  border: 1px solid transparent;\n  background: transparent;\n  color: var(--pst-muted);\n  font-size: 13px;\n  line-height: 1;\n}\n\n.pst-icon-btn:hover:not(:disabled) {\n  color: var(--pst-text);\n  background: rgba(255, 255, 255, 0.05);\n  border-color: var(--pst-border-soft);\n}\n\n.pst-icon-btn.danger:hover:not(:disabled) {\n  color: var(--pst-red);\n  background: rgba(248, 113, 113, 0.1);\n}\n\n.pst-mini-btn {\n  width: 22px;\n  height: 22px;\n  display: inline-grid;\n  place-items: center;\n  border: 1px solid transparent;\n  border-radius: 5px;\n  background: transparent;\n  color: var(--pst-dim);\n  font-size: 11px;\n}\n\n.pst-mini-btn:hover {\n  color: var(--pst-text);\n  background: rgba(255, 255, 255, 0.07);\n}\n\n.pst-mini-btn.danger:hover {\n  color: var(--pst-red);\n}\n\n.pst-input,\n.pst-select {\n  height: 30px;\n  width: 100%;\n  min-width: 0;\n  padding: 0 9px;\n  border-radius: 7px;\n  border: 1px solid var(--pst-border);\n  background: #0e1420;\n  color: var(--pst-text);\n  outline: none;\n  transition: border-color 0.14s ease, box-shadow 0.14s ease;\n}\n\n.pst-input:focus,\n.pst-select:focus,\n.pst-content:focus {\n  border-color: rgba(127, 157, 255, 0.55);\n  box-shadow: 0 0 0 3px rgba(127, 157, 255, 0.1);\n}\n\n.pst-input::placeholder {\n  color: var(--pst-dim);\n}\n\n.pst-select {\n  appearance: none;\n  background-image: linear-gradient(45deg, transparent 50%, var(--pst-muted) 50%),\n    linear-gradient(135deg, var(--pst-muted) 50%, transparent 50%);\n  background-position: calc(100% - 14px) 13px, calc(100% - 9px) 13px;\n  background-size: 5px 5px, 5px 5px;\n  background-repeat: no-repeat;\n  padding-right: 24px;\n}\n\n.pst-check-row {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  color: var(--pst-muted);\n  font-size: 12px;\n}\n\n.pst-check-row input[type='checkbox'] {\n  accent-color: var(--pst-accent);\n}\n\n/* ---------------- body ---------------- */\n\n.pst-body {\n  flex: 1;\n  min-height: 0;\n  display: grid;\n  grid-template-columns: 296px minmax(0, 1fr) 376px;\n}\n\n.pst-left {\n  min-width: 0;\n  min-height: 0;\n  display: flex;\n  flex-direction: column;\n  border-right: 1px solid var(--pst-border-soft);\n  background: rgba(9, 13, 20, 0.3);\n}\n\n.pst-tabs {\n  flex: none;\n  display: flex;\n  gap: 2px;\n  padding: 8px 10px 0;\n  border-bottom: 1px solid var(--pst-border-soft);\n}\n\n.pst-tab {\n  flex: 1;\n  height: 32px;\n  border: 0;\n  border-bottom: 2px solid transparent;\n  background: transparent;\n  color: var(--pst-muted);\n  font-size: 12px;\n  font-weight: 550;\n}\n\n.pst-tab:hover {\n  color: var(--pst-text);\n}\n\n.pst-tab.active {\n  color: #dfe6ff;\n  border-bottom-color: var(--pst-accent);\n}\n\n.pst-left-body {\n  flex: 1;\n  min-height: 0;\n  overflow-y: auto;\n  padding: 10px;\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n}\n\n.pst-center {\n  min-width: 0;\n  min-height: 0;\n  display: flex;\n  flex-direction: column;\n}\n\n.pst-center-toolbar {\n  flex: none;\n  padding: 10px 12px 8px;\n  border-bottom: 1px solid var(--pst-border-soft);\n  background: rgba(10, 14, 22, 0.28);\n}\n\n.pst-right {\n  min-width: 0;\n  min-height: 0;\n  overflow-y: auto;\n  border-left: 1px solid var(--pst-border-soft);\n  background: rgba(9, 13, 20, 0.24);\n}\n\n/* ---------------- left / presets ---------------- */\n\n.pst-pane-head {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  flex: none;\n}\n\n.pst-preset-list {\n  flex: none;\n  max-height: 190px;\n  overflow-y: auto;\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n  padding: 3px;\n  border: 1px solid var(--pst-border-soft);\n  border-radius: 9px;\n  background: rgba(0, 0, 0, 0.14);\n}\n\n.pst-preset {\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  height: 28px;\n  padding: 0 6px 0 8px;\n  border-radius: 6px;\n  color: var(--pst-muted);\n  cursor: pointer;\n  border: 1px solid transparent;\n}\n\n.pst-preset:hover {\n  background: rgba(255, 255, 255, 0.04);\n  color: var(--pst-text);\n}\n\n.pst-preset.active {\n  background: var(--pst-accent-soft);\n  border-color: rgba(127, 157, 255, 0.22);\n  color: #e3e9ff;\n}\n\n.pst-preset-dot {\n  width: 5px;\n  height: 5px;\n  border-radius: 50%;\n  background: #3b4a63;\n  flex: none;\n}\n\n.pst-preset.active .pst-preset-dot {\n  background: var(--pst-accent);\n  box-shadow: 0 0 8px rgba(127, 157, 255, 0.7);\n}\n\n.pst-preset-name {\n  flex: 1;\n  min-width: 0;\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n  font-size: 12px;\n}\n\n.pst-preset-ops {\n  flex: none;\n  display: none;\n  gap: 2px;\n}\n\n.pst-preset:hover .pst-preset-ops,\n.pst-preset.active .pst-preset-ops {\n  display: flex;\n}\n\n.pst-mini-badge {\n  flex: none;\n  font-size: 9.5px;\n  padding: 1px 5px;\n  border-radius: 999px;\n  color: var(--pst-green);\n  background: rgba(74, 222, 128, 0.09);\n  border: 1px solid rgba(74, 222, 128, 0.16);\n  white-space: nowrap;\n}\n\n.pst-source-head {\n  flex: none;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  padding-top: 2px;\n}\n\n.pst-source-title {\n  flex: 1;\n  min-width: 0;\n  font-weight: 600;\n  font-size: 12.5px;\n  color: #dbe2f4;\n}\n\n.pst-source-actions {\n  display: flex;\n  gap: 4px;\n  flex: none;\n}\n\n.pst-filters {\n  flex: none;\n  display: flex;\n  flex-wrap: wrap;\n  gap: 4px;\n}\n\n.pst-chip {\n  height: 22px;\n  padding: 0 8px;\n  border-radius: 999px;\n  border: 1px solid var(--pst-border-soft);\n  background: transparent;\n  color: var(--pst-muted);\n  font-size: 10.5px;\n}\n\n.pst-chip:hover {\n  color: var(--pst-text);\n  border-color: var(--pst-border);\n}\n\n.pst-chip.active {\n  color: #dbe4ff;\n  background: rgba(127, 157, 255, 0.12);\n  border-color: rgba(127, 157, 255, 0.3);\n}\n\n.pst-source-entries {\n  flex: 1;\n  min-height: 120px;\n  overflow-y: auto;\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n  border-top: 1px solid var(--pst-border-soft);\n  padding-top: 6px;\n}\n\n.pst-entry-row {\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  padding: 5px 4px 5px 6px;\n  border-radius: 7px;\n  cursor: pointer;\n  border: 1px solid transparent;\n}\n\n.pst-entry-row:hover {\n  background: rgba(255, 255, 255, 0.04);\n  border-color: var(--pst-border-soft);\n}\n\n.pst-entry-row.disabled {\n  opacity: 0.5;\n}\n\n.pst-entry-row.dragging {\n  opacity: 0.4;\n}\n\n.pst-dot {\n  width: 6px;\n  height: 6px;\n  border-radius: 50%;\n  background: #354157;\n  flex: none;\n}\n\n.pst-dot.on {\n  background: #4f8f77;\n}\n\n.pst-entry-main {\n  flex: 1;\n  min-width: 0;\n}\n\n.pst-entry-name {\n  font-size: 12px;\n  color: #d9dfef;\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n\n.pst-entry-meta {\n  font-size: 10px;\n  color: var(--pst-dim);\n  margin-top: 1px;\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n\n.pst-add-btn {\n  flex: none;\n  width: 22px;\n  height: 22px;\n  border-radius: 5px;\n  border: 1px solid var(--pst-border);\n  background: rgba(127, 157, 255, 0.06);\n  color: #a9bcff;\n  font-size: 13px;\n  line-height: 1;\n  opacity: 0.4;\n  transition: opacity 0.12s ease;\n}\n\n.pst-entry-row:hover .pst-add-btn {\n  opacity: 1;\n}\n\n.pst-add-btn:hover {\n  background: rgba(127, 157, 255, 0.18);\n}\n\n.pst-empty-small {\n  padding: 18px 10px;\n  text-align: center;\n  color: var(--pst-dim);\n  font-size: 11.5px;\n  line-height: 1.7;\n}\n\n/* ---------------- center ---------------- */\n\n.pst-toolbar-left {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  flex-wrap: wrap;\n}\n\n.pst-stats {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  flex-wrap: wrap;\n}\n\n.pst-stat {\n  font-size: 11px;\n  color: var(--pst-muted);\n  padding: 2px 7px;\n  border-radius: 6px;\n  background: rgba(255, 255, 255, 0.035);\n  border: 1px solid var(--pst-border-soft);\n  white-space: nowrap;\n}\n\n.pst-stat b {\n  color: #dce3f5;\n  font-weight: 600;\n}\n\n.pst-stat.warn {\n  color: #ffd08a;\n  border-color: rgba(245, 181, 71, 0.24);\n  background: rgba(245, 181, 71, 0.07);\n}\n\n.pst-toolbar-actions {\n  margin-left: auto;\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  flex-wrap: wrap;\n  justify-content: flex-end;\n}\n\n.pst-filter-input {\n  width: 150px;\n  height: 26px;\n  font-size: 11.5px;\n}\n\n.pst-draft-list {\n  flex: 1;\n  min-height: 0;\n  overflow-y: auto;\n  padding: 8px 10px 24px;\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n}\n\n.pst-draft-list.drop-end::after {\n  content: '';\n  display: block;\n  height: 3px;\n  border-radius: 2px;\n  background: var(--pst-accent);\n  margin-top: 2px;\n}\n\n.pst-draft-row {\n  position: relative;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  padding: 7px 6px 7px 8px;\n  border-radius: 9px;\n  border: 1px solid var(--pst-border-soft);\n  background: linear-gradient(180deg, rgba(26, 33, 47, 0.55), rgba(18, 24, 36, 0.5));\n  transition: border-color 0.12s ease, background 0.12s ease;\n  cursor: pointer;\n}\n\n.pst-draft-row:hover {\n  border-color: #313d55;\n  background: linear-gradient(180deg, rgba(31, 39, 56, 0.7), rgba(21, 28, 42, 0.62));\n}\n\n.pst-draft-row.selected {\n  border-color: rgba(127, 157, 255, 0.55);\n  background: linear-gradient(180deg, rgba(45, 58, 92, 0.6), rgba(24, 32, 50, 0.66));\n  box-shadow: 0 0 0 1px rgba(127, 157, 255, 0.14) inset;\n}\n\n.pst-draft-row.disabled {\n  opacity: 0.55;\n}\n\n.pst-draft-row.dragging {\n  opacity: 0.35;\n}\n\n.pst-draft-row.drop-before::before,\n.pst-draft-row.drop-after::after {\n  content: '';\n  position: absolute;\n  left: 6px;\n  right: 6px;\n  height: 2px;\n  border-radius: 2px;\n  background: var(--pst-accent);\n  box-shadow: 0 0 8px rgba(127, 157, 255, 0.8);\n}\n\n.pst-draft-row.drop-before::before {\n  top: -3px;\n}\n\n.pst-draft-row.drop-after::after {\n  bottom: -3px;\n}\n\n.pst-grip {\n  flex: none;\n  width: 12px;\n  color: #43506a;\n  font-size: 10px;\n  letter-spacing: -2px;\n  cursor: grab;\n  user-select: none;\n}\n\n.pst-index {\n  flex: none;\n  width: 22px;\n  font-size: 10px;\n  color: var(--pst-dim);\n  font-variant-numeric: tabular-nums;\n  text-align: right;\n}\n\n.pst-switch {\n  flex: none;\n  position: relative;\n  width: 26px;\n  height: 15px;\n  display: inline-block;\n  cursor: pointer;\n}\n\n.pst-switch input {\n  position: absolute;\n  opacity: 0;\n  width: 0;\n  height: 0;\n}\n\n.pst-switch-track {\n  position: absolute;\n  inset: 0;\n  border-radius: 999px;\n  background: #2a3448;\n  border: 1px solid #35425a;\n  transition: background 0.15s ease, border-color 0.15s ease;\n}\n\n.pst-switch-track::after {\n  content: '';\n  position: absolute;\n  top: 1px;\n  left: 1px;\n  width: 11px;\n  height: 11px;\n  border-radius: 50%;\n  background: #8b96ad;\n  transition: transform 0.15s ease, background 0.15s ease;\n}\n\n.pst-switch input:checked + .pst-switch-track {\n  background: rgba(94, 124, 235, 0.6);\n  border-color: rgba(127, 157, 255, 0.7);\n}\n\n.pst-switch input:checked + .pst-switch-track::after {\n  transform: translateX(11px);\n  background: #e8eeff;\n}\n\n.pst-row-main {\n  flex: 1;\n  min-width: 0;\n}\n\n.pst-row-name {\n  display: flex;\n  align-items: center;\n  gap: 5px;\n  min-width: 0;\n  flex-wrap: wrap;\n}\n\n.pst-name-text {\n  font-size: 12.5px;\n  color: #e2e8f6;\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n  max-width: 100%;\n}\n\n.pst-src-badge {\n  flex: none;\n  display: inline-block;\n  max-width: 86px;\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n  font-size: 9.5px;\n  padding: 1px 5px;\n  border-radius: 4px;\n  color: #9fb4ff;\n  background: rgba(127, 157, 255, 0.1);\n  border: 1px solid rgba(127, 157, 255, 0.16);\n}\n\n.pst-src-badge.blank {\n  color: #9aa4b8;\n  background: rgba(154, 164, 184, 0.08);\n  border-color: rgba(154, 164, 184, 0.14);\n}\n\n.pst-type-badge {\n  flex: none;\n  font-size: 9.5px;\n  padding: 1px 5px;\n  border-radius: 4px;\n  color: #c4b5fd;\n  background: rgba(167, 139, 250, 0.1);\n  border: 1px solid rgba(167, 139, 250, 0.18);\n}\n\n.pst-type-badge.big {\n  font-size: 10px;\n  padding: 2px 7px;\n}\n\n.pst-flag {\n  flex: none;\n  font-size: 9.5px;\n  padding: 1px 5px;\n  border-radius: 4px;\n}\n\n.pst-flag.changed {\n  color: #fcd34d;\n  background: rgba(245, 181, 71, 0.09);\n}\n\n.pst-flag.dup {\n  color: #fca5a5;\n  background: rgba(248, 113, 113, 0.09);\n}\n\n.pst-flag.empty {\n  color: #9aa4b8;\n  background: rgba(154, 164, 184, 0.08);\n}\n\n.pst-row-meta {\n  font-size: 10.5px;\n  color: var(--pst-dim);\n  margin-top: 2px;\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n\n.pst-row-actions {\n  flex: none;\n  display: flex;\n  gap: 1px;\n  opacity: 0;\n  transition: opacity 0.12s ease;\n}\n\n.pst-draft-row:hover .pst-row-actions,\n.pst-draft-row.selected .pst-row-actions {\n  opacity: 1;\n}\n\n/* ---------------- empty ---------------- */\n\n.pst-empty {\n  margin: auto;\n  max-width: 460px;\n  padding: 40px 20px;\n  text-align: center;\n}\n\n.pst-empty-icon {\n  font-size: 34px;\n  opacity: 0.75;\n  margin-bottom: 10px;\n}\n\n.pst-empty-title {\n  font-size: 16px;\n  font-weight: 650;\n  margin-bottom: 6px;\n}\n\n.pst-empty-text {\n  color: var(--pst-muted);\n  font-size: 12px;\n  line-height: 1.8;\n}\n\n.pst-empty-actions {\n  display: flex;\n  gap: 8px;\n  justify-content: center;\n  margin-top: 16px;\n  flex-wrap: wrap;\n}\n\n.pst-empty-hint {\n  margin-top: 12px;\n  font-size: 10.5px;\n  color: var(--pst-dim);\n}\n\n/* ---------------- inspector ---------------- */\n\n.pst-inspector {\n  padding: 12px;\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n}\n\n.pst-inspector-section {\n  display: flex;\n  flex-direction: column;\n  gap: 7px;\n  padding-bottom: 12px;\n  border-bottom: 1px solid var(--pst-border-soft);\n}\n\n.pst-inspector-section:last-child {\n  border-bottom: 0;\n  padding-bottom: 0;\n}\n\n.pst-section-title {\n  font-size: 11px;\n  font-weight: 650;\n  color: #c6d0e6;\n  letter-spacing: 0.02em;\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\n\n.pst-kv {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  font-size: 11.5px;\n  color: var(--pst-muted);\n}\n\n.pst-kv b {\n  color: #d8e0f2;\n  font-weight: 550;\n  max-width: 62%;\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n  text-align: right;\n}\n\n.pst-warn-text {\n  color: var(--pst-amber) !important;\n}\n\n.pst-settings-grid {\n  display: grid;\n  grid-template-columns: 1fr 1fr;\n  gap: 7px;\n}\n\n.pst-setting-field {\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  font-size: 10.5px;\n  color: var(--pst-dim);\n}\n\n.pst-setting-field .pst-input {\n  height: 27px;\n  font-size: 11.5px;\n}\n\n.pst-note {\n  font-size: 10.5px;\n  color: var(--pst-dim);\n  line-height: 1.65;\n}\n\n.pst-inspector-head {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  padding-bottom: 8px;\n  border-bottom: 1px solid var(--pst-border-soft);\n}\n\n.pst-inspector-title-wrap {\n  flex: 1;\n  min-width: 0;\n  display: flex;\n  align-items: center;\n  gap: 7px;\n}\n\n.pst-inspector-title {\n  font-size: 13px;\n  font-weight: 600;\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n\n.pst-form-row {\n  display: grid;\n  grid-template-columns: 40px 1fr;\n  align-items: center;\n  gap: 8px;\n}\n\n.pst-form-row > label {\n  font-size: 10.5px;\n  color: var(--pst-dim);\n}\n\n.pst-form-grid {\n  display: grid;\n  grid-template-columns: 1fr 1fr 64px;\n  gap: 7px;\n}\n\n.pst-form-grid.three {\n  grid-template-columns: 1fr 1fr 1fr;\n}\n\n.pst-form-field {\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  font-size: 10.5px;\n  color: var(--pst-dim);\n  min-width: 0;\n}\n\n.pst-form-field .pst-select,\n.pst-form-field .pst-input {\n  height: 27px;\n  font-size: 11.5px;\n}\n\n.pst-inline-check {\n  height: 27px;\n  display: flex;\n  align-items: center;\n}\n\n.pst-inline-check input {\n  accent-color: var(--pst-accent);\n  width: 15px;\n  height: 15px;\n}\n\n.pst-code {\n  display: inline-block;\n  max-width: 100%;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  font-family: 'Cascadia Code', Consolas, monospace;\n  font-size: 10.5px;\n  color: #93a3c4;\n  background: rgba(255, 255, 255, 0.035);\n  border: 1px solid var(--pst-border-soft);\n  border-radius: 5px;\n  padding: 3px 6px;\n  vertical-align: middle;\n}\n\n.pst-id-row {\n  grid-template-columns: 40px 1fr 22px;\n}\n\n.pst-content-section {\n  gap: 6px;\n}\n\n.pst-content-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n}\n\n.pst-content-stats {\n  font-size: 10px;\n  color: var(--pst-dim);\n  white-space: nowrap;\n}\n\n.pst-content {\n  width: 100%;\n  min-height: 320px;\n  max-height: 52vh;\n  resize: vertical;\n  padding: 10px;\n  border-radius: 8px;\n  border: 1px solid var(--pst-border);\n  background: #0b101a;\n  color: #dbe2f2;\n  font-family: 'Cascadia Code', 'Sarasa Mono SC', Consolas, monospace;\n  font-size: 12px;\n  line-height: 1.65;\n  outline: none;\n  white-space: pre-wrap;\n  tab-size: 2;\n}\n\n.pst-content-foot {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  font-size: 10px;\n  color: var(--pst-dim);\n}\n\n.pst-source-line {\n  min-width: 0;\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n\n.pst-diff-state {\n  flex: none;\n  color: #6f7d95;\n}\n\n.pst-diff-state.changed {\n  color: var(--pst-amber);\n}\n\n.pst-inspector-actions {\n  display: flex;\n  gap: 6px;\n  flex-wrap: wrap;\n}\n\n.pst-same-row {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  padding: 4px 0;\n  font-size: 11px;\n  color: var(--pst-muted);\n}\n\n.pst-same-row .pst-ellipsis {\n  flex: 1;\n}\n\n.pst-placeholder-note {\n  padding: 12px;\n  border-radius: 8px;\n  border: 1px dashed var(--pst-border);\n  color: var(--pst-dim);\n  font-size: 11.5px;\n  line-height: 1.7;\n  background: rgba(255, 255, 255, 0.015);\n}\n\n/* ---------------- status ---------------- */\n\n.pst-status {\n  flex: none;\n  height: 30px;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 10px;\n  padding: 0 14px;\n  border-top: 1px solid var(--pst-border-soft);\n  background: rgba(8, 11, 17, 0.6);\n  color: var(--pst-dim);\n  font-size: 10.5px;\n}\n\n.pst-status-right {\n  display: flex;\n  gap: 12px;\n  min-width: 0;\n  overflow: hidden;\n  white-space: nowrap;\n}\n\n/* ---------------- modal ---------------- */\n\n.pst-modal-layer {\n  position: fixed;\n  inset: 0;\n  z-index: 2147483001;\n  display: grid;\n  place-items: center;\n  padding: 24px;\n}\n\n.pst-modal-layer[hidden] {\n  display: none;\n}\n\n.pst-modal-backdrop {\n  position: fixed;\n  inset: 0;\n  background: rgba(2, 4, 8, 0.66);\n  backdrop-filter: blur(3px);\n}\n\n.pst-modal {\n  position: relative;\n  width: 100%;\n  max-height: calc(100vh - 64px);\n  display: flex;\n  flex-direction: column;\n  border-radius: 14px;\n  border: 1px solid var(--pst-border);\n  background: linear-gradient(180deg, #151b28, #10151f);\n  box-shadow: 0 30px 90px rgba(0, 0, 0, 0.6);\n  overflow: hidden;\n}\n\n.pst-modal-head {\n  flex: none;\n  display: flex;\n  align-items: flex-start;\n  justify-content: space-between;\n  gap: 10px;\n  padding: 14px 16px 10px;\n  border-bottom: 1px solid var(--pst-border-soft);\n}\n\n.pst-modal-title {\n  font-size: 14px;\n  font-weight: 650;\n}\n\n.pst-modal-sub {\n  margin-top: 3px;\n  font-size: 11px;\n  color: var(--pst-muted);\n}\n\n.pst-modal-body {\n  flex: 1;\n  min-height: 0;\n  overflow-y: auto;\n  padding: 14px 16px;\n}\n\n.pst-modal-actions {\n  flex: none;\n  display: flex;\n  justify-content: flex-end;\n  gap: 8px;\n  padding: 10px 16px;\n  border-top: 1px solid var(--pst-border-soft);\n  background: rgba(0, 0, 0, 0.16);\n}\n\n.pst-confirm-text {\n  color: #cfd7e8;\n  font-size: 12.5px;\n  line-height: 1.8;\n}\n\n/* ---------------- entry settings ---------------- */\n\n.pst-entry-options {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n}\n\n.pst-entry-option {\n  display: flex;\n  align-items: flex-start;\n  gap: 10px;\n  padding: 12px;\n  border-radius: 10px;\n  border: 1px solid var(--pst-border-soft);\n  background: rgba(255, 255, 255, 0.015);\n  cursor: pointer;\n}\n\n.pst-entry-option:hover {\n  border-color: var(--pst-border);\n  background: rgba(255, 255, 255, 0.03);\n}\n\n.pst-entry-option.active {\n  border-color: rgba(127, 157, 255, 0.4);\n  background: rgba(127, 157, 255, 0.07);\n}\n\n.pst-entry-option input[type='radio'],\n.pst-entry-option input[type='checkbox'] {\n  margin-top: 3px;\n  accent-color: var(--pst-accent);\n  flex: none;\n  width: 15px;\n  height: 15px;\n}\n\n.pst-entry-option-icon {\n  flex: none;\n  width: 30px;\n  height: 30px;\n  display: grid;\n  place-items: center;\n  border-radius: 8px;\n  border: 1px solid var(--pst-border-soft);\n  background: rgba(0, 0, 0, 0.18);\n  color: #b8c7ea;\n  font-size: 15px;\n}\n\n.pst-entry-option-text {\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n}\n\n.pst-entry-option-text b {\n  font-size: 12.5px;\n  color: #dfe6f6;\n}\n\n.pst-entry-option-text small {\n  font-size: 10.5px;\n  color: var(--pst-dim);\n  line-height: 1.6;\n}\n\n.pst-float-side {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  margin-top: 14px;\n  padding-top: 12px;\n  border-top: 1px solid var(--pst-border-soft);\n  font-size: 11.5px;\n  color: var(--pst-muted);\n}\n\n.pst-float-side.disabled {\n  opacity: 0.5;\n}\n\n.pst-side-btn {\n  height: 28px;\n  padding: 0 12px;\n  border-radius: 7px;\n  border: 1px solid var(--pst-border-soft);\n  background: rgba(255, 255, 255, 0.02);\n  color: var(--pst-muted);\n  font-size: 11px;\n}\n\n.pst-side-btn.active {\n  color: #dbe4ff;\n  border-color: rgba(127, 157, 255, 0.36);\n  background: rgba(127, 157, 255, 0.12);\n}\n\n.pst-side-btn:disabled {\n  cursor: not-allowed;\n  opacity: 0.55;\n}\n\n.pst-entry-note {\n  margin-top: 12px;\n  padding: 9px 11px;\n  border-radius: 8px;\n  border: 1px solid var(--pst-border-soft);\n  background: rgba(255, 255, 255, 0.02);\n  color: var(--pst-dim);\n  font-size: 10.5px;\n  line-height: 1.7;\n}\n\n/* ---------------- selective merge ---------------- */\n\n.pst-select-merge {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n}\n\n.pst-merge-help {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px;\n  font-size: 11px;\n  color: var(--pst-muted);\n}\n\n.pst-merge-count {\n  font-size: 10.5px;\n  color: var(--pst-accent);\n}\n\n.pst-merge-list {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  max-height: 58vh;\n  overflow-y: auto;\n  padding: 2px;\n}\n\n.pst-merge-context {\n  margin: 0;\n  padding: 5px 9px;\n  border-left: 2px solid var(--pst-border-soft);\n  color: var(--pst-dim);\n  font-family: 'Cascadia Code', 'Sarasa Mono SC', Consolas, monospace;\n  font-size: 11px;\n  line-height: 1.6;\n  white-space: pre-wrap;\n  word-break: break-word;\n}\n\n.pst-merge-gap {\n  padding: 2px 9px;\n  color: var(--pst-dim);\n  font-size: 10px;\n  text-align: center;\n  border-top: 1px dashed var(--pst-border-soft);\n  border-bottom: 1px dashed var(--pst-border-soft);\n}\n\n.pst-merge-hunk {\n  display: grid;\n  grid-template-columns: 1fr 1fr;\n  gap: 8px;\n}\n\n.pst-merge-side {\n  position: relative;\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  min-width: 0;\n  padding: 9px 9px 9px 26px;\n  border: 1px solid var(--pst-border-soft);\n  border-radius: 9px;\n  background: rgba(255, 255, 255, 0.015);\n  cursor: pointer;\n}\n\n.pst-merge-side:hover {\n  border-color: var(--pst-border);\n}\n\n.pst-merge-side.selected {\n  border-color: rgba(127, 157, 255, 0.45);\n  background: rgba(127, 157, 255, 0.07);\n}\n\n.pst-merge-side > input {\n  position: absolute;\n  top: 11px;\n  left: 9px;\n  width: 13px;\n  height: 13px;\n  margin: 0;\n  opacity: 0;\n  cursor: pointer;\n  z-index: 2;\n}\n\n.pst-merge-side::before {\n  content: '';\n  position: absolute;\n  top: 12px;\n  left: 10px;\n  width: 11px;\n  height: 11px;\n  border-radius: 50%;\n  border: 1px solid #4a5872;\n  background: rgba(0, 0, 0, 0.2);\n  pointer-events: none;\n}\n\n.pst-merge-side.selected::before {\n  border-color: var(--pst-accent);\n  background: var(--pst-accent);\n  box-shadow: inset 0 0 0 3px #101722;\n}\n\n.pst-merge-side-head {\n  font-size: 10px;\n  font-weight: 600;\n  color: var(--pst-muted);\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n\n.pst-merge-side.selected .pst-merge-side-head {\n  color: #cfdaff;\n}\n\n.pst-merge-pre {\n  margin: 0;\n  max-height: 220px;\n  overflow: auto;\n  padding: 7px 8px;\n  border-radius: 6px;\n  background: #0b101a;\n  color: #cfd8ea;\n  font-family: 'Cascadia Code', 'Sarasa Mono SC', Consolas, monospace;\n  font-size: 11px;\n  line-height: 1.55;\n  white-space: pre-wrap;\n  word-break: break-word;\n}\n\n.pst-merge-empty {\n  padding: 10px;\n  text-align: center;\n  color: var(--pst-dim);\n  font-size: 10.5px;\n}\n\n.pst-merge-quick {\n  display: flex;\n  justify-content: flex-end;\n  gap: 6px;\n  padding-top: 4px;\n  border-top: 1px solid var(--pst-border-soft);\n}\n\n/* ---------------- help ---------------- */\n\n.pst-help {\n  display: flex;\n  flex-direction: column;\n  gap: 14px;\n}\n\n.pst-help-section h4 {\n  margin: 0 0 5px;\n  font-size: 12px;\n  color: #d6def0;\n}\n\n.pst-help-section p,\n.pst-help-section li {\n  color: var(--pst-muted);\n  font-size: 12px;\n  line-height: 1.8;\n}\n\n.pst-help-section ol,\n.pst-help-section ul {\n  margin: 0;\n  padding-left: 18px;\n}\n\n.pst-help-section code {\n  font-family: 'Cascadia Code', Consolas, monospace;\n  font-size: 11px;\n  padding: 1px 5px;\n  border-radius: 4px;\n  background: rgba(255, 255, 255, 0.05);\n  color: #b9c8ea;\n}\n\n.pst-help-section b {\n  color: #dbe3f5;\n}\n\n/* ---------------- preview / diff ---------------- */\n\n.pst-preview-meta {\n  font-size: 11px;\n  color: var(--pst-dim);\n  margin-bottom: 8px;\n}\n\n.pst-pre {\n  margin: 0;\n  padding: 12px;\n  max-height: 56vh;\n  overflow: auto;\n  border-radius: 9px;\n  border: 1px solid var(--pst-border);\n  background: #0b101a;\n  color: #d7deee;\n  font-family: 'Cascadia Code', 'Sarasa Mono SC', Consolas, monospace;\n  font-size: 12px;\n  line-height: 1.65;\n  white-space: pre-wrap;\n  word-break: break-word;\n}\n\n.pst-diff-summary {\n  font-size: 11.5px;\n  color: var(--pst-muted);\n  margin-bottom: 8px;\n}\n\n.pst-diff-summary b.add {\n  color: var(--pst-green);\n}\n\n.pst-diff-summary b.del {\n  color: var(--pst-red);\n}\n\n.pst-diff {\n  border: 1px solid var(--pst-border);\n  border-radius: 9px;\n  background: #0b101a;\n  overflow: auto;\n  max-height: 58vh;\n  font-family: 'Cascadia Code', 'Sarasa Mono SC', Consolas, monospace;\n  font-size: 11.5px;\n  line-height: 1.6;\n}\n\n.pst-diff-line {\n  display: flex;\n  gap: 8px;\n  padding: 1px 8px;\n  white-space: pre-wrap;\n  word-break: break-word;\n}\n\n.pst-diff-line.add {\n  background: rgba(74, 222, 128, 0.08);\n  color: #b7f7cd;\n}\n\n.pst-diff-line.del {\n  background: rgba(248, 113, 113, 0.08);\n  color: #ffc0c0;\n}\n\n.pst-diff-line.ctx {\n  color: #8d99b3;\n}\n\n.pst-diff-sign {\n  flex: none;\n  width: 10px;\n  color: #5c6a85;\n  user-select: none;\n}\n\n.pst-diff-line.add .pst-diff-sign {\n  color: var(--pst-green);\n}\n\n.pst-diff-line.del .pst-diff-sign {\n  color: var(--pst-red);\n}\n\n/* ---------------- save ---------------- */\n\n.pst-save-summary {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px 14px;\n  padding: 9px 11px;\n  border-radius: 9px;\n  border: 1px solid var(--pst-border-soft);\n  background: rgba(255, 255, 255, 0.02);\n  font-size: 11.5px;\n  color: var(--pst-muted);\n  margin-bottom: 12px;\n}\n\n.pst-save-summary b {\n  color: #dfe6f6;\n  font-weight: 600;\n}\n\n.pst-issues {\n  border-radius: 9px;\n  padding: 9px 11px;\n  font-size: 11.5px;\n  line-height: 1.75;\n  margin-bottom: 12px;\n}\n\n.pst-issues.error {\n  color: #ffc2c2;\n  border: 1px solid rgba(248, 113, 113, 0.28);\n  background: rgba(248, 113, 113, 0.07);\n}\n\n.pst-issues.warn {\n  color: #ffe0a8;\n  border: 1px solid rgba(245, 181, 71, 0.24);\n  background: rgba(245, 181, 71, 0.06);\n}\n\n.pst-issues-title {\n  font-weight: 650;\n  margin-bottom: 3px;\n}\n\n.pst-radio-list {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n}\n\n.pst-radio-list.compact {\n  gap: 6px;\n  margin: 10px 0;\n}\n\n.pst-radio {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n  padding: 10px 11px;\n  border-radius: 9px;\n  border: 1px solid var(--pst-border-soft);\n  background: rgba(255, 255, 255, 0.015);\n  cursor: pointer;\n}\n\n.pst-radio.active {\n  border-color: rgba(127, 157, 255, 0.36);\n  background: rgba(127, 157, 255, 0.06);\n}\n\n.pst-radio > input[type='radio'] {\n  accent-color: var(--pst-accent);\n  flex: none;\n}\n\n.pst-radio-title {\n  font-size: 12px;\n  font-weight: 600;\n  color: #dfe6f6;\n}\n\n.pst-radio-note {\n  flex-basis: 100%;\n  padding-left: 22px;\n  font-size: 10.5px;\n  color: var(--pst-dim);\n  line-height: 1.6;\n}\n\n.pst-radio .pst-input,\n.pst-radio .pst-select {\n  flex-basis: 100%;\n  margin-left: 22px;\n  width: calc(100% - 22px);\n}\n\n.pst-save-load {\n  margin-top: 12px;\n}\n\n.pst-merge-grid {\n  display: grid;\n  grid-template-columns: 1fr 1fr;\n  gap: 10px;\n  margin-bottom: 4px;\n}\n\n.pst-merge-label {\n  font-size: 11px;\n  color: var(--pst-muted);\n}\n\n.pst-merge-meta {\n  font-size: 10.5px;\n  color: var(--pst-dim);\n  margin-top: 2px;\n}\n\n.pst-merge-sep {\n  flex: 1 1 100%;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  padding-left: 22px;\n  font-size: 10.5px;\n  color: var(--pst-dim);\n}\n\n.pst-merge-sep .pst-input {\n  flex: 1;\n  margin: 0;\n  width: auto;\n}\n\n/* ---------------- conflicts ---------------- */\n\n.pst-conflict-intro {\n  font-size: 12px;\n  color: var(--pst-muted);\n  line-height: 1.8;\n  margin-bottom: 12px;\n}\n\n.pst-conflict-group {\n  border: 1px solid var(--pst-border-soft);\n  border-radius: 9px;\n  padding: 9px 11px;\n  margin-bottom: 8px;\n  background: rgba(255, 255, 255, 0.015);\n}\n\n.pst-conflict-title {\n  font-size: 12px;\n  font-weight: 600;\n  margin-bottom: 6px;\n}\n\n.pst-conflict-row {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  padding: 3px 0;\n  font-size: 11px;\n  color: var(--pst-muted);\n}\n\n.pst-conflict-idx {\n  width: 16px;\n  color: var(--pst-dim);\n  font-variant-numeric: tabular-nums;\n}\n\n.pst-conflict-meta {\n  color: var(--pst-dim);\n  font-size: 10.5px;\n}\n\n.pst-conflict-actions {\n  display: flex;\n  gap: 5px;\n  margin-top: 7px;\n  flex-wrap: wrap;\n}\n\n/* ---------------- compare ---------------- */\n\n.pst-compare-form {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding: 10px;\n  border: 1px solid var(--pst-border-soft);\n  border-radius: 9px;\n  background: rgba(0, 0, 0, 0.12);\n}\n\n.pst-compare-last {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  padding: 10px;\n  border: 1px solid var(--pst-border-soft);\n  border-radius: 9px;\n}\n\n.pst-compare-chips {\n  display: flex;\n  gap: 5px;\n  flex-wrap: wrap;\n}\n\n.pst-compare-chips span {\n  font-size: 10px;\n  padding: 1px 6px;\n  border-radius: 999px;\n  background: rgba(127, 157, 255, 0.08);\n  border: 1px solid rgba(127, 157, 255, 0.16);\n  color: #a9bcf5;\n}\n\n.pst-compare-cards {\n  display: grid;\n  grid-template-columns: repeat(4, 1fr);\n  gap: 8px;\n  margin-bottom: 14px;\n}\n\n.pst-compare-card {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  padding: 10px;\n  border-radius: 9px;\n  border: 1px solid var(--pst-border-soft);\n  background: rgba(255, 255, 255, 0.02);\n}\n\n.pst-compare-card b {\n  font-size: 20px;\n  color: #dfe8ff;\n}\n\n.pst-compare-card span {\n  font-size: 10.5px;\n  color: var(--pst-dim);\n  margin-top: 2px;\n}\n\n.pst-compare-cols {\n  display: grid;\n  grid-template-columns: 1.1fr 1.1fr 0.8fr;\n  gap: 14px;\n}\n\n.pst-compare-col {\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n}\n\n.pst-compare-list {\n  max-height: 280px;\n  overflow-y: auto;\n  border: 1px solid var(--pst-border-soft);\n  border-radius: 8px;\n  padding: 4px;\n  margin-bottom: 8px;\n}\n\n.pst-compare-row {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  padding: 4px 5px;\n  border-radius: 5px;\n  font-size: 11px;\n  color: var(--pst-muted);\n}\n\n.pst-compare-row:hover {\n  background: rgba(255, 255, 255, 0.04);\n}\n\n.pst-compare-reasons {\n  margin-left: auto;\n  color: var(--pst-dim);\n  font-size: 10px;\n  white-space: nowrap;\n}\n\n.pst-diff-badge {\n  flex: none;\n  font-size: 9.5px;\n  padding: 0 5px;\n  border-radius: 4px;\n}\n\n.pst-diff-badge.changed {\n  color: #fcd34d;\n  background: rgba(245, 181, 71, 0.1);\n}\n\n.pst-diff-badge.add {\n  color: #86efac;\n  background: rgba(74, 222, 128, 0.1);\n}\n\n.pst-diff-badge.del {\n  color: #fca5a5;\n  background: rgba(248, 113, 113, 0.1);\n}\n\n.pst-compare-setting {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  font-size: 10.5px;\n  color: var(--pst-muted);\n  padding: 3px 0;\n  justify-content: space-between;\n}\n\n.pst-compare-setting span:first-child {\n  color: var(--pst-dim);\n}\n\n.pst-compare-setting b {\n  color: #cfd8ea;\n  font-weight: 500;\n}\n\n.pst-attr-diff {\n  display: flex;\n  gap: 16px;\n  flex-wrap: wrap;\n  padding: 8px 10px;\n  margin-bottom: 10px;\n  border-radius: 8px;\n  border: 1px solid var(--pst-border-soft);\n  font-size: 11px;\n  color: var(--pst-muted);\n}\n\n/* ---------------- drafts tab ---------------- */\n\n.pst-draft-cards {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n}\n\n.pst-draft-card {\n  position: relative;\n  padding: 9px 10px;\n  border-radius: 9px;\n  border: 1px solid var(--pst-border-soft);\n  background: rgba(255, 255, 255, 0.015);\n  cursor: pointer;\n}\n\n.pst-draft-card:hover {\n  border-color: var(--pst-border);\n  background: rgba(255, 255, 255, 0.03);\n}\n\n.pst-draft-card.active {\n  border-color: rgba(127, 157, 255, 0.4);\n  background: rgba(127, 157, 255, 0.07);\n}\n\n.pst-draft-card-top {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\n\n.pst-draft-card-name {\n  flex: 1;\n  min-width: 0;\n  font-size: 12px;\n  font-weight: 600;\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n\n.pst-draft-card-meta {\n  margin-top: 3px;\n  font-size: 10.5px;\n  color: var(--pst-dim);\n}\n\n.pst-draft-card-actions {\n  position: absolute;\n  right: 6px;\n  bottom: 6px;\n  display: flex;\n  gap: 2px;\n  opacity: 0;\n}\n\n.pst-draft-card:hover .pst-draft-card-actions {\n  opacity: 1;\n}\n\n.pst-side-note {\n  padding: 8px 2px;\n  font-size: 10.5px;\n  color: var(--pst-dim);\n  line-height: 1.7;\n}\n\n/* ---------------- toast ---------------- */\n\n.pst-toast-layer {\n  position: fixed;\n  right: 20px;\n  bottom: 20px;\n  z-index: 2147483002;\n  display: flex;\n  flex-direction: column;\n  align-items: flex-end;\n  gap: 6px;\n  pointer-events: none;\n}\n\n.pst-toast {\n  max-width: 380px;\n  padding: 8px 12px;\n  border-radius: 8px;\n  border: 1px solid var(--pst-border);\n  background: #1a2233;\n  color: #dbe3f4;\n  font-size: 11.5px;\n  line-height: 1.6;\n  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);\n  animation: pst-toast-in 0.18s ease;\n  pointer-events: none;\n}\n\n.pst-toast.success {\n  border-color: rgba(74, 222, 128, 0.3);\n  color: #c6f6d8;\n}\n\n.pst-toast.warn {\n  border-color: rgba(245, 181, 71, 0.3);\n  color: #ffe6b8;\n}\n\n.pst-toast.error {\n  border-color: rgba(248, 113, 113, 0.35);\n  color: #ffc9c9;\n}\n\n.pst-toast.out {\n  opacity: 0;\n  transform: translateY(4px);\n  transition: opacity 0.25s ease, transform 0.25s ease;\n}\n\n@keyframes pst-toast-in {\n  from {\n    opacity: 0;\n    transform: translateY(6px);\n  }\n}\n\n/* ---------------- scrollbars ---------------- */\n\n.pst-shell ::-webkit-scrollbar,\n.pst-modal-layer ::-webkit-scrollbar {\n  width: 8px;\n  height: 8px;\n}\n\n.pst-shell ::-webkit-scrollbar-thumb,\n.pst-modal-layer ::-webkit-scrollbar-thumb {\n  background: #273247;\n  border-radius: 8px;\n  border: 2px solid transparent;\n  background-clip: content-box;\n}\n\n.pst-shell ::-webkit-scrollbar-thumb:hover,\n.pst-modal-layer ::-webkit-scrollbar-thumb:hover {\n  background: #35435e;\n  background-clip: content-box;\n}\n\n.pst-shell ::-webkit-scrollbar-track {\n  background: transparent;\n}\n\n/* ---------------- utility ---------------- */\n\n.pst-muted {\n  color: var(--pst-muted);\n}\n\n.pst-ellipsis {\n  min-width: 0;\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n\n/* ---------------- responsive ---------------- */\n\n@media (max-width: 1200px) {\n  .pst-body {\n    grid-template-columns: 264px minmax(0, 1fr) 344px;\n  }\n  .pst-brand {\n    min-width: 180px;\n  }\n  .pst-sub {\n    display: none;\n  }\n}\n\n@media (max-width: 1000px) {\n  .pst-body {\n    grid-template-columns: 236px minmax(0, 1fr) 320px;\n  }\n  .pst-panel {\n    width: calc(100vw - 20px);\n    height: calc(100vh - 20px);\n  }\n  .pst-stats .pst-stat:nth-child(n + 4) {\n    display: none;\n  }\n}\n\n@media (max-width: 860px) {\n  .pst-panel {\n    border-radius: 0;\n    border: 0;\n    width: 100vw;\n    height: 100vh;\n    height: 100dvh;\n  }\n\n  .pst-header {\n    flex-wrap: wrap;\n    align-items: center;\n    gap: 8px;\n    padding: calc(8px + env(safe-area-inset-top, 0px)) 12px 8px;\n  }\n\n  .pst-brand {\n    min-width: 0;\n    flex: 0 1 auto;\n    gap: 8px;\n  }\n\n  .pst-brand-text {\n    min-width: 0;\n  }\n\n  .pst-logo {\n    width: 30px;\n    height: 30px;\n    font-size: 14px;\n    border-radius: 9px;\n  }\n\n  .pst-title {\n    font-size: 13px;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n  }\n\n  .pst-ver,\n  .pst-brand-text .pst-sub {\n    display: none;\n  }\n\n  .pst-header-mid {\n    display: none;\n  }\n\n  .pst-header-actions {\n    margin-left: auto;\n    gap: 5px;\n  }\n\n  .pst-header-actions .pst-btn-primary {\n    height: 34px;\n    padding: 0 14px;\n    font-size: 12.5px;\n  }\n\n  .pst-save-full {\n    display: none;\n  }\n\n  .pst-save-short {\n    display: inline;\n  }\n\n  .pst-header-actions .pst-icon-btn {\n    width: 34px;\n    height: 34px;\n  }\n\n  .pst-narrow-tabs {\n    display: flex;\n    order: 6;\n    flex: 1 0 100%;\n    gap: 6px;\n    margin: 2px 0 0;\n  }\n\n  .pst-narrow-tabs .pst-btn {\n    flex: 1;\n    height: 36px;\n    border-radius: 9px;\n    font-size: 12.5px;\n    color: var(--pst-muted);\n    background: rgba(255, 255, 255, 0.025);\n  }\n\n  .pst-narrow-tabs .pst-btn.active {\n    color: #e5ebff;\n    border-color: rgba(127, 157, 255, 0.42);\n    background: rgba(127, 157, 255, 0.13);\n    box-shadow: 0 0 0 1px rgba(127, 157, 255, 0.12) inset;\n  }\n\n  .pst-body {\n    grid-template-columns: 1fr;\n    min-height: 0;\n  }\n\n  .pst-left,\n  .pst-right,\n  .pst-center {\n    display: none;\n    min-width: 0;\n    min-height: 0;\n  }\n\n  .pst-shell[data-pane='left'] .pst-left {\n    display: flex;\n  }\n\n  .pst-shell[data-pane='center'] .pst-center {\n    display: flex;\n  }\n\n  .pst-shell[data-pane='right'] .pst-right {\n    display: block;\n  }\n\n  .pst-left {\n    border-right: 0;\n  }\n\n  .pst-right {\n    border-left: 0;\n  }\n\n  .pst-tabs {\n    padding: 8px 10px 0;\n  }\n\n  .pst-tab {\n    height: 38px;\n    font-size: 13px;\n  }\n\n  .pst-left-body {\n    padding: 10px 12px calc(16px + env(safe-area-inset-bottom, 0px));\n    gap: 10px;\n    overflow-y: auto;\n    -webkit-overflow-scrolling: touch;\n  }\n\n  .pst-preset-list {\n    max-height: 220px;\n  }\n\n  .pst-preset {\n    height: 36px;\n    font-size: 13px;\n  }\n\n  .pst-preset-name {\n    font-size: 13px;\n  }\n\n  .pst-preset-ops {\n    display: none !important;\n  }\n\n  .pst-mini-btn {\n    width: 28px;\n    height: 28px;\n    font-size: 13px;\n  }\n\n  .pst-source-head {\n    padding-top: 4px;\n  }\n\n  .pst-source-title {\n    font-size: 13px;\n  }\n\n  .pst-source-actions .pst-btn {\n    height: 32px;\n    font-size: 12px;\n  }\n\n  .pst-chip {\n    height: 28px;\n    padding: 0 11px;\n    font-size: 11.5px;\n  }\n\n  .pst-source-entries {\n    flex: none;\n    min-height: 0;\n    overflow: visible;\n    border-top: 0;\n    padding-top: 2px;\n    gap: 2px;\n  }\n\n  .pst-entry-row {\n    min-height: 48px;\n    padding: 8px 6px;\n  }\n\n  .pst-entry-name {\n    font-size: 13px;\n    white-space: normal;\n    line-height: 1.35;\n  }\n\n  .pst-entry-meta {\n    font-size: 10.5px;\n    white-space: normal;\n    line-height: 1.4;\n  }\n\n  .pst-add-btn {\n    opacity: 1;\n    width: 34px;\n    height: 34px;\n    font-size: 17px;\n    border-radius: 8px;\n  }\n\n  /* 工具栏：草稿名 + 统计 + 横向可滚动的操作行 */\n  .pst-center-toolbar {\n    padding: 8px 10px 6px;\n  }\n\n  .pst-mobile-head {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    margin-bottom: 7px;\n  }\n\n  .pst-mobile-draft {\n    flex: 1;\n    min-width: 0;\n    display: flex;\n    align-items: center;\n    gap: 6px;\n    padding: 0;\n    border: 0;\n    background: transparent;\n    color: #e3e9f7;\n    font-size: 14px;\n    font-weight: 650;\n    text-align: left;\n  }\n\n  .pst-mobile-draft-name {\n    min-width: 0;\n    overflow: hidden;\n    white-space: nowrap;\n    text-overflow: ellipsis;\n  }\n\n  .pst-mobile-draft-edit {\n    flex: none;\n    color: var(--pst-accent);\n    font-size: 12px;\n  }\n\n  .pst-mobile-save {\n    flex: none;\n    font-size: 10.5px;\n    padding: 2px 8px;\n    border-radius: 999px;\n    color: var(--pst-green);\n    background: rgba(74, 222, 128, 0.08);\n    border: 1px solid rgba(74, 222, 128, 0.16);\n  }\n\n  .pst-mobile-save.dirty {\n    color: var(--pst-amber);\n    background: rgba(245, 181, 71, 0.08);\n    border-color: rgba(245, 181, 71, 0.2);\n  }\n\n  .pst-toolbar-left {\n    flex-direction: column;\n    align-items: stretch;\n    gap: 6px;\n  }\n\n  .pst-stats {\n    flex-wrap: nowrap;\n    overflow-x: auto;\n    padding-bottom: 2px;\n    scrollbar-width: none;\n    -webkit-overflow-scrolling: touch;\n  }\n\n  .pst-stats::-webkit-scrollbar {\n    display: none;\n  }\n\n  .pst-stat {\n    flex: none;\n    font-size: 10.5px;\n    padding: 3px 8px;\n  }\n\n  .pst-toolbar-actions {\n    margin-left: 0;\n    width: 100%;\n    flex-wrap: nowrap;\n    justify-content: flex-start;\n    overflow-x: auto;\n    gap: 5px;\n    padding-bottom: 2px;\n    scrollbar-width: none;\n    -webkit-overflow-scrolling: touch;\n  }\n\n  .pst-toolbar-actions::-webkit-scrollbar {\n    display: none;\n  }\n\n  .pst-toolbar-actions > * {\n    flex: none;\n  }\n\n  .pst-filter-input {\n    width: 132px;\n    height: 32px;\n    font-size: 16px;\n  }\n\n  .pst-toolbar-actions .pst-btn,\n  .pst-toolbar-actions .pst-icon-btn {\n    height: 32px;\n  }\n\n  .pst-toolbar-actions .pst-icon-btn {\n    font-size: 16px;\n  }\n\n  /* 草稿列表：拖动改为底部操作条 */\n  .pst-draft-list {\n    padding: 6px 8px calc(88px + env(safe-area-inset-bottom, 0px));\n    gap: 5px;\n    -webkit-overflow-scrolling: touch;\n  }\n\n  .pst-draft-row {\n    padding: 9px 7px;\n    gap: 7px;\n    border-radius: 10px;\n  }\n\n  .pst-grip,\n  .pst-index {\n    display: none;\n  }\n\n  .pst-switch {\n    width: 34px;\n    height: 20px;\n  }\n\n  .pst-switch-track::after {\n    width: 16px;\n    height: 16px;\n  }\n\n  .pst-switch input:checked + .pst-switch-track::after {\n    transform: translateX(14px);\n  }\n\n  .pst-name-text {\n    font-size: 13.5px;\n    white-space: normal;\n    line-height: 1.35;\n  }\n\n  .pst-row-name {\n    gap: 5px;\n  }\n\n  .pst-src-badge,\n  .pst-type-badge,\n  .pst-flag {\n    font-size: 9.5px;\n    padding: 1px 6px;\n  }\n\n  .pst-row-meta {\n    font-size: 10.5px;\n    white-space: normal;\n    line-height: 1.4;\n  }\n\n  .pst-row-actions {\n    display: none;\n  }\n\n  /* 底部选中操作条 */\n  .pst-mobile-bar {\n    display: flex;\n    flex-direction: column;\n    gap: 5px;\n    flex: none;\n    padding: 6px 10px calc(8px + env(safe-area-inset-bottom, 0px));\n    border-top: 1px solid var(--pst-border-soft);\n    background: rgba(12, 17, 26, 0.96);\n    backdrop-filter: blur(10px);\n    box-shadow: 0 -10px 24px rgba(0, 0, 0, 0.35);\n    z-index: 4;\n  }\n\n  .pst-mobile-bar[hidden] {\n    display: none !important;\n  }\n\n  .pst-mobile-bar-info {\n    display: flex;\n    align-items: center;\n    gap: 6px;\n    min-width: 0;\n    font-size: 10.5px;\n    color: var(--pst-dim);\n  }\n\n  .pst-mobile-bar-info .pst-ellipsis {\n    flex: 1;\n  }\n\n  .pst-mobile-bar-index {\n    flex: none;\n    font-variant-numeric: tabular-nums;\n    color: var(--pst-muted);\n  }\n\n  .pst-mobile-bar-actions {\n    display: flex;\n    gap: 5px;\n  }\n\n  .pst-mobile-act {\n    flex: 1;\n    min-width: 0;\n    height: 42px;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    justify-content: center;\n    gap: 1px;\n    border-radius: 9px;\n    border: 1px solid var(--pst-border-soft);\n    background: rgba(255, 255, 255, 0.035);\n    color: var(--pst-muted);\n    font-size: 9.5px;\n    line-height: 1;\n  }\n\n  .pst-mobile-act b {\n    font-size: 14px;\n    font-weight: 500;\n    color: #c9d4ea;\n  }\n\n  .pst-mobile-act:active {\n    background: rgba(127, 157, 255, 0.12);\n  }\n\n  .pst-mobile-act.primary {\n    border-color: rgba(127, 157, 255, 0.32);\n    background: rgba(127, 157, 255, 0.12);\n    color: #cfdaff;\n  }\n\n  .pst-mobile-act.danger b {\n    color: #ffb4b4;\n  }\n\n  /* 右侧编辑器 */\n  .pst-inspector {\n    padding: 10px 12px calc(18px + env(safe-area-inset-bottom, 0px));\n    gap: 10px;\n  }\n\n  .pst-mobile-back {\n    display: inline-grid;\n    flex: none;\n    width: 34px;\n    height: 34px;\n    font-size: 17px;\n    color: var(--pst-text);\n    background: rgba(255, 255, 255, 0.04);\n    border-color: var(--pst-border-soft);\n  }\n\n  .pst-inspector-title {\n    font-size: 14px;\n  }\n\n  .pst-inspector-actions {\n    position: sticky;\n    bottom: 0;\n    z-index: 3;\n    margin: 0 -12px;\n    padding: 8px 12px calc(10px + env(safe-area-inset-bottom, 0px));\n    background: linear-gradient(180deg, rgba(14, 19, 30, 0.2), #0e1320 28%);\n    border-top: 1px solid rgba(255, 255, 255, 0.04);\n  }\n\n  .pst-inspector-actions .pst-btn {\n    height: 34px;\n    font-size: 12px;\n  }\n\n  .pst-btn-xs {\n    height: 30px;\n    padding: 0 10px;\n    font-size: 11.5px;\n  }\n\n  .pst-draft-card-actions {\n    opacity: 1;\n    gap: 4px;\n  }\n\n  .pst-draft-card-actions .pst-mini-btn {\n    width: 32px;\n    height: 32px;\n    font-size: 14px;\n  }\n\n  .pst-draft-card {\n    padding-bottom: 32px;\n  }\n\n  .pst-entry-option {\n    padding: 11px;\n  }\n\n  .pst-entry-option-text b {\n    font-size: 13px;\n  }\n\n  .pst-entry-option-text small {\n    font-size: 11px;\n  }\n\n  .pst-side-btn {\n    height: 34px;\n    font-size: 12px;\n  }\n\n  .pst-entry-note {\n    font-size: 11px;\n  }\n\n  .pst-modal-head .pst-icon-btn {\n    width: 34px;\n    height: 34px;\n  }\n\n  .pst-form-grid {\n    grid-template-columns: 1fr 1fr 74px;\n  }\n\n  .pst-form-grid.three {\n    grid-template-columns: 1fr 1fr 1fr;\n  }\n\n  .pst-form-field .pst-select,\n  .pst-form-field .pst-input {\n    height: 38px;\n    font-size: 16px;\n  }\n\n  .pst-form-row {\n    grid-template-columns: 44px 1fr;\n  }\n\n  .pst-id-row {\n    grid-template-columns: 44px minmax(0, 1fr) 34px;\n  }\n\n  .pst-id-row .pst-icon-btn {\n    width: 34px;\n    height: 34px;\n  }\n\n  .pst-input,\n  .pst-select {\n    height: 38px;\n    font-size: 16px;\n  }\n\n  .pst-content {\n    min-height: 260px;\n    max-height: 48dvh;\n    font-size: 16px;\n    line-height: 1.7;\n  }\n\n  .pst-content-stats {\n    font-size: 10px;\n  }\n\n  .pst-inline-check input {\n    width: 20px;\n    height: 20px;\n  }\n\n  .pst-setting-field .pst-input {\n    height: 34px;\n    font-size: 15px;\n  }\n\n  .pst-settings-grid {\n    gap: 8px;\n  }\n\n  /* 弹窗铺满可用宽度，按钮更好点 */\n  .pst-modal-layer {\n    padding: 10px;\n  }\n\n  .pst-modal {\n    max-height: calc(100dvh - 20px);\n    border-radius: 14px;\n  }\n\n  .pst-modal-head {\n    padding: 12px 14px 9px;\n  }\n\n  .pst-modal-body {\n    padding: 12px 14px;\n    -webkit-overflow-scrolling: touch;\n  }\n\n  .pst-modal-actions {\n    padding: 9px 14px calc(9px + env(safe-area-inset-bottom, 0px));\n  }\n\n  .pst-modal-actions .pst-btn {\n    height: 38px;\n    min-width: 84px;\n    font-size: 13px;\n  }\n\n  .pst-radio {\n    padding: 11px;\n  }\n\n  .pst-radio .pst-input,\n  .pst-radio .pst-select {\n    margin-left: 0;\n    width: 100%;\n    flex-basis: 100%;\n  }\n\n  .pst-radio-note {\n    padding-left: 0;\n  }\n\n  .pst-merge-sep {\n    padding-left: 0;\n  }\n\n  .pst-compare-cards {\n    grid-template-columns: 1fr 1fr;\n  }\n\n  .pst-compare-cols {\n    grid-template-columns: 1fr;\n    gap: 12px;\n  }\n\n  .pst-compare-list {\n    max-height: 220px;\n  }\n\n  .pst-compare-row {\n    flex-wrap: wrap;\n    row-gap: 3px;\n  }\n\n  .pst-compare-reasons {\n    margin-left: 0;\n  }\n\n  .pst-conflict-actions .pst-btn {\n    height: 32px;\n  }\n\n  .pst-merge-list {\n    max-height: 52dvh;\n  }\n\n  .pst-merge-hunk {\n    grid-template-columns: 1fr;\n  }\n\n  .pst-merge-pre {\n    max-height: 150px;\n    font-size: 11px;\n  }\n\n  .pst-merge-side {\n    padding: 8px 9px 8px 27px;\n  }\n\n  .pst-merge-context {\n    font-size: 10.5px;\n  }\n\n  .pst-toast-layer {\n    left: 12px;\n    right: 12px;\n    bottom: calc(118px + env(safe-area-inset-bottom, 0px));\n    align-items: stretch;\n  }\n\n  .pst-toast {\n    max-width: none;\n    font-size: 12px;\n  }\n\n  .pst-launcher {\n    right: 12px;\n    bottom: calc(128px + env(safe-area-inset-bottom, 0px));\n    height: 42px;\n    padding: 0 14px 0 11px;\n  }\n\n  .pst-status {\n    display: none;\n  }\n\n  .pst-shell button,\n  .pst-shell [data-act],\n  .pst-modal-layer button {\n    touch-action: manipulation;\n    -webkit-tap-highlight-color: transparent;\n  }\n}\n\n@media (max-width: 520px) {\n  .pst-source-head {\n    flex-wrap: wrap;\n  }\n\n  .pst-source-title {\n    flex: 1 0 100%;\n  }\n\n  .pst-source-actions {\n    width: 100%;\n  }\n\n  .pst-source-actions .pst-btn {\n    flex: 1;\n  }\n\n  .pst-form-grid {\n    grid-template-columns: 1fr 1fr;\n  }\n\n  .pst-form-grid.three {\n    grid-template-columns: 1fr 1fr;\n  }\n\n  .pst-compare-cards {\n    grid-template-columns: 1fr 1fr;\n  }\n\n  .pst-compare-card b {\n    font-size: 18px;\n  }\n\n  .pst-save-summary {\n    font-size: 11px;\n  }\n\n  .pst-title {\n    font-size: 12.5px;\n  }\n\n  .pst-logo {\n    width: 28px;\n    height: 28px;\n  }\n\n  .pst-header-actions .pst-btn-primary {\n    padding: 0 11px;\n  }\n}\n\n@media (max-width: 360px) {\n  .pst-mobile-bar {\n    padding-left: 8px;\n    padding-right: 8px;\n  }\n\n  .pst-mobile-bar-actions {\n    gap: 3px;\n  }\n\n  .pst-mobile-act {\n    height: 40px;\n    font-size: 9px;\n  }\n\n  .pst-mobile-act b {\n    font-size: 13px;\n  }\n\n  .pst-header-actions .pst-btn-primary {\n    padding: 0 9px;\n  }\n}\n\n@media (max-width: 860px) and (max-height: 560px) {\n  .pst-mobile-head,\n  .pst-stats {\n    display: none;\n  }\n\n  .pst-center-toolbar {\n    padding: 6px 8px;\n  }\n\n  .pst-draft-list {\n    padding-bottom: calc(76px + env(safe-area-inset-bottom, 0px));\n  }\n\n  .pst-mobile-bar {\n    padding-top: 4px;\n  }\n\n  .pst-mobile-bar-info {\n    display: none;\n  }\n}\n";

let rootEl = null;
let shadow = null;
let shell = null;
let els = {};
let mounted = false;
let escBound = false;
let contentEditUid = null;
let contentHistoryPushed = false;
let lastNarrow = null;
let lastWidth = 0;

function q(sel) {
  return shadow ? shadow.querySelector(sel) : null;
}

function qa(sel) {
  return shadow ? [...shadow.querySelectorAll(sel)] : [];
}

/* ----------------------------- 挂载 ----------------------------- */

const EXTRA_CSS = ".pst-draft-row, .pst-draft-list, .pst-grip {\n  -webkit-touch-callout: none !important;\n  -webkit-user-select: none !important;\n  user-select: none !important;\n}\n.pst-grip {\n  touch-action: none !important;\n  -webkit-tap-highlight-color: transparent !important;\n}\n.pst-draft-row.dragging {\n  opacity: 0.38;\n  border: 1px dashed var(--pst-accent) !important;\n  transform: scale(0.995);\n  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35);\n}\n.pst-draft-row.drop-before::before, .pst-draft-row.drop-after::after {\n  content: '';\n  position: absolute;\n  left: 4px;\n  right: 4px;\n  height: 3px;\n  border-radius: 3px;\n  background: var(--pst-accent);\n  box-shadow: 0 0 10px rgba(127, 157, 255, 0.95), 0 0 3px #ffffff;\n  pointer-events: none;\n  z-index: 5;\n}\n.pst-draft-row.drop-before::before { top: -2px; }\n.pst-draft-row.drop-after::after { bottom: -2px; }\n@keyframes pstDroppedGlow {\n  0% { background: rgba(127, 157, 255, 0.28); border-color: var(--pst-accent); box-shadow: 0 0 14px rgba(127, 157, 255, 0.45); }\n  100% { background: inherit; border-color: inherit; box-shadow: none; }\n}\n.pst-draft-row.pst-just-dropped { animation: pstDroppedGlow 0.9s ease forwards; }\n.pst-grip {\n  flex: none; width: 18px; height: 24px; display: inline-flex; align-items: center; justify-content: center;\n  color: #556582; font-size: 11px; letter-spacing: -2px; cursor: grab; user-select: none; border-radius: 4px;\n  transition: color 0.15s ease, background 0.15s ease;\n}\n.pst-grip:hover { color: var(--pst-accent); background: rgba(127, 157, 255, 0.12); }\n.pst-draft-row.dragging .pst-grip { cursor: grabbing; }\n.pst-index:hover { color: var(--pst-accent) !important; background: rgba(127, 157, 255, 0.12); border-radius: 4px; }\n@media (max-width: 860px) {\n  .pst-grip {\n    display: inline-flex !important; width: 26px !important; height: 36px !important;\n    align-items: center; justify-content: center; color: #7084a8 !important; font-size: 14px !important;\n    letter-spacing: -2px; cursor: grab; touch-action: none !important; -webkit-touch-callout: none !important;\n    user-select: none !important; border-radius: 6px; background: rgba(255, 255, 255, 0.03); margin-right: 2px;\n  }\n  .pst-grip:active { background: rgba(127, 157, 255, 0.28) !important; color: var(--pst-accent) !important; }\n  .pst-index {\n    display: inline-flex !important; align-items: center; justify-content: center; min-width: 24px !important;\n    height: 36px !important; font-size: 11px !important; color: #9cb0d1 !important; font-variant-numeric: tabular-nums;\n    text-align: center; cursor: pointer; touch-action: manipulation; border-radius: 4px;\n    text-decoration: underline dotted rgba(127, 157, 255, 0.5) !important;\n  }\n  .pst-index:active { background: rgba(127, 157, 255, 0.2) !important; color: var(--pst-accent) !important; }\n  .pst-mobile-bar-actions {\n    display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch;\n  }\n  .pst-mobile-bar-actions::-webkit-scrollbar { display: none; }\n  .pst-mobile-act { flex: 1 0 42px; min-width: 42px; height: 42px; }\n}";
function mountUI() {
  disposeUI();
  rootEl = doc.createElement('div');
  rootEl.id = PST_ROOT_ID;
  rootEl.style.cssText =
    'all:initial;position:fixed;inset:0;z-index:2147482990;pointer-events:none;color-scheme:dark;';
  shadow = rootEl.attachShadow({ mode: 'open' });

  const styleEl = doc.createElement('style');
  styleEl.textContent = CSS + "\n" + EXTRA_CSS;
  shadow.append(styleEl);

  shell = doc.createElement('div');
  shell.className = 'pst-shell';
  shell.innerHTML = `
    <div class="pst-backdrop" data-act="close"></div>
    <section class="pst-panel" role="dialog" aria-label="预设缝合台">
      <header class="pst-header">
        <div class="pst-brand">
          <div class="pst-logo">缝</div>
          <div class="pst-brand-text">
            <div class="pst-title">预设缝合台 <span class="pst-ver">v${PST_VERSION}</span></div>
            <div class="pst-sub">跨预设挑选 · 排序 · 改写 · 另存</div>
          </div>
        </div>
        <div class="pst-header-mid">
          <input class="pst-input pst-draft-name" data-field="draft-name" maxlength="80" spellcheck="false" placeholder="草稿名称">
          <span class="pst-save-state" id="pst-save-state"></span>
        </div>
        <div class="pst-narrow-tabs">
          <button class="pst-btn pst-btn-sm" data-act="pane" data-pane="left">来源</button>
          <button class="pst-btn pst-btn-sm" data-act="pane" data-pane="center">缝合</button>
          <button class="pst-btn pst-btn-sm" data-act="pane" data-pane="right">编辑</button>
        </div>
        <div class="pst-header-actions">
          <button class="pst-btn pst-btn-primary" data-act="save"><span class="pst-save-full">保存为预设</span><span class="pst-save-short">保存</span></button>
          <button class="pst-icon-btn" data-act="settings" title="入口与显示设置">⚙</button>
          <button class="pst-icon-btn" data-act="help" title="使用说明">?</button>
          <button class="pst-icon-btn" data-act="close" title="关闭 (Esc)">✕</button>
        </div>
      </header>

      <div class="pst-body">
        <aside class="pst-left">
          <div class="pst-tabs" role="tablist">
            <button class="pst-tab" data-act="tab" data-tab="presets">预设</button>
            <button class="pst-tab" data-act="tab" data-tab="drafts">草稿</button>
            <button class="pst-tab" data-act="tab" data-tab="compare">对比</button>
          </div>
          <div class="pst-left-body" id="pst-left-body"></div>
        </aside>

        <main class="pst-center">
          <div class="pst-center-toolbar" id="pst-center-toolbar"></div>
          <div class="pst-draft-list" id="pst-draft-list"></div>
          <div class="pst-mobile-bar" id="pst-mobile-bar" hidden></div>
        </main>

        <aside class="pst-right" id="pst-right"></aside>
      </div>

      <footer class="pst-status" id="pst-status"></footer>
    </section>
    <button class="pst-launcher" data-act="toggle" title="打开预设缝合台">
      <span class="pst-launcher-icon">✂</span><span class="pst-launcher-text">缝合台</span>
    </button>
    <div class="pst-modal-layer" id="pst-modal-layer" hidden></div>
    <div class="pst-toast-layer" id="pst-toast-layer"></div>
  `;

  shadow.append(shell);
  doc.body.append(rootEl);

  els = {
    shell,
    panel: q('.pst-panel'),
    draftName: q('[data-field="draft-name"]'),
    saveState: q('#pst-save-state'),
    leftBody: q('#pst-left-body'),
    toolbar: q('#pst-center-toolbar'),
    draftList: q('#pst-draft-list'),
    mobileBar: q('#pst-mobile-bar'),
    right: q('#pst-right'),
    status: q('#pst-status'),
    modalLayer: q('#pst-modal-layer'),
    toastLayer: q('#pst-toast-layer'),
    launcher: q('.pst-launcher'),
  };

  bindEvents();
  rootEl.style.display = 'block';
  shell.dataset.pane = state.ui.narrowPane || 'center';
  lastNarrow = isNarrow();
  lastWidth = host.innerWidth || 0;
  mounted = true;
}

function disposeUI() {
  removeEntrySurfaces();
  if (rootEl && rootEl.parentNode) rootEl.remove();
  rootEl = null;
  shadow = null;
  shell = null;
  els = {};
  mounted = false;
}

function setOpen(value) {
  state.open = Boolean(value);
  if (!rootEl) return;
  shell.classList.toggle('is-open', state.open);
  updateEntrySurfaces();
  if (state.open) {
    if (!state.ready) initData();
    else if (state.apiError) refreshPresetNames();
    render();
  }
}

function toggleOpen() {
  setOpen(!state.open);
}

function initData() {
  loadLocalState();
  const ok = refreshPresetNames();
  state.ready = true;
  if (!ok) {
    toast('没有检测到酒馆助手预设接口，请确认酒馆助手已启用。', 'error');
  }
  render();
  applyEntryPoints();
  hydrateFromIDB();
}

/* ----------------------------- 入口位置 ----------------------------- */

let menuEntry = null;
let menuRetryTimer = null;

const ENTRY_LABELS = { float: '悬浮框', quick: '快捷回复栏', menu: '拓展菜单' };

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

function setEntryPoints(next) {
  const current = entryPoints();
  const proposed = { ...current, ...next };
  if (!proposed.float && !proposed.quick && !proposed.menu) {
    toast('至少保留一个入口，否则将无法再次打开缝合台。', 'warn');
    return false;
  }
  state.ui.entryFloat = Boolean(proposed.float);
  state.ui.entryQuickReply = Boolean(proposed.quick);
  state.ui.entryMenu = Boolean(proposed.menu);
  saveEntryPrefs();
  applyEntryPoints();
  render();
  const enabled = Object.entries(entryPoints())
    .filter(([, value]) => value)
    .map(([key]) => ENTRY_LABELS[key])
    .join(' + ');
  toast(`入口已更新：${enabled}`, 'success');
  return true;
}

/** 兼容旧的单选 API：把三种模式映射到“只开这一个入口” */
function setEntryMode(mode) {
  const map = {
    float: { float: true, quick: false, menu: false },
    drawer: { float: false, quick: true, menu: false },
    menu: { float: false, quick: false, menu: true },
  };
  if (!map[mode]) return false;
  return setEntryPoints(map[mode]);
}

function setFloatSide(side) {
  if (!['left', 'right'].includes(side)) return;
  state.ui.floatSide = side;
  if (shell) shell.dataset.floatSide = side;
  saveEntryPrefs();
  toast(side === 'left' ? '悬浮按钮已移到左下角' : '悬浮按钮已移到右下角', 'info');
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
    setOpen(true);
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

function removeEntrySurfaces() {
  setQuickButtonVisible(false);
  removeMenuEntry();
}

/* ----------------------------- 事件 ----------------------------- */

let touchDrag = null;

function onTouchStart(ev) {
  const grip = ev.target.closest?.('.pst-grip');
  if (!grip) return;
  const row = grip.closest('.pst-draft-row');
  if (!row) return;
  const touch = ev.touches[0];
  if (!touch) return;
  ev.preventDefault();
  ev.stopPropagation();
  const uid = row.dataset.uid;
  const fromIndex = Number(row.dataset.index);
  touchDrag = {
    uid,
    fromIndex,
    row,
    startY: touch.clientY,
    startX: touch.clientX,
    lastY: touch.clientY,
    targetIndex: fromIndex,
  };
  row.classList.add('dragging');
  if (navigator.vibrate) {
    try { navigator.vibrate(22); } catch (e) {}
  }
}

function onTouchMove(ev) {
  if (!touchDrag) return;
  ev.preventDefault();
  ev.stopPropagation();
  const touch = ev.touches[0];
  if (!touch) return;
  const clientY = touch.clientY;
  const clientX = touch.clientX;
  touchDrag.lastY = clientY;
  const list = els.draftList;
  if (!list) return;
  const rect = list.getBoundingClientRect();
  const threshold = 65;
  const distTop = clientY - rect.top;
  const distBottom = rect.bottom - clientY;
  if (distTop < threshold && list.scrollTop > 0) {
    const factor = Math.max(1, Math.min(12, Math.ceil((threshold - distTop) / 4)));
    startAutoScroll(-factor * 3.5);
  } else if (distBottom < threshold && list.scrollTop < list.scrollHeight - list.clientHeight - 1) {
    const factor = Math.max(1, Math.min(12, Math.ceil((threshold - distBottom) / 4)));
    startAutoScroll(factor * 3.5);
  } else {
    stopAutoScroll();
  }
  const hit = shadow ? shadow.elementFromPoint(clientX, clientY) : null;
  const targetRow = hit?.closest?.('.pst-draft-row');
  qa('.pst-draft-row.drop-before, .pst-draft-row.drop-after').forEach(el => {
    if (el !== targetRow) el.classList.remove('drop-before', 'drop-after');
  });
  if (targetRow && targetRow !== touchDrag.row) {
    const targetRect = targetRow.getBoundingClientRect();
    const after = clientY > targetRect.top + targetRect.height / 2;
    targetRow.classList.toggle('drop-after', after);
    targetRow.classList.toggle('drop-before', !after);
    const baseIndex = Number(targetRow.dataset.index);
    touchDrag.targetIndex = after ? baseIndex + 1 : baseIndex;
  }
}

function onTouchEnd(ev) {
  if (!touchDrag) return;
  stopAutoScroll();
  clearDropHints();
  const { uid, fromIndex, targetIndex } = touchDrag;
  touchDrag = null;
  if (targetIndex !== undefined && targetIndex !== fromIndex && targetIndex !== fromIndex + 1) {
    reorderEntry(uid, targetIndex);
    if (navigator.vibrate) {
      try { navigator.vibrate(18); } catch (e) {}
    }
    if (typeof host.requestAnimationFrame === 'function') {
      host.requestAnimationFrame(() => {
        const el = q('.pst-draft-row[data-uid="' + uid + '"]');
        if (el) {
          el.classList.add('pst-just-dropped');
          el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          setTimeout(() => el.classList.remove('pst-just-dropped'), 1000);
        }
      });
    }
  }
}

function onContextMenu(ev) {
  if (touchDrag || ev.target.closest?.('.pst-grip')) {
    ev.preventDefault();
  }
}

function bindEvents() {
  shell.addEventListener('click', onClick);
  shell.addEventListener('input', onInput);
  shell.addEventListener('change', onChange);
  shell.addEventListener('focusin', onFocusIn);
  shell.addEventListener('dragstart', onDragStart);
  shell.addEventListener('dragover', onDragOver);
  shell.addEventListener('dragleave', onDragLeave);
  shell.addEventListener('drop', onDrop);
  shell.addEventListener('dragend', clearDropHints);
  shell.addEventListener('touchstart', onTouchStart, { passive: false });
  shell.addEventListener('touchmove', onTouchMove, { passive: false });
  shell.addEventListener('touchend', onTouchEnd);
  shell.addEventListener('touchcancel', onTouchEnd);
  shell.addEventListener('contextmenu', onContextMenu);
  shell.addEventListener('keydown', onKeyDown);
  host.addEventListener('resize', onResize);

  if (!escBound) {
    doc.addEventListener(
      'keydown',
      ev => {
        if (ev.key === 'Escape' && state.open) {
          if (!els.modalLayer?.hidden) closeModal();
          else setOpen(false);
        }
        // 入口按钮万一被隐藏/遮挡，仍可用快捷键唤出
        if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.key.toLowerCase() === 'p') {
          ev.preventDefault();
          toggleOpen();
        }
      },
      true,
    );
    escBound = true;
  }
}

function onKeyDown(ev) {
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
    if (ev.target?.tagName === 'TEXTAREA' || ev.target?.tagName === 'INPUT') return;
    ev.preventDefault();
    ev.shiftKey ? redo() : undo();
    return;
  }
  if (ev.altKey && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) {
    if (ev.target?.tagName === 'TEXTAREA' || ev.target?.tagName === 'INPUT') return;
    ev.preventDefault();
    const uidValue = state.ui.selUid;
    if (!uidValue) return;
    if (ev.shiftKey) {
      moveToIndex(uidValue, ev.key === 'ArrowUp' ? 0 : 999999);
    } else {
      moveEntry(uidValue, ev.key === 'ArrowUp' ? -1 : 1);
    }
  }
}

function onResize() {
  if (!mounted) return;
  const narrow = isNarrow();
  const width = host.innerWidth || 0;
  // 手机键盘弹出也会触发 resize，但只改高度；宽度没变就不重渲染，避免输入框丢焦点
  if (narrow === lastNarrow && Math.abs(width - lastWidth) < 80) return;
  lastNarrow = narrow;
  lastWidth = width;
  if (!state.ready) return;
  updateNarrowTabs();
  render();
}

function setNarrowPane(pane) {
  state.ui.narrowPane = pane || 'center';
  if (shell) shell.dataset.pane = state.ui.narrowPane;
  updateNarrowTabs();
  if (state.ui.narrowPane === 'center') renderCenter();
  if (state.ui.narrowPane === 'right') renderRight();
}

function updateNarrowTabs() {
  qa('.pst-narrow-tabs [data-pane]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.pane === state.ui.narrowPane);
  });
}

function onFocusIn(ev) {
  const target = ev.target;
  if (target?.dataset?.field === 'entry-content') {
    contentEditUid = target.dataset.uid;
    contentHistoryPushed = false;
  }
}

function onClick(ev) {
  const target = ev.target.closest('[data-act]');
  if (!target) {
    const row = ev.target.closest('.pst-draft-row');
    if (row && row.dataset.uid) {
      state.ui.selUid = row.dataset.uid;
      renderCenter();
      renderRight();
    }
    return;
  }
  const act = target.dataset.act;

  // 行内按钮不要冒泡成“选中行”
  if (target.tagName === 'BUTTON' || target.tagName === 'INPUT') ev.stopPropagation();

  switch (act) {
    case 'toggle':
      toggleOpen();
      break;
    case 'close':
      setOpen(false);
      break;
    case 'help':
      showHelp();
      break;
    case 'settings':
      showEntrySettings();
      break;
    case 'save':
      showSaveDialog();
      break;
    case 'tab':
      state.ui.leftTab = target.dataset.tab || 'presets';
      persistNow();
      renderLeft();
      break;
    case 'pane':
      setNarrowPane(target.dataset.pane || 'center');
      break;
    case 'open-editor':
      setNarrowPane('right');
      renderRight();
      break;
    case 'rename-current':
      showRenameDraftDialog();
      break;
    case 'rename-draft':
      showRenameDraftDialog(target.dataset.id);
      break;
    case 'copy-id':
      copyText(target.dataset.id || '');
      break;
    case 'refresh-presets':
      presetCache.clear();
      refreshPresetNames();
      renderLeft();
      renderRight();
      toast('预设列表已刷新。', 'info');
      break;
    case 'select-preset':
      state.ui.selPreset = target.dataset.name;
      renderLeft();
      break;
    case 'seed-preset':
      seedFromPreset(target.dataset.name || state.ui.selPreset);
      break;
    case 'append-unique':
      appendUniqueFromPreset(target.dataset.name || state.ui.selPreset);
      break;
    case 'add-source':
      addEntryFromPreset(target.dataset.preset, target.dataset.id);
      break;
    case 'preview-source':
      showSourcePreview(target.dataset.preset, target.dataset.id);
      break;
    case 'select-entry': {
      state.ui.selUid = target.dataset.uid;
      renderCenter();
      renderRight();
      break;
    }
    case 'toggle-entry': {
      const entry = findEntry(target.dataset.uid);
      if (entry) toggleEntryEnabled(entry.uid, !entry.prompt.enabled);
      break;
    }
    case 'move-up':
      moveEntry(target.dataset.uid, -1);
      break;
    case 'move-down':
      moveEntry(target.dataset.uid, 1);
      break;
    case 'move-top':
      moveToIndex(target.dataset.uid, 0);
      break;
    case 'move-bottom':
      moveToIndex(target.dataset.uid, 999999);
      break;
    case 'move-to':
      showMoveToDialog(target.dataset.uid);
      break;
    case 'delete-preset':
      deletePresetByName(target.dataset.name);
      break;
    case 'dup-entry':
      duplicateEntry(target.dataset.uid);
      break;
    case 'del-entry':
      deleteEntry(target.dataset.uid);
      break;
    case 'undo':
      undo();
      break;
    case 'redo':
      redo();
      break;
    case 'clear':
      clearDraft();
      break;
    case 'dedupe':
      dedupeByName();
      break;
    case 'fix-specials':
      fillMissingSpecials();
      break;
    case 'conflicts':
      showConflicts();
      break;
    case 'open-draft':
      setActiveDraft(target.dataset.id);
      if (isNarrow()) setNarrowPane('center');
      break;
    case 'dup-draft':
      duplicateDraft(target.dataset.id);
      if (isNarrow()) setNarrowPane('center');
      break;
    case 'del-draft':
      deleteDraft(target.dataset.id);
      break;
    case 'new-draft':
      createDraftFromCurrent();
      if (isNarrow()) setNarrowPane('center');
      break;
    case 'export-draft':
      exportDraft(target.dataset.id);
      break;
    case 'import-draft':
      importDraftFile();
      break;
    case 'compare-run':
      runCompare();
      break;
    case 'compare-open':
      showCompareResult();
      break;
    case 'compare-swap':
      swapCompare();
      break;
    case 'revert-entry':
      revertEntry(target.dataset.uid);
      break;
    case 'diff-entry':
      showEntryDiff(target.dataset.uid);
      break;
    case 'copy-content':
      copyEntryContent(target.dataset.uid);
      break;
    case 'toggle-setting':
      toggleSetting(target.dataset.key);
      break;
    case 'merge-into':
      mergeEntries(target.dataset.uid, target.dataset.other, 'concat', '\n\n');
      break;
    case 'show-merge':
      showMergeDialog(target.dataset.uid, target.dataset.other);
      break;
    case 'select-replace':
      showSelectiveMerge(target.dataset.uid, target.dataset.other);
      break;
    default:
      break;
  }

  // 打开/关闭、切页等不算“改动草稿”，避免它们阻止首屏的 IndexedDB 草稿恢复
  if (!['toggle', 'close', 'pane', 'tab', 'help', 'select-preset', 'refresh-presets', 'select-entry'].includes(act)) {
    state.userTouched = true;
  }
}

function onInput(ev) {
  state.userTouched = true;
  const el = ev.target;
  const field = el.dataset.field;
  if (!field) return;

  if (field === 'source-query') {
    state.ui.sourceQuery = el.value;
    renderPresetList();
    renderSourceEntries();
    return;
  }
  if (field === 'draft-query') {
    state.ui.draftQuery = el.value;
    renderDraftList();
    return;
  }
  if (field === 'draft-name') {
    const d = activeDraft();
    if (d) {
      d.name = el.value;
      touch(d);
      updateSaveState();
    }
    return;
  }
  if (field === 'entry-name') {
    const entry = findEntry(el.dataset.uid);
    if (entry) {
      entry.prompt.name = el.value;
      touch(activeDraft());
      renderDraftList();
    }
    return;
  }
  if (field === 'entry-content') {
    const entry = findEntry(el.dataset.uid);
    if (entry) {
      if (!(contentHistoryPushed && contentEditUid === el.dataset.uid)) {
        pushHistory(activeDraft(), '编辑条目内容');
        contentHistoryPushed = true;
        contentEditUid = el.dataset.uid;
      }
      entry.prompt.content = el.value;
      touch(activeDraft());
      updateContentStats(entry);
      renderDraftList();
    }
    return;
  }
  if (field === 'entry-depth' || field === 'entry-order') {
    const entry = findEntry(el.dataset.uid);
    if (entry && entry.prompt.position?.type === 'in_chat') {
      entry.prompt.position[field === 'entry-depth' ? 'depth' : 'order'] = clampInt(
        el.value,
        field === 'entry-depth' ? 0 : 0,
        field === 'entry-depth' ? 9999 : 99999,
        field === 'entry-depth' ? 4 : 100,
      );
      touch(activeDraft());
      renderDraftList();
    }
    return;
  }
  if (field === 'setting') {
    const d = activeDraft();
    if (!d || !d.settings) return;
    const key = el.dataset.key;
    d.settings[key] = el.type === 'number' ? Number(el.value) : el.value;
    touch(d);
    updateSaveState();
  }
}

function onChange(ev) {
  state.userTouched = true;
  const el = ev.target;
  const field = el.dataset.field;
  const d = activeDraft();
  if (!d) return;

  if (field === 'entry-role') {
    updateEntryPrompt(el.dataset.uid, { role: el.value });
    renderDraftList();
    return;
  }
  if (field === 'entry-position') {
    const entry = findEntry(el.dataset.uid);
    if (!entry) return;
    pushHistory(d, '修改插入位置');
    entry.prompt.position =
      el.value === 'in_chat' ? { type: 'in_chat', depth: 4, order: 100 } : { type: 'relative' };
    touch(d);
    renderRight();
    renderDraftList();
    return;
  }
  if (field === 'entry-enabled') {
    toggleEntryEnabled(el.dataset.uid, el.checked);
    return;
  }
  if (field === 'compare-a' || field === 'compare-b') {
    if (field === 'compare-a') state.ui.compareA = el.value;
    else state.ui.compareB = el.value;
    persistNow();
    return;
  }
  if (field === 'setting-bool') {
    d.settings[el.dataset.key] = el.checked;
    touch(d);
    return;
  }
  if (field === 'setting-select') {
    d.settings[el.dataset.key] = el.value;
    touch(d);
    return;
  }
}

function toggleEntryEnabled(uidValue, enabled) {
  const d = activeDraft();
  const entry = d?.entries.find(e => e.uid === uidValue);
  if (!entry) return;
  entry.prompt.enabled = Boolean(enabled);
  touch(d);
  renderCenter();
  renderRight();
}

function toggleSetting(key) {
  const d = activeDraft();
  if (!d?.settings) return;
  d.settings[key] = !d.settings[key];
  touch(d);
  renderRight();
}

/* ----------------------------- 渲染入口 ----------------------------- */

function render() {
  if (!mounted || !state.ready) return;
  if (shell) shell.dataset.pane = state.ui.narrowPane || 'center';
  lastNarrow = isNarrow();
  lastWidth = host.innerWidth || 0;
  updateNarrowTabs();
  renderHeader();
  renderLeft();
  renderCenter();
  renderRight();
  renderStatus();
  updateEntrySurfaces();
}

function renderHeader() {
  const d = activeDraft();
  if (!d) return;
  if (doc.activeElement !== els.draftName) els.draftName.value = d.name || '';
  updateSaveState();
  qa('.pst-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.tab === state.ui.leftTab));
}

function updateSaveState() {
  const d = activeDraft();
  if (!d || !els.saveState) return;
  const label = draftSaveLabel(d);
  const dirty = label === '未保存';
  els.saveState.textContent = label;
  els.saveState.classList.toggle('dirty', dirty);
  els.saveState.title = d.savedAt
    ? `上次保存：${fmtTime(d.savedAt)}`
    : d.appliedAt
      ? `已应用到 in_use：${fmtTime(d.appliedAt)}（未写回预设文件）`
      : '尚未保存到预设';
}

function renderLeft() {
  if (!els.leftBody) return;
  qa('.pst-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.tab === state.ui.leftTab));
  const scroll = els.leftBody.scrollTop;
  if (state.ui.leftTab === 'drafts') renderDraftsTab();
  else if (state.ui.leftTab === 'compare') renderCompareTab();
  else renderPresetsTab();
  els.leftBody.scrollTop = scroll;
}

function renderPresetsTab() {
  const names = state.presetNames;
  if (!names.length) {
    els.leftBody.innerHTML = `<div class="pst-empty-small">没有读取到预设。<br>请确认酒馆助手正常加载后点击刷新。</div>`;
    return;
  }
  els.leftBody.innerHTML = `
    <div class="pst-pane-head">
      <input class="pst-input" data-field="source-query" value="${esc(state.ui.sourceQuery)}" placeholder="搜索预设 / 条目" spellcheck="false">
      <button class="pst-icon-btn" data-act="refresh-presets" title="刷新预设与条目缓存">⟳</button>
    </div>
    <div class="pst-preset-list" id="pst-preset-list">${renderPresetListHTML()}</div>
    <div class="pst-source-head" id="pst-source-head"></div>
    <div class="pst-filters" id="pst-filters"></div>
    <div class="pst-source-entries" id="pst-source-entries"></div>
  `;
  renderPresetList();
  renderSourceHead();
  renderFilters();
  renderSourceEntries();
}

function renderPresetListHTML() {
  const query = state.ui.sourceQuery.trim().toLowerCase();
  return state.presetNames
    .filter(name => !query || name.toLowerCase().includes(query) || (name === 'in_use' && '当前使用中'.includes(query)))
    .map(name => {
      const active = name === state.ui.selPreset;
      const label = name === 'in_use' ? '当前使用中（未保存）' : name;
      const loaded = TH.loadedName();
      const isLoaded = name !== 'in_use' && loaded && name === loaded;
      return `<div class="pst-preset ${active ? 'active' : ''}" data-act="select-preset" data-name="${esc(name)}">
        <span class="pst-preset-dot"></span>
        <span class="pst-preset-name" title="${esc(label)}">${esc(label)}</span>
        ${isLoaded ? '<span class="pst-mini-badge">已加载</span>' : ''}
        <span class="pst-preset-ops">
          <button class="pst-mini-btn" data-act="seed-preset" data-name="${esc(name)}" title="以它为底稿">⤓</button>
          <button class="pst-mini-btn" data-act="append-unique" data-name="${esc(name)}" title="追加它的独有条目">＋</button>
          ${name !== 'in_use' ? `<button class="pst-mini-btn danger" data-act="delete-preset" data-name="${esc(name)}" title="删除此预设">✕</button>` : ''}
        </span>
      </div>`;
    })
    .join('');
}

function renderPresetList() {
  const list = q('#pst-preset-list');
  if (list) list.innerHTML = renderPresetListHTML();
}

function renderSourceHead() {
  const head = q('#pst-source-head');
  if (!head) return;
  const name = state.ui.selPreset;
  if (!name) {
    head.innerHTML = '<div class="pst-muted">选择一个预设查看条目</div>';
    return;
  }
  head.innerHTML = `
    <div class="pst-source-title">
      <span class="pst-ellipsis" title="${esc(name === 'in_use' ? '当前使用中（未保存）' : name)}">${esc(name === 'in_use' ? '当前使用中' : name)}</span>
    </div>
    <div class="pst-source-actions">
      <button class="pst-btn pst-btn-sm" data-act="seed-preset" data-name="${esc(name)}">作为底稿</button>
      <button class="pst-btn pst-btn-sm" data-act="append-unique" data-name="${esc(name)}">追加独有</button>
      ${name !== 'in_use' ? `<button class="pst-btn pst-btn-sm danger" data-act="delete-preset" data-name="${esc(name)}">删除预设</button>` : ''}
    </div>
  `;
}

function renderFilters() {
  const box = q('#pst-filters');
  if (!box) return;
  const filters = [
    ['all', '全部'],
    ['enabled', '启用'],
    ['normal', '普通'],
    ['special', '特殊'],
    ['depth', '深度'],
  ];
  box.innerHTML = filters
    .map(
      ([key, label]) =>
        `<button class="pst-chip ${state.ui.sourceFilter === key ? 'active' : ''}" data-act="source-filter" data-filter="${key}">${label}</button>`,
    )
    .join('');
  // 事件在 onClick 里统一处理
  box.querySelectorAll('[data-act="source-filter"]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.ui.sourceFilter = btn.dataset.filter;
      renderFilters();
      renderSourceEntries();
    });
  });
}

function getSelectedPresetSafe() {
  const name = state.ui.selPreset;
  if (!name) return null;
  try {
    return presetCache.get(name);
  } catch (err) {
    return { __error: String(err?.message || err) };
  }
}

function renderSourceEntries() {
  const box = q('#pst-source-entries');
  if (!box) return;
  const preset = getSelectedPresetSafe();
  if (!preset) {
    box.innerHTML = '<div class="pst-empty-small">未选择预设</div>';
    return;
  }
  if (preset.__error) {
    box.innerHTML = `<div class="pst-empty-small">读取失败：${esc(preset.__error)}</div>`;
    return;
  }
  const query = state.ui.sourceQuery.trim().toLowerCase();
  const filter = state.ui.sourceFilter;
  let list = [...(preset.prompts || []), ...(preset.prompts_unused || []).map(p => ({ ...p, __unused: true }))];
  list = list.filter(p => {
    if (query && !String(p.name || '').toLowerCase().includes(query) && !String(p.id || '').includes(query)) return false;
    if (filter === 'enabled' && !p.enabled) return false;
    if (filter === 'normal' && promptType(p) !== 'normal') return false;
    if (filter === 'special' && promptType(p) === 'normal') return false;
    if (filter === 'depth' && p.position?.type !== 'in_chat') return false;
    return true;
  });
  if (!list.length) {
    box.innerHTML = '<div class="pst-empty-small">没有匹配的条目</div>';
    return;
  }
  const limited = list.slice(0, 400);
  const rows = limited
    .map(p => {
      const disabled = !p.enabled;
      return `<div class="pst-entry-row ${disabled ? 'disabled' : ''}" draggable="true"
        data-act="preview-source" data-preset="${esc(state.ui.selPreset)}" data-id="${esc(p.id)}"
        title="点击预览，拖动到中间草稿，双击直接加入">
        <span class="pst-dot ${p.enabled ? 'on' : ''}"></span>
        <div class="pst-entry-main">
          <div class="pst-entry-name">${esc(p.name || p.id)}${p.__unused ? ' <span class="pst-mini-badge">未启用</span>' : ''}</div>
          <div class="pst-entry-meta">${esc(metaText(p))}</div>
        </div>
        <button class="pst-add-btn" data-act="add-source" data-preset="${esc(state.ui.selPreset)}" data-id="${esc(p.id)}" title="加入草稿">＋</button>
      </div>`;
    })
    .join('');
  box.innerHTML =
    rows +
    (list.length > limited.length
      ? `<div class="pst-empty-small">还有 ${list.length - limited.length} 条未显示，请用搜索缩小范围。</div>`
      : '');
}

function renderCenter() {
  if (!els.toolbar || !els.draftList) return;
  const d = activeDraft();
  if (!d) return;
  renderToolbar();
  renderDraftList();
  renderMobileBar();
}

function renderToolbar() {
  const d = activeDraft();
  if (!d) return;
  const groups = conflictGroups(d);
  const totalChars = d.entries.reduce((n, e) => n + String(e.prompt.content ?? '').length, 0);
  const totalTokens = d.entries.reduce((n, e) => n + estimateTokens(e.prompt.content), 0);
  const enabled = d.entries.filter(e => e.prompt.enabled).length;
  const missing = missingSpecialIds(d);
  const canUndo = d._undo.length > 0;
  const canRedo = d._redo.length > 0;
  els.toolbar.innerHTML = `
    <div class="pst-mobile-head">
      <button class="pst-mobile-draft" data-act="rename-current" title="重命名草稿">
        <span class="pst-mobile-draft-name">${esc(d.name || '未命名缝合')}</span>
        <span class="pst-mobile-draft-edit">✎</span>
      </button>
      <span class="pst-mobile-save ${draftSaveLabel(d) === '未保存' ? 'dirty' : ''}">${esc(draftSaveLabel(d))}</span>
    </div>
    <div class="pst-toolbar-left">
      <div class="pst-stats">
        <span class="pst-stat"><b>${d.entries.length}</b> 条</span>
        <span class="pst-stat">启用 <b>${enabled}</b></span>
        <span class="pst-stat">${fmtInt(totalChars)} 字</span>
        <span class="pst-stat">≈ ${fmtInt(totalTokens)} tok</span>
        ${groups.length ? `<span class="pst-stat warn" title="存在同名条目">冲突 ${groups.length}</span>` : ''}
      </div>
      <div class="pst-toolbar-actions">
        <input class="pst-input pst-filter-input" data-field="draft-query" value="${esc(state.ui.draftQuery)}" placeholder="筛选草稿条目" spellcheck="false">
        <button class="pst-icon-btn" data-act="undo" title="撤销 (Ctrl+Z)" ${canUndo ? '' : 'disabled'}>↶</button>
        <button class="pst-icon-btn" data-act="redo" title="重做 (Ctrl+Shift+Z)" ${canRedo ? '' : 'disabled'}>↷</button>
        ${missing.length ? `<button class="pst-btn pst-btn-sm" data-act="fix-specials" title="从底板补齐缺失的系统/占位条目">补齐占位 ${missing.length}</button>` : ''}
        <button class="pst-btn pst-btn-sm" data-act="conflicts" title="检查同名条目">冲突</button>
        <button class="pst-btn pst-btn-sm" data-act="dedupe" title="按名称去重">去重</button>
        <button class="pst-btn pst-btn-sm danger" data-act="clear">清空</button>
      </div>
    </div>
  `;
}

function draftSaveLabel(d) {
  if (!d) return '';
  const stamp = Math.max(d.savedAt || 0, d.appliedAt || 0);
  if (d.updatedAt > stamp) return '未保存';
  if ((d.appliedAt || 0) > (d.savedAt || 0)) return '已应用';
  return '已保存';
}

function renderMobileBar() {
  const bar = els.mobileBar;
  if (!bar) return;
  const entry = state.ui.selUid ? findEntry(state.ui.selUid) : null;
  const d = activeDraft();
  if (!entry || !d || !isNarrow()) {
    bar.hidden = true;
    bar.innerHTML = '';
    return;
  }
  const index = d.entries.indexOf(entry);
  bar.hidden = false;
  bar.innerHTML =
    '<div class="pst-mobile-bar-info">' +
      '<span class="pst-mobile-bar-index">' + (index + 1) + '/' + d.entries.length + '</span>' +
      '<span class="pst-ellipsis">' + esc(entry.prompt.name || entry.prompt.id) + '</span>' +
    '</div>' +
    '<div class="pst-mobile-bar-actions">' +
      '<button class="pst-mobile-act" data-act="move-top" data-uid="' + entry.uid + '" title="置顶到第1位"><b>⤒</b><span>置顶</span></button>' +
      '<button class="pst-mobile-act" data-act="move-up" data-uid="' + entry.uid + '"><b>↑</b><span>上移</span></button>' +
      '<button class="pst-mobile-act" data-act="move-down" data-uid="' + entry.uid + '"><b>↓</b><span>下移</span></button>' +
      '<button class="pst-mobile-act" data-act="move-bottom" data-uid="' + entry.uid + '" title="置底到末尾"><b>⤓</b><span>置底</span></button>' +
      '<button class="pst-mobile-act" data-act="move-to" data-uid="' + entry.uid + '" title="输入序号跳转"><b>#</b><span>移至…</span></button>' +
      '<button class="pst-mobile-act primary" data-act="open-editor" data-uid="' + entry.uid + '"><b>✎</b><span>编辑</span></button>' +
      '<button class="pst-mobile-act danger" data-act="del-entry" data-uid="' + entry.uid + '"><b>✕</b><span>删除</span></button>' +
    '</div>';
}
function renderDraftList() {
  if (!els.draftList) return;
  const d = activeDraft();
  if (!d) return;
  const list = els.draftList;
  const scroll = list.scrollTop;
  const groups = conflictGroups(d);
  const dupUids = new Set(groups.flatMap(g => g.entries.map(e => e.uid)));
  const query = state.ui.draftQuery.trim().toLowerCase();

  if (!d.entries.length) {
    list.innerHTML = `
      <div class="pst-empty">
        <div class="pst-empty-icon">✂</div>
        <div class="pst-empty-title">把不同预设的条目缝到一起</div>
        <div class="pst-empty-text">
          在左侧选择一个预设，点条目右侧的「＋」加入草稿；也可以直接拖动条目到中间。<br>
          草稿的顺序就是保存后的条目顺序。
        </div>
        <div class="pst-empty-actions">
          <button class="pst-btn pst-btn-primary" data-act="seed-preset" data-name="${esc(state.ui.selPreset || 'in_use')}">以当前选中的预设为底稿</button>
          <button class="pst-btn" data-act="new-draft">新建空白草稿</button>
        </div>
        <div class="pst-empty-hint">提示：以「in_use」为底稿会复制当前正在使用的预设内容（包含未保存的改动）。</div>
      </div>`;
    list.scrollTop = 0;
    return;
  }

  const visible = d.entries.filter(e => !query || String(e.prompt.name || '').toLowerCase().includes(query));
  if (!visible.length) {
    list.innerHTML = `<div class="pst-empty-small">没有匹配「${esc(query)}」的条目</div>`;
    return;
  }

  const rows = visible
    .map(entry => {
      const idx = d.entries.indexOf(entry);
      const p = entry.prompt;
      const modified = entryModified(entry);
      const empty = promptType(p) !== 'placeholder' && !String(p.content ?? '').trim();
      const dup = dupUids.has(entry.uid);
      const selected = state.ui.selUid === entry.uid;
      return `<div class="pst-draft-row ${selected ? 'selected' : ''} ${p.enabled ? '' : 'disabled'}"
        data-uid="${entry.uid}" data-index="${idx}" draggable="true" data-act="select-entry">
        <span class="pst-grip" title="拖动排序">⋮⋮</span>
        <span class="pst-index" data-act="move-to" data-uid="${entry.uid}" title="点击调整位置序号 (当前第 ${idx + 1} 位)" style="cursor: pointer; text-decoration: underline dotted rgba(127,157,255,0.45);">${String(idx + 1).padStart(2, '0')}</span>
        <label class="pst-switch" data-act="toggle-entry" data-uid="${entry.uid}" title="启用/停用">
          <input type="checkbox" ${p.enabled ? 'checked' : ''} tabindex="-1" aria-label="启用条目">
          <span class="pst-switch-track"></span>
        </label>
        <div class="pst-row-main">
          <div class="pst-row-name">
            <span class="pst-name-text">${esc(p.name || p.id)}</span>
            ${entry.source ? `<span class="pst-src-badge" style="${sourceBadgeStyle(entry.source)}" title="来自 ${esc(entry.source)}">${esc(shortSourceName(entry.source))}</span>` : '<span class="pst-src-badge blank">手写</span>'}
            ${isSpecialId(p.id) ? `<span class="pst-type-badge">${esc(promptMetaLabel(p))}</span>` : ''}
            ${modified ? '<span class="pst-flag changed" title="与来源版本不同">已改</span>' : ''}
            ${dup ? '<span class="pst-flag dup" title="草稿中存在同名条目">同名</span>' : ''}
            ${empty ? '<span class="pst-flag empty" title="内容为空">空</span>' : ''}
          </div>
          <div class="pst-row-meta">
            ${esc(metaText(p))}
          </div>
        </div>
        <div class="pst-row-actions">
          <button class="pst-icon-btn" data-act="move-up" data-uid="${entry.uid}" title="上移">↑</button>
          <button class="pst-icon-btn" data-act="move-down" data-uid="${entry.uid}" title="下移">↓</button>
          <button class="pst-icon-btn" data-act="dup-entry" data-uid="${entry.uid}" title="复制条目">⧉</button>
          <button class="pst-icon-btn danger" data-act="del-entry" data-uid="${entry.uid}" title="删除条目">✕</button>
        </div>
      </div>`;
    })
    .join('');

  list.innerHTML = rows;
  list.scrollTop = scroll;
}

function scrollEntryIntoView(uidValue) {
  if (!uidValue || !state.open) return;
  if (isNarrow() && state.ui.narrowPane !== 'center') return;
  const run = () => {
    const row = q(`.pst-draft-row[data-uid="${uidValue}"]`);
    row?.scrollIntoView({ block: 'nearest' });
  };
  if (typeof host.requestAnimationFrame === 'function') {
    host.requestAnimationFrame(() => host.requestAnimationFrame(run));
  } else {
    setTimeout(run, 30);
  }
}

function renderRight() {
  const d = activeDraft();
  if (!d || !els.right) return;
  const entry = state.ui.selUid ? findEntry(state.ui.selUid) : null;
  const scroll = els.right.scrollTop;
  els.right.innerHTML = entry ? renderInspectorEntry(d, entry) : renderOverview(d);
  els.right.scrollTop = scroll;
}

function renderOverview(d) {
  const groups = conflictGroups(d);
  const ext = d.extensions || {};
  const regexCount = Array.isArray(ext.regex_scripts) ? ext.regex_scripts.length : Array.isArray(ext.regex) ? ext.regex.length : 0;
  const scripts = ext?.tavern_helper?.scripts;
  const scriptCount = Array.isArray(scripts) ? scripts.length : 0;
  const baseLabel = d.basePreset ? (d.basePreset === 'in_use' ? '当前使用中' : d.basePreset) : '空白（未绑定底板）';
  const s = d.settings || {};
  return `
    <div class="pst-inspector">
      <div class="pst-inspector-section">
        <div class="pst-section-title">草稿概览</div>
        <div class="pst-kv"><span>底板</span><b title="${esc(baseLabel)}">${esc(baseLabel)}</b></div>
        <div class="pst-kv"><span>条目</span><b>${d.entries.length} 条 · 启用 ${d.entries.filter(e => e.prompt.enabled).length}</b></div>
        <div class="pst-kv"><span>同名冲突</span><b class="${groups.length ? 'warn-text' : ''}">${groups.length} 组</b></div>
        <div class="pst-kv"><span>扩展数据</span><b>正则 ${regexCount} · 脚本 ${scriptCount}</b></div>
        <div class="pst-kv"><span>上次保存</span><b>${d.savedAt ? fmtTime(d.savedAt) : '尚未保存'}</b></div>
      </div>

      <div class="pst-inspector-section">
        <div class="pst-section-title">采样参数 <span class="pst-muted">随草稿保存</span></div>
        <div class="pst-settings-grid">
          ${settingInput('温度', 'temperature', s.temperature, 0.01)}
          ${settingInput('Top P', 'top_p', s.top_p, 0.01)}
          ${settingInput('存在惩罚', 'presence_penalty', s.presence_penalty, 0.01)}
          ${settingInput('频率惩罚', 'frequency_penalty', s.frequency_penalty, 0.01)}
          ${settingInput('上下文', 'max_context', s.max_context, 1)}
          ${settingInput('最大回复', 'max_completion_tokens', s.max_completion_tokens, 1)}
        </div>
        <label class="pst-check-row">
          <input type="checkbox" data-field="setting-bool" data-key="should_stream" ${s.should_stream ? 'checked' : ''}>
          <span>启用流式传输</span>
        </label>
        <div class="pst-note">参数来自底板预设；保存时会写入新预设。修改会立即反映在草稿中。</div>
      </div>

      <div class="pst-inspector-section">
        <div class="pst-section-title">下一步</div>
        <div class="pst-note">
          从左栏挑选条目，点击中间条目可在右侧编辑内容、角色与插入位置。<br>
          完成后点右上角「保存为预设」。
        </div>
      </div>
    </div>`;
}

function settingInput(label, key, value, step) {
  return `<label class="pst-setting-field">
    <span>${esc(label)}</span>
    <input class="pst-input" type="number" step="${step}" data-field="setting" data-key="${esc(key)}" value="${esc(value ?? '')}">
  </label>`;
}

function renderInspectorEntry(d, entry) {
  const p = entry.prompt;
  const type = promptType(p);
  const modified = entryModified(entry);
  const content = String(p.content ?? '');
  const isPlaceholder = type === 'placeholder';
  const canPosition = (type === 'normal' || isPlaceholder) && p.id !== 'dialogueExamples' && p.id !== 'chatHistory';
  const sameName = d.entries.filter(
    e =>
      e.uid !== entry.uid &&
      !isSpecialId(e.prompt.id) &&
      !isSpecialId(p.id) &&
      normName(e.prompt.name) === normName(p.name),
  );
  const sourceLabel = entry.source ? (entry.source === 'in_use' ? '当前使用中' : entry.source) : '手写';
  return `
    <div class="pst-inspector">
      <div class="pst-inspector-head">
        <button class="pst-icon-btn pst-mobile-back" data-act="pane" data-pane="center" title="返回草稿列表">←</button>
        <div class="pst-inspector-title-wrap">
          <span class="pst-type-badge big">${esc(promptMetaLabel(p))}</span>
          <span class="pst-inspector-title" title="${esc(p.name)}">${esc(p.name || p.id)}</span>
        </div>
        <button class="pst-icon-btn" data-act="revert-entry" data-uid="${entry.uid}" title="还原为来源版本" ${entry.original && modified ? '' : 'disabled'}>↺</button>
      </div>

      <div class="pst-inspector-section">
        <div class="pst-form-row">
          <label>名称</label>
          <input class="pst-input" data-field="entry-name" data-uid="${entry.uid}" value="${esc(p.name)}" spellcheck="false">
        </div>
        <div class="pst-form-grid">
          <label class="pst-form-field">
            <span>角色</span>
            <select class="pst-select" data-field="entry-role" data-uid="${entry.uid}">
              ${['system', 'user', 'assistant'].map(r => `<option value="${r}" ${p.role === r ? 'selected' : ''}>${esc(roleLabel(r))}</option>`).join('')}
            </select>
          </label>
          <label class="pst-form-field">
            <span>插入</span>
            <select class="pst-select" data-field="entry-position" data-uid="${entry.uid}" ${canPosition ? '' : 'disabled'}>
              <option value="relative" ${p.position?.type !== 'in_chat' ? 'selected' : ''}>相对位置</option>
              <option value="in_chat" ${p.position?.type === 'in_chat' ? 'selected' : ''}>聊天内插入</option>
            </select>
          </label>
          <label class="pst-form-field">
            <span>启用</span>
            <span class="pst-inline-check"><input type="checkbox" data-field="entry-enabled" data-uid="${entry.uid}" ${p.enabled ? 'checked' : ''}></span>
          </label>
        </div>
        ${
          p.position?.type === 'in_chat' && canPosition
            ? `<div class="pst-form-grid three">
                <label class="pst-form-field"><span>深度</span><input class="pst-input" type="number" min="0" max="9999" data-field="entry-depth" data-uid="${entry.uid}" value="${esc(p.position.depth ?? 4)}"></label>
                <label class="pst-form-field"><span>顺序</span><input class="pst-input" type="number" min="0" max="99999" data-field="entry-order" data-uid="${entry.uid}" value="${esc(p.position.order ?? 100)}"></label>
                <div class="pst-form-field"><span>ID</span><code class="pst-code" title="${esc(p.id)}">${esc(String(p.id).slice(0, 10))}</code></div>
              </div>`
            : `<div class="pst-form-row pst-id-row"><label>ID</label><code class="pst-code" title="${esc(p.id)}">${esc(p.id)}</code>
                <button class="pst-icon-btn" data-act="copy-id" data-id="${esc(p.id)}" title="复制 ID">⧉</button></div>`
        }
      </div>

      <div class="pst-inspector-section pst-content-section">
        <div class="pst-content-head">
          <span class="pst-section-title">${isPlaceholder ? '占位条目' : '内容'}</span>
          <span class="pst-content-stats" data-uid="${entry.uid}">${fmtInt(content.length)} 字 · ${countLines(content)} 行 · ≈${fmtInt(estimateTokens(content))} tok</span>
        </div>
        ${
          isPlaceholder
            ? `<div class="pst-placeholder-note">这是占位条目，用于决定角色卡/世界书/聊天记录的插入位置，本身没有内容。</div>`
            : `<textarea class="pst-content" data-field="entry-content" data-uid="${entry.uid}" spellcheck="false" placeholder="条目内容…">${esc(content)}</textarea>`
        }
        <div class="pst-content-foot">
          <span class="pst-source-line">来源：${esc(sourceLabel)}${entry.mergeNote ? ` · 合并自 ${esc(entry.mergeNote)}` : ''}</span>
          <span class="pst-diff-state ${modified ? 'changed' : ''}">${modified ? '已改动' : '与来源一致'}</span>
        </div>
      </div>

      <div class="pst-inspector-actions">
        <button class="pst-btn pst-btn-sm" data-act="move-top" data-uid="${entry.uid}" title="直接置顶到第 1 位" ${d.entries.indexOf(entry) === 0 ? 'disabled' : ''}>置顶 ⤒</button>
        <button class="pst-btn pst-btn-sm" data-act="move-up" data-uid="${entry.uid}" title="上移一位 (Alt+↑)" ${d.entries.indexOf(entry) === 0 ? 'disabled' : ''}>上移 ↑</button>
        <button class="pst-btn pst-btn-sm" data-act="move-down" data-uid="${entry.uid}" title="下移一位 (Alt+↓)" ${d.entries.indexOf(entry) === d.entries.length - 1 ? 'disabled' : ''}>下移 ↓</button>
        <button class="pst-btn pst-btn-sm" data-act="move-bottom" data-uid="${entry.uid}" title="直接置底到末尾" ${d.entries.indexOf(entry) === d.entries.length - 1 ? 'disabled' : ''}>置底 ⤓</button>
        <button class="pst-btn pst-btn-sm" data-act="move-to" data-uid="${entry.uid}" title="输入目标序号精准跳转">移至… (${d.entries.indexOf(entry) + 1}/${d.entries.length})</button>
        <button class="pst-btn pst-btn-sm" data-act="diff-entry" data-uid="${entry.uid}" ${entry.original && modified ? '' : 'disabled'}>查看差异</button>
        ${sameName.length ? `<button class="pst-btn pst-btn-sm" data-act="select-replace" data-uid="${entry.uid}" data-other="${sameName[0].uid}">快速对比</button>` : ''}
        <button class="pst-btn pst-btn-sm" data-act="copy-content" data-uid="${entry.uid}" ${isPlaceholder ? 'disabled' : ''}>复制内容</button>
        <button class="pst-btn pst-btn-sm danger" data-act="del-entry" data-uid="${entry.uid}">删除条目</button>
      </div>

      ${
        sameName.length
          ? `<div class="pst-inspector-section">
              <div class="pst-section-title">同名条目 <span class="pst-muted">${sameName.length} 条</span></div>
              ${sameName
                .map(
                  other => `<div class="pst-same-row">
                    <span class="pst-ellipsis" title="${esc(other.prompt.name)}">${esc(other.source || '手写')} · ${fmtInt(String(other.prompt.content ?? '').length)} 字</span>
                    <button class="pst-btn pst-btn-xs" data-act="show-merge" data-uid="${entry.uid}" data-other="${other.uid}">合并…</button>
                    <button class="pst-btn pst-btn-xs" data-act="select-replace" data-uid="${entry.uid}" data-other="${other.uid}">选择替换…</button>
                  </div>`,
                )
                .join('')}
            </div>`
          : ''
      }
    </div>`;
}

function updateContentStats(entry) {
  const stats = q(`.pst-content-stats[data-uid="${entry.uid}"]`);
  if (stats) {
    const content = String(entry.prompt.content ?? '');
    stats.textContent = `${fmtInt(content.length)} 字 · ${countLines(content)} 行 · ≈${fmtInt(estimateTokens(content))} tok`;
  }
  const diff = q('.pst-diff-state');
  if (diff) {
    const modified = entryModified(entry);
    diff.textContent = modified ? '已改动' : '与来源一致';
    diff.classList.toggle('changed', modified);
  }
}

function renderStatus() {
  if (!els.status) return;
  const d = activeDraft();
  const undoCount = d?._undo.length || 0;
  const cacheSize = state.cache.size;
  const loaded = TH.loadedName();
  els.status.innerHTML = `
    <span>${state.busy ? esc(state.busy) : esc(state.apiError ? '接口异常：' + state.apiError : '就绪')}</span>
    <span class="pst-status-right">
      <span>草稿 ${state.drafts.length}</span>
      <span>缓存预设 ${cacheSize}</span>
      <span>撤销 ${undoCount}/${PST_MAX_UNDO}</span>
      <span title="当前酒馆加载的预设">${loaded ? '加载中：' + esc(loaded) : ''}</span>
    </span>
  `;
}


/* =========================================================================
 * 预设缝合台 · 弹窗、提示、草稿页、对比页、拖拽
 * ========================================================================= */

/* ----------------------------- Toast ----------------------------- */

function toast(message, kind = 'info') {
  if (!els.toastLayer) return;
  const item = doc.createElement('div');
  item.className = `pst-toast ${kind}`;
  item.textContent = message;
  els.toastLayer.append(item);
  setTimeout(() => {
    item.classList.add('out');
    setTimeout(() => item.remove(), 260);
  }, 3400);
}

/* ----------------------------- Modal ----------------------------- */

let modalOnClose = null;

function openModal({ title, subtitle = '', body = '', width = 560, actions = [], onClose = null, className = '' }) {
  closeModal(true);
  if (els.toastLayer) els.toastLayer.innerHTML = '';
  modalOnClose = onClose;
  const layer = els.modalLayer;
  layer.hidden = false;
  layer.innerHTML = `
    <div class="pst-modal-backdrop" data-modal-close></div>
    <div class="pst-modal ${className}" style="max-width:${width}px">
      <div class="pst-modal-head">
        <div>
          <div class="pst-modal-title">${esc(title)}</div>
          ${subtitle ? `<div class="pst-modal-sub">${esc(subtitle)}</div>` : ''}
        </div>
        <button class="pst-icon-btn" data-modal-close title="关闭">✕</button>
      </div>
      <div class="pst-modal-body"></div>
      ${
        actions.length
          ? `<div class="pst-modal-actions">${actions
              .map((a, i) => {
                const kind = a.kind === 'primary' ? 'pst-btn-primary' : a.kind === 'danger' ? 'danger' : a.kind || '';
                return `<button class="pst-btn ${esc(kind)}" data-modal-act="${i}">${esc(a.label)}</button>`;
              })
              .join('')}</div>`
          : ''
      }
    </div>`;
  const bodyEl = layer.querySelector('.pst-modal-body');
  if (typeof body === 'string') bodyEl.innerHTML = body;
  else if (body) bodyEl.append(body);

  const close = () => closeModal();
  layer.querySelectorAll('[data-modal-close]').forEach(el => el.addEventListener('click', close));
  layer.querySelectorAll('[data-modal-act]').forEach(btn => {
    btn.addEventListener('click', () => {
      const action = actions[Number(btn.dataset.modalAct)];
      if (!action) return;
      const result = action.onClick ? action.onClick(close, bodyEl) : undefined;
      if (result === false) return;
      if (action.keepOpen) return;
      close();
    });
  });

  // 自动聚焦第一个输入框（手机端不弹键盘，避免遮挡弹窗）
  if (!isNarrow()) {
    setTimeout(() => {
      const first = bodyEl.querySelector('input:not([type="radio"]):not([type="checkbox"]), select, textarea');
      if (first) first.focus();
    }, 30);
  }

  return { close, bodyEl, layer };
}

function closeModal(silent = false) {
  if (!els.modalLayer) return;
  els.modalLayer.hidden = true;
  els.modalLayer.innerHTML = '';
  const cb = modalOnClose;
  modalOnClose = null;
  if (!silent && cb) cb();
}

function confirmDialog(title, message, okText = '确定', options = {}) {
  return new Promise(resolve => {
    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    openModal({
      title,
      width: 460,
      body: `<div class="pst-confirm-text">${esc(message)}</div>`,
      actions: [
        { label: '取消', onClick: () => finish(false) },
        { label: okText, kind: options.danger === false ? 'primary' : 'danger', onClick: () => finish(true) },
      ],
      onClose: () => finish(false),
    });
  });
}

/* ----------------------------- 帮助 ----------------------------- */

function showEntrySettings() {
  const side = state.ui.floatSide;
  const isOn = key =>
    key === 'float' ? state.ui.entryFloat : key === 'quick' ? state.ui.entryQuickReply : state.ui.entryMenu;
  const option = (key, icon, title, desc) => `
    <label class="pst-entry-option ${isOn(key) ? 'active' : ''}">
      <input type="checkbox" data-entry-key="${key}" ${isOn(key) ? 'checked' : ''}>
      <span class="pst-entry-option-icon">${icon}</span>
      <span class="pst-entry-option-text"><b>${title}</b><small>${desc}</small></span>
    </label>`;

  const { bodyEl } = openModal({
    title: '入口位置',
    subtitle: '三个入口可同时开启，至少保留一个（参考命定 Prime）',
    width: 580,
    body: `
      <div class="pst-entry-options">
        ${option('float', '▣', '悬浮框', '页面角落的悬浮按钮，可切换右下 / 左下。')}
        ${option('quick', '▤', '快捷回复栏（输入框上方）', '没有快捷回复栏时显示在输入区。')}
        ${option('menu', '☰', '拓展菜单（魔术棒）', '向酒馆魔术棒/扩展菜单注入「预设缝合台」入口。')}
      </div>
      <div class="pst-float-side ${state.ui.entryFloat ? '' : 'disabled'}">
        <span>悬浮按钮位置</span>
        <button class="pst-side-btn ${side === 'right' ? 'active' : ''}" data-side="right" type="button" ${state.ui.entryFloat ? '' : 'disabled'}>右下角</button>
        <button class="pst-side-btn ${side === 'left' ? 'active' : ''}" data-side="left" type="button" ${state.ui.entryFloat ? '' : 'disabled'}>左下角</button>
      </div>
      <div class="pst-entry-note">
        三个入口相互独立：可以只开一个，也可以同时开三个。全部关闭会被拒绝，避免下次找不到入口。
        拓展菜单不存在时会自动保留快捷回复栏按钮兜底；任何情况下都可以用 <b>Ctrl+Shift+P</b> 唤出面板。
      </div>`,
    actions: [{ label: '关闭' }],
  });

  const syncUI = () => {
    bodyEl.querySelectorAll('[data-entry-key]').forEach(input => {
      const key = input.dataset.entryKey;
      input.closest('.pst-entry-option')?.classList.toggle('active', isOn(key));
    });
    bodyEl.querySelectorAll('.pst-float-side [data-side]').forEach(btn => {
      btn.disabled = !state.ui.entryFloat;
      btn.classList.toggle('active', state.ui.floatSide === btn.dataset.side);
    });
    bodyEl.querySelector('.pst-float-side')?.classList.toggle('disabled', !state.ui.entryFloat);
  };

  bodyEl.querySelectorAll('[data-entry-key]').forEach(input => {
    input.addEventListener('change', () => {
      const key = input.dataset.entryKey;
      const ok = setEntryPoints({ [key]: input.checked });
      if (!ok) input.checked = !input.checked;
      syncUI();
    });
  });
  bodyEl.querySelectorAll('[data-side]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!state.ui.entryFloat) return;
      setFloatSide(btn.dataset.side);
      syncUI();
    });
  });
}

function showHelp() {
  openModal({
    title: '使用说明 · 预设缝合台',
    subtitle: `v${PST_VERSION} · 酒馆工具箱`,
    width: 720,
    body: `
      <div class="pst-help">
        <div class="pst-help-section">
          <h4>它能做什么</h4>
          <p>把任意多个酒馆预设里的提示词条目，挑到同一张工作台上：调顺序、改内容、改角色和插入位置、合并同名条目，最后保存成一个新预设。底板预设的采样参数、正则与脚本扩展会被原样保留。</p>
        </div>
        <div class="pst-help-section">
          <h4>典型流程</h4>
          <ol>
            <li>左侧选一个预设，点 <b>作为底稿</b> —— 整套条目会载入草稿，适合“以某套为骨架改”。</li>
            <li>再选其他预设，点条目右侧 <b>＋</b> 加入，或直接拖进中间列表；<b>追加独有</b> 会批量追加不重名的条目。</li>
            <li>加入的条目如果和草稿里的条目同名，会自动插到同名条目后面紧贴，方便对照。</li>
            <li>拖动行首的 <b>⋮⋮</b> 排序；点条目在右侧改内容、角色、相对位置或聊天内深度。</li>
            <li>用 <b>冲突</b> 检查同名条目：可保留首条、保留末条或拼接内容；<b>去重</b> 可一键保首条。</li>
            <li>同名条目可点 <b>选择替换…</b> / <b>快速对比</b>，按差异段挑选“当前”或“对比”的正文，应用后只替换内容。</li>
            <li>右上角 <b>保存为预设</b>：另存新预设、覆盖现有预设，或只应用到当前使用中的预设（不写文件）。</li>
          </ol>
        </div>
        <div class="pst-help-section">
          <h4>注意</h4>
          <ul>
            <li>系统条目（main/nsfw/jailbreak/enhanceDefinitions）与占位条目（聊天记录、角色描述等）每种只能有一个；重复时保存会被拦截。</li>
            <li><b>chatHistory</b> 占位条目是必需的，删掉会导致对话记录无法插入。</li>
            <li>同名条目的 ID 可能相同；保存时重复的普通条目会自动换新 ID，不会冲突。</li>
            <li>覆盖预设会直接替换旧版本，不保留备份；重要草稿请先在「草稿」页导出 JSON。</li>
            <li>草稿自动保存在浏览器本地；清理站点数据会丢失，重要草稿请导出 JSON。</li>
          </ul>
        </div>
        <div class="pst-help-section">
          <h4>快捷键</h4>
          <p><code>Esc</code> 关闭弹窗/面板 · <code>Ctrl+Shift+P</code> 随时唤出面板 · <code>Ctrl+Z</code> 撤销 · <code>Ctrl+Shift+Z</code> 重做 · 行首 <code>⋮⋮</code> 拖动排序</p>
        </div>
        <div class="pst-help-section">
          <h4>入口位置</h4>
          <p>点右上角 <b>⚙</b> 可分别开启 <b>悬浮框</b>、<b>快捷回复栏（输入框上方）</b>、<b>拓展菜单（魔术棒）</b>，三个可以同时开启，至少保留一个。没有快捷回复栏时，按钮显示在输入区。</p>
        </div>
        <div class="pst-help-section">
          <h4>数据边界</h4>
          <p>本脚本只读写酒馆预设（通过酒馆助手 API），不修改世界书、角色卡、聊天记录与酒馆原生设置文件。保存“新预设”不会自动切换；可在保存时勾选“保存后切换”。</p>
        </div>
      </div>`,
    actions: [{ label: '知道了', kind: 'primary' }],
  });
}

/* ----------------------------- 来源预览 ----------------------------- */

function showSourcePreview(presetName, promptId) {
  let preset;
  try {
    preset = presetCache.get(presetName, true);
  } catch (err) {
    toast('读取预设失败：' + (err?.message || err), 'error');
    return;
  }
  const prompt = [...preset.prompts, ...(preset.prompts_unused || [])].find(p => p.id === promptId);
  if (!prompt) {
    toast('条目不存在，预设可能已更新。', 'warn');
    return;
  }
  const content = String(prompt.content ?? '');
  const isPlaceholder = promptType(prompt) === 'placeholder';
  openModal({
    title: prompt.name || prompt.id,
    subtitle: `${presetName === 'in_use' ? '当前使用中' : presetName} · ${promptMetaLabel(prompt)} · ${roleLabel(prompt.role)} · ${positionLabel(prompt)}`,
    width: 760,
    body: `
      <div class="pst-preview-meta">${fmtInt(content.length)} 字 · ${countLines(content)} 行 · ≈${fmtInt(estimateTokens(content))} tok</div>
      ${
        isPlaceholder
          ? '<div class="pst-placeholder-note">占位条目，用于决定角色卡/世界书/聊天记录的插入位置，本身没有内容。</div>'
          : `<pre class="pst-pre">${esc(content)}</pre>`
      }`,
    actions: [
      { label: '关闭' },
      {
        label: '加入草稿',
        kind: 'primary',
        onClick: () => {
          addEntryFromPreset(presetName, promptId);
          if (isNarrow()) setNarrowPane('center');
        },
      },
    ],
  });
}

/* ----------------------------- 保存 ----------------------------- */

function suggestPresetName(draft) {
  const base = draft.basePreset && draft.basePreset !== 'in_use' ? draft.basePreset : '';
  const current = (draft.name || '').trim();
  if (current && current !== '未命名缝合') {
    return current.replace(/\s*·\s*缝合$/, '') + ' · 缝合';
  }
  if (base) return base + ' · 缝合';
  return '缝合预设';
}

function showSaveDialog() {
  const d = activeDraft();
  if (!d) return;
  const { preset, errors, warnings } = buildPresetPayload(d);
  const names = state.presetNames.filter(n => n !== 'in_use');
  const suggested = suggestPresetName(d);
  const body = `
    <div class="pst-save-summary">
      <span><b>${d.entries.length}</b> 条目</span>
      <span>启用 <b>${d.entries.filter(e => e.prompt.enabled).length}</b></span>
      <span><b>${fmtInt(d.entries.reduce((n, e) => n + String(e.prompt.content ?? '').length, 0))}</b> 字</span>
      <span>扩展：正则 ${Array.isArray(d.extensions?.regex_scripts) ? d.extensions.regex_scripts.length : 0} · 脚本 ${Array.isArray(d.extensions?.tavern_helper?.scripts) ? d.extensions.tavern_helper.scripts.length : 0}</span>
    </div>
    ${errors.length ? `<div class="pst-issues error"><div class="pst-issues-title">无法保存</div>${errors.map(e => `<div>· ${esc(e)}</div>`).join('')}</div>` : ''}
    ${warnings.length ? `<div class="pst-issues warn"><div class="pst-issues-title">提醒</div>${warnings.slice(0, 5).map(e => `<div>· ${esc(e)}</div>`).join('')}${warnings.length > 5 ? `<div>· 还有 ${warnings.length - 5} 条…</div>` : ''}</div>` : ''}

    <div class="pst-radio-list">
      <label class="pst-radio ${errors.length ? '' : 'active'}">
        <input type="radio" name="pst-save-mode" value="new" checked>
        <span class="pst-radio-title">另存为新预设</span>
        <input class="pst-input pst-save-name" id="pst-save-new-name" value="${esc(suggested)}" maxlength="80" spellcheck="false" ${errors.length ? 'disabled' : ''}>
        <span class="pst-radio-note">同名预设存在时会询问是否覆盖。</span>
      </label>
      <label class="pst-radio">
        <input type="radio" name="pst-save-mode" value="overwrite" ${names.length ? '' : 'disabled'}>
        <span class="pst-radio-title">覆盖现有预设</span>
        <select class="pst-select" id="pst-save-overwrite" ${names.length && !errors.length ? '' : 'disabled'}>
          ${names.map(n => `<option value="${esc(n)}" ${n === d.basePreset ? 'selected' : ''}>${esc(n)}</option>`).join('') || '<option>没有可覆盖的预设</option>'}
        </select>
        <span class="pst-radio-note">直接覆盖原预设，不保留旧版本。</span>
      </label>
      <label class="pst-radio">
        <input type="radio" name="pst-save-mode" value="in_use" ${errors.length ? 'disabled' : ''}>
        <span class="pst-radio-title">只应用到“当前使用中”</span>
        <span class="pst-radio-note">不写入预设文件；切换预设后改动会丢失，需要在酒馆预设面板里再保存。</span>
      </label>
    </div>

    <label class="pst-check-row pst-save-load">
      <input type="checkbox" id="pst-save-load-after" checked>
      <span>保存后切换到该预设（仅新预设/覆盖）</span>
    </label>
    <div class="pst-note">保存会读取草稿的条目、顺序与内容；采样参数与扩展数据来自底板，不在此处逐项展示。</div>
  `;

  const { bodyEl, close } = openModal({
    title: '保存为预设',
    subtitle: `草稿：${d.name}`,
    width: 620,
    body,
    actions: [
      { label: '取消' },
      {
        label: errors.length ? '先修复问题' : '保存',
        kind: 'primary',
        onClick: () => {
          if (errors.length) {
            toast('仍有无法保存的问题，请按提示修复。', 'error');
            return false;
          }
          const mode = bodyEl.querySelector('input[name="pst-save-mode"]:checked')?.value || 'new';
          const loadAfter = bodyEl.querySelector('#pst-save-load-after')?.checked;
          let name = '';
          if (mode === 'new') {
            name = bodyEl.querySelector('#pst-save-new-name')?.value?.trim();
            if (!name) {
              toast('请填写新预设名称。', 'warn');
              return false;
            }
            if (name === 'in_use') {
              toast('“in_use”是保留名称，请换一个。', 'warn');
              return false;
            }
          } else if (mode === 'overwrite') {
            name = bodyEl.querySelector('#pst-save-overwrite')?.value;
            if (!name) {
              toast('没有可覆盖的预设。', 'warn');
              return false;
            }
          }
          savePresetTo(name, mode, { loadAfter });
          return true;
        },
      },
    ],
  });

  // 单选切换样式与禁用状态
  bodyEl.querySelectorAll('input[name="pst-save-mode"]').forEach(radio => {
    radio.addEventListener('change', () => {
      bodyEl.querySelectorAll('.pst-radio').forEach(label => label.classList.toggle('active', label.querySelector('input[type="radio"]').checked));
      const mode = bodyEl.querySelector('input[name="pst-save-mode"]:checked')?.value;
      const load = bodyEl.querySelector('#pst-save-load-after');
      if (load) load.disabled = mode === 'in_use';
    });
  });
  bodyEl.querySelectorAll('.pst-radio').forEach(label => {
    label.addEventListener('click', ev => {
      if (ev.target.tagName === 'INPUT' || ev.target.tagName === 'SELECT') return;
      const radio = label.querySelector('input[type="radio"]');
      if (radio && !radio.disabled) {
        radio.checked = true;
        radio.dispatchEvent(new Event('change', { bubbles: true }));
        bodyEl.querySelectorAll('.pst-radio').forEach(l => l.classList.toggle('active', l === label));
      }
    });
  });
  bodyEl.querySelectorAll('.pst-radio').forEach(label => {
    label.classList.toggle('active', label.querySelector('input[type="radio"]')?.checked);
  });

  return { close };
}

/* ----------------------------- 差异 ----------------------------- */

function diffBodyHTML(oldText, newText) {
  const diff = diffLines(oldText, newText);
  const maxRows = 1600;
  const rows = diff.ops.slice(0, maxRows);
  const html = rows
    .map(op => {
      const sign = op.t === 'add' ? '+' : op.t === 'del' ? '−' : ' ';
      return `<div class="pst-diff-line ${op.t}"><span class="pst-diff-sign">${sign}</span><span class="pst-diff-text">${esc(op.s) || ' '}</span></div>`;
    })
    .join('');
  return {
    html: `<div class="pst-diff-summary">旧 ${diff.oldLines} 行 → 新 ${diff.newLines} 行 · 新增 <b class="add">${diff.stats.add}</b> · 删除 <b class="del">${diff.stats.del}</b>${diff.ops.length > maxRows ? ` · 仅显示前 ${maxRows} 行` : ''}</div>
      <div class="pst-diff">${html || '<div class="pst-empty-small">内容一致</div>'}</div>`,
    stats: diff.stats,
  };
}

function showEntryDiff(uidValue) {
  const entry = findEntry(uidValue);
  if (!entry || !entry.original) {
    toast('没有来源快照，无法对比。', 'warn');
    return;
  }
  const oldText = String(entry.original.content ?? '');
  const newText = String(entry.prompt.content ?? '');
  const { html } = diffBodyHTML(oldText, newText);
  openModal({
    title: `与来源对比 · ${entry.prompt.name || entry.prompt.id}`,
    subtitle: entry.source ? `来源：${entry.source === 'in_use' ? '当前使用中' : entry.source}` : '手写条目',
    width: 860,
    body: html,
    actions: [{ label: '关闭' }],
  });
}

function showSelectiveMerge(uidA, uidB) {
  const d = activeDraft();
  const left = d?.entries.find(e => e.uid === uidA);
  const right = d?.entries.find(e => e.uid === uidB);
  if (!left || !right || left === right) return;
  const leftText = String(left.prompt.content ?? '');
  const rightText = String(right.prompt.content ?? '');
  const segments = buildMergeSegments(leftText, rightText);
  const hunks = segments.map((segment, index) => ({ segment, index })).filter(item => item.segment.type === 'hunk');
  if (!hunks.length) {
    toast('两条内容完全一致，没有需要选择的差异。', 'info');
    return;
  }

  const contextHtml = text => {
    const lines = text.split('\n');
    if (lines.length <= 8) return `<pre class="pst-merge-context">${esc(text)}</pre>`;
    return `<pre class="pst-merge-context">${esc(lines.slice(0, 3).join('\n'))}</pre>
      <div class="pst-merge-gap">… ${lines.length - 6} 行相同 …</div>
      <pre class="pst-merge-context">${esc(lines.slice(-3).join('\n'))}</pre>`;
  };
  const sideHtml = (index, side, label, text) => `
    <label class="pst-merge-side ${side === 'left' ? 'selected' : ''}" data-merge-side="${side}">
      <input type="radio" name="pst-hunk-${index}" value="${side}" ${side === 'left' ? 'checked' : ''}>
      <span class="pst-merge-side-head">${label}</span>
      ${text ? `<pre class="pst-merge-pre">${esc(text)}</pre>` : '<span class="pst-merge-empty">（无）</span>'}
    </label>`;

  const bodyHtml = `
    <div class="pst-select-merge">
      <div class="pst-merge-help">
        逐段选择保留左侧（当前）还是右侧（对比）；未选中的段落不会进入结果。
        <span class="pst-merge-count" id="pst-merge-count"></span>
      </div>
      <div class="pst-merge-list">
        ${segments
          .map((segment, index) => {
            if (segment.type === 'ctx') return contextHtml(segment.text);
            return `<div class="pst-merge-hunk" data-segment="${index}">
              ${sideHtml(index, 'left', `当前 · ${esc(left.source === 'in_use' ? '使用中' : left.source || '手写')}`, segment.left.join('\n'))}
              ${sideHtml(index, 'right', `对比 · ${esc(right.source === 'in_use' ? '使用中' : right.source || '手写')}`, segment.right.join('\n'))}
            </div>`;
          })
          .join('')}
      </div>
      <div class="pst-merge-quick">
        <button type="button" class="pst-btn pst-btn-xs" data-merge-all="left">全部保留当前</button>
        <button type="button" class="pst-btn pst-btn-xs" data-merge-all="right">全部采用对比</button>
      </div>
    </div>`;

  const { bodyEl } = openModal({
    title: `快速对比 · ${left.prompt.name || left.prompt.id}`,
    subtitle: '按差异段选择要替换的内容；只改正文，不动名称、角色与位置',
    width: 920,
    body: bodyHtml,
    actions: [
      { label: '取消' },
      {
        label: '应用替换',
        kind: 'primary',
        onClick: (close, body) => {
          const choices = {};
          hunks.forEach(({ index }) => {
            choices[index] = body.querySelector(`input[name="pst-hunk-${index}"]:checked`)?.value || 'left';
          });
          const text = composeMergeText(segments, choices);
          if (text === leftText) {
            toast('内容没有变化。', 'info');
            return;
          }
          pushHistory(d, '选择性替换内容');
          left.prompt.content = text;
          touch(d);
          render();
          scrollEntryIntoView(left.uid);
          toast('已按选择替换条目内容，可用撤销恢复。', 'success');
        },
      },
    ],
  });

  const countEl = bodyEl.querySelector('#pst-merge-count');
  const readChoices = () => {
    const choices = {};
    hunks.forEach(({ index }) => {
      choices[index] = bodyEl.querySelector(`input[name="pst-hunk-${index}"]:checked`)?.value || 'left';
    });
    return choices;
  };
  const updateCount = () => {
    const text = composeMergeText(segments, readChoices());
    if (countEl) countEl.textContent = `${fmtInt(text.length)} 字 · ${countLines(text)} 行`;
    bodyEl.querySelectorAll('.pst-merge-side').forEach(side => {
      side.classList.toggle('selected', side.querySelector('input')?.checked);
    });
  };

  bodyEl.querySelectorAll('input[name^="pst-hunk-"]').forEach(input => {
    input.addEventListener('change', updateCount);
  });
  bodyEl.querySelectorAll('[data-merge-all]').forEach(btn => {
    btn.addEventListener('click', () => {
      const side = btn.dataset.mergeAll;
      bodyEl.querySelectorAll('input[name^="pst-hunk-"]').forEach(input => {
        input.checked = input.value === side;
      });
      updateCount();
    });
  });
  updateCount();
}

function showMergeDialog(uidA, uidB) {
  const d = activeDraft();
  const a = d?.entries.find(e => e.uid === uidA);
  const b = d?.entries.find(e => e.uid === uidB);
  if (!a || !b) return;
  openModal({
    title: '合并同名条目',
    subtitle: `${a.prompt.name} · ${a.source || '手写'} + ${b.source || '手写'}`,
    width: 620,
    body: `
      <div class="pst-merge-grid">
        <div><div class="pst-merge-label">当前条目（保留）</div><div class="pst-merge-meta">${esc(a.source || '手写')} · ${fmtInt(String(a.prompt.content ?? '').length)} 字</div></div>
        <div><div class="pst-merge-label">被合并条目</div><div class="pst-merge-meta">${esc(b.source || '手写')} · ${fmtInt(String(b.prompt.content ?? '').length)} 字</div></div>
      </div>
      <div class="pst-radio-list compact">
        <label class="pst-radio active"><input type="radio" name="pst-merge-mode" value="concat" checked><span class="pst-radio-title">拼接内容</span>
          <div class="pst-merge-sep"><span>分隔符</span><input class="pst-input" id="pst-merge-sep" value="\\n\\n" spellcheck="false"></div>
        </label>
        <label class="pst-radio"><input type="radio" name="pst-merge-mode" value="last"><span class="pst-radio-title">用被合并条目的内容覆盖</span></label>
      </div>
      <div class="pst-note">合并会删除被合并的那一条，并保留当前条目的名称、角色与位置。可使用撤销恢复。</div>`,
    actions: [
      { label: '取消' },
      {
        label: '合并',
        kind: 'primary',
        onClick: (close, bodyEl) => {
          const mode = bodyEl.querySelector('input[name="pst-merge-mode"]:checked')?.value || 'concat';
          let sep = bodyEl.querySelector('#pst-merge-sep')?.value ?? '\n\n';
          sep = sep.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
          mergeEntries(uidA, uidB, mode, sep);
        },
      },
    ],
  });
}

/* ----------------------------- 冲突 ----------------------------- */

function showConflicts() {
  const d = activeDraft();
  if (!d) return;
  const groups = conflictGroups(d);
  if (!groups.length) {
    toast('没有发现同名条目，草稿是干净的。', 'success');
    return;
  }
  const body = `
    <div class="pst-conflict-intro">发现 <b>${groups.length}</b> 组同名条目。同名条目通常意味着不同预设的同一段提示词，建议合并或只保留一条。</div>
    ${groups
      .map(
        (g, gi) => `<div class="pst-conflict-group">
          <div class="pst-conflict-title">${esc(g.entries[0].prompt.name)} <span class="pst-muted">${g.entries.length} 条</span></div>
          ${g.entries
            .map(
              (e, ei) => `<div class="pst-conflict-row">
                <span class="pst-conflict-idx">${ei + 1}</span>
                <span class="pst-src-badge">${esc(e.source === 'in_use' ? '使用中' : e.source || '手写')}</span>
                <span class="pst-conflict-meta">${e.prompt.enabled ? '启用' : '停用'} · ${fmtInt(String(e.prompt.content ?? '').length)} 字</span>
              </div>`,
            )
            .join('')}
          <div class="pst-conflict-actions">
            <button class="pst-btn pst-btn-xs" data-cf-mode="first" data-cf-group="${gi}">保留首条</button>
            <button class="pst-btn pst-btn-xs" data-cf-mode="last" data-cf-group="${gi}">保留末条</button>
            <button class="pst-btn pst-btn-xs" data-cf-mode="concat" data-cf-group="${gi}">全部拼接</button>
          </div>
        </div>`,
      )
      .join('')}`;

  const { bodyEl, close } = openModal({
    title: '同名条目冲突',
    subtitle: '合并或删除重复项；所有操作可用 Ctrl+Z 撤销',
    width: 680,
    body,
    actions: [
      { label: '关闭' },
      {
        label: '全部保留首条',
        kind: 'danger',
        onClick: () => {
          pushHistory(d, '冲突：保留首条');
          groups.forEach(g => {
            const remove = new Set(g.entries.slice(1).map(e => e.uid));
            d.entries = d.entries.filter(e => !remove.has(e.uid));
          });
          if (!d.entries.some(e => e.uid === state.ui.selUid)) state.ui.selUid = null;
          touch(d);
          render();
          toast(`已删除 ${groups.reduce((n, g) => n + g.entries.length - 1, 0)} 条重复条目。`, 'success');
        },
      },
    ],
  });

  bodyEl.querySelectorAll('[data-cf-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      const group = groups[Number(btn.dataset.cfGroup)];
      const mode = btn.dataset.cfMode;
      if (!group) return;
      pushHistory(d, '冲突处理');
      const [first, ...rest] = group.entries;
      if (mode === 'first') {
        const remove = new Set(rest.map(e => e.uid));
        d.entries = d.entries.filter(e => !remove.has(e.uid));
      } else if (mode === 'last') {
        const last = group.entries[group.entries.length - 1];
        first.prompt.content = String(last.prompt.content ?? '');
        const remove = new Set(group.entries.slice(0, -1).filter(e => e !== first).map(e => e.uid));
        d.entries = d.entries.filter(e => !remove.has(e.uid));
      } else {
        const sep = '\n\n';
        first.prompt.content = group.entries
          .map(e => String(e.prompt.content ?? '').trim())
          .filter(Boolean)
          .join(sep);
        const remove = new Set(rest.map(e => e.uid));
        d.entries = d.entries.filter(e => !remove.has(e.uid));
      }
      touch(d);
      render();
      close();
      toast('已处理该组同名条目。', 'success');
    });
  });
}

/* ----------------------------- 草稿页 ----------------------------- */

function showRenameDraftDialog(id) {
  const draft = state.drafts.find(d => d.id === (id || state.activeId));
  if (!draft) return;
  openModal({
    title: '重命名草稿',
    subtitle: '只改工作台里的草稿名，不会影响任何已保存的预设。',
    width: 440,
    body: `<div class="pst-form-row"><label>名称</label><input class="pst-input" id="pst-rename-input" maxlength="80" value="${esc(draft.name)}" spellcheck="false"></div>`,
    actions: [
      { label: '取消' },
      {
        label: '保存',
        kind: 'primary',
        onClick: (close, bodyEl) => {
          const value = bodyEl.querySelector('#pst-rename-input')?.value?.trim();
          if (!value) {
            toast('草稿名不能为空。', 'warn');
            return false;
          }
          draft.name = value;
          touch(draft);
          render();
          toast('草稿已重命名。', 'success');
        },
      },
    ],
  });
}

function renderDraftsTab() {
  els.leftBody.innerHTML = `
    <div class="pst-pane-head">
      <button class="pst-btn pst-btn-sm" data-act="new-draft">＋ 新建空白</button>
      <button class="pst-btn pst-btn-sm" data-act="import-draft">导入草稿</button>
    </div>
    <div class="pst-draft-cards">
      ${state.drafts
        .map(
          d => `<div class="pst-draft-card ${d.id === state.activeId ? 'active' : ''}" data-act="open-draft" data-id="${d.id}">
            <div class="pst-draft-card-top">
              <span class="pst-draft-card-name" title="${esc(d.name)}">${esc(d.name)}</span>
              ${d.id === state.activeId ? '<span class="pst-mini-badge">当前</span>' : ''}
            </div>
            <div class="pst-draft-card-meta">${d.entries.length} 条 · ${d.savedAt ? '已保存 ' + fmtTime(d.savedAt) : '未保存'} · 更新 ${fmtTime(d.updatedAt)}</div>
            <div class="pst-draft-card-actions">
              <button class="pst-mini-btn" data-act="rename-draft" data-id="${d.id}" title="重命名">✎</button>
              <button class="pst-mini-btn" data-act="dup-draft" data-id="${d.id}" title="复制">⧉</button>
              <button class="pst-mini-btn" data-act="export-draft" data-id="${d.id}" title="导出 JSON">↓</button>
              <button class="pst-mini-btn danger" data-act="del-draft" data-id="${d.id}" title="删除">✕</button>
            </div>
          </div>`,
        )
        .join('')}
    </div>
    <div class="pst-side-note">草稿保存在浏览器本地（IndexedDB 为主，localStorage 兜底）。清理站点数据会丢失，重要草稿请导出。</div>
  `;
}

function exportDraft(id) {
  const draft = state.drafts.find(d => d.id === id);
  if (!draft) return;
  const payload = {
    app: '预设缝合台',
    version: PST_VERSION,
    exportedAt: new Date().toISOString(),
    draft: serializeDraft(draft),
  };
  downloadJSON(payload, `预设缝合草稿-${safeFileName(draft.name)}.json`);
  toast('草稿已导出。', 'success');
}

function importDraftFile() {
  const input = doc.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.style.display = 'none';
  shadow.append(input);
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (!file) {
      input.remove();
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result || 'null'));
        const draft = raw?.draft || raw;
        if (!draft || !Array.isArray(draft.entries)) throw new Error('不是有效的草稿文件');
        const copy = {
          ...newDraft(draft.name || '导入的草稿'),
          ...clone(draft),
          id: uid(),
          savedAt: 0,
          _undo: [],
          _redo: [],
        };
        copy.entries = copy.entries.filter(e => e && e.uid && e.prompt);
        state.drafts.push(copy);
        state.activeId = copy.id;
        state.ui.selUid = null;
        persistNow();
        render();
        toast(`已导入草稿「${copy.name}」。`, 'success');
      } catch (err) {
        toast('导入失败：' + (err?.message || err), 'error');
      } finally {
        input.remove();
      }
    };
    reader.readAsText(file);
  });
  input.click();
}

/* ----------------------------- 对比页 ----------------------------- */

function renderCompareTab() {
  const names = state.presetNames;
  if (names.length < 2) {
    els.leftBody.innerHTML = '<div class="pst-empty-small">至少需要两个预设才能对比。</div>';
    return;
  }
  const label = n => (n === 'in_use' ? '当前使用中（实时）' : n);
  const options = sel =>
    names.map(n => `<option value="${esc(n)}" ${n === sel ? 'selected' : ''}>${esc(label(n))}</option>`).join('');
  els.leftBody.innerHTML = `
    <div class="pst-compare-form">
      <label class="pst-form-field"><span>A 预设</span>
        <select class="pst-select" data-field="compare-a">${options(state.ui.compareA)}</select>
      </label>
      <button class="pst-btn pst-btn-sm" data-act="compare-swap">⇅ 交换</button>
      <label class="pst-form-field"><span>B 预设</span>
        <select class="pst-select" data-field="compare-b">${options(state.ui.compareB)}</select>
      </label>
      <button class="pst-btn pst-btn-primary" data-act="compare-run">开始对比</button>
    </div>
    <div class="pst-side-note">按条目名称匹配，统计“只在 A / 只在 B / 内容不同 / 相同”，并列出采样参数差异。对比结果在弹窗中查看，可逐条看差异。</div>
    ${
      state.ui.compareResult
        ? `<div class="pst-compare-last">
            <div class="pst-section-title">上次结果</div>
            <div class="pst-kv"><span>${esc(label(state.ui.compareResult.nameA))}</span><b>${state.ui.compareResult.totalA} 条</b></div>
            <div class="pst-kv"><span>${esc(label(state.ui.compareResult.nameB))}</span><b>${state.ui.compareResult.totalB} 条</b></div>
            <div class="pst-compare-chips">
              <span>仅 A ${state.ui.compareResult.onlyA.length}</span>
              <span>仅 B ${state.ui.compareResult.onlyB.length}</span>
              <span>不同 ${state.ui.compareResult.changed.length}</span>
            </div>
            <button class="pst-btn pst-btn-sm" data-act="compare-open">查看上次结果</button>
          </div>`
        : ''
    }
  `;
}

function swapCompare() {
  const a = state.ui.compareA;
  state.ui.compareA = state.ui.compareB;
  state.ui.compareB = a;
  renderCompareTab();
}

function runCompare() {
  const a = state.ui.compareA;
  const b = state.ui.compareB;
  if (!a || !b) {
    toast('请选择两个预设。', 'warn');
    return;
  }
  if (a === b) {
    toast('A 和 B 是同一个预设，换一个再对比。', 'warn');
    return;
  }
  let result;
  try {
    result = comparePresets(a, b);
  } catch (err) {
    toast('对比失败：' + (err?.message || err), 'error');
    return;
  }
  state.ui.compareResult = {
    nameA: result.nameA,
    nameB: result.nameB,
    totalA: result.totalA,
    totalB: result.totalB,
    onlyA: result.onlyA.map(p => ({ id: p.id, name: p.name })),
    onlyB: result.onlyB.map(p => ({ id: p.id, name: p.name })),
    changed: result.changed.map(c => ({ a: c.a, b: c.b, reasons: c.reasons })),
    sameCount: result.same.length,
    settingsDiff: result.settingsDiff,
  };
  renderCompareTab();
  showCompareResult();
}

function showCompareResult() {
  const r = state.ui.compareResult;
  if (!r) return;
  const d = activeDraft();
  const draftNames = new Set((d?.entries || []).map(e => normName(e.prompt.name)));
  const changedRows = r.changed
    .map(
      (c, i) => `<div class="pst-compare-row">
        <span class="pst-diff-badge changed">不同</span>
        <span class="pst-ellipsis" title="${esc(c.a.name)}">${esc(c.a.name)}</span>
        <span class="pst-compare-reasons">${c.reasons.map(x => esc(x)).join(' / ')}</span>
        <button class="pst-btn pst-btn-xs" data-cmp-changed="${i}">看差异</button>
        ${draftNames.has(normName(c.a.name)) ? `<button class="pst-btn pst-btn-xs" data-cmp-adopt="${i}" title="用 B 的版本替换草稿中的同名条目">采用 B</button>` : ''}
      </div>`,
    )
    .join('');
  const onlyARows = r.onlyA
    .map(p => `<div class="pst-compare-row"><span class="pst-diff-badge del">仅 A</span><span class="pst-ellipsis">${esc(p.name)}</span></div>`)
    .join('');
  const onlyBRows = r.onlyB
    .map(
      p => `<div class="pst-compare-row"><span class="pst-diff-badge add">仅 B</span><span class="pst-ellipsis">${esc(p.name)}</span>
        <button class="pst-btn pst-btn-xs" data-cmp-add="${esc(r.nameB)}|${esc(p.id)}">加入草稿</button></div>`,
    )
    .join('');
  const settingsRows = r.settingsDiff
    .map(d => `<div class="pst-compare-setting"><span>${esc(d.key)}</span><b>${esc(d.a)}</b><span class="pst-muted">→</span><b>${esc(d.b)}</b></div>`)
    .join('');

  const { bodyEl } = openModal({
    title: '预设对比',
    subtitle: `${r.nameA === 'in_use' ? '当前使用中' : r.nameA} ↔ ${r.nameB === 'in_use' ? '当前使用中' : r.nameB} · 按条目名称匹配`,
    width: 900,
    body: `
      <div class="pst-compare-cards">
        <div class="pst-compare-card"><b>${r.onlyA.length}</b><span>仅在 A</span></div>
        <div class="pst-compare-card"><b>${r.onlyB.length}</b><span>仅在 B</span></div>
        <div class="pst-compare-card"><b>${r.changed.length}</b><span>内容不同</span></div>
        <div class="pst-compare-card"><b>${r.sameCount}</b><span>完全相同</span></div>
      </div>
      <div class="pst-compare-cols">
        <div class="pst-compare-col">
          <div class="pst-section-title">仅 A 有 <span class="pst-muted">${r.onlyA.length}</span></div>
          <div class="pst-compare-list">${onlyARows || '<div class="pst-empty-small">无</div>'}</div>
          <div class="pst-section-title">仅 B 有 <span class="pst-muted">${r.onlyB.length}</span></div>
          <div class="pst-compare-list">${onlyBRows || '<div class="pst-empty-small">无</div>'}</div>
        </div>
        <div class="pst-compare-col">
          <div class="pst-section-title">内容/属性不同 <span class="pst-muted">${r.changed.length}</span></div>
          <div class="pst-compare-list">${changedRows || '<div class="pst-empty-small">无</div>'}</div>
        </div>
        <div class="pst-compare-col narrow">
          <div class="pst-section-title">采样参数差异</div>
          ${settingsRows || '<div class="pst-empty-small">无差异</div>'}
        </div>
      </div>`,
    actions: [{ label: '关闭' }],
  });

  bodyEl.querySelectorAll('[data-cmp-changed]').forEach(btn => {
    btn.addEventListener('click', () => {
      const c = r.changed[Number(btn.dataset.cmpChanged)];
      if (!c) return;
      const { html } = diffBodyHTML(c.a.content, c.b.content);
      openModal({
        title: `差异 · ${c.a.name}`,
        subtitle: `${r.nameA} → ${r.nameB} · ${c.reasons.join(' / ')}`,
        width: 860,
        body: `${diffAttrHTML(c.a, c.b)}${html}`,
        actions: [{ label: '关闭' }],
      });
    });
  });
  bodyEl.querySelectorAll('[data-cmp-add]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [preset, id] = btn.dataset.cmpAdd.split('|');
      addEntryFromPreset(preset, id);
    });
  });
  bodyEl.querySelectorAll('[data-cmp-adopt]').forEach(btn => {
    btn.addEventListener('click', () => {
      const c = r.changed[Number(btn.dataset.cmpAdopt)];
      const draft = activeDraft();
      const entry = draft?.entries.find(e => normName(e.prompt.name) === normName(c.a.name));
      if (!entry) return;
      pushHistory(draft, '采用对比版本');
      entry.prompt = clone(c.b);
      entry.source = r.nameB;
      entry.sourceId = c.b.id;
      entry.original = clone(c.b);
      entry.origin = 'source';
      touch(draft);
      render();
      toast(`已用「${r.nameB === 'in_use' ? '当前使用中' : r.nameB}」的版本替换「${c.a.name}」。`, 'success');
    });
  });
}

function diffAttrHTML(a, b) {
  const rows = [];
  if (String(a.role) !== String(b.role)) rows.push(['角色', roleLabel(a.role), roleLabel(b.role)]);
  if (String(a.enabled) !== String(b.enabled)) rows.push(['启用', a.enabled ? '是' : '否', b.enabled ? '是' : '否']);
  if (JSON.stringify(a.position || {}) !== JSON.stringify(b.position || {}))
    rows.push(['位置', positionLabel(a), positionLabel(b)]);
  if (!rows.length) return '';
  return `<div class="pst-attr-diff">${rows
    .map(([k, x, y]) => `<div><span>${esc(k)}</span><b>${esc(x)}</b><span class="pst-muted">→</span><b>${esc(y)}</b></div>`)
    .join('')}</div>`;
}

/* ----------------------------- 拖拽 ----------------------------- */

let dragPayload = null;
let autoScrollRaf = null;
let autoScrollSpeed = 0;

function stopAutoScroll() {
  if (autoScrollRaf) {
    cancelAnimationFrame(autoScrollRaf);
    autoScrollRaf = null;
  }
  autoScrollSpeed = 0;
}

function startAutoScroll(speed) {
  autoScrollSpeed = speed;
  if (autoScrollRaf) return;
  const step = () => {
    if (!autoScrollSpeed || !els.draftList) {
      stopAutoScroll();
      return;
    }
    els.draftList.scrollTop += autoScrollSpeed;
    autoScrollRaf = requestAnimationFrame(step);
  };
  autoScrollRaf = requestAnimationFrame(step);
}

function onDragStart(ev) {
  const targetTag = ev.target?.tagName;
  if (targetTag === 'BUTTON' || targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') {
    ev.preventDefault();
    return;
  }
  const selection = host.getSelection?.()?.toString();
  if (selection && selection.trim().length > 0) {
    return;
  }

  const row = ev.target.closest?.('.pst-draft-row');
  const source = ev.target.closest?.('.pst-entry-row');
  if (row) {
    dragPayload = { kind: 'entry', uid: row.dataset.uid };
    row.classList.add('dragging');
    ev.dataTransfer.effectAllowed = 'move';
    try {
      ev.dataTransfer.setData('text/plain', JSON.stringify(dragPayload));
    } catch (e) {}
  } else if (source) {
    dragPayload = { kind: 'source', preset: source.dataset.preset, id: source.dataset.id };
    source.classList.add('dragging');
    ev.dataTransfer.effectAllowed = 'copy';
    try {
      ev.dataTransfer.setData('text/plain', JSON.stringify(dragPayload));
    } catch (e) {}
  } else {
    dragPayload = null;
  }
}

function onDragOver(ev) {
  if (!dragPayload) return;
  const list = els.draftList;
  if (!list) return;
  const rect = list.getBoundingClientRect();
  if (ev.clientX < rect.left || ev.clientX > rect.right || ev.clientY < rect.top || ev.clientY > rect.bottom) {
    stopAutoScroll();
    clearDropHints();
    return;
  }
  ev.preventDefault();
  ev.dataTransfer.dropEffect = dragPayload.kind === 'entry' ? 'move' : 'copy';

  const threshold = 55;
  const distTop = ev.clientY - rect.top;
  const distBottom = rect.bottom - ev.clientY;

  if (distTop < threshold && list.scrollTop > 0) {
    const factor = Math.max(1, Math.min(10, Math.ceil((threshold - distTop) / 4)));
    startAutoScroll(-factor * 2.5);
  } else if (distBottom < threshold && list.scrollTop < list.scrollHeight - list.clientHeight - 1) {
    const factor = Math.max(1, Math.min(10, Math.ceil((threshold - distBottom) / 4)));
    startAutoScroll(factor * 2.5);
  } else {
    stopAutoScroll();
  }

  const target = dropTargetRow(ev);
  clearDropHints();
  if (target) {
    target.el.classList.add(target.after ? 'drop-after' : 'drop-before');
  } else if (list.querySelector('.pst-draft-row')) {
    list.classList.add('drop-end');
  }
}

function dropTargetRow(ev) {
  const list = els.draftList;
  if (!list) return null;
  const rows = [...list.querySelectorAll('.pst-draft-row')];
  if (!rows.length) return null;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const r = row.getBoundingClientRect();
    if (ev.clientY >= r.top && ev.clientY <= r.bottom) {
      const isTopHalf = ev.clientY < r.top + r.height / 2;
      return { el: row, after: !isTopHalf };
    }
  }

  const firstRect = rows[0].getBoundingClientRect();
  if (ev.clientY < firstRect.top) return { el: rows[0], after: false };
  const lastRect = rows[rows.length - 1].getBoundingClientRect();
  if (ev.clientY > lastRect.bottom) return { el: rows[rows.length - 1], after: true };

  return null;
}

function onDrop(ev) {
  if (!dragPayload) return;
  ev.preventDefault();
  stopAutoScroll();
  let index = activeDraft()?.entries.length || 0;
  const target = dropTargetRow(ev);
  if (target) index = Number(target.el.dataset.index) + (target.after ? 1 : 0);
  const payload = dragPayload;
  clearDropHints();

  let targetUid = payload.uid;
  if (payload.kind === 'entry') {
    reorderEntry(payload.uid, index);
  } else if (payload.kind === 'source') {
    const newEntry = addEntryFromPreset(payload.preset, payload.id, index);
    if (newEntry) targetUid = newEntry.uid;
  }
  dragPayload = null;

  if (targetUid && typeof host.requestAnimationFrame === 'function') {
    host.requestAnimationFrame(() => {
      const el = q(`.pst-draft-row[data-uid="${targetUid}"]`);
      if (el) {
        el.classList.add('pst-just-dropped');
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        setTimeout(() => el.classList.remove('pst-just-dropped'), 1000);
      }
    });
  }
}

function onDragLeave(ev) {
  if (!els.draftList) return;
  if (!els.draftList.contains(ev.relatedTarget)) {
    stopAutoScroll();
    clearDropHints();
  }
}

function clearDropHints() {
  stopAutoScroll();
  if (!els.draftList) return;
  els.draftList.classList.remove('drop-end');
  qa('.pst-draft-row.drop-before, .pst-draft-row.drop-after').forEach(el =>
    el.classList.remove('drop-before', 'drop-after'),
  );
  qa('.pst-draft-row.dragging, .pst-entry-row.dragging').forEach(el => el.classList.remove('dragging'));
}

/* ----------------------------- 下载与复制 ----------------------------- */

function safeFileName(name) {
  return String(name || 'draft').replace(/[\\/:*?"<>|]/g, '_').slice(0, 60);
}

function isNarrow() {
  return (host.innerWidth || doc.documentElement.clientWidth || 1200) <= 860;
}

function copyText(text) {
  const value = String(text ?? '');
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(value).then(
      () => toast('已复制。', 'success'),
      () => fallbackCopy(value, () => toast('已复制。', 'success')),
    );
  } else {
    fallbackCopy(value, () => toast('已复制。', 'success'));
  }
}

function downloadJSON(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = doc.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  doc.body.append(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1000);
}

function copyEntryContent(uidValue) {
  const entry = findEntry(uidValue);
  if (!entry) return;
  const text = String(entry.prompt.content ?? '');
  const done = () => toast('内容已复制到剪贴板。', 'success');
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  } else {
    fallbackCopy(text, done);
  }
}

function fallbackCopy(text, done) {
  const ta = doc.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
  doc.body.append(ta);
  ta.select();
  try {
    doc.execCommand('copy');
    done();
  } catch (e) {
    toast('复制失败，请手动选择文本。', 'error');
  }
  ta.remove();
}


/* =========================================================================
 * 预设缝合台 · 启动与生命周期
 * ========================================================================= */

function disposeApp() {
  try {
    persistNow();
  } catch (e) {
    /* noop */
  }
  closeModal(true);
  disposeUI();
  try {
    if (host[PST_INSTANCE_KEY]) host[PST_INSTANCE_KEY] = null;
  } catch (e) {
    /* noop */
  }
}

function boot() {
  // 脚本重载时清掉上一个实例
  try {
    host[PST_INSTANCE_KEY]?.dispose?.();
  } catch (e) {
    /* noop */
  }
  const stale = doc.getElementById(PST_ROOT_ID);
  if (stale) stale.remove();
  removeEntrySurfaces();

  loadEntryPrefs();
  mountUI();
  applyEntryPoints();


  const instance = {
    version: PST_VERSION,
    open: () => setOpen(true),
    close: () => setOpen(false),
    toggle: () => toggleOpen(),
    dispose: disposeApp,
    seed: name => seedFromPreset(name),
    state,
    setEntryPoints,
    setEntryMode,
    setFloatSide,
    // 供调试与自动化测试
    api: {
      buildPresetPayload,
      comparePresets,
      diffLines,
      buildMergeSegments,
      composeMergeText,
      conflictGroups,
      savePresetTo,
      refreshPresetNames,
      render,
      seedFromPreset,
      addEntryFromPreset,
      mergeEntries,
      dedupeByName,
      undo,
      redo,
      setActiveDraft,
    },
  };
  host[PST_INSTANCE_KEY] = instance;

  window.addEventListener(
    'pagehide',
    () => {
      disposeApp();
    },
    { once: true },
  );

  // 等待快捷回复栏挂载
  setTimeout(() => {
    if (host[PST_INSTANCE_KEY] === instance) applyEntryPoints();
  }, 1500);
}

if (!host[PST_INSTANCE_KEY] || host[PST_INSTANCE_KEY].lazyEntry) boot();
})();
