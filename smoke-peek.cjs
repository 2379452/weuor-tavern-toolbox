const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(__dirname + '/floating-dock/index.js','utf8');
assert.doesNotMatch(source, /peekTimer|fd-curious|:hover[^{}]*\.fd-face/);
const classes = new Set();
const root = {dataset:{}, classList:{
    contains: key => classes.has(key), add:key=>classes.add(key),
    remove:key=>classes.delete(key), toggle:(key,on)=>on?classes.add(key):classes.delete(key)
}};
let timer, opens = 0;
const ctx = { S:{settings:{tucked:true},els:{root}}, save(){}, renderPanel(){}, closePanel(){},
    togglePanel(){ opens++; }, setTimeout(fn,ms){assert.equal(ms,3000);return timer=fn;}, clearTimeout(){timer=null;} };
vm.runInNewContext(source.slice(source.indexOf('    let idleTimer'),source.indexOf('    function updateBadge'))+
    source.slice(source.indexOf('    function onBallTap'),source.indexOf('    function snapToEdge')),ctx);
ctx.applyTucked();
assert.equal(root.dataset.state,'tucked');
assert(!timer);
ctx.onBallTap();
assert.equal(root.dataset.state,'idle');
assert.equal(opens,0);
timer();
assert.equal(root.dataset.state,'tucked');
assert(!classes.has('fd-blink'));
ctx.onBallTap();
ctx.onBallTap();
assert.equal(opens,1);
console.log('Click-only peek, idle return and second tap passed');
const blink = source.match(/@keyframes fd-idle-blink\s*\{([\s\S]*?)\n\}/);
assert(blink && blink[1].includes('opacity: 1'));
assert.doesNotMatch(blink[1], /transform|translate|left:|right:/);
assert.match(source, /is-tucked\[data-state="tucked"\][^{}]*\.fd-lids\s*\{\s*animation: fd-idle-blink/);
assert.match(source, /is-tucked\[data-state="tucked"\] #fd-ball \.fd-grip\s*\{\s*opacity: 1/);
assert.match(source, /peek\.append\(grip\)/);
assert.match(source, /data-side="left"\] \.fd-peek \{ transform: scaleX\(-1\)/);
for (const side of ['top','bottom']) assert(source.includes('.fd-grip-' + side + ' {'));
