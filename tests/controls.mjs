import assert from 'node:assert/strict'
import {buffered,foregroundClock,holdDrag,moveReply} from '../core/controls.js'
const rows=[['a','b','c'],['d','b']]
assert(moveReply(rows,0,0,0,3))
assert.deepEqual(rows,[['b','c','a'],['d','b']])
assert(moveReply(rows,1,1,0,'new'))
assert.deepEqual(rows,[['b','c','a'],['b'],['d']])
assert(moveReply(rows,1,0,2,1))
assert.deepEqual(rows,[['b','c','a'],['d','b']])
assert(!moveReply(rows,10,0,0,0))
globalThis.window=new EventTarget()
globalThis.document=new EventTarget()
let calls=0
const save=buffered(()=>calls++)
for(let i=0;i<100;i++)save(true)
assert.equal(calls,0)
const wait=ms=>new Promise(done=>setTimeout(done,ms))
await wait(210)
assert.equal(calls,1)
save(true)
window.dispatchEvent(new Event('pagehide'))
assert.equal(calls,2)
save(true)
save()
await wait(200)
assert.equal(calls,3)
const handle=new EventTarget(), box={scrollTop:0}
handle.classList={add(){},remove(){}}
handle.closest=()=>box
handle.setPointerCapture=()=>{}
document.elementFromPoint=()=>({closest:()=>null})
let drops=0,clicks=0
holdDrag(handle,'.item',()=>drops++)
handle.addEventListener('click',()=>clicks++)
function emit(name,y=10) {
  handle.dispatchEvent(Object.assign(new Event(name),{pointerId:1,button:0,clientX:1,clientY:y,detail:1}))
}
emit('pointerdown')
emit('pointerup')
emit('click')
assert.equal(clicks,1)
emit('pointerdown',80)
emit('pointermove',40)
emit('pointerup')
emit('click')
assert.equal(box.scrollTop,40)
assert.equal(clicks,1)
box.getBoundingClientRect=()=>({top:0,bottom:120})
document.elementFromPoint=()=>({closest:()=>handle})
emit('pointerdown')
await wait(350)
emit('pointerup',50)
emit('click')
assert.equal(drops,1)
assert.equal(clicks,1)
emit('pointerdown')
emit('pointercancel')
emit('pointerup')
assert.equal(drops,1)
let seconds=[],resumes=0,pauses=0
const timers=new Map()
let id=0
globalThis.setTimeout=(cb,delay)=>{timers.set(++id,{cb,delay});return id}
globalThis.clearTimeout=i=>timers.delete(i)
foregroundClock(t=>seconds.push(t),()=>resumes++,()=>pauses++)
let elapsed=0
while(elapsed<45000) {
  assert.equal(timers.size,1)
  const [key,timer]=timers.entries().next().value
  timers.delete(key)
  elapsed+=timer.delay
  timer.cb()
}
assert.deepEqual(seconds,[6,12,15,18,24,30,36,42,45])
document.hidden=true
document.dispatchEvent(new Event('visibilitychange'))
assert.equal(timers.size,0)
assert.equal(pauses,1)
document.hidden=false
document.dispatchEvent(new Event('visibilitychange'))
window.dispatchEvent(new Event('pageshow'))
assert.equal(resumes,1)
assert.equal(timers.size,1)
console.log('Drag, scroll, buffered saves and foreground clock PASS')
