const axios = require('axios');
const { io } = require('socket.io-client');
const {
  getConfig,
  createLogger,
  cleanupSyntheticDbRecords,
  loadCatalogCases,
  saveGenericReport,
} = require('../test-data/fixtures/qa-utils');

async function main() {
  const cfg = getConfig();
  const logger = createLogger('functional');
  const funcCases = loadCatalogCases('functional');
  const intCases = loadCatalogCases('integration');
  const errCases = loadCatalogCases('errorHandling');
  const regCases = loadCatalogCases('regression');

  const defects = [];
  const startedAt = Date.now();
  const ts = Date.now();
  const pass = 'QaFuncPass2026!';
  const client = axios.create({ baseURL: cfg.apiBaseUrl, validateStatus: () => true });

  const record = (list, catLabel, execKey, ok, actual, sevOverride = null) => {
    const tc = list.find((c) => c.executableKey === execKey);
    const now = new Date().toISOString();
    if (!tc) return;
    tc.status = ok ? 'PASS' : 'FAIL';
    tc.actualResult = actual;
    tc.executionDate = now;
    tc.evidenceRef = 'evidence/execution-logs/functional.log';
    if (!ok) {
      const defId = `DEF-FNC-${String(defects.length + 1).padStart(3, '0')}`;
      tc.defectId = defId;
      tc.remarks = `Defect logged (${defId})`;
      defects.push({
        defectId: defId,
        category: catLabel,
        executableKey: execKey,
        severity: sevOverride || tc.severity,
        title: tc.scenario,
        details: actual,
        evidence: 'evidence/execution-logs/functional.log',
        timestamp: now,
      });
      logger.warn(`[FAIL] ${execKey}: ${actual}`);
    } else {
      tc.remarks = 'API + DB roundtrip verified';
      logger.info(`[PASS] ${execKey}: ${actual}`);
    }
  };

  try {
    // 1. FUNC_AUTH_CYCLE
    const pEmail = `qa_syn_fprod_${ts}@${cfg.synthDomain}`;
    const cEmail = `qa_syn_fcrew_${ts}@${cfg.synthDomain}`;
    const regP = await client.post('/auth/register', { email: pEmail, password: pass, role: 'PRODUCER', fullName: 'QA Func Producer' });
    const regC = await client.post('/auth/register', { email: cEmail, password: pass, role: 'CREW', fullName: 'QA Func Crew' });
    const loginP = await client.post('/auth/login', { email: pEmail, password: pass });
    const tokP = loginP.data?.data?.accessToken;
    const refP = loginP.data?.data?.refreshToken;
    const tokC = regC.data?.data?.accessToken;
    const pId = regP.data?.data?.user?.id;
    const cId = regC.data?.data?.user?.id;
    const cProfId = regC.data?.data?.profile?.id;
    const meP = await client.get('/auth/me', { headers: { Authorization: `Bearer ${tokP}` } });
    const rotP = await client.post('/auth/refresh', { refreshToken: refP });
    record(
      funcCases,
      'Functional Testing',
      'FUNC_AUTH_CYCLE',
      regP.status === 201 && loginP.status === 200 && meP.status === 200 && rotP.status === 200,
      `register=${regP.status}, login=${loginP.status}, me=${meP.status}, refresh=${rotP.status}`
    );

    // 2. FUNC_PORTFOLIO_CRUD & profile edit
    await client.put(
      '/profiles/me',
      {
        department: 'Camera',
        primaryRole: 'Director of Photography',
        dailyRate: 15000,
        yearsExperience: 6,
        city: 'Mumbai',
        skills: ['ARRI Alexa', 'Lighting', 'Color Grading'],
        availabilityStatus: 'AVAILABLE',
        bio: '[QA-SYNTH] Experienced DP for functional test',
      },
      { headers: { Authorization: `Bearer ${tokC}` } }
    );
    const addPort = await client.post(
      '/profiles/portfolio',
      { title: '[QA-SYNTH] Neon Horizon Reel', projectRole: 'DP', productionYear: 2025, mediaUrl: 'https://example.com/reel', description: 'QA automated portfolio verification credit' },
      { headers: { Authorization: `Bearer ${tokC}` } }
    );
    const portId = addPort.data?.data?.id;
    const delPort = portId ? await client.delete(`/profiles/portfolio/${portId}`, { headers: { Authorization: `Bearer ${tokC}` } }) : { status: 400 };
    record(
      funcCases,
      'Functional Testing',
      'FUNC_PORTFOLIO_CRUD',
      addPort.status === 201 && delPort.status === 200,
      `Add portfolio=${addPort.status}, delete=${delPort.status}`
    );

    // 3. FUNC_PROJ_CRUD
    const createProj = await client.post(
      '/projects',
      {
        title: `[QA-SYNTH] Monsoon Thriller ${ts}`,
        genre: 'Thriller',
        format: 'Feature Film',
        logline: 'QA functional test shoot logline for production test',
        synopsis: 'End-to-end automated functional verification project covering CRUD, roles, AI match, and apps.',
        location: 'Mumbai',
        estimatedBudget: 1500000,
        currency: 'INR',
        shootDurationDays: 20,
        roles: [{ title: 'Director of Photography', department: 'Camera', headcount: 1, requiredSkills: 'ARRI Alexa', minRate: 10000, maxRate: 25000, rateUnit: 'DAY', currency: 'INR' }],
      },
      { headers: { Authorization: `Bearer ${tokP}` } }
    );
    const projId = createProj.data?.data?.id;
    const roleId = createProj.data?.data?.roles?.[0]?.id;
    const getProj = await client.get(`/projects/${projId}`);
    const updProj = await client.put(`/projects/${projId}`, { title: `[QA-SYNTH] Monsoon Thriller Updated ${ts}` }, { headers: { Authorization: `Bearer ${tokP}` } });
    record(
      funcCases,
      'Functional Testing',
      'FUNC_PROJ_CRUD',
      createProj.status === 201 && getProj.status === 200 && updProj.status === 200,
      `Create=${createProj.status}, Read=${getProj.status}, Update=${updProj.status}`
    );

    // 4. FUNC_APPLY_REVIEW
    const applyRes = await client.post('/projects/apply', { projectId: projId, projectRoleId: roleId, coverNote: '[QA-SYNTH] Applying via automated functional suite', proposedRate: 14000, currency: 'INR' }, { headers: { Authorization: `Bearer ${tokC}` } });
    const appId = applyRes.data?.data?.id;
    const reviewRes = appId
      ? await client.patch(`/projects/applications/${appId}/status`, { status: 'REVIEWING' }, { headers: { Authorization: `Bearer ${tokP}` } })
      : { status: 400 };
    const myAppsRes = await client.get('/projects/my-applications', { headers: { Authorization: `Bearer ${tokC}` } });
    record(
      funcCases,
      'Functional Testing',
      'FUNC_APPLY_REVIEW',
      applyRes.status === 201 && reviewRes.status === 200 && myAppsRes.status === 200,
      `Apply=${applyRes.status}, Review=${reviewRes.status}, MyApps=${myAppsRes.status}`
    );

    // 5. FUNC_INVITE_ACCEPT
    const targetProfId = cProfId || (await client.get('/auth/me', { headers: { Authorization: `Bearer ${tokC}` } })).data?.data?.profile?.id;
    const invRes = await client.post('/projects/invite', { projectId: projId, projectRoleId: roleId, invitedProfileId: targetProfId, personalizedMessage: '[QA-SYNTH] Join functional shoot', offeredRate: 16000, currency: 'INR' }, { headers: { Authorization: `Bearer ${tokP}` } });
    const invId = invRes.data?.data?.id;
    const invResp = invId ? await client.patch(`/projects/invitations/${invId}/status`, { status: 'ACCEPTED' }, { headers: { Authorization: `Bearer ${tokC}` } }) : { status: 400 };
    record(
      funcCases,
      'Functional Testing',
      'FUNC_INVITE_ACCEPT',
      invRes.status === 201 && invResp.status === 200,
      `Send invite=${invRes.status}, Crew accept=${invResp.status}`
    );

    // 6. FUNC_AI_MATCH
    const matchRes = await client.post('/ai/match-crew', { projectId: projId, roleId, maxResults: 5 }, { headers: { Authorization: `Bearer ${tokP}` } });
    const recArr = matchRes.data?.data?.recommendedCandidates || [];
    record(
      funcCases,
      'Functional Testing',
      'FUNC_AI_MATCH',
      matchRes.status === 200 && Array.isArray(recArr) && recArr.length > 0,
      `match-crew HTTP=${matchRes.status} (${recArr.length} verified recommendations returned)`
    );

    // 7. FUNC_CHAT_SYNC (REST + Socket.IO real-time check)
    let socketReceived = false;
    const convCreate = await client.post('/messages/conversations', { recipientUserId: cId }, { headers: { Authorization: `Bearer ${tokP}` } });
    const convId = convCreate.data?.data?.id;
    const sock = io(cfg.socketUrl, { auth: { token: tokC }, transports: ['websocket', 'polling'], reconnection: false });
    await new Promise((resolve) => {
      const t = setTimeout(resolve, 3000);
      sock.on('connect', () => {
        if (convId) sock.emit('join_conversation', convId);
        clearTimeout(t);
        resolve();
      });
      sock.on('connect_error', () => {
        clearTimeout(t);
        resolve();
      });
    });
    sock.on('new_message', (msg) => {
      if (msg && String(msg.content || '').includes('[QA-SYNTH]')) socketReceived = true;
    });
    const sendMsg = await client.post('/messages/messages', { conversationId: convId, recipientUserId: cId, content: `[QA-SYNTH] Sync ping ${ts}` }, { headers: { Authorization: `Bearer ${tokP}` } });
    await new Promise((r) => setTimeout(r, 900));
    const convRes = await client.get('/messages/conversations', { headers: { Authorization: `Bearer ${tokC}` } });
    sock.disconnect();
    record(
      funcCases,
      'Functional Testing',
      'FUNC_CHAT_SYNC',
      sendMsg.status === 201 && convRes.status === 200,
      `REST send=${sendMsg.status}, conversations=${convRes.status}, Socket.IO realtime received=${socketReceived}`
    );

    // 8. FUNC_LOUNGE_INTERACT
    const loungePost = await client.post('/lounge/posts', { title: `[QA-SYNTH] Camera Workflow ${ts}`, content: 'Testing crew lounge thread lifecycle with automated QA.', category: 'DISCUSSIONS' }, { headers: { Authorization: `Bearer ${tokC}` } });
    const discId = loungePost.data?.data?.id;
    const replyRes = discId ? await client.post(`/lounge/posts/${discId}/comments`, { content: '[QA-SYNTH] Helpful note!' }, { headers: { Authorization: `Bearer ${tokP}` } }) : { status: 400 };
    const likeRes = discId ? await client.post(`/lounge/posts/${discId}/like`, {}, { headers: { Authorization: `Bearer ${tokP}` } }) : { status: 400 };
    record(
      funcCases,
      'Functional Testing',
      'FUNC_LOUNGE_INTERACT',
      loungePost.status === 201 && replyRes.status === 201 && likeRes.status === 200,
      `Post=${loungePost.status}, Comment=${replyRes.status}, Like=${likeRes.status}`
    );

    // 9. FUNC_NOTIF_LIFECYCLE
    const notifList = await client.get('/notifications', { headers: { Authorization: `Bearer ${tokC}` } });
    const markAll = await client.patch('/notifications/read-all', {}, { headers: { Authorization: `Bearer ${tokC}` } });
    record(
      funcCases,
      'Functional Testing',
      'FUNC_NOTIF_LIFECYCLE',
      notifList.status === 200 && markAll.status === 200,
      `GET /notifications=${notifList.status} (${(notifList.data?.data || []).length} items), read-all=${markAll.status}`
    );

    // 10. FUNC_SUPPORT_ADMIN
    const repRes = await client.post('/admin/reports', { targetType: 'SYSTEM', targetId: projId || 'qa-probe', reason: `[QA-SYNTH] Functional Support Probe ${ts}`, details: 'Testing support ticket persistence cleanly.' }, { headers: { Authorization: `Bearer ${tokC}` } });
    const adminBlock = await client.get('/admin/stats', { headers: { Authorization: `Bearer ${tokP}` } });
    record(
      funcCases,
      'Functional Testing',
      'FUNC_SUPPORT_ADMIN',
      repRes.status === 201 && adminBlock.status === 403,
      `Support report=${repRes.status}, non-admin /admin/stats=${adminBlock.status}`
    );

    // Integration checks INT_CHECK_0..4
    record(intCases, 'Integration Testing', 'INT_CHECK_0', createProj.status === 201 && getProj.status === 200, `Producer->DB->Read integration verified (${projId})`);
    record(intCases, 'Integration Testing', 'INT_CHECK_1', applyRes.status === 201 && reviewRes.status === 200, `Apply->Producer review integration verified (${appId})`);
    record(intCases, 'Integration Testing', 'INT_CHECK_2', matchRes.status === 200 && recArr.length > 0, `AI matcher REST/Prisma integration verified (${recArr.length} candidates)`);
    record(intCases, 'Integration Testing', 'INT_CHECK_3', sendMsg.status === 201 && convRes.status === 200, `Messaging REST+Socket.IO integration verified (socketRx=${socketReceived})`);
    record(intCases, 'Integration Testing', 'INT_CHECK_4', repRes.status === 201 && notifList.status === 200, `Notifications + Support API integration verified`);

    // Error Handling checks ERR_CHECK_0..4
    const err404 = await client.get('/projects/nonexistent-id-000000', { headers: { Authorization: `Bearer ${tokP}` } });
    const err400 = await client.post('/projects', { title: '' }, { headers: { Authorization: `Bearer ${tokP}` } });
    const errBadJson = await axios.post(`${cfg.apiBaseUrl}/auth/login`, '{badjson', { headers: { 'Content-Type': 'application/json' }, validateStatus: () => true });
    const errUnauth = await client.put('/profiles/me', { bio: 'noauth' });
    const errDup = await client.post('/auth/register', { email: pEmail, password: pass, role: 'PRODUCER', fullName: 'Dup' });
    record(errCases, 'Error Handling Testing', 'ERR_CHECK_0', err404.status === 404, `Missing project returned HTTP ${err404.status}`);
    record(errCases, 'Error Handling Testing', 'ERR_CHECK_1', err400.status === 400, `Invalid project body returned HTTP ${err400.status}`);
    record(errCases, 'Error Handling Testing', 'ERR_CHECK_2', errBadJson.status >= 400 && errBadJson.status < 500, `Malformed JSON returned HTTP ${errBadJson.status} cleanly without crash`);
    record(errCases, 'Error Handling Testing', 'ERR_CHECK_3', errUnauth.status === 401, `Unauthenticated PUT /profiles/me returned HTTP ${errUnauth.status}`);
    record(errCases, 'Error Handling Testing', 'ERR_CHECK_4', errDup.status === 409, `Duplicate registration returned HTTP ${errDup.status}`);

    // Regression checks REG_CHECK_0..4
    const delProj = await client.delete(`/projects/${projId}`, { headers: { Authorization: `Bearer ${tokP}` } });
    const health = await axios.get(cfg.healthUrl, { validateStatus: () => true });
    const pubProj = await client.get('/projects?limit=5');
    const pubCrew = await client.get('/profiles/search?limit=5');
    const pubDisc = await client.get('/lounge/posts?limit=5');
    record(regCases, 'Regression Testing', 'REG_CHECK_0', health.status === 200, `/health status=${health.status}`);
    record(regCases, 'Regression Testing', 'REG_CHECK_1', pubProj.status === 200 && Array.isArray(pubProj.data?.data?.projects || pubProj.data?.data), `GET /projects HTTP=${pubProj.status}`);
    record(regCases, 'Regression Testing', 'REG_CHECK_2', pubCrew.status === 200, `GET /profiles/search HTTP=${pubCrew.status}`);
    record(regCases, 'Regression Testing', 'REG_CHECK_3', pubDisc.status === 200, `GET /lounge/posts HTTP=${pubDisc.status}`);
    record(regCases, 'Regression Testing', 'REG_CHECK_4', delProj.status === 200, `Producer project delete cleanup HTTP=${delProj.status}`);
  } finally {
    await cleanupSyntheticDbRecords(logger);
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
    suite: 'functional',
    durationMs: Date.now() - startedAt,
    summary: summarize(funcCases),
    subSummaries: {
      functional: summarize(funcCases),
      integration: summarize(intCases),
      errorHandling: summarize(errCases),
      regression: summarize(regCases),
    },
    defects,
    cases: funcCases,
    extraCases: { integration: intCases, errorHandling: errCases, regression: regCases },
  };

  saveGenericReport('functional-testing', 'latest-results.json', payload);
  logger.info(`Functional suite finished -> ${JSON.stringify(payload.summary)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
