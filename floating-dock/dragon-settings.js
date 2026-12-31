export function mountDragonSettings(host, { S, el, clamp, applyHidden, save, applyOpacity, applyRootPos, positionPanel,
                tuck, untuck, checkRow, resetMood, notices, showNotice, sliderRow,
                resetIdleTimer, promptEditor, dialogueEditor, voiceSettings }) {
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
