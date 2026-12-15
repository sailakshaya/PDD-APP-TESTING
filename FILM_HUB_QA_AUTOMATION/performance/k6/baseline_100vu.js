import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.HEALTH_URL || 'http://localhost:5000/health';

export const options = {
  stages: [
    { duration: '15s', target: 50 },
    { duration: '15s', target: 100 },
    { duration: '30s', target: 100 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

export default function () {
  const res = http.get(BASE);
  check(res, {
    'status is 200': (r) => r.status === 200,
    'body has status ok': (r) => r.body && r.body.includes('"ok"'),
  });
  sleep(0.1);
}
