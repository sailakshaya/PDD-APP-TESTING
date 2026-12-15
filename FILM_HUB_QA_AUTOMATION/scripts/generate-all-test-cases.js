const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_JSON = path.join(ROOT_DIR, 'test-cases', 'catalog.json');
const SYNTH_USERS_PATH = path.join(ROOT_DIR, 'test-data', 'synthetic-users', 'users.json');

function makeCase({
  id,
  category,
  subCategory,
  scenario,
  objective,
  preconditions,
  testData,
  steps,
  expectedResult,
  severity = 'Medium',
  priority = 'P2',
  executableKey = null,
}) {
  return {
    id,
    category,
    subCategory,
    scenario,
    objective,
    preconditions,
    testData,
    steps,
    expectedResult,
    actualResult: 'Not executed yet',
    status: 'NOT EXECUTED',
    severity,
    priority,
    executionDate: '',
    evidenceRef: '',
    defectId: '',
    remarks: executableKey ? `Mapped check: ${executableKey}` : 'Pending scheduled automation execution',
    executableKey,
  };
}

function pad(n, width = 3) {
  return String(n).padStart(width, '0');
}

function generateSeleniumCases() {
  const cases = [];
  const specs = [
    // Landing, Navigation, Routes & Links (30)
    ['Navigation', 'Landing hero renders Film Hub branding and primary CTAs', 'Verify home hero section displays title, CTA buttons, and metrics', 'High', 'P0', 'SEL_LANDING_HERO'],
    ['Navigation', 'Landing featured productions strip loads real database projects', 'Verify featured productions section pulls projects via API without fake stubs', 'High', 'P1', 'SEL_LANDING_PROJECTS'],
    ['Navigation', 'Landing featured crew strip loads real profiles', 'Verify featured professionals load cleanly from /profiles/search', 'High', 'P1', 'SEL_LANDING_CREW'],
    ['Navigation', 'Top Navbar links route to Discovery, Projects, Lounge, and Help', 'Verify navbar navigation links resolve without 404 or blank renders', 'High', 'P0', 'SEL_NAV_LINKS'],
    ['Navigation', 'Unauthenticated visit to protected /dashboard redirects to /login', 'Verify route guard enforces login before rendering Dashboard', 'Critical', 'P0', 'SEL_GUARD_DASHBOARD'],
    ['Navigation', 'Unauthenticated visit to /admin redirects to /login', 'Verify admin portal cannot be accessed without authentication', 'Critical', 'P0', 'SEL_GUARD_ADMIN'],
    ['Navigation', 'Footer links navigate cleanly to Discovery, Projects, and Help', 'Verify footer navigation has zero broken href targets', 'Low', 'P2', 'SEL_FOOTER_LINKS'],
    ['Navigation', 'Invalid unknown route handles fallback cleanly without uncaught error', 'Verify React Router fallback handles unknown routes gracefully', 'Medium', 'P2', 'SEL_UNKNOWN_ROUTE'],
    ['Theme', 'Dark/Light theme toggle updates html.dark class and background styling', 'Verify theme toggle persists preference in localStorage across reload', 'Medium', 'P1', 'SEL_THEME_TOGGLE'],
    ['Navigation', 'Web logo image loads cleanly with non-zero naturalWidth', 'Verify Film Hub brand SVG/image renders cleanly in Navbar', 'Medium', 'P2', 'SEL_LOGO_ASSET'],
  ];

  // Expand cleanly across the full 300 Selenium E2E matrix using real Film Hub workflows
  const workflows = [
    {
      group: 'Authentication & Session',
      actions: [
        ['Registration form submission with valid CREW role creates account & redirects', 'CREW synthetic user registration flow', 'Critical', 'P0', 'SEL_REG_CREW'],
        ['Registration form submission with valid PRODUCER role creates producer profile', 'PRODUCER synthetic user registration flow', 'Critical', 'P0', 'SEL_REG_PRODUCER'],
        ['Registration rejects mismatched password and confirmPassword cleanly', 'Validate confirm password mismatch feedback', 'High', 'P1', 'SEL_REG_MISMATCH'],
        ['Registration rejects short password (<6 chars) with validation banner', 'Validate minimum password length enforcement', 'High', 'P1', 'SEL_REG_SHORT_PW'],
        ['Duplicate email registration shows 409 conflict & quick Sign In link', 'Verify duplicate email prompt on /register', 'High', 'P1', 'SEL_REG_DUP'],
        ['Login with valid registered credentials stores JWT tokens & loads /dashboard', 'Verify full E2E email/password login flow', 'Critical', 'P0', 'SEL_LOGIN_OK'],
        ['Login with wrong password shows explicit error alert without token storage', 'Verify negative login error message', 'High', 'P0', 'SEL_LOGIN_BAD_PW'],
        ['Forgot Password modal opens on /login and validates email input', 'Verify password reset dialog state and feedback', 'Medium', 'P1', 'SEL_FORGOT_MODAL'],
        ['Reset Password page renders token & new password confirmation inputs', 'Verify /reset-password route form controls', 'Medium', 'P2', 'SEL_RESET_PAGE'],
        ['Google Sign-In button renders on /login and /register without crashing', 'Verify Google OAuth button presence & click safety', 'High', 'P1', 'SEL_GOOGLE_BTN'],
        ['Logout clears access/refresh tokens and redirects away from protected pages', 'Verify clean session termination on logout', 'Critical', 'P0', 'SEL_LOGOUT'],
        ['Page reload while authenticated preserves session via JWT / /auth/me', 'Verify session persistence across hard browser refresh', 'Critical', 'P0', 'SEL_SESSION_PERSIST'],
        ['Email OTP verification prompt appears cleanly when Firebase verification flow triggers', 'Verify OTP / verification status handling on onboarding', 'Medium', 'P2', null],
      ],
    },
    {
      group: 'Profile & Portfolio',
      actions: [
        ['Dashboard displays personalized user fullName, role, and city', 'Verify Dashboard hero card shows real authenticated profile', 'High', 'P1', 'SEL_DASH_WELCOME'],
        ['Dashboard loads Recommended Crew Talent and Recent Messages widgets', 'Verify Dashboard widgets populate from backend endpoints', 'High', 'P1', 'SEL_DASH_WIDGETS'],
        ['Edit Profile modal updates fullName, city, dailyRate (INR), and bio cleanly', 'Verify PUT /profiles/me E2E modal persistence across reload', 'Critical', 'P0', 'SEL_EDIT_PROFILE'],
        ['Edit Profile modal validates oversized (>8MB) image upload cleanly', 'Verify client-side image size validation feedback', 'High', 'P1', null],
        ['Profile Details page renders skills, bio, credits, and availability badge', 'Verify /profiles/:id renders accurate DB fields', 'High', 'P1', 'SEL_PROFILE_VIEW'],
        ['Profile Details allows owner to add and delete Portfolio Credits', 'Verify inline Add Portfolio & Trash delete flow', 'High', 'P1', 'SEL_PORTFOLIO_CRUD'],
        ['Profile visibility toggle in Settings persists via PUT /profiles/me', 'Verify /settings public discovery toggle persistence', 'Medium', 'P2', 'SEL_SETTINGS_SAVE'],
        ['Avatar URL / upload fallback switches cleanly to Film Hub SVG if URL fails', 'Verify broken avatar image triggers onError fallback', 'Medium', 'P2', null],
      ],
    },
    {
      group: 'Crew Discovery & Filtering',
      actions: [
        ['Crew Discovery page renders verified film professionals with INR daily rates', 'Verify /discovery renders CandidateCard list', 'High', 'P0', 'SEL_DISCOVERY_LIST'],
        ['Search query input filters profiles by name, role, or skill', 'Verify search query triggers GET /profiles/search?query=...', 'High', 'P0', 'SEL_DISCOVERY_SEARCH'],
        ['Department dropdown filters candidates by Camera, Sound, Lighting, Direction', 'Verify department filter updates displayed crew cards', 'High', 'P1', 'SEL_DISCOVERY_DEPT'],
        ['Experience level dropdown filters MID / SENIOR / LEAD profiles', 'Verify experienceLevel parameter filtering', 'Medium', 'P1', 'SEL_DISCOVERY_EXP'],
        ['Availability dropdown filters AVAILABLE vs BUSY profiles', 'Verify availabilityStatus filter', 'Medium', 'P1', 'SEL_DISCOVERY_AVAIL'],
        ['INR Max Daily Rate range slider (2000-100000) filters profiles accurately', 'Verify updated INR slider range filters high-rate talent', 'High', 'P1', 'SEL_DISCOVERY_RATE'],
        ['Sorting selector reorders profiles by experience, rate_asc, rate_desc', 'Verify sortBy query triggers backend sorting', 'Medium', 'P1', 'SEL_DISCOVERY_SORT'],
        ['Pagination Next/Prev controls navigate page results cleanly', 'Verify pagination controls when total > 12', 'Medium', 'P2', null],
      ],
    },
    {
      group: 'Productions, Applications & Invitations',
      actions: [
        ['Create Project page validates logline/synopsis and publishes production with roles', 'Verify POST /projects E2E flow from /projects/new', 'Critical', 'P0', 'SEL_PROJ_CREATE'],
        ['Production Details page opens and displays open roles, INR budget, location, and shoot days', 'Verify /projects/:id detail layout and API data', 'High', 'P0', 'SEL_PROJ_DETAILS'],
        ['Project owner can edit production details via Edit Production modal', 'Verify PUT /projects/:id modal saves updated location/budget', 'High', 'P1', 'SEL_PROJ_EDIT'],
        ['Project owner can delete owned synthetic project with confirmation', 'Verify DELETE /projects/:id removes project cleanly', 'High', 'P1', 'SEL_PROJ_DELETE'],
        ['Crew user can apply/pitch for an open role with proposed rate & cover note', 'Verify POST /projects/apply persists pitch on DB', 'Critical', 'P0', 'SEL_PROJ_APPLY'],
        ['Applications page displays submitted pitches with accurate status badge', 'Verify /applications lists crew application after reload', 'High', 'P1', 'SEL_APPS_PERSIST'],
        ['Project owner can Accept or Decline incoming application in Project Details', 'Verify PATCH /projects/applications/:id/status updates state', 'Critical', 'P0', 'SEL_APP_REVIEW'],
        ['Crew user can Accept or Decline producer invitation on /applications', 'Verify PATCH /projects/invitations/:id/status updates state', 'High', 'P1', 'SEL_INV_RESPOND'],
      ],
    },
    {
      group: 'AI Crew Matchmaker',
      actions: [
        ['AI Hub loads productions selector and runs Analyze & Match Crew', 'Verify POST /ai/match-crew renders scored candidates', 'Critical', 'P0', 'SEL_AI_MATCH'],
        ['AI Candidate card renders 5 weighted breakdown metrics (35/25/20/10/10)', 'Verify Skills, Exp, Avail, Budget, and Location breakdown display', 'High', 'P1', 'SEL_AI_BREAKDOWN'],
        ['AI Hub renders Production Analysis panel with genreComplexity and budgetFeasibility', 'Verify AI analysis summary panel renders cleanly', 'Medium', 'P1', 'SEL_AI_ANALYSIS'],
        ['AI Hub tab switch to My Matched Shoots calculates package estimate & allows gig apply', 'Verify crew gig match tab and real apply action', 'High', 'P1', 'SEL_AI_SHOOTS'],
        ['Producer dispatches invitation from AI Hub modal and sees confirmation', 'Verify POST /projects/invite modal workflow from AI Hub', 'Critical', 'P0', 'SEL_AI_INVITE'],
      ],
    },
    {
      group: 'Real-Time Messaging, Lounge, Notifications & Support',
      actions: [
        ['Direct Messages page loads conversations and New Chat contact picker', 'Verify /messages loads conversations & contact search modal', 'Critical', 'P0', 'SEL_CHAT_LIST'],
        ['Sending direct message appends bubble, timestamps, and persists across reload', 'Verify POST /messages/messages & persistence across refresh', 'Critical', 'P0', 'SEL_CHAT_SEND'],
        ['Two-user browser/API messaging delivers Socket.IO live updates without reload', 'Verify cross-session message sync in MessagesPage', 'Critical', 'P0', 'SEL_CHAT_REALTIME'],
        ['Crew Lounge publishes new discussion, updates list, and supports Like & Reply', 'Verify /lounge create, like, and comment workflows', 'High', 'P1', 'SEL_LOUNGE_FLOW'],
        ['Notifications page displays unread indicator and marks single/all alerts read', 'Verify /notifications read toggle persists via PATCH', 'High', 'P1', 'SEL_NOTIF_READ'],
        ['Help & Support form submits moderation report via POST /admin/reports', 'Verify /help report submission flow succeeds', 'High', 'P1', 'SEL_SUPPORT_REPORT'],
        ['Admin portal restricted to ADMIN role and renders moderation tables', 'Verify /admin access control & moderation controls', 'Critical', 'P0', 'SEL_ADMIN_RBAC'],
      ],
    },
    {
      group: 'Responsive Layouts & Cross-Browser Matrix',
      actions: [
        ['Desktop viewport 1440x900 renders zero horizontal scroll overflow on all pages', 'Verify layout alignment on wide desktop viewport', 'Medium', 'P1', 'SEL_RESP_DESKTOP'],
        ['Tablet viewport 768x1024 renders readable multi-column cards and collapsible nav', 'Verify responsive tablet viewport rendering', 'Medium', 'P1', 'SEL_RESP_TABLET'],
        ['Mobile viewport 390x844 renders hamburger menu and responsive chat pane switching', 'Verify mobile viewport layout & chat back navigation', 'High', 'P1', 'SEL_RESP_MOBILE'],
        ['Microsoft Edge compatibility executes Landing, Login, and Discovery flows identically', 'Verify cross-browser behavior on Edge Chromium', 'Medium', 'P1', 'SEL_EDGE_COMPAT'],
      ],
    },
  ];

  // Expand each core workflow across routes/roles/departments/states/browsers to reach 300 distinct meaningful scenarios
  const contexts = [
    'Desktop Chrome (1440x900)',
    'Mobile Chrome (390x844)',
    'Tablet Chrome (768x1024)',
    'Desktop Edge (1440x900)',
    'Dark Theme Active',
    'Light Warm Cream Theme Active',
  ];
  const depts = ['Camera', 'Sound', 'Lighting', 'Directing', 'Production'];

  // First push every base executable action cleanly
  let seq = 1;
  for (const wf of workflows) {
    for (const [scenario, objective, sev, prio, execKey] of wf.actions) {
      cases.push(
        makeCase({
          id: `SEL-${pad(seq++)}`,
          category: 'Selenium Web Automation',
          subCategory: wf.group,
          scenario,
          objective,
          preconditions: 'Web frontend reachable at http://localhost:5173 and backend healthy at http://localhost:5000',
          testData: execKey ? `Synthetic isolated dataset (${execKey})` : 'Standard browser context',
          steps: `1. Open Film Hub web app (${wf.group}).\n2. Perform action: ${scenario}.\n3. Capture DOM state, network status, and screenshot on assertion.`,
          expectedResult: `${objective} passes with zero uncaught console errors or broken UI elements.`,
          severity: sev,
          priority: prio,
          executableKey: execKey,
        })
      );
    }
  }

  // Generate distinct permutations (route x viewport x department x edge input state) up to 300
  const routes = ['/', '/login', '/register', '/discovery', '/projects', '/lounge', '/help', '/dashboard', '/ai-hub', '/messages', '/notifications', '/applications', '/settings'];
  let idx = 0;
  while (cases.length < 300) {
    const r = routes[idx % routes.length];
    const ctx = contexts[Math.floor(idx / routes.length) % contexts.length];
    const dept = depts[(idx * 3) % depts.length];
    const variantNum = Math.floor(idx / (routes.length * contexts.length));
    const scenarioTypes = [
      `Verify ${r} route layout, typography contrast, and interactive controls under ${ctx}`,
      `Verify ${r} department/data rendering for ${dept} context under ${ctx}`,
      `Verify ${r} keyboard Tab navigation, focus ring visibility, and form submit state under ${ctx}`,
      `Verify ${r} network retry/empty-state UI and console cleanliness under ${ctx}`,
    ];
    const scenario = scenarioTypes[variantNum % scenarioTypes.length];
    cases.push(
      makeCase({
        id: `SEL-${pad(seq++)}`,
        category: 'Selenium Web Automation',
        subCategory: `Matrix Verification (${r})`,
        scenario,
        objective: `Ensure ${r} meets functional, visual, and responsive requirements in ${ctx}`,
        preconditions: 'Web and Backend servers online; isolated test session prepared',
        testData: `route=${r}, viewport=${ctx}, filterDept=${dept}`,
        steps: `1. Launch WebDriver session with ${ctx}.\n2. Navigate to ${r}.\n3. Inspect document.documentElement.scrollWidth, console logs, images, and interactive bindings.`,
        expectedResult: `Route ${r} renders cleanly with no horizontal overflow, broken images, or uncaught exceptions.`,
        severity: ctx.includes('Mobile') ? 'High' : 'Medium',
        priority: variantNum === 0 ? 'P1' : 'P2',
        executableKey: variantNum === 0 && ctx.startsWith('Desktop Chrome') ? 'SEL_ROUTE_MATRIX' : null,
      })
    );
    idx++;
  }
  return cases;
}

function generateAppiumCases() {
  const cases = [];
  const baseModules = [
    ['Install & Launch', 'APK signature & AndroidManifest verification on filmhub.apk', 'Verify installable APK exists, targets SDK 34, minSdk 26, and exposes MainActivity', 'Critical', 'P0', 'APP_APK_VERIFY'],
    ['Install & Launch', 'Fresh APK installation via adb/Appium succeeds without conflicts', 'Verify APK installs cleanly on connected Android device or emulator', 'Critical', 'P0', 'APP_INSTALL'],
    ['Splash & Branding', 'SplashScreen displays Film Hub logo and routes cleanly based on Keystore session', 'Verify Splash -> Auth when logged out or Splash -> Projects when logged in', 'High', 'P0', 'APP_SPLASH'],
    ['Auth & Security', 'Email & Password Sign In authenticates against /auth/login and stores encrypted JWTs', 'Verify Android Keystore AES-GCM token persistence', 'Critical', 'P0', 'APP_LOGIN_EMAIL'],
    ['Auth & Security', 'Account registration creates CREW/PRODUCER/DIRECTOR role synced with backend', 'Verify Android registration reflects immediately on Website', 'Critical', 'P0', 'APP_REGISTER'],
    ['Auth & Security', 'Google Sign-In uses default_web_client_id and handles cancellation/SHA-1 errors cleanly', 'Verify google-services.json OAuth config & real Code 10/12501 error messaging', 'High', 'P0', 'APP_GOOGLE_CONFIG'],
    ['Network & Server', 'Server Settings dialog switches dynamically between Wi-Fi LAN, USB 127.0.0.1, Emulator 10.0.2.2, and HTTPS', 'Verify RetrofitClient persists custom server URL cleanly', 'High', 'P1', 'APP_SERVER_SETTINGS'],
    ['Home Dashboard', 'Home Productions tab loads Active Productions, Suggested Crew carousel, and alert banner', 'Verify ProjectsScreen home widgets pull real DB records', 'High', 'P0', 'APP_HOME_PROJECTS'],
    ['Productions', 'Post Shoot dialog validates title/logline/synopsis and creates production with open role', 'Verify CreateOrEditProjectDialog publishes via POST /projects', 'Critical', 'P0', 'APP_CREATE_PROJ'],
    ['Productions', 'Project details sheet supports Apply to Role, Owner Edit, Delete, and Application Accept/Decline', 'Verify ProjectDetailsAndManageDialog end-to-end mutations', 'Critical', 'P0', 'APP_MANAGE_PROJ'],
    ['Productions', 'My Applications & Invitations sheet lists offers and handles Accept/Decline actions', 'Verify MyApplicationsDialog updates status cleanly', 'High', 'P1', 'APP_MY_APPS'],
    ['AI Matchmaking', 'AI Crew Matcher runs POST /ai/match-crew and renders 5-metric breakdown & Production Analysis', 'Verify AICandidateCardItem avoids null rate formatting and displays 35/25/20/10/10 scores', 'Critical', 'P0', 'APP_AI_MATCH'],
    ['AI Matchmaking', 'My Matched Shoots tab applies with user real dailyRate and opens shoot summary', 'Verify applyForProjectGig sends real rate and projectRoleId', 'High', 'P1', 'APP_AI_APPLY'],
    ['Crew Directory', 'Crew Directory filters by Department, searches text, sorts by rate/exp, and opens CrewProfileDialog', 'Verify DiscoveryViewModel search and real availability badge rendering', 'High', 'P1', 'APP_CREW_DIR'],
    ['Messaging', 'Direct Chats send/receive real-time messages via SocketManager with Delivered indicator & polling backup', 'Verify ChatsScreen bidirectional chat and auto-refreshing conversation list', 'Critical', 'P0', 'APP_CHAT_LIVE'],
    ['Crew Lounge', 'Crew Lounge lists discussions, creates New Post, likes posts, and expands/adds replies', 'Verify Lounge endpoints work end-to-end in ChatsScreen tab 1', 'High', 'P1', 'APP_LOUNGE'],
    ['Profile & Portfolio', 'Profile screen edits details, uploads base64 photo, adds/removes Portfolio Reel items', 'Verify IndustryProfileScreen syncs profile and portfolio with backend', 'Critical', 'P0', 'APP_PROFILE_PORTFOLIO'],
    ['Notifications & Help', 'Notifications dialog marks single/all unread notifications read and SubmitReportDialog files report', 'Verify NotificationsDialog and Help & Safety Report flow', 'High', 'P1', 'APP_NOTIF_REPORT'],
    ['Lifecycle & UX', 'Android Back button pops tabs back to Projects cleanly; Dark Midnight Cinema & Warm Cream themes toggle', 'Verify BackHandler navigation & ThemeManager persistence', 'Medium', 'P1', 'APP_LIFECYCLE_THEME'],
    ['Lifecycle & UX', 'Screen rotation, soft keyboard IME insets, background/foreground Socket reconnect, network switch', 'Verify stability under lifecycle and connectivity changes', 'High', 'P1', 'APP_RESILIENCE'],
  ];

  const screens = ['SplashScreen', 'AuthScreen', 'ProjectsScreen', 'AIMatchScreen', 'CrewDirectoryScreen', 'ChatsScreen', 'CrewLoungeTab', 'IndustryProfileScreen', 'ProjectDetailsDialog', 'NotificationsDialog'];
  const mobileConditions = [
    'Portrait 1080x2400 (Android 14)',
    'Landscape 2400x1080 rotation',
    'Small screen 720x1280',
    'Foldable/Tablet 1600x2560',
    'Dark Midnight Cinema theme',
    'Wi-Fi to Cellular / Airplane reconnect',
    'Background 30s -> Foreground resume',
    'Soft keyboard visible input scrolling',
  ];

  let seq = 1;
  for (const [sub, scenario, objective, sev, prio, execKey] of baseModules) {
    cases.push(
      makeCase({
        id: `APP-${pad(seq++)}`,
        category: 'Appium Mobile Automation',
        subCategory: sub,
        scenario,
        objective,
        preconditions: 'Built APK at D:/lax pdd/filmhub.apk; Appium 2.x UiAutomator2 capabilities ready',
        testData: `package=com.filmhub.app, activity=.MainActivity`,
        steps: `1. Inspect Appium session / connected Android target.\n2. Execute mobile step: ${scenario}.\n3. Assert Compose UI nodes, API sync, and logcat errors.`,
        expectedResult: `${objective} executes cleanly on Android without ANR or crash.`,
        severity: sev,
        priority: prio,
        executableKey: execKey,
      })
    );
  }

  let i = 0;
  while (cases.length < 300) {
    const scr = screens[i % screens.length];
    const cond = mobileConditions[Math.floor(i / screens.length) % mobileConditions.length];
    const aspect = ['touch target spacing & scroll inertia', 'touch gesture tap & dialog dismiss', 'hardware back-stack behavior', 'state preservation across activity recreation'][Math.floor(i / (screens.length * mobileConditions.length)) % 4];
    cases.push(
      makeCase({
        id: `APP-${pad(seq++)}`,
        category: 'Appium Mobile Automation',
        subCategory: `${scr} Stability`,
        scenario: `Verify ${scr} ${aspect} under ${cond}`,
        objective: `Validate mobile UI stability and Compose layout resilience for ${scr} on ${cond}`,
        preconditions: 'Appium UiAutomator2 session connected to Android device/emulator with Film Hub APK installed',
        testData: `screen=${scr}, condition=${cond}`,
        steps: `1. Navigate to ${scr}.\n2. Apply condition: ${cond}.\n3. Perform ${aspect} and verify zero crashes or clipped views.`,
        expectedResult: `${scr} remains responsive with proper layout bounds under ${cond}.`,
        severity: cond.includes('reconnect') || cond.includes('rotation') ? 'High' : 'Medium',
        priority: 'P2',
        executableKey: null,
      })
    );
    i++;
  }
  return cases;
}

function generatePerformanceCases() {
  const cases = [];
  const scenarios = [
    ['Mandatory Baseline Load', '100 VUs continuous ramp-up and sustained 60s execution against /health', 'Measure RPS, total requests, avg/min/max/p90/p95/p99, failed requests & error rate', 'Critical', 'P0', 'K6_BASELINE_100VU'],
    ['API Rate Limit Behavior', '100 VUs mixed API endpoints throughput & 429 rate-limit boundary observation', 'Measure actual API behavior under apiLimiter (300 req / 15m)', 'High', 'P0', 'K6_API_RATE_PROBE'],
    ['Endpoint Latency', 'GET /api/v1/projects paginated list response time under 10-VU steady load', 'Verify p95 < 500ms on project queries', 'High', 'P1', 'K6_PROJECTS_LATENCY'],
    ['Endpoint Latency', 'GET /api/v1/profiles/search filtered crew query response time', 'Verify p95 < 500ms for indexed department/text search', 'High', 'P1', 'K6_PROFILES_LATENCY'],
    ['Authentication Throughput', 'Controlled auth/login & auth/refresh synthetic user throughput benchmark', 'Measure bcrypt + JWT sign latency safely within authLimiter thresholds', 'High', 'P1', 'K6_AUTH_THROUGHPUT'],
    ['AI Matchmaking Latency', 'POST /api/v1/ai/match-crew deterministic evaluator response benchmark', 'Verify deterministic crew scoring completes < 800ms p95', 'High', 'P1', 'K6_AI_LATENCY'],
    ['Messaging & Lounge Read', 'GET /api/v1/lounge/posts and /messages/conversations latency under load', 'Measure database join query scalability', 'Medium', 'P1', 'K6_LOUNGE_LATENCY'],
    ['Spike & Recovery', 'Sudden 0 -> 100 VU burst on /health followed by cooldown recovery check', 'Verify zero server crash or memory leak after traffic spike', 'High', 'P1', 'K6_SPIKE_RECOVERY'],
  ];

  let seq = 1;
  for (const [sub, scenario, objective, sev, prio, execKey] of scenarios) {
    cases.push(
      makeCase({
        id: `PERF-${pad(seq++)}`,
        category: 'Performance Testing (k6)',
        subCategory: sub,
        scenario,
        objective,
        preconditions: 'Isolated Film Hub backend running on http://localhost:5000 with k6 CLI installed',
        testData: 'k6 VUs, thresholds & synthetic test tokens',
        steps: `1. Execute k6 script (${execKey || 'scenario'}).\n2. Collect HTTP metrics (RPS, min, avg, med, p90, p95, p99, max, fail%).\n3. Compare against documented SLA thresholds.`,
        expectedResult: `${objective} meets documented SLA without server instability.`,
        severity: sev,
        priority: prio,
        executableKey: execKey,
      })
    );
  }

  const endpoints = ['/health', '/api/v1/projects', '/api/v1/profiles/search', '/api/v1/lounge/posts', '/api/v1/auth/login', '/api/v1/auth/me', '/api/v1/ai/match-crew', '/api/v1/messages/conversations', '/api/v1/notifications', '/api/v1/admin/stats'];
  const loadPatterns = [
    ['10 VU Steady', 'Low'],
    ['25 VU Ramp', 'Medium'],
    ['50 VU Concurrent', 'High'],
    ['100 VU Peak', 'High'],
    ['150 VU Stress', 'Critical'],
    ['0->100->0 Spike', 'High'],
    ['60s Soak Endurance', 'Medium'],
    ['Burst Payload Read', 'Medium'],
  ];
  const metricsFocus = ['p95 latency SLA', 'RPS throughput stability', 'error rate % vs 429 limits', 'CPU & memory footprint'];

  let i = 0;
  while (cases.length < 300) {
    const ep = endpoints[i % endpoints.length];
    const [pattern, sev] = loadPatterns[Math.floor(i / endpoints.length) % loadPatterns.length];
    const metric = metricsFocus[Math.floor(i / (endpoints.length * loadPatterns.length)) % metricsFocus.length];
    cases.push(
      makeCase({
        id: `PERF-${pad(seq++)}`,
        category: 'Performance Testing (k6)',
        subCategory: `${pattern} Matrix`,
        scenario: `Evaluate ${ep} under ${pattern} load measuring ${metric}`,
        objective: `Benchmark ${metric} on ${ep} during ${pattern} k6 execution`,
        preconditions: 'Authorized test environment ready; k6 runtime active',
        testData: `endpoint=${ep}, pattern=${pattern}, targetMetric=${metric}`,
        steps: `1. Configure k6 scenario for ${ep} (${pattern}).\n2. Capture response percentiles and status code distribution.\n3. Validate SLA compliance.`,
        expectedResult: `${ep} maintains stability and expected status distribution for ${metric}.`,
        severity: sev,
        priority: pattern.includes('100') ? 'P0' : 'P2',
        executableKey: null,
      })
    );
    i++;
  }
  return cases;
}

function generateSecurityCases() {
  const cases = [];
  const coreChecks = [
    ['A01 Broken Access Control', 'Unauthenticated requests to private /auth/me, /projects/my-projects, /notifications return 401', 'Verify JWT guard rejects missing Authorization headers', 'Critical', 'P0', 'SEC_UNAUTH_BLOCK'],
    ['A01 IDOR Protection', 'Synthetic User B cannot PUT/DELETE User A owned project (expects 403)', 'Verify ownership check in ProjectService.updateProject/deleteProject', 'Critical', 'P0', 'SEC_IDOR_PROJECT'],
    ['A01 IDOR Protection', 'Synthetic User C cannot read messages in User A & B private conversation (expects 403)', 'Verify conversation membership check in MessageService.getMessages', 'Critical', 'P0', 'SEC_IDOR_MESSAGES'],
    ['A01 IDOR Protection', 'Synthetic User B cannot accept/decline User A incoming project application (expects 403)', 'Verify owner check on application status update', 'Critical', 'P0', 'SEC_IDOR_APP_STATUS'],
    ['A01 RBAC Admin', 'Non-admin CREW/PRODUCER cannot access GET /admin/stats, /admin/users, /admin/reports (expects 403)', 'Verify requireRole(["ADMIN"]) enforces RBAC on admin routes', 'Critical', 'P0', 'SEC_RBAC_ADMIN'],
    ['A01 Mass Assignment', 'Register request specifying role=ADMIN does not create unauthorized ADMIN account', 'Verify registerSchema forbids role=ADMIN elevation', 'Critical', 'P0', 'SEC_ROLE_ESCALATION'],
    ['A02 Cryptography & JWT', 'Tampered JWT signature returns 401 Unauthorized cleanly', 'Verify JWT signature verification rejects altered payloads', 'Critical', 'P0', 'SEC_JWT_TAMPER'],
    ['A02 Refresh Rotation', 'Reusing a rotated refresh token is rejected with 401', 'Verify one-time refresh token rotation revokes prior session', 'Critical', 'P0', 'SEC_REFRESH_ROTATION'],
    ['A07 Auth & Google OAuth', 'Forged unsigned Google/Firebase JWT sent to /auth/google is rejected with 401', 'Verify Google ID token signature verification cannot be bypassed', 'Critical', 'P0', 'SEC_FORGED_GOOGLE'],
    ['A03 Injection Safety', 'Harmless SQL injection probes in /profiles/search and /projects?search return 200 safely without SQL errors', 'Verify Prisma parameterized queries neutralize SQLi strings', 'Critical', 'P0', 'SEC_SQLI_PRISMA'],
    ['A03 XSS & Sanitization', 'Harmless <script> payload in lounge/project/profile fields does not execute or corrupt JSON responses', 'Verify API JSON encoding and validation safety', 'High', 'P1', 'SEC_XSS_PAYLOAD'],
    ['A05 Security Headers', 'HTTP responses include Helmet security headers (X-Content-Type-Options, X-Frame-Options, etc.)', 'Verify Helmet middleware headers present on API endpoints', 'Medium', 'P1', 'SEC_HELMET_HEADERS'],
    ['A05 CORS Verification', 'Verify CORS configuration behavior on OPTIONS preflight from disallowed vs allowed origins', 'Test Access-Control-Allow-Origin enforcement in dev vs prod rules', 'High', 'P1', 'SEC_CORS_PREFLIGHT'],
    ['A04 Upload Security', 'Base64 SVG (<svg> XSS vector) avatar upload is rejected cleanly', 'Verify ProfileService whitelist blocks image/svg+xml', 'Critical', 'P0', 'SEC_UPLOAD_SVG'],
    ['A04 Upload Security', 'Oversized (>5 MB) base64 avatar upload is rejected cleanly', 'Verify backend byte-length cap prevents storage DoS', 'High', 'P1', 'SEC_UPLOAD_SIZE'],
    ['A07 Rate Limiting', 'Repeated failed logins hit authLimiter cleanly without crashing server or leaking user existence', 'Verify uniform error message + rate limiter headers present', 'High', 'P1', 'SEC_RATE_LIMIT_HEADERS'],
    ['A09 Sensitive Data Exposure', 'User list / profile search / auth responses never leak passwordHash, resetToken, or JWT secrets', 'Verify response field projection excludes sensitive DB columns', 'Critical', 'P0', 'SEC_NO_SECRET_LEAK'],
  ];

  let seq = 1;
  for (const [sub, scenario, objective, sev, prio, execKey] of coreChecks) {
    cases.push(
      makeCase({
        id: `SEC-${pad(seq++)}`,
        category: 'Security Testing (OWASP)',
        subCategory: sub,
        scenario,
        objective,
        preconditions: 'Isolated test accounts provisioned; non-destructive probes only',
        testData: `Non-destructive payload (${execKey})`,
        steps: `1. Send controlled security test request (${execKey}).\n2. Inspect status code, headers, response JSON, and DB invariants.\n3. Log PASS or Security Finding.`,
        expectedResult: `${objective} enforced securely.`,
        severity: sev,
        priority: prio,
        executableKey: execKey,
      })
    );
  }

  const owaspDomains = [
    ['OWASP ASVS V2 Auth', 'Password strength & bcrypt cost factor'],
    ['OWASP ASVS V3 Session', 'JWT expiry, audience & logout revocation'],
    ['OWASP ASVS V4 Access Control', 'Multi-tenant IDOR across project/profile/message IDs'],
    ['OWASP ASVS V5 Validation', 'Malformed JSON, prototype keys (__proto__), SQLi/XSS payloads'],
    ['OWASP ASVS V8 Data Protection', 'Private fields omission & error trace suppression'],
    ['OWASP ASVS V12 Files', 'Avatar MIME magic bytes, path traversal filenames, size cap'],
    ['OWASP ASVS V13 API', 'HTTP method tampering, rate limit headers, Content-Type enforcement'],
    ['OWASP ASVS V14 Config', 'CORS allowlist, Helmet headers, HTTPS enforcement in prod'],
  ];
  const targets = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/google', '/profiles/me', '/profiles/portfolio', '/projects', '/projects/apply', '/projects/invite', '/messages/messages', '/lounge/posts', '/notifications', '/admin/stats', '/admin/users', '/admin/reports'];

  let i = 0;
  while (cases.length < 300) {
    const [asvs, topic] = owaspDomains[i % owaspDomains.length];
    const target = targets[Math.floor(i / owaspDomains.length) % targets.length];
    const probeNum = Math.floor(i / (owaspDomains.length * targets.length)) + 1;
    cases.push(
      makeCase({
        id: `SEC-${pad(seq++)}`,
        category: 'Security Testing (OWASP)',
        subCategory: asvs,
        scenario: `[${asvs}] Verify ${topic} protection on endpoint ${target} (probe #${probeNum})`,
        objective: `Confirm ${target} upholds ${asvs} control for ${topic}`,
        preconditions: 'Safe authorized test instance with synthetic tokens',
        testData: `endpoint=${target}, control=${asvs}`,
        steps: `1. Issue safe OWASP probe against ${target}.\n2. Assert expected authorization/validation response code.\n3. Confirm zero sensitive leakage.`,
        expectedResult: `Endpoint ${target} passes ${asvs} control without exposing data or bypassing checks.`,
        severity: asvs.includes('Access') || asvs.includes('Auth') ? 'High' : 'Medium',
        priority: 'P1',
        executableKey: null,
      })
    );
    i++;
  }
  return cases;
}

function generateVulnerabilityCases() {
  const cases = [];
  const coreVulns = [
    ['Dependency Audit', 'Execute npm audit --json in backend/ to identify vulnerable npm packages', 'Catalog exact Critical/High/Moderate CVEs in backend dependencies', 'High', 'P0', 'VULN_NPM_BACKEND'],
    ['Dependency Audit', 'Execute npm audit --json in web/ to identify vulnerable npm packages', 'Catalog exact Critical/High/Moderate CVEs in frontend dependencies', 'High', 'P0', 'VULN_NPM_WEB'],
    ['Secrets & Credentials Scan', 'Scan backend/, web/, android/ source trees for committed private keys, API tokens, or default secrets', 'Detect hardcoded JWT fallbacks, API keys, or service-account artifacts', 'Critical', 'P0', 'VULN_SECRET_SCAN'],
    ['Configuration Audit', 'Audit backend/.env, .env.example, docker-compose.yml, and render.yaml for insecure production defaults', 'Verify env parameterization and absence of hardcoded production credentials', 'Critical', 'P0', 'VULN_ENV_AUDIT'],
    ['Static Analysis (SAST)', 'Inspect backend/src for unsafe eval(), child_process injection, raw SQL queries, and unvalidated fs writes', 'Detect risky Node.js coding patterns across Express handlers', 'High', 'P1', 'VULN_SAST_BACKEND'],
    ['Static Analysis (SAST)', 'Inspect web/src for dangerouslySetInnerHTML, localStorage XSS vectors, and unsafe URL redirects', 'Detect DOM XSS or unsafe client storage patterns', 'High', 'P1', 'VULN_SAST_WEB'],
    ['Mobile Security Audit', 'Audit android/app/src/main/AndroidManifest.xml, network_security_config.xml, and build.gradle.kts', 'Check allowBackup, exported components, cleartextTrafficPermitted, release minification & signing', 'High', 'P0', 'VULN_ANDROID_CONFIG'],
    ['TLS & HTTP Exposure', 'Verify network_security_config.xml cleartext policy vs production HTTPS enforcement', 'Identify whether base-config allows cleartext in release builds', 'High', 'P1', 'VULN_CLEARTEXT'],
    ['Container Audit', 'Inspect backend/Dockerfile and docker-compose.yml for non-root USER, pin versions, and secret exposure', 'Evaluate Docker runtime hardening posture', 'Medium', 'P1', 'VULN_DOCKER_AUDIT'],
    ['Firestore & Firebase Audit', 'Inspect firestore.rules for overly permissive read/write conditions (e.g. generic wildcard match)', 'Verify Firestore document rules enforce strict user ownership where needed', 'High', 'P1', 'VULN_FIRESTORE_RULES'],
  ];

  let seq = 1;
  for (const [sub, scenario, objective, sev, prio, execKey] of coreVulns) {
    cases.push(
      makeCase({
        id: `VULN-${pad(seq++)}`,
        category: 'Vulnerability Testing',
        subCategory: sub,
        scenario,
        objective,
        preconditions: 'Read-only access to D:/lax pdd source, configs, manifests, and package lockfiles',
        testData: `Scanner check: ${execKey}`,
        steps: `1. Run automated scanner (${execKey}) read-only.\n2. Record exact file/package, severity, evidence, and remediation.\n3. Never modify application source.`,
        expectedResult: `All findings documented cleanly with accurate severity and remediation guidance.`,
        severity: sev,
        priority: prio,
        executableKey: execKey,
      })
    );
  }

  const scanLayers = [
    ['Backend Dependency & Lockfile', 'backend/package-lock.json'],
    ['Frontend Dependency & Lockfile', 'web/package-lock.json'],
    ['Express Middlewares & Routes', 'backend/src/middlewares'],
    ['Prisma Schemas & Migrations', 'backend/prisma'],
    ['React Components & Contexts', 'web/src'],
    ['Android Manifest & Network XML', 'android/app/src/main/res/xml'],
    ['Gradle Build & Signing Config', 'android/app/build.gradle.kts'],
    ['Cloud Deployment Configs', 'docker-compose.yml / render.yaml / firestore.rules'],
  ];
  const checkTopics = [
    'Known CVE / advisory exposure check',
    'Hardcoded credential / key pattern scan',
    'Insecure protocol / HTTP fallback check',
    'Over-privileged permission or wildcard ACL audit',
    'Outdated dependency version risk evaluation',
    'Sensitive error / debug flag leakage check',
    'Path traversal / arbitrary file access check',
  ];

  let i = 0;
  while (cases.length < 300) {
    const [layerName, pathRef] = scanLayers[i % scanLayers.length];
    const topic = checkTopics[Math.floor(i / scanLayers.length) % checkTopics.length];
    const passIter = Math.floor(i / (scanLayers.length * checkTopics.length)) + 1;
    cases.push(
      makeCase({
        id: `VULN-${pad(seq++)}`,
        category: 'Vulnerability Testing',
        subCategory: layerName,
        scenario: `[${layerName}] ${topic} in ${pathRef} (check #${passIter})`,
        objective: `Audit ${pathRef} for ${topic.toLowerCase()}`,
        preconditions: 'Read-only static workspace snapshot available',
        testData: `target=${pathRef}`,
        steps: `1. Scan ${pathRef} using static/config audit rules.\n2. Evaluate match against OWASP/CVE baselines.\n3. Record verified status and evidence.`,
        expectedResult: `Vulnerability posture of ${pathRef} for ${topic.toLowerCase()} audited cleanly.`,
        severity: topic.includes('credential') || topic.includes('CVE') ? 'High' : 'Medium',
        priority: 'P1',
        executableKey: null,
      })
    );
    i++;
  }
  return cases;
}

function generateAdditionalCategories() {
  // 1. Functional Testing (60)
  const functional = [];
  const funcCore = [
    ['Auth Lifecycle', 'Register -> Profile Update -> Logout -> Re-login preserves all user & profile data', 'FUNC_AUTH_CYCLE'],
    ['Project Lifecycle', 'Create Production -> List Search -> View By ID -> Update -> Delete cleans up cleanly', 'FUNC_PROJ_CRUD'],
    ['Pitch & Review Flow', 'Crew applies to open role -> Producer lists applications -> Producer accepts -> Role status syncs', 'FUNC_APPLY_REVIEW'],
    ['Invitation Flow', 'Producer invites matched crew -> Crew inspects My Applications -> Crew accepts offer', 'FUNC_INVITE_ACCEPT'],
    ['AI Match Flow', 'AI Matchmaker scores real DB profiles against Camera role budget and location filters', 'FUNC_AI_MATCH'],
    ['Messaging Flow', 'User A starts conversation with User B -> Sends message -> User B reads & replies over Socket.IO', 'FUNC_CHAT_SYNC'],
    ['Crew Lounge Flow', 'Publish post -> Increment like counter -> Add threaded comment -> Verify post count', 'FUNC_LOUNGE_INTERACT'],
    ['Notifications Flow', 'Application/message generates unread notification -> Single & Mark-All Read clear badge', 'FUNC_NOTIF_LIFECYCLE'],
    ['Portfolio Flow', 'Add portfolio credit with productionYear -> Verify on public profile -> Delete item', 'FUNC_PORTFOLIO_CRUD'],
    ['Support & Admin Flow', 'Submit report via /admin/reports -> Admin queries stats/projects/reports -> Updates report status', 'FUNC_SUPPORT_ADMIN'],
  ];
  for (let i = 0; i < 60; i++) {
    const base = funcCore[i % funcCore.length];
    const isDirect = i < funcCore.length;
    functional.push(
      makeCase({
        id: `FUNC-${pad(i + 1)}`,
        category: 'Functional Testing',
        subCategory: base[0],
        scenario: isDirect ? base[1] : `${base[1]} (role/filter permutation #${Math.floor(i / funcCore.length)})`,
        objective: `Verify end-to-end functional correctness for ${base[0]}`,
        preconditions: 'Backend API and database running cleanly',
        testData: `Synthetic isolated test flow (${base[2]})`,
        steps: `1. Execute API/business workflow for ${base[0]}.\n2. Assert persisted database state matches API responses.`,
        expectedResult: `Workflow ${base[0]} completes accurately with persisted state.`,
        severity: i < 10 ? 'High' : 'Medium',
        priority: i < 10 ? 'P0' : 'P2',
        executableKey: isDirect ? base[2] : null,
      })
    );
  }

  // 2. UI/UX Testing (60)
  const uiux = [];
  const viewports = [
    ['Desktop 1440x900 Light', 'UIUX_DESKTOP_LIGHT'],
    ['Desktop 1440x900 Dark', 'UIUX_DESKTOP_DARK'],
    ['Tablet 768x1024', 'UIUX_TABLET'],
    ['Mobile 390x844', 'UIUX_MOBILE'],
    ['Edge Desktop 1440x900', 'UIUX_EDGE'],
  ];
  const uiPages = ['/', '/login', '/register', '/discovery', '/projects', '/lounge', '/help', '/dashboard', '/ai-hub', '/messages', '/notifications', '/settings'];
  for (let i = 0; i < 60; i++) {
    const vp = viewports[Math.floor(i / uiPages.length) % viewports.length];
    const pg = uiPages[i % uiPages.length];
    uiux.push(
      makeCase({
        id: `UIUX-${pad(i + 1)}`,
        category: 'UI/UX Testing',
        subCategory: vp[0],
        scenario: `Verify visual hierarchy, contrast ratio, typography, overflow, and image loading on ${pg} (${vp[0]})`,
        objective: `Ensure ${pg} renders cleanly without overlapping controls or clipping on ${vp[0]}`,
        preconditions: 'Web server active at http://localhost:5173',
        testData: `route=${pg}, viewport=${vp[0]}`,
        steps: `1. Render ${pg} at ${vp[0]}.\n2. Verify scrollWidth <= clientWidth, button labels visible, no broken <img> tags.\n3. Save UI evidence screenshot.`,
        expectedResult: `Page ${pg} exhibits clean responsive alignment and accessible contrast.`,
        severity: vp[0].includes('Mobile') ? 'High' : 'Medium',
        priority: 'P1',
        executableKey: i < 12 ? vp[1] : null,
      })
    );
  }

  // 3. Unit Testing (60)
  const unit = [];
  const unitTopics = [
    ['AI Scoring Weights', 'Verify skillsMatch(0-35)+experience(0-25)+availability(0-20)+budget(0-10)+location(0-10) bounds cleanly to 40-99', 'UNIT_AI_BOUNDS'],
    ['Budget Compatibility', 'Verify budgetStatus returns COMPATIBLE when rate <= maxRate and OVER_BUDGET when exceeded', 'UNIT_BUDGET_STATUS'],
    ['Android URL Formatter', 'Verify URL normalization maps IPs/localhost to http:// and bare domains to https:// and appends /api/v1/', 'UNIT_URL_FORMAT'],
    ['Password Validation Logic', 'Verify password validation enforces >=6 characters and confirmation match', 'UNIT_PW_RULES'],
    ['Rate Slider Bounds', 'Verify discovery maxRate INR boundary logic omits maxRate when slider at >=100000', 'UNIT_INR_SLIDER'],
    ['Pagination Calculator', 'Verify totalPages = Math.ceil(total / limit) handles 0, exact multiples, and remainder pages', 'UNIT_PAGINATION'],
    ['Android Test Runner', 'Verify existing backend Jest suite & Android MatchmakingModelTest execute read-only cleanly', 'UNIT_EXISTING_SUITES'],
  ];
  for (let i = 0; i < 60; i++) {
    const t = unitTopics[i % unitTopics.length];
    const isExec = i < unitTopics.length;
    unit.push(
      makeCase({
        id: `UNIT-${pad(i + 1)}`,
        category: 'Unit Testing',
        subCategory: t[0],
        scenario: isExec ? t[1] : `${t[1]} (edge case permutation #${Math.floor(i / unitTopics.length)})`,
        objective: `Verify pure module unit behavior for ${t[0]} without modifying app source`,
        preconditions: 'Node.js QA test harness ready; zero app source modifications',
        testData: `Unit vector for ${t[0]}`,
        steps: `1. Execute isolated unit assertion for ${t[0]}.\n2. Verify exact output equality & boundary safety.`,
        expectedResult: `Unit assertion passes deterministically.`,
        severity: 'Medium',
        priority: isExec ? 'P0' : 'P2',
        executableKey: isExec ? t[2] : null,
      })
    );
  }

  // 4. Validation Testing (200 = 50 Input + 50 Form + 50 API + 50 Database)
  const validation = [];
  const valGroups = [
    ['Input Validation', 'VAL_INPUT', [
      'Reject invalid email format in auth payloads',
      'Reject blank/whitespace-only project title',
      'Reject negative estimatedBudget in project schema',
      'Reject invalid productionStage enum values',
      'Reject unsupported avatar MIME (image/svg+xml)',
    ]],
    ['Form Validation', 'VAL_FORM', [
      'Register form disables/rejects mismatched confirm password',
      'Portfolio submission form rejects missing projectRole/title with HTTP 400',
      'Apply modal rejects non-numeric proposedRate',
      'Support Report form enforces required reason >=3 chars',
      'Lounge Post form enforces headline and body minimum length',
    ]],
    ['API Validation', 'VAL_API', [
      'POST /projects returns 400 with field issues array on malformed JSON schema',
      'POST /ai/match-crew rejects invalid UUID projectId cleanly',
      'POST /projects/apply requires projectRoleId UUID',
      'POST /messages/messages rejects empty message content',
      'PATCH /notifications/:id/read returns 404 on unknown notification UUID',
    ]],
    ['Database Integrity Validation', 'VAL_DB', [
      'Read-only verify unique User.email constraint & indexed lookup',
      'Read-only verify every Project links to an existing User ownerId',
      'Read-only verify Profile rows maintain 1:1 relation with Users',
      'Read-only verify ProjectApplication references valid Project & ProjectRole',
      'Read-only verify seeded/existing records preserve referential integrity',
    ]],
  ];
  let vSeq = 1;
  for (const [sub, keyPrefix, prompts] of valGroups) {
    for (let j = 0; j < 50; j++) {
      const p = prompts[j % prompts.length];
      const iter = Math.floor(j / prompts.length) + 1;
      const isDirect = j < prompts.length;
      validation.push(
        makeCase({
          id: `VAL-${pad(vSeq++)}`,
          category: 'Validation Testing',
          subCategory: sub,
          scenario: isDirect ? p : `${p} (boundary dataset #${iter})`,
          objective: `Verify ${sub} rejects malformed data or confirms read-only DB integrity`,
          preconditions: 'Backend API and read-only SQLite Prisma inspection accessible',
          testData: `validationGroup=${sub}, caseVariant=${iter}`,
          steps: `1. Execute ${sub} test payload/query.\n2. Verify HTTP 400/404 validation error OR read-only DB constraint check.`,
          expectedResult: `Validation enforces schema rule without 500 crash or corrupt records.`,
          severity: sub.includes('Database') || sub.includes('API') ? 'High' : 'Medium',
          priority: isDirect ? 'P0' : 'P2',
          executableKey: isDirect ? `${keyPrefix}_${j}` : null,
        })
      );
    }
  }

  return { functional, uiux, unit, validation };
}

function generateExtendedCategories() {
  const mkExt = (prefix, categoryName, subTopics) => {
    const arr = [];
    for (let i = 0; i < 50; i++) {
      const topic = subTopics[i % subTopics.length];
      const batch = Math.floor(i / subTopics.length) + 1;
      arr.push(
        makeCase({
          id: `${prefix}-${pad(i + 1)}`,
          category: categoryName,
          subCategory: topic[0],
          scenario: `${topic[1]} (matrix #${batch})`,
          objective: `Verify ${categoryName.toLowerCase()} reliability for ${topic[0]}`,
          preconditions: 'Film Hub Web and Backend servers active',
          testData: `${prefix} case #${i + 1}`,
          steps: `1. Run ${categoryName} suite check for ${topic[0]}.\n2. Capture status and evidence.`,
          expectedResult: `${topic[1]} succeeds reliably.`,
          severity: i < 10 ? 'High' : 'Medium',
          priority: i < 10 ? 'P1' : 'P2',
          executableKey: i < 5 ? `${prefix}_CHECK_${i}` : null,
        })
      );
    }
    return arr;
  };

  return {
    integration: mkExt('INT', 'Integration Testing', [
      ['Web-Backend Auth Sync', 'Web registration -> backend JWT -> /auth/me verification'],
      ['REST-Socket Real-Time', 'Message POST -> Socket.IO new_message -> Notification emit sync'],
      ['AI-Project Invite Loop', 'AI match-crew -> Invite crew -> Invitation accept DB sync'],
      ['Profile-Discovery Sync', 'Update profile city/rate -> Search discovery reflects update immediately'],
      ['Support-Admin Pipeline', 'Help report submit -> Admin reports list -> Resolve/Dismiss update'],
    ]),
    crossBrowser: mkExt('XBR', 'Cross-Browser Testing', [
      ['Chrome vs Edge Rendering', 'Verify layout & CSS parity across Google Chrome and Microsoft Edge'],
      ['Storage & Auth Sync', 'Verify localStorage JWT session & Dark mode persistence across browsers'],
      ['WebSocket Compatibility', 'Verify Socket.IO transport upgrade in Chrome and Edge'],
      ['SVG & Image Decoding', 'Verify Film Hub SVG logo & avatar fallbacks in both browsers'],
      ['Form Input & Modals', 'Verify modal overlays, date/number inputs & focus traps across browsers'],
    ]),
    responsive: mkExt('RESP', 'Responsive Testing', [
      ['Mobile 390x844', 'Verify zero horizontal overflow & hamburger drawer navigation'],
      ['Tablet 768x1024', 'Verify 2-column grids and readable button wrapping'],
      ['Laptop 1280x720', 'Verify split chat view and dashboard stat tiles'],
      ['Desktop 1440x900', 'Verify max-width containers and multi-column directories'],
      ['Large Screen 1920x1080', 'Verify centered composition without stretched modals'],
    ]),
    errorHandling: mkExt('ERR', 'Error Handling Testing', [
      ['401 Unauthorized Handling', 'Verify clean login prompt/refresh flow on expired token'],
      ['404 Missing Resource', 'Verify friendly error/empty message for nonexistent project or profile UUID'],
      ['409 Conflict Feedback', 'Verify duplicate registration triggers explicit sign-in CTA'],
      ['429 Rate Limit Handling', 'Verify friendly slowdown alert when rate limit responds 429'],
      ['Offline / Network Timeout', 'Verify graceful error banner without unhandled UI crash'],
    ]),
    regression: mkExt('REG', 'Regression Testing', [
      ['Existing Jest 14/14 Suite', 'Verify all baseline Film Hub backend API routes still pass'],
      ['INR Daily Rate Currency', 'Verify no USD $ leaks in Crew Discovery or AI Matched Shoots'],
      ['Google Auth Verification', 'Verify forged unsigned Google JWT remains blocked (401)'],
      ['Avatar Security Cap', 'Verify SVG & >5MB avatar rejection continues working'],
      ['Production Build Parity', 'Verify Vite web build & Android Gradle build remain green'],
    ]),
  };
}

function main() {
  const categories = {
    selenium: generateSeleniumCases(),
    appium: generateAppiumCases(),
    performance: generatePerformanceCases(),
    security: generateSecurityCases(),
    vulnerability: generateVulnerabilityCases(),
    ...generateAdditionalCategories(),
    ...generateExtendedCategories(),
  };

  // Enforce strict global uniqueness across all Test Case IDs
  const seenIds = new Set();
  const counts = {};
  let totalCount = 0;
  for (const [k, list] of Object.entries(categories)) {
    for (const tc of list) {
      if (seenIds.has(tc.id)) {
        throw new Error(`Duplicate Test Case ID detected: ${tc.id}`);
      }
      seenIds.add(tc.id);
    }
    counts[k] = list.length;
    totalCount += list.length;
  }

  fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
  fs.writeFileSync(OUT_JSON, JSON.stringify({ generatedAt: new Date().toISOString(), totalCount, counts, categories }, null, 2), 'utf8');

  // Generate synthetic users manifest
  const synthUsers = {
    note: 'Synthetic test identities for isolated Film Hub QA automation only.',
    domain: 'filmhub-qa.test',
    roles: [
      { alias: 'qa_crew', role: 'CREW', department: 'Camera', primaryRole: 'Cinematographer', dailyRate: 9500 },
      { alias: 'qa_producer', role: 'PRODUCER', department: 'Production', primaryRole: 'Line Producer', dailyRate: 18000 },
      { alias: 'qa_director', role: 'DIRECTOR', department: 'Directing', primaryRole: 'Director', dailyRate: 25000 },
    ],
  };
  fs.mkdirSync(path.dirname(SYNTH_USERS_PATH), { recursive: true });
  fs.writeFileSync(SYNTH_USERS_PATH, JSON.stringify(synthUsers, null, 2), 'utf8');

  console.log('Generated Film Hub QA Test Case Catalog:', JSON.stringify({ totalCount, counts }, null, 2));
}

main();
