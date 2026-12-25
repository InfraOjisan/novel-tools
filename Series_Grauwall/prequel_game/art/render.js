// node render.js [名前の一部…]  背景を bg/ に JPEG、人物を chara/、刻み蝋燭を ui/ に透明 PNG で書き出す（Playwright の Chromium を使う）
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const want = process.argv.slice(2);
  const browser = await chromium.launch(), page = await browser.newPage();
  page.on('pageerror', e => { console.error(e.message); process.exitCode = 1; });
  await page.goto('file://' + path.join(__dirname, 'index.html'));
  const save = async (dir, ext, names) => {
    fs.mkdirSync(path.join(__dirname, dir), { recursive: true });
    for (const n of names.filter(n => !want.length || want.some(w => n.includes(w)))) {
      const url = await page.evaluate(([n, jpg]) => { const c = document.getElementById('c'); const m = n.match(/^rousoku_(.+)$/); jpg ? draw(c, n) : m ? drawClock(c, m[1] === 'kieta' ? 3 : +m[1], m[1] !== 'kieta') : drawFigure(c, n); return jpg ? c.toDataURL('image/jpeg', .9) : c.toDataURL('image/png'); }, [n, ext === 'jpg']);
      fs.writeFileSync(path.join(__dirname, dir, `${n}.${ext}`), Buffer.from(url.split(',')[1], 'base64'));
      console.log(`${dir}/${n}.${ext}`);
    }
  };
  await save('bg', 'jpg', await page.evaluate(() => Object.keys(SCENES)));
  await save('chara', 'png', await page.evaluate(() => Object.keys(FIGURES)));
  await save('ui', 'png', [0, 1, 2, 3, 4, 5, 6, 7, 8, 'kieta'].map(k => `rousoku_${k}`));
  await browser.close();
})();
