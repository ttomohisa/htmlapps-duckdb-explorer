'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const evidence = path.resolve(process.env.GITHUB_ACTIONS ? 'test-results/mobile-label' : '.cache/mobile-label');
const version = require('../app.config.json').version;

async function checkHeader(page, label) {
  assert.equal(await page.locator('header .version-badge').count(),0,label+': no version in the header');
  assert.equal(await page.locator('header h1').innerText(),'DuckDB Explorer',label+': same title in both languages');
  assert.ok(await page.locator('header h1').evaluate(el=>el.scrollWidth<=el.clientWidth+1),label+': complete title');
  assert.ok(await page.locator('header').evaluate(el => {
    const reference = document.createElement('div');
    reference.style.backgroundColor = 'color-mix(in srgb, #f5f5f2 92%, transparent)';
    el.appendChild(reference);
    const matches = getComputedStyle(el).backgroundColor === getComputedStyle(reference).backgroundColor;
    reference.remove();
    return matches;
  }), label + ': original header color');
}
// file:// and restricted browser profiles may deny storage without disabling local DB work.
async function checkUnavailableStorage(browser) {
  const context=await browser.newContext({viewport:{width:320,height:568},locale:'ja-JP'});
  try {
    await context.addInitScript(()=>{
      for(const op of ['getItem','setItem'])Storage.prototype[op]=()=>{throw new DOMException('Storage unavailable','SecurityError')};
    });
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
    await page.locator('#langBtn').click();
    assert.equal(await page.locator('html').getAttribute('lang'),'en','Switch language without persisting');
    const help=page.locator('#helpDialog');
    await page.locator('#helpBtn').click();
    const close=help.locator('[data-close-dialog]');
    assert.equal(await close.getAttribute('aria-label'),'Close');
    const r=await help.boundingBox();
    assert.ok(r.x>2&&r.y>2,'Space around the dialog for pointer tests');
    const x=r.x+r.width/2,y=r.y+20;
    // A selection gesture between the panel and backdrop must not discard the dialog.
    for(const [start,end] of [[[x,y],[2,2]],[[2,2],[x,y]]]){
      await page.mouse.move(...start);await page.mouse.down();await page.mouse.move(...end);await page.mouse.up();
      assert.ok(await help.isVisible(),'Crossing dialog edge is not a backdrop click');
    }
    await page.mouse.click(2,2);
    await help.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>document.activeElement.id),'helpBtn');
    await page.locator('#helpBtn').click();
    await close.click();
    await help.waitFor({state:'hidden'});
    await page.locator('#chooseSample').click();
    await page.locator('#relationRows .record-card:visible').first().waitFor();
    assert.deepEqual(errors,[],'Denied storage does not break startup, dialogs or sample loading');
  } finally {await context.close();}
}
async function main() {
  fs.mkdirSync(evidence, { recursive: true });
  const browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || undefined});
  try {
    await checkUnavailableStorage(browser);
    for (const language of ['ja', 'en']) for (const [width, height] of [[1920,1080],[1360,900],[960,700],[761,700],[844,390],[320,568],[393,252]]) {
      const context = await browser.newContext({ viewport: {width,height}, locale: language, reducedMotion:'reduce' });
      const page = await context.newPage();
      const errors=[], requests=[];
      const label=`${language}-${width}x${height}`;
      page.on('pageerror', e=>errors.push(e.message));
      page.on('console', m=>{if(m.type()==='error')errors.push(m.text());});
      page.on('request', r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
      try {
        await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
        await page.locator('#langBtn').waitFor();
        if(await page.locator('html').getAttribute('lang')!==language)await page.locator('#langBtn').click();
        await checkHeader(page,label);
        const picker=page.locator('#sourcePicker');
        const local=picker.locator('.local-badge');
        assert.equal(await local.isVisible(),width>820,label+': desktop chooser alone carries the local-processing badge');
        assert.equal((await local.textContent()).trim(),language==='ja'?'完全ローカル処理':'Fully local processing');
        assert.equal(await picker.isVisible(),true,label+': idle chooser is visible');
        assert.equal(await page.locator('#workspace').isVisible(),false);
        assert.equal(await picker.locator('dl').count(),0,label+': no secondary guide before choosing a file');
        assert.match(await picker.locator('.picker-intro').innerText(),/SQL/);
        assert.match(await page.locator('#fileHint').innerText(),/\.duckdb/);
        assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(245, 245, 242)',label+': original page background');
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+': chooser fits horizontally');
        if(width===1360&&language==='ja')await page.screenshot({path:path.join(evidence,'start-desktop.png')});
        await page.locator('#chooseSample').click();
        const source=page.locator('#sampleSource');
        await page.locator('#relationRows :is(th,.record-card):visible').first().waitFor();
        assert.equal(await source.innerText(),language==='ja'?'サンプルDB':'Sample database');
        assert.ok(await source.isVisible(),label+': bundled data is identified at all widths');
        await checkHeader(page,label+' with an open database');
        const open=page.locator('#changeFileBtn');
        assert.ok(await open.isVisible(),label+': file picker remains available');
        assert.ok(await open.locator('span').evaluate(el=>el.getBoundingClientRect().width>24),label+': file action has a visible label');
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+': page width');
        if (width>820) {
          const bounds=await page.locator('#workspace').boundingBox();
          assert.ok(bounds.x>=20 && bounds.x+bounds.width<=width-20,label+': workspace has side margins');
          assert.ok(bounds.width<=1180,label+': workspace width is bounded on wide displays');
          const footerBounds=await page.locator('footer').boundingBox();
          assert.ok(bounds.y>60 && footerBounds.y>=bounds.y+bounds.height,label+': footer follows the workspace');
          if (height>=540) {
            assert.ok(footerBounds.y+footerBounds.height<=height+1,label+': footer stays in the viewport');
            assert.ok(height-(bounds.y+bounds.height)<70,label+': results extend to the footer on tall screens');
          } else {
            const documentHeight=await page.evaluate(()=>document.documentElement.scrollHeight);
            assert.ok(footerBounds.y+footerBounds.height<=documentHeight+1,label+': footer remains reachable in short windows');
          }
          const pager=await page.locator('#relationPager').boundingBox();
          assert.ok(pager.y+pager.height<=bounds.y+bounds.height+1,label+': pagination stays inside the workspace');
        }
        const footer=page.locator('footer');
        assert.equal(await footer.count(),1,label+': shared informational footer is present');
        assert.equal(await footer.isVisible(),page.viewportSize().width > 820,label+': footer hidden on phone widths');
        assert.equal(await page.locator('#footerVersion').textContent(),'v'+version);
        if(width>820)assert.match(await footer.innerText(),/MIT License[\s\S]*GitHub/);
        if(width!==393) await page.screenshot({path:path.join(evidence,label+'.png')});
        await page.locator('#helpBtn').click();
        const body=page.locator('#helpDialog .dialog-body');
        assert.equal(await page.locator('#helpDialog .dialog-body > h3:first-child').evaluate(el=>getComputedStyle(el).marginTop),'0px',label+': no excessive space above the first help heading');
        const about=body.locator('.build-details>summary');await about.focus();await about.press('Enter');
        assert.equal(await page.locator('#helpDialog').isVisible(),true,label+': keyboard activation inside Help is not a backdrop click');
        assert.equal(await body.locator('#buildVersion').innerText(),'v'+version);
        assert.equal(await body.locator('#builtAt time').getAttribute('datetime'),await page.evaluate(()=>StandaloneAssets.manifest.generatedAtUtc));
        assert.match(await body.locator('#builtAt').innerText(),/^\d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC$/);
        await body.locator('#builtAt').scrollIntoViewIfNeeded();
        const helpEnd = await body.locator('#builtAt').evaluate(el=>{const r=el.getBoundingClientRect(),body=el.closest(".dialog-body").getBoundingClientRect(),dialog=el.closest('dialog').getBoundingClientRect();return {top:r.top,bottom:r.bottom,clipTop:Math.max(0,body.top,dialog.top),clipBottom:Math.min(innerHeight,body.bottom,dialog.bottom)};});
        assert.ok(helpEnd.top>=helpEnd.clipTop-1&&helpEnd.bottom<=helpEnd.clipBottom+1,label+': final Help metadata reachable '+JSON.stringify(helpEnd));
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('#helpDialog').isVisible(),false);
        assert.deepEqual(errors,[],label+': runtime errors');
        assert.deepEqual(requests,[],label+': external requests');
        console.log('PASS '+label);
      } catch(error) {
        await page.screenshot({path:path.join(evidence,'failure-'+label+'.png')}).catch(()=>{});
        throw error;
      } finally {await context.close();}
    }
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
