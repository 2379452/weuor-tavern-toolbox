const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { test } = require('node:test');
const source = file => readFileSync(require('node:path').join(__dirname, file), 'utf8');

test('opening starts immediately for existing frames, or once on arrival / idle', () => {
  for (const mode of ['existing', 'arrival', 'idle']) {
    let calls = 0, idle, notify, watching = false;
    const env = {
      document: { querySelector: () => mode === 'existing' },
      window: { requestIdleCallback(fn) { idle = fn; } },
      MutationObserver: class {
        constructor(fn) { notify = fn; }
        observe() { watching = true; }
        disconnect() { watching = false; }
      },
    };
    const schedule = runInNewContext(source('index.js').split('function start()')[0] + 'scheduleOpening', env);
    schedule(() => calls++);
    if (mode !== 'existing') {
      assert.equal(calls, 0);
      assert.ok(watching);
      if (mode === 'arrival') {
        notify([{ addedNodes: [{ nodeType: 1, matches: () => false, querySelector: () => true }] }]);
        assert.equal(calls, 1);
      }
      idle();
    }
    assert.equal(calls, 1);
    assert.equal(watching, false);
  }
});

test('variable menu survives delayed insertion, clearing and replacement without polling', () => {
  let menu, notify;
  const makeMenu = () => ({
    isConnected: true, items: [],
    contains(item) { return this.items.includes(item); },
    appendChild(item) { this.items.push(item); },
  });
  const inject = runInNewContext('(' + source('variable-quick-edit/index.js').split('function injectMenu')[1].replace('(panel)', 'function(panel)') + ')', {
    document: { getElementById: () => menu, createElement: () => ({ setAttribute() {}, addEventListener() {} }) },
    MutationObserver: class { constructor(fn) { notify = fn; } observe() {} disconnect() {} },
  });
  inject({});
  menu = makeMenu();
  notify();
  const item = menu.items[0];
  assert.ok(item);
  menu.items.length = 0;
  notify();
  assert.deepEqual(menu.items, [item]);
  menu.isConnected = false;
  menu = makeMenu();
  notify();
  notify();
  assert.deepEqual(menu.items, [item]);
});
test('opening core runs without a DOM and rapid opens share one cancellable load', async t => {
  const { UI, createBlankOpening } = await import('./destiny-opening/index.js');
  const api = globalThis.DestinyOpening;
  assert.equal(UI.root, null);
  assert.ok(createBlankOpening({ talent: 'cs_putong' }).hero);
  assert.equal(typeof api.zaowu.runtime.start, 'function');
  const links = [];
  globalThis.document = { createElement: () => ({}), head: { append: link => links.push(link) } };
  t.after(() => { delete globalThis.document; });
  const first = api.open();
  const next = api.openSettings('api');
  assert.equal(links.length, 1);
  assert.match(links[0].href, /destiny-opening\/style.css$/);
  api.close();
  links[0].onload();
  await Promise.all([first, next]);
  assert.equal(UI.root, null);
  const panel = await import('./destiny-opening/panel.js');
  assert.equal(typeof panel.openPanel, 'function');
});
