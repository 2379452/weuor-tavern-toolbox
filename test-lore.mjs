import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { getLoreState, saveLoreState, setLoreGroupSelection, toggleLoreEntry } from './destiny-opening/index.js';

Object.defineProperty(globalThis, 'localStorage', { value: { setItem() {} }, configurable: true });
const source = readFileSync(new URL('./destiny-opening/panel.js', import.meta.url), 'utf8');
const from = source.indexOf('function filterLoreRows(');
const to = source.indexOf('function loreResults()', from);
const filter = runInNewContext('(' + source.slice(from, to) + ')');
const all = '__all__';
const entry = (uid, comment, category, content) => ({uid, comment, category, content});
const books = [
  {name:'原版', entries:[entry(1,'长剑','装备','武器'), entry(2,'药水','道具','恢复')]},
  {name:'DLC', entries:[entry(1,'短剑','装备','武器')]},
];

test('search combines book, category, title and body independently of letter case', () => {
  const {rows} = filter(books, new Set(), all, all, '  dlc  装备 剑 武器 ', false);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].key, 'DLC#1');
  assert.equal(filter(books,new Set(),'原版','装备','药水',false).rows.length, 0);
});

test('batch changes only matching rows and keeps other books, exclusions and manual text', () => {
  saveLoreState({selected:[{book:'原版',uid:2}], auto:false, manual:'补充', excluded:[{book:'DLC',uid:1}]});
  const {rows} = filter(books,new Set(),'原版',all,'长剑',false);
  setLoreGroupSelection(rows,true);
  assert.deepEqual(getLoreState().selected,[{book:'原版',uid:2},{book:'原版',uid:1}]);
  assert.deepEqual(getLoreState().excluded,[{book:'DLC',uid:1}]);
  setLoreGroupSelection(rows,false);
  assert.deepEqual(getLoreState().selected,[{book:'原版',uid:2}]);
  assert.equal(getLoreState().manual,'补充');
  assert.equal(getLoreState().auto,false);
});

test('checkbox does not trigger the book selector, even with equal ids across books', async () => {
  const start = source.indexOf("if (ev.target.matches('select[data-lore-book]'))");
  const end = source.indexOf("if (ev.target.matches('[data-llm=", start);
  const markup = source.match(/<input type="checkbox" data-lore-uid=[^>]+>/)[0];
  assert.ok(!markup.includes('data-lore-book='));
  assert.ok(markup.includes('data-entry-book='));
  saveLoreState({book:all, selected:[{book:'原版',uid:1}]});
  const target = { checked:true, dataset:{entryBook:'DLC',loreUid:'1'}, matches:q=>q==='[data-lore-uid]' };
  const change = runInNewContext('(async ev=>{'+source.slice(start,end)+'})', {
    UI:{state:{}}, toggleLoreEntry, updateLoreControls(){}, loreResults(){}, renderLoreRoutePreview(){},
  });
  await change({target});
  const selection = new Set(getLoreState().selected.map(e=>e.book+'#'+e.uid));
  const result = filter(books,selection,all,all,'',true);
  assert.equal(result.selectedCount,2);
  assert.equal(result.rows.length,2);
  assert.equal(getLoreState().book,all);
  target.checked = false;
  await change({target});
  assert.deepEqual(getLoreState().selected,[{book:'原版',uid:1}]);
});

test('binding is configured only in settings and opening the settings pane preserves selection', () => {
  const lore = source.slice(source.indexOf('data-pane="lore"'), source.indexOf('data-pane="settings"'));
  assert.doesNotMatch(lore, /data-lore-bind/);
  assert.match(source, /data-setpane="binding"[\s\S]*?data-lore-bind-char/);
  const start = source.indexOf('function renderCardBinding()');
  const end = source.indexOf('async function renderLoreTab()', start);
  const nodes = new Map();
  const node = sel => {
    if (!nodes.has(sel)) nodes.set(sel, {});
    return nodes.get(sel);
  };
  const chars = [{ key:'test', name:'角色 · 甲', primaryWorld:'世界书' }];
  let binding = { boundCharKey:'test', effectiveCharName:chars[0].name, allowedBooks:['世界书'] };
  const api = runInNewContext(source.slice(start,end) + '\n({renderCardBinding,changeCardBinding})', {
    UI:{ root:{ querySelector:node } }, listHostCharacters:()=>chars, getCardBinding:()=>binding,
    bindCard:(key,name)=>binding={...binding,boundCharKey:key,effectiveCharName:name},
    unbindCard:()=>binding={...binding,boundCharKey:''}, toast(){}, esc:String,
    _loreTabReqSeq:0, _loreRouteReqSeq:0,
  });
  api.renderCardBinding();
  assert.equal(node('[data-lore-bind-char]').value,'test');
  api.changeCardBinding('');
  assert.equal(node('[data-lore-bind-char]').value,'');
  api.changeCardBinding('test');
  assert.equal(binding.effectiveCharName,'角色 · 甲');
});

test('local router prefers DLC for a rule, caps extra matches and respects task and exclusions', async () => {
  const {routeLoreFromBooks} = await import('./destiny-opening/index.js');
  const candidates = [
    {name:'命定之诗与黄昏之歌',entries:[entry(1,'核心数值表','','数值')]},
    {name:'DLC',entries:[{...entry(2,'核心数值表','','数值'),source:'dlc'},
      {...entry(3,'星城禁用','','内容'),enabled:false},entry(4,'星城排除','','内容'),
      ...Array.from({length:20},(_,i)=>entry(i+5,'星城'+i,'','内容'))]},
  ];
  const r = routeLoreFromBooks(candidates,{task:'opening',city:'星城'},{excluded:[{book:'DLC',uid:4}]});
  assert.equal(r.picked[0].uid,2);
  assert.equal(r.picked.length,17);
  assert.ok(r.picked.slice(1).every(e=>e.uid>=5));
  assert.equal(routeLoreFromBooks(candidates,{task:'polish'}).picked.length,0);
});
