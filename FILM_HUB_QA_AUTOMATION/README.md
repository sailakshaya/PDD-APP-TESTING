# FILM HUB – Independent QA Automation & Deployment Readiness Suite

This directory (`FILM_HUB_QA_AUTOMATION/`) is a **100% isolated testing framework** built to evaluate the **Film Hub** full-stack platform (`web/`, `backend/`, and native Android `android/` / `filmhub.apk`) **without modifying any application source code, dependencies, UI, configurations, or production database records**.

> Note on repository scope: The target GitHub repository (`https://github.com/sailakshaya/PDD-APP-TESTING`) was inspected and found empty at baseline, so the local `D:\lax pdd` workspace serves as the read-only source of truth.

---

## Directory Architecture

- `test-cases/` — 2,130 unique, documented test cases across JSON catalog & 9 formatted `.xlsx` workbooks:
  - `selenium-test-cases.xlsx` (300 cases)
  - `appium-test-cases.xlsx` (300 cases)
  - `performance-test-cases.xlsx` (300 cases)
  - `security-test-cases.xlsx` (300 cases)
  - `vulnerability-test-cases.xlsx` (300 cases)
  - `functional-test-cases.xlsx` (60 cases)
  - `ui-ux-test-cases.xlsx` (60 cases)
  - `unit-test-cases.xlsx` (60 cases)
  - `validation-test-cases.xlsx` (200 cases: Input, Form, API, Database)
  - Plus Integration (50), Cross-Browser (50), Responsive (50), Error Handling (50), and Regression (50) suites embedded in `catalog.json` & the Master Workbook.
- `selenium/` — Separated Chrome & Edge Selenium WebDriver E2E Page Objects and runner (`npm run test:selenium`).
- `appium/` — Strictly separated Appium 2 + WebdriverIO Android APK & device checks (`npm run test:appium`). If no Android emulator or USB device is connected, live device UI tests are honestly marked `BLOCKED`.
- `performance/` — `k6` load, stress, API latency, and mandatory 100-VU 60-second baseline scripts (`npm run test:performance`).
- `security/` — OWASP ASVS & OWASP Top 10 automated non-destructive API security suite (`npm run test:security`).
- `vulnerability/` — Read-only `npm audit`, secret scanning, static SAST, Android manifest/cleartext audit, Docker/Render config audit, and Firestore rules audit (`npm run test:vulnerability`).
- `functional-testing/`, `ui-ux-testing/`, `unit-testing/`, `validation-testing/` — Dedicated test runners for functional, responsive/theme/cross-browser UI, domain unit invariants & existing Jest/JUnit suites, and input/form/API/Prisma DB integrity checks.
- `evidence/` — Execution logs (`evidence/execution-logs/`), Selenium/UI screenshots (`evidence/screenshots/`), and baseline Git snapshot (`evidence/baseline_git_status.txt`).
- `final-reports/` — Generated outputs:
  - `FILM_HUB_MASTER_QA_REPORT.xlsx` (16 worksheets with native Excel charts & formula-backed Executive Summary)
  - `DEFECT_ANALYSIS_REPORT.xlsx`
  - `FILM_HUB_TEST_SUMMARY.pdf`
  - `DEPLOYMENT_READINESS_REPORT.pdf`

---

## Prerequisites & Setup

1. Ensure the Film Hub backend (`http://localhost:5000`) and Vite frontend (`http://localhost:5173`) are running in an isolated test environment (`dev.db`).
2. Install QA dependencies inside this directory only:
   ```powershell
   cd "D:\lax pdd\FILM_HUB_QA_AUTOMATION"
   npm install
   copy .env.example .env
   ```
3. Optional external tools (for full execution):
   - **k6** (`GrafanaLabs.k6`) on PATH or at `C:\Program Files\k6\k6.exe`
   - **Chrome & Edge** installed locally for Selenium & Cross-Browser checks
   - **Python 3** with `openpyxl` and `reportlab` for Excel & PDF report generation
   - **Android device / AVD + Appium** (optional; required only to unblock Appium UI tests)

---

## Execution Commands

```powershell
cd "D:\lax pdd\FILM_HUB_QA_AUTOMATION"

npm run generate:cases       # Regenerate catalog JSON & fixtures
npm run test:selenium        # Selenium WebDriver E2E tests (Chrome + Edge)
npm run test:appium          # Android APK verification & Appium UI automation
npm run test:performance     # k6 100-VU 60s baseline + endpoint benchmarks
npm run test:security        # OWASP API, IDOR, RBAC, JWT, SQLi, XSS, CORS, upload checks
npm run test:vulnerability   # npm audit + secret scan + SAST + Android/Docker/Firestore audit
npm run test:functional      # End-to-end functional + integration + error + regression checks
npm run test:uiux            # UI/UX theme, responsive breakpoints & cross-browser checks
npm run test:unit            # Standalone invariant tests + existing backend Jest & Android JUnit
npm run test:validation      # Input, Form, API contract & read-only Prisma DB integrity checks
npm run test:all             # Run all suites sequentially & clean up synthetic test data
npm run report:excel         # Build category Excel sheets, Master 16-tab workbook & Defect workbook
npm run report:pdf           # Build QA Test Summary PDF & Deployment Readiness PDF
npm run verify:qa            # Verify zero app modifications, unique test IDs & valid report files
```

- **Final Reports (`final-reports/`)**:
  - `FILM_HUB_MASTER_QA_REPORT.xlsx` (16-tab workbook with Excel formulas & charts)
  - `DEFECT_ANALYSIS_REPORT.xlsx` (Defect register & A–F root cause classification)
  - `PERFORMANCE_ANALYSIS_REPORT.xlsx` (100-VU k6 metrics & SLA thresholds)
  - `SECURITY_VULNERABILITY_REPORT.xlsx` (OWASP API matrix, npm audit & SAST findings)
  - `FILM_HUB_QA_SUMMARY.pdf`
  - `DEPLOYMENT_READINESS_REPORT.pdf`

---

## GitHub Actions CI/CD Workflows (`.github/workflows/`)

- `selenium-tests.yml` — Headless Chrome Selenium + UI/UX verification & screenshot artifacts
- `appium-tests.yml` — Java 17, Android SDK, Appium 2 & emulator/APK runner (marks UI tests `BLOCKED` if APK unavailable)
- `performance-tests.yml` — Manual `workflow_dispatch` k6 100-VU 60s baseline against non-production targets
- `security-tests.yml` — Non-destructive OWASP API security suite + optional OWASP ZAP baseline scan
- `vulnerability-tests.yml` — Read-only `npm audit`, secret scan & Semgrep static analysis
- `film-hub-qa-master.yml` — Sequential master orchestrator across all 9 categories + final artifact consolidation

### Required GitHub Repository Variables & Secrets

Configure under GitHub Repository **Settings -> Secrets and variables -> Actions**:
- **Variables (`Actions -> Variables`)**:
  - `QA_WEB_BASE_URL`: Authorized Film Hub staging web URL
  - `QA_API_BASE_URL`: Authorized Film Hub staging API URL (ending in `/api/v1`)
  - `QA_HEALTH_URL`: Authorized staging `/health` endpoint URL
  - `QA_SOCKET_URL`: Authorized staging Socket.IO URL
- **Secrets (`Actions -> Secrets`)**:
  - `ANDROID_APK_URL` *(optional)*: Signed URL/artifact link to download `filmhub.apk` in CI for emulator execution

---

## Safety & Data Hygiene Guarantees

- Every synthetic account created during testing uses the `@filmhub-qa.test` email domain, and every synthetic title uses `[QA-SYNTH]`.
- `cleanupSyntheticDbRecords()` removes all synthetic QA rows after execution without touching real Film Hub accounts, projects, or messages.
- `verify-qa-framework.js` diffs live `git status --short` against `evidence/baseline_git_status.txt` to confirm zero edits outside `FILM_HUB_QA_AUTOMATION/`.
