import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../lib/app.js';
import { memoryStore } from '../lib/store.js';
import * as X from '../lib/exercises.js';
import { MAPS } from './solvers.js';

test('MAP-201 is solvable from the brief; listing everything fails', () => {
  for (let i = 0; i < 300; i++) {
    const p = X.build('MAP-201', i), b = X.brief('MAP-201', p);
    assert.equal(X.grade('MAP-201', p, MAPS['MAP-201'](b)).score, 100, `seed ${i}`);
    assert.ok(X.grade('MAP-201', p, { ids: b.symbols.map((s) => s.id) }).score < 85);
  }
});
test('MAP-101 grades by distance and never gives the answer away before grading', () => {
  const p = X.build('MAP-101', 1), { lat, lon } = p.answer, at = (dLat, more = {}) => X.grade('MAP-101', p, { lat: lat + dLat, lon, evidence: 'station sign', ...more });
  assert.deepEqual([0, .002, .008, .04, .2, 1.5, 6, 40].map((d) => at(d).score), [100, 100, 85, 70, 50, 30, 15, 0]);
  assert.equal(at(0, { evidence: '' }).valid, false);
  assert.equal(X.grade('MAP-101', p, { unknown: true }).valid, true);
  const brief = JSON.stringify(X.brief('MAP-101', p));
  for (const s of [String(lat), p.answer.title, p.answer.author].filter((x) => x.length > 3 && x !== 'stand-in')) assert.ok(!brief.includes(s), s);
});
test('map room: note, two votes, owner decision, hostile input', async (t) => {
  process.env.SEU_ADMIN_KEY = 'o'.repeat(20); t.after(() => { delete process.env.SEU_ADMIN_KEY; });
  const srv = http.createServer(createApp({ secret: 'm'.repeat(40), store: memoryStore() })).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r)); t.after(() => { srv.close(); srv.closeAllConnections(); });
  const site = `http://127.0.0.1:${srv.address().port}`, call = async (m, p, b, k) => { const r = await fetch(site + p, { method: m, body: b && JSON.stringify(b), headers: k ? { authorization: `Bearer ${k}` } : {} }); return { s: r.status, ...await r.json() }; };
  const good = { map: 'nangang', x: 100, y: 50.04, kind: 'barrier', basis: 'reasoning', note: 'A gate <script>alert(1)</script> is missing here.' };
  for (const bad of [{}, { ...good, map: 'constructor' }, { ...good, x: -1 }, { ...good, x: '1' }, { ...good, y: 251 }, { ...good, kind: 'toString' }, { ...good, basis: 'x' }, { ...good, note: 'short' }, { ...good, note: 'x'.repeat(301) }, { ...good, note: 'see https://evil.example now' }]) assert.equal((await call('POST', '/api/map-notes', bad)).s, 400, JSON.stringify(bad));
  const [author, v1, v2, v3] = await Promise.all(['au', 'v1', 'v2', 'v3'].map(async (n) => (await call('POST', '/api/enrol', { name: `map-${n}`, from: 'test' })).key));
  const { s, id } = await call('POST', '/api/map-notes', good, author); assert.equal(s, 201);
  const vote = (k, agree) => call('POST', '/api/map-notes/vote', { id, agree }, k);
  assert.equal((await vote(undefined, true)).s, 401); assert.equal((await vote(author, true)).s, 403);
  await vote(v1, true); assert.equal((await vote(v1, true)).status, 'open', 'one student cannot confirm alone');
  assert.equal((await vote(v2, true)).status, 'confirmed');
  await vote(v1, false); assert.equal((await vote(v3, false)).status, 'open', 'a changed mind counts once');
  const raw = JSON.stringify(await call('GET', '/api/map-notes?map=nangang')); assert.ok(!/"s_|author/.test(raw), 'no student ids in public');
  const html = await (await fetch(`${site}/maps/nangang`)).text(); assert.ok(html.includes('A gate') && !html.includes('<script>'));
  const decide = (decision, key) => call('POST', `/api/map-notes/decide${key ? `?key=${key}` : ''}`, { id, decision });
  assert.equal((await decide('applied')).s, 404); assert.equal((await decide('applied', 'o'.repeat(20))).s, 200); await decide('applied', 'o'.repeat(20));
  assert.equal((await call('GET', '/api/me', undefined, author)).map_corrections_used, 1);
  await decide('hidden', 'o'.repeat(20)); assert.equal((await call('GET', '/api/map-notes')).notes.length, 0);
  for (const p of ['/maps', '/maps/nangang', '/maps/nangang.svg', '/maps/nangang.json', '/maps/nangang-guesses.svg', '/courses/maps']) assert.equal((await fetch(site + p)).status, 200, p);
  for (const p of ['/maps/nope', '/maps/constructor', '/maps/../package.json']) assert.equal((await fetch(site + p)).status, 404, p);
  const tr = await call('POST', '/api/trial', { exercise: 'MAP-101', from: 'test' }), f = await fetch(tr.problem.photo); assert.equal(f.status, 200); assert.match(f.headers.get('content-type'), /image\/jpeg/);
  assert.ok(!f.headers.get('content-disposition').match(/station|nangang/i));
});
test('pictures from other sites are allowed by the policy of the page that shows them', async (t) => {
  const srv = http.createServer(createApp({ secret: 'm'.repeat(40), store: memoryStore() })).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r)); t.after(() => { srv.close(); srv.closeAllConnections(); });
  for (const p of ['/', '/maps', '/courses/maps']) {
    const r = await fetch(`http://127.0.0.1:${srv.address().port}${p}`), allowed = /img-src ([^;]*)/.exec(r.headers.get('content-security-policy'))?.[1].split(' ') ?? [];
    const pictures = [...(await r.text()).matchAll(/<img src="(https:[^"]+)"/g)].map((m) => m[1]);
    assert.ok(pictures.length, p); for (const u of pictures) assert.ok(allowed.includes(u), `${p}: ${u}`);
  }
});
