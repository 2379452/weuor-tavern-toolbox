import assert from 'node:assert/strict'
import {profiles} from '../core/profiles.js'
import {modules} from '../core/runtime.js'
const flags=process.argv[2]
class E {
 insertAdjacentHTML(){}
 getContext(){return {}}
 cloneNode(){return new E()}
 insertBefore(node,ref){
  this.children=this.children.filter(e=>e!==node)
  this.children.splice(ref?this.children.indexOf(ref):this.children.length,0,node)
  node.parentElement=this
 }
 style={setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}}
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
 remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(e=>e!==this)}
 listeners={}
 addEventListener(type,fn){this.listeners[type]=fn}
 closest(){return null}
 querySelector(sel){if(sel.startsWith('#fd-qr,'))return null;if(!this.fields.has(sel))this.fields.set(sel,new E());return this.fields.get(sel)}
 querySelectorAll(){return []}
 matches(){return false}
 prepend(el){this.children.unshift(el)}
 getBoundingClientRect(){return {left:0,top:0,width:50,height:50,right:50,bottom:50}}
}
const viewportEvents=new Map(), frames=[]
const docListeners=new Map();
const map=new Map(),host=new E(),c={extensionSettings:{},characterId:0,characters:[{avatar:'A.png'}]}
Object.assign(globalThis,{window:globalThis,HTMLElement:E,Element:E,Node:E,Image:E,innerWidth:360,innerHeight:740,
 document:{removeEventListener(){},createElement:tag=>Object.assign(new E(),{tag}),createTextNode:x=>x,head:new E(),body:new E(),documentElement:new E(),getElementById:()=>null,querySelector:s=>s.startsWith('#extensions_settings2')?host:null,querySelectorAll:()=>[],addEventListener(type,fn){if(!docListeners.has(type))docListeners.set(type,[]);docListeners.get(type).push(fn)}},
 removeEventListener(){},addEventListener(type,fn){viewportEvents.set(type,fn)},matchMedia:()=>({matches:false,addEventListener(){}}),requestAnimationFrame:()=>1,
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
assert.ok(panel.innerHTML.includes("<b>酒馆工具箱</b>"))
const cb=list[0].children[0]
assert.doesNotMatch(center.innerHTML,/开关方案与备份|台词 API|data-(save|apply|import|export|api)/)
assert.match(center.innerHTML,/data-undo/)
assert.doesNotMatch(center.innerHTML,/项已选|<strong>/)
assert.equal(center.hidden,true)
cb.checked=true;cb.onchange()
assert.equal(cfg.enabled('tavern-optimize-helper'),true)
assert.equal(center.hidden,false)
assert.equal(center.querySelector('.wt-changes').hidden,false)
await center.querySelector('[data-undo]').onclick()
assert.equal(center.querySelector('.wt-changes').hidden,true)
assert.equal(center.hidden,true)
assert.deepEqual(cfg.snapshot(),data)
assert.equal(cb.checked,false)
if(flags[0]==='1')await list[5].onclick()
if(flags[1]==='1') {
 await list[7].onclick()
 const voice=list[8].children[0].children.filter(el=>el.dataset?.voiceSettings==='true')
 assert.equal(voice.length,1)
 assert.match(voice[0].children[0].textContent,/台词 API/)
}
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
 assert.equal(api.setPlacement('qr','id:reply','drawer'),false)
 assert.equal(api.setPlacement('menu','id:wand','drawer'),false)
 assert(api.setPlacement('menu','id:wand','hidden'))
 assert(wand.classList.contains('bl-hidden'))
 assert.equal(fd.items().length,1)
 assert(!first.classList.contains('bl-hidden'))
 first.closest=sel=>sel.includes('#qr--bar')?qr:null
 wand.closest=sel=>sel.includes('#extensionsMenu')?menu:null
 assert.equal(fd.adopt(first),null)
 assert.equal(fd.adopt(wand),null)
 assert.equal(fd.register({id:'popup',kind:'panel',selector:'#ball'}),false)
 assert.equal(fd.register({id:'fake',open(){}}),false)
 const large=el('panel','面板')
 large.getBoundingClientRect=()=>({width:350,height:400})
 assert.equal(fd.adopt(large),null)
 const fresh=el('reply','继续')
 qr.children=[fresh,second]
 api.apply()
 assert(!fresh.classList.contains('bl-hidden'))
 fd.toggle(false)
 assert(!ball.classList.contains('fd-adopted'))
 fd.toggle(true)
 assert(!fresh.classList.contains('bl-hidden'))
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
 const view=fd._state.els.viewList
 fd.openPanel()
 const stable=[...view.children]
 assert.equal(stable.length,4)
 view.scrollTop=45
 for(let i=0;i<20;i++){fd.closePanel();fd.openPanel()}
 assert(stable.every((node,i)=>node===view.children[i]))
 assert.equal(view.scrollTop,45)
 const columns=toolbar.children[2].children[0]
 columns.value='2'
 columns.listeners.change()
 assert.equal(drawer.style.width,'112px')
 assert.equal(drawer.dataset.columns,'2')
 columns.value='1'
 columns.listeners.change()
 assert.equal(drawer.style.width,'62px')
 const originalById=document.getElementById
 let qrTop=610
 document.getElementById=id=>['qr--bar','send_form','send_textarea'].includes(id)?{
  getBoundingClientRect:()=>({width:360,height:52,left:0,right:360,top:id==='qr--bar'?qrTop:670,bottom:730})
 }:originalById(id)
 drawer.offsetHeight=240
 fd.openPanel()
 assert.equal(drawer.style.left,'286px')
 assert.equal(drawer.style.transformOrigin,'bottom center')
 assert.equal(parseFloat(drawer.style.top)+240,602)
 qrTop=480
 fd.openPanel()
 assert.equal(parseFloat(drawer.style.top)+240,472)
 window.visualViewport={width:360,height:380,offsetLeft:0,offsetTop:0}
 fd.openPanel()
 assert.equal(parseFloat(drawer.style.top)+240,372)
 assert.equal(drawer.style.maxHeight,'364px')
 const raf=window.requestAnimationFrame
 window.requestAnimationFrame=fn=>frames.push(fn)
 window.visualViewport={width:300,height:350,offsetLeft:30,offsetTop:60}
 for(let i=0;i<5;i++)viewportEvents.get('resize')()
 assert.equal(frames.length,1)
 frames.shift()()
 assert.equal(drawer.style.left,'256px')
 assert.equal(drawer.style.maxHeight,'334px')
 assert.equal(parseFloat(drawer.style.top)+240,402)
 window.requestAnimationFrame=raf
 delete window.visualViewport
 document.getElementById=originalById
 const position=toolbar.children[1].children[0]
 const savedShortcut=fd._state.els.shortcut
 fd._state.els.shortcut=new E()
 for(const [mode,left] of [['left',12],['center',149],['button',8]]) {
  position.value=mode
  position.listeners.change()
  fd.openPanel()
  assert.equal(drawer.style.left,left+'px')
  assert.equal(drawer.style.transformOrigin,'bottom center')
  assert.equal(c.extensionSettings['floating-dock'].drawerPosition,mode)
  assert.equal(drawer.style.maxHeight,'560px')
 }
 fd._state.els.shortcut.getBoundingClientRect=()=>({left:80,right:130,width:50,top:320,bottom:370,height:50})
 fd.openPanel()
 assert.equal(drawer.style.left,"74px")
 assert.equal(drawer.style.maxHeight,"304px")
 fd._state.els.shortcut=savedShortcut
 position.value='right'
 position.listeners.change()
 fd.openPanel()
 assert.equal(drawer.style.transformOrigin,'bottom center')
 assert.equal(drawer.style.left,'286px')
 assert.equal(c.extensionSettings['floating-dock'].drawerPosition,'right')
 fd.closePanel()
 const activate=act=>manager.listeners.click({target:{matches:()=>false,closest:s=>s==='[data-bl-act]'?{dataset:{blAct:act}}:null}})
 api.open('qr')
 const toggleHeight=(act,checked)=>manager.listeners.click({target:{
  closest:()=>null,checked,matches:s=>s==='input[data-bl-act="'+act+'"]'}})
 const body=document.body
 api.setQrHoverShow(false)
 toggleHeight('toggle-qr-height-enabled',true)
 for(const [value,height] of [[1,20],[41,41],[100,60]]) {
  manager.listeners.input({target:{matches:()=>true,value}})
  assert.equal(body.style['--bl-qr-height'],height+'px')
  assert(body.classList.contains('bl-qr-height-fixed'))
 }
 api.setQrHoverShow(true)
 // Real layout code, synthetic pointer/focus events: QR may be separate from the form.
 const emit=(type,target,pointerType,relatedTarget)=>{for(const listener of docListeners.get(type)||[])listener({target,pointerType,relatedTarget})}
 const target=(composer,drawer=false)=>({closest(s){return s==='#send_form, #qr--bar'&&composer||s==='#fd-qr, #fd-panel'&&drawer?this:null}})
 const input=target(true),replyBtn=target(true),outside=target(false),dockBtn=target(true,true),drawerTarget=target(false,true)
 const expanded=()=>body.classList.contains('bl-qr-expanded')
 assert.equal(expanded(),false)
 emit('pointerdown',dockBtn,'touch');emit('focusin',dockBtn);assert.equal(expanded(),false)
 emit('pointerdown',input,'touch');emit('focusin',input);assert.equal(expanded(),true)
 emit('pointerdown',replyBtn,'touch');emit('focusout',input,undefined,null);assert.equal(expanded(),true)
 emit('pointerdown',drawerTarget,'touch');assert.equal(expanded(),true)
 emit('pointerdown',outside,'touch');assert.equal(expanded(),false)
 emit('pointerdown',input,'touch');assert.equal(expanded(),true)
 emit('focusout',input,undefined,outside);assert.equal(expanded(),false)
 emit('pointerover',dockBtn,'mouse');assert.equal(expanded(),false)
 emit('pointerover',input,'mouse');assert.equal(expanded(),true)
 emit('pointerout',input,'mouse',replyBtn);assert.equal(expanded(),true)
 emit('pointerout',replyBtn,'mouse',outside);assert.equal(expanded(),false)
 emit('focusin',input);assert.equal(expanded(),true)
 emit('focusout',input,undefined,outside);assert.equal(expanded(),false)
 api.setQrHoverShow(true)
 api.setQrHoverShow(false)
 assert.equal(body.style['--bl-qr-height'],'60px')
 toggleHeight('toggle-qr-height-auto',true)
 assert(body.classList.contains('bl-qr-height-auto'))
 assert(!body.classList.contains('bl-qr-height-fixed'))
 assert.equal(body.style['--bl-qr-height'],undefined)
 toggleHeight('toggle-qr-height-auto',false)
 assert(!body.classList.contains('bl-qr-height-auto'))
 const findLabel=(n,title)=>n.title===title?n:n.children.map(x=>findLabel(x,title)).find(Boolean)
 for(const [tab,node] of [['qr',fresh],['menu',wand]]) {
  node.textContent='很长的按钮名称'.repeat(10)
  api.open(tab)
  assert.equal(findLabel(content,node.textContent).className,'bl-item-label')
 }
 api.open('qr')
 const extra=el('new','新按钮')
 qr.children.push(extra)
 api.apply()
 assert.deepEqual(api.getConfig().containers.qr.rows,[['id:other'],['id:reply'],['id:new']])
 activate('rescan')
 activate('rescan')
 assert.deepEqual(api.getConfig().containers.qr.rows,[['id:other'],['id:reply'],['id:new']])
 assert(!fresh.classList.contains('bl-hidden'))
 api.open('drawer')
 const saved=c.extensionSettings['floating-dock']
 assert.equal(saved.items.length,1)
 const old=[{source:'qr',key:'id:reply',kind:'button',selector:''},
  {...saved.items[0],icon:'★'}, {source:'menu',key:'id:wand',selector:''},
  {kind:'panel',selector:'#popup'}, {id:'two',kind:'ball',selector:'#ball2',icon:'B'}]
 const legacy={extensionSettings:{'floating-dock':{items:old}}}
 const {createStorage}=await import('../floating-dock/storage.js')
 const next={apiDefs:new Map()}
 createStorage({S:next,ctx:()=>legacy,clamp:(v,a,b)=>Math.min(b,Math.max(a,v)),uid:()=>1,lines:{}}).loadSettings()
 assert.deepEqual(next.items.map(x=>x.id),[adopted.id,'two'])
 assert.deepEqual(next.items.map(x=>x.icon),['★','B'])
 fd.release(adopted.id)
 assert(!ball.classList.contains('fd-adopted'))
 assert.equal(fd.items().length,0)
 assert(!fresh.classList.contains('bl-hidden'))
 assert(api.setPlacement('menu','id:wand','original'))
 assert(!wand.classList.contains('bl-hidden'))
 assert.deepEqual(api.getConfig().containers.qr.rows,[['id:other'],['id:reply'],['id:new']])
 const longName='超长悬浮球名称测试'.repeat(15)
 const ball2=el('ball2',longName)
 document.body.append(ball2)
 const query=document.querySelector,all=document.querySelectorAll
 document.querySelector=s=>s==='#ball2'?ball2:query(s)
 document.querySelectorAll=s=>s==='#ball2'?[ball2]:all(s)
 api.open('balls')
 const findCheck=(node,name)=>node['aria-label']===name ? node :
  node.children.map(child=>findCheck(child,name)).find(Boolean)
 function check(name,state){
  const input=findCheck(content,name)
  assert(input && input.type==='checkbox' && !input.disabled,name)
  assert.equal(input.checked,!state)
  input.checked=state
  input.listeners.change()
 }
 const findRow=(node,title)=>node.className?.includes('bl-ball-row') && node.children[1]?.title===title ?
  node : node.children.map(child=>findRow(child,title)).find(Boolean)
 const name=api.scanBalls().find(b=>b.key==='id:ball2').label
 assert.equal(findRow(content,name).children[2].children.length,2)
 check('隐藏 · '+name,true)
 assert(ball2.classList.contains('bl-ball-hidden'))
 check('收纳 · '+name,true)
 assert.equal(fd.items().length,1)
 assert(!ball2.classList.contains('bl-ball-hidden'))
 const current=fd._state.items[0]
 current.label=longName
 api.open('drawer')
 const longRow=findRow(content,longName)
 assert.equal(longRow.children[1].textContent,longName)
 assert.equal(longRow.children[2].children.length,3)
 check('收纳 · '+longName,false)
 assert.equal(fd.items().length,0)
 assert(!ball2.classList.contains('fd-adopted'))
 api.open('qr')
 check('隐藏 · reply',true)
 assert(fresh.classList.contains('bl-hidden'))
 check('隐藏 · reply',false)
 assert(!fresh.classList.contains('bl-hidden'))
 const options=manager.querySelector('.bl-options')
 const personal=findCheck(options,'独立布局 · 当前角色')
 personal.checked=true
 personal.listeners.change()
 const profile=api.getConfig().qrProfiles['avatar:A.png']
 assert(profile.active)
 const pin=findCheck(content,'固定 · '+extra.textContent)
 pin.onclick()
 assert(extra.classes.has('bl-pinned'))
 assert(qr.classes.has('bl-has-pins'))
 api.setRows('qr',[['id:new','id:reply','id:other']])
 c.characterId=1
 c.characters.push({avatar:'B.png'})
 api.apply()
 assert(!extra.classes.has('bl-pinned'))
 assert.deepEqual(api.getConfig().containers.qr.rows,[['id:other'],['id:reply'],['id:new']])
 c.characterId=0
 api.apply()
 assert(extra.classes.has('bl-pinned'))
 assert.equal(extra.style.order,'0')
 api.getConfig().qrDelay=30
 api.setQrHoverShow(true)
 emit('pointerdown',input,'touch')
 emit('pointerdown',outside,'touch')
 assert(expanded())
 emit('pointerdown',input,'touch')
 await new Promise(done=>setTimeout(done,50))
 assert(expanded())
 emit('pointerdown',outside,'touch')
 await new Promise(done=>setTimeout(done,50))
 assert(!expanded())
 api.setQrHoverShow(false)
 assert.deepEqual(JSON.parse(map.get('button-layout:config')).qrProfiles['avatar:A.png'].pinned,['id:new'])
 api.open('menu')
 check('隐藏 · wand',true)
 assert(wand.classList.contains('bl-hidden'))
 check('隐藏 · wand',false)
 assert.equal(fd.items().length,0)
 api.open('drawer')
 let saves=0
 c.saveSettingsDebounced=()=>saves++
 activate('adopt-all')
 assert.equal(saves,1)
 assert.equal(fd.items().length,2)
 const answers=['新名称','工具']
 globalThis.prompt=()=>answers.shift()
 const firstItem=fd.items()[0]
 findRow(content,firstItem.label).children[1].onclick()
 assert.equal(saved.items[0].label,'新名称')
 assert.equal(saved.items[0].group,'工具')
 assert.equal(view.children[0].textContent,'工具')
 for(const item of fd.items())fd.release(item.id)
 assert.equal(fd.items().length,0)
 const nodes=new Map()
 const previousQuery=document.querySelector,previousAll=document.querySelectorAll
 document.querySelector=s=>nodes.get(s)||previousQuery(s)
 document.querySelectorAll=s=>nodes.has(s)?[nodes.get(s)]:previousAll(s)
 function candidate(id){
  const node=el(id,'标记')
  node.title='工具插件'
  node.className='sample-floating'
  nodes.set('#'+id,node)
  document.body.append(node)
  return node
 }
 const v1=candidate('old')
 const item=fd.adopt(v1)
 v1.isConnected=false
 nodes.delete('#old')
 const v2=candidate('changed'),v3=candidate('duplicate')
 fd.rescan()
 assert.equal(item.selector,'#old')
 v3.isConnected=false
 nodes.delete('#duplicate')
 fd.rescan()
 assert.equal(item.selector,'#changed')
 assert(v2.classes.has('fd-adopted'))
 fd.release(item.id)
 assert(!v2.classes.has('fd-adopted'))
}
console.log(flags,'PASS')
process.exit()
