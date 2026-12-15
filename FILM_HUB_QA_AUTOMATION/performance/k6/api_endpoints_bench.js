import http from 'k6/http';
import { check, sleep } from 'k6';

const API = __ENV.API_BASE_URL || 'http://localhost:5000/api/v1';
const TOKEN = __ENV.QA_TOKEN || '';
const PROJECT_ID = __ENV.QA_PROJECT_ID || '';

export const options = {
  vus: 10,
  duration: '15s',
  thresholds: {
    http_req_duration: ['p(95)<800'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

export default function () {
  const rProj = http.get(`${API}/projects?limit=10`);
  check(rProj, { 'projects 200 or 429': (r) => r.status === 200 || r.status === 429 });

  const rProf = http.get(`${API}/profiles/search?department=Camera&limit=10`);
  check(rProf, { 'profiles 200 or 429': (r) => r.status === 200 || r.status === 429 });

  const rLounge = http.get(`${API}/lounge/posts?limit=10`);
  check(rLounge, { 'lounge 200 or 429': (r) => r.status === 200 || r.status === 429 });

  if (TOKEN && PROJECT_ID) {
    const rAi = http.post(
      `${API}/ai/match-crew`,
      JSON.stringify({ projectId: PROJECT_ID, maxResults: 3 }),
      { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` } }
    );
    check(rAi, { 'ai 200 or 429': (r) => r.status === 200 || r.status === 429 });
  }

  sleep(0.35);
}
