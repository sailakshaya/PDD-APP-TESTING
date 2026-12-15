const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const ROOT_DIR = path.resolve(__dirname, '../..');
const APP_ROOT = path.resolve(ROOT_DIR, '..');
const EVIDENCE_LOG_DIR = path.join(ROOT_DIR, 'evidence', 'execution-logs');
const SCREENSHOT_DIR = path.join(ROOT_DIR, 'evidence', 'screenshots');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function getConfig() {
  return {
    webBaseUrl: process.env.WEB_BASE_URL || 'http://localhost:5173',
    apiBaseUrl: process.env.API_BASE_URL || 'http://localhost:5000/api/v1',
    healthUrl: process.env.HEALTH_URL || 'http://localhost:5000/health',
    socketUrl: process.env.SOCKET_URL || 'http://localhost:5000',
    apkPath: process.env.APK_PATH || path.join(APP_ROOT, 'filmhub.apk'),
    androidPackage: process.env.ANDROID_PACKAGE || 'com.filmhub.app',
    androidActivity: process.env.ANDROID_ACTIVITY || 'com.filmhub.app.MainActivity',
    appiumHost: process.env.APPIUM_HOST || '127.0.0.1',
    appiumPort: Number(process.env.APPIUM_PORT || 4723),
    headless: String(process.env.QA_HEADLESS || 'true').toLowerCase() !== 'false',
    synthDomain: process.env.QA_SYNTH_DOMAIN || 'filmhub-qa.test',
  };
}

function createLogger(suiteName) {
  ensureDir(EVIDENCE_LOG_DIR);
  const logPath = path.join(EVIDENCE_LOG_DIR, `${suiteName}.log`);
  fs.writeFileSync(logPath, `=== Film Hub QA Execution Log: ${suiteName} (${new Date().toISOString()}) ===\n`, 'utf8');
  return {
    logPath,
    info(msg) {
      const line = `[${new Date().toISOString()}] [INFO] ${msg}`;
      console.log(line);
      fs.appendFileSync(logPath, line + '\n', 'utf8');
    },
    warn(msg) {
      const line = `[${new Date().toISOString()}] [WARN] ${msg}`;
      console.warn(line);
      fs.appendFileSync(logPath, line + '\n', 'utf8');
    },
    error(msg) {
      const line = `[${new Date().toISOString()}] [ERROR] ${msg}`;
      console.error(line);
      fs.appendFileSync(logPath, line + '\n', 'utf8');
    },
  };
}

/**
 * Safely deletes ONLY synthetic test records created by FILM_HUB_QA_AUTOMATION
 * (emails ending with @filmhub-qa.test or items tagged [QA-SYNTH]) without
 * touching any existing user, project, or post records in dev.db.
 */
async function cleanupSyntheticDbRecords(logger) {
  try {
    const { PrismaClient } = require(path.join(APP_ROOT, 'backend', 'node_modules', '@prisma/client'));
    const prisma = new PrismaClient();
    try {
      const synthUsers = await prisma.user.findMany({
        where: { email: { endsWith: '@filmhub-qa.test' } },
        select: { id: true, email: true, profile: { select: { id: true } } },
      });
      const userIds = synthUsers.map((u) => u.id);
      const profileIds = synthUsers.map((u) => u.profile?.id).filter(Boolean);

      await prisma.report.deleteMany({
        where: {
          OR: [
            { reason: { startsWith: '[QA-SYNTH]' } },
            ...(userIds.length ? [{ reporterId: { in: userIds } }] : []),
          ],
        },
      }).catch(() => {});

      await prisma.communityPost.deleteMany({
        where: {
          OR: [
            { title: { startsWith: '[QA-SYNTH]' } },
            ...(profileIds.length ? [{ authorProfileId: { in: profileIds } }] : []),
          ],
        },
      }).catch(() => {});

      await prisma.project.deleteMany({
        where: {
          OR: [
            { title: { startsWith: '[QA-SYNTH]' } },
            ...(userIds.length ? [{ ownerId: { in: userIds } }] : []),
          ],
        },
      }).catch(() => {});

      if (userIds.length > 0) {
        await prisma.conversation.deleteMany({
          where: { members: { some: { userId: { in: userIds } } } },
        }).catch(() => {});
        await prisma.user.deleteMany({ where: { id: { in: userIds } } }).catch(() => {});
      }

      if (logger) {
        logger.info(`Cleaned up ${userIds.length} synthetic QA user(s) and tagged synthetic artifacts cleanly.`);
      }
    } finally {
      await prisma.$disconnect();
    }
  } catch (err) {
    if (logger) logger.warn(`Synthetic cleanup skipped/note: ${err.message}`);
  }
}

function loadCatalogCases(categoryKey) {
  const catalogPath = path.join(ROOT_DIR, 'test-cases', 'catalog.json');
  const data = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  return categoryKey ? (data.categories[categoryKey] || []) : data;
}

function saveSuiteReport(suiteName, reportPayload) {
  const outDir = path.join(ROOT_DIR, suiteName, 'reports');
  ensureDir(outDir);
  const outPath = path.join(outDir, 'latest-results.json');
  fs.writeFileSync(outPath, JSON.stringify(reportPayload, null, 2), 'utf8');
  return outPath;
}

function saveGenericReport(relDir, fileName, payload) {
  const outDir = path.join(ROOT_DIR, relDir);
  ensureDir(outDir);
  const outPath = path.join(outDir, fileName);
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), 'utf8');
  return outPath;
}

module.exports = {
  ROOT_DIR,
  APP_ROOT,
  EVIDENCE_LOG_DIR,
  SCREENSHOT_DIR,
  ensureDir,
  getConfig,
  createLogger,
  cleanupSyntheticDbRecords,
  loadCatalogCases,
  saveSuiteReport,
  saveGenericReport,
};
