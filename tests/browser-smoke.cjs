const {chromium,webkit,devices}=require('playwright');
const mobile=process.env.POS_ENGINE==='webkit';
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await (mobile?webkit:chromium).launch({headless:true});
 try {
  const page=await browser.newPage(mobile?devices['iPhone 13']:{viewport:{width:1280,height:800}});page.setDefaultTimeout(60000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
  await page.getByTestId('open-demo').click();
  await page.getByTestId('nav-rooms').waitFor();
  // Match the reported error: opaque Script error after demo entry must not block usable UI.
  await page.evaluate(()=>window.dispatchEvent(new ErrorEvent('error',{message:'Script error.'})));
  await page.getByTestId('nav-counter').click();
  const product=page.getByTestId('counter-product').first();await product.waitFor();
  await product.click();await page.getByTestId('counter-complete').click();
  const success=page.getByTestId('counter-success');await success.waitFor();
  const text=await success.innerText(),id=text.match(/LL-\d{4}-\d{6}/)?.[0];assert.ok(id,'receipt reference missing');
  await page.reload({waitUntil:'networkidle'});
  await page.getByTestId('nav-receipts').click();
  await page.getByText(id,{exact:false}).first().waitFor();
  await page.getByTestId('nav-counter').click();await page.setViewportSize({width:390,height:844});
  await page.getByTestId('counter-product').first().waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'horizontal page overflow');
  fs.mkdirSync('test-artifacts',{recursive:true});await page.screenshot({path:'test-artifacts/'+(mobile?'webkit':'chromium')+'-counter-mobile.png'});
  assert.deepEqual(errors,[],'browser uncaught exceptions');
  console.log((mobile?'WebKit':'Chromium')+' PASS: demo login, counter sale, receipt persistence after reload, mobile overflow, no uncaught errors');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
