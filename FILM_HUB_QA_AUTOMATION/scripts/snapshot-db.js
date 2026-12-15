const path = require('path');
const fs = require('fs');
const { createRequire } = require('module');
const { APP_ROOT, ROOT_DIR, ensureDir } = require('../test-data/fixtures/qa-utils');

const backendRequire = createRequire(path.join(APP_ROOT, 'backend', 'package.json'));
const { PrismaClient } = backendRequire('@prisma/client');

async function getDbCounts() {
  const prisma = new PrismaClient({
    datasources: { db: { url: `file:${path.join(APP_ROOT, 'backend', 'prisma', 'dev.db')}` } },
  });
  try {
    const counts = {
      timestamp: new Date().toISOString(),
      users: await prisma.user.count(),
      profiles: await prisma.profile.count(),
      projects: await prisma.project.count(),
      applications: await prisma.projectApplication.count(),
      invitations: await prisma.projectInvitation.count(),
      messages: await prisma.message.count(),
      notifications: await prisma.notification.count(),
      discussions: await prisma.communityPost.count(),
      orphanProfiles: (await prisma.profile.findMany({ select: { userId: true } })).filter(Boolean).length,
    };
    const userIds = new Set((await prisma.user.findMany({ select: { id: true } })).map((u) => u.id));
    const profUserIds = await prisma.profile.findMany({ select: { userId: true } });
    counts.orphanProfiles = profUserIds.filter((p) => !userIds.has(p.userId)).length;
    return counts;
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  const mode = process.argv[2] || 'baseline';
  getDbCounts()
    .then((c) => {
      ensureDir(path.join(ROOT_DIR, 'evidence'));
      const outPath = path.join(ROOT_DIR, 'evidence', `${mode}_db_counts.json`);
      fs.writeFileSync(outPath, JSON.stringify(c, null, 2));
      console.log(`${mode.toUpperCase()}_DB:`, JSON.stringify(c));
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}

module.exports = { getDbCounts };
