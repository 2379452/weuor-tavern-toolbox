import assert from 'node:assert/strict'
import {createShortcut, protectedNode} from '../floating-dock/shortcut.js'
import {createStorage} from '../floating-dock/storage.js'
let mounts=[],changes,toggles=0,opens=0
const hosts={}
const host=id=>({
 id,isConnected:true,style:{},classList:{remove(){}},setAttribute(){},
 children:[],querySelector(){return null},contains(n){return this.children.includes(n)},
 append(n){n.remove();n.parentElement=this;this.children.push(n);mounts.push('add '+n.id)}
})
function el(tag,attrs){
 const node={...attrs,hidden:true,classes:new Set(['bl-hidden','bl-ball-hidden','fd-adopted']),
 get isConnected(){return !!this.parentElement?.isConnected},
 remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(x=>x!==this);this.parentElement=null;mounts.push('remove '+this.id)}},
 addEventListener(k,fn){this[k]=fn},removeAttribute(k){delete this[k]},setAttribute(k,v){this[k]=v},
 closest(){return this.parentElement}}
 node.classList={remove:(...xs)=>xs.forEach(x=>node.classes.delete(x)),toggle(){}}
 return node
}
globalThis.document={getElementById:id=>hosts[id]}
globalThis.window={__weuorWatchButtons:fn=>changes=fn,ButtonLayout:{open:tab=>{assert.equal(tab,'drawer');opens++}}}
const c={extensionSettings:{'floating-dock':{items:[{selector:'#fd-qr'},{source:'menu',key:'id:fd-wand-item'}]}}}
const S={els:{panel:{classList:{contains:()=>false}}},apiDefs:new Map()}
const store=createStorage({S,ctx:()=>c,uid:()=>1,lines:{},clamp:(n,a,b)=>Math.max(a,Math.min(b,n))})
store.loadSettings()
assert.equal(S.items.length,0)
const ui=createShortcut({S,el,togglePanel:()=>toggles++,save:store.save})
ui.install()
const menu=hosts.extensionsMenu=host('extensionsMenu')
changes([])
assert.equal(S.els.shortcut.id,'fd-wand-item')
const qr=hosts['qr--bar']=host('qr--bar')
changes([{target:{},addedNodes:[{id:qr.id,nodeType:1}]}])
assert.equal(S.els.shortcut.id,'fd-qr')
assert.deepEqual(mounts.slice(-2),['add fd-qr','remove fd-wand-item'])
const click=()=>S.els.shortcut.click({preventDefault(){},stopPropagation(){}})
click()
ui.setSlot('menu')
assert.equal(S.els.shortcut.id,'fd-wand-item')
assert.equal(qr.children.length,0)
assert.equal(menu.children.length,1)
assert.equal(S.els.shortcut.classes.size,0)
assert(protectedNode(S.els.shortcut))
assert.equal(S.els.shortcut.hidden,false)
click()
assert.equal(toggles,2)
assert.equal(menu.style.display,'none')
store.loadSettings()
assert.equal(S.settings.shortcut,'menu')
menu.isConnected=false
changes([])
assert.equal(S.els.shortcut.id,'fd-qr')
hosts.extensionsMenu=host('extensionsMenu')
changes([{target:{},addedNodes:[{nodeType:1,id:'extensionsMenu'}]}])
for(let n=0;n<10;n++)ui.mount()
assert.equal(hosts.extensionsMenu.children.length,1)
assert.equal(qr.children.length,0)
S.settings.enabled=false
click()
assert.equal(opens,1)
console.log('Entry switching, protection, fallback, remount, persistence PASS')
