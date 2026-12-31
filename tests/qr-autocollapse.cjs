const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const fixture = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/button-layout/style.css">
<style>body{margin:0} #chat{height:60vh} #composer{position:fixed;bottom:0;width:100%} #qr--bar{display:flex;flex-wrap:wrap;min-height:20px;max-height:90px;overflow:hidden;gap:4px} .qr--buttons{display:flex;flex-wrap:wrap;gap:4px} .qr--button{height:26px;flex:none} #send_form{height:60px} textarea{width:70%;height:45px}</style>
<div id="chat" tabindex="0">聊天区域</div>
<div id="composer"><div id="qr--bar"><div class="qr--buttons"><button class="qr--button" id="reply">继续</button><button class="qr--button" id="fd-qr">收纳盒</button></div><div class="qr--buttons"><button class="qr--button" id="second">下一项</button><button class="qr--button" id="hidden">隐藏项</button></div></div>
<form id="send_form"><textarea id="send_textarea"></textarea><button type="button">发送</button></form></div>
<div id="extensionsMenu"></div>
<script type="module">
import {installLayout} from '/button-layout/index.js';
window.clicks={reply:0,dock:0};
document.querySelector('#reply').onclick=()=>clicks.reply++;
document.querySelector('#fd-qr').onclick=()=>clicks.dock++;
localStorage.setItem('button-layout:config',JSON.stringify({enabled:true,qrHoverShow:true,qrHeightEnabled:true,qrHeight:60,containers:{qr:{rows:[['id:reply','id:fd-qr'],['id:second']],hidden:['id:hidden']}}}));
window.__weuorWatchButtons=()=>{};
installLayout({attach(){},shortcut:{mount(){}},items:[],enabled:true});
window.ready=true;
</script>`;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/'){res.setHeader('Content-Type','text/html');return res.end(fixture);}
 try {const p=path.join(root,url.pathname);res.setHeader('Content-Type',p.endsWith('.css')?'text/css':'text/javascript');res.end(fs.readFileSync(p));}
 catch {res.statusCode=404;res.end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try {
 for(const mobile of [true,false]) {
  const page=await browser.newPage({viewport:mobile?{width:360,height:740}:{width:900,height:800},isMobile:mobile,hasTouch:mobile});
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.waitForFunction(()=>window.ready);
  const visible=sel=>page.locator(sel).isVisible();
  const height=()=>page.locator('#qr--bar').evaluate(el=>el.getBoundingClientRect().height);
  const isExpanded=()=>page.locator('body').evaluate(el=>el.classList.contains('bl-qr-expanded'));
  const click=sel=>mobile?page.locator(sel).tap():page.locator(sel).click();
  assert.equal(await visible('#reply'),false);
  assert.equal(await visible('#fd-qr'),false);
  assert.equal(await height(),0);
  assert.equal(await isExpanded(),false);
  if(mobile) await click('#send_textarea'); else await page.locator('#send_form').hover();
  assert.equal(await visible('#reply'),true);
  assert.equal(await visible('#hidden'),false);
  assert.equal(await height(),60);
  assert.equal(await visible('#fd-qr'),true);
  await click('#fd-qr');
  assert.equal(await page.evaluate(()=>clicks.dock),1);
  await click('#reply');
  assert.equal(await page.evaluate(()=>clicks.reply),1);
  assert.equal(await visible('#second'),true);
  await click('#chat');
  assert.equal(await visible('#reply'),false);
  assert.equal(await visible('#fd-qr'),false);
  assert.equal(await height(),0);
  await page.evaluate(()=>document.querySelector('#fd-qr').remove());
  assert.equal(await height(),0);
  if(mobile) await click('#send_textarea'); else await page.locator('#send_form').hover();
  assert.equal(await height(),60);
  await click('#chat');assert.equal(await height(),0);
  await page.evaluate(()=>{ButtonLayout.setQrHoverShow(false)});
  assert.equal(await height(),60);
  assert.equal(await visible('#reply'),true);
  assert.equal(await visible('#hidden'),false);
  // Check 20px and auto-height don't lose precedence or persisted settings.
  await page.evaluate(()=>{const c=ButtonLayout.getConfig();c.qrHeight=20;ButtonLayout.apply();ButtonLayout.setQrHoverShow(true)});
  assert.equal(await height(),0);
  if(mobile) await click('#send_textarea'); else await page.locator('#send_form').hover();
  assert.equal(await height(),20);
  await click('#chat');assert.equal(await height(),0);
  await page.evaluate(()=>{const c=ButtonLayout.getConfig();c.qrHeightEnabled=false;c.qrHeightAuto=true;ButtonLayout.apply()});
  if(mobile) await click('#send_textarea'); else await page.locator('#send_form').hover();
  assert((await height())>=26);
  await click('#chat');assert.equal(await height(),0);
  // No changes to ordering, hide rules, or native parents.
  assert.equal(await page.evaluate(()=>document.querySelector('#reply').parentElement.className),'qr--buttons');
  assert.deepEqual(await page.evaluate(()=>ButtonLayout.getConfig().containers.qr.hidden),['id:hidden']);
  console.log((mobile?'Touch 360×740':'Mouse 900×800')+' PASS');
  await page.close();
 }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
