const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const src = fs.readFileSync(__dirname + '/floating-dock/index.js', 'utf8');
const extract = (a,b) => {const i=src.indexOf(a), j=src.indexOf(b,i+1); assert(i>=0&&j>i);return src.slice(i,j);};
const classes = () => {const k=new Set();return {add:v=>k.add(v),remove:v=>k.delete(v),contains:v=>k.has(v)};};
class Elem {
    constructor(){this.classList=classes();this.dataset={state:'tucked',side:'right'};this.style={setProperty:(k,v)=>this.style[k]=v};this.listeners={};}
    append(...nodes){this.children=nodes;}
    addEventListener(k,fn){this.listeners[k]=fn;}
    setPointerCapture(){} releasePointerCapture(){}
    getBoundingClientRect(){return {left:parseFloat(this.style.left)||0,top:parseFloat(this.style.top)||0,width:46,height:138};}
}
let canvasNo=0;const canvases=[];
const createCanvas=()=>{const calls=[];const canvas={calls,style:{},width:0,height:0,getContext:()=>({
    drawImage:(_,...args)=>calls.push(['draw',...args]),save:()=>calls.push(['save']),
    restore:()=>calls.push(['restore']),translate:(...args)=>calls.push(['translate',...args]),
    scale:(...args)=>calls.push(['scale',...args]),
    beginPath(){},moveTo(){},lineTo(){},closePath(){},clip(){},fill(){},clearRect(){},rect(){},rotate(){}
}),toDataURL:()=> 'data:image/png;fake,'+(++canvasNo)};canvases.push(canvas);return canvas;};
let atlas, taps=0, snaps=0, nextTimer=0, now=0, raf=0, rafFn, cancelCount=0, reduced=false;
const root=new Elem(),ball=new Elem(),panel=new Elem(),notice=new Elem();
const ctx={root,ball,panel,notice, S:{settings:{size:46,side:'right',motion:false,hidden:false,reactions:false,enabled:true},els:{root,ball,panel}},
 window:{__weuorDockLiftArt:'https://example.test/dragon-lift.webp'},dockLiftArt:'fallback',
 document:{hidden:false,createElement:tag=>{assert.equal(tag,'canvas');return createCanvas();}},
 Image:class{constructor(){atlas=this;}},
 el:()=>new Elem(),clamp:(v,a,b)=>Math.min(Math.max(v,a),b),viewportBounds:()=>({x:0,y:0,right:390,bottom:844}),
 clearIdleTimer(){},clearTimeout(){},setTimeout(){return ++nextTimer;},resetMood(){},resetIdleTimer(){},closePanel(){},applyRootPos(){},clearGeneration(){},
 snapToEdge(){snaps++;ctx.S.settings.side='left';root.dataset.side='left';root.style.left='0px';},
 onBallTap(){taps++;},matchMedia:()=>({matches:reduced}),
 performance:{now:()=>now},requestAnimationFrame:f=>{rafFn=f;return ++raf;},cancelAnimationFrame:()=>{cancelCount++;rafFn=null;}
};vm.createContext(ctx);
vm.runInContext(extract("        const lift = el('img', {class:'fd-lift'","        document.body.append(root);"),ctx);
assert.equal(atlas.src,'https://example.test/dragon-lift.webp');
assert.equal(root.children.length,6);
const lift=ctx.S.els.lift, edgeTail=root.children[0].children[0];
atlas.onload();lift.onload();
assert(root.classList.contains('lift-ready'));
assert.equal(canvases.length,3);
assert.deepEqual(canvases[0].calls[0],['draw',1106,274,249,526,0,0,249,526]);
for(const canvas of canvases.slice(1)){assert.equal(canvas.width,740);assert.equal(canvas.height,900);assert.deepEqual(canvas.calls[0],['draw',1106,274,249,526,425,240,216,450]);}
assert(!canvases[1].calls.some(c=>c[0]==='scale'));
assert(canvases[2].calls.some(c=>c[0]==='scale'&&c[1]===-1));
assert(edgeTail.src.startsWith('data:image/'));
assert.notEqual(ctx.S.els.liftArts.right,ctx.S.els.liftArts.left);
vm.runInContext(extract('    function makeKickRig(','    function onBallTap() {')+'\nbindDrag();',ctx);
const dispatch=(type,x,y,extra={})=>ball.listeners[type]({clientX:x,clientY:y,pointerId:1,pointerType:'touch',button:0,...extra});
root.style.left='344px';root.style.top='300px';
dispatch('pointerdown',375,330);dispatch('pointermove',370,330);
assert(!root.classList.contains('is-dragging'));dispatch('pointerup',370,330);assert.equal(taps,1);
dispatch('pointerdown',375,330);dispatch('pointermove',230,330);
assert(root.classList.contains('is-dragging'));assert.equal(lift.src,ctx.S.els.liftArts.right);
assert.equal(root.dataset.liftSide,'right');assert(parseFloat(lift.style['--lift-width'])>46);
dispatch('pointerup',230,330);assert.equal(snaps,1);assert(!root.classList.contains('is-dragging'));
dispatch('pointerdown',20,330);dispatch('pointermove',150,330);
assert.equal(root.dataset.liftSide,'left');assert.equal(lift.src,ctx.S.els.liftArts.left);
dispatch('pointercancel',150,330);assert(!root.classList.contains('is-dragging'));assert.equal(snaps,1);
// Test actual animation logic on latest production source, not copied formulas.
ctx.S.els.kickCanvas=createCanvas();ctx.S.settings.motion=true;root.classList.add('is-dragging');root.dataset.liftSide='left';
ctx.moveFeet(20,16,now);assert(ctx.S.footMotion.target<0);assert(root.classList.contains('kick-ready'));
for(let i=0;i<4;i++){now+=33;rafFn(now);}assert(ctx.S.footMotion.offset<0);
ctx.moveFeet(-25,16,now);assert(ctx.S.footMotion.target>0);
for(let i=0;i<5;i++){now+=33;rafFn(now);}assert(ctx.S.footMotion.offset>0);
for(let i=0;i<60 && ctx.S.kickFrame!=null;i++){now+=33;rafFn(now);}
assert.equal(ctx.S.footMotion.offset,0);assert.equal(ctx.S.kickFrame,null);
ctx.moveFeet(25,16,now);assert(ctx.S.kickFrame!=null);ctx.stopKick();assert(cancelCount>0);assert.equal(ctx.S.footMotion,null);
reduced=true;ctx.moveFeet(25,16,now);assert.equal(ctx.S.footMotion,null);reduced=false;
root.classList.remove('is-dragging');
atlas.onerror();assert(!root.classList.contains('lift-ready'));
vm.runInContext(extract('    function applyHidden() {','    let moodTimer,')+'\nS.settings.hidden=true;applyHidden();',ctx);
assert.equal(root.dataset.artHidden,'true');assert.equal(ball.style.display,'none');
console.log('Drag threshold, mirrored body and fixed tail, directional foot inertia, settling, restart, reduced motion, cancel, hide and asset fallback passed.');
