import assert from 'node:assert/strict'
import { test } from 'node:test'
import { articlePublicationDate } from '../lib/article-date.ts'

test('formats article publication dates in English in Vietnam time', () => {
  assert.equal(articlePublicationDate('2026-12-17T02:30:00.000Z'), '17 December 2026')
  assert.equal(articlePublicationDate('2026-12-16T17:00:00.000Z'), '17 December 2026')
  assert.equal(articlePublicationDate('2026-12-16T16:59:59.999Z'), '16 December 2026')
  assert.equal(articlePublicationDate('not-a-date'), undefined)
  assert.equal(articlePublicationDate(), undefined)
})
