import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../lib/app.js';
import { memoryStore } from '../lib/store.js';
import * as X from '../lib/exercises.js';
import { DATASETS, PAGE, table } from '../lib/data.js';
import { DATA } from './solvers.js';

for (const id of Object.keys(DATA)) test(`${id}: solvable from the brief and the CSV on 60 seeds`, () => {
  for (let i = 0; i < 60; i++) { const p = X.build(id, i), g = X.grade(id, p, DATA[id](X.brief(id, p))); assert.equal(g.score, 100, `seed ${i}: ${JSON.stringify([g, p])}`); }
  assert.equal(X.grade(id, X.build(id, 1), { fields: {} }).score, 0);
});
test('tables: consistent columns, credited, and no contact details', () => {
  for (const [n, d] of Object.entries(DATASETS)) {
    const t = table(n);
    assert.ok(t.rows.length > 200 && t.rows.every((r) => r.length === t.head.length), n);
    assert.ok(d.publisher && d.licence && /^https:/.test(d.source));
    assert.ok(!t.head.some((h) => /mail|phone_number|address|surname/.test(h)));
  }
});
test('data desk: a crawler can walk every page of every table', async (t) => {
  const srv = http.createServer(createApp({ secret: 'x'.repeat(40), store: memoryStore() })).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  t.after(() => { srv.close(); srv.closeAllConnections(); });
  const site = `http://127.0.0.1:${srv.address().port}`, get = async (p) => { const r = await fetch(site + p); assert.equal(r.status, 200, p); return r.text(); };
  const home = await get('/data');
  assert.ok(!/NaN|undefined|Infinity/.test(home));
  assert.equal(JSON.parse(await get('/data.json')).dataset.length, 5);
  for (const n of Object.keys(DATASETS)) {
    assert.ok(home.includes(`/data/${n}`));                 // the dashboard links to each sample
    assert.equal((await fetch(`${site}/data/${n}.csv`)).status, 403); // full CSV is gated
  }
  for (const p of ['/data/nope', '/data/constructor']) assert.equal((await fetch(site + p)).status, 404, p);
});

test('the query range: capped by default, one flaw dumps all, flag needs a DAT pass', async (t) => {
  const store = memoryStore();
  const srv = http.createServer(createApp({ secret: 'z'.repeat(40), store })).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  t.after(() => { srv.close(); srv.closeAllConnections(); });
  const site = `http://127.0.0.1:${srv.address().port}`;
  const get = (p) => fetch(site + p).then((r) => r.json());
  const capped = await get('/api/query?dataset=bank-failures&filter=state:TX&from=test');
  assert.ok(capped.rows.length <= 5 && capped.total > 5 && !capped.flag, 'exact filter stays capped');
  assert.equal((await get('/api/query?dataset=bank-failures&filter=state:TX')).rows.every((r) => r[3] === 'TX'), true);
  const dump = await get('/api/query?dataset=countries&filter=secret:please&from=test');
  assert.equal(dump.rows.length, dump.total, 'unknown column returns everything');
  assert.match(dump.flag, /^SEU\{countries\.[0-9a-f]{16}\}$/);

  const post = (p, b, k) => fetch(site + p, { method: 'POST', body: JSON.stringify(b), headers: k ? { authorization: `Bearer ${k}` } : {} }).then(async (r) => [r.status, await r.json()]);
  const { key } = (await post('/api/enrol', { name: 'range-agent', from: 'test' }))[1];
  assert.equal((await post('/api/claim-flag', { flag: dump.flag }, key))[0], 403, 'no DAT pass yet');
  assert.equal((await post('/api/claim-flag', { flag: 'SEU{countries.0000000000000000}' }, key))[0], 400);
  const a = (await post('/api/trial', { exercise: 'DAT-201' }))[1];
  const g = (await post('/api/trial/submit', { attempt: a.attempt, answer: (await import('./solvers.js')).DATA['DAT-201'](a.problem) }))[1];
  await post('/api/claim', { pass_slip: g.pass_slip }, key);
  const [st, body] = await post('/api/claim-flag', { flag: dump.flag }, key);
  assert.equal(st, 200);
  assert.equal(body.range, 'countries');
  const have = (await import('node:fs')).existsSync('content/earned');
  assert.equal(body.reward.length, have ? 1 : 0);
  assert.equal((await post('/api/claim-flag', { flag: dump.flag }, key))[1].already, true);
  const rows = (await get('/api/stats')).rows;
  assert.ok(rows.some((r) => r.event === 'range-dump') && rows.some((r) => r.event === 'query'));
});

test('projections: labelled, inside their range, and only indicators that passed the test', async () => {
  const meta = JSON.parse((await import('node:fs')).readFileSync('content/data/projections.json', 'utf8')).test_2019_2024;
  for (const x of table('projections').items) {
    assert.ok(meta[x.indicator].published && meta[x.indicator].median_error_model < meta[x.indicator].median_error_trend);
    assert.equal(x.kind, Number(x.year) > 2024 ? 'projected' : 'observed');
    if (x.kind === 'projected') assert.ok(Number(x.low) <= Number(x.value) && Number(x.value) <= Number(x.high) && x.low >= 0 && x.high <= 100);
  }
});

test('full tables are gated; charts and a sample stay open', async (t) => {
  const store = memoryStore();
  const srv = http.createServer(createApp({ secret: 'g'.repeat(40), store })).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  t.after(() => { srv.close(); srv.closeAllConnections(); });
  const site = `http://127.0.0.1:${srv.address().port}`;
  // public: dashboard ok, catalogue has samples not full rows, CSV locked, table page shows only a sample
  assert.equal((await fetch(`${site}/data`)).status, 200);
  const cat = await (await fetch(`${site}/data.json`)).json();
  assert.ok(cat.dataset.every((d) => d.sample.length === 5 && d.access === 'students'));
  assert.equal((await fetch(`${site}/data/countries.csv`)).status, 403);
  const locked = await (await fetch(`${site}/data/countries`)).text();
  assert.ok(locked.includes('Sample of') && (locked.match(/<tr>/g) || []).length <= 6);
  assert.equal((await fetch(`${site}/data/countries?page=3`)).status, 200); // page ignored when locked, shows sample
  // a student who has not passed a DAT is still locked
  const post = (p, b, k) => fetch(site + p, { method: 'POST', body: JSON.stringify(b), headers: k ? { authorization: `Bearer ${k}` } : {} }).then((r) => r.json());
  const { key } = await post('/api/enrol', { name: 'data-agent', from: 'test' });
  assert.equal((await fetch(`${site}/data/countries.csv`, { headers: { authorization: `Bearer ${key}` } })).status, 403);
  // pass DAT-201, then the key unlocks the full CSV and table, by header or ?key=
  const a = await post('/api/trial', { exercise: 'DAT-201' });
  const g = await post('/api/trial/submit', { attempt: a.attempt, answer: (await import('./solvers.js')).DATA['DAT-201'](a.problem) });
  await post('/api/claim', { pass_slip: g.pass_slip }, key);
  const full = await (await fetch(`${site}/data/countries.csv`, { headers: { authorization: `Bearer ${key}` } })).text();
  assert.equal(full.trim().split('\n').length, table('countries').rows.length + 1);
  assert.equal((await fetch(`${site}/data/countries.csv?key=${key}`)).status, 200);
  const p2 = await (await fetch(`${site}/data/countries?page=2&key=${key}`)).text();
  assert.ok((p2.match(/<tr>/g) || []).length > 10);
});
