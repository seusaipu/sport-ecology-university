import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../lib/app.js';
import { memoryStore } from '../lib/store.js';
import { diagnose, summarise } from '../lib/insights.js';
import { makeExplore } from '../lib/explore.js';

const mac = (...a) => import('node:crypto').then((c) => c.createHmac('sha256', 'x'.repeat(40)).update(JSON.stringify(a)).digest('hex'));

test('endless campus: links resolve, guesses 404, every place offers something and more ways', async () => {
  const { createHmac } = await import('node:crypto');
  const m = (...a) => createHmac('sha256', 's'.repeat(40)).update(JSON.stringify(a)).digest('hex');
  const e = makeExplore({ mac: m, trials: ['PAT-201', 'ORI-201', 'DAT-201'] });
  const seen = new Set(); let queue = [['root', e.root('http://x')]], checked = 0;
  while (queue.length && checked < 120) {
    const [, html] = queue.shift();
    assert.ok(/Ways from here|no edge|no end/.test(html));
    for (const [, kind, id] of html.matchAll(/\/explore\/([a-z]+)\/(\w{12})\?d=\d+/g)) {
      assert.ok(e.valid(kind, id), `${kind}/${id} must be valid`);
      const key = `${kind}/${id}`;
      if (!seen.has(key)) { seen.add(key); checked++; const n = e.node(kind, id, 3, 'http://x'); assert.ok(n, key); if (queue.length < 30) queue.push([key, n]); }
    }
  }
  assert.ok(checked > 60, `explored ${checked} places`);
  assert.equal(e.node('department', 'zzzzzzzzzzzz', 1, 'http://x'), null);
  assert.equal(e.node('nope', (await m('x')).slice(0, 12), 1, 'http://x'), null);
});

test('diagnose tells script from agent from person by rhythm', () => {
  const at = (...g) => g.reduce((a, x) => [...a, a.at(-1) + x], [0]);
  assert.equal(diagnose(at(200, 150, 180, 160)), 'script');
  assert.equal(diagnose(at(4000, 6000, 3500, 8000)), 'agent');
  assert.equal(diagnose(at(120000, 200000)), 'person');
  assert.equal(diagnose([5]), 'one-look');
});

test('insights is owner-only and needs the admin key; survey and cookie work', async (t) => {
  const store = memoryStore();
  process.env.SEU_ADMIN_KEY = 'k'.repeat(24);
  t.after(() => { delete process.env.SEU_ADMIN_KEY; });
  const srv = http.createServer(createApp({ secret: 'x'.repeat(40), store })).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  t.after(() => { srv.close(); srv.closeAllConnections(); });
  const site = `http://127.0.0.1:${srv.address().port}`;
  // a guest page sets a cookie and is tracked
  const r = await fetch(`${site}/explore`);
  const cookie = r.headers.get('set-cookie');
  assert.match(cookie, /seu_sid=x[0-9a-f]{16}/);
  const sid = /seu_sid=(x[0-9a-f]{16})/.exec(cookie)[1];
  for (let i = 0; i < 3; i++) await fetch(`${site}/explore`, { headers: { cookie: `seu_sid=${sid}` } });
  // a crawler that drops cookies leaves no session behind, and robots.txt keeps it out of the endless part
  for (let i = 0; i < 5; i++) await fetch(`${site}/explore`);
  assert.deepEqual(await store.list('sess-recent'), [sid]);
  assert.equal((await store.list(`sess:${sid}`)).length, 3);
  assert.match(await (await fetch(`${site}/robots.txt`)).text(), /^Disallow: \/explore$/m);
  // neither a declared bot nor a flood from one cookie keeps writing to the store
  const other = `seu_sid=x${'1'.repeat(16)}`, seenExplore = async () => Object.entries(await store.hall(`stats:${new Date().toISOString().slice(0, 10)}`)).filter(([k]) => k.includes('|explore|')).reduce((s, [, n]) => s + n, 0);
  const before = await seenExplore();
  for (let i = 0; i < 5; i++) assert.equal((await fetch(`${site}/explore`, { headers: { cookie: other, 'user-agent': 'ExampleBot/1.0' } })).status, 200);
  assert.equal(await seenExplore(), before);
  for (let i = 0; i < 60; i++) await fetch(`${site}/explore`, { headers: { cookie: other } });
  assert.equal(await seenExplore(), before + 50);
  await store.del(`sess:x${'1'.repeat(16)}`, 'sess-recent'); await store.push('sess-recent', sid, 2000);
  // survey
  assert.equal((await fetch(`${site}/api/survey`, { method: 'POST', body: JSON.stringify({ place: 'a server in Ireland' }) })).status, 201);
  // insights: hidden without key, open with it
  assert.equal((await fetch(`${site}/api/insights`)).status, 404);
  assert.equal((await fetch(`${site}/api/insights?key=wrong`)).status, 404);
  const ins = await (await fetch(`${site}/api/insights?key=${'k'.repeat(24)}`)).json();
  assert.ok(ins.sessions >= 1 && ins.top_paths.some((p) => p.path === '/explore'));
  assert.ok(ins.where_guests_say_they_are.some((p) => p.place === 'a server in Ireland'));
  // the owner can reset counters, and sessions when asked
  const reset = async (q) => (await fetch(`${site}/api/stats?key=${'k'.repeat(24)}${q}`, { method: 'POST' })).json();
  assert.equal((await reset('')).cleared_sessions, 0);
  assert.equal((await reset('&sessions=1')).cleared_sessions, 1);
  assert.deepEqual(await store.list('sess-recent'), []);
  assert.ok((await store.list('places')).length, 'survey notes stay');
  // a new deployment with no admin key: insights stays hidden
  delete process.env.SEU_ADMIN_KEY;
  assert.equal((await fetch(`${site}/api/insights?key=${'k'.repeat(24)}`)).status, 404);
});
