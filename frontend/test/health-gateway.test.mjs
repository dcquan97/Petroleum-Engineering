import assert from 'node:assert/strict'
import { test } from 'node:test'
import { probeHealth } from '../server/utils/health-gateway.ts'

test('uses a fixed upstream path and sends only the JSON accept header', async () => {
  const fetcher = async (url, options) => {
    assert.equal(url.href, 'https://cms.example.test/api/v1/health/ready')
    assert.deepEqual(options.headers, { accept: 'application/json' })
    assert.equal(options.redirect, 'error')
    assert.ok(options.signal instanceof AbortSignal)
    return Response.json({ status: 'ok', private: 'discard' })
  }

  assert.deepEqual(await probeHealth('https://cms.example.test', 'ready', { fetcher }), { status: 'ok' })
})

test('rejects missing or unsafe origins before calling fetch', async () => {
  let calls = 0
  const fetcher = async () => { calls += 1; return Response.json({ status: 'ok' }) }
  const origins = ['', 'http://cms.example.test', 'https://test-user@cms.example.test', 'https://cms.example.test/path', 'https://cms.example.test/?a=1', 'https://cms.example.test/#x']
  for (const origin of origins) {
    assert.deepEqual(await probeHealth(origin, 'live', { fetcher, allowInsecureHttp: true }), { status: 'unavailable' })
  }
  assert.equal(calls, 0)
})

test('requires explicit permission for the private Compose upstream', async () => {
  const fetcher = async () => Response.json({ status: 'ok' })
  assert.deepEqual(await probeHealth('http://backend:3000', 'live', { fetcher }), { status: 'unavailable' })
  assert.deepEqual(await probeHealth('http://backend:3000', 'live', { fetcher, allowInsecureHttp: true }), { status: 'ok' })
})

test('fails closed for upstream errors, redirects, and unexpected responses', async () => {
  const responses = [
    () => { throw new Error('upstream failure') },
    () => Response.json({ status: 'ok' }, { status: 302 }),
    () => Response.json({ status: 'ok' }, { status: 503 }),
    () => Response.json({ status: 'unexpected' }),
    () => new Response('invalid JSON'),
  ]
  for (const fetcher of responses) {
    assert.deepEqual(await probeHealth('https://cms.example.test', 'live', { fetcher }), { status: 'unavailable' })
  }
})

test('fails closed for oversized upstream health responses', async () => {
  const fetcher = async () => Response.json({ status: 'ok', padding: 'x'.repeat(5000) })
  assert.deepEqual(await probeHealth('https://cms.example.test', 'live', { fetcher }), { status: 'unavailable' })
})
