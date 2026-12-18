import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true }
});
after(() => server.close());
const load = path => server.ssrLoadModule('/src/' + path);
const catalog = await load('models/catalogStore.ts');
const input = await load('models/importModel.ts');
const train = await load('models/trainingModel.ts');

test("batch identifiers and progress", () => {
  const rows = catalog.getCatalog();
  assert.equal(new Set(rows.map(x=>x.id)).size, rows.length);
  assert.ok(rows.every(x=>x.done >= 0 && x.done <= x.num));
  assert.equal(rows.length,158);
  assert.equal(rows[0].id.slice(0,8),"abc02016");
  assert.ok(rows.every(row=>row.i>=2));
  assert.equal(rows.filter(row=>row.num===0).length,9);
  const sample=rows.find(x=>x.id.startsWith('abc02016'));
  assert.deepEqual([sample.num,sample.done],[240,92]);
});
test("duplicate imports and URL privacy", () => {
  const b=catalog.createRow('test',false,['cone']);
  const item=input.urlItem('https://demo.invalid/example.png?token=fiction#frame','url');
  assert.equal(item.key,'url:https://demo.invalid/example.png');
  assert.equal(input.ingest(b,[item,item],'url',0,[]),1);
  assert.equal(b.num,1);
});
test("restoring a selection keeps IDs and review state", () => {
  const rows=catalog.getCatalog().slice(0,2);
  const ids=rows.map(x=>x.i);
  assert.equal(catalog.moveToTrash(ids),2);
  assert.equal(catalog.restoreRows(ids),2);
  for(const row of rows) assert.equal(catalog.getCatalog().find(x=>x.id===row.id).done,row.done);
  assert.equal(catalog.restoreRows(ids),0);
});
test("preflight split and single training slot", () => {
  const result=train.inspect([0],train.datasets[0].tags.slice(0,5));
  assert.equal(result.split.reduce((a,b)=>a+b,0),result.usable);assert.ok(result.usable>0);assert.ok(train.datasets.every(b=>catalog.isStored(b.batch)));
  const start=train.tick(train.initialState(),0,17);
  const later=train.tick(start,1000,16);
  assert.deepEqual(later.jobs.filter(j=>j.status==='running').map(j=>j.id),[17]);
  assert.equal(train.tick(later,25000).jobs.find(j=>j.id===17).status,'completed');
});
test("invalid ZIP rejected without extraction",async()=>{
  const {dataset}=await load('utils/dataset.ts');
  await assert.rejects(dataset(new File(['invalid'],'x.zip')),/ZIP/);
});
test("CSV includes header and escapes quotes",async()=>{
  const {statsCSV}=await load('components/resultActions.tsx');
  const csv=await statsCSV([{name:'a"b',type:1,d:0,count:5,images:2}],['camera']).text();
  assert.ok(csv.includes('标签名称') && csv.includes('"a""b"'));
});
test("same self-contained artifact online and offline", () => {
  const read=path=>readFileSync(path,'utf8');
  const html=read('dist/pages/index.html');
  assert.equal(html,read('dist/datavision-studio.html'));
  assert.ok(html.includes("connect-src 'none'") && html.includes('Sylvan, Qishu Wen'));
  assert.doesNotMatch(html,/<script[^>]+src=|<link[^>]+stylesheet/i);
});

test("reviewed batch stays archived after restore and blocks new imports", () => {
  const batch = catalog.getCatalog().find(row => row.id.startsWith('abc02016'));
  catalog.markStored(batch.i);
  assert.equal(catalog.moveToTrash([batch.i]), 1);
  assert.equal(catalog.restoreRows([batch.i]), 1);
  const restored = catalog.getCatalog().find(row => row.id === batch.id);
  assert.equal(restored.stored, true);
  assert.equal(catalog.isStored(restored.i), true);
  assert.equal(input.ingest(restored, [{name:'new.png',key:'new'}], 'test', 0, []), 0);
  assert.deepEqual([restored.num,restored.done],[240,92]);
});

test("both READMEs link to the same Pages site, release and PDF", () => {
  const read = file => readFileSync(file, "utf8");
  const repository = read("NOTICE.md").match(/^Original repository · (https:\/\/github\.com\/[^\s]+)$/m)?.[1];
  assert.ok(repository);
  const entries = ["README.md", "README.zh-CN.md"].map(file => {
    const links = read(file).match(/<!-- access:start -->([\s\S]*?)<!-- access:end -->/)[1];
    return [...links.matchAll(/\]\(([^)]+)\)/g)].map(match => match[1]);
  });
  assert.deepEqual(entries[0], entries[1]);
  assert.equal(new URL(entries[0][0]).protocol, "https:");
  assert.deepEqual(entries[0].slice(1), [repository + "/releases/latest/download/datavision-studio.html", "src/", "docs/user-guide/guide.pdf"]);
  assert.equal(readFileSync(entries[0][3]).subarray(0,5).toString(), "%PDF-");
});
