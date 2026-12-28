const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'toolbox-'));
const page = path.join(dir,'smoke.html');
const src = id => pathToFileURL(path.join(__dirname,id,'index.js')).href;
fs.writeFileSync(page,`<!doctype html><meta charset="utf-8"><body>
<div id="extensions_settings"></div><div id="qr--bar"></div><div id="extensionsMenu"></div>
<output>pending</output><script>
const out = document.querySelector('output');
window.onerror = msg => out.textContent = msg;
const ctx = {extensionSettings:{}, saveSettingsDebounced(){}};
window.SillyTavern = {getContext:()=>ctx};
</script><script src="${src('floating-dock')}"></script><script src="${src('preset-stitcher')}"></script>
<script>
(async()=>{
 await FloatingDock.expand();
 if (!document.querySelector('#fd-root .is-open')) throw Error('dock');
 window.TavernHelper = {getPresetNames:()=>['Example'],getPreset:()=>({prompts:[],prompts_unused:[]})};
 const pst = window.__PST_STITCHER_V1__;
 pst.setEntryPoints({quick:true,menu:false,float:false});
 document.querySelector('#qr--bar button').click();
 if (!pst.state.open || pst.state.presetNames[0]!=='Example') throw Error('preset');
 pst.close();
 pst.setEntryPoints({quick:false,menu:true});
 if (document.querySelector('#qr--bar button') || !document.querySelector('#pst-ext-menu-item')) throw Error('menu');
 out.textContent='pass';
})().catch(e=>out.textContent=e.stack);
</script>`);
const html = require('node:child_process').execFileSync(process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
 ['--headless','--disable-background-networking','--user-data-dir='+dir,'--virtual-time-budget=2200','--dump-dom',pathToFileURL(page).href],
 {encoding:'utf8',windowsHide:true,timeout:20000,stdio:['ignore','pipe','ignore']});
const result = html.match(/<output>(.*?)<\/output>/s)?.[1];
console.log(result);
if (result !== 'pass') process.exitCode=1;
