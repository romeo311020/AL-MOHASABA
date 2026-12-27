import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanPhone, isPhone, normalizeSearch, parseAmount } from '../src/domain/validation.ts'
import { toAppError } from '../src/domain/errors.ts'

test('amounts accept Arabic digits and reject bad input', () => {
  assert.equal(parseAmount('١٢٥٠٫٥'), 1250.5)
  assert.equal(parseAmount('1,000'), 1000)
  for (const bad of ['', '-5', '1.234', 'abc', '1e3', 'NaN']) assert.equal(parseAmount(bad), null, bad)
})
test('phones and search normalisation', () => {
  assert.ok(isPhone(cleanPhone('٠١٠ 1234-5678')))
  assert.ok(!isPhone('0101234567'))
  assert.equal(normalizeSearch('أورنج ١'), 'اورنج 1')
})
test('errors never leak raw database text', () => {
  assert.doesNotMatch(toAppError({ message: 'relation "secret_table" does not exist' }).message, /secret_table/)
  assert.ok(toAppError({ message: 'TypeError: Failed to fetch' }).network)
})
