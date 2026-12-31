import assert from 'node:assert/strict'
import {profiles} from '../core/profiles.js'
import {modules} from '../core/runtime.js'
const flags=process.argv[2]
class E {
 insertAdjacentHTML(){}
 getContext(){return {}}
 cloneNode(){return new E()}
 insertBefore(){}
 style={setProperty(){},removeProperty(){}}
 dataset={}
 classList={add(){},toggle(){},remove(){},contains(){return false}}
 children=[]
 fields=new Map()
 value=''
 append(...els){if(this.tag==="select"&&!this.children.length)this.value=els[0].value;this.children.push(...els)}
 appendChild(x){this.append(x);return x}
 replaceChildren(...els){this.children=els}
 setAttribute(k,v){this[k]=v}
 getAttribute(k){return this[k]}
 removeAttribute(){}
 remove(){}
 addEventListener(){}
 closest(){return null}
 querySelector(sel){if(!this.fields.has(sel))this.fields.set(sel,new E());return this.fields.get(sel)}
 querySelectorAll(){return []}
 matches(){return false}
 prepend(el){this.children.unshift(el)}
 getBoundingClientRect(){return {left:0,top:0,width:50,height:50,right:50,bottom:50}}
}
const map=new Map(),host=new E(),c={extensionSettings:{},characterId:0,characters:[{avatar:'A.png'}]}
Object.assign(globalThis,{window:globalThis,HTMLElement:E,Element:E,Node:E,Image:E,innerWidth:360,innerHeight:740,
 document:{createElement:tag=>Object.assign(new E(),{tag}),createTextNode:x=>x,head:new E(),body:new E(),documentElement:new E(),getElementById:()=>null,querySelector:s=>s.startsWith('#extensions_settings2')?host:null,querySelectorAll:()=>[],addEventListener(){}},
 addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),requestAnimationFrame:()=>1,
 MutationObserver:class{observe(){} disconnect(){}},SillyTavern:{getContext:()=>c},
 localStorage:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}})
const cfg=profiles(modules.map(m=>m[0])),data=cfg.snapshot()
for(const id in data.switches)data.switches[id]=id==='dragon'?flags[1]==='1':id==='floating-dock'?flags[0]==='1':false
cfg.apply(data)
assert.throws(()=>cfg.apply({schema:data.schema,switches:{}}))
assert.deepEqual(cfg.snapshot(),data)
await import('../index.js')
await new Promise(r=>setTimeout(r,400))
if(flags!=='00')await FloatingDock.ready
const panel=host.children[0],center=panel.querySelector('.weuor-center'),list=panel.querySelector('.weuor-controls').children
const cb=list[0].children[0]
await center.querySelector('[data-save]').onclick()
cb.checked=true;cb.onchange()
assert.equal(cfg.enabled('tavern-optimize-helper'),true)
await center.querySelector('[data-apply]').onclick()
assert.equal(cb.checked,false)
if(flags[0]==='1')await list[7].onclick()
if(flags[1]==='1')await list[10].onclick()
assert.equal(center.querySelector('.wt-log').textContent,'本页暂无模块加载或打开错误')
console.log(flags,'PASS')
process.exit()
