const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(__dirname + '/floating-dock/index.js','utf8');
const timers = new Map(), classes = new Set(), motion = {matches:false};
const root = { dataset:{state:'tucked'}, classList:{
    add: key => classes.add(key), remove: (...keys) => keys.forEach(key => classes.delete(key))
}};
const settings = { enabled:true, tucked:true, hidden:false };
const context = { document:{hidden:false}, window:{matchMedia:()=>motion},
    S:{els:{root},settings}, Math:{random:()=>0.25},
    setTimeout(fn,ms){ timers.set(fn,ms); return fn; }, clearTimeout(fn){ timers.delete(fn); }
};
vm.runInNewContext(source.slice(source.indexOf('    let peekTimer;'),source.indexOf('    function applyHidden()')),context);
function advance(min,max) {
    assert.equal(timers.size,1);
    const [[fn,ms]] = timers;
    assert(ms>=min && ms<=max);
    timers.delete(fn);
    fn();
}
context.syncPeek();
context.syncPeek();
advance(5000,12000);
assert(classes.has('fd-curious'));
advance(650,1200);
assert(classes.has('fd-blink'));
advance(750,1600);
assert.equal(classes.size,0);
for (const [obj,key,value] of [[motion,'matches',true],[context.document,'hidden',true],
    [settings,'enabled',false],[settings,'hidden',true],[settings,'tucked',false],[root.dataset,'state','open']]) {
    advance(5000,12000);
    const old = obj[key];
    obj[key]=value;
    context.syncPeek();
    assert.equal(timers.size,0);
    assert.equal(classes.size,0);
    obj[key]=old;
    context.syncPeek();
}
console.log('Idle peek, blink and cancellation passed');
