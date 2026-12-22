// Draws the link preview and the icons from the game's own start screen and coin. Run: node art/share.js
const path = require('path');
const { serve, launch } = require('../test/lib.js');
const to = (name) => path.join(__dirname, '../public', name);

(async () => {
  const site = await serve();
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(site.url, { waitUntil: 'networkidle' });
  await page.addStyleTag({
    content: `#start, #more, .how { display: none !important } #app { max-width: none !important }
      #panel { padding: 0 72px !important; grid-template-rows: 1fr !important } #body { gap: 0 40px !important; align-content: center !important }
      #body > div:first-child { grid-row: 1 / 9; align-self: center } #body h1 { font-size: 168px !important } .lead { font-size: 34px !important; margin-top: 18px !important }`,
  });
  await page.waitForTimeout(200);
  await page.screenshot({ path: to('share.jpg'), type: 'jpeg', quality: 88 });
  for (const [name, size, back, scale] of [
    ['icon.png', 96, 'transparent', 1.06],
    ['touch-icon.png', 180, '#e6ebe8', 0.86],
  ]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<body style="margin:0;height:100vh;display:grid;place-items:center;overflow:hidden;background:${back}"><img src="${site.url}c20.webp" style="width:${scale * 100}%">`,
    );
    await page.waitForFunction(() => document.images[0].complete);
    await page.screenshot({ path: to(name), omitBackground: true });
  }
  await browser.close();
  site.close();
})();
