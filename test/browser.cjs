const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const mockChrome = () => {
 const data={settings:{batchSize:2,minDelay:1,maxDelay:1,maxPerRun:3}};
 const listeners=[];
 window.chrome={runtime:{id:'fixture',onMessage:{addListener(){}},sendMessage:async()=>({ok:true})},
 storage:{local:{get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,data[k]])),
 set:async patch=>{const changes={};for(const[k,v]of Object.entries(patch)){changes[k]={newValue:structuredClone(v)};data[k]=structuredClone(v)}listeners.forEach(fn=>fn(changes,'local'))},remove:async key=>{delete data[key]}},onChanged:{addListener:fn=>listeners.push(fn)}},
 tabs:{query:async()=>[{id:1}],sendMessage:async()=>({ok:true,onLikes:true,looping:false})}};
 window.fixtureData=data;
};
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME?{executablePath:process.env.CHROME}:{}),args:['--no-sandbox']});
 try {
  const page=await browser.newPage({colorScheme:'dark'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://www.instagram.com/**',route=>route.fulfill({contentType:'text/html',body:fs.readFileSync('test/mock-likes.html','utf8')}));
  await page.route('https://fixture.invalid/**',route=>route.fulfill({status:204}));
  async function load(){await page.goto('https://www.instagram.com/your_activity/interactions/likes/');await page.evaluate(mockChrome);await page.addScriptTag({path:'shared.js'});await page.addScriptTag({path:'content.js'});}
  await load();
  await page.evaluate(()=>command({cmd:'start',tabId:1}));
  await page.waitForFunction(()=>fixtureData.state?.status==='done',null,{timeout:30000});
  const state=await page.evaluate(()=>fixtureData.state);
  assert.equal(state.removed,3);assert.deepEqual(state.batches.map(b=>b.count),[2,1]);
  console.log('PASS: real content script selects, confirms, verifies, and respects partial final batch');
  await load();
  await page.evaluate(()=>{const warning=document.createElement('div');warning.textContent='Try again later';document.body.append(warning);return command({cmd:'start',tabId:1})});
  await page.waitForFunction(()=>fixtureData.state?.status==='paused');
  assert.equal(await page.evaluate(()=>fixtureData.state.removed),0);
  assert.equal(await page.evaluate(()=>fixtureData.state.error),true);
  console.log('PASS: rate-limit warning pauses without removing posts');
  await load();
  await page.evaluate(()=>command({cmd:'start',tabId:1}));
  await page.waitForFunction(()=>fixtureData.state?.message?.startsWith('Unliking'));
  await page.evaluate(()=>command({cmd:'pause'}));
  await page.waitForFunction(()=>fixtureData.state?.status==='paused');
  assert.equal(await page.evaluate(()=>fixtureData.state.removed),0);
  await page.evaluate(()=>command({cmd:'start',tabId:1,resume:true}));
  await page.waitForFunction(()=>fixtureData.state?.status==='done',null,{timeout:30000});
  assert.equal(await page.evaluate(()=>fixtureData.state.removed),3);
  console.log('PASS: pause cancels pre-confirmation delay and resume completes run');
  await page.addInitScript(mockChrome);
  await page.goto('file://'+path.resolve('popup.html'));
  await page.waitForFunction(()=>!document.getElementById('start').disabled);
  await page.evaluate(()=>chrome.storage.local.set({state:{status:'running',removed:50000,total:65000,batches:[{count:20,at:1},{count:10,at:2}]},settings:{maxPerRun:100000}}));
  assert.equal(await page.locator('#progress').getAttribute('value'),'50');
  assert.equal(await page.locator('#batchChart rect').count(),2);
  assert.equal(await page.locator('#start').isDisabled(),true);
  if (process.env.SCREENSHOT) { fs.mkdirSync('test-results', {recursive:true}); await page.locator('body').screenshot({path:'test-results/popup.png'}); }
  await page.evaluate(()=>chrome.storage.local.set({state:{status:'paused',error:true,message:'Try again later',removed:50000}}));
  assert.equal(await page.locator('#status').textContent(),'Needs attention');
  assert.equal(await page.locator('#start').textContent(),'Resume');
  console.log('PASS: popup reacts to storage, renders chart, 100k progress and error controls');
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
