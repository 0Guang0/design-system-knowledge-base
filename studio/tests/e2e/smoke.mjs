import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const studioRoot = path.resolve(scriptDir, '../..');
const releaseHtml = path.join(studioRoot, 'release', '设计系统工作台.html');

if (!fs.existsSync(releaseHtml)) {
  console.error(`[smoke] Release bundle not found: ${releaseHtml}`);
  process.exit(1);
}

let playwright;
try {
  playwright = await import('playwright');
} catch {
  console.log(
    '[smoke] SKIP: "playwright" package is not installed in this environment. Install it globally or in an isolated runner to execute browser smoke checks.',
  );
  process.exit(0);
}

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

const targetUrl = pathToFileURL(releaseHtml).href;
const browser = await playwright.chromium.launch({ headless: true });
const failures = [];

try {
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
    });
    const page = await context.newPage();
    const consoleErrors = [];
    const pageErrors = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(String(err));
    });

    await page.goto(targetUrl, { waitUntil: 'load' });
    await page.waitForSelector('header.topbar', { timeout: 10_000 });

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));

    if (overflow.scrollWidth > overflow.innerWidth) {
      failures.push(
        `${vp.name} (${vp.width}x${vp.height}): horizontal overflow detected (${overflow.scrollWidth} > ${overflow.innerWidth})`,
      );
    }

    if (vp.name === 'desktop') {
      await page.getByRole('button', { name: '进度备份' }).click();
      await page.waitForSelector('#backup-modal-title', { timeout: 5_000 });
      const exported = await page
        .getByLabel('当前导出的 JSON 预览')
        .inputValue();
      const parsed = JSON.parse(exported);
      if (parsed.schemaVersion !== 2 || parsed.pageId !== 'design-system-workbench') {
        failures.push(`desktop: unexpected backup payload shape (${exported.slice(0, 120)})`);
      }
      await page.getByRole('button', { name: '关闭备份对话框' }).click();
    }

    if (consoleErrors.length > 0) {
      failures.push(`${vp.name}: console errors: ${consoleErrors.join(' | ')}`);
    }
    if (pageErrors.length > 0) {
      failures.push(`${vp.name}: page errors: ${pageErrors.join(' | ')}`);
    }

    console.log(
      `[smoke] ${vp.name} ${vp.width}x${vp.height}: overflow=${overflow.scrollWidth}/${overflow.innerWidth}, consoleErrors=${consoleErrors.length}, pageErrors=${pageErrors.length}`,
    );

    await context.close();
  }
} finally {
  await browser.close();
}

if (failures.length > 0) {
  console.error('[smoke] FAILED:');
  for (const item of failures) {
    console.error(`  - ${item}`);
  }
  process.exit(1);
}

console.log('[smoke] PASS: release bundle verified on desktop & mobile viewports.');
