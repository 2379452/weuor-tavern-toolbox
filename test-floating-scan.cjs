const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const repo = __dirname;
const candidate = fs.readFileSync(path.join(repo, 'button-layout', 'index.js'), 'utf8');
const baseline = execFileSync('git', ['-c', 'safe.directory=' + repo.replaceAll('\\', '/'), '-C', repo, 'show', '4ecde2f:button-layout/index.js'], { encoding: 'utf8' });
const HIDDEN = 'bl-ball-hidden';

function fixture(code, initialHidden = []) {
  let reads = 0;
  let draws = 0;
  let tick;
  const style = { removeProperty() {}, setProperty() {} };
  const classes = () => {
    const s = new Set();
    return { add: k => s.add(k), remove: k => s.delete(k), contains: k => s.has(k), toggle: (k, on) => on ? s.add(k) : s.delete(k) };
  };
  const ball = id => ({
    id, classList: classes(), tagName: 'BUTTON', nodeType: 1, isConnected: true,
    children: [], closest: () => null, getAttribute: () => null, textContent: id,
    getBoundingClientRect: () => ({ width: 30, height: 30, top: 10, left: 10, bottom: 40, right: 40 }),
  });
  const first = ball('ball-one');
  const body = { children: [first, ...Array.from({ length: 99 }, (_, i) => Object.assign(ball('static-' + i), { static: true }))], classList: classes(), style };
  const document = { body, readyState: 'complete', getElementById: () => null, querySelector: () => null };
  const context = {
    document, window: { innerWidth: 800, innerHeight: 600 }, console: { debug() {}, warn(...args) { throw Error(args.join(' ')); } },
    MutationObserver: class { observe() {} },
    setInterval(fn) { tick = fn; },
    getComputedStyle(el) { reads++; return { position: el.static ? 'static' : 'fixed', zIndex: '30', display: el.classList.contains(HIDDEN) ? 'none' : 'block' }; },
    localStorage: { getItem: () => JSON.stringify({ balls: { hidden: initialHidden } }), setItem() {} },
  };
  vm.runInNewContext(code, context, { filename: 'button-layout/index.js' });
  return { first, body, ball, api: context.window.ButtonLayout, reads: () => reads, tick: () => { draws++; tick(); } };
}

const before = fixture(baseline);
const after = fixture(candidate);
assert.equal(before.reads(), 100);
assert.equal(after.reads(), 0);
for (let i = 0; i < 10; ++i) { before.tick(); after.tick(); }
assert.equal(before.reads(), 1100);
assert.equal(after.reads(), 0);
assert.equal(after.api.scanBalls().map(b => b.key).join(), 'id:ball-one');
assert.equal(after.reads(), 100);
after.api.hideBall('id:ball-one');
assert(after.first.classList.contains(HIDDEN));
const beforeRestore = after.reads();
after.api.showBall('id:ball-one');
assert(!after.first.classList.contains(HIDDEN));
assert.equal(after.reads(), beforeRestore);
after.tick();
assert.equal(after.reads(), beforeRestore);

const saved = fixture(candidate, ['id:ball-one']);
assert(saved.first.classList.contains(HIDDEN));
const replacement = saved.ball('ball-one');
saved.first.isConnected = false;
saved.body.children[0] = replacement;
saved.tick();
assert(replacement.classList.contains(HIDDEN));
saved.api.showBall('id:ball-one');
assert(!replacement.classList.contains(HIDDEN));
console.log('PASS: startup style reads 100 -> 0; startup + 10 background ticks 1100 -> 0');
console.log('PASS: manual rescan, hide, restore and saved-rule replay for replacement elements');
