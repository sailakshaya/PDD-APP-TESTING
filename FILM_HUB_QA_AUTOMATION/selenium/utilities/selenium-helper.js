const fs = require('fs');
const path = require('path');
const { SCREENSHOT_DIR, ensureDir } = require('../../test-data/fixtures/qa-utils');

async function takeScreenshot(driver, fileName) {
  ensureDir(SCREENSHOT_DIR);
  const fullPath = path.join(SCREENSHOT_DIR, fileName);
  const b64 = await driver.takeScreenshot();
  fs.writeFileSync(fullPath, b64, 'base64');
  return path.relative(path.resolve(__dirname, '../..'), fullPath).replace(/\\/g, '/');
}

async function runCheck(casesMap, execKey, fn, logger, defectRegistry, screenshotFn) {
  const matchingCases = casesMap.filter((c) => c.executableKey === execKey);
  const now = new Date().toISOString();
  try {
    const resultInfo = await fn();
    const msg = typeof resultInfo === 'string' ? resultInfo : (resultInfo?.summary || 'Verified cleanly');
    const evidence = (resultInfo && resultInfo.screenshot) ? resultInfo.screenshot : '';
    for (const tc of matchingCases) {
      tc.status = 'PASS';
      tc.actualResult = msg;
      tc.executionDate = now;
      tc.evidenceRef = evidence || tc.evidenceRef;
      tc.remarks = 'Automated browser check passed';
    }
    logger.info(`[PASS] ${execKey}: ${msg}`);
    return true;
  } catch (err) {
    let shot = '';
    if (screenshotFn) {
      try { shot = await screenshotFn(`fail_${execKey.toLowerCase()}.png`); } catch {}
    }
    const errMsg = err.message || String(err);
    const defId = `DEF-WEB-${String(defectRegistry.length + 1).padStart(3, '0')}`;
    defectRegistry.push({
      defectId: defId,
      category: 'Selenium Web Automation',
      executableKey: execKey,
      severity: matchingCases[0]?.severity || 'High',
      title: `Browser check failed: ${execKey}`,
      details: errMsg,
      evidence: shot,
      timestamp: now,
    });
    for (const tc of matchingCases) {
      tc.status = 'FAIL';
      tc.actualResult = errMsg;
      tc.executionDate = now;
      tc.evidenceRef = shot;
      tc.defectId = defId;
      tc.remarks = `Automated failure captured: ${defId}`;
    }
    logger.error(`[FAIL] ${execKey}: ${errMsg}`);
    return false;
  }
}

module.exports = { takeScreenshot, runCheck };
