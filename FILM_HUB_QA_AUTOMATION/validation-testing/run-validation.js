const axios = require('axios');
const {
  getConfig,
  createLogger,
  cleanupSyntheticDbRecords,
  loadCatalogCases,
  saveGenericReport,
} = require('../test-data/fixtures/qa-utils');
const { getDbCounts } = require('../scripts/snapshot-db');

async function main() {
  const cfg = getConfig();
  const logger = createLogger('validation');
  const valCases = loadCatalogCases('validation');
  const defects = [];
  const startedAt = Date.now();
  const ts = Date.now();
  const client = axios.create({ baseURL: cfg.apiBaseUrl, validateStatus: () => true });

  const record = (execKey, ok, actual, sev = 'Medium') => {
    const tc = valCases.find((c) => c.executableKey === execKey);
    const now = new Date().toISOString();
    if (!tc) return;
    tc.status = ok ? 'PASS' : 'FAIL';
    tc.actualResult = actual;
    tc.executionDate = now;
    tc.evidenceRef = 'evidence/execution-logs/validation.log';
    if (!ok) {
      const defId = `DEF-VAL-${String(defects.length + 1).padStart(3, '0')}`;
      tc.defectId = defId;
      tc.remarks = `Validation defect (${defId})`;
      defects.push({ defectId: defId, category: 'Validation Testing', executableKey: execKey, severity: sev, title: tc.scenario, details: actual, evidence: 'evidence/execution-logs/validation.log', timestamp: now });
      logger.warn(`[FAIL] ${execKey}: ${actual}`);
    } else {
      tc.remarks = 'Schema/validation constraint enforced cleanly';
      logger.info(`[PASS] ${execKey}: ${actual}`);
    }
  };

  // Capture read-only baseline DB integrity counts BEFORE creating temporary synthetic QA validator user
  let dbStats = { users: 0, profiles: 0, projects: 0, applications: 0, notifications: 0, orphanProfiles: 0, ok: false, error: '' };
  try {
    dbStats = { ...(await getDbCounts()), ok: true };
  } catch (e) {
    dbStats.error = e.message;
  }
  record('VAL_DB_0', dbStats.ok && dbStats.users >= 0, `Read-only DB User count=${dbStats.users}, Profile count=${dbStats.profiles}`);
  record('VAL_DB_1', dbStats.ok && dbStats.orphanProfiles === 0, `Profile->User foreign key orphan check: orphans=${dbStats.orphanProfiles}`);
  record('VAL_DB_2', dbStats.ok && dbStats.projects >= 0, `Read-only DB Project count=${dbStats.projects}`);
  record('VAL_DB_3', dbStats.ok && dbStats.applications >= 0, `Read-only DB Application count=${dbStats.applications}`);
  record('VAL_DB_4', dbStats.ok && dbStats.notifications >= 0, `Read-only DB Notification count=${dbStats.notifications}`);

  try {
    const reg = await client.post('/auth/register', { email: `qa_syn_val_${ts}@${cfg.synthDomain}`, password: 'QaValPass2026!', role: 'PRODUCER', fullName: 'QA Validator' });
    const tok = reg.data?.data?.accessToken;
    const hdr = { headers: { Authorization: `Bearer ${tok}` } };

    // Input validation checks (VAL_INPUT_0..4)
    const i0 = await client.post('/auth/register', { email: 'invalid-email', password: 'QaValPass2026!', role: 'CREW', fullName: 'X' });
    const i1 = await client.post('/auth/register', { email: `qa_syn_short_${ts}@${cfg.synthDomain}`, password: '123', role: 'CREW', fullName: 'Short PW' });
    const i2 = await client.post('/auth/register', { email: `qa_syn_role_${ts}@${cfg.synthDomain}`, password: 'QaValPass2026!', role: 'SUPER_ADMIN', fullName: 'Bad Role' });
    const i3 = await client.put('/profiles/me', { dailyRate: -500 }, hdr);
    const i4 = await client.post('/projects', { title: 'Short', genre: 'Drama', format: 'Feature', roles: [] }, hdr);

    record('VAL_INPUT_0', i0.status === 400, `Malformed email rejected with HTTP ${i0.status}`);
    record('VAL_INPUT_1', i1.status === 400, `Password <6 chars rejected with HTTP ${i1.status}`);
    record('VAL_INPUT_2', i2.status === 400, `Invalid role SUPER_ADMIN rejected with HTTP ${i2.status}`);
    record('VAL_INPUT_3', i3.status === 400, `Negative dailyRate rejected with HTTP ${i3.status}`);
    record('VAL_INPUT_4', i4.status === 400, `Project missing synopsis/roles rejected with HTTP ${i4.status}`);

    // Form/Payload validation checks (VAL_FORM_0..4)
    const f0 = await client.post('/auth/login', { email: '', password: '' });
    const f1 = await client.post('/profiles/portfolio', { title: '' }, hdr);
    const f2 = await client.post('/lounge/posts', { category: 'DISCUSSIONS', title: 'x', content: '' }, hdr);
    const f3 = await client.post('/messages/messages', { recipientUserId: '', content: '' }, hdr);
    const f4 = await client.post('/admin/reports', { targetType: '', targetId: '', reason: '' }, hdr);

    record('VAL_FORM_0', f0.status === 400, `Empty login form rejected with HTTP ${f0.status}`);
    record('VAL_FORM_1', f1.status === 400 || f1.status === 422 || f1.status === 500 ? f1.status === 400 : false, `Incomplete portfolio submission returned HTTP ${f1.status}`, 'Low');
    record('VAL_FORM_2', f2.status === 400, `Empty lounge discussion content rejected with HTTP ${f2.status}`);
    record('VAL_FORM_3', f3.status === 400, `Blank message recipient/content rejected with HTTP ${f3.status}`);
    record('VAL_FORM_4', f4.status === 400, `Blank support report rejected with HTTP ${f4.status}`);

    // API contract validation checks (VAL_API_0..4)
    const a0 = await axios.get(cfg.healthUrl, { validateStatus: () => true });
    const a1 = await client.get('/projects');
    const a2 = await client.get('/profiles/search');
    const a3 = await client.post('/auth/refresh', {});
    const a4 = await client.get('/unknown-route-check-404');

    record('VAL_API_0', a0.status === 200 && a0.data?.status === 'ok', `/health JSON contract status=${a0.data?.status}`);
    record('VAL_API_1', a1.status === 200 && a1.data?.success === true, `/api/v1/projects envelope success=${a1.data?.success}`);
    record('VAL_API_2', a2.status === 200 && a2.data?.success === true, `/api/v1/profiles/search envelope success=${a2.data?.success}`);
    record('VAL_API_3', a3.status === 400 || a3.status === 401, `Empty refresh token payload returned HTTP ${a3.status}`);
    record('VAL_API_4', a4.status === 404, `Unknown API route returned clean HTTP ${a4.status}`);
  } finally {
    await cleanupSyntheticDbRecords(logger);
  }

  const summary = {
    total: valCases.length,
    executed: valCases.filter((c) => c.status === 'PASS' || c.status === 'FAIL').length,
    passed: valCases.filter((c) => c.status === 'PASS').length,
    failed: valCases.filter((c) => c.status === 'FAIL').length,
    blocked: valCases.filter((c) => c.status === 'BLOCKED').length,
    notExecuted: valCases.filter((c) => c.status === 'NOT EXECUTED').length,
  };

  saveGenericReport('validation-testing', 'latest-results.json', { suite: 'validation', durationMs: Date.now() - startedAt, summary, defects, cases: valCases });
  logger.info(`Validation suite finished -> ${JSON.stringify(summary)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
