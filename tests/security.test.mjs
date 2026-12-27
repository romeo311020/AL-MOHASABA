/**
 * Integration + security tests against a real Supabase API (Auth + PostgREST).
 * WARNING: writes test records. Run ONLY against a disposable test project, never production.
 *
 *   TEST_SUPABASE_URL=... TEST_ANON_KEY=... TEST_OWNER_EMAIL=... TEST_OWNER_PASSWORD=...
 *   TEST_INTRUDER_EMAIL=... TEST_INTRUDER_PASSWORD=... npm run test:security
 */
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const env = (k) => { const v = process.env[k]; if (!v) throw new Error(`Missing env ${k}`); return v }
const url = env('TEST_SUPABASE_URL'), key = env('TEST_ANON_KEY')
const make = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const anon = make(), owner = make(), intruder = make()

const TABLES = ['app_owner', 'customers', 'invoices', 'payments', 'activity_logs']
const VIEWS = ['invoice_balances', 'customer_balances', 'payment_details', 'activity_details',
  'dashboard_summary', 'category_summary', 'monthly_collections']

let invoiceId, customerId
const summary = async () => (await owner.from('dashboard_summary').select('*').single()).data
const invoice = async (id) => (await owner.from('invoice_balances').select('*').eq('id', id).single()).data
const rpcError = async (client, fn, args) => (await client.rpc(fn, args)).error?.message ?? null

const newEntry = (over = {}) => ({
  p_request_id: randomUUID(), p_name: `اختبار ${randomUUID().slice(0, 6)}`, p_phone: '01012345678',
  p_category: 'ضريبي 1', p_total: 1000, p_date: '2026-01-15', p_notes: '', p_paid: 0, p_method: '', ...over,
})

before(async () => {
  for (const [c, who] of [[owner, 'OWNER'], [intruder, 'INTRUDER']]) {
    const { error } = await c.auth.signInWithPassword({ email: env(`TEST_${who}_EMAIL`), password: env(`TEST_${who}_PASSWORD`) })
    assert.equal(error, null, `${who} sign-in failed: ${error?.message}`)
  }
})

test('public sign-up is disabled', async () => {
  const { data, error } = await anon.auth.signUp({ email: `x-${randomUUID()}@example.com`, password: 'Aa1!aaaaaaaaaaa' })
  assert.ok(error, 'sign-up must be rejected')
  assert.equal(data.session, null)
})

test('wrong password is rejected', async () => {
  const { error } = await make().auth.signInWithPassword({ email: env('TEST_OWNER_EMAIL'), password: 'nope-nope-nope' })
  assert.ok(error)
})

test('allowlist: owner yes, other account no', async () => {
  assert.equal((await owner.rpc('is_owner')).data, true)
  assert.equal((await intruder.rpc('is_owner')).data, false)
})

test('owner creates customer + invoice + first payment; data is read back', async () => {
  const before = await summary()
  const { data, error } = await owner.rpc('create_customer_with_invoice', newEntry({ p_paid: 250 }))
  assert.equal(error, null, error?.message)
  invoiceId = data
  const inv = await invoice(invoiceId)
  customerId = inv.customer_id
  assert.equal(inv.paid_amount, 250)
  assert.equal(inv.remaining_amount, 750)
  assert.equal(inv.status, 'partial')
  const after = await summary()
  assert.equal(after.total_amount - before.total_amount, 1000)
  assert.equal(after.remaining_amount - before.remaining_amount, 750)
})

test('anonymous: every table, view and function is refused', async () => {
  for (const t of [...TABLES, ...VIEWS]) {
    const { data, error } = await anon.from(t).select('*').limit(1)
    assert.ok(error, `anon could query ${t}: ${JSON.stringify(data)}`)
  }
  assert.ok(await rpcError(anon, 'add_payment', { p_request_id: randomUUID(), p_invoice_id: invoiceId, p_amount: 1 }))
  assert.ok(await rpcError(anon, 'system_status', {}))
  assert.ok(await rpcError(anon, 'is_owner', {}))
})

test('signed-in non-owner: sees zero rows everywhere', async () => {
  for (const t of [...TABLES, ...VIEWS]) {
    const { data, error } = await intruder.from(t).select('*')
    assert.equal(error, null, `${t}: ${error?.message}`)
    if (t === 'dashboard_summary') assert.equal(data[0].total_amount, 0)
    else if (t === 'category_summary') assert.ok(data.every((r) => r.total_amount === 0 && r.customer_count === 0))
    else assert.equal(data.length, 0, `intruder read ${t}`)
  }
})

test('signed-in non-owner: every write function is refused', async () => {
  const stamp = new Date().toISOString()
  const calls = [
    ['create_customer_with_invoice', newEntry()],
    ['create_invoice', { p_request_id: randomUUID(), p_customer_id: customerId, p_total: 5, p_date: '2026-01-01' }],
    ['add_payment', { p_request_id: randomUUID(), p_invoice_id: invoiceId, p_amount: 1 }],
    ['update_customer', { p_id: customerId, p_name: 'x', p_phone: '01012345678', p_category: 'أورنج', p_expected_updated_at: stamp }],
    ['update_invoice', { p_id: invoiceId, p_total: 1, p_date: '2026-01-01', p_notes: '', p_expected_updated_at: stamp }],
    ['set_customer_archived', { p_id: customerId, p_archived: true }],
    ['set_invoice_archived', { p_id: invoiceId, p_archived: true }],
    ['system_status', {}],
  ]
  for (const [fn, args] of calls) assert.match((await rpcError(intruder, fn, args)) ?? '', /NOT_AUTHORIZED/, fn)
})

test('direct REST writes are refused for everyone, including the owner', async () => {
  for (const [who, c] of [['anon', anon], ['intruder', intruder], ['owner', owner]]) {
    assert.ok((await c.from('payments').insert({ invoice_id: invoiceId, amount: 1, request_id: randomUUID() })).error, `${who} insert payment`)
    assert.ok((await c.from('customers').update({ name: 'hacked' }).eq('id', customerId)).error, `${who} update customer`)
    assert.ok((await c.from('invoices').delete().eq('id', invoiceId)).error, `${who} delete invoice`)
    assert.ok((await c.from('activity_logs').delete().gt('id', 0)).error, `${who} delete log`)
    assert.ok((await c.from('app_owner').upsert({ singleton: true, user_id: randomUUID() })).error, `${who} take ownership`)
  }
  assert.ok(await rpcError(owner, 'assert_owner', {}), 'internal helpers are not exposed')
})

test('overpayment, negative, zero, fractional-piaster and NaN amounts are rejected', async () => {
  const pay = (amount) => rpcError(owner, 'add_payment', { p_request_id: randomUUID(), p_invoice_id: invoiceId, p_amount: amount })
  assert.match(await pay(750.01), /PAYMENT_EXCEEDS_REMAINING/)
  for (const bad of [-5, 0, 0.001, 'NaN']) assert.match(await pay(bad), /INVALID_AMOUNT/, String(bad))
  assert.equal((await invoice(invoiceId)).paid_amount, 250)
})

test('bad input rolls the whole transaction back', async () => {
  const before = await summary()
  assert.ok(await rpcError(owner, 'create_customer_with_invoice', newEntry({ p_phone: '123' })))
  assert.match(await rpcError(owner, 'create_customer_with_invoice', newEntry({ p_paid: 2000 })), /PAYMENT_EXCEEDS/)
  assert.ok(await rpcError(owner, 'create_customer_with_invoice', newEntry({ p_category: 'غير موجودة' })))
  assert.deepEqual(await summary(), before)
})

test('the same request id never records a payment twice (parallel double click)', async () => {
  const args = { p_request_id: randomUUID(), p_invoice_id: invoiceId, p_amount: 100 }
  const results = await Promise.all(Array.from({ length: 6 }, () => owner.rpc('add_payment', args)))
  assert.ok(results.every((r) => !r.error), results.find((r) => r.error)?.error.message)
  assert.equal(new Set(results.map((r) => r.data)).size, 1)
  assert.equal((await invoice(invoiceId)).paid_amount, 350)
  assert.match(await rpcError(owner, 'add_payment', { ...args, p_amount: 101 }), /REQUEST_REUSED/)
})

test('concurrent different payments can never exceed the invoice total', async () => {
  const results = await Promise.all(Array.from({ length: 5 }, () =>
    owner.rpc('add_payment', { p_request_id: randomUUID(), p_invoice_id: invoiceId, p_amount: 400 })))
  assert.equal(results.filter((r) => !r.error).length, 1)
  const inv = await invoice(invoiceId)
  assert.equal(inv.paid_amount, 750)
  assert.equal(inv.remaining_amount, 250)
})

test('payments keep history and settle the invoice', async () => {
  const { error } = await owner.rpc('add_payment', { p_request_id: randomUUID(), p_invoice_id: invoiceId, p_amount: 250, p_method: 'نقدًا' })
  assert.equal(error, null)
  const { data } = await owner.from('payments').select('amount').eq('invoice_id', invoiceId)
  assert.deepEqual(data.map((p) => p.amount).sort((a, b) => a - b), [100, 250, 250, 400])
  assert.equal((await invoice(invoiceId)).status, 'paid')
})

test('invoice total cannot drop below paid; stale edits are refused; edits are logged', async () => {
  let inv = await invoice(invoiceId)
  const args = { p_id: invoiceId, p_date: inv.invoice_date, p_notes: 'معدلة', p_expected_updated_at: inv.updated_at }
  assert.match(await rpcError(owner, 'update_invoice', { ...args, p_total: 999.99 }), /TOTAL_BELOW_PAID/)
  assert.equal(await rpcError(owner, 'update_invoice', { ...args, p_total: 1200 }), null)
  assert.match(await rpcError(owner, 'update_invoice', { ...args, p_total: 1300 }), /STALE_RECORD/)

  const { data: c } = await owner.from('customers').select('*').eq('id', customerId).single()
  assert.equal(await rpcError(owner, 'update_customer', { p_id: customerId, p_name: 'اسم جديد', p_phone: c.phone,
    p_category: 'حكومي 2', p_expected_updated_at: c.updated_at }), null)

  const { data: logs } = await owner.from('activity_logs').select('*').eq('customer_id', customerId)
  const by = (a) => logs.filter((l) => l.action === a)
  assert.equal(by('customer_created').length, 1)
  assert.equal(by('invoice_created').length, 1)
  assert.equal(by('payment_added').length, 4)
  assert.equal(by('invoice_updated')[0].old_values.total_amount, 1000)
  assert.equal(by('invoice_updated')[0].new_values.total_amount, 1200)
  assert.deepEqual(by('category_changed')[0].old_values, { category: 'ضريبي 1' })
  assert.deepEqual(by('category_changed')[0].new_values, { category: 'حكومي 2' })
  assert.equal(by('customer_updated')[0].new_values.name, 'اسم جديد')
})

test('archiving: customer keeps the debt visible; invoice leaves totals; both are reversible', async () => {
  const start = await summary()
  assert.equal(await rpcError(owner, 'set_customer_archived', { p_id: customerId, p_archived: true }), null)
  assert.equal((await summary()).total_amount, start.total_amount)
  assert.match(await rpcError(owner, 'create_invoice', { p_request_id: randomUUID(), p_customer_id: customerId,
    p_total: 10, p_date: '2026-01-01' }), /CUSTOMER_NOT_AVAILABLE/)
  assert.equal(await rpcError(owner, 'set_customer_archived', { p_id: customerId, p_archived: false }), null)

  assert.equal(await rpcError(owner, 'set_invoice_archived', { p_id: invoiceId, p_archived: true }), null)
  assert.equal((await summary()).total_amount, start.total_amount - 1200)
  assert.match(await rpcError(owner, 'add_payment', { p_request_id: randomUUID(), p_invoice_id: invoiceId, p_amount: 1 }), /INVOICE_ARCHIVED/)
  assert.equal(await rpcError(owner, 'set_invoice_archived', { p_id: invoiceId, p_archived: false }), null)
  assert.deepEqual(await summary(), start)
  const { data: logs } = await owner.from('activity_logs').select('action').eq('customer_id', customerId)
  for (const a of ['customer_archived', 'customer_restored', 'invoice_archived', 'invoice_restored'])
    assert.ok(logs.some((l) => l.action === a), a)
})

test('system_status reports RLS as read from the database', async () => {
  const { data, error } = await owner.rpc('system_status')
  assert.equal(error, null)
  for (const t of TABLES) assert.equal(data.rls[t], true, t)
})
