'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const evidence = path.resolve(process.env.GITHUB_ACTIONS ? 'test-results/mobile-label' : '.cache/mobile-label');
const version = require('../app.config.json').version;

async function checkHeader(page, label) {
  const badge = page.locator('header .version-badge');
  assert.equal(await badge.textContent(), 'v' + version, label + ': badge matches release version');
  assert.equal(await badge.isVisible(), true, label + ': badge is visible');
  assert.ok(await badge.evaluate(el => {
    const r = el.getBoundingClientRect(), title = el.closest('h1').getBoundingClientRect();
    const style = getComputedStyle(el);
    return r.left >= title.left && r.right <= title.right + 1 && style.borderRadius === '999px' &&
      style.backgroundColor === 'rgb(240, 240, 237)' && style.borderTopColor === 'rgb(218, 219, 214)' &&
      style.color === 'rgb(102, 105, 99)' && style.borderTopWidth === '1px';
  }), label + ': original pill fits within the title');
  assert.ok(await page.locator('header').evaluate(el => {
    const reference = document.createElement('div');
    reference.style.backgroundColor = 'color-mix(in srgb, #f5f5f2 92%, transparent)';
    el.appendChild(reference);
    const matches = getComputedStyle(el).backgroundColor === getComputedStyle(reference).backgroundColor;
    reference.remove();
    return matches;
  }), label + ': original header color');
}
async function main() {
  fs.mkdirSync(evidence, { recursive: true });
  const browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || undefined});
  try {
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
        assert.equal(await local.isVisible(),true,label+': local processing is visible in the chooser');
        assert.equal((await local.textContent()).trim(),language==='ja'?'完全ローカル処理':'Fully local processing');
        assert.equal(await picker.isVisible(),true,label+': idle chooser is visible');
        assert.equal(await page.locator('#workspace').isVisible(),false);
        assert.equal(await picker.locator('dl dd').count(),4,label+': four actual workspace views are introduced');
        assert.match(await picker.locator('dl').innerText(),/CSV/);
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
        if (width>760) {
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
        assert.equal(await footer.isVisible(),width>760,label+': footer hidden on phone widths');
        if(width>760) assert.equal((await footer.innerText()).trim(),language==='ja'?'DuckDB Explorer · MIT License · データの閲覧はブラウザー内で完結':'DuckDB Explorer · MIT License · Data viewing stays in the browser',label+': footer text');
        if(width!==393) await page.screenshot({path:path.join(evidence,label+'.png')});
        await page.locator('#helpBtn').click();
        const body=page.locator('#helpDialog .dialog-body');
        assert.equal(await page.locator('#helpDialog .dialog-body > h3:first-child').evaluate(el=>getComputedStyle(el).marginTop),'0px',label+': no excessive space above the first help heading');
        await body.evaluate(el=>{el.scrollTop=el.scrollHeight;});
        const helpEnd = await page.locator('[data-i18n="helpNote3"]').evaluate(el=>{const r=el.getBoundingClientRect(),body=el.closest(".dialog-body").getBoundingClientRect(),dialog=el.closest('dialog').getBoundingClientRect();return {top:r.top,bottom:r.bottom,clipTop:Math.max(0,body.top,dialog.top),clipBottom:Math.min(innerHeight,body.bottom,dialog.bottom)};});
        assert.ok(helpEnd.top>=helpEnd.clipTop-1&&helpEnd.bottom<=helpEnd.clipBottom+1,label+': final Help guidance reachable '+JSON.stringify(helpEnd));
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
