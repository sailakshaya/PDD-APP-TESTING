const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const {
  ROOT_DIR,
  createLogger,
  cleanupSyntheticDbRecords,
  saveGenericReport,
} = require('../test-data/fixtures/qa-utils');

// Execute in controlled order: static/unit/API suites first, Selenium/Appium next,
// and k6 load test LAST so localhost apiLimiter (300 req / 15 min) does not rate-limit functional/Selenium checks.
const EXECUTION_ORDER = [
  { name: 'unit', cmd: 'node unit-testing/run-unit.js', reportFile: 'unit-testing/latest-results.json' },
  { name: 'vulnerability', cmd: 'node vulnerability/static-analysis/run-vulnerability.js', reportFile: 'vulnerability/reports/latest-results.json' },
  { name: 'functional', cmd: 'node functional-testing/run-functional.js', reportFile: 'functional-testing/latest-results.json' },
  { name: 'validation', cmd: 'node validation-testing/run-validation.js', reportFile: 'validation-testing/latest-results.json' },
  { name: 'security', cmd: 'node security/scripts/run-security.js', reportFile: 'security/reports/latest-results.json' },
  { name: 'selenium', cmd: 'node selenium/tests/run-selenium.js', reportFile: 'selenium/reports/latest-results.json' },
  { name: 'uiux', cmd: 'node ui-ux-testing/run-uiux.js', reportFile: 'ui-ux-testing/latest-results.json' },
  { name: 'appium', cmd: 'node appium/tests/run-appium.js', reportFile: 'appium/reports/latest-results.json' },
  { name: 'performance', cmd: 'node performance/scripts/run-performance.js', reportFile: 'performance/reports/latest-results.json' },
];

async function main() {
  const logger = createLogger('master-runner');
  const startedAt = Date.now();
  const history = [];

  for (const step of EXECUTION_ORDER) {
    const t0 = Date.now();
    logger.info(`=== Running suite: ${step.name} ===`);
    let status = 'COMPLETED';
    let errorMsg = '';
    try {
      execSync(step.cmd, { cwd: ROOT_DIR, stdio: 'inherit' });
    } catch (e) {
      status = 'ERROR';
      errorMsg = e.message;
      logger.error(`Suite ${step.name} errored: ${e.message}`);
    }
    const durationMs = Date.now() - t0;
    let summary = null;
    const rptPath = path.join(ROOT_DIR, step.reportFile);
    if (fs.existsSync(rptPath)) {
      try {
        summary = JSON.parse(fs.readFileSync(rptPath, 'utf8')).summary || null;
      } catch {}
    }
    history.push({ suite: step.name, status, durationMs, summary, errorMsg, timestamp: new Date().toISOString() });
  }

  await cleanupSyntheticDbRecords(logger);

  saveGenericReport('evidence/execution-logs', 'master-run-history.json', {
    executedAt: new Date().toISOString(),
    totalDurationMs: Date.now() - startedAt,
    history,
  });

  logger.info(`All suites completed in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
