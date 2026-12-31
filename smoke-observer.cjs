// node smoke-observer.cjs — deterministic DOM routing and scan regression test.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
function section(file, begin, end) {
    const source = fs.readFileSync(__dirname + '/' + file, 'utf8');
    const i = source.indexOf(begin), j = source.indexOf(end, i);
    assert(i >= 0 && j > i);
    return source.slice(i, j);
}
function element(id, parentElement = null) {
    return { id, parentElement, nodeType: 1, isConnected: true,
        matches: sel => sel.split(', ').includes('#' + id),
        closest(sel) { return this.matches(sel) ? this : parentElement?.closest(sel); },
        querySelector: () => null, contains: el => el.id === id,
        classList: { contains: () => false } };
}
const body = element('body'), qr = element('qr--bar', body), menu = element('extensionsMenu', body);
const a = element('a', body), b = element('b', body);
let visibility, disconnected = 0;
let dispatch, observers = 0, full = 0;
const timers = [], frames = [], applied = [], visited = [];
const S = { ready: true, settings: { enabled: true, autoDiscover: true, ignored: [] },
    items: [], discovered: [], lastDeepScan: 0 };
const ctx = vm.createContext({
    performance, S, window: {addEventListener() {}},
    document: { body, addEventListener(type, fn) { if (type === 'visibilitychange') visibility = fn; } },
    ensureAdoptStyle() {}, hasDock:true, registry: {syncBalls() {}, refresh() {}, hasHiddenBalls:false},
    MutationObserver: class { constructor(fn) { dispatch = fn; } observe() { observers++; } disconnect() { disconnected++; } },
    setInterval() {}, setTimeout(fn) { timers.push(fn); return timers.length; },
    requestAnimationFrame: fn => frames.push(fn), scheduled: false, panel: null,
    ensureMenuEntry() {}, applyAll: areas => applied.push([...areas]),
    isExcluded: () => false, tick() {}, updateBadge() {}, presetFor: () => null,
    pickTarget: n => n, selectorFor: n => n.id, describe: n => n.id,
    walk(n, depth, out) { visited.push(n.id); out.push(n); },
    collectRoots: () => [a, b], scanDeep() { full++; }
});
const layout = 'button-layout/index.js', dock = 'floating-dock/index.js';
vm.runInContext([
    fs.readFileSync(__dirname + '/core/runtime.js', 'utf8').replaceAll('export ', ''),
    'window.__weuorWatchButtons = createButtonObserver();',
    section(layout, 'const dirtyAreas', 'function baselineRows'),
    section(layout, 'function watch()', 'function boot()'),
    section(dock, 'function shouldScan()', 'function scanDeep('),
    section(dock, 'function performScan(', 'function tick()'),
    'watch(); startObserver(); performScan();'
].join('\n'), ctx);
assert.equal(observers, 1);
assert.deepEqual(visited.splice(0), ['a', 'b']);
const change = (target, node) => ({target, addedNodes:[node], removedNodes:[]});
dispatch(Array.from({length:1000}, () => change(element('chat',body), element('msg'))));
assert.equal(timers.length + frames.length, 0);
dispatch([change(qr, a), change(qr, b), change(menu, b)]);
assert.equal(frames.length, 1);
frames.shift()();
assert.deepEqual(applied, [['qr','menu']]);
assert.equal(timers.length, 0);
dispatch([change(a, element('child')), change(a, element('child2'))]);
assert.equal(timers.length, 1);
timers.shift()();
assert.deepEqual(visited.splice(0), ['a']);
assert(S.discovered.some(d => d.el === b));
a.isConnected = false;
dispatch([{target:body, addedNodes:[], removedNodes:[a]}]);
timers.shift()();
assert.equal(S.discovered.length, 1);
assert.equal(S.discovered[0].el, b);
dispatch([change(element('fd-panel',body), element('button'))]);
assert.equal(timers.length + frames.length, 0);
ctx.document.hidden = true;
visibility();
assert.equal(disconnected,1);
dispatch([change(body, element('hidden'))]);
assert.equal(timers.length, 0);
ctx.document.hidden = false;
visibility();
assert.equal(observers,2);
dispatch(Array.from({length:40}, (_,i) => change(body, element('n'+i))));
timers.shift()();
assert.equal(full, 1);
console.log('Shared observer and incremental scan passed');
