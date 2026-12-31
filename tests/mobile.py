"""Run from repository root with Playwright Python and Chromium. All requests stay local."""
from pathlib import Path
from shutil import which
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

HTML = """<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/button-layout/style.css">
<style>
#send_form {position:fixed;bottom:0;width:100%;left:0}
#qr--bar {display:flex}
.testball {position:fixed;top:20px;width:40px;height:40px;z-index:200}
</style>
<div id="chat">消息</div><div id="extensionsMenu"></div>
<div id="send_form"><div id="qr--bar"><div class="qr--buttons"><button class="qr--button" id="a">继续</button>
<button class="qr--button" id="b">选项二</button></div></div><textarea id="send_textarea"></textarea></div>
<script type="module">
import {createButtonObserver} from '/core/runtime.js';
window.__weuorWatchButtons=createButtonObserver();
window.__weuorFeatures={dock:true,dragon:false};
window.bus=new EventTarget();
window.ctx={extensionSettings:{},characterId:0,characters:[{avatar:'a.png'},{avatar:'b.png'}],
  eventSource:{on:(n,f)=>bus.addEventListener(n,f)},event_types:{CHAT_CHANGED:'switch'}};
window.SillyTavern={getContext:()=>ctx};
await import('/floating-dock/index.js');
await FloatingDock.layoutReady;
window.api=ButtonLayout;
window.fd=FloatingDock;
window.ball=(id,name)=>{
    const node=document.createElement('button');
    node.title=name;
    node.className='testball';
    node.id=id;
    document.body.append(node);
    return node;
};
</script>"""


def route(r):
    path = urlparse(r.request.url).path
    if path == '/':
        return r.fulfill(content_type='text/html', body=HTML)
    if path == '/scripts/extensions.js':
        return r.fulfill(content_type='text/javascript', body='export {}')
    file = Path(path[1:]).resolve()
    if file.is_relative_to(Path.cwd()) and file.suffix in ['.js','.css'] and file.is_file():
        return r.fulfill(path=file)
    r.abort()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium') if not Path(pw.chromium.executable_path).exists() else None)
    p = browser.new_page(viewport={'width':360,'height':760}, has_touch=True, is_mobile=True)
    p.set_default_timeout(3500)
    errors = []
    p.on('pageerror', lambda error: errors.append(str(error)))
    p.route('**/*', route)
    p.goto('http://localhost/')
    p.wait_for_function('window.api && window.fd')
    js = p.evaluate
    js("api.open('qr')")
    p.locator('input[aria-label^="独立布局"]').check()
    p.locator('.bl-pin').first.click()
    p.locator('.bl-delay').fill('150')
    p.locator('.bl-delay').blur()
    js("api.setQrHoverShow(true); api.close()")
    assert p.locator('#a').is_visible() and not p.locator('#b').is_visible()
    p.tap('textarea')
    assert p.locator('#b').is_visible()
    p.touchscreen.tap(95,120)
    assert p.locator('#b').is_visible()
    p.wait_for_timeout(215)
    assert not p.locator('#b').is_visible()
    js("ctx.characterId=1; bus.dispatchEvent(new Event('switch'))")
    p.wait_for_function("!document.querySelector('#a').offsetWidth")
    js("ctx.characterId=0; bus.dispatchEvent(new Event('switch'))")
    p.wait_for_function("document.querySelector('#a').offsetWidth")
    js("api.open('qr')")
    def drag(start, dest):
        a, b = start.bounding_box(), dest.bounding_box()
        p.mouse.move(a['x']+5,a['y']+a['height']/2)
        p.mouse.down()
        p.wait_for_timeout(380)
        p.mouse.move(b['x']+9,b['y']+b['height']*.7,steps=5)
        p.mouse.up()
    drag(p.locator('.bl-item-label').first,p.locator('.bl-rowtail').first)
    rows = "api.getConfig().qrProfiles['avatar:a.png'].rows"
    assert js(rows+'.at(-1)[0]') == 'id:a', js(rows)
    js("""() => {
        const node=document.querySelector('#a').cloneNode(true);
        node.id='extra';
        document.querySelector('.qr--buttons').append(node);
    }""")
    p.wait_for_function(rows+".at(-1)[0]==='id:extra'")
    assert js(rows+'.flat().filter(k=>k==="id:a").length') == 1
    assert js("api.getConfig().containers.qr.pinned.length") == 0
    js("""() => {
        api.close();
        for(let i=0;i<18;i++) fd.adopt(ball('x'+i,'浮窗'+i));
        api.open('drawer');
    }""")
    p.select_option('[aria-label="抽屉列数"]','2')
    js("api.close();fd.openPanel()")
    assert js("document.querySelector('#fd-panel').offsetWidth") == 112
    assert js("""() => {
        const v=fd._state.els.viewList;
        const first=v.children[0];
        v.scrollTop=55;
        fd.closePanel();
        fd.openPanel();
        return first===v.children[0] && v.scrollTop===55;
    }""")
    js("fd._state.els.viewList.scrollTop=0")
    p.wait_for_timeout(220)
    buttons=p.locator('#fd-panel [data-id]')
    drag(buttons.nth(0),buttons.nth(1))
    assert js('fd.items()[0].selector') == '#x1'
    js("""fd.closePanel();document.querySelector('#x0').remove();ball('new0','浮窗0');fd.rescan()""")
    assert js("fd.items().some(i=>i.selector==='#new0')")
    js("document.querySelector('#x2').remove();ball('same1','浮窗2');ball('same2','浮窗2');fd.rescan()")
    assert js("fd.items().some(i=>i.selector==='#x2')")
    js("api.open('drawer')")
    replies = iter(['自定义名称','工具组'])
    p.on('dialog',lambda d:d.accept(next(replies)))
    p.locator('.bl-edit-name').first.click()
    js("api.close();fd.openPanel()")
    assert p.locator('.fd-group').first.text_content()=='工具组'
    assert js("ctx.extensionSettings['floating-dock'].items[0].label") == '自定义名称'
    p.set_viewport_size({'width':740,'height':340})
    p.wait_for_timeout(120)
    assert js("document.querySelector('#fd-panel').getBoundingClientRect().bottom<=document.querySelector('#send_form').getBoundingClientRect().top")
    assert not errors, errors
    print('Chromium mobile layout PASS')
    browser.close()
