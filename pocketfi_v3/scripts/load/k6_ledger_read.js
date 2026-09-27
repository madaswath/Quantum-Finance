import http from 'k6/http'
import { check, sleep } from 'k6'

const baseUrl = __ENV.POCKETFI_API_URL || 'http://localhost:8000/api/v1'
const cookie = __ENV.POCKETFI_SESSION_COOKIE || ''

export const options = {
  vus: 10,
  duration: '2m',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<800'],
  },
}

export default function () {
  if (!cookie) {
    throw new Error('Set POCKETFI_SESSION_COOKIE for authenticated load test')
  }
  const res = http.get(`${baseUrl}/ledger/transactions?limit=20`, {
    headers: { Cookie: cookie },
  })
  check(res, {
    'status 200': (r) => r.status === 200,
  })
  sleep(0.5)
}
