import {createInteraction} from '../floating-dock/interaction.js'
import {createDialogue} from '../floating-dock/dialogue.js'
import {createVoice} from '../floating-dock/voice.js'
import {profiles} from '../core/profiles.js'
import {modules} from '../core/runtime.js'
import assert from 'node:assert/strict'
const S={settings:{dragonLines:{},dragonTalk:true,reactions:true},els:{root:{classList:{remove(){},contains(){return false}},dataset:{}}}}
let spoken
const touch=createInteraction({S,speak:x=>spoken=x})
touch.reactAt(.5,.25,'')
assert.equal(spoken,'shy')
touch.reactAt(.5,.25,'')
assert.equal(spoken,'angry')
assert.equal(touch.bodyZone(.5,.5,true),'tail')
touch.resetMood()
const d=createDialogue({S})
assert.notEqual(d.chooseLine('morning'),d.chooseLine('morning'))
const map=new Map([['weuor-tavern-toolbox:floating-dock','off'],['weuor-tavern-toolbox:dragon-api:v1',JSON.stringify({enabled:true,model:'test',url:'https://example.invalid',token:'fake',remember:true})]])
globalThis.localStorage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
const p=profiles(modules.map(m=>m[0]))
assert.equal(p.enabled('dragon'),false)
assert(!JSON.stringify(p.snapshot()).includes('fake'))
const before=p.snapshot()
let failure=true
localStorage.setItem=(k,v)=>{if(failure&&k.endsWith(':dragon')){failure=false;throw Error()}map.set(k,v)}
assert.throws(()=>p.apply({...before,switches:Object.fromEntries(Object.keys(before.switches).map(k=>[k,!before.switches[k]]))}))
assert.deepEqual(p.snapshot(),before)
globalThis.document={hidden:false}
const voice=createVoice({...d,S,showNotice:(kind,line)=>spoken=line})
globalThis.fetch=async()=>({ok:true,json:async()=>({choices:[{message:{content:'成功'}}]})})
await voice.sayDragon('touch','morning','本地')
assert.equal(spoken,'成功')
globalThis.fetch=async()=>{throw Error()}
await voice.sayDragon('touch','morning','本地')
assert.equal(spoken,'本地')
console.log('PASS')
for(const dock of [false,true]) for(const layout of [false,true]) {
 map.clear()
 const key=id=>'weuor-tavern-toolbox:'+id
 map.set(key('floating-dock'),dock?'on':'off')
 map.set(key('button-layout'),layout?'on':'off')
 const cfg=profiles(modules.map(m=>m[0]))
 assert.equal(cfg.enabled('dragon'),dock)
 assert.equal(cfg.enabled('floating-dock'),dock||layout)
 assert.equal(map.has(key('drawer-paused')),layout&&!dock)
 const old=cfg.snapshot()
 old.switches['floating-dock']=dock
 old.switches['button-layout']=layout
 cfg.apply(old)
 assert.equal(cfg.enabled('floating-dock'),dock||layout)
 assert.equal(Object.keys(cfg.snapshot().switches).length,6)
}
console.log('Legacy switch migration PASS')
