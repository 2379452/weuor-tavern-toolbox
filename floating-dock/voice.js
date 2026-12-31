export function createVoice({ S, el, lines, defaultPersona, showNotice, generating }) {
    let voiceApi = null, pendingVoice = null;
    const voiceStorage = 'weuor-tavern-toolbox:dragon-api:v1';
    function emptyVoice() {
        return {url:'', model:'', enabled:false, needsKey:false, remember:false, token:''};
    }
    function readVoice() {
        try {
            const v = JSON.parse(localStorage.getItem(voiceStorage));
            if (!v || typeof v.model !== 'string') return emptyVoice();
            const url = v.url ? voiceEndpoint(v.url) : '';
            const remember = v.remember === true;
            const token = remember && url && typeof v.token === 'string' ? v.token : '';
            return {url, model:v.model.trim(), enabled:v.enabled === true,
                needsKey:v.needsKey === true || !!token, remember, token};
        } catch { return emptyVoice(); }
    }
    let voicePrefs = readVoice();
    function activateVoice() {
        const {url,model,token,enabled,needsKey} = voicePrefs;
        voiceApi = enabled && url && model && (!needsKey || token) ? {url,model,token} : null;
    }
    activateVoice();

    function cancelVoice() {
        const active = pendingVoice;
        pendingVoice = null;
        active?.abort();
    }

    function voiceEndpoint(value) {
        const url = new URL(value.trim());
        const local = ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
        if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
            url.username || url.password || url.search || url.hash) throw Error('地址无效');
        url.pathname = url.pathname.replace(/\/+$/, '');
        if (url.pathname === '/') url.pathname = '/v1';
        if (!url.pathname.endsWith('/chat/completions')) url.pathname += '/chat/completions';
        return url.href;
    }

    async function voiceLine(config, key, signal) {
        const headers = {'Content-Type':'application/json'};
        if (config.token) headers.Authorization = 'Bearer ' + config.token;
        const res = await fetch(config.url, {
            method:'POST', headers, signal, credentials:'omit', redirect:'error', referrerPolicy:'no-referrer',
            body:JSON.stringify({model:config.model, stream:false, max_tokens:80, messages:[
                {role:'system', content:(S.settings.dragonPrompt?.trim() || defaultPersona) + '\n根据场景只说一句自然的中文，不超过28字，不加旁白、引号或动作。'},
                {role:'user', content:lines[key][0]}
            ]})
        });
        if (!res.ok) throw Error('HTTP ' + res.status);
        const result = (await res.json())?.choices?.[0]?.message?.content;
        const line = typeof result === 'string' ? result.trim() : '';
        if (!line || /[\r\n]/.test(line) || Array.from(line).length > 28) throw Error('台词格式无效');
        return line;
    }

    async function sayDragon(kind, key, fallback) {
        cancelVoice();
        if (!voiceApi) return showNotice(kind, fallback);
        const request = pendingVoice = new AbortController();
        const timeout = setTimeout(() => request.abort(), 4000);
        let line = fallback;
        try { line = await voiceLine(voiceApi, key, request.signal); }
        catch { /* 离线、超时或返回格式异常时使用本地台词 */ }
        finally { clearTimeout(timeout); }
        if (request !== pendingVoice) return;
        pendingVoice = null;
        if (!S.settings.dragonTalk || S.settings.hidden || document.hidden ||
            S.settings.dragonLines[key]?.length === 0 || (key !== 'lifted' && S.els.root.classList.contains('is-dragging'))) return;
        if (kind === 'scene' && (!S.settings.proactive || generating() || S.picking ||
            document.querySelector('#send_textarea')?.value?.trim())) return;
        if (kind === 'touch' && !S.settings.reactions) return;
        showNotice(kind, line);
    }

    function voiceSettings() {
        const box = el('details',{class:'fd-dialogue'});
        box.dataset.voiceSettings = 'true';
        box.append(el('summary',{},'小龙娘 · 台词 API（可选）'),
            el('small',{},'地址、模型和开关自动保存在此浏览器。主动问候、情景和触摸互动会发送人设提示词和场景名，可能产生费用。聊天正文和自定义台词不会发送。接口需允许浏览器跨域访问。'));
        function field(label, type, placeholder, value) {
            const input = el('input',{type, placeholder, autocomplete:'off', spellcheck:'false',
                style:'display:block;width:100%;box-sizing:border-box;margin:4px 0 8px'});
            input.value = value || '';
            const row = el('label',{},label);
            row.append(input);
            box.append(row);
            return input;
        }
        const url = field('OpenAI 兼容地址','url','https://example.com/v1',voicePrefs.url);
        box.append(el('small',{},'硅基流动国内站用 https://api.siliconflow.cn/v1，国际站用 https://api.siliconflow.com/v1。切换站点后请重新填写对应密钥。'));
        const token = field('API Key（本地免密可留空）','password','已有密钥时留空沿用');
        const pull = el('button',{type:'button',class:'fd-set-btn'},'拉取模型');
        const list = el('select',{'aria-label':'可用模型'});
        const feedback = el('small',{role:'status'});
        const test = el('button',{type:'button',class:'fd-set-btn'},'测试对话');
        test.onclick = async () => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 12000);
            test.disabled = true;
            try {
                const config = credentials();
                config.model = model.value.trim();
                if (!config.model) throw Error();
                feedback.textContent = '正在测试…';
                const response = await fetch(config.url, {
                    method:'POST', signal:controller.signal, credentials:'omit', redirect:'error', referrerPolicy:'no-referrer',
                    headers:{'Content-Type':'application/json', ...(config.token ? {Authorization:'Bearer '+config.token} : {})},
                    body:JSON.stringify({model:config.model,stream:false,max_tokens:16,messages:[{role:'user',content:'回复 OK'}]})
                });
                feedback.textContent = !response.ok ? '请求失败 HTTP '+response.status :
                    (await response.json())?.choices?.[0]?.message?.content?.trim() ? '模型回复正常' : '回复为空或格式不兼容';
            } catch { feedback.textContent = '测试失败，请检查地址、模型、跨域设置或超时。'; }
            finally { clearTimeout(timer); test.disabled = false; }
        };
        box.append(pull, list, test, el('small',{},'测试会发送「回复 OK」，可能产生费用。'), feedback);
        const model = field('模型 ID','text','从列表选择或手动填写',voicePrefs.model);
        let request;
        function resetModels() {
            request?.abort();
            request = null;
            pull.disabled = false;
            list.style.display = 'none';
            list.replaceChildren();
            feedback.textContent = '';
        }
        resetModels();
        for (const input of [token,url]) input.addEventListener('input', resetModels);
        function credentials() {
            const endpoint = voiceEndpoint(url.value);
            const key = token.value.trim().replace(/^(?:Bearer\s+)+/i, '').trim() || (voicePrefs.url === endpoint ? voicePrefs.token : '');
            return {url:endpoint, token:key};
        }
        list.addEventListener('change', () => {
            if (list.value) { model.value = list.value; saveFields(); }
        });
        model.addEventListener('input', () => { list.value = model.value.trim(); });
        pull.addEventListener('click', async () => {
            resetModels();
            let config;
            try { config = credentials(); }
            catch { feedback.textContent = '请填写 HTTPS 或本机 HTTP 接口地址。'; return; }
            const active = request = new AbortController();
            const timer = setTimeout(() => active.abort(), 10000);
            pull.disabled = true;
            feedback.textContent = '正在拉取模型…';
            try {
                const endpoint = config.url.replace(/\/chat\/completions$/, '/models');
                const headers = {Accept:'application/json'};
                if (config.token) headers.Authorization = 'Bearer ' + config.token;
                const res = await fetch(endpoint, {method:'GET',headers,signal:active.signal,
                    credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store'});
                if (request !== active) return;
                if (!res.ok) {
                    let code;
                    try { code = (await res.json())?.code; } catch { /* 非 JSON 错误页 */ }
                    if (request !== active) return;
                    const suffix = /^\d{1,8}$/.test(String(code)) ? '，错误码 ' + code : '';
                    const host = new URL(endpoint).hostname;
                    const site = host === 'api.siliconflow.com' ? '硅基流动国际站' :
                        host === 'api.siliconflow.cn' ? '硅基流动国内站' : host;
                    const reason = res.status === 401 ? (config.token ? '认证失败，请核对密钥所属站点及完整性。' : '未填写 API Key。')
                        : res.status === 403 ? '访问被拒绝，请检查账户和模型列表权限。' : '拉取失败，可手动填写模型 ID。';
                    feedback.textContent = site + '（HTTP ' + res.status + suffix + '）' + reason;
                    return;
                }
                const body = await res.json();
                if (request !== active) return;
                const rows = Array.isArray(body) ? body : body?.data;
                const ids = [...new Set((Array.isArray(rows) ? rows : [])
                    .map(row => typeof row === 'string' ? row : row?.id)
                    .filter(id => typeof id === 'string' && id.trim()).map(id => id.trim()))].sort();
                if (!ids.length) { feedback.textContent = '未找到可用模型，可手动填写模型 ID。'; return; }
                list.append(el('option',{value:''},'请选择模型'));
                for (const id of ids) list.append(el('option',{value:id},id));
                list.value = ids.includes(model.value.trim()) ? model.value.trim() : '';
                list.style.display = 'block';
                feedback.textContent = '共 ' + ids.length + ' 个模型，选好后点「保存并启用」。';
            } catch {
                if (request === active) feedback.textContent = active.signal.aborted ? '拉取超时，请重试。'
                    : '拉取失败，请检查地址、网络及跨域设置，也可手动填写。';
            } finally {
                clearTimeout(timer);
                if (request === active) { request = null; pull.disabled = false; }
            }
        });
        const status = el('small',{role:'status'});
        const remember = el('input',{type:'checkbox'});
        remember.checked = voicePrefs.remember;
        const row = el('label',{class:'fd-set-row fd-set-check'});
        row.append(remember, el('span',{},'记住密钥（此浏览器）'));
        const apply = el('button',{type:'button',class:'fd-set-btn'},'保存并启用');
        const off = el('button',{type:'button',class:'fd-set-btn'},'停用');
        const clear = el('button',{type:'button',class:'fd-set-btn'},'清除 API 配置');
        function renderStatus() {
            off.disabled = !voicePrefs.enabled;
            status.textContent = voiceApi ? (voiceApi.token && !voicePrefs.remember
                ? '已启用。刷新后需重新输入密钥。' : '已启用，刷新后自动恢复。')
                : voicePrefs.enabled && voicePrefs.needsKey && !voicePrefs.token
                ? '请重新填写密钥并保存。当前使用本地台词。' : '已停用，使用本地台词。';
        }
        function saveVoice(remove = false) {
            activateVoice();
            renderStatus();
            try {
                if (remove) localStorage.removeItem(voiceStorage);
                else localStorage.setItem(voiceStorage, JSON.stringify({
                    ...voicePrefs, token:voicePrefs.remember ? voicePrefs.token : ''
                }));
            } catch {
                status.textContent = '浏览器存储写入失败，更改仅本页有效。请检查站点存储。';
            }
        }
        function saveFields() {
            let endpoint = '';
            try { endpoint = voiceEndpoint(url.value); } catch { /* incomplete address */ }
            if (endpoint !== voicePrefs.url) {
                cancelVoice();
                voicePrefs = {...emptyVoice(),url:endpoint};
                remember.checked = false;
            }
            voicePrefs.model = model.value.trim();
            if (!voicePrefs.model) voicePrefs.enabled = false;
            saveVoice();
        }
        url.addEventListener('input', () => {
            token.value = '';
            saveFields();
        });
        model.addEventListener('change', saveFields);
        remember.addEventListener('change', () => {
            voicePrefs.remember = remember.checked;
            saveVoice();
        });
        apply.addEventListener('click', () => {
            if (!model.value.trim()) {feedback.textContent='请先选择或填写模型 ID。';return;}
            try {
                const config = credentials();
                if (!config.token && voicePrefs.needsKey && config.url === voicePrefs.url) {
                    feedback.textContent = '请重新填写 API Key。'; return;
                }
                cancelVoice();
                voicePrefs = {...config, model:model.value.trim(), enabled:true,
                    needsKey:!!config.token, remember:remember.checked};
                token.value = feedback.textContent = '';
                saveVoice();
            } catch { feedback.textContent='请用 HTTPS 或本机 HTTP 地址，不含账号、参数或片段。'; }
        });
        off.addEventListener('click', () => {
            cancelVoice();
            voicePrefs.enabled = false;
            saveVoice();
        });
        clear.addEventListener('click', () => {
            cancelVoice();
            resetModels();
            voicePrefs = emptyVoice();
            remember.checked = false;
            url.value = model.value = token.value = '';
            saveVoice(true);
        });
        renderStatus();
        box.append(row, el('small',{},'勾选后密钥以明文存入本站，同站点脚本可读取。请勿在共享设备上勾选。新密钥需点「保存并启用」。更换地址会清除旧密钥并停用。'), apply, off, clear, status);
        return box;
    }


    return { voiceSettings, sayDragon, cancelVoice, get pending() { return !!pendingVoice; } };
}
