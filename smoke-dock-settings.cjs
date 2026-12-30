// node smoke-dock-settings.cjs
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const read = p => fs.readFileSync(__dirname + '/' + p, 'utf8');
const dock = read('floating-dock/index.js');
function part(begin,end) {
    const i = dock.indexOf(begin), j = dock.indexOf(end,i);
    assert(i >= 0 && j > i);
    return dock.slice(i,j);
}
class Element {
    children = [];
    style = {};
    append(...children) { this.children.push(...children); }
    prepend(child) { this.children.unshift(child); }
    replaceChildren(...children) { this.children = children; }
    setAttribute(k,v) { this[k]=v; }
    addEventListener(k,v) { this['on'+k]=v; }
    querySelector(key) { return this[key] ??= new Element(); }
    all() { return [this,...this.children.flatMap(c=>c.all())]; }
}
const parent=new Element();
const S={ready:true,settings:{enabled:false,hidden:true,tucked:true,size:46,opacity:.8,side:'right'},
    els:{},items:[],discovered:[]};
const ctx=vm.createContext({S,VERSION:'test',URL,performance,console,
    MutationObserver:class {}, document:{createElement:()=>new Element(),querySelector:()=>parent},
    localStorage:{getItem:k=>k.endsWith('floating-dock')?'on':'off'},
    mountWandMenu(){},clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),save(){},applyOpacity(){},
    requestIdleCallback:f=>f()});
ctx.window=ctx;
vm.runInContext([
    part('function el(tag','function uid()'),
    part('function refreshEmbedded()', 'function sliderRow('),
    part('function checkRow(', 'function bindDrag('),
    part('function mountSettings(', 'function mountWandMenu('),
    part('const API = {','async expand()')+'}; window.FloatingDock=API;',
    read('index.js').replaceAll('import.meta.url',"'https://example.org/index.js'").replace('import(path)','Promise.resolve({})'),
    'mountSettings();'
].join('\n'),ctx);
setImmediate(async()=>{
    const controls=parent.children[0]['.weuor-controls'];
    const button=controls.children.find(e=>e['aria-controls']==='weuor-dock');
    const host=controls.children.find(e=>e.id==='weuor-dock');
    assert.equal(button.textContent,'设置');
    assert(host.hidden);
    for(let round=0;round<2;round++){
        await button.onclick();
        assert(!host.hidden);
        assert.equal(button.textContent,'收起');
        assert.equal(host.children.length,1);
        const all=host.all();
        assert(!all.some(e=>e.textContent==='打开收纳盒'));
        assert(all.some(e=>e.textContent==='全部收纳'));
        assert(all.some(e=>e.textContent==='立即扫描悬浮窗'));
        const opacity=all.find(e=>e.id==='fd_ext_opacity');
        opacity.value='0.65';
        opacity.oninput();
        assert.equal(S.settings.opacity,.65);
        await button.onclick();
        assert(host.hidden);
    }
    assert(!S.settings.enabled && S.settings.hidden && S.settings.tucked);
    console.log('Embedded dock controls passed');
});
