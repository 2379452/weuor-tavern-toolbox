import test from 'node:test';
import assert from 'node:assert/strict';

const ctx = { chatId: 'test', chat: [] };
const storage = new Map();
globalThis.window = { SillyTavern: { getContext: () => ctx } };
globalThis.document = { hidden: false };
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: key => storage.delete(key),
};
const { VariableMonitor } = await import('./variable-quick-edit/monitor.js');
const { readMessageVariables } = await import('./variable-quick-edit/core.js');
const { detectVariableIssues } = await import('./variable-quick-edit/repair.js');
const key = 'vqe:monitor:chat:test';
function start(chat, old) {
  storage.clear();
  if (old) storage.set(key, JSON.stringify(old));
  ctx.chat = chat;
  const m = new VariableMonitor();
  m.chatId = ctx.chatId;
  m.syncChatState({ emitReset: false });
  return m;
}

test('technical branches are skipped before copying and never consume diff slots', () => {
  const data = { stat_data: { hp: 3, date: 1, items: [{ n: 2, _post_process_meta: 4 }] } };
  for (const k of ['schema','date','initialized_lorebooks','post_process_tags','addon_archive','_cache']) {
    Object.defineProperty(data, k, { enumerable: true, get() { throw Error('read ' + k); } });
  }
  const m = start([{ variables: [data] }]);
  assert.equal(m.snapshots.size, 1);
  data.stat_data.items[0]._post_process_meta++;
  m.poll();
  assert.equal(m.entries.length, 0);
  data.stat_data.hp++;
  data.stat_data.date++;
  m.poll();
  assert.deepEqual(m.entries.map(e => e.path), [['stat_data','hp'],['stat_data','date']]);
  assert.equal(m.entries[0].delta, 1);
  assert.ok(!storage.get(key).includes('_post_process'));
});

test('history and swipe comparisons ignore technical values without modifying editor data', () => {
  const old = { hp: 6, schema: { x: 1 } };
  const m = start([{ variables: [old] }, { variables: [{ hp: 6 }, { hp: 6, date: 12 }] }]);
  m.setActiveMessage(0, 0);
  old.schema.x++;
  ctx.chat[1].swipe_id = 1;
  m.poll();
  assert.equal(m.entries.length, 0);
  assert.equal(readMessageVariables(0, 0).schema.x, 2);
  old.hp++;
  m.poll();
  assert.deepEqual(m.entries.map(e => e.path), [['hp']]);
  ctx.chat.push({ variables: [{ _cache: 1 }] });
  m.poll();
  assert.equal(m.latestKey, 'message:1:1');
});

test('migrates old snapshots and records without synthetic removals', () => {
  const data = { date: 2, schema: {}, stats: { hp: 3, _post_process: 2 } };
  const entry = { scope:'message', messageId:0, kind:'added' };
  const m = start([{ variables:[data] }], {
    latestKey:'message:0:0', snapshots:{'message:0:0': data},
    entries:[{...entry,path:['schema']},{...entry,path:['stats','_post_process']},{...entry,path:['stats'],newValue:data.stats}],
  });
  assert.equal(m.entries.length,1);
  assert.deepEqual(m.entries[0].newValue,{hp:3});
  assert.doesNotMatch(storage.get(key), /schema|_post_process|"date"/);
  assert.equal(data.stats._post_process,2);
});

test('MVU validation still checks gameplay fields without reporting excluded keys', () => {
  const field = { type:'number', required:true };
  const schema = { type:'object', properties:{ hp:field, _post_process_cache:field } };
  const issues = detectVariableIssues({stat_data:{}}, {scope:'message', schema});
  assert.deepEqual(issues.map(i=>i.path), [['stat_data','hp']]);
});
