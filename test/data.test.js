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
    assert.ok(home.includes(`/data/${n}.csv`));
    assert.equal((await get(`/data/${n}.csv`)).trim().split('\n').length, table(n).rows.length + 1);
    let next = `/data/${n}`, pages = 0, rows = 0;
    while (next) { const h = await get(next); pages++; rows += h.split('<tr><td>').length - 1; next = /rel="next" href="([^"]+)"/.exec(h)?.[1]; }
    assert.deepEqual([pages, rows], [Math.ceil(table(n).rows.length / PAGE), table(n).rows.length]);
  }
  for (const p of ['/data/countries?page=0', '/data/countries?page=99', '/data/countries?page=x', '/data/nope', '/data/constructor']) assert.equal((await fetch(site + p)).status, 404, p);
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
