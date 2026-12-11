// Screenshots each given HTML file to the PNG after it, at 1200 x 630.
// Called by tools/og.py: node og.js in1.html out1.png in2.html out2.png ...
const { chromium } = require('playwright');
(async () => {
  const args = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (let k = 0; k < args.length; k += 2) {
    await page.goto('file://' + args[k]);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.screenshot({ path: args[k + 1] });
  }
  await browser.close();
})();
