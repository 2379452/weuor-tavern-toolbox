import {
  VERSION, CUSTOM_START_MIN_COSTS, CUSTOM_START_TALENT_LIST, SEVENTH_TIER_HARD_CAP, SEVENTH_TIER_STAGE_META,
  CUSTOM_START_GENDERS, RACES, REGIONS, ORIGINS, RULES,
  NPC, loadPromptOverrides, listPrompts, setPromptOverride, resetPromptOverride,
  ATTR_KEYS, cnNum, tierOf, resolveTalentSpec, calcResources,
  createBlankOpening, normalizeAscension, forgeSeventhTierBundle, injectAscensionOnly, ascensionToCustomStartStairway,
  buildStatData, toYaml, toWorldEntry, toBundleJson, recalcHero,
  cleanBundle, injectStatData, repairCurrentChatAscension, listHostCharacters, getCurrentStatData,
  llmConfig, loadLLMConfig, saveLLMConfig, listConnectionProfiles, getProviderInfo,
  polishOpening, testLLM, loadLoreState, getCardBinding, bindCard,
  unbindCard, saveLoreState, autoSelectRecommendedLore, toggleLoreEntry, setLoreGroupSelection,
  setLoreAuto, excludeLoreEntry, restoreLoreEntry, clearLoreExcluded, getLoreInfo,
  setLoreSelection, setLoreManual, setLoreBudget, getLoreState, listLoreProfiles,
  saveLoreProfile, loadLoreProfile, removeLoreProfile, listLoreRounds, recordLoreRound,
  loadLoreRound, removeLoreRound, generateFullOpeningWithAI, reviseOpeningWithAI, forgeZaowuItemWithAI,
  reviseSingleItemWithAI, loreEntryKey, buildLoreRouteContext, assembleLoreText, routeLoreFromBooks,
  getEffectiveLoreEntries, ZAOWU_LISTS, ZAOWU_LABELS, RARITY_CN, cloneJson,
  uid, zaowuStatus, zaowuListLibrary, zaowuAddLibraryEntry, zaowuRemoveLibraryEntry,
  zaowuUpdateLibraryEntry, ASCENSION_PART_SLOTS, ASCENSION_SLOT_PARTS, ascensionPartLabel, zaowuListAscensionLibrary,
  zaowuAddAscensionEntry, zaowuRemoveAscensionEntry, ascensionPartEntries, collectAscensionPartToLibrary, applyAscensionPartToBundle,
  toZaowuTemplate, saveZaowuTemplate, exportZaowuJson, importZaowuJson, reloadZaowuTemplate,
  unlinkZaowuTemplate, listZaowuTemplates, readArchive, saveToArchive, removeArchive,
  getArchive, MVU_TAB_KINDS, mvuOwners, extractMvuCollectibles, collectMvuItemToZaowu,
  collectMvuAscensionToLibrary, collectMvuCategoryAll, getLowestRarityCost, getActiveCustomStartEnhancer, getZaowuRuntimeStatus,
  listStartPresets, getStartPreset, saveStartPreset, renameStartPreset, duplicateStartPreset,
  removeStartPreset, exportStartPresetsJson, importStartPresetsJson, startPresetToBundle, bundleToStartPreset,
  saveSeventhTierStartPreset, getCustomStartStatus, captureFromCustomStart, applyToCustomStart, openCustomStartMessage,
  spliceZaowuIntoBundle, removeZaowuFromBundle, isZaowuInBundle, spliceAscensionIntoBundle, removeAscensionFromBundle,
  isAscensionInBundle, calcBundleTotalCost, ensureGeoModel, geoChildren, geoChain,
  geoPlaceString, geoRegionMeta, UI, runUiAsync, debounceUiSearch,
  esc, UI_ACCENT_PRESETS, uiTheme, normalizeUiHex, loadUITheme,
  saveUITheme, resetUITheme, applyUITheme, themeDraftPatch, fillThemeForm,
  on, off, generate, setThemeDraft,
} from './index.js';

let _assembleReqSeq = 0;
let _loreRouteReqSeq = 0;
let _loreTabReqSeq = 0;
let _zwTabReqSeq = 0;

function optionList(items, selected, valueKey, labelKey) {
  return items.map(it => {
    const v = valueKey ? it[valueKey] : it;
    const label = labelKey ? it[labelKey] : it;
    return `<option value="${esc(v)}"${String(v) === String(selected) ? ' selected' : ''}>${esc(label)}</option>`;
  }).join('');
}

function buildLevelOptionsHtml(selectedLevel) {
  const out = [];
  const sel = Number(selectedLevel) || 1;
  for (let lv = 1; lv <= 25; lv++) {
    const t = tierOf(lv);
    out.push(`<option value="${lv}"${lv === sel ? ' selected' : ''}>Lv.${lv}（第${cnNum(t.t)}层级·${t.name}）</option>`);
  }
  return out.join('');
}

function buildTalentOptionsHtml(selectedTalent) {
  const selSpec = typeof resolveTalentSpec === 'function' ? resolveTalentSpec(selectedTalent || 'cs_putong') : null;
  const selId = selSpec ? selSpec.id : 'cs_putong';
  return (typeof CUSTOM_START_TALENT_LIST !== 'undefined' ? CUSTOM_START_TALENT_LIST : []).map(
    t => `<option value="${esc(t.id)}"${t.id === selId ? ' selected' : ''}>${esc(t.name)}（${t.points}点 / 耗${t.cost}）</option>`
  ).join('');
}

function buildPanelHtml() {
  return `
<div class="do-panel" role="dialog" aria-label="命定开局生成器" hidden>
  <header class="do-head">
    <div class="do-title"><span class="do-mark">🜁</span> 命定开局 <span class="do-ver">v${VERSION}</span></div>
    <button class="do-iconbtn do-gear" data-act="open-settings" title="设置：接口、角色卡、提示词、数据与配色" aria-label="设置">⚙</button>
    <button class="do-iconbtn do-close" data-act="close" title="关闭">✕</button>
  </header>

  <nav class="do-tabs" role="tablist">
    <button class="do-tab on" data-tab="edit">造物</button>
    <button class="do-tab" data-tab="sheet">面板</button>
    <button class="do-tab" data-tab="archive">开局库</button>
    <button class="do-tab" data-tab="lore">世界书</button>
  </nav>

  <div class="do-body">
    <section class="do-pane on" data-pane="edit">
      <div class="do-subtabs" role="tablist">
        <button class="do-subtab on" data-subtab="hero">开局拼接</button>
        <button class="do-subtab" data-subtab="zaowu">造物库 & AI 生成</button>
      </div>

      <div class="do-subpane on" data-subpane="hero">
        <div class="do-edit" data-edit-body>
          <p class="do-none">初始化造物工作台中…</p>
        </div>
        <div class="do-actions">
          <button class="do-btn primary" data-act="edit-apply">✓ 应用修改</button>
          <button class="do-btn" data-act="asc-seventh-oneclick">✦ 一键第七层级</button>
          <button class="do-btn" data-act="goto-sheet">📊 查看面板</button>
          <button class="do-btn" data-act="cs-apply-current">⚡ 回填自定义开局</button>
          <button class="do-btn" data-act="cs-save-current">💾 存自定义开局</button>
          <button class="do-btn ghost" data-act="edit-reset">↺ 重置空白开局</button>
        </div>
        <details class="do-fold" data-ai-fold>
          <summary>✨ AI 一键生成完整开局（学习原版预设 · 产物先存自定义类）</summary>
          <div class="do-card do-ai-card" style="margin-top:10px">
            <div class="do-cardtitle">AI 一键生成自定义开局 <span class="do-tag" data-ai-provider>跟设置同步</span></div>
            <p class="do-hint">生成时按任务与当前掷骰自动挑选绑定卡的世界书条目；手动勾选只作补充。生成产物自动按同品质最低档先存入自定义类，再载入工作台。模型在右上角 ⚙ 设置里连接。</p>
            <label class="do-field"><span>开局构想</span>
              <textarea class="do-input" data-ai-idea rows="2" spellcheck="false" placeholder="例如：大渊王朝西极关落魄剑修，Lv.3，带一把祖传断剑"></textarea></label>
            <label class="do-field"><span>额外约束（可选）</span>
              <input class="do-input" data-ai-constraints spellcheck="false" placeholder="例如：严格普通品质、开局在雨夜茶馆"></label>
            <label class="do-check">
              <input type="checkbox" data-ai-learn-native checked>
              <span>读取原版自定义开局内置预设与基础设定表供 AI 学习</span>
            </label>
            <label class="do-check">
              <input type="checkbox" data-ai-use-selected checked>
              <span>把当前已选的装备 / 技能 / 道具 / 资产 / 伙伴 / 剧情 / 登神长阶作为参考（不原样复制）</span>
            </label>
            <div class="do-field" style="margin-top:8px"><span>一键生成范围（不勾选则本次不生成）</span></div>
            <div class="do-gen-scope" data-ai-scope>
              <label class="do-check"><input type="checkbox" data-ai-gen="equipment" checked><span>装备</span></label>
              <label class="do-check"><input type="checkbox" data-ai-gen="skill" checked><span>技能</span></label>
              <label class="do-check"><input type="checkbox" data-ai-gen="item" checked><span>道具</span></label>
              <label class="do-check"><input type="checkbox" data-ai-gen="asset" checked><span>资产</span></label>
              <label class="do-check"><input type="checkbox" data-ai-gen="partner" checked><span>伙伴</span></label>
              <label class="do-check"><input type="checkbox" data-ai-gen="background" checked><span>剧情</span></label>
              <label class="do-check"><input type="checkbox" data-ai-gen="ascension" checked><span>登神长阶</span></label>
            </div>
            <div class="do-actions">
              <button class="do-btn primary" data-act="ai-gen-opening">✨ AI 生成完整开局</button>
              <button class="do-btn ghost" data-act="goto-lore">📚 选世界书</button>
            </div>
            <div class="do-ai-revise" data-ai-revise-box>
              <div class="do-cardtitle">🪄 二次修改 <span class="do-tag" data-ai-revise-tag>基于当前开局</span></div>
              <p class="do-hint">生成完成后，在这里用一句话告诉 AI 想怎么改（例如「主角改成精灵女性 Lv.5，保留现有装备，只把剧情改成雨夜逃亡」）。AI 会以当前开局为底稿完整重写，可连续多轮修改；未提到的部分尽量保持原样，修改后的造物仍按同品质最低档入库。</p>
              <label class="do-field"><span>修改要求</span>
                <textarea class="do-input" data-ai-revise rows="2" spellcheck="false" placeholder="例如：主角改成精灵女性 Lv.5；剧情改成雨夜逃亡；保留现有装备，只把武器换成霜语长剑"></textarea></label>
              <div class="do-actions">
                <button class="do-btn primary" data-act="ai-revise-opening">🪄 AI 二次修改</button>
                <button class="do-btn ghost" data-act="ai-revise-clear">清空要求</button>
              </div>
            </div>
          </div>
        </details>
        <details class="do-fold">
          <summary>高级：整份 JSON 直接改</summary>
          <textarea class="do-textarea do-json" data-edit-json spellcheck="false"></textarea>
          <div class="do-actions"><button class="do-btn" data-act="edit-apply-json">应用 JSON</button></div>
        </details>
      </div>

      <div class="do-subpane" data-subpane="zaowu" hidden>
        <div class="do-card">
          <div class="do-cardtitle">AI 造物生成（同品质最低档 · 先存自定义类） <span class="do-tag" data-ai-provider>跟设置同步</span></div>
          <p class="do-hint">单独生成装备、技能、道具（物品）、资产、伙伴或开局剧情后，自动按同品质最低档先存入自定义类，并可在下方预览微调或拼入开局。</p>
          <div class="do-grid two" style="margin-top:8px">
            <label class="do-field"><span>目标类别</span>
              <select class="do-select" data-forge-kind>
                <option value="equipment">装备</option>
                <option value="skill">技能</option>
                <option value="item">道具（物品）</option>
                <option value="asset">资产</option>
                <option value="partner">伙伴</option>
                <option value="background">开局剧情</option>
              </select></label>
            <label class="do-field" data-forge-rarity-field><span>指定品质（可选）</span>
              <select class="do-select" data-forge-rarity>
                <option value="auto">由 AI 自动决定</option>
                <option value="common">普通（5 点）</option>
                <option value="uncommon">优良（20 点）</option>
                <option value="rare">稀有（35 点）</option>
                <option value="epic">史诗（80 点）</option>
                <option value="legendary">传说（150 点）</option>
                <option value="mythic">神话（300 点）</option>
                <option value="only">唯一（666 点）</option>
              </select></label>
          </div>
          <label class="do-field" style="margin-top:8px"><span>需求描述</span>
            <input class="do-input" data-forge-idea spellcheck="false" placeholder="例如：普通品质附魔短剑，带火伤"></label>
          <div class="do-actions">
            <button class="do-btn primary" data-act="ai-forge-item">✨ AI 生成造物</button>
            <button class="do-btn ghost" data-act="goto-lore">📚 选世界书</button>
          </div>
          <div data-forge-pending></div>
        </div>

        <div class="do-card">
          <div class="do-cardtitle">自定义造物库（6 类直管 · 可直接拼入开局）</div>
          <div class="do-pillbar" data-zw-kindbar>
            <button class="do-pill on" data-zw-kind="equipment">装备</button>
            <button class="do-pill" data-zw-kind="skill">技能</button>
            <button class="do-pill" data-zw-kind="item">道具</button>
            <button class="do-pill" data-zw-kind="asset">资产</button>
            <button class="do-pill" data-zw-kind="partner">伙伴</button>
            <button class="do-pill" data-zw-kind="background">剧情</button>
          </div>
          <input class="do-input" data-zw-search spellcheck="false" placeholder="搜索造物名称或描述" style="margin-bottom:8px">
          <div class="do-list" data-zw-liblist><p class="do-none">读取中…</p></div>
        </div>

        <div class="do-card">
          <div class="do-cardtitle">从 MVU 状态栏收藏 <span class="do-tag" data-mvu-status>未读取</span></div>
          <p class="do-hint">读取当前聊天 MVU 状态栏（<code>stat_data</code>）：可切换「主角」或关系列表里的 NPC，收藏他/她的装备、道具、技能、资产与登神长阶；「伙伴」始终列出关系列表全部 NPC，可整只收藏。</p>
          <label class="do-field"><span>收藏对象</span>
            <select class="do-select" data-mvu-owner><option value="hero">主角</option></select></label>
          <div class="do-actions" style="margin-top:8px">
            <button class="do-btn primary" data-act="mvu-refresh">↻ 读取当前状态栏</button>
            <button class="do-btn" data-act="mvu-collect-all">⭐ 全部收藏本类</button>
          </div>
          <div class="do-pillbar" data-mvu-kindbar style="margin-top:10px">
            <button class="do-pill on" data-mvu-kind="equipment">装备</button>
            <button class="do-pill" data-mvu-kind="item">道具</button>
            <button class="do-pill" data-mvu-kind="skill">技能</button>
            <button class="do-pill" data-mvu-kind="asset">资产</button>
            <button class="do-pill" data-mvu-kind="ascension">登神长阶</button>
            <button class="do-pill" data-mvu-kind="partner">伙伴</button>
          </div>
          <div class="do-list" data-mvu-list><p class="do-none">点击「读取当前状态栏」获取可收藏条目。</p></div>
        </div>

        <div class="do-card">
          <div class="do-cardtitle">命定造物 · 实时增强 <span class="do-tag" data-zw-status>检测中…</span></div>
          <p class="do-hint" data-zw-runtime-hint>自动挂载到「自定义开局」与「MVU 状态栏」页面：提供 6 类自定义库、条目编辑、+ 修改回填、MVU 状态栏收藏与「开局模板插件」弹窗。</p>
          <div class="do-actions">
            <button class="do-btn primary" data-act="zw-save">💾 存为开局模板</button>
            <button class="do-btn" data-act="zw-export">⬇ 导出模板 JSON</button>
            <button class="do-btn" data-act="zw-import">⬆ 导入模板 JSON</button>
            <button class="do-btn ghost" data-act="zw-refresh">↻ 刷新</button>
          </div>
        </div>

        <div class="do-card">
          <div class="do-cardtitle">已加载的开局模板</div>
          <div class="do-list" data-zw-list><p class="do-none">读取中…</p></div>
        </div>
      </div>
    </section>

    <section class="do-pane" data-pane="sheet" hidden>
      <div class="do-empty">还没有开局配置。先去「造物」进行拼接与设置。</div>
      <div class="do-sheet" hidden></div>
    </section>

    <section class="do-pane" data-pane="archive" hidden>
      <div class="do-card">
        <div class="do-cardtitle">命定自定义开局（start_presets） <span class="do-tag" data-cs-status>检测中…</span></div>
        <p class="do-hint">直接读写角色卡 <code>start_presets</code>：统一管理之前的历史开局与新开局，并与自定义开局界面实时抓拍/回填。</p>
        <div class="do-inline-row">
          <input class="do-input" data-preset-name spellcheck="false" placeholder="保存名称（留空用当前开局名）">
        </div>
        <div class="do-actions">
          <button class="do-btn primary" data-act="cs-save-current">💾 存当前开局</button>
          <button class="do-btn" data-act="cs-capture">📸 抓拍界面</button>
          <button class="do-btn" data-act="cs-import">⬆ 导入预设</button>
          <button class="do-btn" data-act="cs-export-all">⬇ 导出全部</button>
          <button class="do-btn ghost" data-act="cs-open-msg">🚪 开自定义开局</button>
          <button class="do-btn ghost" data-act="ar-refresh">↻ 刷新</button>
        </div>
        <label class="do-field" style="margin-top:8px"><span>筛选开局预设</span>
          <input class="do-input" data-preset-search spellcheck="false" placeholder="按预设名、主角名、种族或背景关键词搜索"></label>
        <div class="do-list" data-preset-list><p class="do-none">读取中…</p></div>
      </div>

      <div class="do-card">
        <div class="do-cardtitle">本机档案 <span class="do-tag">localStorage</span></div>
        <p class="do-hint">不依赖角色卡，浏览器/手机本地存最近 30 份开局；换卡也能随时载入或转存到自定义开局。</p>
        <div class="do-actions">
          <button class="do-btn" data-act="ar-save">📌 存一份</button>
          <button class="do-btn ghost" data-act="ar-refresh">↻ 刷新</button>
        </div>
        <div class="do-list" data-ar-list><p class="do-none">读取中…</p></div>
      </div>
    </section>

    <section class="do-pane" data-pane="lore" hidden>
      <div class="do-card do-lore-picker">
        <div class="do-lore-line">
          <strong>手动选择</strong>
          <label class="do-switch"><input type="checkbox" data-lore-auto checked> 同时自动挑选</label>
        </div>
        <p class="do-hint">勾选即保存。只想用自己选的条目，关闭自动挑选即可。</p>
        <div class="do-lore-searchbar">
          <input class="do-input" type="search" aria-label="搜索世界书条目" data-lore-search placeholder="搜索标题、书名或正文" spellcheck="false">
          <button type="button" class="do-btn" data-act="lore-reset-filters">重置筛选</button>
        </div>
        <div class="do-lore-filters">
          <select class="do-select" aria-label="世界书" data-lore-book></select>
          <select class="do-select" aria-label="分类" data-lore-prefix></select>
        </div>
        <div class="do-lore-line">
          <label class="do-switch"><input type="checkbox" data-lore-only-selected> 只看已选 <b data-lore-count>0</b></label>
          <button type="button" class="do-mini" data-act="lore-batch" disabled>全选匹配项</button>
        </div>
        <div class="do-lore-groups" data-lore-list><p class="do-none">正在读取世界书…</p></div>
        <div class="do-lore-line">
          <span class="do-hint" data-lore-status aria-live="polite">读取中…</span>
          <button type="button" class="do-mini" data-act="lore-refresh">重新读取</button>
        </div>
      </div>
      <details class="do-card do-lore-extra">
        <summary>自动挑选结果与排除</summary>
        <div class="do-actions">
          <button class="do-btn" data-act="lore-route-preview">重新预演</button>
          <button class="do-btn ghost" data-act="lore-route-clear-excluded">恢复被排除条目</button>
        </div>
        <div class="do-lore-route" data-lore-route-list></div>
      </details>
      <details class="do-card do-lore-extra">
        <summary>推荐与已存方案</summary>
        <div class="do-profile-box">
          <div class="do-inline-row">
            <input class="do-input" data-lore-profile-name spellcheck="false" placeholder="给当前世界书选择命名（留空自动编号）">
          </div>
          <div class="do-actions">
            <button class="do-btn primary" data-act="lore-profile-save">💾 存为方案</button>
            <button class="do-btn" data-act="lore-round-record">📌 记录本轮</button>
            <button class="do-btn" data-act="lore-recommend">使用建角推荐</button>
          </div>
          <div class="do-grid two" style="margin-top:8px">
            <label class="do-field"><span>已存方案 / 每轮快照</span>
              <select class="do-select" data-lore-profile-select></select></label>
            <div class="do-actions" style="align-items:flex-end">
              <button class="do-btn" data-act="lore-profile-load">载入选定</button>
              <button class="do-btn ghost" data-act="lore-profile-del">删除</button>
            </div>
          </div>
        </div>
      </details>
      <details class="do-card do-lore-extra">
        <summary>补充设定与字数预算</summary>
        <label class="do-field"><span>世界书字数预算（0 表示不限）</span>
          <input class="do-input" data-lore-budget type="number" min="0" step="1000" value="60000"></label>
        <label class="do-switch"><input type="checkbox" data-lore-strip checked> 发送时隐藏工坊元注释</label>
        <label class="do-field"><span>补充设定</span>
          <textarea class="do-input do-lore-manual" data-lore-manual rows="3" spellcheck="false" placeholder="临时补充需要遵守的设定"></textarea></label>
        <div class="do-actions">
          <button class="do-btn" data-act="lore-save">保存补充与预算</button>
          <button class="do-btn ghost" data-act="lore-clear">清空手选、补充和排除记录</button>
        </div>
      </details>
    </section>

    <section class="do-pane" data-pane="settings" hidden>
      <div class="do-set-head">
        <button class="do-btn ghost do-btn-tiny" data-act="settings-back">← 返回</button>
        <div class="do-cardtitle" style="margin:0">⚙ 设置</div>
        <span class="do-tag" data-settings-tag>接口 · 角色卡 · 提示词 · 数据 · 配色</span>
      </div>

      <div class="do-settabs" role="tablist">
        <button class="do-settab on" data-settab="api">接口</button>
        <button class="do-settab" data-settab="binding">角色卡绑定</button>
        <button class="do-settab" data-settab="prompts">提示词</button>
        <button class="do-settab" data-settab="export">数据出口</button>
        <button class="do-settab" data-settab="appearance">界面配色</button>
      </div>

      <div class="do-setpane on" data-setpane="api">
        <div class="do-card">
          <div class="do-cardtitle">模型接口 <span class="do-tag" data-provider>未配置（本地模板）</span></div>
          <p class="do-hint">AI 生成（完整开局 / 单项造物 / 世界书学习）都走这里配置的通道；也可在酒馆「API 连接」里存好预设后直接选用。</p>
          <label class="do-field"><span>调用通道</span>
            <select class="do-select" data-llm="mode">
              <option value="profile">酒馆连接预设（已保存的连接预设直连）</option>
              <option value="tavern">酒馆主 API（generateRaw，免填 Key）</option>
              <option value="openai">OpenAI 兼容接口（独立直连）</option>
            </select></label>
          <div data-llm-profile-box hidden>
            <label class="do-field"><span>选择酒馆已保存的连接预设</span>
              <select class="do-select" data-llm="profileId"></select></label>
            <label class="do-switch"><input type="checkbox" data-llm="profileIncludePreset"> 发送时附带该连接绑定的对话预设（生成 JSON 建议保持关闭）</label>
            <div class="do-actions" style="margin-top:6px">
              <button class="do-btn ghost" data-act="refresh-profiles">↻ 刷新酒馆连接预设</button>
              <span class="do-tag" data-profile-count>检测中…</span>
            </div>
            <p class="do-hint">直接复用酒馆「API 连接」里已保存的连接预设（URL / Key / 模型），无需手动重填密钥。</p>
          </div>
          <div data-llm-openai-box>
            <label class="do-field"><span>Base URL</span>
              <input class="do-input" data-llm="baseUrl" placeholder="https://api.deepseek.com/v1" spellcheck="false"></label>
            <label class="do-field"><span>Model</span>
              <input class="do-input" data-llm="model" placeholder="deepseek-chat" spellcheck="false"></label>
            <label class="do-field"><span>API Key</span>
              <input class="do-input" data-llm="apiKey" type="password" placeholder="sk-...（只存本机 localStorage）" spellcheck="false"></label>
          </div>
          <div class="do-grid two compact">
            <label class="do-field"><span>温度</span>
              <input class="do-input" data-llm="temperature" type="number" min="0" max="2" step="0.1" value="0.9"></label>
            <label class="do-field"><span>上限 tokens</span>
              <input class="do-input" data-llm="maxTokens" type="number" min="128" max="16384" step="64" value="2048"></label>
          </div>
          <div class="do-actions">
            <button class="do-btn primary" data-act="save-llm">保存</button>
            <button class="do-btn" data-act="test-llm">测试连接</button>
            <button class="do-btn ghost" data-act="clear-llm">清除</button>
          </div>
          <div class="do-status" data-llm-status></div>
        </div>
      </div>

      <div class="do-setpane" data-setpane="binding" hidden>
        <div class="do-card">
          <div class="do-cardtitle">世界书来源</div>
          <label class="do-field"><span>绑定角色卡</span>
            <select class="do-select" data-lore-bind-char></select>
          </label>
          <p class="do-hint" data-lore-bind-tag aria-live="polite"></p>
          <p class="do-hint">默认跟随当前聊天。指定角色卡后，手动选择和自动挑选都只读取这张卡的主世界书和附加世界书中已启用的条目。切换来源会移除范围外的勾选和排除记录。</p>
          <div class="do-actions"><button class="do-btn" data-act="lore-bind-current">恢复跟随当前卡</button></div>
        </div>
      </div>

      <div class="do-setpane" data-setpane="prompts" hidden>
        <div class="do-card">
          <div class="do-cardtitle">内置提示词管理 <span class="do-tag" data-prompt-tag>默认</span></div>
          <p class="do-hint">覆盖内置场景提示词（只存本机）；占位符 <code>{{...}}</code> 会由生成流程自动填充。</p>
          <label class="do-field"><span>选择场景提示词</span>
            <select class="do-select" data-prompt-id></select></label>
          <p class="do-hint" data-prompt-desc></p>
          <label class="do-field"><span>System 提示词</span>
            <textarea class="do-input do-prompt-ta" data-prompt-system rows="4" spellcheck="false"></textarea></label>
          <label class="do-field"><span>User 模板（保留 {{...}} 占位符）</span>
            <textarea class="do-input do-prompt-ta" data-prompt-user rows="5" spellcheck="false"></textarea></label>
          <div class="do-actions">
            <button class="do-btn primary" data-act="prompt-save">💾 保存提示词</button>
            <button class="do-btn ghost" data-act="prompt-reset">↺ 恢复默认</button>
          </div>
        </div>
      </div>

      <div class="do-setpane" data-setpane="export" hidden>
        <div class="do-card">
          <div class="do-cardtitle">数据出口</div>
          <p class="do-hint">把当前开局的产物拿去用：复制 stat_data YAML、世界书条目，或直接写入当前聊天变量。</p>
          <div class="do-actions">
            <button class="do-btn" data-act="copy-yaml">📋 stat_data YAML</button>
            <button class="do-btn" data-act="copy-entry">📋 世界书条目</button>
            <button class="do-btn" data-act="download">⬇ 下载 JSON</button>
            <button class="do-btn ghost" data-act="apply">⚡ 写入变量</button>
            <button class="do-btn ghost" data-act="repair-mvu-asc">🛠 修复当前聊天登神长阶</button>
          </div>
        </div>
      </div>

      <div class="do-setpane" data-setpane="appearance" hidden>
        <div class="do-card">
          <div class="do-cardtitle">界面配色 <span class="do-tag" data-theme-tag>跟随酒馆</span></div>
          <p class="do-hint">只改本扩展面板，不动酒馆整体主题。改动即时预览，点「保存配色」后长期生效（存本机）。</p>
          <label class="do-field"><span>配色模式</span>
            <select class="do-select" data-theme="mode">
              <option value="auto">跟随酒馆主题（默认）</option>
              <option value="dark">深色（夜航羊皮纸）</option>
              <option value="light">浅色（晨光羊皮纸）</option>
            </select></label>

          <div class="do-theme-row">
            <div class="do-theme-label">强调色 <span class="do-tag" data-theme-accent-tag>跟随酒馆</span></div>
            <div class="do-theme-controls">
              <input class="do-color" type="color" data-theme="accent" value="#c9a227" aria-label="强调色">
              <div class="do-swatches">
                ${UI_ACCENT_PRESETS.map(p => `<button type="button" class="do-swatch" data-act="theme-accent" data-accent="${p.color}" style="--sw:${p.color}" title="${esc(p.name)}"></button>`).join('')}
              </div>
              <button class="do-mini" data-act="theme-accent-auto">跟随酒馆</button>
            </div>
          </div>

          <div class="do-theme-row">
            <div class="do-theme-label">面板底色</div>
            <div class="do-theme-controls">
              <input class="do-color" type="color" data-theme="bg" value="#17161a" aria-label="面板底色">
              <span class="do-theme-value" data-theme-bg-value>#17161A</span>
              <button class="do-mini" data-act="theme-bg-auto">跟随模式</button>
              <span class="do-hint-inline">默认跟随当前模式的色板；自选后自动按明暗调整文字与描边。</span>
            </div>
          </div>

          <div class="do-theme-row">
            <div class="do-theme-label">文字颜色</div>
            <div class="do-theme-controls">
              <input class="do-color" type="color" data-theme="ink" value="#e6e0d4" aria-label="文字颜色">
              <span class="do-theme-value" data-theme-ink-value>#E6E0D4</span>
              <button class="do-mini" data-act="theme-ink-auto">跟随模式</button>
            </div>
          </div>

          <div class="do-actions">
            <button class="do-btn primary" data-act="save-theme">💾 保存配色</button>
            <button class="do-btn ghost" data-act="reset-theme">↺ 恢复默认</button>
          </div>
          <p class="do-hint" data-theme-status></p>
        </div>
      </div>
    </section>
  </div>

  <footer class="do-foot">
    <span data-foot-info>命定之诗与黄昏之歌 v4.3</span>
    <span class="do-foot-right">v${VERSION} · 手机端适配</span>
  </footer>
</div>
<div class="do-toast" hidden></div>`;
}

function setAiReviseStatus(text) {
  if (!UI.root) return;
  const tag = UI.root.querySelector('[data-ai-revise-tag]');
  if (tag) tag.textContent = text || '';
}

function toast(msg, ms) {
  const t = UI.els.toast;
  if (!t) return;
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { t.hidden = true; }, ms || 2400);
}

/* 手机端无弹窗阻塞：危险操作二次点击确认 */
function confirmTwice(key, btn, confirmLabel, onConfirm) {
  if (!btn) { onConfirm(); return; }
  if (btn.dataset.armed === key) {
    clearTimeout(UI.confirmTimers.get(key));
    UI.confirmTimers.delete(key);
    delete btn.dataset.armed;
    btn.classList.remove('armed');
    if (btn.dataset.origText != null) {
      btn.textContent = btn.dataset.origText;
      delete btn.dataset.origText;
    }
    onConfirm();
    return;
  }
  if (UI.confirmTimers.has(key)) {
    clearTimeout(UI.confirmTimers.get(key));
    UI.confirmTimers.delete(key);
  }
  const orig = btn.dataset.origText != null ? btn.dataset.origText : btn.textContent;
  btn.dataset.origText = orig;
  btn.dataset.armed = key;
  btn.textContent = confirmLabel || '再点确认';
  btn.classList.add('armed');
  const timer = setTimeout(() => {
    if (btn.isConnected && btn.dataset.armed === key) {
      delete btn.dataset.armed;
      btn.textContent = btn.dataset.origText != null ? btn.dataset.origText : orig;
      delete btn.dataset.origText;
      btn.classList.remove('armed');
    }
    UI.confirmTimers.delete(key);
  }, 3000);
  UI.confirmTimers.set(key, timer);
}

function summarizeSelectedContent(bundle, scope) {
  if (!bundle || !bundle.hero) return '';
  const h = bundle.hero || {};
  const allow = k => !scope || scope[k] !== false;
  const effN = obj => Object.keys((obj && obj.效果) || {}).length;
  const lines = [];
  if (allow('equipment')) {
    const arr = Object.entries(h.equipment || {});
    if (arr.length) {
      lines.push('装备：' + arr.map(([n, e]) => `${n}（${e.品质 || '普通'}${effN(e) ? `，${effN(e)} 效果` : ''}）`).join('、'));
    }
  }
  if (allow('skill')) {
    const arr = Object.entries(h.skills || {});
    if (arr.length) {
      lines.push('技能：' + arr.map(([n, s]) => `${n}（${s.品质 || '普通'}${effN(s) ? `，${effN(s)} 效果` : ''}）`).join('、'));
    }
  }
  if (allow('item')) {
    const arr = Object.entries(h.backpack || {});
    if (arr.length) {
      lines.push('道具：' + arr.map(([n, it]) => `${n}×${Number(it.数量) || 1}（${it.品质 || '普通'}）`).join('、'));
    }
  }
  if (allow('asset')) {
    const arr = Object.entries(h.assets || {});
    if (arr.length) {
      lines.push('资产：' + arr.map(([n, a]) => `${n}（${a.品质 || a.rarity || '普通'}，${a.类型 || '资产'}）`).join('、'));
    }
  }
  if (allow('partner')) {
    const arr = Object.entries(bundle.relations || {});
    if (arr.length) {
      lines.push('伙伴：' + arr.map(([n, p]) => `${n}（Lv.${p.等级 || 1}，${p.种族 || '人类'}）`).join('、'));
    }
  }
  if (allow('ascension')) {
    const a = h.登神长阶;
    if (a && a.是否开启) {
      lines.push(`登神长阶：神位「${a.神位 || '未填'}」，法则 ${Object.keys(a.法则 || {}).length} 条，要素 ${Object.keys(a.要素 || {}).length}，权能 ${Object.keys(a.权能 || {}).length}，神国「${(a.神国 && a.神国.名称) || '无'}」`);
    }
  }
  if (allow('background') && bundle.background && bundle.background.description) {
    lines.push('开局剧情：' + String(bundle.background.description).slice(0, 90));
  }
  return lines.length ? lines.join('\n').slice(0, 2600) : '';
}

function syncForgeRarityOptions() {
  if (!UI.root) return;
  const kindEl = UI.root.querySelector('[data-forge-kind]');
  const sel = UI.root.querySelector('[data-forge-rarity]');
  const field = UI.root.querySelector('[data-forge-rarity-field]');
  if (!kindEl || !sel) return;
  const kind = kindEl.value;
  const special = kind === 'partner' || kind === 'background';
  if (field) field.hidden = special;
  const fallback = { common: 5, uncommon: 20, rare: 35, epic: 80, legendary: 150, mythic: 300, only: 666 };
  const table = typeof CUSTOM_START_MIN_COSTS !== 'undefined'
    ? (kind === 'asset' ? CUSTOM_START_MIN_COSTS.asset : CUSTOM_START_MIN_COSTS.item)
    : fallback;
  const order = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'only'];
  const cur = sel.value || 'auto';
  sel.innerHTML = '<option value="auto">由 AI 自动决定</option>'
    + order.map(r => `<option value="${r}">${RARITY_CN[r] || r}（${table[r] != null ? table[r] : fallback[r]} 点）</option>`).join('');
  sel.value = cur === 'auto' || order.includes(cur) ? cur : 'auto';
}

function switchTab(name) {
  if (name === 'roll') name = 'edit';
  if (name === 'api') name = 'lore'; // 兼容 v2.4 及更早的调用
  const prev = UI.state.tab;
  UI.state.tab = name;
  UI.root.querySelectorAll('.do-tab').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  UI.root.querySelectorAll('.do-pane').forEach(p => {
    const on = p.dataset.pane === name;
    p.classList.toggle('on', on);
    p.hidden = !on;
  });
  const gear = UI.root.querySelector('[data-act="open-settings"]');
  if (gear) gear.classList.toggle('on', name === 'settings');
  if (prev === 'settings' && name !== 'settings') {
    /* 离开设置页：丢弃未保存的配色预览 */
    setThemeDraft(null);
    applyUITheme();
  }
  if (name === 'archive') renderArchiveTab();
  if (name === 'edit') {
    renderEdit(UI.state.bundle);
    if (UI.state.editSub === 'zaowu') runUiAsync(renderZaowuSubTab());
  }
  if (name === 'lore') runUiAsync(renderLoreTab());
  if (name === 'settings') {
    setThemeDraft(Object.assign({}, uiTheme));
    applyUITheme();
    renderConnectionProfilesSelect();
    fillLlmForm();
    renderPromptsPanel();
    fillThemeForm();
    switchSettingsSub(UI.state.settingsSub);
  }
}

function switchSettingsSub(sub) {
  if (!UI.root) return;
  if (!['api', 'binding', 'prompts', 'export', 'appearance'].includes(sub)) sub = 'api';
  UI.state.settingsSub = sub;
  UI.root.querySelectorAll('[data-settab]').forEach(b => b.classList.toggle('on', b.dataset.settab === sub));
  UI.root.querySelectorAll('[data-setpane]').forEach(p => {
    const on = p.dataset.setpane === sub;
    p.classList.toggle('on', on);
    p.hidden = !on;
  });
  if (sub === 'binding') renderCardBinding();
  if (sub === 'prompts') renderPromptsPanel();
  if (sub === 'appearance') fillThemeForm();
}

function switchEditSub(sub) {
  UI.state.editSub = sub;
  UI.root.querySelectorAll('.do-subtab').forEach(b => b.classList.toggle('on', b.dataset.subtab === sub));
  UI.root.querySelectorAll('.do-subpane').forEach(p => {
    const on = p.dataset.subpane === sub;
    p.classList.toggle('on', on);
    p.hidden = !on;
  });
  if (sub === 'hero') renderEdit(UI.state.bundle);
  if (sub === 'zaowu') runUiAsync(renderZaowuSubTab());
}

function setBusy(on, btn) {
  UI.state.busy = !!on;
  if (btn && 'disabled' in btn) btn.disabled = !!on;
}

/* ---------- 30b_ui_edit.js ---------- */
/* 30b_ui_edit.js */
function attrBars(attrs) {
  return `<div class="do-attrs">${ATTR_KEYS.map(k => {
    const v = Number((attrs && attrs[k]) || 0) || 0;
    const pct = Math.max(0, Math.min(100, Math.round(v / 20 * 100)));
    return `<div class="do-attr">
      <div class="do-attr-top"><span>${esc(k)}</span><b>${v}</b></div>
      <div class="do-bar"><i style="width:${pct}%"></i></div>
    </div>`;
  }).join('')}</div>`;
}

function itemRow(name, meta, title) {
  return `<li${title ? ` title="${esc(title)}"` : ''}><span class="do-item-name">${esc(name)}</span><span class="do-item-meta">${esc(meta)}</span></li>`;
}

function renderSheet(b) {
  const host = UI.root.querySelector('.do-sheet');
  const empty = UI.root.querySelector('[data-pane="sheet"] .do-empty');
  if (!b) { host.hidden = true; if (empty) empty.hidden = false; return; }
  if (empty) empty.hidden = true;
  host.hidden = false;
  const h = b.hero;
  const eq = Object.entries(h.equipment || {});
  const sk = Object.entries(h.skills || {});
  const bp = Object.entries(h.backpack || {});
  const as = Object.entries(h.assets || {});
  const rels = Object.entries(b.relations || {});
  const mission = Object.entries(b.missions || {})[0];
  const talentName = h.talentLevel || (h.talent && h.talent.name) || '普通';
  const dp = Number(h.destinyPoints) || 0;
  const rp = h.reincarnationPoints != null ? Number(h.reincarnationPoints) : 1000;
  const heroTitle = h.name ? `${h.name} · ${h.raceName}` : `${h.raceName} · ${((h.identities && h.identities[0]) || (h.origin && h.origin.name) || '旅人')}`;
  host.innerHTML = `
    <div class="do-banner">
      <div class="do-banner-main">
        <div class="do-heroline">${esc(heroTitle)}</div>
        <div class="do-sub">${esc((h.identities || []).join('、') || '无籍人')}${h.jobs && h.jobs.length ? '｜' + esc(h.jobs.join('、')) : ''}</div>
      </div>
      <div class="do-tier">第${Number(h.tier) || 1}层级<span>Lv.${Number(h.level) || 1}</span></div>
    </div>

    <div class="do-meta">
      <span>天赋「${esc(talentName)}」</span>
      <span>·</span>
      <span>命定点数 ${dp}</span>
      <span>·</span>
      <span>转生点 ${rp}</span>
      <span>·</span>
      <span>${esc(h.genderLabel || (h.gender === 'female' ? '女' : '男'))} / ${Number(h.age) || 18}岁</span>
      <span>·</span>
      <span>${Number(h.money) || 0}Z${h.currency && h.currency !== 'Z' ? '（' + esc(h.currency) + '）' : ''}</span>
    </div>

    ${attrBars(h.attrs)}

    <div class="do-res">
      <div><span>HP</span><b>${Number(h.hp) || 0}</b></div>
      <div><span>MP</span><b>${Number(h.mp) || 0}</b></div>
      <div><span>SP</span><b>${Number(h.sp) || 0}</b></div>
    </div>

    <div class="do-sec"><h4>所在</h4><p>${esc(b.world.地点)}</p></div>
    <div class="do-sec"><h4>装备</h4>
      ${eq.length ? `<ul>${eq.map(([name, e]) => itemRow(name, `${e.类型}｜${(e.标签 && e.标签[0]) || ''}｜${e.品质}`)).join('')}</ul>` : '<p class="do-none">空手。</p>'}
    </div>
    <div class="do-sec"><h4>技能</h4>
      ${sk.length ? `<ul>${sk.map(([name, s]) => itemRow(name, `${s.类型}${s.消耗 ? '｜' + s.消耗 : ''}｜${s.品质}`)).join('')}</ul>` : '<p class="do-none">暂无技能。</p>'}
    </div>
    <div class="do-sec"><h4>行囊</h4>
      ${bp.length ? `<ul>${bp.map(([name, i]) => itemRow(name, `×${Number(i.数量) || 1}｜${i.类型}`)).join('')}</ul>` : '<p class="do-none">空空如也。</p>'}
    </div>
    ${as.length ? `<div class="do-sec"><h4>资产</h4><ul>${as.map(([name, a]) => itemRow(name, `${a.类型 || '资产'}｜${a.位置 || ''}`)).join('')}</ul></div>` : ''}
    ${rels.length ? `<div class="do-sec"><h4>伙伴/关系</h4><ul>${rels.map(([name, p]) => itemRow(name, `${p.种族 || ''}｜Lv.${Number(p.等级) || 1}｜好感 ${Number(p.好感度 ?? 0) || 0}`)).join('')}</ul></div>` : ''}
    ${(h.登神长阶 && h.登神长阶.是否开启) ? `<div class="do-sec"><h4>登神长阶</h4><ul>
      ${h.登神长阶.神位 ? itemRow('神位', h.登神长阶.神位) : ''}
      ${(h.登神长阶.神国 && (h.登神长阶.神国.名称 || h.登神长阶.神国.描述)) ? itemRow('神国 · ' + (h.登神长阶.神国.名称 || '未命名'), h.登神长阶.神国.描述 || '') : ''}
      ${Object.entries(h.登神长阶.法则 || {}).map(([n, eff]) => itemRow('法则', n, effectText(eff))).join('')}
      ${Object.entries(h.登神长阶.权能 || {}).map(([n, eff]) => itemRow('权能 · ' + n, effectText(eff))).join('')}
      ${Object.entries(h.登神长阶.要素 || {}).map(([n, eff]) => itemRow('要素 · ' + n, effectText(eff))).join('')}
      ${(!h.登神长阶.神位 && !(h.登神长阶.神国 && h.登神长阶.神国.名称) && !Object.keys(h.登神长阶.法则 || {}).length && !Object.keys(h.登神长阶.权能 || {}).length && !Object.keys(h.登神长阶.要素 || {}).length) ? '<li><span class="do-item-name">已开启</span><span class="do-item-meta">Lv.13+ 自动激活</span></li>' : ''}
    </ul></div>` : ''}
    ${(b.background && b.background.description) ? `<div class="do-sec"><h4>开局剧情</h4><p>${esc(b.background.description)}</p></div>` : ''}
    ${mission ? `<div class="do-sec"><h4>任务</h4><p class="do-mission"><b>${esc(mission[0])}</b><span>${esc(mission[1].详情)}</span><em>${esc(mission[1].奖励)}</em></p></div>` : ''}
    <div class="do-actions">
      <button class="do-btn primary" data-act="cs-save-current">💾 存自定义开局</button>
      <button class="do-btn" data-act="cs-apply-current">⚡ 回填界面</button>
      <button class="do-btn" data-act="goto-ai-revise">🪄 二次修改</button>
      <button class="do-btn" data-act="apply">⚡ 注入 MVU</button>
      <button class="do-btn ghost" data-act="repair-mvu-asc">🛠 修复聊天的登神长阶</button>
      <button class="do-btn" data-act="copy-yaml">📋 YAML</button>
      <button class="do-btn" data-act="copy-entry">📋 世界书</button>
      <button class="do-btn" data-act="download">⬇ JSON</button>
    </div>
    <details class="do-fold"><summary>数值验算</summary>
      <pre class="do-code">${esc([
        `规则源：${b.rules.core}`,
        `　　　　${b.rules.quality}`,
        `　　　　${b.rules.economy}`,
        `五维总和 ${b.checks.attrSum}（Lv.${h.level} / 第${h.tier}层级）`,
        `HP ${b.checks.hpFormula}`,
        `MP ${b.checks.mpFormula}`,
        `SP ${b.checks.spFormula}`,
        b.warnings.length ? '⚠ ' + b.warnings.join('\n⚠ ') : '✓ 全部通过',
      ].join('\n'))}</pre>
    </details>
  `;
}

/* ---------- 造物编辑 & 从造物库调取自主拼接 ---------- */
function effectText(effect) {
  return Object.entries(effect || {}).map(([k, v]) => k + ': ' + v).join('；');
}

function effectLines(effect) {
  return Object.entries(effect || {}).map(([k, v]) => k + ': ' + v).join('\n');
}

function parseEffectsText(text) {
  const out = {};
  let anon = 0;
  String(text || '').split(/\r?\n/).forEach(line => {
    const s = line.trim();
    if (!s) return;
    const i = s.search(/[:：]/);
    if (i < 0) {
      anon += 1;
      out['效果' + (anon > 1 ? anon : '')] = s;
    } else {
      const k = s.slice(0, i).trim() || '效果';
      const v = s.slice(i + 1).trim();
      if (v) out[k] = v;
    }
  });
  return Object.keys(out).length ? out : { 效果: '无' };
}

function parseEffect(text) {
  const raw = String(text || '').trim();
  if (!raw) return { 效果: '无' };
  const normalized = raw
    .replace(/\s*；\s*/g, '\n')
    .replace(/\s*;\s*(?=[^;\n]+[:：])/g, '\n');
  if (normalized.includes('\n')) return parseEffectsText(normalized);
  const i = raw.search(/[:：]/);
  if (i < 0) return { 效果: raw };
  return { [raw.slice(0, i).trim() || '效果']: raw.slice(i + 1).trim() };
}

function editInput(label, path, value, type) {
  return `<label class="do-field"><span>${esc(label)}</span>
    <input class="do-input" type="${type || 'text'}" data-path="${esc(path)}" value="${esc(value)}"
      ${type === 'number' ? 'min="0"' : ''} spellcheck="false"></label>`;
}

/* ---------- 五维加点：原版自定义开局「基础点 + 升级点」 ---------- */
function attrBudgetInfo(heroInput) {
  const root = UI.root;
  const h = heroInput || (UI.state.bundle && UI.state.bundle.hero) || {};
  const lvEl = !heroInput && root ? root.querySelector('[data-path="hero.level"]') : null;
  const talEl = !heroInput && root ? root.querySelector('[data-path="hero.talent"]') : null;
  const level = Math.max(1, Math.min(25, Number(heroInput ? h.level : (lvEl ? lvEl.value : h.level)) || 1));
  const talentId = heroInput
    ? ((h.talent && h.talent.id) || h.talentLevel || 'cs_putong')
    : ((talEl && talEl.value) || (h.talent && h.talent.id) || h.talentLevel || 'cs_putong');
  const talent = typeof resolveTalentSpec === 'function' ? resolveTalentSpec(talentId) : { name: '普通', points: 22 };
  const baseBudget = Number(talent.points != null ? talent.points : talent.max) || 20;
  const tierBonus = typeof tierOf === 'function' ? tierOf(level).t - 1 : 0;
  const allocBudget = Math.max(0, level - 1);
  return {
    level,
    talent,
    baseBudget,
    allocBudget,
    tierBonus,
    cap: Math.min(20, 6 + tierBonus + allocBudget),
  };
}

function normalizeAttrAllocation(baseIn, allocIn, info) {
  const base = {};
  const alloc = {};
  ATTR_KEYS.forEach(k => {
    base[k] = Math.max(0, Math.min(6, Math.round(Number(baseIn && baseIn[k]) || 0)));
    alloc[k] = Math.max(0, Math.round(Number(allocIn && allocIn[k]) || 0));
  });
  let baseSum = ATTR_KEYS.reduce((s, k) => s + base[k], 0);
  let allocSum = ATTR_KEYS.reduce((s, k) => s + alloc[k], 0);
  while (baseSum > info.baseBudget) {
    const k = ATTR_KEYS.filter(x => base[x] > 0).sort((a, b) => base[b] - base[a])[0];
    if (!k) break;
    base[k] -= 1;
    baseSum -= 1;
  }
  while (allocSum > info.allocBudget) {
    const k = ATTR_KEYS.filter(x => alloc[x] > 0).sort((a, b) => alloc[b] - alloc[a])[0];
    if (!k) break;
    alloc[k] -= 1;
    allocSum -= 1;
  }
  ATTR_KEYS.forEach(k => {
    while (base[k] + info.tierBonus + alloc[k] > info.cap && alloc[k] > 0) alloc[k] -= 1;
  });
  ATTR_KEYS.forEach(k => {
    while (base[k] + info.tierBonus + alloc[k] > info.cap && base[k] > 0) base[k] -= 1;
  });
  return { base, alloc };
}

function deriveAttrAllocation(h, info) {
  const base = {};
  const alloc = {};
  ATTR_KEYS.forEach(k => {
    const final = Math.max(0, Math.round(Number(h.attrs && h.attrs[k]) || 0));
    let b = Number(h.base && h.base[k]);
    let a = Number(h.alloc && h.alloc[k]);
    if (!Number.isFinite(b)) b = Math.max(0, Math.min(6, final - info.tierBonus));
    if (!Number.isFinite(a)) a = Math.max(0, final - info.tierBonus - b);
    base[k] = b;
    alloc[k] = a;
  });
  return normalizeAttrAllocation(base, alloc, info);
}

function renderAttrAllocRows(h) {
  const info = attrBudgetInfo(h);
  const { base, alloc } = deriveAttrAllocation(h, info);
  return ATTR_KEYS.map(k => {
    const final = base[k] + info.tierBonus + alloc[k];
    const attr = esc(k);
    return `<div class="do-alloc-row" data-attr-row="${attr}">
      <span class="do-alloc-name">${attr}</span>
      <div class="do-alloc-step">
        <button type="button" class="do-stepbtn" data-act="attr-base-minus" data-attr="${attr}" aria-label="减少${attr}基础点">−</button>
        <b data-alloc-base data-value="${base[k]}">${base[k]}</b>
        <button type="button" class="do-stepbtn" data-act="attr-base-plus" data-attr="${attr}" aria-label="增加${attr}基础点">＋</button>
      </div>
      <div class="do-alloc-step">
        <button type="button" class="do-stepbtn" data-act="attr-alloc-minus" data-attr="${attr}" aria-label="减少${attr}升级点">−</button>
        <b data-alloc-alloc data-value="${alloc[k]}">${alloc[k]}</b>
        <button type="button" class="do-stepbtn" data-act="attr-alloc-plus" data-attr="${attr}" aria-label="增加${attr}升级点">＋</button>
      </div>
      <b class="do-alloc-final" data-alloc-final>${final}</b>
      <input type="hidden" data-path="hero.attrs.${attr}" value="${final}">
    </div>`;
  }).join('');
}

function readAttrAllocation() {
  if (!UI.root) return null;
  const rows = UI.root.querySelectorAll('[data-attr-row]');
  if (!rows.length) return null;
  const base = {};
  const alloc = {};
  rows.forEach(row => {
    const k = row.dataset.attrRow;
    if (!ATTR_KEYS.includes(k)) return;
    const b = row.querySelector('[data-alloc-base]');
    const a = row.querySelector('[data-alloc-alloc]');
    base[k] = Math.max(0, Math.round(Number(b && b.dataset.value) || 0));
    alloc[k] = Math.max(0, Math.round(Number(a && a.dataset.value) || 0));
  });
  return { base, alloc };
}

function writeAttrAllocation(base, alloc) {
  if (!UI.root) return;
  ATTR_KEYS.forEach(k => {
    const row = UI.root.querySelector(`[data-attr-row="${k}"]`);
    if (!row) return;
    const b = row.querySelector('[data-alloc-base]');
    const a = row.querySelector('[data-alloc-alloc]');
    if (b) b.dataset.value = String(base[k]);
    if (a) a.dataset.value = String(alloc[k]);
  });
}

function refreshAttrAllocation() {
  if (!UI.root) return null;
  const rows = UI.root.querySelectorAll('[data-attr-row]');
  if (!rows.length) return null;
  const info = attrBudgetInfo();
  const cur = readAttrAllocation();
  if (!cur) return null;
  const norm = normalizeAttrAllocation(cur.base, cur.alloc, info);
  const baseUsed = ATTR_KEYS.reduce((s, k) => s + norm.base[k], 0);
  const allocUsed = ATTR_KEYS.reduce((s, k) => s + norm.alloc[k], 0);
  const baseLeft = info.baseBudget - baseUsed;
  const allocLeft = info.allocBudget - allocUsed;

  rows.forEach(row => {
    const k = row.dataset.attrRow;
    if (!ATTR_KEYS.includes(k)) return;
    const final = norm.base[k] + info.tierBonus + norm.alloc[k];
    const bEl = row.querySelector('[data-alloc-base]');
    const aEl = row.querySelector('[data-alloc-alloc]');
    const fEl = row.querySelector('[data-alloc-final]');
    const hidden = row.querySelector('[data-path^="hero.attrs."]');
    if (bEl) { bEl.dataset.value = String(norm.base[k]); bEl.textContent = norm.base[k]; }
    if (aEl) { aEl.dataset.value = String(norm.alloc[k]); aEl.textContent = norm.alloc[k]; }
    if (fEl) fEl.textContent = final;
    if (hidden) hidden.value = String(final);
    const setDisabled = (act, disabled) => {
      const btn = row.querySelector(`[data-act="${act}"]`);
      if (btn) btn.disabled = !!disabled;
    };
    setDisabled('attr-base-minus', norm.base[k] <= 0);
    setDisabled('attr-base-plus', norm.base[k] >= 6 || baseLeft <= 0 || final >= info.cap);
    setDisabled('attr-alloc-minus', norm.alloc[k] <= 0);
    setDisabled('attr-alloc-plus', allocLeft <= 0 || final >= info.cap);
  });

  const setText = (sel, value) => {
    const el = UI.root.querySelector(sel);
    if (el) el.textContent = value;
  };
  setText('[data-alloc-base-used]', baseUsed);
  setText('[data-alloc-base-total]', info.baseBudget);
  setText('[data-alloc-base-left]', Math.max(0, baseLeft));
  setText('[data-alloc-alloc-used]', allocUsed);
  setText('[data-alloc-alloc-total]', info.allocBudget);
  setText('[data-alloc-alloc-left]', Math.max(0, allocLeft));
  setText('[data-alloc-tier]', '+' + info.tierBonus);

  return { info, base: norm.base, alloc: norm.alloc, baseUsed, allocUsed, baseLeft, allocLeft };
}

function adjustAttrAllocation(layer, attr, delta) {
  if (!UI.root || !ATTR_KEYS.includes(attr)) return;
  const info = attrBudgetInfo();
  const cur = readAttrAllocation();
  if (!cur) return;
  const baseUsed = ATTR_KEYS.reduce((s, k) => s + cur.base[k], 0);
  const allocUsed = ATTR_KEYS.reduce((s, k) => s + cur.alloc[k], 0);
  if (layer === 'base') {
    if (delta > 0 && (cur.base[attr] >= 6 || baseUsed >= info.baseBudget)) return;
    if (delta < 0 && cur.base[attr] <= 0) return;
    cur.base[attr] += delta;
  } else {
    const final = cur.base[attr] + info.tierBonus + cur.alloc[attr];
    if (delta > 0 && (allocUsed >= info.allocBudget || final >= info.cap)) return;
    if (delta < 0 && cur.alloc[attr] <= 0) return;
    cur.alloc[attr] += delta;
  }
  writeAttrAllocation(cur.base, cur.alloc);
  updateEditStats();
}

function autoFillAttrAllocation() {
  const info = attrBudgetInfo();
  const cur = readAttrAllocation();
  if (!cur) return;
  let baseSum = ATTR_KEYS.reduce((s, k) => s + cur.base[k], 0);
  let allocSum = ATTR_KEYS.reduce((s, k) => s + cur.alloc[k], 0);
  let guard = 0;
  while (baseSum < info.baseBudget && guard++ < 300) {
    const open = ATTR_KEYS.filter(k => cur.base[k] < 6)
      .sort((a, b) => cur.base[a] - cur.base[b] || ATTR_KEYS.indexOf(a) - ATTR_KEYS.indexOf(b));
    if (!open.length) break;
    cur.base[open[0]] += 1;
    baseSum += 1;
  }
  guard = 0;
  while (allocSum < info.allocBudget && guard++ < 300) {
    const open = ATTR_KEYS.filter(k => cur.base[k] + info.tierBonus + cur.alloc[k] < info.cap)
      .sort((a, b) => (cur.base[a] + cur.alloc[a]) - (cur.base[b] + cur.alloc[b]) || ATTR_KEYS.indexOf(a) - ATTR_KEYS.indexOf(b));
    if (!open.length) break;
    cur.alloc[open[0]] += 1;
    allocSum += 1;
  }
  writeAttrAllocation(cur.base, cur.alloc);
  updateEditStats();
}


function editRowHtml(kind, name, it) {
  it = it || {};
  const effects = (it.效果 && typeof it.效果 === 'object') ? it.效果 : {};
  const effectCount = Object.keys(effects).length;
  const rows = Math.max(2, Math.min(8, effectCount || 2));
  const typeLabel = kind === 'skills' ? '技能' : kind === 'backpack' ? '道具' : '装备';
  const metaParts = [];
  if (it.类型) metaParts.push(it.类型);
  if (effectCount) metaParts.push(effectCount + ' 个效果');
  if (kind === 'backpack' && Number(it.数量) > 1) metaParts.push('×' + it.数量);
  return `<details class="do-editrow" data-list="${kind}" data-orig-name="${esc(name)}">
    <summary class="do-editrow-head">
      <span class="do-editrow-caret" aria-hidden="true">▸</span>
      <b class="do-editrow-name">${esc(name || ('未命名' + typeLabel))}</b>
      <span class="do-editrow-meta">${esc(metaParts.join(' · ') || typeLabel)}</span>
    </summary>
    <div class="do-editrow-body">
      <div class="do-grid two">
        <label class="do-field"><span>名称</span>
          <input class="do-input" data-field="name" value="${esc(name)}" spellcheck="false"></label>
        <label class="do-field"><span>类型</span>
          <input class="do-input" data-field="type" value="${esc(it.类型 || '')}" spellcheck="false"></label>
      </div>
      <label class="do-field"><span>效果（每行一条：效果名: 说明，共 ${effectCount} 条）</span>
        <textarea class="do-input do-effects-ta" data-field="effect" rows="${rows}" spellcheck="false"
          placeholder="例：锋锐: 固定伤害 +12">${esc(effectLines(effects))}</textarea></label>
      <label class="do-field"><span>描述</span>
        <input class="do-input" data-field="desc" value="${esc(it.描述 || '')}" spellcheck="false"></label>
      ${kind === 'backpack' ? `<label class="do-field"><span>数量</span><input class="do-input" type="number" min="1" data-field="qty" value="${Number(it.数量) || 1}"></label>` : ''}
      <div class="do-actions">
        <button type="button" class="do-mini danger" data-act="edit-del" data-list="${kind}" data-name="${esc(name)}">✕ 移除这件${typeLabel}</button>
      </div>
    </div>
  </details>`;
}

function editListRows(kind, label, obj) {
  const rows = Object.entries(obj || {}).map(([name, it]) => editRowHtml(kind, name, it)).join('');
  return `<div class="do-card">
    <div class="do-cardtitle">${esc(label)} <span class="do-tag">${Object.keys(obj || {}).length} 件</span></div>
    <p class="do-hint">点条目名称展开/收起；效果按条数分行显示，每行「效果名: 说明」。可从上方造物库拼接或手动添加。</p>
    <div class="do-editlist" data-editlist="${kind}">${rows || '<p class="do-none">暂未配置，可从造物库调取或手动添加。</p>'}</div>
    <div class="do-actions"><button class="do-btn ghost" data-act="edit-add" data-list="${kind}">＋ 手动加一件</button></div>
  </div>`;
}

function syncSelectedVisibility() {
  if (!UI.root) return;
  const kind = UI.state.assembleKind || 'equipment';
  UI.root.querySelectorAll('[data-selected-kind]').forEach(el => {
    const on = el.dataset.selectedKind === kind;
    el.hidden = !on;
  });
}

async function renderAssembleSection() {
  if (!UI.root) return;
  const reqSeq = ++_assembleReqSeq;
  syncSelectedVisibility();
  const listEl = UI.root.querySelector('[data-assemble-list]');
  if (!listEl) return;
  const libRes = typeof zaowuListLibrary === 'function'
    ? await zaowuListLibrary()
    : { ok: false, reason: '造物库未就绪', library: {} };
  if (reqSeq !== _assembleReqSeq || !UI.root) return;

  const lib = libRes.library || {};
  const ascRes = typeof zaowuListAscensionLibrary === 'function'
    ? await zaowuListAscensionLibrary()
    : { ok: false, reason: '收藏库未就绪', entries: [] };
  if (reqSeq !== _assembleReqSeq || !UI.root) return;
  const ascEntries = ascRes.entries || [];
  UI.root.querySelectorAll('[data-assemble-kind]').forEach(btn => {
    const k = btn.dataset.assembleKind;
    const cnt = k === 'ascension' ? ascEntries.length : (lib[k] || []).length;
    btn.classList.toggle('on', k === UI.state.assembleKind);
    const label = k === 'partner' ? '伙伴(可选)' : (k === 'background' ? '剧情' : (k === 'ascension' ? '登神长阶' : ZAOWU_LABELS[k]));
    btn.textContent = `${label}(${cnt})`;
  });

  const kind = UI.state.assembleKind;
  const q = UI.state.assembleSearch.trim().toLowerCase();

  if (kind === 'ascension') {
    if (!ascRes.ok) {
      listEl.innerHTML = `<p class="do-none">${esc(ascRes.reason || '读取登神长阶收藏库失败')}</p>`;
      return;
    }
    const filtered = ascEntries.filter(e => !q || JSON.stringify(e.payload).toLowerCase().includes(q));
    if (!filtered.length) {
      listEl.innerHTML = `<p class="do-none">${q ? '没有匹配的登神长阶。' : '登神长阶收藏库还是空的；在下方的「登神长阶」栏填好后点「收藏当前登神长阶」。'}</p>`;
      return;
    }
    const b = UI.state.bundle;
    listEl.innerHTML = filtered.map(entry => {
      const p = entry.payload || {};
      const inOpening = typeof isAscensionInBundle === 'function' ? isAscensionInBundle(b, p, entry.id) : false;
      const lawN = Object.keys(p.法则 || {}).length;
      const elemN = Object.keys(p.要素 || {}).length;
      const authN = Object.keys(p.权能 || {}).length;
      const kingdom = p.神国 && p.神国.名称 ? p.神国.名称 : '无神国';
      return `
        <div class="do-zw-card" data-assemble-entry="${esc(entry.id)}">
          <div class="do-zw-head">
            <b class="do-zw-title">${esc(p.name || '登神长阶')}</b>
            <div class="do-zw-badges">
              <em class="do-badge do-badge-base">登神长阶</em>
              ${p.神位 ? `<em class="do-badge do-badge-custom">${esc(p.神位)}</em>` : ''}
            </div>
          </div>
          <div class="do-zw-meta">神位：${esc(p.神位 || '未填')} · 法则 ${lawN} · 要素 ${elemN} · 权能 ${authN} · 神国：${esc(kingdom)}</div>
          <div class="do-zw-acts">
            <button class="do-mini ${inOpening ? 'armed' : 'primary'}" data-act="${inOpening ? 'assemble-remove' : 'assemble-add'}" data-kind="ascension" data-id="${esc(entry.id)}" data-name="${esc(p.name || '登神长阶')}">${inOpening ? '✓ 已拼入（点击移出）' : '＋ 拼入开局'}</button>
          </div>
        </div>`;
    }).join('');
    return;
  }

  if (!libRes.ok) {
    listEl.innerHTML = `<p class="do-none">${esc(libRes.reason || '未读取到造物库')}；请先去「造物库 & AI 生成」生成或收藏条目。</p>`;
    return;
  }

  const entries = lib[kind] || [];
  const filtered = entries.filter(e => !q || JSON.stringify(e.payload).toLowerCase().includes(q));

  if (!filtered.length) {
    listEl.innerHTML = `<p class="do-none">${q ? '没有匹配的造物条目。' : `造物库暂无「${ZAOWU_LABELS[kind] || kind}」，可切到「造物库 & AI 生成」先用 AI 生成或从状态栏收藏。`}</p>`;
    return;
  }

  const b = UI.state.bundle;
  listEl.innerHTML = filtered.map(entry => {
    const p = entry.payload || {};
    const inOpening = typeof isZaowuInBundle === 'function' ? isZaowuInBundle(b, kind, p, entry.id) : false;
    const rar = p.rarity ? (RARITY_CN[p.rarity] || p.rarity) : '';
    const typeLabel = kind === 'partner' ? (p.race || '') : (kind === 'asset' ? (p.类型 || '') : (p.type || ''));
    const effStr = (kind !== 'asset' && kind !== 'partner' && kind !== 'background' && p.effect) ? effectText(p.effect) : '';
    const desc = kind === 'partner' ? (p.backgroundInfo || p.personality || '') : (kind === 'asset' ? (p.描述 || '') : (p.description || ''));
    return `
      <div class="do-zw-card" data-assemble-entry="${esc(entry.id)}">
        <div class="do-zw-head">
          <b class="do-zw-title">${esc(p.name || '未命名')}</b>
          <div class="do-zw-badges">
            ${rar ? `<em class="do-badge do-badge-base">${esc(rar)}</em>` : ''}
            ${typeLabel ? `<em class="do-badge do-badge-custom">${esc(typeLabel)}</em>` : ''}
            ${p.cost != null ? `<em class="do-badge do-badge-dlc">${Number(p.cost) || 0} 点</em>` : ''}
          </div>
        </div>
        ${effStr ? `<div class="do-zw-meta">${esc(effStr)}</div>` : ''}
        ${desc ? `<div class="do-zw-desc">${esc(desc)}</div>` : ''}
        <div class="do-zw-acts">
          <button class="do-mini ${inOpening ? 'armed' : 'primary'}" data-act="${inOpening ? 'assemble-remove' : 'assemble-add'}" data-kind="${esc(kind)}" data-id="${esc(entry.id)}" data-name="${esc(p.name || '')}">${inOpening ? '✓ 已拼入（点击移出）' : '＋ 拼入开局'}</button>
        </div>
      </div>`;
  }).join('');
}

/* =============================================================
 * 地域快捷填充 · 聊天变量地理级联（poem_geo / poem_geo_east）
 * 变量缺失时自动回落到内置 REGIONS 单选；开局货币统一 Z
 * ============================================================= */
const GEO_UI = { sel: { l0: '', l1: '', l2: '', l3: '', l4: '' }, open: true };

function geoRootDisplay(n) {
  return (n && n.level === 0 && n.name === '大陆' && n.rootAlias) ? n.rootAlias : (n ? n.name : '');
}

function geoOptionList(model, uids, selUid, emptyLabel) {
  const opts = [];
  if (emptyLabel != null) opts.push(`<option value="">${esc(emptyLabel)}</option>`);
  (uids || []).forEach(uid => {
    const n = model.nodes.get(uid);
    if (!n) return;
    const mark = n.imp >= 3 ? '★' : (n.imp >= 2 ? '·' : '');
    opts.push(`<option value="${esc(uid)}"${uid === selUid ? ' selected' : ''}>${mark}${esc(geoRootDisplay(n))}</option>`);
  });
  return opts.join('');
}

function geoCascadeHtml(model) {
  const titles = ['大陆', '势力 / 区域', '地块 / 行省', '城镇 / 据点', '子场所'];
  const empties = ['— 选择大陆 —', '（不限定）', '（不限定）', '（不限定）', '（不限定）'];
  let html = '';
  let parent = '';
  for (let i = 0; i < 5; i++) {
    if (i > 0 && !parent) break;
    const kids = geoChildren(model, parent);
    if (i > 0 && !kids.length) break;
    const cur = GEO_UI.sel['l' + i];
    const selUid = (cur && model.nodes.has(cur) && kids.indexOf(cur) >= 0) ? cur : (i === 0 ? (kids[0] || '') : '');
    html += `<select class="do-select do-geo-sel" data-geo-level="${i}" title="${titles[i]}">${geoOptionList(model, kids, selUid, empties[i])}</select>`;
    parent = selUid;
  }
  return html;
}

function renderGeoQuickFill(b) {
  const model = ensureGeoModel(false);
  const openAttr = GEO_UI.open ? ' open' : '';
  const placeInput = editInput('世界·地点', 'world.地点', (b && b.world && b.world.地点) || '');
  if (!model.ok) {
    const regionOptions = REGIONS.map(r => `<option value="${esc(r.id)}"${b && b.world && b.world.region && b.world.region.id === r.id ? ' selected' : ''}>${esc(r.大陆)}·${esc(r.势力)}</option>`).join('');
    return `
    <details class="do-fold do-geo-box" data-geo-box${openAttr}>
      <summary><span>地域快捷填充</span><button type="button" class="do-mini" data-act="geo-refresh">↻ 变量</button></summary>
      <div class="do-field"><span>地点选择（内置地域）</span>
        <select class="do-select" data-region-quick><option value="">— 选择地域填入地点 —</option>${regionOptions}</select></div>
      ${placeInput}
      <p class="do-hint">当前对话没有可读的 poem_geo / poem_geo_east 变量：打开带「地理注入」脚本的聊天后再点「↻ 变量」，即可改从两大洲 200+ 真实地点逐级选择；「世界·地点」也支持直接手动填写。</p>
    </details>`;
  }
  return `
    <details class="do-fold do-geo-box" data-geo-box${openAttr}>
      <summary><span>地域快捷填充</span><button type="button" class="do-mini" data-act="geo-refresh">↻ 变量</button></summary>
      <div class="do-field"><span>地点选择（逐级下拉）</span>
        <div class="do-geo-row">${geoCascadeHtml(model)}</div></div>
      ${placeInput}
    </details>`;
}

function refreshGeoBox() {
  if (!UI.root) return;
  const box = UI.root.querySelector('[data-geo-box]');
  if (!box) return;
  box.outerHTML = renderGeoQuickFill(UI.state.bundle);
}

function applyGeoNode(uid) {
  const model = ensureGeoModel(false);
  const node = model.ok ? model.nodes.get(uid) : null;
  if (!node) return;
  const b = UI.state.bundle;
  if (!b) return;
  const place = geoPlaceString(model, uid);
  const meta = geoRegionMeta(model, uid);
  b.world.region = meta;
  b.world.city = Array.isArray(meta.城市) ? (meta.城市[0] || '') : (meta.城市 || '');
  b.world.spot = Array.isArray(meta.场所) ? (meta.场所[0] || '') : (meta.场所 || '');
  b.world.地点 = place;
  b.hero.currency = 'Z';
  const locInp = UI.root ? UI.root.querySelector('[data-path="world.地点"]') : null;
  if (locInp) locInp.value = place;
  toast(`已填入地域「${node.name}」`, 2000);
}

function geoSetSelFromUid(model, uid) {
  const chain = geoChain(model, uid);
  GEO_UI.sel = {
    l0: chain[0] || '', l1: chain[1] || '', l2: chain[2] || '',
    l3: chain[3] || '', l4: chain[4] || '',
  };
}

function handleGeoCascadeChange(el) {
  const model = ensureGeoModel(false);
  if (!model.ok) return;
  const lv = Number(el.dataset.geoLevel);
  const sel = { l0: '', l1: '', l2: '', l3: '', l4: '' };
  for (let i = 0; i < lv; i++) {
    const prevEl = UI.root ? UI.root.querySelector(`[data-geo-level="${i}"]`) : null;
    sel['l' + i] = prevEl ? prevEl.value : '';
  }
  sel['l' + lv] = el.value;
  GEO_UI.sel = sel;
  if (el.value && lv >= 1) applyGeoNode(el.value);
  refreshGeoBox();
  const nextEl = UI.root ? UI.root.querySelector(`[data-geo-level="${lv}"]`) : null;
  if (nextEl && typeof nextEl.focus === 'function') nextEl.focus();
}

function renderEdit(b) {
  const host = UI.root.querySelector('[data-edit-body]');
  if (!host) return;
  if (!b) { host.innerHTML = '<p class="do-none">还没有开局配置，正在初始化…</p>'; return; }
  const h = b.hero;
  const talentKey = (h.talent && h.talent.id) || h.talentLevel || 'cs_putong';
  const originOptions = ORIGINS.map(o => `<option value="${esc(o.id)}">${esc(o.name)}（${esc(o.身份.join('、'))}）</option>`).join('');
  const genderList = typeof CUSTOM_START_GENDERS !== 'undefined' ? CUSTOM_START_GENDERS : ['男', '女', '自定义'];
  const curGenderLabel = h.genderLabel || (h.gender === 'female' ? '女' : '男');
  const genderOptions = genderList.map(g => `<option value="${esc(g)}"${g === curGenderLabel ? ' selected' : ''}>${esc(g)}</option>`).join('')
    + (genderList.includes(curGenderLabel) ? '' : `<option value="${esc(curGenderLabel)}" selected>${esc(curGenderLabel)}</option>`);
  const raceDataList = `<datalist id="do-race-datalist">${RACES.map(r => `<option value="${esc(r.name)}"></option>`).join('')}</datalist>`;

  const assetsEntries = Object.entries(h.assets || {});
  const relEntries = Object.entries(b.relations || {});

  host.innerHTML = `
    <div class="do-card">
      <div class="do-cardtitle">基础设定 · 命定点数 · 开局天赋</div>
      <div class="do-grid two">
        <label class="do-field"><span>开局天赋</span>
          <select class="do-select" data-path="hero.talent">${buildTalentOptionsHtml(talentKey)}</select></label>
        <label class="do-field"><span>等级（1-25）</span>
          <select class="do-select" data-path="hero.level">${buildLevelOptionsHtml(h.level)}</select></label>
      </div>
      <div class="do-grid two">
        ${editInput('命定点数（命运点数）', 'hero.destinyPoints', Number(h.destinyPoints) || 0, 'number')}
        ${editInput('转生点数（开局预算）', 'hero.reincarnationPoints', h.reincarnationPoints != null ? Number(h.reincarnationPoints) : 1000, 'number')}
      </div>
      <div class="do-budget-bar" data-edit-budget></div>
      <div class="do-grid two">
        <label class="do-field"><span>种族（可选或自填）</span>
          <input class="do-input" data-path="hero.raceName" list="do-race-datalist" value="${esc(h.raceName || '人类')}" spellcheck="false">${raceDataList}</label>
        <label class="do-field"><span>性别</span>
          <select class="do-select" data-path="hero.genderLabel">${genderOptions}</select></label>
      </div>
      <div class="do-grid two">
        ${editInput('年龄', 'hero.age', Number(h.age) || 18, 'number')}
        ${editInput('金钱 Z', 'hero.money', Number(h.money) || 0, 'number')}
      </div>
      ${renderGeoQuickFill(b)}
      <label class="do-field"><span>出身快捷填充</span>
        <select class="do-select" data-origin-quick><option value="">— 选择出身填入身份与职业 —</option>${originOptions}</select></label>
      <div class="do-grid two">
        ${editInput('身份（、分隔）', 'hero.identities', (h.identities || []).join('、'))}
        ${editInput('职业（、分隔）', 'hero.jobs', (h.jobs || []).join('、'))}
      </div>
    </div>

    <div class="do-card">
      <div class="do-cardtitle">五维属性（原版加点：基础点 + 升级点） <span class="do-tag" data-edit-sum></span></div>
      <div class="do-alloc-budget">
        <span>天赋基础点 <b data-alloc-base-used>0</b>/<b data-alloc-base-total>0</b>（剩余 <b data-alloc-base-left>0</b>）</span>
        <span>升级点 <b data-alloc-alloc-used>0</b>/<b data-alloc-alloc-total>0</b>（剩余 <b data-alloc-alloc-left>0</b>）</span>
        <span>层级加成 <b data-alloc-tier>+0</b></span>
      </div>
      <div class="do-alloc-table">
        <div class="do-alloc-head"><span>属性</span><span>基础点</span><span>升级点</span><span>最终</span></div>
        ${renderAttrAllocRows(h)}
      </div>
      <div class="do-actions">
        <button class="do-btn ghost" data-act="attr-autofill">剩余点自动分配</button>
      </div>
      <div class="do-res compact" data-edit-res>
        <div><span>HP</span><b>${h.hp}</b></div>
        <div><span>MP</span><b>${h.mp}</b></div>
        <div><span>SP</span><b>${h.sp}</b></div>
      </div>
      <p class="do-hint">基础点总和 = 天赋点数（每项 0-6），升级点总和 = 等级 - 1；最终 = 基础 + 层级加成 + 升级。改动实时计算 HP / MP / SP，点底部「应用修改」写入开局。</p>
    </div>

    <div class="do-card" data-assemble-box>
      <div class="do-cardtitle">📦 从造物库调取自主拼接
        <button type="button" class="do-mini" data-act="assemble-refresh" style="margin-left:auto">↻ 刷新库</button>
        <button type="button" class="do-mini primary" data-act="goto-zaowu-lib">✨ 去生成 / 管库</button>
      </div>
      <p class="do-hint">从「造物库 & AI 生成」中存入的装备、技能、道具、资产、伙伴或剧情，在此一键拼入当前开局；下方只显示当前所选分类的已选内容。</p>
      <div class="do-pillbar" data-assemble-kindbar style="margin-top:8px">
        <button class="do-pill on" data-assemble-kind="equipment">装备</button>
        <button class="do-pill" data-assemble-kind="skill">技能</button>
        <button class="do-pill" data-assemble-kind="item">道具</button>
        <button class="do-pill" data-assemble-kind="asset">资产</button>
        <button class="do-pill" data-assemble-kind="partner">伙伴(可选)</button>
        <button class="do-pill" data-assemble-kind="background">剧情</button>
        <button class="do-pill" data-assemble-kind="ascension">登神长阶</button>
      </div>
      <input class="do-input" data-assemble-search value="${esc(UI.state.assembleSearch)}" spellcheck="false" placeholder="搜索造物库条目名称或描述">
      <div class="do-assemble-list" data-assemble-list><p class="do-none">读取造物库中…</p></div>
    </div>

    <div class="do-selected-section" data-selected-kind="equipment">${editListRows('equipment', '已选装备', h.equipment)}</div>
    <div class="do-selected-section" data-selected-kind="skill">${editListRows('skills', '已选技能', h.skills)}</div>
    <div class="do-selected-section" data-selected-kind="item">${editListRows('backpack', '已选道具（背包）', h.backpack)}</div>

    <div class="do-selected-section" data-selected-kind="asset">
      <div class="do-card">
        <div class="do-cardtitle">已选资产 <span class="do-tag">${assetsEntries.length} 项</span></div>
        ${assetsEntries.length ? assetsEntries.map(([name, a]) => `
          <div class="do-partner-row">
            <div class="do-partner-main"><b>${esc(name)}</b><span>${esc(a.类型 || '资产')} · ${esc(a.位置 || '')} · ${esc(a.描述 || '')}</span></div>
            <div class="do-partner-acts"><button class="do-mini danger" data-act="edit-del-asset" data-name="${esc(name)}">✕ 移除</button></div>
          </div>`).join('') : '<p class="do-none">暂无资产，可从上方造物库「资产」调取。</p>'}
      </div>
    </div>

    <div class="do-selected-section" data-selected-kind="partner">
      <div class="do-card">
        <div class="do-cardtitle">伙伴 / 关系（可选，非必须） <span class="do-tag">${relEntries.length ? relEntries.length + ' 位' : '未添加'}</span></div>
        ${relEntries.length ? relEntries.map(([name, npc]) => `
          <div class="do-partner-row" data-partner-name="${esc(name)}">
            <div class="do-partner-main">
              <b>${esc(name)}</b>
              <span>${esc(npc.种族 || '人类')} · Lv.${Number(npc.等级) || 1}${npc.性格 ? ' · ' + esc(npc.性格) : ''}</span>
            </div>
            <div class="do-partner-acts">
              <span class="do-lbl">好感</span>
              <input class="do-input" type="number" data-rel-affinity="${esc(name)}" value="${Number(npc.好感度) || 0}">
              <button class="do-mini danger" data-act="edit-del-rel" data-name="${esc(name)}">✕ 移除</button>
            </div>
          </div>`).join('') : '<p class="do-none">当前未添加伙伴（关系不是必须的；如需伙伴可从上方造物库「伙伴(可选)」调取）。</p>'}
      </div>
    </div>

    <div class="do-selected-section" data-selected-kind="background">
      <div class="do-card">
        <div class="do-cardtitle">开局剧情背景（可选）</div>
        <textarea class="do-input" rows="3" data-path="background.description" spellcheck="false" placeholder="留空或从上方造物库「剧情」调取，也可直接写第二人称开局文本">${esc((b.background && b.background.description) || '')}</textarea>
      </div>
    </div>

    <div class="do-selected-section" data-selected-kind="ascension">
      ${renderAscensionCard(h.登神长阶, h.level)}
    </div>
  `;

  const json = UI.root.querySelector('[data-edit-json]');
  if (json) json.value = JSON.stringify(cleanBundle(b), null, 2);
  updateEditStats();
  renderAssembleSection();
  renderAscensionLibrary();
  syncForgeRarityOptions();
}

function formatAscensionEffectsText(effMap) {
  return Object.entries(effMap || {}).map(([k, v]) => `${k}: ${v}`).join('\n');
}

function parseAscensionEffectsText(text) {
  const out = {};
  String(text || '').split(/\r?\n/).forEach(line => {
    const s = line.trim();
    if (!s) return;
    const i = s.search(/[:：]/);
    if (i < 0) out['效果'] = out['效果'] ? `${out['效果']}；${s}` : s;
    else {
      const k = s.slice(0, i).trim() || '效果';
      const v = s.slice(i + 1).trim();
      if (v) out[k] = v;
    }
  });
  return Object.keys(out).length ? out : { 描述: '无' };
}

function ascRowHtml(slot, abName, effMap) {
  return `<div class="do-asc-row" data-asc-slot="${esc(slot)}">
    <input class="do-input" data-asc-name value="${esc(abName || '')}" placeholder="名称" spellcheck="false">
    <textarea class="do-input" data-asc-effects rows="2" placeholder="词条名: 效果说明（每行一条，自动存为纯字符串）" spellcheck="false">${esc(formatAscensionEffectsText(effMap))}</textarea>
    <button class="do-mini" data-act="asc-part-save" data-asc-slot="${esc(slot)}" title="单独收藏这条${esc(slot)}">⭐</button>
    <button class="do-mini danger" data-act="asc-del" title="移除">✕</button>
  </div>`;
}

function ascSlotHtml(slot, label, dict) {
  const entries = Object.entries(dict || {});
  return `<div class="do-asc-slot">
    <div class="do-asc-slot-head">
      <span>${esc(label)}（${entries.length}）</span>
      <button type="button" class="do-mini" data-act="asc-add" data-asc-slot="${esc(slot)}">＋ 加${esc(label)}</button>
    </div>
    <div data-asc-list="${esc(slot)}">
      ${entries.length ? entries.map(([n, m]) => ascRowHtml(slot, n, m)).join('') : '<p class="do-none">暂无</p>'}
    </div>
  </div>`;
}

function renderAscensionCard(rawAsc, level) {
  const asc = typeof normalizeAscension === 'function'
    ? normalizeAscension(rawAsc, level)
    : { 是否开启: Number(level) >= 13, 要素: {}, 权能: {}, 法则: {}, 神位: '', 神国: { 名称: '', 描述: '' } };
  const lvNum = Number(level) || 1;
  const isSeventhTier = lvNum >= 25;
  const summaryParts = [];
  if (asc.是否开启) summaryParts.push('已开启');
  if (Object.keys(asc.要素).length) summaryParts.push(`要素${Object.keys(asc.要素).length}`);
  if (Object.keys(asc.权能).length) summaryParts.push(`权能${Object.keys(asc.权能).length}`);
  if (Object.keys(asc.法则).length) summaryParts.push(`法则${Object.keys(asc.法则).length}`);
  if (isSeventhTier) {
    if (asc.神位) summaryParts.push(`神位:${asc.神位}`);
    if (asc.神国 && asc.神国.名称) summaryParts.push(`神国:${asc.神国.名称}`);
  }
  const badgeText = summaryParts.length ? summaryParts.join(' · ') : '未开启（Lv.13+ 自动启用）';
  const stageButtons = (typeof SEVENTH_TIER_STAGE_META !== 'undefined' ? SEVENTH_TIER_STAGE_META : []).map(
    s => `<button type="button" class="do-mini${s.id === 'new' ? ' primary' : ''}" data-act="asc-stage" data-stage="${esc(s.id)}" title="${esc(s.desc)}">▸ ${esc(s.label)}</button>`
  ).join('');

  return `
    <details class="do-fold do-card do-asc-card" data-asc-card open>
      <summary>✨ 登神长阶（Lv.13+ / Lv.25 严格 MVU Zod 格式） <span class="do-tag ${asc.是否开启 ? 'ok' : ''}">${esc(badgeText)}</span></summary>
      <p class="do-hint" style="margin-top:8px">注入 MVU 时自动规范为严格格式（叶子值纯字符串、<code>神国</code> 为 <code>{ 名称, 描述 }</code> 对象、剔除品质/类型/标签等非法字段），防止原版 25 级注入格式校验失败或丢失。</p>
      <div class="do-actions" style="margin-top:8px">
        ${stageButtons}
      </div>
      <p class="do-hint">点阶段按钮会先同步当前表单，再把等级设为 Lv.25、五维按硬顶 20 重新均摊，并填入该阶段的神位/法则/神国；填完可继续在下方微调。</p>
      ${lvNum >= 25 && (!asc.神位 || !Object.keys(asc.法则).length) ? '<p class="do-hint" style="color:var(--do-bad,#c0392b)">当前是 Lv.25 但神位或法则为空，严格 Zod 校验会视为不完整；点上方阶段按钮即可补齐。</p>' : ''}
      <label class="do-switch" style="margin-top:8px">
        <input type="checkbox" data-asc="是否开启"${asc.是否开启 ? ' checked' : ''}> 是否开启（Lv.13 及以上强制为开启）
      </label>
      <div data-asc-god-tier${isSeventhTier ? '' : ' hidden'}>
        <div class="do-grid two" style="margin-top:6px">
          <label class="do-field"><span>神位（第7层级/25级）</span>
            <input class="do-input" data-asc="神位" value="${esc(asc.神位 || '')}" placeholder="如：东方共主 / 无名旅神" spellcheck="false"></label>
          <label class="do-field"><span>神国名称</span>
            <input class="do-input" data-asc="神国.名称" value="${esc((asc.神国 && asc.神国.名称) || '')}" placeholder="如：静谧星海" spellcheck="false"></label>
        </div>
        <label class="do-field" style="margin-top:6px"><span>神国描述</span>
          <textarea class="do-input" rows="2" data-asc="神国.描述" placeholder="神国边界、法则规则与环境说明" spellcheck="false">${esc((asc.神国 && asc.神国.描述) || '')}</textarea></label>
        <div class="do-actions" style="margin-top:6px">
          <button class="do-btn ghost" data-act="asc-part-save-godhead">⭐ 单独收藏神位</button>
          <button class="do-btn ghost" data-act="asc-part-save-kingdom">⭐ 单独收藏神国</button>
        </div>
      </div>
      ${ascSlotHtml('要素', '要素', asc.要素)}
      ${ascSlotHtml('权能', '权能', asc.权能)}
      ${ascSlotHtml('法则', '法则', asc.法则)}

      <div class="do-asc-lib" data-asc-lib>
        <div class="do-cardtitle" style="margin-top:12px">👑 登神长阶收藏库 <span class="do-tag" data-asc-lib-count>读取中…</span></div>
        <p class="do-hint">整套收藏用于载入 / 拼入完整登神长阶；点每条要素 / 权能 / 法则右侧的 ⭐，或下方「收藏神位 / 收藏神国」，可把单个部件单独存进收藏库，之后按部件拼入，不会覆盖其它内容。</p>
        <div class="do-pillbar" data-asc-lib-kindbar>
          <button class="do-pill on" data-asc-lib-kind="all">全部</button>
          <button class="do-pill" data-asc-lib-kind="full">整套</button>
          <button class="do-pill" data-asc-lib-kind="element">要素</button>
          <button class="do-pill" data-asc-lib-kind="authority">权能</button>
          <button class="do-pill" data-asc-lib-kind="law">法则</button>
          <button class="do-pill" data-asc-lib-kind="kingdom">神国</button>
          <button class="do-pill" data-asc-lib-kind="godhead">神位</button>
        </div>
        <div class="do-actions">
          <button class="do-btn primary" data-act="asc-lib-save">💾 收藏当前登神长阶</button>
          <button class="do-btn ghost" data-act="asc-lib-save-chat">⭐ 收藏聊天中的主角登神长阶</button>
          <button class="do-btn ghost" data-act="asc-lib-new">＋ 新建空白</button>
          <button class="do-btn ghost" data-act="asc-lib-refresh">↻ 刷新收藏库</button>
        </div>
        <div class="do-list" data-asc-lib-list><p class="do-none">读取中…</p></div>
      </div>

      <div class="do-actions" style="margin-top:10px">
        <button class="do-btn" data-act="inject-asc-only">⚡ 只注入登神长阶</button>
        <button class="do-btn ghost" data-act="arm-asc-post">🕒 踏上旅程后自动补写</button>
        <button class="do-btn ghost" data-act="asc-save-native">💾 存为原版第七层级预设</button>
        <button class="do-btn ghost" data-act="asc-seventh-oneclick">✦ 补齐全套 Lv.25</button>
      </div>
      <p class="do-hint">「只注入」保留当前世界/任务/新闻/关系，只改 <code>stat_data.主角.登神长阶</code>；「踏上旅程后自动补写」会在原版建角写入 Lv.25 后自动合并登神长阶，避免被原版写空。</p>
    </details>
  `;
}

function readAscensionFromDom(level) {
  const ascCard = UI.root && UI.root.querySelector('[data-asc-card]');
  if (!ascCard || typeof normalizeAscension !== 'function') return null;
  const readSlot = slot => {
    const out = {};
    ascCard.querySelectorAll(`.do-asc-row[data-asc-slot="${slot}"]`).forEach(row => {
      const nm = (row.querySelector('[data-asc-name]') && row.querySelector('[data-asc-name]').value || '').trim();
      if (!nm) return;
      const effText = row.querySelector('[data-asc-effects]') ? row.querySelector('[data-asc-effects]').value : '';
      out[nm] = parseAscensionEffectsText(effText);
    });
    return out;
  };
  const isOpenEl = ascCard.querySelector('[data-asc="是否开启"]');
  const godHeadEl = ascCard.querySelector('[data-asc="神位"]');
  const kgNameEl = ascCard.querySelector('[data-asc="神国.名称"]');
  const kgDescEl = ascCard.querySelector('[data-asc="神国.描述"]');
  return normalizeAscension({
    是否开启: isOpenEl ? !!isOpenEl.checked : false,
    要素: readSlot('要素'),
    权能: readSlot('权能'),
    法则: readSlot('法则'),
    神位: godHeadEl ? godHeadEl.value : '',
    神国: {
      名称: kgNameEl ? kgNameEl.value : '',
      描述: kgDescEl ? kgDescEl.value : '',
    },
  }, level);
}

function ascensionLibraryPayloadFromBundle(bundle) {
  if (!bundle || !bundle.hero) return null;
  const asc = readAscensionFromDom(bundle.hero.level) || bundle.hero.登神长阶;
  const norm = typeof normalizeAscension === 'function' ? normalizeAscension(asc, bundle.hero.level) : asc;
  return {
    name: '登神长阶 · ' + (norm.神位 || (norm.神国 && norm.神国.名称) || '未命名'),
    level: bundle.hero.level,
    神位: norm.神位 || '',
    要素: norm.要素 || {},
    权能: norm.权能 || {},
    法则: norm.法则 || {},
    神国: { 名称: (norm.神国 && norm.神国.名称) || '', 描述: (norm.神国 && norm.神国.描述) || '' },
  };
}

async function findAscensionEntry(id) {
  if (typeof zaowuListAscensionLibrary !== 'function') return null;
  const res = await zaowuListAscensionLibrary();
  return (res.entries || []).find(e => e.id === id) || null;
}

function applyAscensionToBundle(bundle, payload) {
  if (!bundle || !bundle.hero || !payload) return null;
  const level = bundle.hero.level;
  bundle.hero.登神长阶 = normalizeAscension(payload, level);
  if (typeof ascensionToCustomStartStairway === 'function') {
    bundle.hero.stairway = ascensionToCustomStartStairway(bundle.hero.登神长阶, level);
  }
  if (typeof recalcHero === 'function') recalcHero(bundle);
  return bundle;
}

async function renderAscensionLibrary() {
  if (!UI.root) return;
  const host = UI.root.querySelector('[data-asc-lib-list]');
  if (!host) return;
  const countTag = UI.root.querySelector('[data-asc-lib-count]');
  const res = typeof zaowuListAscensionLibrary === 'function'
    ? await zaowuListAscensionLibrary()
    : { ok: false, reason: '收藏库未就绪', entries: [] };
  const entries = res.entries || [];
  const kindOf = entry => {
    const p = entry && entry.payload ? entry.payload : {};
    return p.part || 'full';
  };
  const kind = UI.state.ascLibKind || 'all';
  const fullN = entries.filter(e => kindOf(e) === 'full').length;
  const partN = entries.length - fullN;
  if (countTag) countTag.textContent = `${entries.length} 条（整套 ${fullN} / 部件 ${partN}）`;
  UI.root.querySelectorAll('[data-asc-lib-kind]').forEach(btn => {
    btn.classList.toggle('on', btn.dataset.ascLibKind === kind);
  });
  if (!res.ok) {
    host.innerHTML = `<p class="do-none">${esc(res.reason || '读取收藏库失败')}</p>`;
    return;
  }
  if (!entries.length) {
    host.innerHTML = '<p class="do-none">还没有收藏。整套可点「收藏当前登神长阶」；单个要素 / 权能 / 法则点对应行的 ⭐，神位 / 神国点下方对应按钮。</p>';
    return;
  }
  const filtered = kind === 'all' ? entries : entries.filter(e => kindOf(e) === kind);
  if (!filtered.length) {
    host.innerHTML = `<p class="do-none">该分类还没有收藏。${kind === 'full' ? '整套可用「收藏当前登神长阶」保存。' : '到上方对应行或按钮点 ⭐ 即可单独收藏。'}</p>`;
    return;
  }
  host.innerHTML = filtered.map(entry => {
    const p = entry.payload || {};
    if (p.part) {
      const label = typeof ascensionPartLabel === 'function' ? ascensionPartLabel(p.part) : p.part;
      let detail = '';
      if (p.part === 'kingdom') {
        detail = `神国：${p.kingdom && p.kingdom.名称 ? p.kingdom.名称 : '未命名'}${p.kingdom && p.kingdom.描述 ? ' · ' + p.kingdom.描述 : ''}`;
      } else if (p.part === 'godhead') {
        detail = `神位：${p.godhead || '未填'}`;
      } else {
        detail = `能力：${p.abilityName || '未命名'} · ${Object.entries(p.entries || {}).map(([k, v]) => k + ': ' + v).join('；')}`;
      }
      return `<div class="do-row do-asc-lib-row">
        <div class="do-row-main">
          <b>${esc(p.name || label)}</b>
          <span><em class="do-badge do-badge-custom">${esc(label)}</em>${p.owner ? ` 来源：${esc(p.owner)} ·` : ''} ${esc(detail)}</span>
        </div>
        <div class="do-row-acts">
          <button class="do-mini primary" data-act="asc-lib-apply-part" data-id="${esc(entry.id)}">＋ 拼入${esc(label)}</button>
          <button class="do-mini danger" data-act="asc-lib-del" data-id="${esc(entry.id)}">删除</button>
        </div>
      </div>`;
    }
    const lawN = Object.keys(p.法则 || {}).length;
    const elemN = Object.keys(p.要素 || {}).length;
    const authN = Object.keys(p.权能 || {}).length;
    const kingdom = p.神国 && p.神国.名称 ? p.神国.名称 : '无神国';
    return `<div class="do-row do-asc-lib-row">
      <div class="do-row-main">
        <b>${esc(p.name || '登神长阶')}</b>
        <span><em class="do-badge do-badge-base">整套</em>${p.owner ? ` 来源：${esc(p.owner)} ·` : ''} 神位：${esc(p.神位 || '未填')} · 法则 ${lawN} · 要素 ${elemN} · 权能 ${authN} · 神国：${esc(kingdom)}</span>
      </div>
      <div class="do-row-acts">
        <button class="do-mini" data-act="asc-lib-load" data-id="${esc(entry.id)}">载入编辑</button>
        <button class="do-mini primary" data-act="asc-lib-splice" data-id="${esc(entry.id)}">拼入开局</button>
        <button class="do-mini danger" data-act="asc-lib-del" data-id="${esc(entry.id)}">删除</button>
      </div>
    </div>`;
  }).join('');
}


function updateEditStats() {
  if (!UI.root) return;
  const allocState = refreshAttrAllocation();
  const attrs = {};
  let sum = 0;
  ATTR_KEYS.forEach(k => {
    const inp = UI.root.querySelector(`[data-path="hero.attrs.${k}"]`);
    const v = inp ? (Number(inp.value) || 0) : 0;
    attrs[k] = v;
    sum += v;
  });
  const lvEl = UI.root.querySelector('[data-path="hero.level"]');
  const level = Math.max(1, Math.min(25, Number(lvEl && lvEl.value) || 1));
  const talEl = UI.root.querySelector('[data-path="hero.talent"]');
  const talent = typeof resolveTalentSpec === 'function' ? resolveTalentSpec((talEl && talEl.value) || 'cs_putong') : { name: '普通', points: 22, cost: 100 };

  const godTierEls = UI.root.querySelectorAll('[data-asc-god-tier]');
  godTierEls.forEach(el => { el.hidden = level < 25; });

  const sumEl = UI.root.querySelector('[data-edit-sum]');
  if (sumEl) {
    const maxPts = talent.points != null ? talent.points : talent.max;
    const hardCap = typeof SEVENTH_TIER_HARD_CAP !== 'undefined' ? SEVENTH_TIER_HARD_CAP : 20;
    const over = level >= 25 ? ATTR_KEYS.filter(k => attrs[k] > hardCap) : [];
    const info = allocState ? allocState.info : attrBudgetInfo();
    const baseUsed = allocState ? allocState.baseUsed : 0;
    const allocUsed = allocState ? allocState.allocUsed : 0;
    const baseLeft = allocState ? Math.max(0, allocState.baseLeft) : 0;
    const allocLeft = allocState ? Math.max(0, allocState.allocLeft) : 0;
    sumEl.textContent = `总和 ${sum}（基础 ${baseUsed}/${maxPts} · 升级 ${allocUsed}/${info.allocBudget} · 层级 +${info.tierBonus * 5}）`
      + ((baseLeft || allocLeft) ? ` · 未分配 ${baseLeft} 基础 / ${allocLeft} 升级` : '')
      + (level >= 25 ? ` · 第七层级硬顶 ${hardCap}${over.length ? `（${over.join('/')} 超限）` : ' ✓'}` : '');
    sumEl.className = over.length ? 'do-tag bad' : 'do-tag';
  }

  const resEl = UI.root.querySelector('[data-edit-res]');
  if (resEl && typeof calcResources === 'function') {
    const res = calcResources(attrs, level);
    resEl.innerHTML = `
      <div><span>HP</span><b>${res.hp}</b></div>
      <div><span>MP</span><b>${res.mp}</b></div>
      <div><span>SP</span><b>${res.sp}</b></div>
    `;
  }

  const budgetEl = UI.root.querySelector('[data-edit-budget]');
  if (budgetEl && UI.state.bundle) {
    const rpEl = UI.root.querySelector('[data-path="hero.reincarnationPoints"]');
    const dpEl = UI.root.querySelector('[data-path="hero.destinyPoints"]');
    const raceEl = UI.root.querySelector('[data-path="hero.raceName"]');
    const idEl = UI.root.querySelector('[data-path="hero.identities"]');
    const rp = rpEl ? (Number(rpEl.value) || 0) : (Number(UI.state.bundle.hero.reincarnationPoints) || 1000);
    const dp = dpEl ? (Number(dpEl.value) || 0) : (Number(UI.state.bundle.hero.destinyPoints) || 0);
    const previewHero = Object.assign({}, UI.state.bundle.hero, {
      talent,
      raceName: raceEl ? raceEl.value.trim() : UI.state.bundle.hero.raceName,
      identities: idEl ? String(idEl.value).split(/[、,，]/).map(s => s.trim()).filter(Boolean) : UI.state.bundle.hero.identities,
      reincarnationPoints: rp,
    });
    const fakeBundle = Object.assign({}, UI.state.bundle, { hero: previewHero });
    const costInfo = typeof calcBundleTotalCost === 'function'
      ? calcBundleTotalCost(fakeBundle)
      : { baseCost: 0, itemsCost: 0, totalCost: 0, budget: rp, remaining: rp };
    budgetEl.innerHTML = `
      <span>命定点数：<b>${dp}</b></span>
      <span>天赋+种族+身份耗：<b>${costInfo.baseCost}</b></span>
      <span>造物条目耗：<b>${costInfo.itemsCost}</b></span>
      <span>剩余转生点：<b class="${costInfo.remaining < 0 ? 'bad' : ''}">${costInfo.remaining}</b></span>
    `;
  }
}

function setByPath(obj, path, value) {
  const parts = String(path).split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}

function rebuildEditList(kind, oldObj) {
  const rows = UI.root.querySelectorAll(`.do-editrow[data-list="${kind}"]`);
  const out = {};
  rows.forEach(row => {
    const field = f => row.querySelector(`[data-field="${f}"]`);
    const name = (field('name').value || '').trim();
    if (!name) return;
    // 用原始名称找回旧条目：改名时不会丢掉表单里没有的品质/费用/标签等字段。
    const origName = row.dataset.origName || name;
    const old = (oldObj && (oldObj[origName] || oldObj[name])) || {};
    const item = Object.assign({ 品质: '普通' }, old, {
      类型: (field('type').value || '').trim() || old.类型 || '杂项',
      效果: parseEffectsText(field('effect').value),
      描述: (field('desc').value || '').trim(),
    });
    if (kind === 'backpack') item.数量 = Math.max(1, Number(field('qty') && field('qty').value) || 1);
    if ((kind === 'equipment' || kind === 'skills' || kind === 'backpack')
      && typeof getLowestRarityCost === 'function') {
      const mapKind = kind === 'skills' ? 'skill' : (kind === 'backpack' ? 'item' : 'equipment');
      item.cost = getLowestRarityCost(mapKind, item);
    }
    // 同名条目不能互相覆盖：第二个起自动加「 · 2」「 · 3」后缀。
    let key = name;
    let n = 2;
    while (Object.prototype.hasOwnProperty.call(out, key)) {
      key = `${name} · ${n}`;
      n++;
    }
    out[key] = item;
  });
  return out;
}

function syncEditFieldsToBundle(b) {
  if (!b || !UI.root || !UI.root.querySelector('[data-edit-body] [data-path]')) return;
  refreshAttrAllocation();
  UI.root.querySelectorAll('[data-path]').forEach(el => {
    const path = el.dataset.path;
    if (/^(mission|relation|hook)\./.test(path)) return;
    if (path === 'hero.talent') {
      const spec = resolveTalentSpec(el.value);
      b.hero.talent = spec;
      b.hero.talentLevel = spec.name;
      b.hero.customStartRule = !!spec.isCustomStart || b.hero.customStartRule;
      if (b.options) b.options.talent = spec.id;
      return;
    }
    let val = el.value;
    if (el.type === 'number' || path === 'hero.level' || /^hero\.attrs\./.test(path)) val = Number(val) || 0;
    if (path === 'hero.level') val = Math.max(1, Math.min(25, val));
    if (path === 'hero.destinyPoints') val = Math.max(0, val);
    if (/^(hero\.identities|hero\.jobs)$/.test(path)) val = String(val).split(/[、,，]/).map(s => s.trim()).filter(Boolean);
    setByPath(b, path, val);
    if (path === 'hero.genderLabel') {
      b.hero.gender = /女|雌/.test(String(val)) ? 'female' : 'male';
    }
    if (path === 'hero.level' && b.options) b.options.level = val;
  });

  const allocState = readAttrAllocation();
  if (allocState) {
    b.hero.base = allocState.base;
    b.hero.alloc = allocState.alloc;
  }

  UI.root.querySelectorAll('[data-rel-affinity]').forEach(el => {
    const name = el.dataset.relAffinity;
    if (b.relations && b.relations[name]) {
      b.relations[name].好感度 = Number(el.value) || 0;
    }
  });

  b.hero.equipment = rebuildEditList('equipment', b.hero.equipment);
  b.hero.skills = rebuildEditList('skills', b.hero.skills);
  b.hero.backpack = rebuildEditList('backpack', b.hero.backpack);

  Object.entries(b.hero.skills).forEach(([, s]) => {
    if (!Array.isArray(s.标签) || !s.标签.length) s.标签 = ['精神', '自身', '功能'];
    if (!s.消耗) s.消耗 = '';
    if (!s.类型) s.类型 = '被动';
  });

  const asc = readAscensionFromDom(b.hero.level);
  if (asc) b.hero.登神长阶 = asc;
}

function applyEdit() {
  const b = UI.state.bundle;
  if (!b) { toast('先在「造物」初始化开局'); return; }
  syncEditFieldsToBundle(b);
  recalcHero(b);
  renderSheet(b);
  renderEdit(b);
  toast(b.warnings.length ? `已应用，有 ${b.warnings.length} 条校验提示` : '已应用修改，属性与点数已同步', 2800);
}

function applyEditJson() {
  const ta = UI.root.querySelector('[data-edit-json]');
  if (!ta) return;
  let next;
  try { next = JSON.parse(ta.value); }
  catch (e) { toast('JSON 解析失败：' + e.message, 3600); return; }
  if (!next || !next.world || !next.hero) { toast('至少要有 world / hero 两段'); return; }
  if (!next.hero.attrs) { toast('hero.attrs 不能为空'); return; }
  next.rules = next.rules || cloneJson(RULES.source);
  delete next.opening;
  recalcHero(next);
  UI.state.bundle = next;
  renderSheet(next);
  renderEdit(next);
  toast(next.warnings.length ? `已应用 JSON，${next.warnings.length} 条提示` : '已应用 JSON', 3000);
}

/* ---------- 30c_ui_panels.js ---------- */
/* 30c_ui_panels.js */
/* ---------- 分世界书 × 条目前缀自动分类 + 自动挑选 + 每轮选择保存 ---------- */
const LORE_UI = { books: [], book: '__all__', prefix: '__all__', info: null, limit: 60, autoKeys: new Set() };

function loreSelectedSet() {
  const set = new Set();
  (getLoreState().selected || []).forEach(x => set.add(x.book + '#' + Number(x.uid)));
  return set;
}

/** 当前界面的路由上下文：优先用工作台里的开局，加上 AI 构想输入框 */
function uiLoreContext() {
  const ideaEl = UI.root ? UI.root.querySelector('[data-ai-idea]') : null;
  const forgeKindEl = UI.root ? UI.root.querySelector('[data-forge-kind]') : null;
  const forgeKind = forgeKindEl && forgeKindEl.value;
  const task = (UI.state.editSub === 'zaowu' && forgeKind) ? forgeKind : 'opening';
  return buildLoreRouteContext({
    task,
    idea: (ideaEl && ideaEl.value) || '',
    bundle: UI.state.bundle || null,
  });
}

function currentAutoRoute() {
  if (getLoreState().auto === false || !LORE_UI.books.length) return null;
  try { return routeLoreFromBooks(LORE_UI.books, uiLoreContext(), {}); } catch (e) { return null; }
}

function findLoreEntry(book, uid) {
  const hit = (LORE_UI.books || []).find(b => b.name === book);
  return hit ? hit.entries.find(e => Number(e.uid) === Number(uid)) : null;
}

function loreSnapshotCount(snapshot) {
  const set = new Set();
  ((snapshot && snapshot.selected) || []).forEach(x => set.add(x.book + '#' + Number(x.uid)));
  const route = snapshot && snapshot.route;
  ((route && route.picked) || []).forEach(x => set.add(x.book + '#' + Number(x.uid)));
  return set.size;
}

function renderLoreProfilesSelect() {
  const sel = UI.root.querySelector('[data-lore-profile-select]');
  if (!sel) return;
  const profiles = listLoreProfiles();
  const rounds = listLoreRounds();
  const opts = ['<option value="">— 选择已保存方案或每轮快照 —</option>'];
  if (profiles.length) {
    opts.push('<optgroup label="命名方案">');
    profiles.forEach(p => {
      opts.push(`<option value="profile:${esc(p.id)}">[方案] ${esc(p.name)}（${loreSnapshotCount(p)} 条）</option>`);
    });
    opts.push('</optgroup>');
  }
  if (rounds.length) {
    opts.push('<optgroup label="每轮记录">');
    rounds.forEach(r => {
      opts.push(`<option value="round:${esc(r.id)}">[轮次] ${esc(r.name)}（${loreSnapshotCount(r)} 条）</option>`);
    });
    opts.push('</optgroup>');
  }
  sel.innerHTML = opts.join('');
}

function renderLorePrefixOptions() {
  const sel = UI.root.querySelector('[data-lore-prefix]');
  if (!sel) return;
  const counts = Object.create(null);
  const wantBook = LORE_UI.book;
  LORE_UI.books.forEach(b => {
    if (wantBook !== '__all__' && b.name !== wantBook) return;
    b.entries.forEach(e => {
      counts[e.category] = (counts[e.category] || 0) + 1;
    });
  });
  const cats = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  const total = cats.reduce((s, c) => s + counts[c], 0);
  const opts = [`<option value="__all__">全部分类（${total} 条）</option>`]
    .concat(cats.map(c => `<option value="${esc(c)}">${esc(c)}（${counts[c]}）</option>`));
  sel.innerHTML = opts.join('');
  if (LORE_UI.prefix !== '__all__' && !counts[LORE_UI.prefix]) LORE_UI.prefix = '__all__';
  sel.value = LORE_UI.prefix;
}

function filterLoreRows(books, selection, book, prefix, query, onlySelected) {
  const rows = [];
  let selectedCount = 0;
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  for (const b of books) {
    for (const e of b.entries) {
      const key = b.name + '#' + Number(e.uid);
      const checked = selection.has(key);
      if (checked) selectedCount++;
      if (onlySelected && !checked) continue;
      if (book !== '__all__' && b.name !== book) continue;
      if (prefix !== '__all__' && e.category !== prefix) continue;
      if (words.length) {
        const title = [b.name, e.category, e.subCategory, e.comment].join(' ').toLowerCase();
        let body;
        if (!words.every(word => title.includes(word) || (body ??= e.content.toLowerCase()).includes(word))) continue;
      }
      rows.push({ book: b.name, uid: e.uid, key, checked, entry: e });
    }
  }
  return { rows, selectedCount };
}

function loreResults() {
  return filterLoreRows(LORE_UI.books, loreSelectedSet(), LORE_UI.book, LORE_UI.prefix,
    UI.root.querySelector('[data-lore-search]').value, UI.state.loreOnlySelected);
}

function updateLoreControls({ rows, selectedCount }) {
  UI.root.querySelector('[data-lore-count]').textContent = selectedCount;
  const batch = UI.root.querySelector('[data-act="lore-batch"]');
  const all = rows.length && rows.every(r => r.checked);
  if (batch.dataset.armed) {
    clearTimeout(UI.confirmTimers.get(batch.dataset.armed));
    UI.confirmTimers.delete(batch.dataset.armed);
    delete batch.dataset.armed;
    delete batch.dataset.origText;
    batch.classList.remove('armed');
  }
  batch.disabled = !rows.length;
  batch.textContent = !rows.length ? '无匹配条目' : (all ? '取消勾选' : '全选') + '这 ' + rows.length + ' 条';
}

function resetLoreFilters(onlySelected) {
  LORE_UI.book = LORE_UI.prefix = '__all__';
  UI.state.loreOnlySelected = onlySelected;
  UI.root.querySelector('[data-lore-only-selected]').checked = onlySelected;
  UI.root.querySelector('[data-lore-search]').value = '';
  UI.root.querySelector('select[data-lore-book]').value = '__all__';
  saveLoreState({ book: LORE_UI.book, prefix: LORE_UI.prefix });
  renderLorePrefixOptions();
  renderLoreEntries();
}

function renderLoreEntries(keepPosition = false) {
  const list = UI.root.querySelector('[data-lore-list]');
  const previous = keepPosition ? list.scrollTop : 0;
  const result = loreResults();
  updateLoreControls(result);
  const { rows } = result;
  if (!rows.length) {
    const empty = !LORE_UI.books.length ? '没有可用的世界书，请检查「设置 → 角色卡绑定」。'
      : UI.state.loreOnlySelected && !result.selectedCount ? '还没有手动勾选条目。取消「只看已选」即可继续选择。'
      : '没有匹配的条目，请换个关键词或重置筛选。';
    list.innerHTML = '<p class="do-none">' + empty + '</p>';
    return;
  }
  if (!keepPosition) LORE_UI.limit = 60;
  const visible = rows.slice(0, LORE_UI.limit);
  list.innerHTML = visible.map(({ entry: e, book, uid, key, checked }) => `
    <label class="do-lore-item">
      <input type="checkbox" data-lore-uid="${Number(uid)}" data-entry-book="${esc(book)}"${checked ? ' checked' : ''}>
      <span><b>${esc(e.comment)}</b>
        <i>${esc(book)} · ${esc(e.category)} · ${e.content.length} 字 <em class="do-auto-flag" data-auto-key="${esc(key)}"${LORE_UI.autoKeys.has(key) ? '' : ' hidden'}>自动</em></i>
      </span>
    </label>`).join('') + (visible.length < rows.length
      ? `<button class="do-btn" data-act="lore-more">显示更多（已显示 ${visible.length} / ${rows.length}）</button>` : '');
  list.scrollTop = previous;
}

async function updateLoreStatusBar(result) {
  if (!UI.root) return;
  const status = UI.root.querySelector('[data-lore-status]');
  if (!status) return;
  const st = getLoreState();
  const effective = result || await getEffectiveLoreEntries({ context: uiLoreContext(), books: LORE_UI.books });
  if (!UI.root) return;
  const assembly = assembleLoreText(effective.entries, Number(st.budget), {
    stripWorkshopMeta: st.stripWorkshopMeta,
    manual: st.manual,
  });
  const bgtLabel = Number(st.budget) > 0 ? `${st.budget} 字` : '不限';
  status.textContent = `预计发送 ${assembly.usedEntries.length} 条 · ${assembly.chars} / ${bgtLabel}`;
}

async function renderLoreRoutePreview() {
  if (!UI.root) return;
  const reqSeq = ++_loreRouteReqSeq;
  const host = UI.root.querySelector('[data-lore-route-list]');
  if (!host) return;
  if (!LORE_UI.books.length) {
    host.innerHTML = '<p class="do-none">没读到绑定卡世界书，自动挑选暂不可用。</p>';
    await updateLoreStatusBar();
    return;
  }
  const st = getLoreState();
  const ctx = uiLoreContext();
  const effective = await getEffectiveLoreEntries({ context: ctx, books: LORE_UI.books });
  if (reqSeq !== _loreRouteReqSeq || !UI.root) return;
  const route = effective.route;
  const info = LORE_UI.info || {};
  const budget = Number(st.budget);
  const excludedSet = new Set((st.excluded || []).map(loreEntryKey));
  const shown = route ? route.picked.filter(entry => !excludedSet.has(loreEntryKey(entry))) : [];
  const manualCount = effective.manualCount;
  const ctxBits = [ctx.raceName, ctx.faction, ctx.level ? 'Lv.' + ctx.level : ''].filter(Boolean).join(' · ');

  const summary = [
    `任务：${ctx.label}｜上下文：${ctxBits || '未掷骰（按通用规则）'}`,
    `自动 ${st.auto === false ? '关' : shown.length} · 手动 ${manualCount} 条`,
    `生效 ${effective.entries.length} 条`,
    `预算 ${budget > 0 ? budget + ' 字' : '不限'}`,
  ];
  if (info.disabledCount) summary.push(`未启用已排除 ${info.disabledCount} 条`);

  const html = [`<p class="do-hint">${esc(summary.join(' ｜ '))}</p>`];
  if (st.auto === false) {
    html.push('<p class="do-none">自动挑选已关闭：本次只发送手动勾选的条目。</p>');
  } else if (!route || !shown.length) {
    html.push('<p class="do-none">本次没有规则命中的条目；可在上方手动勾选补充。</p>');
  } else {
    html.push('<div class="do-route-items">');
    shown.forEach(entry => {
      html.push(`<div class="do-route-item">
        <span class="do-route-main"><b>${esc(entry.comment)}</b><i>${esc(entry.book)} · ${esc(entry.reason || '相关')}${entry.fixed ? ' · 必备' : ''}</i></span>
        <button type="button" class="do-mini" data-act="lore-route-exclude" data-book="${esc(entry.book)}" data-uid="${Number(entry.uid) || 0}">排除</button>
      </div>`);
    });
    html.push('</div>');
    if (route.truncated && route.truncated.length) {
      html.push(`<p class="do-hint">预算不足：另有 ${route.truncated.length} 条命中但未带上，可调高预算或手动删减。</p>`);
    }
  }

  const excluded = st.excluded || [];
  if (excluded.length) {
    html.push('<p class="do-hint" style="margin-top:8px">已排除（点一下恢复）：</p><div class="do-route-excluded">');
    excluded.forEach(x => {
      const entry = findLoreEntry(x.book, x.uid);
      html.push(`<button type="button" class="do-mini" data-act="lore-route-restore" data-book="${esc(x.book)}" data-uid="${Number(x.uid) || 0}">${esc(entry ? entry.comment : x.book + '#' + x.uid)} ↺</button>`);
    });
    html.push('</div>');
  }
  host.innerHTML = html.join('');
  LORE_UI.autoKeys = new Set(shown.map(loreEntryKey));
  UI.root.querySelectorAll('[data-auto-key]').forEach(flag => {
    flag.hidden = !LORE_UI.autoKeys.has(flag.dataset.autoKey);
  });
  await updateLoreStatusBar(effective);
}

function renderCardBinding() {
  const binding = getCardBinding();
  const select = UI.root.querySelector('[data-lore-bind-char]');
  const chars = listHostCharacters();
  const selected = binding.boundCharKey;
  const missing = selected && !chars.some(c => c.key === selected);
  select.innerHTML = '<option value="">自动跟随当前聊天</option>'
    + (missing ? `<option value="${esc(selected)}">${esc(binding.boundCharName || selected)}（不可用）</option>` : '')
    + chars.map(c => `<option value="${esc(c.key)}">${esc(c.name)}${c.primaryWorld ? ' · ' + esc(c.primaryWorld) : ''}</option>`).join('');
  select.value = selected;
  UI.root.querySelector('[data-act="lore-bind-current"]').disabled = !selected;
  UI.root.querySelector('[data-lore-bind-tag]').textContent = missing ? '找不到已绑定的角色卡，请重新选择。'
    : (binding.effectiveCharName || '当前聊天') + ' · ' + (binding.allowedBooks.join('、') || '未检测到世界书');
}

function changeCardBinding(key) {
  const card = key && listHostCharacters().find(c => c.key === key);
  if (key && !card) { renderCardBinding(); return; }
  const binding = card ? bindCard(card.key, card.name) : unbindCard();
  ++_loreTabReqSeq;
  ++_loreRouteReqSeq;
  renderCardBinding();
  const foot = UI.root.querySelector('[data-foot-info]');
  if (foot) foot.textContent = binding.effectiveCharName ? '绑定卡：' + binding.effectiveCharName : '命定之诗与黄昏之歌 v4.3';
  toast(card ? '已绑定 ' + card.name : '已恢复跟随当前卡');
}

async function renderLoreTab() {
  if (!UI.root) return;
  const reqSeq = ++_loreTabReqSeq;
  const status = UI.root.querySelector('[data-lore-status]');
  const sel = UI.root.querySelector('select[data-lore-book]');
  if (!status || !sel) return;
  status.textContent = '读取中…';
  const info = await getLoreInfo({ context: uiLoreContext() });
  if (reqSeq !== _loreTabReqSeq || !UI.root) return;
  LORE_UI.autoKeys.clear();
  LORE_UI.books = info.books;
  LORE_UI.info = info;
  const state = getLoreState();
  LORE_UI.book = state.book || '__all__';
  LORE_UI.prefix = state.prefix || '__all__';
  if (LORE_UI.book !== '__all__' && !info.books.some(b => b.name === LORE_UI.book)) {
    LORE_UI.book = '__all__';
  }

  const autoEl = UI.root.querySelector('[data-lore-auto]');
  if (autoEl) autoEl.checked = state.auto !== false;

  const totalEntries = info.books.reduce((s, b) => s + b.entries.length, 0);
  sel.innerHTML = `<option value="__all__">全部世界书（${totalEntries} 条）</option>`
    + info.books.map(b => `<option value="${esc(b.name)}">${b.isDlc ? '[DLC] ' : ''}${esc(b.name)}（${b.entries.length} 条）</option>`).join('');
  sel.value = LORE_UI.book;

  const manual = UI.root.querySelector('[data-lore-manual]');
  if (manual) manual.value = state.manual || '';
  const budgetEl = UI.root.querySelector('[data-lore-budget]');
  if (budgetEl) budgetEl.value = state.budget;
  const stripEl = UI.root.querySelector('[data-lore-strip]');
  if (stripEl) stripEl.checked = state.stripWorkshopMeta !== false;
  const onlyEl = UI.root.querySelector('[data-lore-only-selected]');
  if (onlyEl) onlyEl.checked = UI.state.loreOnlySelected;

  renderLoreProfilesSelect();
  renderLorePrefixOptions();
  renderLoreEntries();
  await renderLoreRoutePreview();
}

function saveLoreManualAndBudget() {
  const manual = UI.root.querySelector('[data-lore-manual]');
  const budgetEl = UI.root.querySelector('[data-lore-budget]');
  const stripEl = UI.root.querySelector('[data-lore-strip]');
  setLoreManual(manual ? manual.value : '');
  if (budgetEl) setLoreBudget(budgetEl.value);
  saveLoreState({
    book: LORE_UI.book,
    prefix: LORE_UI.prefix,
    stripWorkshopMeta: stripEl ? !!stripEl.checked : true,
  });
  runUiAsync(renderLoreRoutePreview());
  toast('已保存世界书设置', 2000);
}

/* ---------- 提示词管理渲染 ---------- */
function renderPromptsPanel() {
  const sel = UI.root.querySelector('[data-prompt-id]');
  if (!sel) return;
  const prompts = listPrompts();
  sel.innerHTML = prompts.map(p => `<option value="${esc(p.id)}">${esc(p.name)}${p.overridden ? '（已自定义）' : ''}</option>`).join('');
  if (!prompts.some(p => p.id === UI.state.promptId)) UI.state.promptId = prompts[0].id;
  sel.value = UI.state.promptId;
  const cur = prompts.find(p => p.id === UI.state.promptId);
  if (!cur) return;
  const tag = UI.root.querySelector('[data-prompt-tag]');
  if (tag) tag.textContent = cur.overridden ? '已覆盖' : '默认';
  const desc = UI.root.querySelector('[data-prompt-desc]');
  if (desc) desc.textContent = cur.desc;
  const sysEl = UI.root.querySelector('[data-prompt-system]');
  if (sysEl) sysEl.value = cur.system;
  const usrEl = UI.root.querySelector('[data-prompt-user]');
  if (usrEl) usrEl.value = cur.user;
}

/* ---------- 开局库（start_presets + 本机档案） ---------- */
function fmtTime(isoOrMs) {
  try { return new Date(isoOrMs).toLocaleString('zh-CN', { hour12: false }); }
  catch (e) { return String(isoOrMs); }
}

function presetCountsText(p) {
  return `装${(p.equipments || []).length} 道${(p.items || []).length} 资${(p.assets || []).length} 技${(p.skills || []).length} 伴${(p.partners || []).length}`;
}

function renderArchiveTab() {
  if (!UI.root) return;
  const csStatus = UI.root.querySelector('[data-cs-status]');
  const presetList = UI.root.querySelector('[data-preset-list]');
  const arList = UI.root.querySelector('[data-ar-list]');
  if (!presetList || !arList) return;

  const st = getCustomStartStatus();
  const res = listStartPresets();
  if (csStatus) {
    csStatus.textContent = res.ok
      ? `${st.connected ? '已连界面' : '后台'} · ${res.presets.length} 预设`
      : res.reason;
  }

  const q = UI.state.presetSearch.trim().toLowerCase();
  const presets = (res.presets || [])
    .slice()
    .sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0))
    .filter(p => {
      if (!q) return true;
      const hay = [
        p.name,
        p.character && p.character.name,
        p.character && p.character.race,
        p.character && p.character.customRace,
        p.background && p.background.name,
        p.background && p.background.description,
      ].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    });

  presetList.innerHTML = presets.length
    ? presets.map(p => {
      const c = p.character || {};
      const heroName = c.name || '未填主角名';
      const race = c.race === '自定义' && c.customRace ? c.customRace : (c.race || '人类');
      const isLast = res.lastUsedPreset && res.lastUsedPreset === p.name;
      const bgDesc = ((p.background && p.background.description) || '').slice(0, 72);
      const isRenaming = UI.state.renamingPreset === p.name;
      return `
        <div class="do-preset-card" data-preset-card="${esc(p.name)}">
          <div class="do-row-main">
            <b>${isLast ? '<em class="do-badge do-badge-dlc">最近</em> ' : ''}${esc(p.name)}</b>
            <span>${esc(heroName)} · Lv.${c.level || 1} · ${esc(race)} · ${esc(presetCountsText(p))}</span>
            ${bgDesc ? `<span class="do-preset-desc">${esc(bgDesc)}…</span>` : ''}
            <span class="do-preset-time">${esc(fmtTime(p.updatedAt))}</span>
          </div>
          ${isRenaming ? `
            <div class="do-rename-bar">
              <input class="do-input" data-rename-input="${esc(p.name)}" value="${esc(p.name)}" spellcheck="false">
              <button class="do-mini primary" data-act="cs-rename-ok" data-name="${esc(p.name)}">确定</button>
              <button class="do-mini" data-act="cs-rename-cancel">取消</button>
            </div>` : ''}
          <div class="do-row-acts">
            <button class="do-mini primary" data-act="cs-load" data-name="${esc(p.name)}">载入</button>
            <button class="do-mini" data-act="cs-apply" data-name="${esc(p.name)}">回填界面</button>
            <button class="do-mini" data-act="cs-rename" data-name="${esc(p.name)}">改名</button>
            <button class="do-mini" data-act="cs-dup" data-name="${esc(p.name)}">复制</button>
            <button class="do-mini" data-act="cs-export-one" data-name="${esc(p.name)}">导出</button>
            <button class="do-mini danger" data-act="cs-del" data-name="${esc(p.name)}">删除</button>
          </div>
        </div>`;
    }).join('')
    : `<p class="do-none">${esc(res.ok ? (q ? '没有匹配的开局预设。' : '角色卡里暂无自定义开局预设。') : res.reason)}</p>`;

  const archive = readArchive();
  arList.innerHTML = archive.length
    ? archive.map(x => `
      <div class="do-row">
        <div class="do-row-main"><b>${esc(x.name)}</b><span>${esc(fmtTime(x.savedAt))}</span></div>
        <div class="do-row-acts">
          <button class="do-mini primary" data-act="ar-load" data-id="${esc(x.id)}">载入</button>
          <button class="do-mini" data-act="ar-to-cs" data-id="${esc(x.id)}">转存预设</button>
          <button class="do-mini" data-act="ar-export" data-id="${esc(x.id)}">导出</button>
          <button class="do-mini danger" data-act="ar-del" data-id="${esc(x.id)}">删除</button>
        </div>
      </div>`).join('')
    : '<p class="do-none">还没有本机档案。</p>';
}

/* ---------- 造物库（命定造物 0.2.1 + 手机卡片排版 + 内联编辑 + MVU 收藏） ---------- */
function zaowuCounts(t) {
  const short = { equipment: '装', item: '道', asset: '资', skill: '技', partner: '伴', background: '剧' };
  return ZAOWU_LISTS.map(k => short[k] + ((t.library && t.library[k]) || []).length).join(' ')
    + ' 阶' + (((t.library && t.library.ascension) || []).length);
}

function zaowuCardHtml(kind, entry) {
  const p = entry.payload || {};
  const isBg = kind === 'background';
  const isPartner = kind === 'partner';
  const isAsset = kind === 'asset';
  const rar = p.rarity ? (RARITY_CN[p.rarity] || p.rarity) : '';
  const typeLabel = isPartner ? (p.race || '') : (isAsset ? (p.类型 || '') : (p.type || ''));
  const effectMap = isAsset ? null : p.effect;
  const effStr = effectMap && typeof effectMap === 'object' ? effectText(effectMap) : '';
  const descText = isPartner ? (p.backgroundInfo || p.personality || '') : (isAsset ? (p.描述 || '') : (p.description || ''));
  const isEditing = UI.state.editingZaowuId === entry.id;

  const editorHtml = isEditing ? `
    <div class="do-zw-editor" data-zw-editor="${esc(entry.id)}">
      <div class="do-grid two">
        <label class="do-field"><span>名称</span>
          <input class="do-input" data-zw-ed="name" value="${esc(p.name || '')}" spellcheck="false"></label>
        ${!isBg ? `<label class="do-field"><span>转生点费用</span>
          <input class="do-input" data-zw-ed="cost" type="number" min="0" value="${Number(p.cost) || 0}"></label>` : ''}
      </div>
      <div class="do-grid two">
        ${(!isBg && !isPartner) ? `<label class="do-field"><span>品质</span>
          <select class="do-select" data-zw-ed="rarity">${Object.entries(RARITY_CN).map(([rk, rn]) => `<option value="${esc(rk)}"${rk === (p.rarity || 'common') ? ' selected' : ''}>${esc(rn)} (${esc(rk)})</option>`).join('')}</select></label>` : ''}
        ${!isBg ? `<label class="do-field"><span>${isPartner ? '种族' : '类型'}</span>
          <input class="do-input" data-zw-ed="type" value="${esc(typeLabel)}" spellcheck="false"></label>` : ''}
      </div>
      ${(!isBg && !isPartner && !isAsset) ? `<label class="do-field"><span>效果（名: 说明）</span>
        <input class="do-input" data-zw-ed="effect" value="${esc(effStr)}" spellcheck="false"></label>` : ''}
      ${isPartner ? `<div class="do-grid two">
        <label class="do-field"><span>等级（1-25）</span>
          <input class="do-input" data-zw-ed="level" type="number" min="1" max="25" value="${Number(p.level) || 1}"></label>
        <label class="do-field"><span>好感度</span>
          <input class="do-input" data-zw-ed="affinity" type="number" value="${Number(p.affinity) || 0}"></label>
      </div>` : ''}
      <label class="do-field"><span>${isPartner ? '背景故事' : '描述'}</span>
        <textarea class="do-input" data-zw-ed="desc" rows="2" spellcheck="false">${esc(descText)}</textarea></label>
      <details class="do-fold">
        <summary>高级：直接编辑 JSON</summary>
        <textarea class="do-textarea do-json" data-zw-ed="json" rows="5" spellcheck="false" style="min-height:130px">${esc(JSON.stringify(p, null, 2))}</textarea>
      </details>
      <div class="do-actions" style="margin-top:8px">
        <button class="do-mini primary" data-act="zw-lib-save" data-kind="${esc(kind)}" data-id="${esc(entry.id)}">✓ 保存修改</button>
        <button class="do-mini" data-act="zw-lib-cancel">取消</button>
      </div>
    </div>` : '';

  const inOpening = typeof isZaowuInBundle === 'function' ? isZaowuInBundle(UI.state.bundle, kind, p, entry.id) : false;

  return `
    <div class="do-zw-card" data-zw-entry="${esc(entry.id)}">
      <div class="do-zw-head">
        <b class="do-zw-title">${esc(p.name || '未命名')}</b>
        <div class="do-zw-badges">
          ${rar ? `<em class="do-badge do-badge-base">${esc(rar)}</em>` : ''}
          ${typeLabel ? `<em class="do-badge do-badge-custom">${esc(typeLabel)}</em>` : ''}
          ${p.cost != null ? `<em class="do-badge do-badge-dlc">${p.cost} 点</em>` : ''}
        </div>
      </div>
      ${effStr ? `<div class="do-zw-meta">${esc(effStr)}</div>` : ''}
      ${descText ? `<div class="do-zw-desc">${esc(descText)}</div>` : ''}
      <div class="do-zw-acts">
        <button class="do-mini ${inOpening ? 'armed' : 'primary'}" data-act="zw-lib-splice" data-kind="${esc(kind)}" data-id="${esc(entry.id)}">${inOpening ? '✓ 已在开局（移出）' : '🧩 拼入开局'}</button>
        <button class="do-mini" data-act="zw-lib-edit" data-kind="${esc(kind)}" data-id="${esc(entry.id)}">${isEditing ? '收起编辑' : '✏️ 编辑'}</button>
        <button class="do-mini danger" data-act="zw-lib-del" data-kind="${esc(kind)}" data-id="${esc(entry.id)}">删除</button>
      </div>
      ${editorHtml}
    </div>`;
}

function renderForgePending() {
  if (!UI.root) return;
  const host = UI.root.querySelector('[data-forge-pending]');
  if (!host) return;
  const f = UI.state.aiForged;
  if (!f || !f.payload) {
    host.innerHTML = '<p class="do-none" style="margin-top:8px">点击「✨ AI 生成造物」后，会自动按同品质最低档先存入自定义类，并在此预览或拼入开局。</p>';
    return;
  }
  const p = f.payload;
  const rar = p.rarity ? (RARITY_CN[p.rarity] || p.rarity) : '';
  const typeLabel = f.kind === 'partner' ? (p.race || '') : (f.kind === 'asset' ? (p.类型 || '') : (p.type || ''));
  const effStr = (p.effect && typeof p.effect === 'object') ? effectText(p.effect) : '';
  const desc = p.description || p.描述 || p.backgroundInfo || '';
  const rawJson = typeof f.rawJson === 'string' ? f.rawJson : JSON.stringify(p, null, 2);
  const reviseRounds = Number(f.reviseRounds) || 0;
  const reviseText = typeof f.reviseText === 'string' ? f.reviseText : '';
  host.innerHTML = `
    <div class="do-forge-pending">
      <div class="do-zw-head">
        <b class="do-zw-title">${esc(p.name || '未命名')}</b>
        <div class="do-zw-badges">
          <em class="do-badge do-badge-dlc">${esc(ZAOWU_LABELS[f.kind] || f.kind)}</em>
          ${rar ? `<em class="do-badge do-badge-base">${esc(rar)}</em>` : ''}
          ${typeLabel ? `<em class="do-badge do-badge-custom">${esc(typeLabel)}</em>` : ''}
          ${p.cost != null ? `<em class="do-badge do-badge-dlc">${p.cost} 点</em>` : ''}
          ${reviseRounds ? `<em class="do-badge do-badge-custom">已二次修改 ${reviseRounds} 轮</em>` : ''}
        </div>
      </div>
      ${effStr ? `<div class="do-zw-meta" style="margin-top:4px">${esc(effStr)}</div>` : ''}
      ${desc ? `<div class="do-zw-desc" style="margin-top:4px">${esc(desc)}</div>` : ''}
      <textarea class="do-textarea do-json" data-forge-preview rows="6" spellcheck="false">${esc(rawJson)}</textarea>
      <div class="do-ai-revise" data-forge-revise-box>
        <div class="do-cardtitle">🪄 单项二次修改 <span class="do-tag">${reviseRounds ? `已改 ${reviseRounds} 轮 · 可继续` : '基于上方条目'}</span></div>
        <label class="do-field"><span>修改要求</span>
          <textarea class="do-input" data-forge-revise rows="2" spellcheck="false" placeholder="例如：品质升到稀有、把火伤改成寒冰减速、保留原本名称与造型">${esc(reviseText)}</textarea></label>
        <div class="do-actions">
          <button class="do-mini primary" data-act="ai-forge-revise">🪄 AI 二次修改</button>
          <button class="do-mini" data-act="ai-forge-revise-clear">清空要求</button>
        </div>
      </div>
      <div class="do-actions" style="margin-top:8px">
        <button class="do-mini primary" data-act="ai-forge-save">${f.saved ? '✓ 已存入（再次校验存入）' : '💾 存入造物库'}</button>
        <button class="do-mini primary" data-act="ai-forge-save-splice">🧩 存入并拼入开局</button>
        <button class="do-mini danger" data-act="ai-forge-discard">🗑 丢弃（不入库）</button>
      </div>
    </div>`;
}

function mvuKindLabel(kind) {
  if (kind === 'ascension') return '登神长阶';
  return (typeof ZAOWU_LABELS !== 'undefined' && ZAOWU_LABELS[kind]) || kind;
}

function renderMvuSection() {
  if (!UI.root) return;
  const stEl = UI.root.querySelector('[data-mvu-status]');
  const listEl = UI.root.querySelector('[data-mvu-list]');
  if (!listEl) return;

  if (!UI.state.mvuStatData && typeof getCurrentStatData === 'function') {
    const res = getCurrentStatData();
    if (res && res.ok) {
      UI.state.mvuStatData = res.statData;
      UI.state.mvuSource = res.source || 'live';
    }
  }

  const sd = UI.state.mvuStatData;
  let owners = sd && typeof mvuOwners === 'function'
    ? mvuOwners(sd)
    : [{ id: 'hero', name: '主角', label: '主角', isHero: true, level: 1 }];
  if (!owners.length) owners = [{ id: 'hero', name: '主角', label: '主角', isHero: true, level: 1 }];
  if (!owners.some(o => o.id === UI.state.mvuOwner)) UI.state.mvuOwner = owners[0].id;
  const owner = owners.find(o => o.id === UI.state.mvuOwner) || owners[0];

  const ownerSel = UI.root.querySelector('[data-mvu-owner]');
  if (ownerSel) {
    ownerSel.innerHTML = owners.map(o => `<option value="${esc(o.id)}">${esc(o.isHero ? '主角' : o.name + '（NPC · Lv.' + (o.level || 1) + '）')}</option>`).join('');
    ownerSel.value = owner.id;
  }

  const grouped = (sd && typeof extractMvuCollectibles === 'function')
    ? extractMvuCollectibles(sd, { ownerId: owner.id })
    : null;
  const kinds = typeof MVU_TAB_KINDS !== 'undefined' ? MVU_TAB_KINDS : ['equipment', 'item', 'skill', 'asset', 'ascension', 'partner'];
  const totalCount = grouped ? kinds.reduce((s, k) => s + (grouped[k] || []).length, 0) : 0;

  if (stEl) {
    stEl.textContent = sd
      ? `已读取 (${UI.state.mvuSource || 'MVU'}) · ${owner.isHero ? '主角' : owner.name} · 共 ${totalCount} 项`
      : '未检测到状态栏变量';
  }

  UI.root.querySelectorAll('[data-mvu-kind]').forEach(btn => {
    const k = btn.dataset.mvuKind;
    const cnt = grouped && grouped[k] ? grouped[k].length : 0;
    btn.classList.toggle('on', k === UI.state.mvuKind);
    btn.textContent = `${mvuKindLabel(k)}(${cnt})`;
  });

  if (!sd || !grouped) {
    listEl.innerHTML = '<p class="do-none">当前聊天未检测到 MVU <code>stat_data</code>；进入带状态栏的对话后点「读取当前状态栏」即可收藏。</p>';
    return;
  }

  const items = grouped[UI.state.mvuKind] || [];
  if (UI.state.mvuKind === 'ascension') {
    listEl.innerHTML = items.length
      ? items.map(it => {
        const p = it.payload || {};
        const lawN = Object.keys(p.法则 || {}).length;
        const elemN = Object.keys(p.要素 || {}).length;
        const authN = Object.keys(p.权能 || {}).length;
        const kingdom = p.神国 && p.神国.名称 ? p.神国.名称 : '无神国';
        const dis = it.collected || !it.hasContent;
        const btnText = it.collected ? '✓ 已收藏' : (it.hasContent ? '⭐ 收藏整套登神长阶' : '未开启 · 暂无可收藏内容');
        const parts = it.hasContent && typeof ascensionPartEntries === 'function'
          ? ascensionPartEntries(p, it.ownerName)
          : [];
        const partRows = parts.map(pt => {
          const title = pt.part === 'kingdom'
            ? (pt.payload.kingdom.名称 || '未命名神国')
            : (pt.part === 'godhead' ? pt.payload.godhead : pt.payload.abilityName);
          const key = (pt.part === 'kingdom' || pt.part === 'godhead') ? '' : pt.payload.abilityName;
          return `<div class="do-asc-part-row">
            <span class="do-asc-part-name"><em class="do-badge do-badge-custom">${esc(pt.label)}</em>${esc(title)}</span>
            <button class="do-mini" data-act="mvu-collect-part" data-owner="${esc(it.ownerId)}" data-part="${esc(pt.part)}" data-key="${esc(key)}">⭐ 收藏</button>
          </div>`;
        }).join('');
        return `
          <div class="do-zw-card">
            <div class="do-zw-head">
              <b class="do-zw-title">${esc(it.name)}</b>
              <div class="do-zw-badges">
                <em class="do-badge do-badge-custom">${esc(it.ownerName || '主角')}</em>
                <em class="do-badge do-badge-dlc">Lv.${Number(it.level) || 1}</em>
              </div>
            </div>
            <div class="do-zw-desc">神位：${esc(p.神位 || '未填')} · 法则 ${lawN} · 要素 ${elemN} · 权能 ${authN} · 神国：${esc(kingdom)}</div>
            ${partRows ? `<div class="do-asc-part-list">${partRows}</div>` : ''}
            <div class="do-zw-acts">
              <button class="do-mini ${dis ? '' : 'primary'}" data-act="mvu-collect" data-kind="ascension" data-owner="${esc(it.ownerId)}" data-name="${esc(it.name)}"${dis ? ' disabled' : ''}>${btnText}</button>
              ${parts.length ? `<button class="do-mini" data-act="mvu-collect-asc-parts" data-owner="${esc(it.ownerId)}">⭐ 拆件全部收藏（${parts.length}）</button>` : ''}
            </div>
          </div>`;
      }).join('')
      : `<p class="do-none">${owner.isHero ? '主角' : owner.name} 的登神长阶还不可读取；Lv.13+ 或已开启并填好内容后即可收藏。</p>`;
    return;
  }

  listEl.innerHTML = items.length
    ? items.map(it => {
      const p = it.payload || {};
      const rar = p.rarity ? (RARITY_CN[p.rarity] || p.rarity) : '';
      const typeLabel = p.type || p.类型 || p.race || '';
      const desc = p.description || p.描述 || p.backgroundInfo || '';
      return `
        <div class="do-zw-card">
          <div class="do-zw-head">
            <b class="do-zw-title">${esc(it.name)}</b>
            <div class="do-zw-badges">
              ${rar ? `<em class="do-badge do-badge-base">${esc(rar)}</em>` : ''}
              ${typeLabel ? `<em class="do-badge do-badge-custom">${esc(typeLabel)}</em>` : ''}
              ${p.cost != null ? `<em class="do-badge do-badge-dlc">${Number(p.cost) || 0} 点</em>` : ''}
            </div>
          </div>
          ${desc ? `<div class="do-zw-desc">${esc(desc)}</div>` : ''}
          <div class="do-zw-acts">
            <button class="do-mini ${it.collected ? '' : 'primary'}" data-act="mvu-collect" data-kind="${esc(UI.state.mvuKind)}" data-owner="${esc(it.ownerId)}" data-name="${esc(it.name)}"${it.collected ? ' disabled' : ''}>${it.collected ? '✓ 已在造物库' : '⭐ 收藏到造物库'}</button>
          </div>
        </div>`;
    }).join('')
    : `<p class="do-none">${owner.isHero ? '主角' : owner.name} 当前没有可收藏的${mvuKindLabel(UI.state.mvuKind)}${UI.state.mvuKind === 'partner' ? '（伙伴始终读取关系列表）' : ''}。</p>`;
}

async function renderZaowuSubTab() {
  if (!UI.root) return;
  const reqSeq = ++_zwTabReqSeq;
  const statusEl = UI.root.querySelector('[data-zw-status]');
  const hintEl = UI.root.querySelector('[data-zw-runtime-hint]');
  const zwList = UI.root.querySelector('[data-zw-list]');
  const libList = UI.root.querySelector('[data-zw-liblist]');
  if (!zwList || !libList) return;

  const st = zaowuStatus();
  const rt = typeof getZaowuRuntimeStatus === 'function' ? getZaowuRuntimeStatus() : { active: false, iframeCount: 0, statusBarCount: 0, tookOverLegacy: false };
  if (statusEl) {
    const tags = [
      st.ok ? `已连接 · ${st.count} 模板 / ${st.libraryCount} 条目` : st.reason,
      rt.iframeCount ? '已挂开局页' : '',
      rt.statusBarCount ? `已挂状态栏(${rt.statusBarCount})` : '',
    ].filter(Boolean);
    statusEl.textContent = tags.join(' · ');
  }
  if (hintEl && rt.tookOverLegacy) {
    hintEl.textContent = '检测到旧版「命定造物」独立脚本并已安全接管；建议在酒馆助手脚本库关闭旧副本，已开启开局页编辑与 MVU 状态栏收藏。';
  }

  UI.root.querySelectorAll('[data-zw-kind]').forEach(btn => {
    const k = btn.dataset.zwKind;
    const cnt = (st.byKind && st.byKind[k]) || 0;
    btn.classList.toggle('on', k === UI.state.zwKind);
    btn.textContent = `${ZAOWU_LABELS[k]}(${cnt})`;
  });

  const libRes = await zaowuListLibrary();
  if (reqSeq !== _zwTabReqSeq || !UI.root) return;
  const entries = (libRes.library && libRes.library[UI.state.zwKind]) || [];
  const q = UI.state.zwSearch.trim().toLowerCase();
  const filtered = entries.filter(e => !q || JSON.stringify(e.payload).toLowerCase().includes(q));
  libList.innerHTML = filtered.length
    ? filtered.map(e => zaowuCardHtml(UI.state.zwKind, e)).join('')
    : `<p class="do-none">${esc(libRes.ok ? '该分类暂无自定义条目。' : libRes.reason)}</p>`;

  const templates = libRes.templates || [];
  zwList.innerHTML = templates.length
    ? templates.slice().sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)).map(t => `
      <div class="do-row">
        <div class="do-row-main"><b>${esc(t.name)}</b><span>${esc(fmtTime(t.updatedAt))} · ${esc(zaowuCounts(t))}</span></div>
        <div class="do-row-acts">
          <button class="do-mini primary" data-act="zw-reload" data-id="${esc(t.id)}">重新加载</button>
          <button class="do-mini" data-act="zw-export-one" data-id="${esc(t.id)}">导出</button>
          <button class="do-mini danger" data-act="zw-unlink" data-id="${esc(t.id)}">解除</button>
        </div>
      </div>`).join('')
    : `<p class="do-none">${esc(libRes.ok ? '还没存过开局模板。' : libRes.reason)}</p>`;

  renderMvuSection();
  renderForgePending();
}

function renderAll(b) {
  UI.state.bundle = b;
  renderSheet(b);
  renderEdit(b);
  const foot = UI.root.querySelector('[data-foot-info]');
  if (foot) {
    const binding = typeof getCardBinding === 'function' ? getCardBinding() : null;
    foot.textContent = (binding && binding.inHost && binding.effectiveCharName)
      ? `绑定卡：${binding.effectiveCharName}`
      : '命定之诗与黄昏之歌 v4.3';
  }
}

function download(name, text) {
  try {
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    return true;
  } catch (e) { return false; }
}

async function copy(text, okMsg) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    ta.remove();
  }
  toast(ok ? (okMsg || '已复制') : '复制失败，请手动选择文本');
  return ok;
}

/* ---------- 30d_ui_events.js ---------- */
/* 30d_ui_events.js */
async function onAction(act, el) {
  const b = UI.state.bundle;
  if (UI.state.tab === 'edit' && b && typeof syncEditFieldsToBundle === 'function') {
    const syncActs = ['goto-sheet', 'copy-yaml', 'copy-entry', 'download', 'apply',
      'cs-save-current', 'cs-apply-current', 'zw-save', 'zw-export', 'ar-save', 'ai-revise-opening'];
    if (syncActs.includes(act)) syncEditFieldsToBundle(b);
  }
  switch (act) {
    case 'close': closePanel(); break;
    case 'goto-sheet': switchTab('sheet'); break;
    case 'goto-ai-revise': {
      if (UI.state.editSub !== 'hero') switchEditSub('hero');
      switchTab('edit');
      const fold = UI.root.querySelector('details[data-ai-fold]');
      if (fold) fold.open = true;
      const box = UI.root.querySelector('[data-ai-revise-box]');
      if (box && typeof box.scrollIntoView === 'function') {
        box.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
      const ta = UI.root.querySelector('[data-ai-revise]');
      if (ta && typeof ta.focus === 'function') ta.focus({ preventScroll: true });
      break;
    }
    case 'goto-lore': switchTab('lore'); break;
    case 'open-settings': {
      if (UI.state.tab === 'settings') {
        switchTab(UI.state.returnTab || 'edit');
      } else {
        UI.state.returnTab = UI.state.tab || 'edit';
        switchTab('settings');
      }
      break;
    }
    case 'settings-back': switchTab(UI.state.returnTab || 'edit'); break;
    case 'save-theme': {
      saveUITheme();
      fillThemeForm();
      toast('已保存界面配色（只影响本扩展面板）', 2600);
      break;
    }
    case 'reset-theme': {
      resetUITheme();
      fillThemeForm();
      toast('已恢复默认配色', 2200);
      break;
    }
    case 'theme-accent': {
      themeDraftPatch({ accent: normalizeUiHex(el && el.dataset.accent) });
      fillThemeForm();
      break;
    }
    case 'theme-accent-auto': {
      themeDraftPatch({ accent: '' });
      fillThemeForm();
      break;
    }
    case 'theme-bg-auto': {
      themeDraftPatch({ bg: '' });
      fillThemeForm();
      break;
    }
    case 'theme-ink-auto': {
      themeDraftPatch({ ink: '' });
      fillThemeForm();
      break;
    }
    case 'goto-zaowu-lib': switchEditSub('zaowu'); break;
    case 'geo-refresh': {
      if (UI.state.bundle) syncEditFieldsToBundle(UI.state.bundle);
      ensureGeoModel(true);
      GEO_UI.sel = { l0: '', l1: '', l2: '', l3: '', l4: '' };
      refreshGeoBox();
      const m = ensureGeoModel(false);
      toast(m.ok ? `已重读地理变量：${m.badge}` : '仍未读到 poem_geo / poem_geo_east 聊天变量', 2600);
      break;
    }
    case 'assemble-refresh': runUiAsync(renderAssembleSection()); break;
    case 'assemble-add':
    case 'assemble-remove': {
      const kind = el && el.dataset.kind;
      const id = el && el.dataset.id;
      const name = el && el.dataset.name;
      syncEditFieldsToBundle(UI.state.bundle);
      if (kind === 'ascension') {
        if (act === 'assemble-remove') {
          const res = removeAscensionFromBundle(UI.state.bundle, id);
          if (res.ok) {
            renderAll(res.bundle);
            toast(`已从开局移出登神长阶：${name || ''}`, 2400);
          } else {
            toast(res.reason, 3000);
          }
          break;
        }
        const hit = await findAscensionEntry(id);
        if (!hit) { toast('登神长阶收藏库中找不到该条目'); break; }
        const res = spliceAscensionIntoBundle(UI.state.bundle, hit.payload, { id });
        if (res.ok) {
          renderAll(res.bundle);
          toast(`已拼入登神长阶：${hit.payload.name || ''}`, 2600);
        } else {
          toast(res.reason, 3200);
        }
        break;
      }
      if (act === 'assemble-remove') {
        const res = removeZaowuFromBundle(UI.state.bundle, kind, name, id);
        if (res.ok) {
          renderAll(res.bundle);
          toast(`已从开局移出：${name}`, 2200);
        } else {
          toast(res.reason, 3000);
        }
        break;
      }
      const libRes = await zaowuListLibrary();
      const hit = ((libRes.library && libRes.library[kind]) || []).find(x => x.id === id);
      if (!hit) { toast('造物库中找不到该条目'); break; }
      const res = spliceZaowuIntoBundle(UI.state.bundle, kind, hit.payload, { id });
      if (res.ok) {
        renderAll(res.bundle);
        toast(`已拼入开局：${res.name}`, 2400);
      } else {
        toast(res.reason, 3200);
      }
      break;
    }
    case 'zw-lib-splice': {
      const kind = el && el.dataset.kind;
      const id = el && el.dataset.id;
      syncEditFieldsToBundle(UI.state.bundle);
      const libRes = await zaowuListLibrary();
      const hit = ((libRes.library && libRes.library[kind]) || []).find(x => x.id === id);
      if (!hit) { toast('造物库中找不到该条目'); break; }
      const already = isZaowuInBundle(UI.state.bundle, kind, hit.payload, id);
      const res = already
        ? removeZaowuFromBundle(UI.state.bundle, kind, hit.payload.name, id)
        : spliceZaowuIntoBundle(UI.state.bundle, kind, hit.payload, { id });
      if (res.ok) {
        renderAll(res.bundle);
        runUiAsync(renderZaowuSubTab());
        toast(already ? `已从开局移出：${hit.payload.name}` : `已拼入开局：${hit.payload.name}`, 2400);
      } else {
        toast(res.reason, 3200);
      }
      break;
    }
    case 'edit-del-asset': {
      const name = el && el.dataset.name;
      syncEditFieldsToBundle(UI.state.bundle);
      const res = removeZaowuFromBundle(UI.state.bundle, 'asset', name);
      if (res.ok) {
        renderAll(res.bundle);
        toast(`已移出资产：${name}`, 2200);
      }
      break;
    }
    case 'edit-del-rel': {
      const name = el && el.dataset.name;
      syncEditFieldsToBundle(UI.state.bundle);
      const res = removeZaowuFromBundle(UI.state.bundle, 'partner', name);
      if (res.ok) {
        renderAll(res.bundle);
        toast(`已移出伙伴：${name}`, 2200);
      }
      break;
    }
    case 'ai-gen-opening': {
      if (UI.state.busy) { toast('AI 正在处理中，请稍候…'); break; }
      if (getProviderInfo().id === 'none') { toast('请先在 ⚙ 设置 → 接口 里选好连接预设、酒馆主 API 或填写 OpenAI 接口'); openSettings('api'); break; }
      const idea = (UI.root.querySelector('[data-ai-idea]') && UI.root.querySelector('[data-ai-idea]').value) || '';
      const constraints = (UI.root.querySelector('[data-ai-constraints]') && UI.root.querySelector('[data-ai-constraints]').value) || '';
      const learnNativeEl = UI.root.querySelector('[data-ai-learn-native]');
      const learnNativePresets = learnNativeEl ? !!learnNativeEl.checked : true;
      const generate = {};
      UI.root.querySelectorAll('[data-ai-gen]').forEach(el => { generate[el.dataset.aiGen] = !!el.checked; });
      const useSelectedEl = UI.root.querySelector('[data-ai-use-selected]');
      const currentContext = (useSelectedEl && useSelectedEl.checked)
        ? (() => {
          const summary = summarizeSelectedContent(UI.state.bundle, generate);
          return summary ? '以下为当前已选内容，仅用于保持风格与避免冲突，不要原样复制：\n' + summary : '';
        })()
        : '';
      toast('AI 正在生成完整开局（按勾选类别与自动挑选的世界书规则）…', 8000);
      setBusy(true, el);
      try {
        const r = await generateFullOpeningWithAI(idea, {
          constraints,
          learnNativePresets,
          generate,
          currentContext,
          saveToLibrary: true,
          useLowestCost: true,
          bundle: UI.state.bundle || null,
        });
        if (!r.ok) { toast('生成失败：' + r.reason, 4500); break; }
        renderAll(r.bundle);
        runUiAsync(renderZaowuSubTab());
        UI.state.aiReviseRounds = 0;
        setAiReviseStatus('已生成 · 可二次修改');
        switchTab('sheet');
        const savedCnt = r.librarySave && r.librarySave.savedToStorage ? r.librarySave.savedCount : 0;
        const loreNote = r.loreRoute && r.loreRoute.pickedCount ? `，带上世界书 ${r.loreRoute.pickedCount} 条` : '';
        toast(savedCnt
          ? `AI 开局完成，已按最低档存入自定义类 ${savedCnt} 项${loreNote}；可点「🪄 二次修改」继续改`
          : `AI 开局生成完成${loreNote}，可点「🪄 二次修改」继续改`, 4600);
      } finally {
        setBusy(false, el);
      }
      break;
    }
    case 'ai-revise-opening': {
      if (UI.state.busy) { toast('AI 正在处理中，请稍候…'); break; }
      if (getProviderInfo().id === 'none') {
        toast('请先在 ⚙ 设置 → 接口 里选好连接预设、酒馆主 API 或填写 OpenAI 接口');
        openSettings('api');
        break;
      }
      const ta = UI.root.querySelector('[data-ai-revise]');
      const changes = (ta && ta.value || '').trim();
      if (!changes) {
        toast('请先填写二次修改要求');
        if (ta && typeof ta.focus === 'function') ta.focus();
        break;
      }
      if (!UI.state.bundle) { toast('先生成或载入一份开局'); break; }
      toast('AI 正在按你的要求二次修改当前开局…', 8000);
      setBusy(true, el);
      try {
        const r = await reviseOpeningWithAI(UI.state.bundle, changes, {
          saveToLibrary: true,
          useLowestCost: true,
          bundle: UI.state.bundle,
        });
        if (!r.ok) { toast('二次修改失败：' + r.reason, 4500); break; }
        renderAll(r.bundle);
        runUiAsync(renderZaowuSubTab());
        UI.state.aiReviseRounds = (Number(UI.state.aiReviseRounds) || 0) + 1;
        setAiReviseStatus(`已二次修改 ${UI.state.aiReviseRounds} 轮 · 可继续`);
        if (ta) ta.value = '';
        switchTab('sheet');
        const savedCnt = r.librarySave && r.librarySave.savedToStorage ? (Number(r.librarySave.savedCount) || 0) : 0;
        const loreNote = r.loreRoute && r.loreRoute.pickedCount ? `，带上世界书 ${r.loreRoute.pickedCount} 条` : '';
        toast(savedCnt
          ? `二次修改完成，新按最低档入库 ${savedCnt} 项${loreNote}；可点「🪄 二次修改」继续改`
          : `二次修改完成${loreNote}；可点「🪄 二次修改」继续改`, 4600);
      } finally {
        setBusy(false, el);
      }
      break;
    }
    case 'ai-revise-clear': {
      const ta = UI.root.querySelector('[data-ai-revise]');
      if (ta) {
        ta.value = '';
        if (typeof ta.focus === 'function') ta.focus();
      }
      break;
    }
    case 'copy-yaml': if (b) copy(toYaml(b), 'stat_data YAML 已复制'); break;
    case 'copy-entry': if (b) copy(JSON.stringify(toWorldEntry(b), null, 2), '世界书条目已复制'); break;
    case 'download': if (b) download(`命定开局-${b.world.city || '开局'}.json`, toBundleJson(cleanBundle(b))); break;
    case 'apply': {
      if (!b) break;
      setBusy(true, el);
      try {
        const r = await injectStatData(buildStatData(b));
        if (r.ok) {
          toast('已注入当前聊天（' + r.via + '）', 3000);
        } else {
          toast(r.reason + '；已复制 YAML 兜底', 4200);
          copy(toYaml(b), 'stat_data YAML 已复制');
        }
      } finally {
        setBusy(false, el);
      }
      break;
    }

    /* ----- 自定义开局 start_presets 管理 ----- */
    case 'cs-save-current': {
      if (!b) { toast('先在「造物」配置或载入一份开局'); break; }
      const nameInput = UI.root.querySelector('[data-preset-name]');
      const customName = nameInput ? nameInput.value.trim() : '';
      const preset = bundleToStartPreset(b, { name: customName || undefined });
      const r = await saveStartPreset(preset);
      if (r.ok) {
        if (nameInput) nameInput.value = '';
        toast(`已存入自定义开局「${r.preset.name}」（共 ${r.count} 个）`, 3200);
        renderArchiveTab();
      } else {
        toast('保存失败：' + r.reason, 3800);
      }
      break;
    }
    case 'cs-apply-current': {
      if (!b) { toast('先生成或载入开局'); break; }
      const r = applyToCustomStart(b);
      toast(r.ok
        ? `已回填到自定义开局界面：${r.preset.name}${r.armedSeventhTier ? '（已待命：踏上旅程后自动补写登神长阶）' : ''}`
        : r.reason, 4200);
      break;
    }
    case 'cs-capture': {
      const nameInput = UI.root.querySelector('[data-preset-name]');
      const customName = nameInput ? nameInput.value.trim() : '';
      const cap = captureFromCustomStart(customName);
      if (!cap.ok) { toast(cap.reason, 3600); break; }
      const saved = await saveStartPreset(cap.preset);
      renderAll(cap.bundle);
      if (saved.ok) {
        if (nameInput) nameInput.value = '';
        toast(`已抓拍界面并存入「${saved.preset.name}」`, 3200);
        renderArchiveTab();
      } else {
        toast('已抓拍进面板（存入预设失败：' + saved.reason + '）', 3800);
      }
      break;
    }
    case 'cs-open-msg': {
      const r = await openCustomStartMessage();
      toast(r.ok ? '已创建自定义开局消息' : r.reason, 3600);
      if (r.ok) closePanel();
      break;
    }
    case 'cs-import': {
      if (UI.els.presetFile) UI.els.presetFile.click();
      break;
    }
    case 'cs-export-all': {
      const res = listStartPresets();
      if (!res.ok || !res.presets.length) { toast('没有可导出的自定义开局预设'); break; }
      download('命定自定义开局预设合集.json', exportStartPresetsJson(res.presets));
      toast(`已导出 ${res.presets.length} 个开局预设`);
      break;
    }
    case 'cs-load': {
      const p = getStartPreset(el && el.dataset.name);
      if (!p) { toast('找不到该预设'); break; }
      const loaded = startPresetToBundle(p);
      renderAll(loaded);
      UI.state.aiReviseRounds = 0;
      setAiReviseStatus('已载入 · 可二次修改');
      switchTab('sheet');
      toast('已载入开局：' + p.name, 2800);
      break;
    }
    case 'cs-apply': {
      const p = getStartPreset(el && el.dataset.name);
      if (!p) { toast('找不到该预设'); break; }
      const r = applyToCustomStart(p);
      if (r.ok) {
        await saveStartPreset(p, { setLastUsed: true });
        toast('已回填到自定义开局界面：' + p.name + (r.armedSeventhTier ? '（已待命：踏上旅程后自动补写登神长阶）' : ''), 4200);
      } else {
        toast(r.reason, 3800);
      }
      break;
    }
    case 'cs-rename': {
      const name = (el && el.dataset.name) || '';
      UI.state.renamingPreset = UI.state.renamingPreset === name ? '' : name;
      renderArchiveTab();
      break;
    }
    case 'cs-rename-cancel': {
      UI.state.renamingPreset = '';
      renderArchiveTab();
      break;
    }
    case 'cs-rename-ok': {
      const oldName = (el && el.dataset.name) || '';
      const inp = UI.root.querySelector(`[data-rename-input="${CSS.escape(oldName)}"]`);
      const newName = inp ? inp.value.trim() : '';
      const r = await renameStartPreset(oldName, newName);
      if (r.ok) {
        UI.state.renamingPreset = '';
        toast('已重命名为：' + r.preset.name);
        renderArchiveTab();
      } else {
        toast(r.reason, 3200);
      }
      break;
    }
    case 'cs-dup': {
      const r = await duplicateStartPreset(el && el.dataset.name);
      toast(r.ok ? '已复制：' + r.preset.name : r.reason, 2800);
      renderArchiveTab();
      break;
    }
    case 'cs-export-one': {
      const p = getStartPreset(el && el.dataset.name);
      if (!p) { toast('找不到该预设'); break; }
      download(`命定开局预设-${p.name.replace(/[\\/:*?"<>|]/g, '_')}.json`, exportStartPresetsJson(p));
      toast('已导出');
      break;
    }
    case 'cs-del': {
      const name = (el && el.dataset.name) || '';
      confirmTwice('cs-del:' + name, el, '再点删除', async () => {
        const r = await removeStartPreset(name);
        toast(r.ok ? '已删除开局预设：' + name : r.reason, 3000);
        renderArchiveTab();
      });
      break;
    }

    /* ----- 命定造物库 0.2.1 ----- */
    case 'zw-save': {
      if (!b) { toast('先掷一次开局'); break; }
      const r = await saveZaowuTemplate(b, { mergeToLibrary: true });
      toast(r.ok ? (r.skipped ? r.reason : `已存进命定造物（并入自定义库），共 ${r.count} 个模板`) : '失败：' + r.reason, 3800);
      runUiAsync(renderZaowuSubTab());
      break;
    }
    case 'zw-export': {
      if (!b) { toast('先掷一次开局'); break; }
      const tpl = toZaowuTemplate(b);
      download(`${tpl.name.replace(/[\\/:*?"<>|]/g, '_')}.json`, exportZaowuJson(tpl));
      toast('已导出，可在命定造物「导入开局模板」里选它');
      break;
    }
    case 'zw-import': {
      if (UI.els.file) UI.els.file.click();
      break;
    }
    case 'zw-refresh': runUiAsync(renderZaowuSubTab()); break;
    case 'zw-reload': {
      const r = await reloadZaowuTemplate(el && el.dataset.id);
      toast(r.ok ? `开局模板已重新加载，新增 ${r.added} 个自定义条目` : r.reason, 3200);
      runUiAsync(renderZaowuSubTab());
      break;
    }
    case 'zw-export-one': {
      const list = await listZaowuTemplates();
      const t = (list.templates || []).find(x => x.id === (el && el.dataset.id));
      if (!t) { toast('找不到这个模板'); break; }
      download(`命定开局模板插件-${t.name.replace(/[\\/:*?"<>|]/g, '_')}.json`, exportZaowuJson(t));
      toast('已导出');
      break;
    }
    case 'zw-unlink': {
      const id = el && el.dataset.id;
      confirmTwice('zw-unlink:' + id, el, '确认解除', () => {
        runUiAsync((async () => {
          const r = await unlinkZaowuTemplate(id);
          toast(r.ok ? `已解除模板并移除 ${r.removedEntries} 个匹配条目` : r.reason, 3200);
          await renderZaowuSubTab();
        })());
      });
      break;
    }
    case 'zw-lib-edit': {
      const id = (el && el.dataset.id) || '';
      UI.state.editingZaowuId = UI.state.editingZaowuId === id ? '' : id;
      runUiAsync(renderZaowuSubTab());
      break;
    }
    case 'zw-lib-cancel': {
      UI.state.editingZaowuId = '';
      runUiAsync(renderZaowuSubTab());
      break;
    }
    case 'zw-lib-save': {
      const kind = el && el.dataset.kind;
      const id = el && el.dataset.id;
      const edBox = UI.root.querySelector(`[data-zw-editor="${CSS.escape(id)}"]`);
      if (!edBox) break;
      const libRes = await zaowuListLibrary();
      const hit = ((libRes.library && libRes.library[kind]) || []).find(x => x.id === id);
      if (!hit) { toast('找不到原条目'); break; }
      const jsonFold = edBox.querySelector('details.do-fold');
      const jsonTa = edBox.querySelector('[data-zw-ed="json"]');
      let next = cloneJson(hit.payload || {});
      try {
        if (jsonFold && jsonFold.open && jsonTa) {
          next = JSON.parse(jsonTa.value);
        } else {
          const val = k => {
            const x = edBox.querySelector(`[data-zw-ed="${k}"]`);
            return x ? x.value : undefined;
          };
          const nm = (val('name') || '').trim();
          if (nm) next.name = nm;
          if (kind !== 'background' && val('cost') !== undefined) next.cost = Math.max(0, Number(val('cost')) || 0);
          if (kind !== 'background' && kind !== 'partner' && val('rarity')) next.rarity = val('rarity');
          if (val('type') !== undefined) {
            const tv = val('type').trim();
            if (kind === 'partner') next.race = tv || next.race || '人类';
            else if (kind === 'asset') next.类型 = tv || next.类型 || '不动产';
            else next.type = tv || next.type || '杂项';
          }
          if (val('effect') !== undefined && kind !== 'partner' && kind !== 'asset' && kind !== 'background') {
            next.effect = parseEffect(val('effect'));
          }
          if (kind === 'partner') {
            if (val('level') !== undefined) next.level = Math.max(1, Math.min(25, Number(val('level')) || 1));
            if (val('affinity') !== undefined) next.affinity = Number(val('affinity')) || 0;
            if (val('desc') !== undefined) next.backgroundInfo = val('desc');
          } else if (kind === 'asset') {
            if (val('desc') !== undefined) next.描述 = val('desc');
          } else {
            if (val('desc') !== undefined) next.description = val('desc');
          }
        }
        const r = await zaowuUpdateLibraryEntry(kind, id, next);
        if (r.ok) {
          UI.state.editingZaowuId = '';
          toast('已保存修改：' + next.name, 2600);
          runUiAsync(renderZaowuSubTab());
        } else {
          toast('保存失败：' + r.reason, 3600);
        }
      } catch (e) {
        toast('格式错误：' + (e && e.message ? e.message : e), 3600);
      }
      break;
    }
    case 'zw-lib-del': {
      const kind = el && el.dataset.kind;
      const id = el && el.dataset.id;
      confirmTwice('zw-lib:' + id, el, '再点删', () => {
        runUiAsync((async () => {
          const r = await zaowuRemoveLibraryEntry(kind, id);
          if (UI.state.editingZaowuId === id) UI.state.editingZaowuId = '';
          toast(r.ok ? '已从自定义库移除' : r.reason, 2600);
          await renderZaowuSubTab();
        })());
      });
      break;
    }
    case 'mvu-refresh': {
      const r = typeof getCurrentStatData === 'function' ? getCurrentStatData() : { ok: false, reason: '不支持读取状态栏' };
      if (r.ok) {
        UI.state.mvuStatData = r.statData;
        UI.state.mvuSource = r.source || 'MVU';
        toast('已读取当前 MVU 状态栏', 2200);
      } else {
        UI.state.mvuStatData = null;
        UI.state.mvuSource = '';
        toast(r.reason, 3200);
      }
      renderMvuSection();
      break;
    }
    case 'mvu-collect': {
      const kind = el && el.dataset.kind;
      const name = el && el.dataset.name;
      const ownerId = (el && el.dataset.owner) || UI.state.mvuOwner;
      const sd = UI.state.mvuStatData;
      if (!sd) { toast('请先读取状态栏'); break; }
      const item = (extractMvuCollectibles(sd, { ownerId })[kind] || []).find(x => x.name === name);
      if (!item) { toast('找不到该条目'); break; }
      if (kind === 'ascension') {
        const r = await collectMvuAscensionToLibrary(item.ownerName, item.raw, item.level);
        toast(r.ok
          ? (r.added ? `已收藏${item.ownerName === '主角' ? '主角' : item.ownerName}的登神长阶「${r.payload.name}」` : (r.reason || '收藏库已有相同的登神长阶'))
          : r.reason, 3800);
        runUiAsync(renderZaowuSubTab());
        break;
      }
      const r = await collectMvuItemToZaowu(kind, item.name, item.raw);
      toast(r.ok ? (r.added ? `已收藏到「自定义${ZAOWU_LABELS[kind]}」：${item.name}` : r.reason) : r.reason, 2800);
      runUiAsync(renderZaowuSubTab());
      break;
    }
    case 'mvu-collect-part': {
      const ownerId = (el && el.dataset.owner) || UI.state.mvuOwner;
      const part = el && el.dataset.part;
      const key = (el && el.dataset.key) || '';
      const sd = UI.state.mvuStatData;
      if (!sd) { toast('请先读取状态栏'); break; }
      const ascItem = (extractMvuCollectibles(sd, { ownerId }).ascension || [])[0];
      if (!ascItem || !ascItem.payload) { toast('找不到该登神长阶'); break; }
      const full = ascItem.payload;
      let value = null;
      if (part === 'kingdom') value = full.神国;
      else if (part === 'godhead') value = full.神位;
      else {
        const slot = typeof ASCENSION_PART_SLOTS !== 'undefined' ? ASCENSION_PART_SLOTS[part] : '';
        const entries = slot && full[slot] ? full[slot][key] : null;
        if (!entries) { toast('找不到该部件'); break; }
        value = { abilityName: key, entries };
      }
      const r = await collectAscensionPartToLibrary(ascItem.ownerName, part, value, { level: ascItem.level });
      toast(r.ok
        ? (r.added ? `已单独收藏${ascensionPartLabel(part)}「${r.payload.name}」` : (r.reason || '收藏库已有相同部件'))
        : ('收藏失败：' + r.reason), 3800);
      runUiAsync(renderZaowuSubTab());
      break;
    }
    case 'mvu-collect-asc-parts': {
      const ownerId = (el && el.dataset.owner) || UI.state.mvuOwner;
      const sd = UI.state.mvuStatData;
      if (!sd) { toast('请先读取状态栏'); break; }
      const ascItem = (extractMvuCollectibles(sd, { ownerId }).ascension || [])[0];
      if (!ascItem || !ascItem.payload) { toast('找不到该登神长阶'); break; }
      const parts = typeof ascensionPartEntries === 'function' ? ascensionPartEntries(ascItem.payload, ascItem.ownerName) : [];
      if (!parts.length) { toast('这个登神长阶没有可拆出的部件'); break; }
      let added = 0;
      let skipped = 0;
      for (const pt of parts) {
        const r = await collectAscensionPartToLibrary(ascItem.ownerName, pt.part, pt.value, { level: ascItem.level });
        if (r.ok && r.added) added++; else skipped++;
      }
      toast(`已拆件收藏 ${added} 条（跳过重复 ${skipped} 条）`, 3800);
      runUiAsync(renderZaowuSubTab());
      break;
    }
    case 'mvu-collect-all': {
      const sd = UI.state.mvuStatData;
      if (!sd) { toast('请先读取状态栏'); break; }
      const r = await collectMvuCategoryAll(UI.state.mvuKind, sd, UI.state.mvuOwner);
      toast(r.ok
        ? (UI.state.mvuKind === 'ascension'
          ? (r.added ? `已收藏登神长阶${r.added}条（跳过 ${r.skipped} 条）` : `没有可收藏的登神长阶（跳过 ${r.skipped} 条）`)
          : `已收藏 ${r.added} 条（跳过重复 ${r.skipped} 条）`)
        : r.reason, 3000);
      runUiAsync(renderZaowuSubTab());
      break;
    }
    case 'ai-forge-item': {
      if (getProviderInfo().id === 'none') { toast('请先在 ⚙ 设置 → 接口 里配置模型，或切到酒馆连接预设/主 API'); openSettings('api'); break; }
      const kind = UI.root.querySelector('[data-forge-kind]').value;
      const rarityEl = UI.root.querySelector('[data-forge-rarity]');
      const rarity = rarityEl ? rarityEl.value : 'auto';
      const idea = UI.root.querySelector('[data-forge-idea]').value;
      toast('AI 正在按世界书规则造物…', 6000);
      setBusy(true, el);
      try {
        const r = await forgeZaowuItemWithAI(kind, idea, {
          rarity,
          saveToLibrary: true,
          useLowestCost: true,
          learnNativeExamples: true,
          bundle: UI.state.bundle || null,
        });
        if (r.ok || r.payload) {
          UI.state.aiForged = {
            kind,
            payload: r.payload,
            rawJson: JSON.stringify(r.payload, null, 2),
            saved: !!r.savedToLibrary,
            reviseRounds: 0,
            reviseText: '',
          };
          UI.state.zwKind = kind;
          runUiAsync(renderZaowuSubTab());
          if (r.ok && r.savedToLibrary) {
            toast(`已按同品质最低档先存入自定义${ZAOWU_LABELS[kind]}：${r.payload.name}`, 3800);
          } else {
            toast(r.ok ? '已生成预览（未连接角色卡，暂未写入自定义类）' : '已生成但部分字段需手改：' + r.reason, 4200);
          }
        } else {
          toast('生成失败：' + r.reason, 4200);
        }
      } finally {
        setBusy(false, el);
      }
      break;
    }
    case 'ai-forge-save':
    case 'ai-forge-save-splice': {
      const f = UI.state.aiForged;
      const kind = (f && f.kind) || (UI.root.querySelector('[data-forge-kind]') && UI.root.querySelector('[data-forge-kind]').value);
      const previewEl = UI.root.querySelector('[data-forge-preview]');
      if (!previewEl || !previewEl.value.trim()) { toast('先生成或填入造物 JSON'); break; }
      let payload;
      try { payload = JSON.parse(previewEl.value); }
      catch (e) { toast('JSON 格式有误：' + e.message, 3600); break; }
      const r = await zaowuAddLibraryEntry(kind, payload);
      if (!r.ok) { toast(r.reason, 3400); break; }
      if (UI.state.aiForged) {
        UI.state.aiForged.payload = payload;
        UI.state.aiForged.rawJson = previewEl.value;
        UI.state.aiForged.saved = true;
      }
      if (act === 'ai-forge-save-splice') {
        const sp = spliceZaowuIntoBundle(UI.state.bundle, kind, payload);
        if (sp.ok) {
          renderAll(sp.bundle);
          toast(`已存入自定义${ZAOWU_LABELS[kind]}并拼入开局：${sp.name}`, 3200);
        } else {
          toast(`已存入库，但拼入失败：${sp.reason}`, 3400);
        }
      } else {
        toast(r.added ? `已存入自定义${ZAOWU_LABELS[kind]}` : r.reason, 3200);
      }
      runUiAsync(renderZaowuSubTab());
      break;
    }
    case 'ai-forge-revise': {
      if (UI.state.busy) { toast('AI 正在处理中，请稍候…'); break; }
      if (getProviderInfo().id === 'none') { toast('请先在 ⚙ 设置 → 接口 里配置模型，或切到酒馆连接预设/主 API'); openSettings('api'); break; }
      const f = UI.state.aiForged;
      if (!f || !f.payload) { toast('请先生成一条造物，再进行二次修改'); break; }
      const ta = UI.root.querySelector('[data-forge-revise]');
      const changes = (ta && ta.value || '').trim();
      if (!changes) {
        toast('请先填写二次修改要求');
        if (ta && typeof ta.focus === 'function') ta.focus();
        break;
      }
      let currentPayload = f.payload;
      const previewEl = UI.root.querySelector('[data-forge-preview]');
      if (previewEl && previewEl.value.trim()) {
        try { currentPayload = JSON.parse(previewEl.value); }
        catch (e) { toast('上方预览 JSON 格式有误，请修正后再二次修改：' + e.message, 3800); break; }
      }
      toast('AI 正在按你的要求二次修改当前造物…', 6000);
      setBusy(true, el);
      try {
        const r = await reviseSingleItemWithAI(f.kind, currentPayload, changes, {
          saveToLibrary: true,
          useLowestCost: true,
          learnNativeExamples: true,
          bundle: UI.state.bundle || null,
        });
        if (r.ok || r.payload) {
          const nextRounds = r.ok ? (Number(f.reviseRounds) || 0) + 1 : (Number(f.reviseRounds) || 0);
          UI.state.aiForged = {
            kind: f.kind,
            payload: r.payload,
            rawJson: JSON.stringify(r.payload, null, 2),
            saved: !!r.savedToLibrary,
            reviseRounds: nextRounds,
            reviseText: r.ok ? '' : changes,
          };
          UI.state.zwKind = f.kind;
          runUiAsync(renderZaowuSubTab());
          const loreNote = r.loreRoute && r.loreRoute.pickedCount ? `，带上世界书 ${r.loreRoute.pickedCount} 条` : '';
          if (r.ok && r.savedToLibrary) {
            toast(`二次修改完成（第 ${nextRounds} 轮），已按最低档存入自定义${ZAOWU_LABELS[f.kind]}：${r.payload.name}${loreNote}`, 4000);
          } else {
            toast(r.ok ? `二次修改完成（第 ${nextRounds} 轮，未连接角色卡，暂未写入自定义类）${loreNote}` : '二次修改已返回但部分字段需手改：' + r.reason, 4200);
          }
        } else {
          toast('二次修改失败：' + r.reason, 4200);
        }
      } finally {
        setBusy(false, el);
      }
      break;
    }
    case 'ai-forge-revise-clear': {
      const ta = UI.root.querySelector('[data-forge-revise]');
      if (ta) {
        ta.value = '';
        if (typeof ta.focus === 'function') ta.focus();
      }
      if (UI.state.aiForged) UI.state.aiForged.reviseText = '';
      break;
    }
    case 'ai-forge-discard': {
      UI.state.aiForged = null;
      renderForgePending();
      toast('已丢弃该次生成结果（未存入造物库）', 2400);
      break;
    }

    /* ----- 本机档案 ----- */
    case 'ar-save': {
      if (!b) { toast('先在「造物」配置开局'); break; }
      const entry = saveToArchive(b);
      toast('已存进本机档案：' + entry.name, 3200);
      renderArchiveTab();
      break;
    }
    case 'ar-refresh': renderArchiveTab(); break;
    case 'ar-load': {
      const entry = getArchive(el && el.dataset.id);
      if (!entry) { toast('档案已不存在'); break; }
      renderAll(entry.bundle);
      switchTab('sheet');
      toast('已载入：' + entry.name, 3000);
      break;
    }
    case 'ar-to-cs': {
      const entry = getArchive(el && el.dataset.id);
      if (!entry) { toast('档案已不存在'); break; }
      const preset = bundleToStartPreset(entry.bundle, { name: entry.name });
      const r = await saveStartPreset(preset);
      toast(r.ok ? `已转存至自定义开局「${r.preset.name}」` : r.reason, 3200);
      renderArchiveTab();
      break;
    }
    case 'ar-export': {
      const entry = getArchive(el && el.dataset.id);
      if (!entry) { toast('档案已不存在'); break; }
      download(`命定开局-${entry.name.replace(/[\\/:*?"<>|]/g, '_')}.json`, toBundleJson(entry.bundle));
      toast('已导出 JSON');
      break;
    }
    case 'ar-del': {
      const id = el && el.dataset.id;
      confirmTwice('ar-del:' + id, el, '再点删除', () => {
        removeArchive(id);
        toast('已删除本机档案');
        renderArchiveTab();
      });
      break;
    }

    /* ----- 编辑 ----- */
    case 'edit-apply': applyEdit(); break;
    case 'asc-seventh-oneclick': {
      let target = b;
      if (target) syncEditFieldsToBundle(target);
      else target = createBlankOpening({ level: 25, talent: 'cs_zhuoyue' });
      const keepTalent = target.hero && target.hero.talent && target.hero.talent.isCustomStart
        ? target.hero.talentLevel : 'cs_zhuoyue';
      const next = forgeSeventhTierBundle(target, { stage: 'new', talent: keepTalent, keepAscension: true });
      renderAll(next);
      toast('已执行');
      break;
    }
    case 'asc-stage': {
      if (!b) { toast('先初始化开局'); break; }
      syncEditFieldsToBundle(b);
      const stage = (el && el.dataset.stage) || 'new';
      const stageMeta = (typeof SEVENTH_TIER_STAGE_META !== 'undefined' ? SEVENTH_TIER_STAGE_META : []).find(s => s.id === stage);
      const keepTalent = b.hero && b.hero.talent && b.hero.talent.isCustomStart ? b.hero.talentLevel : 'cs_zhuoyue';
      const next = forgeSeventhTierBundle(b, { stage, talent: keepTalent, keepAscension: false });
      renderAll(next);
      const asc = next.hero.登神长阶;
      toast(`已填入「${stageMeta ? stageMeta.label : stage}」：${asc.神位} · ${Object.keys(asc.法则).length} 法则${asc.神国 && asc.神国.名称 ? ' · 神国「' + asc.神国.名称 + '」' : ''}`, 4600);
      break;
    }
    case 'asc-save-native': {
      if (!b) { toast('先初始化开局'); break; }
      syncEditFieldsToBundle(b);
      try {
        const r = await saveSeventhTierStartPreset({ bundle: b });
        if (r.saved && r.saved.ok) {
          renderArchiveTab();
          toast(`已生成并保存原版第七层级预设「${r.saved.preset.name}」`, 4400);
        } else {
          toast('保存失败：' + ((r.saved && r.saved.reason) || '当前版本不支持保存'), 4400);
        }
      } catch (e) {
        toast('保存失败：' + (e && e.message ? e.message : String(e)), 4400);
      }
      break;
    }
    case 'inject-asc-only': {
      if (!b) { toast('先初始化开局'); break; }
      syncEditFieldsToBundle(b);
      const ascCheck = typeof normalizeAscension === 'function' ? normalizeAscension(b.hero.登神长阶, b.hero.level) : null;
      if (!ascCheck || !ascCheck.神位 || !Object.keys(ascCheck.法则 || {}).length) {
        toast('登神长阶不完整：至少需要「神位 + 1 条法则」。先点「一键第七层级」或补好再单注入。', 4600);
        break;
      }
      const cur = typeof getCurrentStatData === 'function' ? getCurrentStatData() : { ok: false };
      const curLv = (cur && cur.ok && cur.statData && cur.statData.主角) ? (Number(cur.statData.主角.等级) || 0) : 0;
      if (curLv && Number(b.hero.level) && curLv !== Number(b.hero.level)) {
        toast(`当前聊天主角为 Lv.${curLv}，开局是 Lv.${b.hero.level}；已取消单注入，避免把高等级登神长阶写进低等级角色。请先用原版踏上旅程或整表注入。`, 5600);
        break;
      }
      const r = await injectAscensionOnly(b.hero.登神长阶, { level: b.hero.level });
      if (r.ok) {
        toast(`已只写入登神长阶（Lv.${r.level} · 神位「${r.asc.神位}」 · ${Object.keys(r.asc.法则).length} 法则 · ${r.via}）`, 4800);
      } else {
        toast('只注入失败：' + r.reason, 4800);
      }
      break;
    }
    case 'arm-asc-post': {
      if (!b) { toast('先初始化开局'); break; }
      syncEditFieldsToBundle(b);
      const enh = typeof getActiveCustomStartEnhancer === 'function' ? getActiveCustomStartEnhancer() : null;
      if (!enh || typeof enh.armSeventhTierPostJourney !== 'function') {
        toast('未检测到打开的自定义开局界面；请先打开自定义开局消息', 4400);
        break;
      }
      const r = enh.armSeventhTierPostJourney({ asc: b.hero.登神长阶, level: b.hero.level });
      toast(r.ok ? r.message : r.reason, 5200);
      break;
    }
    case 'edit-reset': {
      const fresh = (b && b._sourcePreset)
        ? startPresetToBundle(b._sourcePreset)
        : createBlankOpening({ talent: 'cs_putong' });
      renderAll(fresh);
      UI.state.aiReviseRounds = 0;
      setAiReviseStatus('基于当前开局');
      toast((b && b._sourcePreset) ? '已还原成预设初始结果' : '已重置为空白自定义开局', 2800);
      break;
    }
    case 'edit-add': {
      const kind = el && el.dataset.list;
      const host = UI.root.querySelector(`[data-editlist="${kind}"]`);
      if (!host) break;
      if (host.querySelector('.do-none')) host.innerHTML = '';
      const label = kind === 'skills' ? '新技能' : kind === 'backpack' ? '新道具' : '新装备';
      const n = host.querySelectorAll('.do-editrow').length + 1;
      host.insertAdjacentHTML('beforeend', editRowHtml(kind, label + n, {}));
      const added = host.lastElementChild;
      if (added && added.tagName === 'DETAILS') added.open = true;
      break;
    }
    case 'attr-base-plus': adjustAttrAllocation('base', el.dataset.attr, 1); break;
    case 'attr-base-minus': adjustAttrAllocation('base', el.dataset.attr, -1); break;
    case 'attr-alloc-plus': adjustAttrAllocation('alloc', el.dataset.attr, 1); break;
    case 'attr-alloc-minus': adjustAttrAllocation('alloc', el.dataset.attr, -1); break;
    case 'attr-autofill': autoFillAttrAllocation(); break;
    case 'edit-del': {
      const row = el && el.closest('.do-editrow');
      const listEl = row && row.closest('[data-editlist]');
      const cardEl = row && row.closest('.do-card');
      if (row) row.remove();
      if (cardEl && listEl) {
        const cnt = listEl.querySelectorAll('.do-editrow').length;
        const tagEl = cardEl.querySelector('.do-cardtitle .do-tag');
        if (tagEl) tagEl.textContent = `${cnt} 件`;
      }
      if (typeof updateEditStats === 'function') updateEditStats();
      break;
    }
    case 'asc-add': {
      const slot = el && el.dataset.ascSlot;
      const host = UI.root.querySelector(`[data-asc-list="${slot}"]`);
      if (!host || !slot) break;
      if (host.querySelector('.do-none')) host.innerHTML = '';
      host.insertAdjacentHTML('beforeend', ascRowHtml(slot, '', {}));
      break;
    }
    case 'asc-del': {
      const row = el && el.closest('.do-asc-row');
      if (row) row.remove();
      break;
    }
    case 'asc-part-save': {
      const row = el && el.closest('.do-asc-row');
      if (!row) break;
      const slot = row.dataset.ascSlot;
      const part = (typeof ASCENSION_SLOT_PARTS !== 'undefined' && ASCENSION_SLOT_PARTS[slot]) || '';
      if (!part) { toast('未知的部件类型'); break; }
      const nameEl = row.querySelector('[data-asc-name]');
      const effEl = row.querySelector('[data-asc-effects]');
      const abilityName = nameEl ? nameEl.value.trim() : '';
      if (!abilityName) { toast('先填能力名称再收藏'); break; }
      const entries = parseAscensionEffectsText(effEl ? effEl.value : '');
      const level = UI.state.bundle && UI.state.bundle.hero ? UI.state.bundle.hero.level : 25;
      const r = await collectAscensionPartToLibrary('主角', part, { abilityName, entries }, { level });
      toast(r.ok
        ? (r.added ? `已单独收藏${ascensionPartLabel(part)}「${abilityName}」` : (r.reason || '收藏库已有相同部件'))
        : ('收藏失败：' + r.reason), 3800);
      if (r.ok) {
        UI.state.ascLibKind = part;
        await renderAscensionLibrary();
      }
      break;
    }
    case 'asc-part-save-godhead': {
      const card = UI.root && UI.root.querySelector('[data-asc-card]');
      const input = card && card.querySelector('[data-asc="神位"]');
      const godhead = input ? input.value.trim() : '';
      if (!godhead) { toast('先填写神位再收藏'); break; }
      const level = UI.state.bundle && UI.state.bundle.hero ? UI.state.bundle.hero.level : 25;
      const r = await collectAscensionPartToLibrary('主角', 'godhead', godhead, { level });
      toast(r.ok
        ? (r.added ? `已单独收藏神位「${godhead}」` : (r.reason || '收藏库已有相同神位'))
        : ('收藏失败：' + r.reason), 3800);
      if (r.ok) {
        UI.state.ascLibKind = 'godhead';
        await renderAscensionLibrary();
      }
      break;
    }
    case 'asc-part-save-kingdom': {
      const card = UI.root && UI.root.querySelector('[data-asc-card]');
      const nameEl = card && card.querySelector('[data-asc="神国.名称"]');
      const descEl = card && card.querySelector('[data-asc="神国.描述"]');
      const kingdom = {
        名称: nameEl ? nameEl.value.trim() : '',
        描述: descEl ? descEl.value.trim() : '',
      };
      if (!kingdom.名称 && !kingdom.描述) { toast('先填写神国名称或描述再收藏'); break; }
      const level = UI.state.bundle && UI.state.bundle.hero ? UI.state.bundle.hero.level : 25;
      const r = await collectAscensionPartToLibrary('主角', 'kingdom', kingdom, { level });
      toast(r.ok
        ? (r.added ? `已单独收藏神国「${kingdom.名称 || '未命名'}」` : (r.reason || '收藏库已有相同神国'))
        : ('收藏失败：' + r.reason), 3800);
      if (r.ok) {
        UI.state.ascLibKind = 'kingdom';
        await renderAscensionLibrary();
      }
      break;
    }
    case 'asc-lib-apply-part': {
      const hit = await findAscensionEntry(el && el.dataset.id);
      if (!hit || !hit.payload || !hit.payload.part) { toast('收藏库中找不到该部件'); break; }
      if (!UI.state.bundle) { toast('先初始化开局'); break; }
      syncEditFieldsToBundle(UI.state.bundle);
      const r = applyAscensionPartToBundle(UI.state.bundle, hit.payload.part, hit.payload);
      if (!r.ok) { toast(r.reason, 3400); break; }
      renderAll(UI.state.bundle);
      toast(`已把${ascensionPartLabel(hit.payload.part)}「${hit.payload.name}」拼入当前登神长阶`, 3400);
      break;
    }
    case 'asc-lib-save': {
      if (!UI.state.bundle) { toast('先初始化开局'); break; }
      const payload = ascensionLibraryPayloadFromBundle(UI.state.bundle);
      const r = typeof zaowuAddAscensionEntry === 'function'
        ? await zaowuAddAscensionEntry(payload)
        : { ok: false, reason: '收藏库未就绪' };
      toast(r.ok
        ? (r.added ? `已收藏登神长阶「${payload.name}」` : (r.reason || '收藏库已有相同的登神长阶'))
        : ('收藏失败：' + r.reason), 3800);
      if (r.ok) await renderAscensionLibrary();
      break;
    }
    case 'asc-lib-save-chat': {
      const stat = typeof getCurrentStatData === 'function' ? getCurrentStatData() : { ok: false, reason: '不支持读取状态栏' };
      if (!stat.ok || !stat.statData) { toast(stat.reason || '当前聊天未检测到状态栏变量', 3400); break; }
      const hero = (stat.statData && stat.statData.主角) || {};
      const rawAsc = hero.登神长阶 !== undefined ? hero.登神长阶 : hero.stairway;
      const r = typeof collectMvuAscensionToLibrary === 'function'
        ? await collectMvuAscensionToLibrary('主角', rawAsc, hero.等级)
        : { ok: false, reason: '收藏库未就绪' };
      toast(r.ok
        ? (r.added ? `已收藏聊天中主角的登神长阶「${r.payload.name}」` : (r.reason || '收藏库已有相同的登神长阶'))
        : ('收藏失败：' + r.reason), 3800);
      if (r.ok) await renderAscensionLibrary();
      break;
    }
    case 'asc-lib-new': {
      if (!UI.state.bundle) break;
      syncEditFieldsToBundle(UI.state.bundle);
      UI.state.bundle.hero.登神长阶 = {
        是否开启: false, 要素: {}, 权能: {}, 法则: {}, 神位: '',
        神国: { 名称: '', 描述: '' },
      };
      renderAll(UI.state.bundle);
      toast('已新建空白登神长阶，可直接填写要素/权能/法则/神国/神位', 3200);
      break;
    }
    case 'asc-lib-refresh': {
      await renderAscensionLibrary();
      toast('登神长阶收藏库已刷新', 2200);
      break;
    }
    case 'asc-lib-load':
    case 'asc-lib-splice': {
      const hit = await findAscensionEntry(el && el.dataset.id);
      if (!hit) { toast('收藏库中找不到该登神长阶'); break; }
      syncEditFieldsToBundle(UI.state.bundle);
      applyAscensionToBundle(UI.state.bundle, hit.payload);
      renderAll(UI.state.bundle);
      toast(act === 'asc-lib-load'
        ? `已载入「${hit.payload.name}」到编辑器`
        : `已把「${hit.payload.name}」拼入当前开局`, 3000);
      break;
    }
    case 'asc-lib-del': {
      const r = typeof zaowuRemoveAscensionEntry === 'function'
        ? await zaowuRemoveAscensionEntry(el && el.dataset.id)
        : { ok: false, reason: '收藏库未就绪' };
      if (r.ok) {
        await renderAscensionLibrary();
        toast('已从登神长阶收藏库删除', 2200);
      } else {
        toast(r.reason || '删除失败', 3000);
      }
      break;
    }
    case 'repair-mvu-asc': {
      if (typeof repairCurrentChatAscension !== 'function') { toast('当前版本不支持自动修复'); break; }
      setBusy(true, el);
      try {
        const r = await repairCurrentChatAscension();
        if (r.ok) {
          toast(`已规范修复当前聊天 Lv.${r.level || '?'} 登神长阶（${r.isOpen ? '已开启' : '未开启'} · 法则 ${r.lawCount} · ${r.via}）`, 3800);
        } else {
          toast('修复失败：' + r.reason, 4200);
        }
      } finally {
        setBusy(false, el);
      }
      break;
    }
    case 'edit-apply-json': applyEditJson(); break;

    /* ----- 世界书绑定卡、勾选与方案保存 ----- */
    case 'lore-bind-current': changeCardBinding(''); break;
    case 'lore-save': saveLoreManualAndBudget(); break;
    case 'lore-refresh': renderLoreTab(); break;
    case 'lore-recommend': {
      if (!LORE_UI.books.length) { toast('没有可用的世界书'); break; }
      const apply = async () => {
        const r = await autoSelectRecommendedLore(LORE_UI.books);
        resetLoreFilters(true);
        await renderLoreRoutePreview();
        toast('已选择 ' + r.count + ' 条建角推荐');
      };
      if (loreSelectedSet().size) confirmTwice('recommend', el, '确认替换手选条目', () => runUiAsync(apply()));
      else await apply();
      break;
    }
    case 'lore-route-preview': {
      await renderLoreRoutePreview();
      break;
    }
    case 'lore-route-clear-excluded': {
      clearLoreExcluded();
      renderLoreEntries();
      await renderLoreRoutePreview();
      toast('已恢复全部被排除的自动条目');
      break;
    }
    case 'lore-route-exclude': {
      excludeLoreEntry(el.dataset.book, Number(el.dataset.uid));
      renderLoreEntries();
      await renderLoreRoutePreview();
      toast(`已在本次自动挑选中排除「${el.dataset.book}」条目`, 2600);
      break;
    }
    case 'lore-route-restore': {
      restoreLoreEntry(el.dataset.book, Number(el.dataset.uid));
      renderLoreEntries();
      await renderLoreRoutePreview();
      toast('已恢复该条目');
      break;
    }
    case 'lore-reset-filters': resetLoreFilters(false); break;
    case 'lore-more':
      LORE_UI.limit += 60;
      renderLoreEntries(true);
      break;
    case 'lore-batch': {
      const { rows } = loreResults();
      if (!rows.length) break;
      const checked = rows.some(r => !r.checked);
      const apply = () => {
        setLoreGroupSelection(rows, checked);
        renderLoreEntries(true);
        runUiAsync(renderLoreRoutePreview());
      };
      if (rows.length > 20 || (!checked && rows.length > 1)) {
        const key = 'lore-batch';
        confirmTwice(key, el, checked ? '确认全选 ' + rows.length + ' 条' : '确认取消 ' + rows.length + ' 条', apply);
      } else apply();
      break;
    }
    case 'lore-clear': {
      confirmTwice('clear-lore', el, '再点确认清空', () => {
        setLoreSelection([]);
        setLoreManual('');
        clearLoreExcluded();
        UI.root.querySelector('[data-lore-manual]').value = '';
        resetLoreFilters(false);
        runUiAsync(renderLoreRoutePreview());
        toast('已清空手选、补充和排除记录');
      });
      break;
    }
    case 'lore-profile-save': {
      const inp = UI.root.querySelector('[data-lore-profile-name]');
      const name = inp ? inp.value.trim() : '';
      const route = currentAutoRoute();
      const snap = saveLoreProfile(name, route ? { route, ctx: route.ctx } : null);
      if (inp) inp.value = '';
      renderLoreProfilesSelect();
      toast(`已保存方案「${snap.name}」（${loreSnapshotCount(snap)} 条）`, 2800);
      break;
    }
    case 'lore-round-record': {
      const inp = UI.root.querySelector('[data-lore-profile-name]');
      const label = inp ? inp.value.trim() : '';
      const route = currentAutoRoute();
      const snap = recordLoreRound(label || undefined, route ? { route, ctx: route.ctx } : null);
      if (!snap) { toast('当前既没有自动命中，也没有手动勾选或手动补充'); break; }
      if (inp) inp.value = '';
      renderLoreProfilesSelect();
      toast(`已记录本轮选择：${snap.name}`, 2600);
      break;
    }
    case 'lore-profile-load': {
      const sel = UI.root.querySelector('[data-lore-profile-select]');
      const val = sel ? sel.value : '';
      if (!val) { toast('先选一个方案或轮次记录'); break; }
      const [kind, id] = val.split(':');
      const snap = kind === 'profile' ? loadLoreProfile(id) : loadLoreRound(id);
      if (!snap) { toast('记录不存在'); break; }
      await renderLoreTab();
      toast(`已恢复「${snap.name}」（${loreSnapshotCount(snap)} 条）`, 2800);
      break;
    }
    case 'lore-profile-del': {
      const sel = UI.root.querySelector('[data-lore-profile-select]');
      const val = sel ? sel.value : '';
      if (!val) { toast('先选要删除的方案或记录'); break; }
      const [kind, id] = val.split(':');
      if (kind === 'profile') removeLoreProfile(id);
      else removeLoreRound(id);
      renderLoreProfilesSelect();
      toast('已删除该世界书选择记录');
      break;
    }

    /* ----- LLM 与提示词 ----- */
    case 'refresh-profiles': {
      renderConnectionProfilesSelect();
      renderProviderTag();
      const info = typeof listConnectionProfiles === 'function' ? listConnectionProfiles() : { profiles: [] };
      toast(info.profiles.length ? `已读取 ${info.profiles.length} 个酒馆连接预设` : '未检测到酒馆连接预设，请先在酒馆「API 连接」保存预设', 2600);
      break;
    }
    case 'save-llm': {
      const patch = readLlmForm();
      saveLLMConfig(patch);
      renderProviderTag();
      toast('已保存到本机');
      break;
    }
    case 'test-llm': {
      saveLLMConfig(readLlmForm());
      renderProviderTag();
      const st = UI.root.querySelector('[data-llm-status]');
      st.textContent = '测试中…';
      setBusy(true, el);
      try {
        const r = await testLLM();
        st.textContent = r.ok ? `✓ 可用，${r.latency}ms，返回：${r.text}` : `✗ ${r.error}（${r.latency}ms）`;
        st.className = 'do-status ' + (r.ok ? 'ok' : 'bad');
      } finally {
        setBusy(false, el);
      }
      break;
    }
    case 'clear-llm': {
      saveLLMConfig({ mode: 'openai', profileId: '', profileName: '', profileIncludePreset: false, baseUrl: '', apiKey: '', model: '', polishOpening: false });
      fillLlmForm();
      renderProviderTag();
      UI.root.querySelector('[data-llm-status]').textContent = '已清除';
      toast('已清除模型配置');
      break;
    }
    case 'prompt-save': {
      const id = UI.state.promptId;
      const sysEl = UI.root.querySelector('[data-prompt-system]');
      const usrEl = UI.root.querySelector('[data-prompt-user]');
      setPromptOverride(id, {
        system: sysEl ? sysEl.value : '',
        user: usrEl ? usrEl.value : '',
      });
      renderPromptsPanel();
      toast('已保存提示词覆盖');
      break;
    }
    case 'prompt-reset': {
      resetPromptOverride(UI.state.promptId);
      renderPromptsPanel();
      toast('已恢复默认提示词');
      break;
    }
    default: break;
  }
}

function renderConnectionProfilesSelect() {
  if (!UI.root) return;
  const sel = UI.root.querySelector('[data-llm="profileId"]');
  const cntTag = UI.root.querySelector('[data-profile-count]');
  if (!sel) return;
  const info = typeof listConnectionProfiles === 'function'
    ? listConnectionProfiles()
    : { ok: false, available: false, selectedProfileId: '', profiles: [] };
  const activeProf = info.profiles.find(p => p.id === info.selectedProfileId);
  const opts = [
    `<option value="__current__">跟随酒馆当前连接预设${activeProf ? `（${esc(activeProf.name)}）` : ''}</option>`,
  ];
  info.profiles.forEach(p => {
    const detail = [p.model, p.api].filter(Boolean).join(' · ');
    opts.push(`<option value="${esc(p.id)}" data-profile-name="${esc(p.name)}">${esc(p.name)}${detail ? ` (${esc(detail)})` : ''}</option>`);
  });
  sel.innerHTML = opts.join('');

  const curId = llmConfig.profileId || '';
  if (curId && (curId === '__current__' || info.profiles.some(p => p.id === curId))) {
    sel.value = curId;
  } else if (llmConfig.profileName) {
    const byName = info.profiles.find(p => p.name === llmConfig.profileName);
    sel.value = byName ? byName.id : '__current__';
  } else {
    sel.value = info.selectedProfileId || (info.profiles[0] && info.profiles[0].id) || '__current__';
  }

  if (cntTag) {
    cntTag.textContent = info.profiles.length
      ? `${info.profiles.length} 个预设${info.available ? '' : '（请求服务未就绪）'}`
      : '未读取到预设';
  }
}

function readLlmForm() {
  const out = {};
  UI.root.querySelectorAll('[data-llm]').forEach(el => {
    const key = el.dataset.llm;
    if (el.type === 'checkbox') out[key] = el.checked;
    else if (el.type === 'number') out[key] = Number(el.value);
    else out[key] = el.value.trim();
  });
  const profSel = UI.root.querySelector('[data-llm="profileId"]');
  if (profSel && profSel.selectedOptions && profSel.selectedOptions[0]) {
    out.profileName = profSel.selectedOptions[0].dataset.profileName || '';
  }
  return out;
}

function fillLlmForm() {
  renderConnectionProfilesSelect();
  UI.root.querySelectorAll('[data-llm]').forEach(el => {
    const key = el.dataset.llm;
    const v = llmConfig[key];
    if (el.type === 'checkbox') el.checked = !!v;
    else if (v != null && !(key === 'profileId' && !v)) el.value = v;
  });
  syncLlmModeVisibility();
}

function syncLlmModeVisibility() {
  if (!UI.root) return;
  const modeEl = UI.root.querySelector('[data-llm="mode"]');
  const openaiBox = UI.root.querySelector('[data-llm-openai-box]');
  const profileBox = UI.root.querySelector('[data-llm-profile-box]');
  const mode = modeEl ? modeEl.value : 'openai';
  if (openaiBox) openaiBox.hidden = mode !== 'openai';
  if (profileBox) profileBox.hidden = mode !== 'profile';
}

function renderProviderTag() {
  const info = getProviderInfo();
  const tag = UI.root && UI.root.querySelector('[data-provider]');
  if (tag) tag.textContent = info.label;
  if (UI.root) {
    UI.root.querySelectorAll('[data-ai-provider]').forEach(el => { el.textContent = info.label; });
    UI.root.querySelectorAll('[data-provider-inline]').forEach(el => { el.textContent = info.label; });
    const gear = UI.root.querySelector('[data-act="open-settings"]');
    if (gear) {
      gear.dataset.providerState = info.id === 'none' ? 'warn' : 'ok';
      gear.title = info.id === 'none'
        ? '设置：模型接口未配置 · 界面配色'
        : `设置：${info.label} · 界面配色`;
    }
  }
}

function openPanel(tab) {
  if (!UI.root || !UI.root.isConnected) mountUI();
  UI.els.backdrop.hidden = false;
  UI.els.panel.hidden = false;
  document.body.classList.add('do-open-body');
  applyUITheme();
  const targetTab = tab || UI.state.tab || 'edit';
  if (!UI.state.bundle) {
    const b = createBlankOpening({ talent: 'cs_putong' });
    UI.state.bundle = b;
    renderSheet(b);
    if (targetTab !== 'edit') renderEdit(b);
  } else {
    if (targetTab !== 'edit') renderEdit(UI.state.bundle);
    renderSheet(UI.state.bundle);
  }
  switchTab(targetTab);
}

function closePanel() {
  if (!UI.root) return;
  UI.els.backdrop.hidden = true;
  UI.els.panel.hidden = true;
  document.body.classList.remove('do-open-body');
}

function unmountUI() {
  if (UI.themeObserver) {
    try { UI.themeObserver.disconnect(); } catch (e) { /* ignore */ }
    UI.themeObserver = null;
  }
  if (UI._themeSyncTimer) {
    clearTimeout(UI._themeSyncTimer);
    UI._themeSyncTimer = 0;
  }
  if (UI._themeRaf && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(UI._themeRaf);
    UI._themeRaf = 0;
  }
  if (UI._onDocKeydown && typeof document !== 'undefined') {
    document.removeEventListener('keydown', UI._onDocKeydown);
    UI._onDocKeydown = null;
  }
  UI.confirmTimers.forEach(t => clearTimeout(t));
  UI.confirmTimers.clear();
  UI._searchTimers.forEach(t => clearTimeout(t));
  UI._searchTimers.clear();
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.remove('do-open-body');
  }
  if (UI.root && UI.root.parentNode) {
    UI.root.parentNode.removeChild(UI.root);
  }
  UI.root = null;
  UI.els = {};
}

function togglePanel() {
  if (!UI.root || !UI.root.isConnected) { openPanel(); return; }
  if (UI.els.panel.hidden) openPanel(); else closePanel();
}

function mountUI() {
  if (UI.root && UI.root.isConnected) return UI.root;
  if (UI.root) unmountUI();
  const holder = document.createElement('div');
  holder.className = 'do-root';
  holder.innerHTML = `<div class="do-backdrop" hidden></div>${buildPanelHtml()}`;
  document.body.appendChild(holder);

  UI.root = holder;
  UI.els.panel = holder.querySelector('.do-panel');
  UI.els.backdrop = holder.querySelector('.do-backdrop');
  UI.els.toast = holder.querySelector('.do-toast');

  const file = document.createElement('input');
  file.type = 'file';
  file.accept = '.json,application/json';
  file.hidden = true;
  holder.appendChild(file);
  UI.els.file = file;
  file.addEventListener('change', async () => {
    const f = file.files && file.files[0];
    file.value = '';
    if (!f) return;
    try {
      const text = await f.text();
      const r = await importZaowuJson(text);
      toast(r.ok ? `导入完成，当前共 ${r.count} 个模板（新增 ${r.addedEntries || 0} 条造物）` : '导入失败：' + r.reason, 4000);
      runUiAsync(renderZaowuSubTab());
    } catch (e) {
      toast('读取文件失败：' + (e && e.message ? e.message : e));
    }
  });

  const presetFile = document.createElement('input');
  presetFile.type = 'file';
  presetFile.accept = '.json,application/json';
  presetFile.hidden = true;
  holder.appendChild(presetFile);
  UI.els.presetFile = presetFile;
  presetFile.addEventListener('change', async () => {
    const f = presetFile.files && presetFile.files[0];
    presetFile.value = '';
    if (!f) return;
    try {
      const text = await f.text();
      const r = await importStartPresetsJson(text);
      toast(r.ok ? `已导入 ${r.imported} 个自定义开局预设（共 ${r.total} 个）` : '导入失败：' + r.reason, 4000);
      renderArchiveTab();
    } catch (e) {
      toast('读取预设文件失败：' + (e && e.message ? e.message : e));
    }
  });

  holder.addEventListener('click', ev => {
    const actEl = ev.target.closest('[data-act]');
    if (actEl) {
      ev.preventDefault();
      ev.stopPropagation();
      runUiAsync(onAction(actEl.dataset.act, actEl));
      return;
    }
    const tabEl = ev.target.closest('.do-tab');
    if (tabEl) { switchTab(tabEl.dataset.tab); return; }
    const subEl = ev.target.closest('.do-subtab');
    if (subEl) { switchEditSub(subEl.dataset.subtab); return; }
    const setTabEl = ev.target.closest('[data-settab]');
    if (setTabEl) { switchSettingsSub(setTabEl.dataset.settab); return; }
    const zwKindEl = ev.target.closest('[data-zw-kind]');
    if (zwKindEl) {
      UI.state.zwKind = zwKindEl.dataset.zwKind;
      UI.state.editingZaowuId = '';
      runUiAsync(renderZaowuSubTab());
      return;
    }
    const assembleKindEl = ev.target.closest('[data-assemble-kind]');
    if (assembleKindEl) {
      UI.state.assembleKind = assembleKindEl.dataset.assembleKind;
      runUiAsync(renderAssembleSection());
      return;
    }
    const ascLibKindEl = ev.target.closest('[data-asc-lib-kind]');
    if (ascLibKindEl) {
      UI.state.ascLibKind = ascLibKindEl.dataset.ascLibKind || 'all';
      runUiAsync(renderAscensionLibrary());
      return;
    }
    const mvuKindEl = ev.target.closest('[data-mvu-kind]');
    if (mvuKindEl) {
      UI.state.mvuKind = mvuKindEl.dataset.mvuKind;
      renderMvuSection();
      return;
    }
  });

  /* details 折叠状态回存（toggle 不冒泡，走捕获） */
  holder.addEventListener('toggle', ev => {
    if (ev.target && ev.target.matches && ev.target.matches('[data-geo-box]')) {
      GEO_UI.open = !!ev.target.open;
    }
  }, true);

  holder.addEventListener('input', ev => {
    if (ev.target.matches('[data-path^="hero.attrs."], [data-path="hero.destinyPoints"], [data-path="hero.reincarnationPoints"], [data-path="hero.raceName"], [data-path="hero.identities"]')) {
      updateEditStats();
    }
    if (ev.target.matches('.do-editrow [data-field="name"]')) {
      const row = ev.target.closest('.do-editrow');
      const nameEl = row && row.querySelector('.do-editrow-name');
      if (nameEl) nameEl.textContent = ev.target.value.trim() || '未命名';
    }
    if (ev.target.matches('[data-forge-preview]') && UI.state.aiForged) {
      UI.state.aiForged.rawJson = ev.target.value;
    }
    if (ev.target.matches('[data-assemble-search]')) {
      UI.state.assembleSearch = ev.target.value;
      debounceUiSearch('assemble', () => runUiAsync(renderAssembleSection()), 150);
    }
    if (ev.target.matches('[data-lore-search]')) {
      UI.root.querySelector('[data-act="lore-batch"]').disabled = true;
      debounceUiSearch('lore', () => renderLoreEntries(), 150);
    }
    if (ev.target.matches('[data-preset-search]')) {
      UI.state.presetSearch = ev.target.value;
      debounceUiSearch('preset', () => renderArchiveTab(), 150);
    }
    if (ev.target.matches('[data-zw-search]')) {
      UI.state.zwSearch = ev.target.value;
      debounceUiSearch('zw', () => runUiAsync(renderZaowuSubTab()), 150);
    }
    if (ev.target.matches('[data-theme="accent"], [data-theme="bg"], [data-theme="ink"]')) {
      const key = ev.target.dataset.theme;
      const val = normalizeUiHex(ev.target.value);
      if (typeof requestAnimationFrame === 'function') {
        if (UI._themeRaf) cancelAnimationFrame(UI._themeRaf);
        UI._themeRaf = requestAnimationFrame(() => {
          UI._themeRaf = 0;
          themeDraftPatch({ [key]: val });
        });
      } else {
        themeDraftPatch({ [key]: val });
      }
    }
  });

  holder.addEventListener('change', ev => {
    runUiAsync((async () => {
    if (ev.target.matches('[data-path="hero.talent"], [data-path="hero.level"]')) {
      updateEditStats();
      return;
    }
    if (ev.target.matches('[data-forge-kind]')) {
      syncForgeRarityOptions();
      return;
    }
    if (ev.target.matches('[data-mvu-owner]')) {
      UI.state.mvuOwner = ev.target.value || 'hero';
      renderMvuSection();
      return;
    }
    if (ev.target.matches('[data-geo-level]')) {
      handleGeoCascadeChange(ev.target);
      return;
    }
    if (ev.target.matches('[data-region-quick]')) {
      const reg = REGIONS.find(r => r.id === ev.target.value);
      if (reg && UI.state.bundle) {
        const city = reg.城市[0] || '';
        const spot = reg.场所[0] || '';
        const place = `${reg.大陆}-${reg.方位}-${reg.势力}-${city}-${spot}`;
        UI.state.bundle.world.region = reg;
        UI.state.bundle.world.city = city;
        UI.state.bundle.world.spot = spot;
        UI.state.bundle.world.地点 = place;
        UI.state.bundle.hero.currency = 'Z';
        const locInp = UI.root.querySelector('[data-path="world.地点"]');
        if (locInp) locInp.value = place;
        toast(`已填入地域「${reg.势力}」`, 2200);
      }
      return;
    }
    if (ev.target.matches('[data-origin-quick]')) {
      const ori = ORIGINS.find(o => o.id === ev.target.value);
      if (ori && UI.state.bundle) {
        const city = (UI.state.bundle.world && UI.state.bundle.world.city) || '灰石镇';
        const ids = (ori.身份 || []).map(s => s.replace(/\{city\}/g, city));
        const jobs = (ori.职业 || []).slice();
        const idInp = UI.root.querySelector('[data-path="hero.identities"]');
        const jobInp = UI.root.querySelector('[data-path="hero.jobs"]');
        if (idInp) idInp.value = ids.join('、');
        if (jobInp) jobInp.value = jobs.join('、');
        updateEditStats();
        toast(`已填入出身「${ori.name}」的身份与职业`, 2200);
      }
      return;
    }
    if (ev.target.matches('[data-lore-bind-char]')) {
      changeCardBinding(ev.target.value);
      return;
    }
    if (ev.target.matches('select[data-lore-book]')) {
      LORE_UI.book = ev.target.value;
      saveLoreState({ book: LORE_UI.book });
      renderLorePrefixOptions();
      renderLoreEntries();
    }
    if (ev.target.matches('[data-lore-prefix]')) {
      LORE_UI.prefix = ev.target.value;
      saveLoreState({ prefix: LORE_UI.prefix });
      renderLoreEntries();
    }
    if (ev.target.matches('[data-lore-only-selected]')) {
      if (ev.target.checked) resetLoreFilters(true);
      else { UI.state.loreOnlySelected = false; renderLoreEntries(); }
    }
    if (ev.target.matches('[data-lore-auto]')) {
      setLoreAuto(!!ev.target.checked);
      renderLoreEntries();
      await renderLoreRoutePreview();
      toast(ev.target.checked ? '已开启自动挑选：生成时按任务自动选条目' : '已关闭自动挑选：只发送手动勾选的条目', 2800);
      return;
    }
    if (ev.target.matches('[data-lore-strip]')) {
      saveLoreState({ stripWorkshopMeta: !!ev.target.checked });
      await renderLoreRoutePreview();
    }
    if (ev.target.matches('[data-lore-uid]')) {
      toggleLoreEntry(ev.target.dataset.entryBook, Number(ev.target.dataset.loreUid), ev.target.checked);
      if (UI.state.loreOnlySelected) renderLoreEntries(true);
      else updateLoreControls(loreResults());
      await renderLoreRoutePreview();
      return;
    }
    if (ev.target.matches('[data-llm="mode"]')) {
      if (ev.target.value === 'profile') renderConnectionProfilesSelect();
      syncLlmModeVisibility();
    }
    if (ev.target.matches('[data-prompt-id]')) {
      UI.state.promptId = ev.target.value;
      renderPromptsPanel();
    }
    if (ev.target.matches('[data-theme="mode"]')) {
      themeDraftPatch({ mode: ev.target.value });
      fillThemeForm();
    }
    if (ev.target.matches('[data-theme="accent"], [data-theme="bg"], [data-theme="ink"]')) {
      const key = ev.target.dataset.theme;
      themeDraftPatch({ [key]: normalizeUiHex(ev.target.value) });
      fillThemeForm();
    }
    })());
  });

  UI.els.backdrop.addEventListener('click', closePanel);
  UI._onDocKeydown = ev => {
    if (ev.key === 'Escape' && UI.els.panel && !UI.els.panel.hidden) closePanel();
  };
  document.addEventListener('keydown', UI._onDocKeydown);

  /* 酒馆切换明暗/主题色时，「跟随酒馆」自动同步 */
  if (typeof MutationObserver === 'function') {
    const scheduleThemeSync = () => {
      if (!UI.els.panel || UI.els.panel.hidden) return;
      clearTimeout(UI._themeSyncTimer);
      UI._themeSyncTimer = setTimeout(() => {
        UI._themeSyncTimer = 0;
        if (!UI.root || !UI.els.panel || UI.els.panel.hidden) return;
        applyUITheme();
        if (UI.state.tab === 'settings' && UI.state.settingsSub === 'appearance') fillThemeForm();
      }, 80);
    };
    UI.themeObserver = new MutationObserver(scheduleThemeSync);
    const themeWatch = { attributes: true, attributeFilter: ['style', 'class', 'data-theme', 'data-theme-mode'] };
    UI.themeObserver.observe(document.documentElement, themeWatch);
    if (document.body) UI.themeObserver.observe(document.body, themeWatch);
  }

  loadPromptOverrides();
  loadLoreState();
  loadLLMConfig();
  loadUITheme();
  fillLlmForm();
  fillThemeForm();
  applyUITheme();
  renderProviderTag();
  return holder;
}

function openInterface() {
  openSettings('api');
}

function openSettings(sub) {
  if (!UI.root) mountUI();
  if (UI.els.panel && UI.els.panel.hidden) openPanel('settings');
  else if (UI.state.tab !== 'settings') {
    UI.state.returnTab = UI.state.tab || 'edit';
    switchTab('settings');
  }
  switchSettingsSub(sub || UI.state.settingsSub || 'api');
}

export { openPanel, openSettings, mountUI, togglePanel, closePanel, unmountUI, renderAll, toast };
