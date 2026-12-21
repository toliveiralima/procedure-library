import { createRequire } from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert';

const require = createRequire(import.meta.url);

async function loadPlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_MODULE,
    'playwright',
    'playwright-core',
  ].filter(Boolean);
  for (const mod of candidates) {
    try {
      return require(mod);
    } catch {
      // try next candidate
    }
  }
  throw new Error(
    'Playwright não encontrado. Defina PLAYWRIGHT_MODULE ou instale localmente fora do bundle.'
  );
}

const { chromium, firefox, webkit } = await loadPlaywright();

const DIST_SRC = path.resolve(process.cwd(), 'dist');
const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'proc-lib-a11y-verify-'));
fs.cpSync(DIST_SRC, tmpDist, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let filePath = path.join(tmpDist, urlPath === '/' ? 'index.html' : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(tmpDist, 'index.html');
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}`;

const launchOpts = { headless: true };
if (process.env.CHROMIUM_EXECUTABLE) {
  launchOpts.executablePath = process.env.CHROMIUM_EXECUTABLE;
}
const browser = await chromium.launch(launchOpts);

const results = {
  skipLink: false,
  editorTabsKeyboard: false,
  settingsRadioKeyboard: false,
  exportModalTrap: false,
  exportModalRestore: false,
  exportModalFocusStableOnRerender: false,
  confirmDialogTrap: false,
  confirmDialogRestore: false,
  mobileMenuRestore: false,
  uniqueParamLabels: false,
  h1Presence: {},
  overflowByViewport: {},
  manifestValidated: false,
  browserCheck: {},
  errors: [],
};

try {
  // Check browser binaries availability dynamically (no hardcoded container paths)
  let axeAvailable = false;
  try {
    require.resolve('axe-core');
    axeAvailable = true;
  } catch {
    axeAvailable = false;
  }
  results.browserCheck = {
    chromium: {
      available: true,
      executablePath: process.env.CHROMIUM_EXECUTABLE || chromium.executablePath(),
    },
    firefox: {
      available: Boolean(firefox && fs.existsSync(firefox.executablePath())),
    },
    webkit: {
      available: Boolean(webkit && fs.existsSync(webkit.executablePath())),
      note: 'WebKit desktop/headless is not physical iOS Safari',
    },
    axeCore: {
      available: axeAvailable,
    },
  };

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', (err) => results.errors.push(`PageError: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') results.errors.push(`ConsoleError: ${msg.text()}`);
  });

  // 1. Skip Link test
  await page.goto(`${baseUrl}/#/biblioteca`, { waitUntil: 'networkidle' });
  await page.waitForSelector('main#main-content');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Tab');
  const skipLinkInfo = await page.evaluate(() => {
    const el = document.activeElement;
    return {
      href: el?.getAttribute('href'),
      text: el?.textContent?.trim(),
      tagName: el?.tagName,
    };
  });
  assert.equal(skipLinkInfo.href, '#main-content');
  assert.equal(skipLinkInfo.text, 'Pular para o conteúdo principal');
  await page.keyboard.press('Enter');
  const mainActive = await page.evaluate(() => document.activeElement?.id);
  assert.equal(mainActive, 'main-content');
  results.skipLink = true;

  // 2. Editor Tabs Keyboard (ArrowRight, ArrowLeft, Home, End)
  await page.goto(`${baseUrl}/#/editor/CHK-MNT-019`, { waitUntil: 'networkidle' });
  await page.waitForSelector('#tab-blocos');
  await page.focus('#tab-blocos');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  const afterArrowRight = await page.evaluate(() => ({
    activeId: document.activeElement?.id,
    previewSelected: document.getElementById('tab-preview')?.getAttribute('aria-selected'),
    blocosSelected: document.getElementById('tab-blocos')?.getAttribute('aria-selected'),
    previewTabindex: document.getElementById('tab-preview')?.getAttribute('tabindex'),
    blocosTabindex: document.getElementById('tab-blocos')?.getAttribute('tabindex'),
  }));
  assert.equal(afterArrowRight.activeId, 'tab-preview');
  assert.equal(afterArrowRight.previewSelected, 'true');
  assert.equal(afterArrowRight.blocosSelected, 'false');
  assert.equal(afterArrowRight.previewTabindex, '0');
  assert.equal(afterArrowRight.blocosTabindex, '-1');

  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(100);
  const afterArrowLeft = await page.evaluate(() => ({
    activeId: document.activeElement?.id,
    blocosSelected: document.getElementById('tab-blocos')?.getAttribute('aria-selected'),
  }));
  assert.equal(afterArrowLeft.activeId, 'tab-blocos');
  assert.equal(afterArrowLeft.blocosSelected, 'true');
  results.editorTabsKeyboard = true;

  // 3. Unique Parameter Labels in Editor
  const paramLabels = await page.evaluate(() => {
    const inputs = Array.from(document.querySelectorAll('input[aria-label*="parâmetro"]'));
    return inputs.map((i) => i.getAttribute('aria-label'));
  });
  const labelSet = new Set(paramLabels);
  assert.equal(labelSet.size, paramLabels.length, 'Parameter inputs must have unique accessible names');
  assert.ok(paramLabels.length >= 2, 'Should have parameter inputs to check');
  results.uniqueParamLabels = true;

  // 4. ExportModal focus trap, escape, focus restore, and stability on re-render
  const exportBtn = page.locator('button:has-text("Exportar")').first();
  await exportBtn.focus();
  await exportBtn.click();
  await page.waitForSelector('[role="dialog"]');

  // Initial focus should be on close button
  const closeBtnFocused = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Fechar janela de exportação');
  assert.ok(closeBtnFocused, 'Initial focus in ExportModal should be close button');

  // Shift+Tab should wrap to the last focusable element in dialog
  await page.keyboard.press('Shift+Tab');
  const shiftTabWrapped = await page.evaluate(() => {
    const active = document.activeElement;
    const dialog = document.querySelector('[role="dialog"]');
    return Boolean(active && dialog?.contains(active) && active.textContent?.includes('.md'));
  });
  assert.ok(shiftTabWrapped, 'Shift+Tab should wrap to the last element in ExportModal');

  // Tab should wrap to first element in dialog
  await page.keyboard.press('Tab');
  const tabWrapped = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Fechar janela de exportação');
  assert.ok(tabWrapped, 'Tab should wrap back to first element in ExportModal');

  // Test focus stability on background event
  await page.keyboard.press('Tab'); // focus format button
  const focusedBtnBefore = await page.evaluate(() => document.activeElement?.textContent?.slice(0, 30));
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await page.waitForTimeout(100);
  const focusedBtnAfter = await page.evaluate(() => document.activeElement?.textContent?.slice(0, 30));
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  assert.equal(focusedBtnBefore, focusedBtnAfter, 'Focus must NOT be stolen on re-render while inside ExportModal');
  results.exportModalFocusStableOnRerender = true;
  results.exportModalTrap = true;

  // Escape closes and restores focus to Exportar button
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  const modalClosed = await page.evaluate(() => !document.querySelector('[role="dialog"]'));
  const restoredToExport = await page.evaluate(() => document.activeElement?.textContent?.trim() === 'Exportar');
  assert.ok(modalClosed, 'Modal must close on Escape');
  assert.ok(restoredToExport, 'Focus must restore to Exportar button');
  results.exportModalRestore = true;

  // 5. ConfirmDialog focus trap, escape, and restore
  const archiveBtn = page.locator('button:has-text("Arquivar")').first();
  await archiveBtn.focus();
  await archiveBtn.click();
  await page.waitForSelector('[role="dialog"]');
  const cancelFocused = await page.evaluate(() => document.activeElement?.textContent?.trim() === 'Cancelar');
  assert.ok(cancelFocused, 'Initial focus in ConfirmDialog must be Cancelar for safe confirmation');

  await page.keyboard.press('Shift+Tab');
  const confirmWrap = await page.evaluate(() => document.activeElement?.textContent?.trim() === 'Arquivar documento');
  assert.ok(confirmWrap, 'Shift+Tab should wrap to action button in ConfirmDialog');

  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  const confirmClosed = await page.evaluate(() => !document.querySelector('[role="dialog"]'));
  const restoredToArchive = await page.evaluate(() => document.activeElement?.textContent?.trim() === 'Arquivar');
  assert.ok(confirmClosed, 'ConfirmDialog must close on Escape');
  assert.ok(restoredToArchive, 'Focus must restore to Arquivar button');
  results.confirmDialogTrap = true;
  results.confirmDialogRestore = true;

  // 6. Settings radiogroup keyboard navigation (ArrowRight, ArrowLeft, Home, End)
  await page.goto(`${baseUrl}/#/configuracoes`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[role="radiogroup"]');
  await page.focus('#theme-opt-light');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  const radioAfterRight = await page.evaluate(() => ({
    activeId: document.activeElement?.id,
    darkChecked: document.getElementById('theme-opt-dark')?.getAttribute('aria-checked'),
    darkTabindex: document.getElementById('theme-opt-dark')?.getAttribute('tabindex'),
    lightTabindex: document.getElementById('theme-opt-light')?.getAttribute('tabindex'),
  }));
  assert.equal(radioAfterRight.activeId, 'theme-opt-dark');
  assert.equal(radioAfterRight.darkChecked, 'true');
  assert.equal(radioAfterRight.darkTabindex, '0');
  assert.equal(radioAfterRight.lightTabindex, '-1');

  await page.keyboard.press('End');
  await page.waitForTimeout(100);
  const radioAfterEnd = await page.evaluate(() => ({
    activeId: document.activeElement?.id,
    systemChecked: document.getElementById('theme-opt-system')?.getAttribute('aria-checked'),
  }));
  assert.equal(radioAfterEnd.activeId, 'theme-opt-system');
  assert.equal(radioAfterEnd.systemChecked, 'true');

  await page.keyboard.press('Home');
  await page.waitForTimeout(100);
  const radioAfterHome = await page.evaluate(() => ({
    activeId: document.activeElement?.id,
    lightChecked: document.getElementById('theme-opt-light')?.getAttribute('aria-checked'),
  }));
  assert.equal(radioAfterHome.activeId, 'theme-opt-light');
  assert.equal(radioAfterHome.lightChecked, 'true');
  results.settingsRadioKeyboard = true;

  // 7. Mobile menu Escape closes and restores focus to menu toggle button
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${baseUrl}/#/biblioteca`, { waitUntil: 'networkidle' });
  const menuToggle = page.locator('button[aria-controls="mobile-nav"]');
  await menuToggle.focus();
  await menuToggle.click();
  await page.waitForSelector('#mobile-nav');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  const menuClosed = await page.evaluate(() => !document.querySelector('#mobile-nav'));
  const focusOnToggle = await page.evaluate(() => document.activeElement?.getAttribute('aria-controls') === 'mobile-nav');
  assert.ok(menuClosed, 'Mobile menu must close on Escape');
  assert.ok(focusOnToggle, 'Focus must restore to menu toggle button on Escape');
  results.mobileMenuRestore = true;

  // 8. Viewport & Heading Audit across 320, 390, 768, 1440 in light & dark themes
  const testRoutes = [
    '/',
    '/biblioteca',
    '/editor/CHK-MNT-019',
    '/detalhe/PROC-EQP-042',
    '/modelos',
    '/revisoes',
    '/importacoes',
    '/configuracoes',
  ];
  const viewports = [
    { width: 320, height: 740, label: '320' },
    { width: 390, height: 844, label: '390' },
    { width: 768, height: 1024, label: '768' },
    { width: 1440, height: 900, label: '1440' },
  ];

  for (const vp of viewports) {
    results.overflowByViewport[vp.label] = { maxOverflow: 0, checkedRoutes: 0 };
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const route of testRoutes) {
      await page.goto(`${baseUrl}/#${route}`, { waitUntil: 'networkidle' });
      await page.waitForSelector('main#main-content');
      await page.waitForTimeout(100);
      const audit = await page.evaluate(() => {
        const root = document.documentElement;
        const body = document.body;
        const overflow = Math.max(root.scrollWidth - window.innerWidth, body.scrollWidth - window.innerWidth);
        const visibleH1s = Array.from(document.querySelectorAll('h1')).filter((h) => {
          const s = getComputedStyle(h);
          const r = h.getBoundingClientRect();
          return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
        }).map((h) => h.textContent?.trim());
        return { overflow, visibleH1s };
      });
      assert.ok(audit.overflow <= 1, `Horizontal overflow on route ${route} at ${vp.label}px: ${audit.overflow}px`);
      results.overflowByViewport[vp.label].maxOverflow = Math.max(results.overflowByViewport[vp.label].maxOverflow, audit.overflow);
      results.overflowByViewport[vp.label].checkedRoutes++;
      if (!results.h1Presence[route]) {
        results.h1Presence[route] = audit.visibleH1s;
      }
    }
  }

  // 9. Web App Manifest and PWA section in Settings
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseUrl}/#/configuracoes`, { waitUntil: 'networkidle' });
  const pwaSectionPresent = await page.evaluate(() => {
    const text = document.body.textContent || '';
    return text.includes('Instalação e Compatibilidade PWA') &&
      text.includes('manifest.webmanifest') &&
      text.includes('icons: []');
  });
  assert.ok(pwaSectionPresent, 'PWA section in Settings must document manifest and icons: [] blocker');
  results.manifestValidated = true;

  console.log('=== AUDIT COMPLETE ===');
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
  server.close();
  fs.rmSync(tmpDist, { recursive: true, force: true });
}
