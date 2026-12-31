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
 classes=new Set()
 classList={add:x=>this.classes.add(x),toggle:(x,v)=>v?this.classes.add(x):this.classes.delete(x),
  remove:x=>this.classes.delete(x),contains:x=>this.classes.has(x)}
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
 listeners={}
 addEventListener(type,fn){this.listeners[type]=fn}
 closest(){return null}
 querySelector(sel){if(sel.startsWith('#fd-qr,'))return null;if(!this.fields.has(sel))this.fields.set(sel,new E());return this.fields.get(sel)}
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
if(flags[0]==='1')await FloatingDock.layoutReady
const panel=host.children[0],center=panel.querySelector('.weuor-center'),list=panel.querySelector('.weuor-controls').children
const cb=list[0].children[0]
await center.querySelector('[data-save]').onclick()
cb.checked=true;cb.onchange()
assert.equal(cfg.enabled('tavern-optimize-helper'),true)
await center.querySelector('[data-apply]').onclick()
assert.equal(cb.checked,false)
if(flags[0]==='1')await list[5].onclick()
if(flags[1]==='1')await list[7].onclick()
assert.equal(modules.length,6)
assert.ok(!center.innerHTML.includes('诊断'))
if (flags[0]==='1') {
 const el=(id,label)=>Object.assign(new E(),{id,textContent:label,tagName:'BUTTON',nodeType:1,isConnected:true,
   clicked:0,click(){this.clicked++},matches(){return true},contains(n){return n===this}})
 const qr=new E(),menu=new E(),first=el('reply','继续'),second=el('other','下一项'),wand=el('wand','变量速改')
 qr.children=[first,second]
 qr.querySelectorAll=s=>s==='.qr--button'?qr.children.filter(e=>e.id):qr.children.filter(e=>e.className==='bl-break')
 menu.children=[wand]
 const ball=el('ball','悬浮球')
 document.body.append(ball)
 globalThis.getComputedStyle=()=>({position:'fixed',visibility:'visible',zIndex:'30'})
 const original=document.querySelector
 document.querySelector=s=>({'#qr--bar':qr,'#extensionsMenu':menu,'#ball':ball}[s] || original(s))
 document.querySelectorAll=s=>s==='#ball'?[ball]:[]
 const api=ButtonLayout,fd=FloatingDock
 for(const id of ['fd-qr','fd-wand-item']) {
  const key='id:'+id
  assert.equal(fd.adopt(el(id,'收纳盒')),null)
  api.hideBall(key)
  assert(!api.getConfig().balls.hidden.includes(key))
  for(const src of ['qr','menu']) for(const mode of ['drawer','hidden']) assert.equal(api.setPlacement(src,key,mode),false)
 }
 fd.rescan(true)
 assert.equal(api.scanBalls().some(x=>x.key==='id:ball'),true)
 api.hideBall('id:ball')
 assert(ball.classList.contains('bl-ball-hidden'))
 assert.equal(fd.items().length,0)
 const adopted=fd.adopt(ball)
 assert(adopted && ball.classList.contains('fd-adopted'))
 assert(!ball.classList.contains('bl-ball-hidden'))
 assert.equal(api.scanBalls().length,0)
 api.setRows('qr',[['id:other'],['id:reply']])
 assert(api.setPlacement('qr','id:reply','drawer'))
 assert(api.setPlacement('qr','id:reply','drawer'))
 assert(api.setPlacement('menu','id:wand','hidden'))
 assert(wand.classList.contains('bl-hidden'))
 assert.equal(fd.items().length,2)
 assert(api.setPlacement('menu','id:wand','drawer'))
 assert.equal(fd.items().length,3)
 assert(first.classList.contains('bl-hidden'))
 assert.equal(fd.items()[1].label,'继续')
 fd.open(fd.items()[1].id)
 fd.open(fd.items()[2].id)
 assert.equal(first.clicked,1)
 assert.equal(wand.clicked,1)
 const fresh=el('reply','继续')
 qr.children=[fresh,second]
 api.apply()
 fd.open(fd.items()[1].id)
 assert.equal(first.clicked,1)
 assert.equal(fresh.clicked,1)
 assert(fresh.classList.contains('bl-hidden'))
 const clone=el('reply','继续')
 qr.children.push(clone)
 api.apply()
 assert(!fresh.classList.contains('bl-hidden'))
 assert.equal(api.setPlacement('qr','id:reply','drawer'),false)
 qr.children=qr.children.filter(x=>x!==clone)
 fd.toggle(false)
 assert(!fresh.classList.contains('bl-hidden'))
 assert(!ball.classList.contains('fd-adopted'))
 fd.toggle(true)
 assert(fresh.classList.contains('bl-hidden'))
 assert(ball.classList.contains('fd-adopted'))
 for(const tab of ['qr','menu','balls','drawer'])api.open(tab)
 const manager=document.body.children.find(e=>e.id==='bl-panel')
 const toolbar=manager.querySelector('.bl-toolbar')
 const tabs=manager.children.find(n=>n.className==='bl-tabs')
 assert.deepEqual(tabs.children.map(n=>n.textContent),['快捷回复','魔杖菜单','我的抽屉'])
 const content=manager.children.find(n=>n.className==='bl-list')
 const texts=n=>[n.textContent,...n.children.flatMap(texts)]
 assert(texts(content).includes('悬浮球'))
 assert(!texts(content).some(t=>t?.endsWith(' · 悬浮球')))
 assert(texts(content).includes('点选收纳'))
 const drawer=fd._state.els.panel
 const originalById=document.getElementById
 let qrTop=610
 document.getElementById=id=>['qr--bar','send_form','send_textarea'].includes(id)?{
  getBoundingClientRect:()=>({width:360,height:52,left:0,right:360,top:id==='qr--bar'?qrTop:670,bottom:730})
 }:originalById(id)
 drawer.offsetHeight=240
 fd.openPanel()
 assert.equal(drawer.style.left,'12px')
 assert.equal(drawer.style.transformOrigin,'bottom center')
 assert.equal(parseFloat(drawer.style.top)+240,602)
 qrTop=480
 fd.openPanel()
 assert.equal(parseFloat(drawer.style.top)+240,472)
 window.visualViewport={width:360,height:380,offsetLeft:0,offsetTop:0}
 fd.openPanel()
 assert.equal(parseFloat(drawer.style.top)+240,372)
 assert.equal(drawer.style.maxHeight,'364px')
 delete window.visualViewport
 document.getElementById=originalById
 const position=toolbar.children[1].children[0]
 position.value='right'
 position.listeners.change()
 fd.openPanel()
 assert.equal(drawer.style.transformOrigin,'top center')
 assert.equal(drawer.style.left,'286px')
 assert.equal(c.extensionSettings['floating-dock'].drawerPosition,'right')
 fd.closePanel()
 const activate=act=>manager.listeners.click({target:{matches:()=>false,closest:s=>s==='[data-bl-act]'?{dataset:{blAct:act}}:null}})
 api.open('qr')
 const extra=el('new','新按钮')
 qr.children.push(extra)
 activate('rescan')
 activate('rescan')
 assert.deepEqual(api.getConfig().containers.qr.rows,[['id:other'],['id:reply'],['id:new']])
 assert(fresh.classList.contains('bl-hidden'))
 api.open('drawer')
 const saved=c.extensionSettings['floating-dock']
 assert.equal(saved.items[1].source,'qr')
 assert.equal(saved.items[2].key,'id:wand')
 const {createStorage}=await import('../floating-dock/storage.js')
 const next={apiDefs:new Map()}
 createStorage({S:next,ctx:()=>c,clamp:(v,a,b)=>Math.min(b,Math.max(a,v)),uid:()=>1,lines:{}}).loadSettings()
 assert.deepEqual(next.items.map(x=>x.id),fd.items().map(x=>x.id))
 fd.release(adopted.id)
 assert(!ball.classList.contains('fd-adopted'))
 fd.release(fd.items()[0].id)
 assert(!fresh.classList.contains('bl-hidden'))
 assert(api.setPlacement('menu','id:wand','original'))
 assert(!wand.classList.contains('bl-hidden'))
 assert.deepEqual(api.getConfig().containers.qr.rows,[['id:other'],['id:reply'],['id:new']])
 const ball2=el('ball2','悬浮球2')
 document.body.append(ball2)
 const query=document.querySelector,all=document.querySelectorAll
 document.querySelector=s=>s==='#ball2'?ball2:query(s)
 document.querySelectorAll=s=>s==='#ball2'?[ball2]:all(s)
 api.open('balls')
 let saves=0
 c.saveSettingsDebounced=()=>saves++
 activate('adopt-all')
 assert.equal(saves,1)
 assert.equal(fd.items().length,2)
 for(const item of fd.items())fd.release(item.id)
 assert.equal(fd.items().length,0)
}
console.log(flags,'PASS')
process.exit()
