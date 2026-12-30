// 收纳盒 · 工具箱模块
if (!window.FloatingDock) {
(function () {
    if (!document.getElementById('fd-style')) {
        var style = document.createElement('style');
        style.id = 'fd-style';
        style.textContent = `/* 收纳盒 · style.css\n * 一个可贴边隐藏的球 + 从球下方「向下延伸」的竖向小抽屉（再往下是它自己的设置页）\n * 自带配色，不依赖主题变量（某些手机主题下 --SmartThemeBlurTintColor 是透明的）\n */\n\n/* ---------- 被收纳的对象 ---------- */\n.fd-adopted {\n    visibility: hidden !important;\n    pointer-events: none !important;\n}\n\n/* ---------- 根 ---------- */\n#fd-ball .fd-ball-badge, #fd-ball .fd-ball-dot { display: none !important; } #fd-ball .fd-ball-badge, #fd-ball .fd-ball-dot { display: none !important; }
#fd-panel, #fd-root {\n    --fd-size: 46px;\n    --fd-opacity: 1;\n    --fd-panel: rgba(18, 20, 30, 0.96);\n    --fd-panel-2: rgba(255, 255, 255, 0.08);\n    --fd-text: #edeff7;\n    --fd-muted: rgba(237, 239, 247, 0.55);\n    --fd-line: rgba(255, 255, 255, 0.14);\n    --fd-accent: #7aa2ff;\n    --fd-accent-ink: #0a1020;\n    --fd-shadow: 0 12px 34px rgba(0, 0, 0, 0.45);\n}
#fd-qr[hidden] { display:none!important }
#fd-qr.active { outline:2px solid #7aa2ff }
#fd-panel { z-index:12001; }
#fd-root {
    position: fixed;\n    left: 0;\n    top: 0;\n    width: var(--fd-size);\n    height: calc(var(--fd-size) * 3);\n    z-index: 12000;\n    font-family: inherit;\n    color: var(--fd-text);\n    -webkit-tap-highlight-color: transparent;\n}\n\n#fd-root[data-picking=\"1\"] .fd-ball {\n    box-shadow: 0 0 0 2px var(--fd-accent), var(--fd-shadow);\n}\n\n/* 小龙娘贴边探头。只移动图像，触控区域保持不变。 */
#fd-ball.fd-ball {
    position: relative;
    display: grid;
    place-items: center;
    width: var(--fd-size);
    height: calc(var(--fd-size) * 3);
    padding: 0;
    margin: 0;
    border: 0;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
    overflow: hidden;
    cursor: grab;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    opacity: var(--fd-opacity);
    font-size: calc(var(--fd-size) * .7);
}
#fd-ball:focus-visible { outline: 2px solid #c6a7ff; outline-offset: -2px; }
#fd-root.is-dragging #fd-ball { cursor: grabbing; }
#fd-ball .fd-peek {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    pointer-events: none;
}
#fd-root[data-side="left"] .fd-peek { transform: scaleX(-1); }
#fd-ball .fd-face {
    display: block;
    position: relative;
    width: 100%;
    height: 100%;
    filter: drop-shadow(0 1px 1px #27153788);
    transition: transform 460ms cubic-bezier(.22,.75,.27,1);
}
#fd-ball .fd-dragon, #fd-ball .fd-lids {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
}
#fd-ball .fd-lids { opacity: 0; }
#fd-root.is-tucked[data-state="tucked"] #fd-ball .fd-face {
    /* The near eye ends at 57% of the artwork. */
    transform: translateX(40%);
}
/* Three brief blinks at uneven intervals. Only the eyelids move. */
@media (prefers-reduced-motion: no-preference) {
    #fd-root.is-tucked[data-state="tucked"]:not(.is-dragging) #fd-ball .fd-lids {
        animation: fd-idle-blink 18s linear infinite;
    }
}
@keyframes fd-idle-blink {
    0%, 22%, 23%, 49%, 50%, 89%, 90%, 100% { opacity: 0; }
    22.25%, 22.7%, 49.25%, 49.7%, 89.25%, 89.7% { opacity: 1; }
}
#fd-root.fd-blink #fd-ball .fd-lids { animation: fd-blink 165ms ease-in-out 460ms; }
@keyframes fd-blink {
    0%,100% { opacity: 0; }
    25%,70% { opacity: 1; }
}
@media (prefers-reduced-motion:reduce) {
    #fd-root #fd-ball .fd-face { transition: none !important; }
    #fd-root #fd-ball .fd-lids { animation: none; }
}

/* ---------- 向下延伸的面板 ---------- */\n#fd-panel.fd-panel {\n    position: fixed;\n    display: none;\n    flex-direction: column;\n    box-sizing: border-box;\n    padding: 6px;\n    border-radius: 16px;\n    border: 1px solid var(--fd-line);\n    background: var(--fd-panel);\n    backdrop-filter: blur(16px) saturate(1.15);\n    -webkit-backdrop-filter: blur(16px) saturate(1.15);\n    box-shadow: var(--fd-shadow);\n    color: var(--fd-text);\n    font-size: 13px;\n    line-height: 1.45;\n    opacity: 0.96;\n    opacity: max(0.88, var(--fd-opacity));\n    overflow: hidden;\n    overscroll-behavior: contain;\n    transform-origin: top center;\n}\n\n#fd-panel.fd-panel.is-open {\n    display: flex;\n    animation: fd-drop 180ms cubic-bezier(0.2, 0.9, 0.3, 1);\n}\n\n@keyframes fd-drop {\n    from { opacity: 0; transform: translateY(-8px) scaleY(0.92); }\n    to { transform: none; }\n}\n\n.fd-view {\n    min-height: 0;\n    overflow-y: auto;\n    overscroll-behavior: contain;\n    scrollbar-width: thin;\n    display: flex;\n    flex-direction: column;\n    gap: 5px;\n}\n\n.fd-view[hidden] {\n    display: none;\n}\n\n/* ---------- 主列表：竖着排的悬浮球 ---------- */\n.fd-view-list {\n    align-items: center;\n}\n\n.fd-dock-item {
    flex: 0 0 auto;
    width: calc(var(--fd-size) * 0.913);
    height: calc(var(--fd-size) * 0.913);
    padding: 0;
    margin: 0;
    border-radius: 50%;
    border: 1px solid var(--fd-line);
    background: var(--fd-panel-2);
    color: var(--fd-text);
    display: grid;
    place-items: center;
    font-size: calc(var(--fd-size) * 0.39);
    line-height: 1;
    cursor: pointer;
    transition: transform 120ms ease, background 120ms ease, border-color 120ms ease;
}\n\n.fd-dock-item:hover {\n    background: rgba(255, 255, 255, 0.16);\n    border-color: var(--fd-accent);\n}\n\n.fd-dock-item:active {\n    transform: scale(0.94);\n}\n\n.fd-dock-ico {
    pointer-events: none;
    font-size: calc(var(--fd-size) * 0.39);
    line-height: 1;
}\n\n.fd-dock-add {\n    color: #a8ecc0;\n    border-style: dashed;\n    border-color: rgba(168, 236, 192, 0.5);\n    font-size: 20px;\n}\n\n.fd-dock-gear {\n    font-size: 17px;\n}\n\n.fd-dock-tuck {\n    font-size: 18px;\n    opacity: 0.8;\n}\n\n.fd-dock-sep {\n    flex: 0 0 auto;\n    width: 26px;\n    height: 1px;\n    margin: 2px 0;\n    background: var(--fd-line);\n}\n\n.fd-dock-empty {
    flex: 0 0 auto;
    width: calc(var(--fd-size) * 0.87);
    height: calc(var(--fd-size) * 0.87);
    display: grid;
    place-items: center;
    border-radius: 50%;
    border: 1px dashed var(--fd-line);
    color: var(--fd-muted);
    font-size: calc(var(--fd-size) * 0.26);
}\n\n.fd-dock-item.is-pulse {\n    animation: fd-pulse-item 700ms ease-out;\n}\n\n@keyframes fd-pulse-item {\n    0% { box-shadow: 0 0 0 0 rgba(122, 162, 255, 0.75); }\n    100% { box-shadow: 0 0 0 12px rgba(122, 162, 255, 0); }\n}\n\n/* ---------- 设置页 ---------- */\n.fd-view-settings {\n    gap: 8px;\n    padding: 2px;\n    font-size: 13px;\n}\n\n.fd-set-head {\n    display: flex;\n    align-items: center;\n    gap: 6px;\n    padding-bottom: 2px;\n}\n\n.fd-set-back {\n    width: 26px;\n    height: 26px;\n    padding: 0;\n    border: 0;\n    border-radius: 8px;\n    background: transparent;\n    color: var(--fd-text);\n    font-size: 18px;\n    line-height: 1;\n    cursor: pointer;\n}\n\n.fd-set-back:hover {\n    background: var(--fd-panel-2);\n}\n\n.fd-set-title {\n    font-weight: 700;\n    font-size: 13px;\n}\n\n.fd-set-ver {\n    margin-left: auto;\n    color: var(--fd-muted);\n    font-size: 11px;\n}\n\n.fd-set-row {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    min-height: 30px;\n}\n\n.fd-set-label {\n    flex: 0 0 46px;\n    color: var(--fd-muted);\n    font-size: 12px;\n}\n\n.fd-set-row input[type=\"range\"] {\n    flex: 1 1 auto;\n    min-width: 0;\n    accent-color: var(--fd-accent);\n}\n\n.fd-set-val {\n    flex: 0 0 40px;\n    text-align: right;\n    font-size: 12px;\n    color: var(--fd-muted);\n    font-variant-numeric: tabular-nums;\n}\n\n.fd-set-check {\n    cursor: pointer;\n}\n\n.fd-set-check input {\n    accent-color: var(--fd-accent);\n    margin: 0;\n}\n\n.fd-set-btn {\n    flex: 1 1 auto;\n    min-height: 32px;\n    padding: 6px 10px;\n    border-radius: 9px;\n    border: 1px solid var(--fd-line);\n    background: var(--fd-panel-2);\n    color: var(--fd-text);\n    font: inherit;\n    font-size: 12px;\n    cursor: pointer;\n    white-space: nowrap;\n}\n\n.fd-set-btn:hover {\n    background: rgba(255, 255, 255, 0.15);\n}\n\n.fd-set-btn-primary {\n    background: var(--fd-accent);\n    color: var(--fd-accent-ink);\n    border-color: transparent;\n    font-weight: 700;\n}\n\n.fd-set-ops {\n    display: flex;\n    gap: 6px;\n    margin-top: 2px;\n}\n\n.fd-set-section {\n    margin-top: 4px;\n    font-size: 11px;\n    font-weight: 700;\n    letter-spacing: 0.06em;\n    color: var(--fd-muted);\n}\n\n.fd-set-section-new {\n    color: #ffb648;\n}\n\n.fd-set-hint {\n    font-size: 12px;\n    color: var(--fd-muted);\n}\n\n.fd-set-item {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    padding: 4px 6px;\n    border-radius: 8px;\n    background: var(--fd-panel-2);\n}\n\n.fd-set-item-name {\n    min-width: 0;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    white-space: nowrap;\n}\n\n.fd-set-mini {\n    flex: 0 0 auto;\n    padding: 4px 9px;\n    border-radius: 7px;\n    border: 1px solid var(--fd-line);\n    background: transparent;\n    color: var(--fd-text);\n    font: inherit;\n    font-size: 11px;\n    cursor: pointer;\n}\n\n.fd-set-mini:hover {\n    background: rgba(255, 255, 255, 0.14);\n}\n\n.fd-set-mini-add {\n    color: #a8ecc0;\n    border-color: rgba(168, 236, 192, 0.45);\n}\n\n/* ---------- 点选模式 ---------- */\nbody.fd-picking,\nbody.fd-picking * {\n    cursor: crosshair !important;\n}\n\nbody.fd-picking::after {\n    content: \"点一下要收纳的悬浮球 / 悬浮窗（Esc 取消）\";\n    position: fixed;\n    left: 50%;\n    top: 14px;\n    transform: translateX(-50%);\n    z-index: 2147483000;\n    padding: 8px 14px;\n    border-radius: 999px;\n    background: rgba(12, 14, 22, 0.92);\n    color: #fff;\n    font-size: 12px;\n    line-height: 1.2;\n    pointer-events: none;\n    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);\n    white-space: nowrap;\n}\n\n/* ---------- 酒馆扩展设置区 ---------- */\n.fd-settings {\n    margin: 8px 0;\n    padding: 10px 12px;\n    border-radius: 12px;\n    border: 1px solid var(--SmartThemeBorderColor, rgba(127, 127, 127, 0.3));\n    background: rgba(127, 127, 127, 0.08);\n    font-size: 13px;\n}\n\n.fd-settings-title {\n    font-weight: 700;\n    margin-bottom: 6px;\n}\n\n.fd-settings-title small {\n    font-weight: 400;\n    opacity: 0.55;\n}\n\n.fd-settings-row {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    min-height: 30px;\n}\n\n.fd-settings-btns {\n    display: flex;\n    gap: 6px;\n    margin-top: 6px;\n    flex-wrap: wrap;\n}\n\n.fd-settings .fd-btn {\n    flex: 1 1 auto;\n    min-height: 32px;\n    padding: 6px 10px;\n    border-radius: 9px;\n    border: 1px solid var(--SmartThemeBorderColor, rgba(127, 127, 127, 0.35));\n    background: rgba(127, 127, 127, 0.14);\n    color: var(--SmartThemeBodyColor, inherit);\n    font: inherit;\n    font-size: 12px;\n    cursor: pointer;\n}\n\n.fd-settings .fd-btn:hover {\n    background: rgba(127, 127, 127, 0.26);\n}\n\n.fd-hint {\n    margin: 4px 0;\n    font-size: 12px;\n    line-height: 1.6;\n    opacity: 0.65;\n}\n\n/* ---------- 窄屏 / 矮屏 ---------- */\n@media (max-width: 640px), (max-height: 500px) {\n\n    .fd-set-btn {\n        min-height: 38px;\n        font-size: 13px;\n    }\n\n    .fd-set-row {\n        min-height: 36px;\n    }\n}\n\n/* 触屏去掉 hover 效果，避免点完卡住 */\n@media (hover: none) {\n    #fd-ball.fd-ball:hover {\n        border-color: var(--fd-line);\n    }\n    .fd-dock-item:hover {\n        background: var(--fd-panel-2);\n        border-color: var(--fd-line);\n    }\n}\n\n/* 减少动效偏好 */\n@media (prefers-reduced-motion: reduce) {\n    #fd-panel.fd-panel.is-open,\n    #fd-ball.fd-ball {\n        animation: none !important;\n        transition: none !important;\n    }\n    #fd-ball.has-new .fd-ball-dot {\n        animation: none;\n    }\n}\n`;
        style.textContent += `
:is(#weuor-dock,#weuor-dragon)[hidden] { display:none; }
:is(#weuor-dock,#weuor-dragon) {
    min-width:0; padding:10px; border:1px solid var(--fd-line); border-radius:10px;
    --fd-line:rgba(150,150,160,.35); --fd-panel-2:rgba(150,150,160,.12);
    --fd-muted:currentColor; --fd-text:currentColor; --fd-accent:#8eafff; --fd-accent-ink:#101524;
}
:is(#weuor-dock,#weuor-dragon) input[type=range] { min-width:0; width:0; }
:is(#weuor-dock,#weuor-dragon) .fd-set-row, :is(#weuor-dock,#weuor-dragon) .fd-set-ops { flex-wrap:wrap; }
#weuor-toolbox :is(#weuor-dock,#weuor-dragon) button { width:auto; min-width:0; }
#weuor-toolbox :is(#weuor-dock,#weuor-dragon) .fd-set-ico-btn { width:28px; }
:is(#weuor-dock,#weuor-dragon) .fd-management { display:flex; flex-direction:column; gap:6px; margin-top:10px; }

`;
        style.textContent += `
@media (prefers-reduced-motion: no-preference) {
    #fd-root[data-motion="on"] #fd-ball .fd-face {
        transition: transform 480ms cubic-bezier(.2,.85,.31,1.13);
    }
    #fd-root[data-motion="on"]:not(.is-dragging)[data-state="tucked"] .fd-peek {
        animation: fd-breathe 4.8s ease-in-out infinite;
    }
    #fd-root[data-motion="on"] #fd-ball { transition: rotate 300ms cubic-bezier(.22,1.55,.45,1); }
    #fd-root[data-motion="on"].is-dragging #fd-ball { rotate: var(--fd-lean,0deg); transition-duration: 90ms; }
    #fd-root[data-motion="on"].fd-blink #fd-ball .fd-lids {

        animation: fd-blink 250ms ease-in-out 380ms;
    }
}
#fd-root .fd-notice {
    position:absolute; top:calc(var(--fd-size) * .66); right:calc(100% + 4px);
    pointer-events:none; user-select:none; white-space:nowrap;
    display:flex; align-items:center; gap:6px; padding:4px 9px;
    border-radius:13px 13px 3px 13px; border:1px solid #e6caba5c;
    color:#f8e7df; background:#362c36f2; box-shadow:0 2px 8px #150e182b;
    font:500 12px/1.45 system-ui,sans-serif; opacity:var(--fd-opacity);
}
#fd-root[data-side="left"] .fd-notice {
    right:auto; left:calc(100% + 4px); border-radius:13px 13px 13px 3px;
}
#fd-root .fd-notice {
    white-space:pre-line; width:max-content; box-sizing:border-box;
    max-width:min(210px,55vw); overflow-wrap:anywhere;
}
#fd-root:is([data-notice="touch"],[data-notice="scene"]) .fd-notice::before { display:none; }
#fd-root .fd-notice::before { flex:none; }
.fd-dialogue { margin:10px 0; padding:10px; border:1px solid #c39aa856; border-radius:12px; }
.fd-dialogue summary { cursor:pointer; font-weight:600; }
.fd-dialogue :is(select,textarea) { display:block; box-sizing:border-box; width:100%; font:inherit; color:inherit; background:#15121655; padding:6px; margin:7px 0; border-radius:7px; border:1px solid #c39aa870; }
.fd-dialogue option { color:#2e252d; background:#f9efee; }
.fd-dialogue small { display:block; font-size:12px; letter-spacing:normal; margin:6px 0; }
.fd-dialogue button { margin:3px; }
.fd-dialogue .fd-sample:not(:empty) { background:#362c36; color:#f8e7df; padding:6px 10px; border-radius:12px; margin:8px 0; overflow-wrap:anywhere; }
#fd-root .fd-notice:empty, #fd-root.is-dragging:not([data-notice="touch"]) .fd-notice, #fd-root[data-picking="1"] .fd-notice { display:none; }
#fd-root .fd-notice::before { content:""; width:6px; height:6px; border-radius:50%; background:#c3b5c1; }
#fd-root[data-notice="busy"] .fd-notice::before { background:#f6ce95; }
#fd-root[data-notice="reply"] .fd-notice::before { background:#a6e1c8; }
#fd-root[data-notice="empty"] .fd-notice::before { background:#ff9f99; }
@media(prefers-reduced-motion:no-preference) {
    #fd-root[data-motion="on"][data-notice="busy"]:not([data-paused="true"]) .fd-notice::before {
        animation:fd-wait 1.35s ease-in-out infinite;
    }
}
@keyframes fd-wait { 50% { opacity:.36; transform:scale(.72); } }
#fd-root[data-notice="reply"][data-mood=""]:is([data-state="idle"],[data-state="open"]) .fd-expression,
#fd-root[data-notice="reply"][data-mood=""]:is([data-state="idle"],[data-state="open"]) .fd-upturn { display:block; }
.fd-face .fd-expression {
    position:absolute; inset:0; width:100%; height:100%; pointer-events:none;
}
.fd-expression, .fd-expression :is(.fd-cheeks,.fd-upturn,.fd-angry,.fd-surprise) { display:none; }
[data-mood]:not([data-mood=""]) .fd-face .fd-expression,
:is([data-mood="smile"],[data-mood="shy"]) .fd-expression .fd-upturn,
[data-mood="angry"] .fd-expression .fd-angry,
[data-mood="surprise"] .fd-expression .fd-surprise,
:is([data-mood="shy"],[data-mood="angry"]) .fd-expression .fd-cheeks { display:block; }
#fd-root[data-mood="smile"] #fd-ball .fd-lids {
    animation:none !important; opacity:0;
}
@media (prefers-reduced-motion:no-preference) {
    #fd-root[data-motion="on"][data-mood="angry"] .fd-peek { animation:fd-shake .35s ease-out; }
    #fd-root[data-motion="on"][data-mood="surprise"] .fd-peek { animation:fd-hop .45s ease-out; }
    #fd-root[data-motion="on"][data-mood="shy"] .fd-peek { animation:fd-dip 1.2s ease-in-out; }
}
@keyframes fd-dip { 40%,65% { translate:0 3%; } }
@keyframes fd-hop { 30% { translate:0 -2%; } 60% { translate:0 1%; } }
@keyframes fd-shake { 20%,60% { translate:-4% 0; } 40%,80% { translate:4% 0; } }
@keyframes fd-breathe { 0%,100% { translate: 0 0; } 50% { translate: 0 1.25%; } }
#fd-root[data-paused="true"] #fd-ball * { animation-play-state: paused !important; }
#fd-root.is-tucked:not(.is-dragging) { pointer-events:none; }
#fd-root.is-tucked:not(.is-dragging) #fd-ball { pointer-events:none; }
#fd-root.is-tucked:not(.is-dragging) #fd-ball::after { content:""; position:absolute; inset:0 0 0 20%; pointer-events:auto; }
#fd-root.is-tucked:not(.is-dragging)[data-side="left"] #fd-ball::after { inset:0 20% 0 0; }
`;
        style.textContent += `
#fd-root .fd-lift {
    position:absolute; pointer-events:none; user-select:none;
    width:var(--lift-width,246.67%); height:auto; max-width:none;
    left:50%; top:0; opacity:0; transform-origin:50% 8%;
    translate:-50% 0;
    filter:saturate(.70) brightness(.98) drop-shadow(0 1px 1px #27153788);
}
#fd-root .fd-tail-track {
    position:absolute; left:0; top:0; width:var(--fd-size); height:calc(var(--fd-size)*3);
    pointer-events:none; transition:transform 460ms cubic-bezier(.22,.75,.27,1);
}
#fd-root[data-side="left"].is-tucked[data-state="tucked"] .fd-tail-track {transform:translateX(-40%);}
@media(prefers-reduced-motion:no-preference){
    #fd-root[data-motion="on"] .fd-tail-track {transition:transform 480ms cubic-bezier(.2,.85,.31,1.13);}
    #fd-root[data-motion="on"][data-side="left"]:not(.is-dragging)[data-state="tucked"] .fd-tail-track {animation:fd-breathe 4.8s ease-in-out infinite;}
}
@media(prefers-reduced-motion:reduce){#fd-root .fd-tail-track {transition:none;}}
#fd-root .fd-edge-tail { position:absolute; left:calc(var(--fd-size)*.71); top:calc(var(--fd-size)*1.12); width:calc(var(--fd-size)*.58); height:auto; opacity:0; user-select:none; pointer-events:none; filter:saturate(.70) brightness(.98); }
#fd-root[data-side="left"]:not(.is-dragging) .fd-edge-tail { opacity:var(--fd-opacity); }

#fd-root.lift-ready[data-side="left"]:not(.is-dragging):not([data-art-hidden="true"]) .fd-edge-tail {
    pointer-events:auto; touch-action:none;
    clip-path:inset(0 0 0 49%);
}
#fd-root.is-dragging[data-notice="touch"] .fd-notice {
    z-index:10; left:var(--talk-x); right:auto; top:0; transform:translateX(-50%);
}
@media(prefers-reduced-motion:no-preference){#fd-root[data-motion="on"] .fd-edge-tail {transition:opacity 165ms ease;}}
#fd-root.is-dragging.lift-ready .fd-lift {
    opacity:var(--fd-opacity);
    translate:calc(-50% + var(--lift-x)) var(--lift-y);
}
#fd-root.is-dragging.lift-ready .fd-peek { opacity:0; }
#fd-root .fd-kick { opacity:0; }
#fd-root.is-dragging.lift-ready:not(.kick-ready) .fd-kick { opacity:0; }
#fd-root.is-dragging.lift-ready.kick-ready .fd-lift:not(.fd-kick) { opacity:0; }
@media (prefers-reduced-motion:no-preference) {
    #fd-root[data-motion="on"] .fd-lift {
        transition:opacity 185ms ease, translate 240ms cubic-bezier(.2,.8,.32,1), rotate 260ms ease-out;
    }
    #fd-root[data-motion="on"].is-dragging .fd-lift {
        rotate:var(--lift-angle,0deg);
        transition:opacity 165ms ease, translate 190ms cubic-bezier(.18,.8,.27,1), rotate 115ms ease-out;
    }
    #fd-root[data-motion="on"] #fd-ball .fd-peek { transition:opacity 165ms ease; }
}
#fd-root:not(.lift-ready) .fd-edge-tail,
#fd-root[data-art-hidden="true"] .fd-edge-tail,
#fd-root[data-art-hidden="true"] .fd-lift { display:none !important; }
`;
        (document.head || document.documentElement).appendChild(style);
    }
})();

/* 收纳盒 Floating Dock v1.8.2 · for SillyTavern / TauriTavern
 * 一个能贴边隐藏的球：点一下向下伸出被收纳的悬浮球，最底下是它自己的设置。
 * 设计原则：不碰别人的代码，只做「隐藏 + 代理点击」。
 */
(function () {
    'use strict';

    const dockArt = document.currentScript?.src
        ? new URL('./dragon.webp?v=13', document.currentScript.src).href
        : './dragon.webp?v=13';
    const dockLiftArt = document.currentScript?.src
        ? new URL('./dragon-lift.webp?v=1', document.currentScript.src).href
        : './dragon-lift.webp?v=1';
    if (window.__fdLoaded) return;
    window.__fdLoaded = true;

    const EXT_ID = 'floating-dock';
    const VERSION = '1.9.2';
    const hasDragon = window.__weuorFeatures?.dragon !== false;
    const hasDock = window.__weuorFeatures?.dock !== false;
    const ADOPT_CLASS = 'fd-adopted';

    const DEFAULTS = {
        enabled: true,
        side: 'right',        // left | right
        top: null,            // px，null = 自动
        size: 46,
        opacity: 1,           // 0.2 ~ 1
        tucked: true,        // 是否贴边隐藏
        hidden: false,        // 是否隐藏小龙娘
        zIndex: 12000,
        autoDiscover: true,
        autoCollapse: true,   // 唤醒后自动收起
        items: [],
        ignored: [],
    };

    const S = {
        ready: false,
        settings: null,
        items: [],
        discovered: [],
        els: {},
        view: 'list',         // list | settings
        drag: null,
        picking: false,
        timers: [],
        observer: null,
        scanTimer: 0,
        lastDeepScan: 0,
        apiDefs: new Map(),
    };

    /* ============================ 小工具 ============================ */

    const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

    function ctx() {
        try {
            if (window.SillyTavern && typeof window.SillyTavern.getContext === 'function') {
                return window.SillyTavern.getContext();
            }
        } catch (e) { /* ignore */ }
        return null;
    }

    function cssEscape(s) {
        if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(String(s));
        return String(s).replace(/[^a-zA-Z0-9_\u00a0-\uffff-]/g, (ch) => '\\' + ch);
    }

    function el(tag, attrs, text) {
        const node = document.createElement(tag);
        if (attrs) {
            for (const k in attrs) {
                if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
                const v = attrs[k];
                if (v === undefined || v === null || v === false) continue;
                if (k === 'class') node.className = v;
                else if (k === 'dataset') Object.assign(node.dataset, v);
                else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
                else node.setAttribute(k, v === true ? '' : String(v));
            }
        }
        if (text !== undefined && text !== null) node.textContent = String(text);
        return node;
    }

    function uid() {
        return 'it_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    }

    function toast(msg) {
        try {
            if (window.toastr && typeof window.toastr.info === 'function') {
                window.toastr.info(String(msg), '', { timeOut: 2200, extendedTimeOut: 1200 });
                return;
            }
        } catch (e) { /* ignore */ }
        console.log('[收纳盒]', msg);
    }

    function isMobile() {
        try {
            return window.matchMedia('(max-width: 640px), (max-height: 500px)').matches;
        } catch (e) {
            return window.innerWidth <= 640 || window.innerHeight <= 500;
        }
    }

    const SHADOW_STYLE_ATTR = 'data-fd-shadow-style';

    function safeQuery(sel) {
        if (!sel) return null;
        const s = String(sel);
        if (s.indexOf(' >>> ') === -1) {
            try { return document.querySelector(s); } catch (e) { return null; }
        }
        const parts = s.split(' >>> ');
        let root = document;
        let el = null;
        for (let i = 0; i < parts.length; i++) {
            const part = parts[i].trim();
            if (!part || !root) return null;
            try { el = root.querySelector(part); } catch (e) { return null; }
            if (!el) return null;
            if (i < parts.length - 1) {
                root = el.shadowRoot;
                if (!root) return null;
            }
        }
        return el;
    }

    function ensureAdoptStyle(node) {
        if (!node || typeof node.getRootNode !== 'function') return;
        const root = node.getRootNode();
        if (!root || root === document || root.nodeType !== 11) return;
        try {
            if (root.querySelector('style[' + SHADOW_STYLE_ATTR + ']')) return;
            const st = document.createElement('style');
            st.setAttribute(SHADOW_STYLE_ATTR, '1');
            st.textContent = '.' + ADOPT_CLASS + ' { visibility: hidden !important; pointer-events: none !important; }';
            root.appendChild(st);
        } catch (e) { /* ignore */ }
    }

    /* ============================ 设置读写 ============================ */

    function store() {
        const c = ctx();
        if (c && c.extensionSettings) {
            if (!c.extensionSettings[EXT_ID]) c.extensionSettings[EXT_ID] = {};
            return c.extensionSettings[EXT_ID];
        }
        if (window.extension_settings) {
            if (!window.extension_settings[EXT_ID]) window.extension_settings[EXT_ID] = {};
            return window.extension_settings[EXT_ID];
        }
        return null;
    }

    function loadSettings() {
        const raw = store() || {};
        const s = Object.assign({}, DEFAULTS, raw);
        s.enabled = raw.enabled !== false;
        s.items = Array.isArray(raw.items) ? raw.items.filter((i) => i && i.selector) : [];
        s.ignored = Array.isArray(raw.ignored) ? raw.ignored.slice(0, 200) : [];
        s.size = clamp(Number(s.size) || 46, 34, 64);
        s.opacity = clamp(Number(s.opacity) || 1, 0.2, 1);
        s.zIndex = clamp(Number(s.zIndex) || 12000, 1000, 999999);
        s.side = s.side === 'left' ? 'left' : 'right';
        s.tucked = !!s.tucked;
        s.hidden = !!s.hidden;
        s.peekSeconds = clamp(Number(s.peekSeconds) || 3, 1, 15);
        s.motion = raw.motion !== false;
        s.reactions = raw.reactions !== false;
        s.generationHints = raw.generationHints !== false;
        s.proactive = raw.proactive !== false;
        s.sceneGap = clamp(Number(raw.sceneGap) || 3, 1, 30);
        s.dragonPrompt = typeof raw.dragonPrompt === 'string' ? raw.dragonPrompt.slice(0, 2000) : '';
        s.dragonTalk = raw.dragonTalk !== false;
        s.talkGap = clamp(Number.isFinite(raw.talkGap) ? raw.talkGap : 3, 0, 30);
        s.dragonLines = {};
        for (const key of Object.keys(lines)) {
            const list = raw.dragonLines?.[key];
            if (Array.isArray(list)) s.dragonLines[key] = list.filter(v => typeof v === 'string' && v.trim() && Array.from(v).length <= 28).slice(0,9);
        }
        s.noticeSeconds = clamp(Number(raw.noticeSeconds) || 3, 1, 8);
        S.settings = s;
        S.items = s.items.map((d) => Object.assign({
            id: uid(),
            label: '悬浮窗',
            icon: '✦',
            kind: 'ball',
            hidden: true,
            builtin: false,
        }, d));
        for (const it of S.items) {
            if (it.selector === '#addon-console-fab') {
                it.label = '世界简报';
                if (!it.icon || it.icon === '✦' || it.icon === '打') it.icon = '🌍';
            }
            if (it.selector === '#opf-launcher') {
                if (!it.icon || it.icon === '✦' || it.icon === '始') it.icon = '📖';
            }
            if (it.selector === '#quest-helper-fab') {
                if (!it.icon || it.icon === '✦' || it.icon === '打') it.icon = '📜';
            }
            if (it.selector && it.selector.indexOf('char-info-library') >= 0) {
                if (!it.icon || it.icon === '✦' || it.icon === '打') it.icon = '👥';
            }
            if (S.apiDefs.has(it.id)) bindApiItem(it, S.apiDefs.get(it.id));
        }
    }

    function save() {
        const st = store();
        if (st) {
            st.enabled = S.settings.enabled;
            st.hidden = S.settings.hidden;
            st.side = S.settings.side;
            st.top = S.settings.top;
            st.size = S.settings.size;
            st.opacity = S.settings.opacity;
            st.tucked = S.settings.tucked;
            st.zIndex = S.settings.zIndex;
            st.autoDiscover = S.settings.autoDiscover;
            st.motion = S.settings.motion;
            st.reactions = S.settings.reactions;
            st.generationHints = S.settings.generationHints;
            st.proactive = S.settings.proactive;
            st.sceneGap = S.settings.sceneGap;
            st.dragonPrompt = S.settings.dragonPrompt;
            st.dragonTalk = S.settings.dragonTalk;
            st.dragonLines = { ...S.settings.dragonLines };
            st.talkGap = S.settings.talkGap;
            st.noticeSeconds = S.settings.noticeSeconds;
            st.peekSeconds = S.settings.peekSeconds;
            st.autoCollapse = S.settings.autoCollapse;
            st.items = S.items.map((it) => ({
                id: it.id,
                label: it.label,
                icon: it.icon,
                kind: it.kind,
                selector: it.selector,
                hostSelector: it.hostSelector || '',
                hidden: !!it.hidden,
                builtin: !!it.builtin,
            }));
            st.ignored = S.settings.ignored;
        }
        const c = ctx();
        if (c && typeof c.saveSettingsDebounced === 'function') {
            try { c.saveSettingsDebounced(); } catch (e) { /* ignore */ }
        }
    }

    /* ============================ 选择器 / 解析 ============================ */

    function localSelectorFor(node, root) {
        if (!node || node.nodeType !== 1) return '';
        const queryRoot = root || document;
        if (node.id) {
            const sel = '#' + cssEscape(node.id);
            try { if (queryRoot.querySelectorAll(sel).length === 1) return sel; } catch (e) { /* ignore */ }
        }
        const parts = [];
        let cur = node;
        let depth = 0;
        while (cur && cur.nodeType === 1 && cur !== document.documentElement && depth < 8) {
            if (cur.id) {
                const idSel = '#' + cssEscape(cur.id);
                try {
                    if (queryRoot.querySelectorAll(idSel).length === 1) { parts.unshift(idSel); break; }
                } catch (e) { /* ignore */ }
            }
            let part = cur.tagName.toLowerCase();
            if (cur !== document.body) {
                const parent = cur.parentElement;
                const siblingParent = parent || (queryRoot && queryRoot.nodeType === 11 ? queryRoot : null);
                const cls = Array.prototype.filter.call(cur.classList || [], (c) => c && c.indexOf('fd-') !== 0);
                let usedCls = [];
                let uniqueInParent = false;
                if (siblingParent && siblingParent.children) {
                    const same = Array.prototype.filter.call(siblingParent.children, (c) => c.tagName === cur.tagName);
                    if (same.length <= 1) {
                        uniqueInParent = true;
                        usedCls = cls.slice(0, 1);
                    } else {
                        for (const c of cls) {
                            const testSel = part + '.' + cssEscape(c);
                            const matches = same.filter((s) => { try { return s.matches(testSel); } catch (e) { return false; } });
                            if (matches.length === 1) {
                                usedCls = [c];
                                uniqueInParent = true;
                                break;
                            }
                        }
                        if (!uniqueInParent && cls.length >= 2) {
                            const pair = cls.slice(0, 2);
                            const testSel = part + '.' + pair.map(cssEscape).join('.');
                            const matches = same.filter((s) => { try { return s.matches(testSel); } catch (e) { return false; } });
                            if (matches.length === 1) {
                                usedCls = pair;
                                uniqueInParent = true;
                            }
                        }
                        if (!uniqueInParent) {
                            usedCls = cls.slice(0, 2);
                            part += ':nth-of-type(' + (same.indexOf(cur) + 1) + ')';
                        }
                    }
                } else {
                    usedCls = cls.slice(0, 1);
                }
                if (usedCls.length) part += '.' + usedCls.map(cssEscape).join('.');
                parts.unshift(part);
                if (depth >= 1 && usedCls.length) {
                    try {
                        const cand = parts.join(' > ');
                        const all = queryRoot.querySelectorAll(cand);
                        if (all.length === 1 && all[0] === node) break;
                    } catch (e) { /* ignore */ }
                }
                cur = parent;
            } else {
                parts.unshift(part);
                break;
            }
            depth++;
        }
        return parts.join(' > ');
    }

    function selectorFor(node) {
        if (!node || node.nodeType !== 1) return '';
        const rn = typeof node.getRootNode === 'function' ? node.getRootNode() : document;
        if (rn && rn !== document && rn.nodeType === 11 && rn.host) {
            const hostSel = selectorFor(rn.host);
            const innerSel = localSelectorFor(node, rn);
            if (!hostSel || !innerSel) return '';
            return hostSel + ' >>> ' + innerSel;
        }
        return localSelectorFor(node, document);
    }

    function maybeMigrateShadowItem(it, node) {
        if (!it || !node || !node.shadowRoot) return node;
        if (it.selector && it.selector.indexOf(' >>> ') !== -1) return node;
        const hr = node.getBoundingClientRect();
        if (hr.width > 0 && hr.height > 0) {
            const clickable = 'button, a, [role="button"], [onclick], input[type="button"], input[type="submit"]';
            try { if (node.matches(clickable)) return node; } catch (e) { /* ignore */ }
        }
        const inner = pickTarget(node);
        if (!inner || inner === node) return node;
        const innerSel = selectorFor(inner);
        if (!innerSel || innerSel === it.selector) return node;
        node.classList.remove(ADOPT_CLASS);
        node.removeAttribute('data-fd-item');
        it.selector = innerSel;
        const preset = presetFor(inner) || presetFor(node);
        if (preset) {
            if (!it.label || it.label === '悬浮窗' || it.label.indexOf('asteria-plan') === 0) it.label = preset.label;
            if (!it.icon || it.icon === '✦') it.icon = preset.icon;
        }
        save();
        renderPanel();
        return inner;
    }

    function resolveTarget(it) {
        const ball = safeQuery(it.selector);
        if (ball) return maybeMigrateShadowItem(it, ball);
        if (it.hostSelector) {
            const host = safeQuery(it.hostSelector);
            if (host) return pickTarget(host) || host;
        }
        return null;
    }

    function pickTarget(host) {
        if (!host) return null;
        const clickable = 'button, a, [role="button"], [onclick], input[type="button"], input[type="submit"]';
        try { if (host.matches(clickable)) return host; } catch (e) { /* ignore */ }
        try {
            const anc = host.closest(clickable);
            if (anc) return anc;
        } catch (e) { /* ignore */ }
        const hr = host.getBoundingClientRect();
        const area = Math.max(1, hr.width * hr.height);
        let best = null;
        let bestArea = 0;
        let list = [];
        try { list = host.querySelectorAll(clickable); } catch (e) { list = []; }
        for (const n of list) {
            const r = n.getBoundingClientRect();
            const a = r.width * r.height;
            if (a < area * 0.45) continue;
            if (a > bestArea) { best = n; bestArea = a; }
        }
        if (!best && host.shadowRoot) {
            try {
                const sList = host.shadowRoot.querySelectorAll(clickable);
                for (const n of sList) {
                    const cs = getComputedStyle(n);
                    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
                    const r = n.getBoundingClientRect();
                    if (r.width < 18 || r.height < 18 || r.width > 150 || r.height > 150) continue;
                    const a = r.width * r.height;
                    if (a > bestArea) { best = n; bestArea = a; }
                }
            } catch (e) { /* ignore */ }
        }
        return best || host;
    }

    function describe(node, fallback) {
        const pick = (n) => {
            if (!n) return '';
            const raw = n.getAttribute('aria-label')
                || n.getAttribute('title')
                || n.getAttribute('data-title')
                || (n.textContent || '').replace(/\s+/g, ' ').trim()
                || n.id
                || '';
            return String(raw).replace(/\s+/g, ' ').trim();
        };
        let label = pick(node);
        if ((!label || label.length > 16) && fallback) {
            const alt = pick(fallback);
            if (alt && (alt.length <= 16 || !label)) label = alt;
        }
        if (!label) label = '悬浮窗';
        return label.length > 12 ? label.slice(0, 12) + '…' : label;
    }

    const PRESETS = [
        { test: (n) => (n.id || '').indexOf('addon-console') >= 0, label: '世界简报', icon: '🌍' },
        { test: (n) => (n.id || '').indexOf('st-chatu8-fab') === 0, label: '绘图球', icon: '🎨' },
        { test: (n) => n.id === 'vertex-paygo-floating' || (n.classList && n.classList.contains('vertex-paygo-floating-ball')), label: '计价模式', icon: '💰' },
        { test: (n) => (n.id || '').indexOf('vertex-paygo-floating') === 0, label: '计价模式', icon: '💰' },
        { test: (n) => (n.id || '').toLowerCase().indexOf('quick-launcher') >= 0, label: '小白启动器', icon: '🧩' },
        { test: (n) => (n.id || '').indexOf('opf-launcher') >= 0, label: '始弦的魔法大典', icon: '📖' },
        { test: (n) => (n.id || '').indexOf('quest-helper-fab') >= 0, label: '冒险手记', icon: '📜' },
        { test: (n) => (n.classList && n.classList.contains('char-info-library-floating-button')) || (n.id || '').indexOf('char-info-library') >= 0, label: '角色列表', icon: '👥' },
        { test: (n) => (n.id || '').indexOf('asteria-planetarium-launcher') >= 0 || (n.id || '').indexOf('asteria-planetarium-host') >= 0, label: '星穹天象仪', icon: '🪐' },
    ];

    function presetFor(node) {
        let cur = node;
        let depth = 0;
        while (cur && cur.nodeType === 1 && depth < 4) {
            for (const p of PRESETS) {
                try { if (p.test(cur)) return p; } catch (e) { /* ignore */ }
            }
            if (cur.parentElement) {
                cur = cur.parentElement;
            } else {
                const rn = typeof cur.getRootNode === 'function' ? cur.getRootNode() : null;
                cur = (rn && rn.nodeType === 11 && rn.host) ? rn.host : null;
            }
            depth++;
        }
        return null;
    }

    /* ============================ 收纳 / 释放 ============================ */

    function applyHide(it) {
        if (!it.hidden) return;
        const node = resolveTarget(it);
        if (!node || node.closest?.("#fd-root, #fd-panel, #fd-qr")) return;
        ensureAdoptStyle(node);
        node.classList.add(ADOPT_CLASS);
        node.setAttribute('data-fd-item', it.id);
    }

    function releaseHide(it) {
        const node = resolveTarget(it);
        if (!node) return;
        node.classList.remove(ADOPT_CLASS);
        node.removeAttribute('data-fd-item');
    }

    function applyAll() {
        for (const it of S.items) applyHide(it);
        updateBadge();
    }

    function releaseAll() {
        for (const it of S.items) releaseHide(it);
        const all = document.querySelectorAll('.' + ADOPT_CLASS);
        for (const n of all) {
            n.classList.remove(ADOPT_CLASS);
            n.removeAttribute('data-fd-item');
        }
        if (document.body) {
            for (const c of document.body.children) {
                if (c.shadowRoot) {
                    for (const n of c.shadowRoot.querySelectorAll('.' + ADOPT_CLASS)) {
                        n.classList.remove(ADOPT_CLASS);
                        n.removeAttribute('data-fd-item');
                    }
                }
            }
        }
    }

    function simulateClick(node) {
        if (!node) return false;
        try {
            if (node.id === 'addon-console-fab' && window.__addonConsoleHost && typeof window.__addonConsoleHost.toggle === 'function') {
                window.__addonConsoleHost.toggle();
                return true;
            }
        } catch (e) { /* ignore */ }
        try {
            const r = node.getBoundingClientRect();
            const cx = r.left > 0 ? (r.left + r.width / 2) : 100;
            const cy = r.top > 0 ? (r.top + r.height / 2) : 100;
            const baseTouch = { bubbles: true, cancelable: true, composed: true, clientX: cx, clientY: cy, pointerId: 1, pointerType: 'touch' };
            node.dispatchEvent(new PointerEvent('pointerdown', baseTouch));
            node.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, baseTouch, { buttons: 0 })));
        } catch (e) { /* ignore */ }
        try {
            if (typeof node.click === 'function') {
                node.click();
                return true;
            }
        } catch (e) { /* ignore */ }
        try {
            const base = { bubbles: true, cancelable: true, composed: true, button: 0, buttons: 1, pointerId: 1, isPrimary: true, pointerType: 'mouse' };
            node.dispatchEvent(new PointerEvent('pointerdown', base));
            node.dispatchEvent(new MouseEvent('mousedown', base));
            node.dispatchEvent(new PointerEvent('pointerup', Object.assign({}, base, { buttons: 0 })));
            node.dispatchEvent(new MouseEvent('mouseup', Object.assign({}, base, { buttons: 0 })));
            node.dispatchEvent(new MouseEvent('click', Object.assign({}, base, { buttons: 0 })));
            return true;
        } catch (e) {
            console.warn('[收纳盒] 唤醒失败', e);
            return false;
        }
    }

    function activateItem(it) {
        if (it.kind === 'panel') {
            it.hidden = !it.hidden;
            if (it.hidden) applyHide(it); else releaseHide(it);
            save();
            pulseItem(it.id);
            if (it.hidden === false && S.settings.autoCollapse) setTimeout(closePanel, 160);
            return;
        }
        if (typeof it.open === 'function') {
            try { it.open(); } catch (e) { console.warn(e); }
        } else {
            const node = resolveTarget(it);
            if (!node) {
                toast('「' + it.label + '」已经不在页面上了');
                rescan(true);
                return;
            }
            simulateClick(node);
        }
        pulseItem(it.id);
        if (S.settings.autoCollapse) setTimeout(closePanel, 180);
    }

    function pulseItem(id) {
        const btn = S.els.viewList && S.els.viewList.querySelector('[data-id="' + cssEscape(id) + '"]');
        if (!btn) return;
        btn.classList.remove('is-pulse');
        void btn.offsetWidth;
        btn.classList.add('is-pulse');
        setTimeout(() => btn.classList.remove('is-pulse'), 700);
    }

    function adopt(node, opts) {
        opts = opts || {};
        if (!node || node.nodeType !== 1) return null;
        if (isExcluded(node)) return null;
        const origin = node;
        node = pickTarget(node) || node;
        const preset = presetFor(node) || presetFor(origin);
        const rect = node.getBoundingClientRect();
        if (rect.width * rect.height > window.innerWidth * window.innerHeight * 0.6) {
            toast('这个范围太大了，选个小一点的悬浮窗吧');
            return null;
        }
        const selector = selectorFor(node);
        if (!selector) return null;
        if (S.items.some((i) => i.selector === selector)) {
            toast('已经在盒子里了');
            return null;
        }
        const small = rect.width <= 150 && rect.height <= 150;
        const it = {
            id: uid(),
            label: opts.label || (preset && preset.label) || describe(node, origin),
            icon: opts.icon || (preset && preset.icon) || '✦',
            kind: opts.kind || (small ? 'ball' : 'panel'),
            selector,
            hostSelector: opts.hostSelector || '',
            hidden: true,
            builtin: !!opts.builtin,
        };
        S.items.push(it);
        S.discovered = S.discovered.filter((d) => d.el !== node && d.el !== origin);
        applyHide(it);
        save();
        renderPanel();
        updateBadge();
        toast('已收纳：' + it.label);
        return it;
    }

    function removeItem(it) {
        releaseHide(it);
        S.items = S.items.filter((i) => i !== it);
        save();
        renderPanel();
        updateBadge();
    }

    function ignoreItem(it) {
        releaseHide(it);
        if (it.selector && S.settings.ignored.indexOf(it.selector) === -1) {
            S.settings.ignored.push(it.selector);
            if (S.settings.ignored.length > 200) S.settings.ignored.shift();
        }
        removeItem(it);
    }

    /* ============================ 自动发现 ============================ */

    const EXCLUDE_SEL = [
        '#fd-root', '#fd-panel', '#fd-qr', '#chat', '#send_form', '#form_sheld', '#top-bar', '#top-settings-holder',
        '#character_popup', '#dialogue_popup', '#right-nav-panel', '#left-nav-panel',
        '#user-settings-block', '#extensions_settings', '#extensions_settings2',
        '#world_popup', '#options', '.drawer-content', '.mes', '.toast', '.toast-container',
    ].join(',');

    function isExcluded(node) {
        let cur = node;
        while (cur && cur.nodeType === 1) {
            try {
                if (cur.closest(EXCLUDE_SEL)) return true;
                if (cur.closest('#fd-root, #fd-panel, #fd-qr')) return true;
            } catch (e) { /* ignore */ }
            const rn = typeof cur.getRootNode === 'function' ? cur.getRootNode() : null;
            cur = (rn && rn.nodeType === 11 && rn.host) ? rn.host : null;
        }
        return false;
    }

    function isFloating(node) {
        if (!node || !node.isConnected) return false;
        if (node.closest('#fd-root, #fd-panel, #fd-qr')) return false;
        let cs;
        try { cs = getComputedStyle(node); } catch (e) { return false; }
        if (!cs) return false;
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        if (parseFloat(cs.opacity || '1') < 0.05) return false;
        const pos = cs.position;
        if (pos !== 'fixed') {
            if (!(pos === 'absolute' && node.closest('#movingDivs'))) return false;
        }
        const r = node.getBoundingClientRect();
        if (r.width < 18 || r.height < 18) return false;
        if (r.width > 150 || r.height > 150) return false;
        if (r.bottom <= 4 || r.right <= 4) return false;
        if (r.top >= window.innerHeight - 4 || r.left >= window.innerWidth - 4) return false;
        const z = parseInt(cs.zIndex, 10);
        if (Number.isFinite(z) && z < 10) return false;
        return true;
    }

    function walk(root, depth, out, seen) {
        if (!root || root.nodeType !== 1 || depth > 4) return;
        if (seen.has(root)) return;
        seen.add(root);
        if (isExcluded(root)) return;
        if (root.classList && root.classList.contains(ADOPT_CLASS)) return;
        if (isFloating(root)) { out.push(root); return; }
        if (root.shadowRoot) {
            const skids = root.shadowRoot.children;
            if (skids && skids.length && skids.length <= 60) {
                for (let i = 0; i < skids.length; i++) walk(skids[i], depth + 1, out, seen);
            }
        }
        const kids = root.children;
        if (!kids || kids.length === 0) return;
        if (kids.length > 60) return;
        for (let i = 0; i < kids.length; i++) walk(kids[i], depth + 1, out, seen);
    }

    function collectRoots() {
        const roots = [];
        const body = document.body;
        if (!body) return roots;
        for (const c of body.children) {
            if (!c || c.nodeType !== 1) continue;
            const tag = c.tagName;
            if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'NOSCRIPT') continue;
            roots.push(c);
        }
        const moving = document.getElementById('movingDivs');
        if (moving) for (const c of moving.children) roots.push(c);
        return roots;
    }

    function scanDeep(force) {
        if (!hasDock) return;
        if (!S.ready || !S.settings || !S.settings.enabled) return;
        if (!S.settings.autoDiscover && !force) return;
        const now = Date.now();
        if (!force && now - S.lastDeepScan < 700) return;
        S.lastDeepScan = now;
        const started = performance.now();
        try { performScan(); }
        finally { window.__weuorStats?.record('收纳盒深度扫描', started); }
    }

    function performScan(roots = null) {

        const found = [];
        const seen = new Set();
        for (const r of roots || collectRoots()) {
            if (r.isConnected) walk(r, 0, found, seen);
        }

        const adoptedSelectors = new Set(S.items.map((i) => i.selector));
        const ignored = new Set(S.settings.ignored);
        // Keep unaffected candidates, including targets inside shadow roots.
        const list = roots ? S.discovered.filter(d =>
            d.el.isConnected && d.host.isConnected && !roots.has(d.branch) && !roots.has(branchOf(d.host))
        ) : [];
        const targets = new Set(list.map(d => d.el));
        for (const host of found) {
            if (list.length >= 12) break;
            const node = pickTarget(host) || host;
            if (targets.has(node)) continue;
            const sel = selectorFor(node);
            if (!sel || adoptedSelectors.has(sel) || ignored.has(sel)) continue;
            if (S.items.some((i) => { const t = safeQuery(i.selector); return t && (t === node || t.contains(node)); })) continue;
            if (list.some((d) => d.el.contains(node) || node.contains(d.el))) continue;
            const preset = presetFor(host) || presetFor(node);
            targets.add(node);
            list.push({
                el: node,
                host,
                branch: branchOf(host),
                selector: sel,
                label: (preset && preset.label) || describe(node, host),
                icon: (preset && preset.icon) || '✦',
            });
            if (list.length >= 12) break;
        }
        const changed = list.length !== S.discovered.length || list.some((d, i) => {
            const old = S.discovered[i];
            return old.el !== d.el || old.label !== d.label || old.selector !== d.selector || old.icon !== d.icon;
        });
        S.discovered = list;
        updateBadge();
        if (changed && S.els?.management) refreshEmbedded();
        if (changed && S.view === 'settings' && S.els.panel && S.els.panel.classList.contains('is-open')) {
            renderPanel();
        }
    }

    // Match the scan boundaries used by collectRoots, even in a shadow tree.
    function branchOf(node) {
        while (node) {
            const parent = node.parentElement || node.getRootNode?.().host;
            if (!parent || parent === document.body || parent.id === 'movingDivs') return node;
            node = parent;
        }
    }

    const dirtyBranches = new Set();
    let needsFullScan = false;
    function scheduleScan(full = true) {
        if (!hasDock) return;
        if (full) needsFullScan = true;
        if (S.scanTimer) return;
        const delay = Math.max(400, 710 - (Date.now() - S.lastDeepScan));
        S.scanTimer = setTimeout(() => {
            S.scanTimer = null;
            const roots = new Set(dirtyBranches);
            dirtyBranches.clear();
            const full = needsFullScan;
            needsFullScan = false;
            if (document.hidden) return;
            tick();
            if (!S.ready || !S.settings.enabled || !S.settings.autoDiscover) return;
            if (full) return scanDeep(true);
            const started = performance.now();
            try { performScan(roots); }
            finally { window.__weuorStats?.record('收纳盒增量扫描', started); }
        }, delay);
    }

    function startObserver() {
        if (S.observer) return;
        const onChanges = records => {
            if (document.hidden || !S.settings.enabled) return;
            let changed = false;
            for (const { target, addedNodes, removedNodes } of records) {
                if (target.closest('#qr--bar, #extensionsMenu, #bl-panel') || isExcluded(target)) continue;
                const boundary = target === document.body || target.id === 'movingDivs';
                for (const nodes of [addedNodes, removedNodes]) {
                    for (const node of nodes) {
                        if (node.nodeType !== 1 || node.matches('script, style, link, noscript, #qr--bar, #extensionsMenu, #bl-panel, .bl-break') || isExcluded(node)) continue;
                        changed = true;
                        if (S.settings.autoDiscover) {
                            if (node.id === 'movingDivs' || dirtyBranches.size >= 32) needsFullScan = true;
                            else if (!needsFullScan) dirtyBranches.add(boundary ? node : branchOf(target));
                        }
                    }
                }
            }
            if (changed) scheduleScan(false);
        };
        if (window.__weuorWatchButtons) S.observer = window.__weuorWatchButtons(onChanges);
        else {
            S.observer = new MutationObserver(onChanges);
            S.observer.observe(document.body, { childList: true, subtree: true });
        }
    }

    function tick() {
        if (!S.ready || !S.settings || !S.settings.enabled) return;
        for (const it of S.items) {
            if (!it.hidden) continue;
            const node = resolveTarget(it);
            if (node && !node.classList.contains(ADOPT_CLASS)) {
                ensureAdoptStyle(node);
                node.classList.add(ADOPT_CLASS);
                node.setAttribute('data-fd-item', it.id);
            }
        }
    }

    /* ============================ 界面 ============================ */

    function buildUI() {
        if (document.getElementById('fd-root')) { S.els.root = document.getElementById('fd-root'); return; }

        const root = el('div', { id: 'fd-root', class: 'fd-root', 'data-state': 'idle', 'data-side': S.settings.side });
        root.style.zIndex = String(S.settings.zIndex);

        const ball = el('button', {
            id: 'fd-ball',
            class: 'fd-ball',
            type: 'button',
            title: '小龙娘',
            'aria-label': '小龙娘 · 探头或收回',
        });
        const peek = el('span', { class: 'fd-peek', 'aria-hidden': 'true' });
        const dragon = el('img', { class: 'fd-dragon', alt: '', draggable: 'false' });
        dragon.onerror = () => { peek.textContent = '🐲'; };
        if (hasDragon) dragon.src = window.__weuorDockArt || dockArt;
        const face = el('span', { class: 'fd-face' });
        // Closed eyelids in dragon.webp coordinates; mirror with the portrait.
        face.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="fd-lids" viewBox="0 0 360 1080" aria-hidden="true">
<defs>
<clipPath id="fd-lid-near-cut"><path d="M153 275 L160 266 L165 259 L166 261 L173 255 L178 258 L176 254 L184 251 L193 256 L190 252 L200 257 L197 251 Q205 260 216 264 L217 290 L177 292 L169 287 L160 279Z"/></clipPath>
<clipPath id="fd-lid-far-cut"><path d="M239 248 L245 240 L242 248 L249 232 L258 225 L261 229 L263 224 L270 221 L271 225 L274 223 L279 225 L284 221 L282 226 Q287 227 295 223 L289 232 Q287 239 289 248 L281 262 L245 269Z"/></clipPath>
<linearGradient id="fd-lid-near" x1="0%" y1="60%" x2="100%" y2="48%">
<stop stop-color="#ce9999"/><stop offset=".28" stop-color="#f2caca"/><stop offset=".75" stop-color="#f8dfdd"/><stop offset="1" stop-color="#fae7e6"/>
</linearGradient>
<linearGradient id="fd-lid-far" gradientUnits="userSpaceOnUse" x1="241" y1="0" x2="296" y2="0">
<stop stop-color="#f9e3e2"/><stop offset=".57" stop-color="#f5d1cf"/><stop offset=".76" stop-color="#ebc0bd"/><stop offset=".83" stop-color="#dcaaa8"/><stop offset=".875" stop-color="#684d54"/><stop offset="1" stop-color="#382f38"/>
</linearGradient>
<filter id="fd-lid-soft" x="-30%" y="-50%" width="160%" height="200%">
<feGaussianBlur stdDeviation="1.45"/>
</filter>
</defs>
<g clip-path="url(#fd-lid-near-cut)">
<path fill="url(#fd-lid-near)" filter="url(#fd-lid-soft)" d="M153 275 Q171 248 205 256 L214 267 Q210 284 179 290 Q162 286 153 275Z"/>
<path fill="#ad797b" opacity=".28" d="M164 271 Q182 257 204 263 Q183 259 164 271"/>
<path fill="#482634" d="M151 274 C164 279 189 278 207 267 Q194 279 174 280 Q163 280 158 277Z"/>
</g>
<g class="fd-far-lid" clip-path="url(#fd-lid-far-cut)">
<path fill="url(#fd-lid-far)" filter="url(#fd-lid-soft)" d="M241 247 Q250 223 286 223 L296 222 Q288 262 258 264 L246 260Z"/>
<path fill="#ad797b" opacity=".31" d="M246 243Q259 229 281 231Q260 231 246 243"/>
<path fill="#482634" d="M246 249 Q270 250 292 228 C282 245 262 255 246 249 M280 239l10-5 -6 6 5-1 -11 5 5-1 -12 3Z"/>
</g></svg>`;
        face.insertAdjacentHTML('beforeend', `<svg class="fd-expression" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 1080" aria-hidden="true">
<defs>
<radialGradient id="fd-blush"><stop stop-color="#ec6579" stop-opacity=".67"/><stop offset="1" stop-color="#ea6783" stop-opacity="0"/></radialGradient>
</defs>
<g class="fd-cheeks" transform="rotate(-16 231 272)">
<ellipse fill="url(#fd-blush)" cx="184" cy="282" rx="28" ry="14"/>
<ellipse fill="url(#fd-blush)" cx="278" cy="282" rx="24" ry="14"/>
<path stroke="#bd586c" stroke-width="2" opacity=".7" d="M177 285l4-7m3 7 4-7m3 7 4-7m74 7 4-7m3 7 4-7m3 7 4-7"/>
</g>
<g transform="rotate(-16 241 291)" stroke-linecap="round">
<ellipse cx="241" cy="291" rx="11" ry="6" fill="#fbe7e6"/>
<path class="fd-upturn" d="M234 291q7 5 14-1" fill="none" stroke="#91495a" stroke-width="2.5"/>
<path class="fd-angry" d="M230 294q5-9 11-4 6-5 11 4" fill="none" stroke="#733344" stroke-width="3"/>
<ellipse class="fd-surprise" cx="241" cy="292" rx="6" ry="8" fill="#8a4055" stroke="#6c3244" stroke-width="2"/>
</g>
<g class="fd-angry" stroke-linecap="round">
<path d="M165 246Q189 243 207 253M245 240Q258 220 279 215" fill="none" stroke="#492636" stroke-width="5"/>
<path d="M95 151q13 0 13-13m10 0q0 13 13 13m0 10q-13 0-13 13m-10 0q0-13-13-13" fill="none" stroke="#fa9c9c" stroke-width="7"/>
</g>
<g class="fd-surprise" fill="#ffe6ae" stroke="#6c3847" stroke-width="3" transform="rotate(-16 63 200)">
<path d="M53 168Q63 159 73 168L67 206H59Z"/><circle cx="63" cy="219" r="7"/>
</g>
</svg>
`);
        face.prepend(dragon);
        peek.append(face);
        ball.append(peek);

        const panel = el('div', { id: 'fd-panel', class: 'fd-panel', role: 'dialog', 'aria-label': '收纳盒' });
        const viewList = el('div', { class: 'fd-view fd-view-list', id: 'fd-view-list' });
        const viewSettings = el('div', { class: 'fd-view fd-view-settings', id: 'fd-view-settings', hidden: true });
        panel.append(viewList, viewSettings);

        const notice = el('span', { class: 'fd-notice', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
        S.els.notice = notice;
        const lift = el('img', {class:'fd-lift', alt:'', draggable:'false', 'aria-hidden':'true'});
        const kickCanvas = el('canvas', {class:'fd-lift fd-kick', 'aria-hidden':'true'});
        kickCanvas.width=740; kickCanvas.height=900;
        lift.onload = () => root.classList.add('lift-ready');
        lift.onerror = () => root.classList.remove('lift-ready');
        const edgeTail = el('img', {class:'fd-edge-tail', alt:'', draggable:'false', 'aria-hidden':'true'});
        const atlas = new Image();
        atlas.onload = () => {
            const tailCrop = [1106, 274, 249, 526];
            const tailCanvas = document.createElement('canvas');
            tailCanvas.width=249; tailCanvas.height=526;
            tailCanvas.getContext('2d').drawImage(atlas,...tailCrop,0,0,249,526);
            edgeTail.src=tailCanvas.toDataURL('image/png');
            function compose(mirror) {
                // The tail is fixed behind the character, never mirrored.
                const c=document.createElement('canvas'); c.width=740; c.height=900;
                const p=c.getContext('2d');
                p.drawImage(atlas,...tailCrop,425,240,216,450);
                p.save();
                if (mirror) { p.translate(570,0); p.scale(-1,1); }
                else p.translate(10,0);
                // Keep the same upper-body scale and compress the skirt only.
                p.drawImage(atlas,250,0,560,460,0,0,560,460);
                p.drawImage(atlas,250,460,560,564,0,460,560,440);
                p.restore();
                return c;
            }
            const right=compose(false),left=compose(true);
            S.els.liftArts = {right:right.toDataURL('image/png'),left:left.toDataURL('image/png')};
            // Build the foot masks on first drag, not during startup.
            S.els.kickSources={right,left};
            S.els.kickRigs={};
            lift.src=S.els.liftArts[S.settings.side] || S.els.liftArts.right;
        };
        atlas.onerror = () => root.classList.remove('lift-ready');
        if (hasDragon) atlas.src = window.__weuorDockLiftArt || dockLiftArt;
        const track = el('span', {class:'fd-tail-track','aria-hidden':'true'});
        track.append(edgeTail);
        root.append(track, ball, lift, kickCanvas, notice);
        if (hasDock) document.body.append(panel);
        S.els.lift = lift;
        S.els.kickCanvas=kickCanvas;
        if (hasDragon) document.body.append(root);

        S.els.root = root;
        S.els.ball = ball;
        S.els.panel = panel;
        S.els.viewList = viewList;
        S.els.viewSettings = viewSettings;
        S.els.badge = ball.querySelector('.fd-ball-badge');

        if (hasDragon) bindDrag();
        applyRootPos();
        applyOpacity();
        applyTucked();
        updateBadge();
        renderPanel();
        applyHidden();
    }

    function applyHidden() {
        if (S.settings.hidden) { clearGeneration(); stopKick(); }
        if (!S.els.ball) return;
        S.els.ball.style.display = S.settings.hidden ? 'none' : '';
        S.els.root.dataset.artHidden = String(!!S.settings.hidden);
        resetMood();
    }

    let moodTimer, lastCheek = -Infinity;
    function resetMood() {
        clearTimeout(moodTimer);
        const root = S.els.root;
        if (!root) return;
        root.dataset.mood = '';
        if (S.settings.tucked) lastCheek = -Infinity;
    }

    function bodyZone(x, y, tail) {
        if (tail) return 'tail';
        if (y < .32) return '';
        if (y >= .62) return 'skirt';
        return y < .46 ? 'chest' : 'waist';
    }

    function reactAt(x, y, zone) {
        const now = performance.now();
        const cheek = !zone && y >= .215;
        const mood = zone ? ({chest:'smile', waist:'shy', tail:'surprise', skirt:'smile'})[zone] : cheek ? (now - lastCheek < 2400 ? 'angry' : 'shy')
            : y < .15 && (x < .38 || x > .65) ? 'surprise' : 'smile';
        lastCheek = cheek ? now : -Infinity;
        clearTimeout(moodTimer);
        S.els.root.classList.remove('fd-blink');
        S.els.root.dataset.mood = mood;
        if (S.settings.dragonTalk) speak(zone || mood);
        moodTimer = setTimeout(resetMood, 1600);
    }

    function viewportBounds() {
        const v = window.visualViewport;
        const x = v?.offsetLeft || 0, y = v?.offsetTop || 0;
        return { x, y, right: x + (v?.width || window.innerWidth || 360),
            bottom: y + (v?.height || window.innerHeight || 640) };
    }

    function applyRootPos() {
        if (!S.els.root) return;
        const size = S.settings.size;
        S.els.root.style.setProperty('--fd-size', size + 'px');
        S.els.root.dataset.side = S.settings.side;
        S.els.root.dataset.motion = S.settings.motion ? 'on' : 'off';
        const { x, y, right, bottom } = viewportBounds();
        const top = S.settings.top ?? Math.round(window.innerHeight * 0.62);
        S.els.root.style.top = clamp(top, y + 8, Math.max(y + 8, bottom - 3 * size - 8)) + 'px';
        S.els.root.style.left = (S.settings.side === 'right' ? Math.max(x, right - size) : x) + 'px';
        if (S.els.panel && S.els.panel.classList.contains('is-open')) positionPanel();
    }

    function applyOpacity() {
        if (!S.els.root) return;
        S.els.root.style.setProperty('--fd-opacity', String(clamp(S.settings.opacity, 0.2, 1)));
    }

    
    let idleTimer = null;
    function clearIdleTimer() {
        if (idleTimer) {
            clearTimeout(idleTimer);
            idleTimer = null;
        }
    }
    function resetIdleTimer(ms = S.settings.peekSeconds * 1000) {
        clearIdleTimer();
        if (S.settings.tucked) return;
        if (S.els.root?.classList.contains('is-dragging')) return;
        idleTimer = setTimeout(() => {
            if (pendingVoice || S.els.root.dataset.notice === 'touch') {
                resetIdleTimer(350);
            } else if (!S.settings.tucked) {
                tuck();
            }
        }, ms);
    }

    function applyTucked() {
        if (!S.els.root) return;
        resetMood();
        if (S.els.tuckBtn) S.els.tuckBtn.textContent = S.settings.tucked ? '从侧边取出' : '贴边隐藏';
        S.els.root.classList.toggle('is-tucked', !!S.settings.tucked);
        S.els.root.dataset.state = S.settings.tucked ? 'tucked' : 'idle';
    }

    function tuck() {
        S.els.root.classList.remove('fd-blink');
        S.settings.tucked = true;
        applyTucked();

        save();

    }

    function untuck() {
        S.settings.tucked = false;
        applyTucked();
        save();

        resetIdleTimer();
    }

    function updateBadge() {} // Keep legacy API hooks silent.

    function installShortcut() {
        const button = S.els.shortcut = el('button', {
            id:'fd-qr', type:'button', class:'qr--button menu_button interactable',
            'aria-controls':'fd-panel', 'aria-expanded':'false', title:'收纳盒'
        }, '收纳盒');
        button.addEventListener('click', e => {
            e.preventDefault();
            e.stopPropagation();
            togglePanel();
        });
        function mount() {
            const bar = document.getElementById('qr--bar');
            const host = bar?.querySelector('.qr--buttons') || bar;
            if (host && !host.contains(button)) host.append(button);
            if (S.els.panel.classList.contains('is-open')) positionPanel();
        }
        mount();
        new MutationObserver(records => {
            if (!button.isConnected || records.some(r => r.target.id === 'qr--bar')) {
                if (document.getElementById('qr--bar')) mount();
            }
        }).observe(document.body, {childList:true, subtree:true});
    }

    /* ---------- 面板开合 ---------- */

    function openPanel() {
        if (!hasDock) return;
        if (!S.els.panel) return;

        S.view = 'list';
        const p = S.els.panel;
        renderPanel();
        p.classList.add('is-open');
        p.setAttribute('aria-hidden', 'false');
        S.els.shortcut?.setAttribute('aria-expanded', 'true');
        positionPanel();
    }

    function closePanel() {
        if (!S.els.panel) return;
        S.view = 'list';
        S.els.panel.classList.remove('is-open');
        S.els.panel.setAttribute('aria-hidden', 'true');
        S.els.shortcut?.setAttribute('aria-expanded', 'false');
        if (S.picking) setPicking(false);
    }

    function togglePanel() {
        if (!S.els.panel) return;
        if (S.els.panel.classList.contains('is-open')) closePanel(); else openPanel();
    }

    function positionPanel() {
        const p = S.els.panel;
        const {x,y,right,bottom} = viewportBounds();
        const b = S.els.shortcut?.getBoundingClientRect();
        const anchor = b?.width && b.bottom > y && b.top < bottom;
        const width = Math.min(S.view === 'settings' ? 300 : 62, right-x-16);
        const center = anchor ? b.left+b.width/2 : (x+right)/2;
        const above = anchor ? b.top-y-16 : bottom-y-16;
        const below = anchor ? bottom-b.bottom-16 : 0;
        const up = above >= below;
        p.style.width = width+'px';
        p.style.left = clamp(center-width/2,x+8,right-width-8)+'px';
        p.style.maxHeight = Math.min(560,Math.max(above,below))+'px';
        p.style.top = (up ? (anchor ? b.top : bottom)-8-p.offsetHeight : b.bottom+8)+'px';
        p.style.transformOrigin = up ? 'bottom center' : 'top center';
    }


    function setView(v) {
        S.view = v === 'settings' ? 'settings' : 'list';
        renderPanel();
        if (S.els.panel && S.els.panel.classList.contains('is-open')) positionPanel();
    }

    function renderPanel() {
        if (!S.els.viewList || !S.els.viewSettings) return;
        const isSettings = S.view === 'settings';
        S.els.viewList.hidden = isSettings;
        S.els.viewSettings.hidden = !isSettings;
        if (isSettings) renderSettings();
        else { renderDock(); refreshEmbedded(); }
        updateBadge();
    }

    /* ---------- 主列表：竖向的「小抽屉」 ---------- */

    function iconOf(it) {
        if (it.icon && it.icon !== '✦') return it.icon;
        const s = (it.label || '').trim();
        return s ? s.slice(0, 1) : '✦';
    }

    function renderDock() {
        const box = S.els.viewList;
        box.textContent = '';

        if (!S.items.length) {
            box.append(el('div', { class: 'fd-dock-empty', title: '还没有收纳任何悬浮球' }, '空'));
        }

        for (const it of S.items) {
            const btn = el('button', {
                class: 'fd-dock-item',
                type: 'button',
                title: it.label,
                'aria-label': it.label,
                dataset: { id: it.id },
            });
            btn.append(el('span', { class: 'fd-dock-ico' }, iconOf(it)));
            btn.addEventListener('click', (e) => { e.stopPropagation(); activateItem(it); });
            box.append(btn);
        }

        box.append(el('div', { class: 'fd-dock-sep' }));

        const add = el('button', { class: 'fd-dock-item fd-dock-add', type: 'button', title: '点选收纳', 'aria-label': '点选收纳' }, '＋');
        add.addEventListener('click', (e) => { e.stopPropagation(); setPicking(!S.picking); });
        box.append(add);

        const gear = el('button', { class: 'fd-dock-item fd-dock-gear', type: 'button', title: '设置', 'aria-label': '设置' }, '⚙');
        gear.addEventListener('click', (e) => { e.stopPropagation(); setView('settings'); });
        box.append(gear);
    }

    /* ---------- 设置页 ---------- */

    function refreshEmbedded() {
        if (S.els.management && !S.els.settingsHost.hidden) {
            drawSettings(S.els.management, true);
        }
    }

    function renderSettings() {
        if (S.view === 'settings') drawSettings(S.els.viewSettings, false);
        refreshEmbedded();
    }

    function drawSettings(box, embedded) {
        box.textContent = '';

        const head = el('div', { class: 'fd-set-head' });
        const back = el('button', { class: 'fd-set-back', type: 'button', 'aria-label': '返回' }, '‹');
        back.addEventListener('click', (e) => { e.stopPropagation(); setView('list'); });
        if (!embedded) head.append(back);
        head.append(el('span', { class: 'fd-set-title' }, '收纳设置'), el('small', { class: 'fd-set-ver' }, 'v' + VERSION));
        box.append(head);


        box.append(checkRow('自动发现新的悬浮球', S.settings.autoDiscover, (v) => {
            S.settings.autoDiscover = v;
            renderSettings();
            if (v) scanDeep(true);
            save();
        }));
        box.append(checkRow('唤醒后自动收起', S.settings.autoCollapse, (v) => {
            S.settings.autoCollapse = v;
            renderSettings();
            save();
        }));

        // 已收纳
        box.append(el('div', { class: 'fd-set-section' }, '已收纳 · ' + S.items.length));
        if (!S.items.length) box.append(el('div', { class: 'fd-set-hint' }, '还没有收纳任何东西'));
        for (const it of S.items) {
            const row = el('div', { class: 'fd-set-item' });
            const icoBtn = el('button', {
                class: 'fd-set-ico-btn',
                type: 'button',
                title: '点击设置图标',
                style: 'width: 28px; height: 28px; border-radius: 6px; border: 1px solid var(--fd-line); background: var(--fd-panel-2); color: inherit; font-size: 14px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; margin-right: 8px; flex-shrink: 0;'
            }, iconOf(it));
            icoBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const next = window.prompt('为「' + it.label + '」设置图标（可输入 emoji 或文字）：', it.icon || '');
                if (next !== null) {
                    it.icon = next.trim() || '✦';
                    save();
                    renderSettings();
                }
            });
            row.append(icoBtn, el('span', { class: 'fd-set-item-name' }, it.label));
            const b = el('button', { class: 'fd-set-mini', type: 'button' }, '释放');
            b.addEventListener('click', (e) => { e.stopPropagation(); removeItem(it); });
            row.append(b);
            box.append(row);
        }

        // 发现
        if (S.discovered.length) {
            box.append(el('div', { class: 'fd-set-section fd-set-section-new' }, '发现 · ' + S.discovered.length));
            for (const d of S.discovered) {
                const row = el('div', { class: 'fd-set-item' });
                row.append(el('span', { class: 'fd-set-item-name' }, d.label));
                const b = el('button', { class: 'fd-set-mini fd-set-mini-add', type: 'button' }, '收纳');
                b.addEventListener('click', (e) => { e.stopPropagation(); adopt(d.el, { label: d.label }); scanDeep(true); });
                row.append(b);
                box.append(row);
            }
        }

        // 底部操作
        const ops = el('div', { class: 'fd-set-ops' });
        const pick = el('button', { class: 'fd-set-btn fd-set-btn-primary', type: 'button' }, S.picking ? '点选中…' : '点选收纳');
        pick.addEventListener('click', (e) => { e.stopPropagation(); setPicking(!S.picking); });
        const all = el('button', { class: 'fd-set-btn', type: 'button' }, '全部收纳');
        all.addEventListener('click', (e) => {
            e.stopPropagation();
            const listNow = S.discovered.slice();
            if (!listNow.length) { toast('没有发现新的悬浮球'); return; }
            for (const d of listNow) adopt(d.el, { label: d.label });
            scanDeep(true);
        });
        ops.append(pick, all);
        box.append(ops);
    }

    function sliderRow(label, value, min, max, step, onInput, fmt) {
        const row = el('label', { class: 'fd-set-row fd-set-slider' });
        row.append(el('span', { class: 'fd-set-label' }, label));
        const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
        const val = el('span', { class: 'fd-set-val' }, fmt ? fmt(value) : String(value));
        input.addEventListener('input', () => {
            const v = Number(input.value);
            val.textContent = fmt ? fmt(v) : String(v);
            onInput(v);
        });
        input.addEventListener('change', () => save());
        row.append(input, val);
        return row;
    }

    function checkRow(label, checked, onChange) {
        const row = el('label', { class: 'fd-set-row fd-set-check' });
        const input = el('input', { type: 'checkbox' });
        input.checked = !!checked;
        input.addEventListener('change', () => onChange(input.checked));
        row.append(input, el('span', {}, label));
        return row;
    }

    /* ============================ 拖拽 / 点击 ============================ */

    // Foot-only rig: split the two exposed shoes/ankles into small masks, keep skirt and tail static.
    function makeKickRig(source, mirror) {
        const base=document.createElement('canvas'); base.width=740; base.height=900;
        const b=base.getContext('2d'); b.drawImage(source,0,0);
        const masks=[
            [[535,915],[537,943],[536,952],[539,977],[538,987],[533,994],[525,998],[513,1000],[502,997],[495,990],[492,980],[494,967],[499,956],[503,950],[504,937],[513,938],[524,933],[532,925]],
            [[550,915],[554,925],[562,934],[572,941],[580,944],[582,954],[586,965],[590,979],[588,990],[582,996],[573,1000],[561,999],[552,995],[546,987],[545,976],[547,966],[551,956],[550,941]]
        ];
        const map=([x,y])=>[mirror?820-x:x-240,460+(y-460)*440/564];
        const polygon=(ctx,pts,dx=0,dy=0)=>{ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x-dx,y-dy):ctx.moveTo(x-dx,y-dy));ctx.closePath();};
        const feet=masks.map(shape=>{
            const pts=shape.map(map), xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
            const x=Math.floor(Math.min(...xs))-2,y=Math.floor(Math.min(...ys))-2;
            const w=Math.ceil(Math.max(...xs))-x+2,h=Math.ceil(Math.max(...ys))-y+2;
            const sprite=document.createElement('canvas');sprite.width=w;sprite.height=h;
            const p=sprite.getContext('2d');polygon(p,pts,x,y);p.clip();p.drawImage(source,-x,-y);
            b.save();b.globalCompositeOperation='destination-out';polygon(b,pts);b.fill();b.restore();
            return {x,y,w,h,sprite,ax:pts[0][0],ay:pts[0][1]};
        });
        const x=Math.floor(Math.min(...feet.map(f=>f.x)))-16,y=Math.floor(Math.min(...feet.map(f=>f.y)))-22;
        const w=Math.ceil(Math.max(...feet.map(f=>f.x+f.w)))-x+16,h=Math.ceil(Math.max(...feet.map(f=>f.y+f.h)))-y+10;
        return {base,feet,box:{x,y,w,h}};
    }
    function renderKick(target,rig,offset) {
        const p=target.getContext('2d'),{x,y,w,h}=rig.box;
        p.clearRect(x,y,w,h);
        p.save();p.beginPath();p.rect(x,y,w,h);p.clip();
        rig.feet.forEach((foot,i)=>{
            const amount=offset*(i?.88:1);
            const angle=-amount/14*4*Math.PI/180;
            p.save();p.translate(foot.ax+amount*.72,foot.ay-Math.abs(amount)*.12);p.rotate(angle);
            p.drawImage(foot.sprite,foot.x-foot.ax,foot.y-foot.ay);p.restore();
        });
        p.drawImage(rig.base,x,y,w,h,x,y,w,h);p.restore();
    }
    const footSwingTarget=(dx,dt)=>clamp(-dx/Math.max(12,dt)*20,-14,14);
    function startKick() {
        const root=S.els.root,target=S.els.kickCanvas;
        if (!target || !S.settings.motion || document.hidden || S.settings.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const side=root.dataset.liftSide || S.settings.side;
        let rig=S.els.kickRigs?.[side];
        if (!rig && S.els.kickSources?.[side]) {
            try { rig=S.els.kickRigs[side]=makeKickRig(S.els.kickSources[side],side==='left'); }
            catch (e) { console.warn('[收纳盒] 摆脚形象加载失败，保留静态形象',e); }
            S.els.kickSources[side]=null;
        }
        if (!rig) return;
        target.style.cssText=S.els.lift.style.cssText;
        const p=target.getContext('2d');if(!p)return;
        p.clearRect(0,0,740,900);p.drawImage(rig.base,0,0);
        S.footMotion={rig,offset:0,target:0,inputAt:performance.now(),last:performance.now(),lastPaint:-Infinity};
        renderKick(target,rig,0);root.classList.add('kick-ready');
    }
    function advanceFootSwing(now) {
        const root=S.els.root,m=S.footMotion;
        S.kickFrame=null;
        if(!m || !root.classList.contains('is-dragging') || !root.classList.contains('kick-ready') || document.hidden || S.settings.hidden || !S.settings.motion || matchMedia('(prefers-reduced-motion: reduce)').matches){stopKick();return;}
        const age=Math.max(0,now-m.inputAt);
        const wanted=m.target*Math.exp(-Math.max(0,age-55)/95);
        const dt=Math.min(65,Math.max(0,now-m.last));m.last=now;
        m.offset+=(wanted-m.offset)*(1-Math.exp(-dt/65));
        if(age>200 && Math.abs(wanted)<.075 && Math.abs(m.offset)<.075){
            m.offset=0;renderKick(S.els.kickCanvas,m.rig,0);return;
        }
        if(now-m.lastPaint>=1000/24){renderKick(S.els.kickCanvas,m.rig,m.offset);m.lastPaint=now;}
        S.kickFrame=requestAnimationFrame(advanceFootSwing);
    }
    function moveFeet(dx,dt,now) {
        if(!S.els.root.classList.contains('kick-ready'))startKick();
        const m=S.footMotion;if(!m)return;
        m.target=footSwingTarget(dx,dt);m.inputAt=now;
        if(S.kickFrame==null){m.last=now;S.kickFrame=requestAnimationFrame(advanceFootSwing);}
    }
    function stopKick() {
        if(S.kickFrame!=null)cancelAnimationFrame(S.kickFrame);
        S.kickFrame=null;S.footMotion=null;S.els.root?.classList.remove('kick-ready');
    }
    function bindDrag() {
        const ball = S.els.ball;
        let pid = null;
        let sx = 0, sy = 0, sl = 0, st = 0, moved = false, ptype = 'mouse';
        let hitX, hitY, zone;
        let lastX = 0, settle, lastMoveTime = 0;

        // 手指比鼠标抖，阈值放宽；否则轻微抖动会被当成拖拽，表现就是「点了没反应」
        const threshold = () => (ptype === 'mouse' ? 6 : 12);

        S.els.root.addEventListener('pointerdown', (e) => {
            const tail = e.target.classList.contains('fd-edge-tail');
            if (!tail && !ball.contains(e.target)) return;
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            if (pid !== null) return;
            pid = e.pointerId;
            S.els.root.dataset.liftSide = S.settings.side;
            const liftArt = S.els.liftArts?.[S.settings.side];
            if (liftArt && S.els.lift.src !== liftArt) S.els.lift.src = liftArt;
            ptype = e.pointerType || 'mouse';
            moved = false;
            clearIdleTimer();
            lastX = sx = e.clientX; sy = e.clientY; lastMoveTime=performance.now();
            const r = S.els.root.getBoundingClientRect();
            sl = r.left; st = r.top;
            hitX = (sx - sl) / r.width;
            if (S.settings.side === 'left') hitX = 1 - hitX;
            hitY = (sy - st) / r.height;
            if (S.settings.tucked) hitX -= .40;
            zone = bodyZone(hitX, hitY, tail);
            try { ball.setPointerCapture(pid); } catch (err) { /* ignore */ }
        });

        ball.addEventListener('pointermove', (e) => {
            if (pid === null || e.pointerId !== pid) return;
            const dx = e.clientX - sx;
            const dy = e.clientY - sy;
            if (!moved && Math.hypot(dx, dy) < threshold()) return;
            if (!moved) {
                clearIdleTimer();
                resetMood();
                cancelVoice();
                moved = true;
                ball.classList.add('is-dragging');
                S.els.root.classList.add('is-dragging');
                if (S.settings.reactions) speak('lifted');
            }
            const size = S.settings.size;
            const { x, y, right, bottom } = viewportBounds();
            ball.style.setProperty('--fd-lean', clamp(dx / 12, -5, 5) + 'deg');
            const left = clamp(sl + dx, x, right - size);
            const top = clamp(st + dy, y + 8, Math.max(y + 8, bottom - 3 * size - 8));
            S.els.root.style.left = Math.round(left) + 'px';
            S.els.root.style.top = Math.round(top) + 'px';
            // Keep the full figure inside the visual viewport without moving the hit area.
            const h = Math.min(size * 3.00, (bottom-y)*.87, (right-x)*.95);
            const w = h*(740/900), margin = h*.085;
            const cx = left + size/2;
            const pad = Math.min(108,(right-x)*.29);
            S.els.root.style.setProperty('--talk-x', (clamp(cx,x+pad,right-pad)-left)+'px');
            const art = S.els.lift.style;
            art.setProperty('--lift-width', w+'px');
            // Align the eye anchor in the peek and lifted sprites.
            const peekEyeX = left + size * (S.settings.side === 'left' ? .375 : .625);
            const peekEyeY = top + size * (258/360);
            const liftEyeX = S.els.root.dataset.liftSide === "left" ? (10+560-(523-250))/740 : (10+(523-250))/740;
            const anchorCx = peekEyeX + (.5 - liftEyeX) * w;
            const anchorTop = peekEyeY - h * (194/900);
            art.setProperty('--lift-x', (clamp(anchorCx,x+w/2+margin,right-w/2-margin)-cx)+'px');
            art.setProperty('--lift-y', (clamp(anchorTop,y+margin*.5,bottom-h-margin*.5)-top)+'px');
            const step=e.clientX-lastX,now=performance.now();
            art.setProperty('--lift-angle', clamp(step*.42,-4,4)+'deg');
            if (S.els.kickCanvas) S.els.kickCanvas.style.cssText=art.cssText;
            moveFeet(step,now-lastMoveTime,now);
            lastMoveTime=now; lastX = e.clientX;
            clearTimeout(settle);
            settle = setTimeout(()=>art.setProperty('--lift-angle','0deg'),95);

        });

        // 开合挂在 pointerup：iOS Safari 在 pointer capture 之后可能不派发 click
        const finish = (e, cancelled) => {
            if (pid === null) return;
            if (e && e.pointerId !== undefined && e.pointerId !== pid) return;
            const wasMoved = moved;
            try { ball.releasePointerCapture(pid); } catch (err) { /* ignore */ }
            pid = null;
            clearTimeout(settle);
            S.els.lift.style.setProperty('--lift-angle', '0deg');
            ball.classList.remove('is-dragging');
            S.els.root.classList.remove('is-dragging');
            stopKick();
            if (wasMoved) {
                resetMood();
                if (!cancelled) {
                    const before = S.els.root.getBoundingClientRect().left;
                    const oldSide = S.settings.side;
                    snapToEdge();
                    if (oldSide !== S.settings.side) scene('moved');
                    const shift = before - S.els.root.getBoundingClientRect().left;
                    if (S.settings.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
                        S.els.root.animate?.([{translate: shift + 'px 0'}, {translate:'0px 0'}],
                            {duration:240, easing:'cubic-bezier(.2,.8,.32,1.06)'});
                    }
                }
                else applyRootPos();
                resetIdleTimer();
            } else if (cancelled || Math.hypot(e.clientX-sx, e.clientY-sy) >= threshold()) {
                resetIdleTimer();
            } else if (S.settings.reactions) {
                if (S.settings.tucked) untuck();
                reactAt(hitX, hitY, zone);
                resetIdleTimer();
            } else {
                onBallTap();
            }
        };

        ball.addEventListener('pointerup', (e) => finish(e, false));
        ball.addEventListener('lostpointercapture', e => finish(e, true));
        ball.addEventListener('pointercancel', (e) => finish(e, true));
        ball.addEventListener('contextmenu', (e) => e.preventDefault());

        ball.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            // Pointer gestures finish on pointerup. Keep keyboard and assistive activation.
            if (e.detail === 0 && !e.pointerType) onBallTap();
        });
    }

    function onBallTap() {
        if (S.settings.tucked) {
            untuck();
            S.els.root.classList.add('fd-blink');
            return;
        }
        tuck();
    }

    function snapToEdge() {
        const r = S.els.root.getBoundingClientRect();
        const size = S.settings.size;
        const {x, right} = viewportBounds();
        const side = (r.left + size / 2) < (x + right) / 2 ? 'left' : 'right';
        S.settings.side = side;
        S.settings.top = Math.round(clamp(r.top, 8, Math.max(8, window.innerHeight - 3 * size - 8)));
        applyRootPos();
        save();
    }

    /* ============================ 点选收纳 ============================ */

    function setPicking(on) {
        S.picking = !!on;
        document.body.classList.toggle('fd-picking', S.picking);
        S.els.shortcut?.classList.toggle('active', S.picking);
        renderSettings();
    }

    function onPickPointer(e) {
        if (!S.picking) return;
        const path = typeof e.composedPath === 'function' ? e.composedPath() : null;
        const t = (path && path.length ? path[0] : null) || e.target;
        if (t?.closest?.('#weuor-toolbox')) return;
        if (!t || (S.els.root && (S.els.root === t || (path ? path.includes(S.els.root) : S.els.root.contains(t))))) return;
        if (t?.closest?.('#fd-panel, #fd-qr')) return;
        e.preventDefault();
        e.stopPropagation();
        const node = (t.nodeType === 1) ? t : t.parentElement;
        setPicking(false);
        if (node) {
            adopt(node, {});
            scanDeep(true);
        }
    }

    /* ============================ 酒馆扩展设置区（统一标准抽屉格式） ============================ */

    function mountDragonSettings(host) {
        const content = el('div', {class:'fd-controls'});
        const box = el('div', {class:'fd-management'});
        content.append(el('b', {}, '小龙娘 · 外观与互动'));
        const hiddenRow = el('label', { class: 'checkbox_label flex-container', style: 'cursor: pointer;' });
        const hiddenInput = el('input', { type: 'checkbox', id: 'fd_ext_hidden' });
        hiddenInput.checked = !!S.settings.hidden;
        hiddenInput.addEventListener('change', () => {
            S.settings.hidden = !!hiddenInput.checked;
            applyHidden();
            save();
        });
        hiddenRow.append(hiddenInput, el('span', {}, '隐藏小龙娘'));

        content.append(hiddenRow);
        const curOpacity = clamp(Number(S.settings.opacity) || 0.2, 0.2, 1);
        const opacityRow = el('div', { class: 'flex-container alignItemsCenter', style: 'margin-top: 10px; gap: 8px;' });
        const opacityLabel = el('span', { style: 'font-size: 13px; min-width: 52px;' }, '龙娘透明度');
        const opacityInput = el('input', {
            type: 'range',
            id: 'fd_ext_opacity',
            min: '0.2',
            max: '1',
            step: '0.05',
            value: String(curOpacity),
            style: 'flex: 1 1 auto; accent-color: var(--fd-accent, #7aa2ff); cursor: pointer;'
        });
        const opacityVal = el('span', {
            id: 'fd_ext_opacity_val',
            style: 'min-width: 42px; text-align: right; font-size: 12px; opacity: 0.8; font-variant-numeric: tabular-nums;'
        }, Math.round(curOpacity * 100) + '%');

        opacityInput.addEventListener('input', () => {
            const val = clamp(parseFloat(opacityInput.value) || 0.2, 0.2, 1);
            S.settings.opacity = val;
            opacityVal.textContent = Math.round(val * 100) + '%';
            applyOpacity();
            save();
        });
        opacityRow.append(opacityLabel, opacityInput, opacityVal);
        content.append(opacityRow);

        const curSize = clamp(Number(S.settings.size) || 46, 34, 64);
        const sizeRow = el('div', { class: 'flex-container alignItemsCenter', style: 'margin-top: 8px; gap: 8px;' });
        const sizeLabel = el('span', { style: 'font-size: 13px; min-width: 52px;' }, '龙娘大小');
        const sizeInput = el('input', {
            type: 'range',
            id: 'fd_ext_size',
            min: '34',
            max: '64',
            step: '2',
            value: String(curSize),
            style: 'flex: 1 1 auto; accent-color: var(--fd-accent, #7aa2ff); cursor: pointer;'
        });
        const sizeVal = el('span', {
            id: 'fd_ext_size_val',
            style: 'min-width: 42px; text-align: right; font-size: 12px; opacity: 0.8; font-variant-numeric: tabular-nums;'
        }, Math.round(curSize) + 'px');

        sizeInput.addEventListener('input', () => {
            const val = clamp(parseInt(sizeInput.value, 10) || 46, 34, 64);
            S.settings.size = val;
            sizeVal.textContent = val + 'px';
            applyRootPos();
            if (S.els.panel && S.els.panel.classList.contains('is-open')) positionPanel();
            save();
        });
        sizeRow.append(sizeLabel, sizeInput, sizeVal);
        content.append(sizeRow);
        // 贴边隐藏与方向
        const tuckRow = el('div', { class: 'fd-set-row' });
        const tuckBtn = el('button', { class: 'fd-set-btn', type: 'button' }, S.settings.tucked ? '从侧边取出' : '贴边隐藏');
        tuckBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (S.settings.tucked) untuck(); else tuck();
        });
        const swapBtn = el('button', { class: 'fd-set-btn', type: 'button' }, '换到' + (S.settings.side === 'right' ? '左' : '右') + '边');
        swapBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            S.settings.side = S.settings.side === 'right' ? 'left' : 'right';
            applyRootPos();
            save();
            swapBtn.textContent = '换到' + (S.settings.side === 'right' ? '左' : '右') + '边';
        });
        S.els.tuckBtn = tuckBtn;
        tuckRow.append(tuckBtn, swapBtn);
        box.append(tuckRow);

        box.append(checkRow('呼吸、探头双眼同步眨动与拖动动效', S.settings.motion, v => {
            S.settings.motion = v;
            applyRootPos();
            save();
        }));
        box.append(checkRow('显示回复生成状态', S.settings.generationHints, v => {
            S.settings.generationHints = v;
            if (!v && notices[S.els.root.dataset.notice]) showNotice('');
            save();
        }));
        box.append(sliderRow('提示停留', S.settings.noticeSeconds, 1, 8, 1, v => {
            S.settings.noticeSeconds = v;
        }, v => v + ' 秒'));
        box.append(checkRow('轻点互动', S.settings.reactions, v => {
            S.settings.reactions = v;
            resetMood();
            save();
        }));
        box.append(el('small', {}, '轻点头部、胸前、腰间、裙摆或龙尾即可互动。连续戳脸会惹她生气。互动结束后自动贴边。'));
        box.append(sliderRow('探头停留', S.settings.peekSeconds, 1, 15, 1, v => {
            S.settings.peekSeconds = v;
            resetIdleTimer();
        }, v => v + ' 秒'));
        content.append(box, promptEditor(), dialogueEditor(), voiceSettings());
        host.replaceChildren(content);
    }

    function mountSettings(embeddedHost) {

        if (window.__weuorToolboxStarted && !embeddedHost) {
            mountWandMenu();
            return;
        }
        const host = embeddedHost || document.querySelector('#extensions_settings2') || document.querySelector('#extensions_settings');
        if (!host) return;
        const old = !embeddedHost && host.querySelector('#fd-settings');
        if (old) old.remove();

        const box = el('div', { id: 'fd-settings', class: 'extension_container' });
        const drawer = el('div', { class: 'inline-drawer' });

        const header = el('div', { class: 'inline-drawer-toggle inline-drawer-header' });
        const titleB = el('b', {}, '收纳盒');
        titleB.append(el('small', { style: 'opacity: 0.6; font-weight: normal; margin-left: 6px;' }, 'v' + VERSION));
        const icon = el('div', {
            class: 'inline-drawer-icon fa-solid fa-circle-chevron-down down interactable',
            role: 'button',
            tabindex: '0'
        });
        header.append(titleB, icon);

        const content = el('div', { class: embeddedHost ? 'fd-controls' : 'inline-drawer-content' });

        // 1. 启用与隐藏开关
        const switchRow = el('div', { class: 'flex-container flexGap10', style: 'align-items: center; flex-wrap: wrap; margin-bottom: 6px;' });

        const enabledRow = el('label', { class: 'checkbox_label flex-container', style: 'cursor: pointer;' });
        const enabled = el('input', { type: 'checkbox', id: 'fd_ext_enabled' });
        enabled.checked = S.settings.enabled !== false;
        enabled.addEventListener('change', () => {
            S.settings.enabled = !!enabled.checked;
            applyEnabled();
            save();
        });
        enabledRow.append(enabled, el('span', {}, '启用收纳盒'));

        switchRow.append(enabledRow);
        content.append(switchRow);

        // 3. 操作按钮
        const btns = el('div', { class: 'flex-container gap10px', style: 'margin-top: 10px; flex-wrap: wrap;' });
        const bOpen = el('div', { class: 'menu_button interactable', role: 'button', tabindex: '0' }, '打开收纳盒');
        bOpen.addEventListener('click', () => {
            togglePanel();
        });
        const bTuck = el('div', { class: 'menu_button interactable', role: 'button', tabindex: '0' }, S.settings.tucked ? '从侧边取出' : '贴边隐藏');
        bTuck.addEventListener('click', () => {
            if (S.settings.tucked) untuck(); else tuck();
            bTuck.textContent = S.settings.tucked ? '从侧边取出' : '贴边隐藏';
        });
        const bScan = el('div', { class: 'menu_button interactable', role: 'button', tabindex: '0' }, '立即扫描悬浮窗');
        bScan.addEventListener('click', () => {
            scanDeep(true);
            toast('发现 ' + S.discovered.length + ' 个可收纳对象');
        });
        if (!embeddedHost) btns.append(bOpen, bTuck);
        btns.append(bScan);
        content.append(btns);

        content.append(el('small', {}, '从快捷回复栏打开收纳盒。'));

        if (embeddedHost) {
            S.els.settingsHost = host;
            S.els.management = el('div', { class: 'fd-management' });
            content.append(S.els.management);
            host.replaceChildren(content);
            refreshEmbedded();
            return;
        }
        drawer.append(header, content);
        box.append(drawer);

        host.prepend(box);
        mountWandMenu();
    }

    function mountWandMenu() {
        if (!hasDock) return;
        const menu = document.querySelector('#extensionsMenu');
        if (!menu) return;
        let item = menu.querySelector('#fd-wand-item');
        if (!item) {
            item = el('div', {
                id: 'fd-wand-item',
                class: 'list-group-item flex-container flexGap5 interactable',
                role: 'button',
                tabindex: '0'
            });
            item.innerHTML = '<span class="fa-solid fa-box-archive" style="width: 20px; text-align: center;"></span><span>收纳盒</span>';
            item.addEventListener('click', () => {
                togglePanel();
            });
            menu.append(item);
        }
    }

    function applyEnabled() {
        if (!hasDock) return;
        S.els.shortcut.hidden = !S.settings.enabled;
        if (S.settings.enabled) {
            applyAll();
            scanDeep(true);
        } else {
            closePanel();

            releaseAll();
        }
    }

    /* ============================ 生命周期 ============================ */

    // 生成联动仅保留布尔状态，不保存对话内容。
    const lines = {
        morning: ['清晨问候', '早呀，主人。龙角上的露珠还没干呢。', '主人早！今天第一声招呼，归我啦。'],
        noon: ['午间问候', '主人，午饭吃了吗？我想吃小笼包。', '中午好呀，借主人的肩膀打个盹？'],
        afternoon: ['午后问候', '主人，坐这边，太阳刚好晒到尾巴。', '下午好！我给主人留了块桂花糕。'],
        evening: ['晚间问候', '主人回来啦，今晚想听谁的故事？', '晚上好呀，给主人留了盏小灯。'],
        late: ['深夜问候', '嘘……主人，夜深啦，我小声陪你。', '主人还没睡呀？我的尾巴借你当枕头。'],
        welcomeBack: ['离开后回来', '主人回来啦！我刚把尾巴盘好。', '咦，主人？我才没一直盯着门口呢。'],
        switchChat: ['切换聊天', '换个故事听啦？给我留个位置。', '主人，等我把上一页折个角。'],
        idle: ['安静了五分钟', '主人在想什么呀？尾巴都快绕成结了。', '我在这儿呢。慢慢想，不催你。'],
        moved: ['拖动换边', '这边的风景也不错嘛。', '落地！主人，下次飞慢一点呀。'],
        chest: ['主人轻碰胸前的衣襟', '咦，衣襟歪了吗？', '这朵绣花是我自己挑的。', '主人，帮我把领口的花瓣摘下来嘛。', '这颗盘扣呀，我扣了三回才扣好。', '看仔细啦，花蕊里藏着一片小龙鳞。', '嘘，别告诉别人，我把点心藏在怀里了。', '欸？主人，手往上挪挪……头在这儿。', '我、我听见啦，不用戳第二下。', '刚才还想装睡的……这下装不下去了。'],
        waist: ['主人轻碰腰间的佩饰', '慢一点，流苏要缠住啦。', '主人听，玉佩响了。', '呀，腰带上的结要散啦！', '主人也想学打这个结吗？我教你呀。', '叮当！猜猜我腰间挂了几枚铜钱？', '别挠啦，我一笑，龙角就要撞到你了。', '噫！差点把尾巴绷直了！', '主人，先说好，挠痒痒可算偷袭。', '我躲到另一边去，看你还够不够得着。'],
        tail: ['主人轻碰龙尾', '呀，尾巴自己翘起来了！', '尾巴尖最怕痒啦。', '说好了，只许摸一下尾巴尖哦。', '我才没摇尾巴……是风吹的。', '主人，帮我看看尾巴上是不是沾了片叶子？', '再碰一下，尾巴可要勾住你的手指啦。', '抓到了？那这回换我抓你。', '嘘……别让它摇，我还在生你的气呢。', '主人松一下，我把尾巴绕到你手上。'],
        skirt: ['主人轻轻碰了碰我的裙摆', '咦，主人在叫我吗？', '等我把裙摆理好就来。', '主人，牵我的袖子就好啦。'],
        lifted: ['主人把我提了起来', '欸？脚够不到地了！', '主人，带我飞去哪儿呀？', '等等，我还有一只鞋没穿好！', '主人，往左一点！我想看看那边。', '看好啦，小龙要腾云驾雾喽！', '飞高一点嘛，我想摸摸云。', '哎哎哎，等我先把尾巴收好！', '堂堂一条龙，居然让主人拎着飞……', '刚才那一下……能再来一回吗？'],
        smile: ['摸头', '嗯，再摸一下嘛。', '主人，今天也辛苦啦。', '唔……这样刚刚好。'],
        shy: ['戳脸', '主人，脸都被你戳红了。', '轻一点呀……', '怎么又捏我的脸？'],
        angry: ['连续戳脸', '哼，再戳我要躲起来了。', '说好只戳一下的！', '这回轮到我戳你啦。'],
        surprise: ['碰龙角', '呀！龙角怕痒……', '那是角，可不是发簪！', '吓我一跳！'],
        busy: ['生成中', '我陪主人等一会儿。', '嘘，还在写呢。'],
        reply: ['收到回复', '主人，快来看看。', '写好啦，接着读吧。'],
        stopped: ['已停止', '好，先停在这里。', '不急，歇一会儿吧。'],
        empty: ['未收到回复', '这回没等到消息。', '主人，要再试一次吗？'],
    };
    const lastLine = new Map();
    let nextTalk = 0, previousTouch = '', busyLineTimer;

    function parseLines(value) {
        return String(value ?? '').split(/\r?\n/).map(v => v.trim()).filter(Boolean);
    }

    function chooseLine(key) {
        const options = S.settings.dragonLines[key] ?? lines[key].slice(1);
        const fresh = options.filter(v => v !== lastLine.get(key));
        const pool = fresh.length ? fresh : options;
        const line = pool[Math.floor(Math.random() * pool.length)] || '';
        if (line) lastLine.set(key, line);
        return line;
    }

    // 仅使用本地时间和界面事件，不读取聊天正文。
    function greetingKey(hour) {
        return hour < 5 ? 'late' : hour < 11 ? 'morning' : hour < 14 ? 'noon'
            : hour < 18 ? 'afternoon' : hour < 23 ? 'evening' : 'late';
    }

    // API 配置仅驻留当前页面，不写入酒馆的同步设置。
    const defaultPersona = '你是陪伴主人的小龙娘，活泼、亲昵、有点俏皮。';
    function promptEditor() {
        const box = el('div', {class:'fd-dialogue'});
        const input = el('textarea', {id:'fd-dragon-prompt',rows:5,maxlength:2000,placeholder:defaultPersona});
        input.value = S.settings.dragonPrompt;
        const note = el('small', {}, '可设置性格、称呼和说话风格。自动保存，留空使用默认人设。启用 API 后会随场景发送，请勿填写密钥。');
        const reset = el('button',{type:'button',class:'fd-set-btn'},'恢复默认人设');
        const update = () => {
            cancelVoice();
            S.settings.dragonPrompt = input.value;
            save();
        };
        input.addEventListener('input', update);
        reset.addEventListener('click', () => { input.value = ''; update(); });
        box.append(el('label',{for:'fd-dragon-prompt'},'小龙娘提示词'), input, note, reset);
        return box;
    }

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
        if (kind === 'scene' && (!S.settings.proactive || generation || S.picking ||
            document.querySelector('#send_textarea')?.value?.trim())) return;
        if (kind === 'touch' && !S.settings.reactions) return;
        showNotice(kind, line);
    }

    function voiceSettings() {
        const box = el('details',{class:'fd-dialogue'});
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
        box.append(pull, list, feedback);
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

    let lastScene = -Infinity;
    function scene(key) {
        const {root} = S.els;
        const s = S.settings;
        if (!s.dragonTalk || !s.proactive || s.hidden || document.hidden || generation ||
            root.dataset.notice || S.picking || root.classList.contains('is-dragging') ||
            performance.now() < nextTalk || performance.now()-lastScene < s.sceneGap*60000 ||
            document.activeElement?.matches('input,textarea:not(#send_textarea),[contenteditable="true"],[role="textbox"]:not(#send_textarea)') ||
            document.querySelector('#send_textarea')?.value?.trim()) return;
        const line = chooseLine(key);
        if (!line) return;
        lastScene = performance.now();
        sayDragon('scene', key, line);
    }

    function installScenes() {
        let away = document.hidden ? Date.now() : null;
        let idle, pending, lastActivity = performance.now();
        const started = lastActivity;
        function activity() {
            lastActivity = performance.now();
            if (idle == null && !document.hidden) idle = setTimeout(checkIdle, 300000);
        }
        function checkIdle() {
            idle = null;
            if (document.hidden) return;
            const remaining = 300000 - (performance.now() - lastActivity);
            if (remaining > 0) idle = setTimeout(checkIdle, remaining);
            else scene('idle');
        }
        function later(key, delay) {
            clearTimeout(pending);
            pending = setTimeout(() => scene(key || greetingKey(new Date().getHours())), delay);
        }
        for (const event of ['pointerdown','keydown','input','scroll']) {
            document.addEventListener(event, activity, {capture:true, passive:true});
        }
        document.addEventListener('visibilitychange', () => {
            clearTimeout(pending);
            clearTimeout(idle);
            idle = null;
            if (document.hidden) {
                cancelVoice();
                away = Date.now();
                if (S.els.root.dataset.notice === 'scene') showNotice('');
                return;
            }
            activity();
            if (away !== null && Date.now()-away >= 180000) later('welcomeBack', 1200);
            away = null;
        });
        const c = ctx();
        const changed = (c?.event_types || c?.eventTypes)?.CHAT_CHANGED;
        if (changed && c.eventSource) c.eventSource.on(changed, () => {
            if (performance.now()-started > 6000 && !document.hidden) later('switchChat', 1500);
        });
        if (!document.hidden) {
            activity();
            later(null, 3000);
        }
    }

    function speak(mood) {
        const { root } = S.els;
        if (!S.settings.dragonTalk || !root || root.dataset.notice && !['touch','scene'].includes(root.dataset.notice)) return;
        const now = performance.now();
        if (now < nextTalk && !(mood === 'angry' && previousTouch === 'shy')) return;
        const line = chooseLine(mood);
        if (!line) return;
        previousTouch = mood;
        sayDragon('touch', mood, line);
        nextTalk = now + S.settings.talkGap * 1000;
    }

    function dialogueEditor() {
        const box = el('details', { class: 'fd-dialogue' });
        const toggle = checkRow('启用小龙娘台词', S.settings.dragonTalk, v => {
            S.settings.dragonTalk = v;
            nextTalk = 0;
            if (!v) {
                cancelVoice();
                clearTimeout(busyLineTimer);
                const k = S.els.root.dataset.notice;
                if (k) S.els.notice.textContent = notices[k] || '';
                if (k === 'touch' || k === 'scene') showNotice('');
            }
            save();
        });
        const gap = sliderRow('互动间隔', S.settings.talkGap, 0, 30, 1, v => {
            S.settings.talkGap = v;
            nextTalk = 0;
        }, v => v + ' 秒');
        const pick = el('select', { 'aria-label': '触发场景' });
        for (const [key, entry] of Object.entries(lines)) pick.append(el('option', { value:key }, entry[0]));
        const editor = el('textarea', { rows:4, 'aria-label':'每行一句台词', placeholder:'留空可静音当前场景' });
        const note = el('small', { role:'status' });
        const preview = el('div', { class:'fd-sample', role:'status' });
        const test = el('button', { type:'button', class:'fd-set-btn' }, '试读一句');
        const reset = el('button', { type:'button', class:'fd-set-btn' }, '恢复本项默认');
        function load() {
            test.disabled = false;
            const k = pick.value;
            editor.value = (S.settings.dragonLines[k] ?? lines[k].slice(1)).join('\n');
            note.textContent = editor.value ? '每行一句，最多 9 句，每句 28 字。' : '已静音此场景';
            preview.textContent = '';
        }
        pick.addEventListener('change', load);
        editor.addEventListener('input', () => {
            const values = parseLines(editor.value);
            const bad = values.length > 9 || values.some(x => Array.from(x).length > 28);
            note.textContent = bad ? '超出限制，未保存。最多 9 句，每句 28 字。' :
                values.length ? '已更新，共 ' + values.length + ' 句。' : '已静音此场景';
            test.disabled = bad;
            preview.textContent = '';
            if (bad) return;
            S.settings.dragonLines[pick.value] = [...new Set(values)];
            save();
        });
        test.addEventListener('click', () => {
            preview.textContent = chooseLine(pick.value) || '此场景已静音';
        });
        reset.addEventListener('click', () => {
            delete S.settings.dragonLines[pick.value];
            save();
            load();
        });
        box.append(el('summary', {}, '小龙娘 · 气泡台词'), toggle, gap,
            checkRow('主动问候与情景台词', S.settings.proactive, v => {
                S.settings.proactive = v;
                if (!v && S.els.root.dataset.notice === 'scene') showNotice('');
                save();
            }),
            sliderRow('主动间隔', S.settings.sceneGap, 1, 30, 1, v => {
                S.settings.sceneGap = v;
            }, v => v + ' 分钟'),
            el('small', {}, '打开酒馆按时段问候。离开页面至少 3 分钟后返回、切换聊天、拖动换边或停留 5 分钟无操作时可能说话。主动台词共用最短间隔。'),
            el('small', {}, '从害羞转为生气时会立即回应。清空某项可关闭该场景的台词，酒馆状态提示仍保留。'),
            pick, editor, note, test, reset, preview);
        load();
        return box;
    }

    let generation = null, noticeTimer, finishTimer, staleTimer;
    const notices = { busy: '生成中', reply: '收到回复', stopped: '已停止', empty: '未收到回复' };

    function showNotice(kind, line = "") {
        cancelVoice();
        clearTimeout(busyLineTimer);
        const { root, notice } = S.els;
        clearTimeout(noticeTimer);
        if (!notice) return;
        root.dataset.notice = kind;
        const label = notices[kind] || '';
        if (label && S.settings.dragonTalk) line = chooseLine(kind);
        notice.textContent = [label, line].filter(Boolean).join('\n');
        if (kind === 'busy' && line) {
            busyLineTimer = setTimeout(() => { notice.textContent = label; }, S.settings.noticeSeconds * 1000);
        }
        if (kind && kind !== 'busy') {
            noticeTimer = setTimeout(() => showNotice(''), S.settings.noticeSeconds * 1000);
        }
    }

    function clearGeneration() {
        generation = null;
        clearTimeout(finishTimer);
        clearTimeout(staleTimer);
        showNotice('');
    }

    function generationHooks(bus, ev) {
        const listen = (key, fn) => { if (ev[key]) bus.on(ev[key], fn); };
        listen('CHAT_CHANGED', () => {
            nextTalk = 0;
            lastLine.clear();
            clearGeneration();
        });
        if (!ev.GENERATION_ENDED || !ev.MESSAGE_RECEIVED) return;
        // AFTER_COMMANDS excludes slash commands that never reached the model.
        listen(ev.GENERATION_AFTER_COMMANDS ? 'GENERATION_AFTER_COMMANDS' : 'GENERATION_STARTED',
            (type, opts, dryRun) => {
                if (dryRun || type === 'quiet' || type === 'impersonate' || opts?.quiet_prompt ||
                    S.settings.hidden) return;
                clearGeneration();
                generation = { received: false, ending: false };
                if (S.settings.generationHints) showNotice('busy');
                // No polling. Clear a stale indicator if the host misses its end event.
                staleTimer = setTimeout(clearGeneration, 15 * 60 * 1000);
            });
        listen('MESSAGE_RECEIVED', (id, type) => {
            if (!generation || type === 'first_message' || type === 'quiet' || type === 'impersonate') return;
            const msg = ctx()?.chat?.[id];
            if (!msg || msg.is_user || msg.is_system) return;
            const text = typeof msg.mes === 'string' ? msg.mes.trim() : '';
            if ((text && text !== '...' && text !== '…') || msg.extra?.image || msg.extra?.media?.length) {
                generation.received = true;
            }
        });
        listen('GENERATION_STOPPED', () => {
            if (!generation) return;
            clearGeneration();
            if (S.settings.generationHints) showNotice('stopped');
        });
        listen('GENERATION_ENDED', () => {
            if (!generation || generation.ending) return;
            generation.ending = true;
            // Streaming can unlock the UI before MESSAGE_RECEIVED or GENERATION_STOPPED.
            finishTimer = setTimeout(() => {
                const received = generation?.received;
                clearGeneration();
                if (S.settings.generationHints) showNotice(received ? 'reply' : 'empty');
            }, 400);
        });
    }

    function hookEvents() {
        const c = ctx();
        if (!c || !c.eventSource || !(c.event_types || c.eventTypes)) return;
        const ev = c.event_types || c.eventTypes;
        if (hasDragon) generationHooks(c.eventSource, ev);
        if (!hasDock) return;
        try {
            if (ev.CHAT_CHANGED) c.eventSource.on(ev.CHAT_CHANGED, () => scheduleScan());
            if (ev.APP_READY) c.eventSource.on(ev.APP_READY, () => { scanDeep(true); mountSettings(); });
        } catch (e) { /* ignore */ }
    }

    function waitForContext(timeout) {
        return new Promise((resolve) => {
            const t0 = Date.now();
            (function loop() {
                const c = ctx();
                if (c) return resolve(c);
                if (Date.now() - t0 > timeout) return resolve(null);
                setTimeout(loop, 150);
            })();
        });
    }

    function boot() {
        return waitForContext(20000).then(() => {
            loadSettings();
            buildUI();
            mountSettings();
            S.ready = true;
            if (hasDock) {
                installShortcut();
                if (window.ResizeObserver) new ResizeObserver(() => { if (S.els.panel.classList.contains('is-open')) positionPanel(); }).observe(S.els.panel);
                S.els.shortcut.hidden = !S.settings.enabled;
                startObserver();
                scanDeep(true);
                if (S.settings.enabled) applyAll();
                S.timers.push(setInterval(() => { if (!document.hidden) tick(); }, 6000));
                S.timers.push(setInterval(() => { if (!document.hidden && S.settings.autoDiscover) scanDeep(false); }, 45000));
            }
            hookEvents();
            if (hasDragon) installScenes();
            document.addEventListener('visibilitychange', () => {
                S.els.root.dataset.paused = String(document.hidden);
                resetMood();
                if (!document.hidden) scheduleScan();
            });

            const ac = typeof AbortController === 'function' ? new AbortController() : null;
            if (ac) {
                try { window.__fdAbort = ac; } catch (e) { /* ignore */ }
            }
            const sigOpt = ac ? { signal: ac.signal } : undefined;
            const sigCapOpt = ac ? { capture: true, signal: ac.signal } : true;

            const onViewport = () => {
                if (!S.els.root.classList.contains("is-dragging")) applyRootPos();
            };
            window.addEventListener('resize', onViewport, sigOpt);
            window.addEventListener('orientationchange', () => setTimeout(onViewport, 250), sigOpt);
            if (window.visualViewport) {
                window.visualViewport.addEventListener('resize', onViewport, sigOpt);
                window.visualViewport.addEventListener('scroll', onViewport, sigOpt);
            }
            document.addEventListener('pointerdown', onPickPointer, sigCapOpt);
            document.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape') return;
                if (S.picking) { setPicking(false); return; }
                if (S.els.panel && S.els.panel.classList.contains('is-open')) closePanel();
            }, sigOpt);
            // 点空白处收起
            document.addEventListener('pointerdown', (e) => {
                if (!S.els.panel || !S.els.panel.classList.contains('is-open')) return;
        if (S.els.root.contains(e.target) || e.target.closest?.('#fd-panel, #fd-qr')) return;
                if (e.target.closest?.("#weuor-dock, [aria-controls=weuor-dock]")) return;
                if (S.picking) return;
                closePanel();
            }, sigCapOpt);

            // 悬浮球闲置自动贴边事件监听
            if (S.els.root) {
                S.els.root.addEventListener('mouseenter', () => clearIdleTimer());
                S.els.root.addEventListener('mouseleave', () => resetIdleTimer());
                S.els.root.addEventListener('touchstart', () => clearIdleTimer(), { passive: true });
                S.els.root.addEventListener('touchend', () => resetIdleTimer(), { passive: true });
            }


            S.timers.push(setTimeout(() => scanDeep(true), 2500));
            S.timers.push(setTimeout(() => scanDeep(true), 6000));
            // 手机浏览器视口经常晚一拍才稳定，补两次定位
            S.timers.push(setTimeout(applyRootPos, 300));
            S.timers.push(setTimeout(applyRootPos, 1200));
            console.log('[收纳盒] 已就绪 v' + VERSION);
        });
    }

    document.addEventListener('visibilitychange', () => { if (document.hidden) stopKick(); });
    window.addEventListener('blur', stopKick);
    window.addEventListener('pagehide', () => {
        stopKick();
        try { releaseAll(); } catch (e) { /* ignore */ }
    });

    /* ============================ 对外 API ============================ */

    function bindApiItem(it, def) {
        if (!def) return;
        it.open = typeof def.open === 'function' ? def.open : null;
        it.close = typeof def.close === 'function' ? def.close : null;
        it.isOpen = typeof def.isOpen === 'function' ? def.isOpen : null;
        if (def.label) it.label = def.label;
        if (def.icon) it.icon = def.icon;
        if (def.kind) it.kind = def.kind;
    }

    function rescan(force) { scanDeep(force !== false); }

    const API = {
        version: VERSION,
        async showDragonSettings(host) {
            await API.ready;
            if (hasDragon && !host.hidden) mountDragonSettings(host);
        },
        async showSettings(host) {
            await API.ready;
            if (host.hidden) return;
            if (!S.ready) throw new Error('收纳盒尚未初始化');
            mountSettings(host);
        },
        closeSettings() {
            if (S.picking) setPicking(false);
        },
        async expand() {
            await API.ready;
            if (!S.settings.enabled) API.toggle(true);

            openPanel();
        },
        register(def) {
            if (!def || !def.id) return false;
            S.apiDefs.set(def.id, def);
            if (S.items.some((i) => i.id === def.id)) {
                bindApiItem(S.items.find((i) => i.id === def.id), def);
                return true;
            }
            const it = {
                id: def.id,
                label: def.label || '悬浮窗',
                icon: def.icon || '✦',
                kind: def.kind || 'ball',
                selector: def.selector || '',
                hostSelector: def.hostSelector || '',
                hidden: true,
                builtin: false,
            };
            bindApiItem(it, def);
            S.items.push(it);
            if (it.selector) applyHide(it);
            save();
            renderPanel();
            return true;
        },
        unregister(id) {
            const it = S.items.find((i) => i.id === id);
            if (it) removeItem(it);
            S.apiDefs.delete(id);
        },
        adopt(target, opts) {
            const node = typeof target === 'string' ? safeQuery(target) : target;
            return adopt(node, opts);
        },
        release(id) {
            const it = S.items.find((i) => i.id === id);
            if (it) removeItem(it);
        },
        open(id) {
            const it = S.items.find((i) => i.id === id);
            if (it) activateItem(it);
        },
        rescan,
        items() {
            return S.items.map((i) => ({ id: i.id, label: i.label, selector: i.selector, hidden: i.hidden }));
        },
        toggle(force) {
            if (typeof force === 'boolean') {
                S.settings.enabled = force;
                save();
                applyEnabled();
            } else {

                togglePanel();
            }
        },
        tuck(v) {
            if (v === false) untuck(); else tuck();
        },
        hideBall(v) {
            S.settings.hidden = v !== false;
            applyHidden();
            save();
        },
        openPanel,
        closePanel,
        setOpacity(v) {
            S.settings.opacity = clamp(Number(v) || 1, 0.2, 1);
            applyOpacity();
            save();
        },
        _state: S,
    };

    try {
        window.FloatingDock = API;
    } catch (e) { /* ignore */ }

    /* ============================ 启动 ============================ */

    API.ready = boot();
})();
}

