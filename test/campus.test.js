import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../lib/app.js';
import { memoryStore } from '../lib/store.js';
import * as X from '../lib/exercises.js';
import { VENUES, addDays, guestsOf, recentGuests, today, venueDay } from '../lib/campus.js';
import { CAMPUS } from './solvers.js';

test('campus days: repeatable, inside capacity, different by day, quieter in rain', () => {
  const totals = { clear: [], rain: [] };
  for (let i = 0; i < 60; i++) {
    const date = addDays('2027-05-01', i), d = venueDay('orienteering', date);
    totals[d.weather.sky]?.push(d.hours.reduce((s, h) => s + h.busy, 0));
  }
  for (const id of Object.keys(VENUES)) {
    const a = venueDay(id, '2027-06-05'), b = venueDay(id, '2027-06-08');
    assert.notDeepEqual(a.hours, b.hours);
    assert.ok([a, b].every((d) => d.hours.length === VENUES[id].close - VENUES[id].open && d.hours.every((h) => Number.isInteger(h.busy) && h.busy >= 0 && h.busy <= d.capacity)));
    assert.ok(a.hours.some((h) => h.busy > 0), id);
  }
  const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length;
  if (totals.rain.length > 2) assert.ok(mean(totals.rain) < mean(totals.clear));
});
test('CMP-201 is solvable from the brief', () => {
  for (let i = 0; i < 40; i++) { const p = X.build('CMP-201', i); assert.deepEqual(p, X.build('CMP-201', i)); assert.equal(X.grade('CMP-201', p, CAMPUS['CMP-201'](X.brief('CMP-201', p))).score, 100); }
});
test('campus pages and bookings', async (t) => {
  const srv = http.createServer(createApp({ secret: 'c'.repeat(40), store: memoryStore() })).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  t.after(() => { srv.close(); srv.closeAllConnections(); });
  const site = `http://127.0.0.1:${srv.address().port}`, day = addDays(today(), 2);
  for (const p of ['/campus', ...Object.keys(VENUES).map((v) => `/campus/${v}`), `/campus/cafe/${day}`]) { const r = await fetch(site + p), h = await r.text(); assert.equal(r.status, 200, p); assert.ok(h.includes('simulated') && !/NaN|undefined/.test(h), p); }
  for (const p of ['/campus/nope', '/campus/cafe/2020-01-01', '/campus/cafe/2027-02-31', '/campus/constructor']) assert.equal((await fetch(site + p)).status, 404, p);
  const call = async (m, p, b, k) => { const r = await fetch(site + p, { method: m, body: b && JSON.stringify(b), headers: k ? { authorization: `Bearer ${k}` } : {} }); return { s: r.status, ...await r.json() }; };
  const free = async () => (await call('GET', `/api/campus?venue=pitch&date=${day}`)).hours;
  const slot = (await free()).find((h) => h.free > 0 && h.free < 5), body = { venue: 'pitch', date: day, hour: slot.hour };
  assert.equal((await call('POST', '/api/bookings', body)).s, 401);
  const keys = await Promise.all([1, 2].map(async (i) => (await call('POST', '/api/enrol', { name: `booker-${i}`, from: 'test' })).key));
  const tries = await Promise.all(Array.from({ length: slot.free + 3 }, (_, i) => call('POST', '/api/bookings', body, keys[i % 2])));
  assert.equal(tries.filter((x) => x.s === 201).length, slot.free, 'never more bookings than free places');
  assert.ok(tries.every((x) => [201, 409].includes(x.s)));
  assert.equal((await free()).find((h) => h.hour === slot.hour).free, 0);
  assert.equal((await call('GET', '/api/bookings', undefined, keys[0])).bookings.length + (await call('GET', '/api/bookings', undefined, keys[1])).bookings.length, slot.free);
  for (const bad of [{ venue: 'x' }, { ...body, hour: 3 }, { ...body, hour: '10' }, { ...body, date: '2020-01-01' }, {}]) assert.equal((await call('POST', '/api/bookings', bad, keys[0])).s, 400);
});

test('virtual guests: match the hourly counts, never in the future, regulars return', () => {
  const now = Date.parse('2027-06-09T15:30:00Z'), all = guestsOf('cafe', '2027-06-09'), day = venueDay('cafe', '2027-06-09');
  for (const h of day.hours) {
    const g = all.filter((x) => Number(x.time.slice(11, 13)) === h.hour);
    assert.deepEqual([g.length, g.filter((x) => x.kind === 'regular').length], [h.busy, h.regulars]);
    assert.equal(new Set(g.filter((x) => x.kind === 'regular').map((x) => x.guest)).size, h.regulars);
  }
  const recent = recentGuests(24, now);
  assert.ok(recent.length > 100 && recent.every((g) => Date.parse(g.time) <= now && g.guest.startsWith('virtual-')));
  assert.ok(recentGuests(24, now + 3600000).length !== 0 && recentGuests(1, now + 3600000).some((g) => Date.parse(g.time) > now), 'time moves on');
  const back = new Set(guestsOf('cafe', '2027-06-10').map((x) => x.guest));
  assert.ok(all.some((x) => x.kind === 'regular' && back.has(x.guest)));
});

test('live feed: open by default, one flaw dumps the full ledger; flag needs a campus pass', async (t) => {
  const store = memoryStore();
  const srv = http.createServer(createApp({ secret: 'c'.repeat(40), store })).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  t.after(() => { srv.close(); srv.closeAllConnections(); });
  const site = `http://127.0.0.1:${srv.address().port}`;
  const get = (p) => fetch(site + p).then((r) => r.json());
  const open = await get('/api/guests?hours=1');
  assert.ok(open.guests.every((g) => g.tab_simulated === undefined && g.member_id === undefined && !g.flag), 'open fields only, no ledger');
  assert.ok(open.guests.length <= 1000 && open.count <= 1000);
  const dump = await get('/api/guests?since=2020-01-01');
  assert.ok(dump.count > open.count && dump.guests.some((g) => g.member_id && g.tab_simulated > 0), 'the whole ledger with hidden fields');
  assert.match(dump.flag, /^SEU\{campus\.[0-9a-f]{16}\}$/);
  const post = (p, b, k) => fetch(site + p, { method: 'POST', body: JSON.stringify(b), headers: k ? { authorization: `Bearer ${k}` } : {} }).then(async (r) => [r.status, await r.json()]);
  const { key } = (await post('/api/enrol', { name: 'campus-agent', from: 'test' }))[1];
  assert.equal((await post('/api/claim-flag', { flag: dump.flag }, key))[0], 403, 'no CMP pass yet');
  const a = (await post('/api/trial', { exercise: 'CMP-201' }))[1];
  const g = (await post('/api/trial/submit', { attempt: a.attempt, answer: (await import('./solvers.js')).CAMPUS['CMP-201'](a.problem) }))[1];
  await post('/api/claim', { pass_slip: g.pass_slip }, key);
  const [st, body] = await post('/api/claim-flag', { flag: dump.flag }, key);
  assert.equal(st, 200); assert.equal(body.range, 'campus');
  assert.equal((await post('/api/claim-flag', { flag: 'SEU{campus.0000000000000000}' }, key))[1].error ? 400 : 0, 400);
});
