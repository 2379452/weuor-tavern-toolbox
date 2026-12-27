const assert = require('node:assert/strict');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');
const src = require('node:fs').readFileSync(require.resolve('./destiny-opening/index.js'), 'utf8');
const runtime = src.slice(src.indexOf('function startZaowuRuntime()'), src.indexOf('const zaowuRuntimeHelpers'));

function setup() {
  const jobs = new Map(), observers = new Map(), mounted = [], validated = [];
  let char = 'a', time = 0, seq = 0;
  const frame = {
    isConnected: true,
    addEventListener(_, fn) { this.load = fn; },
    removeEventListener() { this.load = null; },
  };
  function replace() {
    const doc = {
      defaultView: { frameElement: frame },
      app: {},
      querySelector(selector) { return selector === '#app' ? this.app : this.header; },
      ready() {
        this.header = true;
        this.app.__vue_app__ = { config: { globalProperties: { $pinia: { _s: new Map([['character', {}], ['customContent', {}]]) } } } };
      },
    };
    return frame.contentDocument = doc;
  }
  const doc = replace();
  const document = { body: {}, querySelector() {}, querySelectorAll: () => frame.isConnected ? [frame] : [] };
  const window = {
    addEventListener() {}, removeEventListener() {},
    MutationObserver: class {
      constructor(cb) { this.cb = cb; }
      observe(node) { this.node = node; observers.set(node, this.cb); }
      disconnect() { observers.delete(this.node); }
    },
  };
  const env = {
    window, document, performance: { now: () => time }, ZAOWU_GLOBAL_KEY: 'runtime',
    onZaowuChange: () => () => {}, getCurrentCharKey: () => char,
    readZaowuSync: () => validated.push(char), isMvuStatusBarDoc: () => false,
    setTimeout(fn, ms) { jobs.set(++seq, { fn, ms }); return seq; },
    clearTimeout(id) { jobs.delete(id); }, VERSION: 'test',
    FatedOpeningEnhancer: class {
      constructor() { mounted.push(this); }
      destroy() { this.dead = true; }
    },
  };
  const ctrl = runInNewContext(runtime + '\nstartZaowuRuntime()', env);
  function tick(ms) {
    const next = [...jobs].find(([, j]) => j.ms === ms);
    assert.ok(next, 'missing timer ' + ms);
    jobs.delete(next[0]);
    time += ms;
    next[1].fn();
  }
  return { frame, doc, replace, jobs, observers, mounted, validated, ctrl, tick, change(key) { char = key; } };
}

test('opening reacts directly to ready controls after many unrelated changes', () => {
  const { doc, observers, mounted, ctrl, jobs } = setup();
  for (let i = 0; i < 25; i++) observers.get(doc)();
  doc.ready();
  observers.get(doc)();
  assert.equal(mounted.length, 1);
  assert.ok(!observers.has(doc));
  ctrl.destroy();
  assert.equal(jobs.size, 0);
  assert.equal(observers.size, 0);
});

test('frame load preempts a slow scan, waits for Pinia and disposes replaced documents', () => {
  const { doc, observers, frame, tick, mounted, replace, ctrl, jobs } = setup();
  observers.get(doc)();
  doc.header = true;
  frame.load();
  tick(0);
  assert.equal(mounted.length, 0);
  doc.ready();
  tick(80);
  assert.equal(mounted.length, 1);
  replace().ready();
  frame.load();
  tick(0);
  assert.ok(mounted[0].dead);
  assert.equal(ctrl.enhancers.size, 1);
  assert.equal(mounted.length, 2);
  ctrl.destroy();
  assert.equal(frame.load, null);
  assert.equal(jobs.size, 0);
});

test('switching character revalidates before mounting and clearing the chat releases the frame', () => {
  const { doc, observers, frame, tick, change, validated, mounted, ctrl, jobs } = setup();
  change('b');
  doc.ready();
  observers.get(doc)();
  assert.equal(mounted.length, 0);
  tick(0);
  assert.deepEqual(validated, ['a', 'b']);
  assert.equal(mounted.length, 1);
  change('');
  frame.isConnected = false;
  frame.load();
  tick(0);
  assert.ok(mounted[0].dead);
  assert.equal(frame.load, null);
  tick(250);
  tick(500);
  ctrl.destroy();
  assert.equal(jobs.size, 0);
});
