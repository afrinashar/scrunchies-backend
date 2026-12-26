const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const app = require('../app')

let server
let baseUrl

before(async () => {
  server = app.listen(0, '127.0.0.1')
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  server.closeAllConnections()
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  })
})

test('health endpoint stays available without a database', async () => {
  const response = await fetch(`${baseUrl}/health`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok' })
})

test('readiness reports a disconnected database', async () => {
  const response = await fetch(`${baseUrl}/ready`)
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), { status: 'not_ready', database: 'disconnected' })
})

test('allows the Vite 127.0.0.1 origin preflight', async () => {
  const response = await fetch(`${baseUrl}/items`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://127.0.0.1:5173',
      'Access-Control-Request-Method': 'GET',
    },
  })
  assert.equal(response.status, 204)
  assert.equal(response.headers.get('access-control-allow-origin'), 'http://127.0.0.1:5173')
})

test('rejects an origin that is not on the allowlist', async () => {
  const response = await fetch(`${baseUrl}/health`, {
    headers: { Origin: 'https://untrusted.example' },
  })
  assert.equal(response.status, 403)
  assert.deepEqual(await response.json(), { message: 'Origin not allowed.' })
})

test('returns an explicit service-unavailable response when database-backed API is not ready', async () => {
  const response = await fetch(`${baseUrl}/items`)
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), { message: 'The database is unavailable. Please try again shortly.' })
})
