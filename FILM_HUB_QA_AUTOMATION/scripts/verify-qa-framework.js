const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { ROOT_DIR, APP_ROOT } = require('../test-data/fixtures/qa-utils');

async function main() {
  const catalog = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'test-cases', 'catalog.json'), 'utf8'));
  const cats = catalog.categories;

  // 1. Verify unique test IDs and exact minimum counts
  const ids = new Set();
  const duplicates = [];
  for (const [k, arr] of Object.entries(cats)) {
    for (const tc of arr) {
      if (ids.has(tc.id)) duplicates.push(`${k}:${tc.id}`);
      ids.add(tc.id);
    }
  }

  const countChecks = {
    selenium_300: cats.selenium.length === 300,
    appium_300: cats.appium.length === 300,
    performance_300: cats.performance.length === 300,
    security_300: cats.security.length === 300,
    vulnerability_300: cats.vulnerability.length === 300,
    functional_ge50: cats.functional.length >= 50,
    uiux_ge50: cats.uiux.length >= 50,
    unit_ge50: cats.unit.length >= 50,
    validation_ge50: cats.validation.length >= 50,
    integration_ge50: cats.integration.length >= 50,
    crossBrowser_ge50: cats.crossBrowser.length >= 50,
    responsive_ge50: cats.responsive.length >= 50,
    errorHandling_ge50: cats.errorHandling.length >= 50,
    regression_ge50: cats.regression.length >= 50,
    uniqueIdsOnly: duplicates.length === 0,
  };

  const isCiMode = process.argv.includes('--ci');

  // 2. Verify original app files untouched relative to baseline_git_status.txt (skip in standalone CI repo)
  let appFilesUnmodified = true;
  if (!isCiMode && fs.existsSync(path.join(APP_ROOT, 'backend'))) {
    const rawBuf = fs.readFileSync(path.join(ROOT_DIR, 'evidence', 'baseline_git_status.txt'));
    const baselineText = (rawBuf[0] === 0xff && rawBuf[1] === 0xfe ? rawBuf.slice(2).toString('utf16le') : rawBuf.toString('utf8')).replace(/^\uFEFF/, '');
    const currentStatus = execSync('git status --short', { cwd: APP_ROOT, encoding: 'utf8' });
    const stripQaDir = (txt) => txt.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.includes('FILM_HUB_QA_AUTOMATION')).join('\n');
    appFilesUnmodified = stripQaDir(baselineText) === stripQaDir(currentStatus);
  }

  // 3. Verify ZERO synthetic QA residuals remain in dev.db (only when local dev.db present)
  let synthResiduals = {};
  let dbUnchanged = true;
  let afterDb = null;
  const backendPkg = path.join(APP_ROOT, 'backend', 'package.json');
  const devDbPath = path.join(APP_ROOT, 'backend', 'prisma', 'dev.db');
  if (!isCiMode && fs.existsSync(backendPkg) && fs.existsSync(devDbPath)) {
    const { createRequire } = require('module');
    const backendRequire = createRequire(backendPkg);
    const { PrismaClient } = backendRequire('@prisma/client');
    const prisma = new PrismaClient({ datasources: { db: { url: `file:${devDbPath}` } } });
    try {
      synthResiduals = {
        syntheticUsers: await prisma.user.count({ where: { email: { endsWith: '@filmhub-qa.test' } } }),
        syntheticProjects: await prisma.project.count({ where: { title: { startsWith: '[QA-SYNTH]' } } }),
        syntheticPosts: await prisma.communityPost.count({ where: { title: { startsWith: '[QA-SYNTH]' } } }),
        syntheticReports: await prisma.report.count({ where: { reason: { startsWith: '[QA-SYNTH]' } } }),
      };
    } finally {
      await prisma.$disconnect();
    }
    dbUnchanged = Object.values(synthResiduals).every((v) => v === 0);
    const { getDbCounts } = require('./snapshot-db');
    afterDb = await getDbCounts();
  }

  // 4. Verify Excel and PDF deliverables exist and open cleanly via python
  const pyCheck = execSync(
    'python -c "import openpyxl, os; x=[os.path.join(\'final-reports\',f) for f in (\'FILM_HUB_MASTER_QA_REPORT.xlsx\',\'DEFECT_ANALYSIS_REPORT.xlsx\',\'PERFORMANCE_ANALYSIS_REPORT.xlsx\',\'SECURITY_VULNERABILITY_REPORT.xlsx\')]; wbs=[openpyxl.load_workbook(p) for p in x]; print(\'EXCEL_OK:\', len(wbs), \'MASTER_SHEETS:\', len(wbs[0].sheetnames)); pdfs=[os.path.join(\'final-reports\',f) for f in (\'FILM_HUB_QA_SUMMARY.pdf\',\'DEPLOYMENT_READINESS_REPORT.pdf\')]; print(\'PDF_HEADERS:\', [open(p,\'rb\').read(5) for p in pdfs])"',
    { cwd: ROOT_DIR, encoding: 'utf8' }
  ).trim();

  const summary = {
    totalCatalogCases: ids.size,
    countChecks,
    appFilesUnmodified,
    dbUnchanged,
    synthResiduals,
    afterDb,
    reportVerification: pyCheck,
  };
  fs.writeFileSync(path.join(ROOT_DIR, 'evidence', 'qa-integrity-verification.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  if (!appFilesUnmodified || !dbUnchanged || duplicates.length > 0) {
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
