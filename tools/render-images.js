// Regenerates og-image.png and apple-touch-icon.png. Run: node tools/render-images.js
const path = require("path");
const { chromium } = require("playwright");
(async () => {
    const root = path.resolve(__dirname, "..");
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.goto("file://" + path.join(__dirname, "og-image.html"));
    await page.screenshot({ path: path.join(root, "og-image.png") });
    await page.setViewportSize({ width: 180, height: 180 });
    await page.goto("about:blank");
    await page.setContent(`<body style="margin:0"><img src="file://${path.join(root, "favicon.svg")}" width="180" height="180"></body>`);
    await page.screenshot({ path: path.join(root, "apple-touch-icon.png") });
    await browser.close();
})();
