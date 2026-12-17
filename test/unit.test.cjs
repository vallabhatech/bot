const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync('shared.js', 'utf8'), ctx);
const clean = value => JSON.parse(JSON.stringify(value));
test('invalid settings fall back and numeric bounds clamp', () => {
  assert.deepEqual(clean(ctx.normalizeSettings(null)), {batchSize:20,minDelay:3,maxDelay:8,maxPerRun:0});
  assert.deepEqual(clean(ctx.normalizeSettings({batchSize:200,minDelay:700,maxDelay:0,maxPerRun:-1})), {batchSize:100,minDelay:600,maxDelay:600,maxPerRun:0});
  assert.equal(ctx.normalizeSettings({maxPerRun:1e30}).maxPerRun, Number.MAX_SAFE_INTEGER);
});
test('100k progress stays finite and never invents a total', () => {
  assert.equal(ctx.progressView({removed:50000},{maxPerRun:100000}).percent,50);
  assert.equal(ctx.progressView({removed:100000},{}).percent,null);
  assert.equal(ctx.progressView({removed:101},{maxPerRun:100}).percent,100);
});
test('batch telemetry is immutable and bounded after 100k removals', () => {
  let history=[];
  for(let i=0;i<5000;i++) history=ctx.appendBatch(history,20,i);
  assert.equal(history.length,30);
  assert.equal(history[0].at,4970);
  const next=ctx.appendBatch(history,10,5000);
  assert.equal(history.at(-1).at,4999);
  assert.equal(ctx.progressView({batches:next}).recent,590);
});
test('malformed batch history cannot produce NaN chart coordinates', () => {
  assert.equal(ctx.progressView({batches:[{count:NaN,at:1},{count:1,at:Infinity},null]}).batches.length,0);
});
test('delay closes both MessageChannel ports', async () => {
  let closed=0;
  const mock=vm.createContext({ URL, LIKES_URL:'https://www.instagram.com/your_activity/interactions/likes/',
    chrome:{runtime:{onMessage:{addListener(){}}}}, setTimeout, clearTimeout,
    MessageChannel:class{constructor(){this.port1={close(){closed++}};this.port2={close(){closed++},postMessage:()=>this.port1.onmessage()};}}
  });
  vm.runInContext(fs.readFileSync('content.js','utf8'),mock);
  await mock.delay(1);
  assert.equal(closed,2);
});
test('presence lookup scans each image only once for a batch', () => {
  let reads=0;
  const mock=vm.createContext({ URL, LIKES_URL:'https://www.instagram.com/your_activity/interactions/likes/',location:{href:'https://www.instagram.com/'},
    document:{images:Array.from({length:100},(_,i)=>({getAttribute(){reads++;return `https://cdn.test/${i}.jpg`;}}))},
    chrome:{runtime:{onMessage:{addListener(){}}}} });
  vm.runInContext(fs.readFileSync('content.js','utf8'),mock);
  assert.equal(vm.runInContext("present(['2.jpg','4.jpg','99.jpg'])",mock),3);
  assert.equal(reads,100);
});
test('planned refresh cannot resume a run owned by another tab', async () => {
  let sends=0;
  const event={addListener(){}};
  const mock=vm.createContext({
    chrome:{action:{setBadgeText(){},setBadgeBackgroundColor(){}},
      storage:{local:{get:async()=>({state:{status:'running',tabId:2}})},onChanged:event},
      tabs:{onRemoved:event,onUpdated:event,sendMessage:async()=>{sends++;return{ok:true}}},
      runtime:{onMessage:event,onStartup:event,onInstalled:event}}
  });
  vm.runInContext(fs.readFileSync('background.js','utf8'),mock);
  await mock.resume(1);
  assert.equal(sends,0);
});
test('manifest and toolbar icons exist with exact PNG dimensions', () => {
  const manifest=JSON.parse(fs.readFileSync('manifest.json','utf8'));
  assert.equal(manifest.version,JSON.parse(fs.readFileSync('package.json','utf8')).version);
  for(const icons of [manifest.icons,manifest.action.default_icon]) {
    for(const [size,file] of Object.entries(icons)) {
      const png=fs.readFileSync(file);
      assert.equal(png.subarray(1,4).toString(),'PNG');
      assert.equal(png.readUInt32BE(16),Number(size));
      assert.equal(png.readUInt32BE(20),Number(size));
    }
  }
});
