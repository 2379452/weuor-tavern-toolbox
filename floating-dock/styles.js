export function installStyles() {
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

/* ---------- 向下延伸的面板 ---------- */\n#fd-panel.fd-panel {\n    position: fixed;\n    display: none;\n    flex-direction: column;\n    box-sizing: border-box;\n    padding: 6px;\n    border-radius: 16px;\n    border: 1px solid var(--fd-line);\n    background: var(--fd-panel);\n    backdrop-filter: blur(16px) saturate(1.15);\n    -webkit-backdrop-filter: blur(16px) saturate(1.15);\n    box-shadow: var(--fd-shadow);\n    color: var(--fd-text);\n    font-size: 13px;\n    line-height: 1.45;\n    opacity: 0.96;\n    opacity: max(0.88, var(--fd-opacity));\n    overflow: hidden;\n    overscroll-behavior: contain;\n    transform-origin: top center;\n}\n\n#fd-panel.fd-panel.is-open {\n    display: flex;\n    animation: fd-drop 180ms cubic-bezier(0.2, 0.9, 0.3, 1);\n}\n\n@keyframes fd-drop {\n    from { opacity: 0; transform: translateY(var(--fd-slide,-8px)) scaleY(0.92); }\n    to { transform: none; }\n}\n\n.fd-view {\n    min-height: 0;\n    overflow-y: auto;\n    overscroll-behavior: contain;\n    scrollbar-width: thin;\n    display: flex;\n    flex-direction: column;\n    gap: 5px;\n}\n\n.fd-view[hidden] {\n    display: none;\n}\n\n/* ---------- 主列表：竖着排的悬浮球 ---------- */\n.fd-view-list {\n    align-items: center;\n}\n\n.fd-dock-item {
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
#fd-root.is-tucked:not(.is-dragging) #fd-ball::before { content:""; position:absolute; inset:0 0 0 20%; pointer-events:auto; }
#fd-root.is-tucked:not(.is-dragging)[data-side="left"] #fd-ball::before { inset:0 20% 0 0; }
`;
        style.textContent += `
#fd-root .fd-lift {
    position:absolute; pointer-events:none; user-select:none;
    width:var(--lift-width,246.67%); height:auto; max-width:none;
    left:50%; top:0; opacity:0; transform-origin:50% 8%;
    translate:-50% 0;
    filter:saturate(.70) brightness(.98) drop-shadow(0 1px 1px #27153788);
}
/* Mirror the tail back inside the moving portrait. Only the exposed tip accepts taps. */
#fd-root[data-side="left"] #fd-ball { overflow:visible; }
#fd-root .fd-edge-tail {
    position:absolute; right:71%; top:calc(var(--fd-size)*1.12); width:58%;
    transform:scaleX(-1); pointer-events:none; display:none;
    filter:saturate(.70) brightness(.98);
}
#fd-root .fd-edge-tail img { display:block; width:100%; height:auto; pointer-events:none; }
#fd-root[data-side="left"]:not(.is-dragging) .fd-edge-tail { display:block; }
#fd-root.lift-ready[data-side="left"]:not(.is-dragging):not([data-art-hidden="true"]) .fd-edge-tail::after {
    content:""; position:absolute; inset:0 0 0 49%; pointer-events:auto; touch-action:none;
}
#fd-root.is-dragging[data-notice="touch"] .fd-notice {
    z-index:10; left:var(--talk-x); right:auto; top:0; transform:translateX(-50%);
}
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
}
