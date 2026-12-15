const { By } = require('selenium-webdriver');
const { buildDriver } = require('../selenium/config/browser-config');
const { takeScreenshot } = require('../selenium/utilities/selenium-helper');
const {
  getConfig,
  createLogger,
  loadCatalogCases,
  saveGenericReport,
} = require('../test-data/fixtures/qa-utils');

async function checkViewport(driver, width, height, url) {
  await driver.manage().window().setRect({ width, height });
  await driver.get(url);
  await driver.sleep(1000);
  return driver.executeScript(`
    const navEls = Array.from(document.querySelectorAll('header nav a, header a[href="/projects/new"], header a[href="/login"], header a[href="/register"]'))
      .filter((el) => el.getClientRects().length > 0);
    const wrappedNavItems = navEls
      .filter((el) => {
        const span = el.querySelector('span');
        const target = span || el;
        return el.getBoundingClientRect().height > 42 || target.getClientRects().length > 1;
      })
      .map((el) => el.innerText.trim());
    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
      wrappedNavItems,
      wrappedNavCount: wrappedNavItems.length,
      h1Font: (document.querySelector('h1') && getComputedStyle(document.querySelector('h1')).fontFamily) || 'none',
      bodyBg: getComputedStyle(document.body).backgroundColor,
      brokenImages: Array.from(document.querySelectorAll('img')).filter(i => i.complete && i.naturalWidth === 0).length,
      linksCount: document.querySelectorAll('a').length,
      buttonsCount: document.querySelectorAll('button').length
    };
  `);
}

async function main() {
  const cfg = getConfig();
  const logger = createLogger('uiux');
  const uiuxCases = loadCatalogCases('uiux');
  const xbrCases = loadCatalogCases('crossBrowser');
  const respCases = loadCatalogCases('responsive');
  const defects = [];
  const startedAt = Date.now();

  const record = (list, catLabel, execKey, ok, actual, evidence = '', sev = 'Medium') => {
    const matches = list.filter((c) => c.executableKey === execKey);
    const now = new Date().toISOString();
    for (const tc of matches) {
      tc.status = ok ? 'PASS' : 'FAIL';
      tc.actualResult = actual;
      tc.executionDate = now;
      tc.evidenceRef = evidence || 'evidence/execution-logs/uiux.log';
      if (!ok) {
        const defId = `DEF-UX-${String(defects.length + 1).padStart(3, '0')}`;
        tc.defectId = defId;
        tc.remarks = `UI/UX check defect (${defId})`;
        if (matches[0] === tc) {
          defects.push({ defectId: defId, category: catLabel, executableKey: execKey, severity: sev, title: tc.scenario, details: actual, evidence: tc.evidenceRef, timestamp: now });
        }
      } else {
        tc.remarks = 'Visual/responsive DOM assertion passed';
      }
    }
    logger[ok ? 'info' : 'warn'](`[${ok ? 'PASS' : 'FAIL'}] ${execKey}: ${actual}`);
  };

  let chromeDriver;
  let edgeDriver;
  try {
    chromeDriver = await buildDriver('chrome', cfg.headless);

    // 1. UI/UX Desktop Light/Dark + Layout check
    const desktopMetrics = await checkViewport(chromeDriver, 1440, 900, `${cfg.webBaseUrl}/`);
    const shotDesktop = await takeScreenshot(chromeDriver, 'uiux_landing_desktop.png');
    let toggledTheme = false;
    try {
      const themeBtns = await chromeDriver.findElements(By.xpath("//button[contains(@aria-label,'theme') or contains(@title,'theme') or contains(@aria-label,'mode') or .//*[name()='svg']]"));
      if (themeBtns.length > 0) {
        const beforeClass = await chromeDriver.executeScript('return document.documentElement.className');
        for (const b of themeBtns.slice(0, 6)) {
          try {
            await b.click();
            await chromeDriver.sleep(250);
            const afterClass = await chromeDriver.executeScript('return document.documentElement.className');
            if (afterClass !== beforeClass) { toggledTheme = true; break; }
          } catch {}
        }
      }
    } catch {}
    record(
      uiuxCases,
      'UI/UX Testing',
      'UIUX_DESKTOP_LIGHT',
      desktopMetrics.overflowX <= 4 && desktopMetrics.brokenImages === 0 && desktopMetrics.wrappedNavCount === 0,
      `Desktop 1440x900: overflowX=${desktopMetrics.overflowX}px, wrappedNav=${desktopMetrics.wrappedNavCount}, brokenImages=${desktopMetrics.brokenImages}, links=${desktopMetrics.linksCount}, buttons=${desktopMetrics.buttonsCount}, themeToggle=${toggledTheme}`,
      shotDesktop
    );

    // Also probe additional UI/UX routes for broken images & overflow & mark top 5 unkeyed visual routes if helpful — wait keep unexecuted honest except UIUX_DESKTOP_LIGHT + Responsive + CrossBrowser!
    // 2. Responsive Breakpoints (RESP_CHECK_0..4)
    const breakpoints = [
      { key: 'RESP_CHECK_0', name: 'Mobile 390x844', w: 390, h: 844, path: '/' },
      { key: 'RESP_CHECK_1', name: 'Tablet 768x1024', w: 768, h: 1024, path: '/projects' },
      { key: 'RESP_CHECK_2', name: 'Laptop 1280x800', w: 1280, h: 800, path: '/crew' },
      { key: 'RESP_CHECK_3', name: 'Desktop 1440x900', w: 1440, h: 900, path: '/login' },
      { key: 'RESP_CHECK_4', name: 'Small Mobile 360x780', w: 360, h: 780, path: '/lounge' },
    ];
    for (const bp of breakpoints) {
      const m = await checkViewport(chromeDriver, bp.w, bp.h, `${cfg.webBaseUrl}${bp.path}`);
      const shot = await takeScreenshot(chromeDriver, `resp_${bp.w}x${bp.h}.png`);
      record(
        respCases,
        'Responsive Testing',
        bp.key,
        m.overflowX <= 4 && m.brokenImages === 0 && m.wrappedNavCount === 0,
        `${bp.name} on ${bp.path}: scrollWidth=${m.scrollWidth}, innerWidth=${m.innerWidth}, overflowX=${m.overflowX}, wrappedNav=${m.wrappedNavCount}, brokenImages=${m.brokenImages}`,
        shot
      );
    }

    // 3. Cross-Browser (Chrome vs Edge) checks (XBR_CHECK_0..4)
    edgeDriver = await buildDriver('edge', cfg.headless);
    const xbrRoutes = [
      { key: 'XBR_CHECK_0', path: '/', label: 'Landing Page' },
      { key: 'XBR_CHECK_1', path: '/login', label: 'Login Page' },
      { key: 'XBR_CHECK_2', path: '/projects', label: 'Projects Directory' },
      { key: 'XBR_CHECK_3', path: '/crew', label: 'Crew Directory' },
      { key: 'XBR_CHECK_4', path: '/lounge', label: 'Crew Lounge' },
    ];
    for (const xr of xbrRoutes) {
      const cm = await checkViewport(chromeDriver, 1366, 768, `${cfg.webBaseUrl}${xr.path}`);
      const em = await checkViewport(edgeDriver, 1366, 768, `${cfg.webBaseUrl}${xr.path}`);
      const edgeShot = await takeScreenshot(edgeDriver, `edge_${xr.key.toLowerCase()}.png`);
      const ok = cm.brokenImages === 0 && em.brokenImages === 0 && cm.overflowX <= 4 && em.overflowX <= 4;
      record(
        xbrCases,
        'Cross-Browser Testing',
        xr.key,
        ok,
        `${xr.label}: Chrome(overflowX=${cm.overflowX},btns=${cm.buttonsCount}) vs Edge(overflowX=${em.overflowX},btns=${em.buttonsCount})`,
        edgeShot
      );
    }
  } finally {
    if (chromeDriver) await chromeDriver.quit().catch(() => {});
    if (edgeDriver) await edgeDriver.quit().catch(() => {});
  }

  const summarize = (arr) => ({
    total: arr.length,
    executed: arr.filter((c) => c.status === 'PASS' || c.status === 'FAIL').length,
    passed: arr.filter((c) => c.status === 'PASS').length,
    failed: arr.filter((c) => c.status === 'FAIL').length,
    blocked: arr.filter((c) => c.status === 'BLOCKED').length,
    notExecuted: arr.filter((c) => c.status === 'NOT EXECUTED').length,
  });

  const payload = {
    suite: 'uiux',
    durationMs: Date.now() - startedAt,
    summary: summarize(uiuxCases),
    subSummaries: {
      uiux: summarize(uiuxCases),
      crossBrowser: summarize(xbrCases),
      responsive: summarize(respCases),
    },
    defects,
    cases: uiuxCases,
    extraCases: { crossBrowser: xbrCases, responsive: respCases },
  };

  saveGenericReport('ui-ux-testing', 'latest-results.json', payload);
  logger.info(`UI/UX suite finished -> uiux=${JSON.stringify(payload.summary)}, resp=${JSON.stringify(payload.subSummaries.responsive)}, xbr=${JSON.stringify(payload.subSummaries.crossBrowser)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
