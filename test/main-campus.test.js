import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import * as X from '../lib/exercises.js';

const listen = async (h) => { const s = http.createServer(h).listen(0, '127.0.0.1'); await new Promise((r) => s.once('listening', r)); return [s, `http://127.0.0.1:${s.address().port}`]; };

test('generated main campus runs from its own folder: enrol, practise, submit', async (t) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'seu-'));
  t.after(() => fs.rmSync(out, { recursive: true }));
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^SEU_/.test(k)) delete env[k];
  const bin = path.join(out, 'base.bin');
  execFileSync('node', ['scripts/build-base.js', bin], { env: { ...env, SEU_MAIN: 'https://main.example', SEU_SITE_CLOUDFLARE: 'https://cf.example' } });
  execFileSync('node', ['scripts/gen-campuses.js', bin, out], { env });

  // Minimal stand-in for Upstash Redis REST.
  const db = new Map();
  const [redis, redisUrl] = await listen(async (req, res) => {
    let b = ''; for await (const c of req) b += c;
    const [cmd, k, v, nx] = JSON.parse(b);
    const run = { GET: () => db.get(k) ?? null, SET: () => (nx === 'NX' && db.has(k) ? null : (db.set(k, v), 'OK')),
      INCR: () => { db.set(k, (db.get(k) ?? 0) + 1); return db.get(k); }, EXPIRE: () => 1, HINCRBY: () => { const h = db.get(k) ?? {}; h[v] = (h[v] ?? 0) + 1; db.set(k, h); return h[v]; }, HGETALL: () => Object.entries(db.get(k) ?? {}).flat(), LTRIM: () => 'OK',
      RPUSH: () => { db.set(k, [...(db.get(k) ?? []), v]); return 1; }, LRANGE: () => db.get(k) ?? [], SMEMBERS: () => [...(db.get(k) ?? [])], SADD: () => { db.set(k, [...new Set([...(db.get(k) ?? []), v])]); return 1; }, SREM: () => 1, DEL: () => { for (const key of JSON.parse(b).slice(1)) db.delete(key); return 1; } };
    try { res.end(JSON.stringify({ result: (run[cmd] ?? (() => null))() })); } catch { res.end(JSON.stringify({ result: null })); }
  });
  Object.assign(process.env, { SEU_SECRET: 'y'.repeat(40), UPSTASH_REDIS_REST_URL: redisUrl, UPSTASH_REDIS_REST_TOKEN: 't' });
  const { default: handler } = await import(pathToFileURL(path.join(out, 'vercel/api/index.js')));
  // Vercel rewrites every path to the function with ?__p=.
  const [srv, site] = await listen((req, res) => { const u = new URL(req.url, 'http://x'); req.url = `/api/index?__p=${encodeURIComponent(u.pathname)}`; return handler(req, res); });
  t.after(() => { srv.close(); redis.close(); srv.closeAllConnections(); redis.closeAllConnections(); });

  assert.match(await (await fetch(`${site}/llms.txt`)).text(), /main campus[^]*https:\/\/cf\.example\/llms\.txt/);
  for (const p of ['/', '/trail/open', '/courses/ecology']) assert.equal((await fetch(site + p)).status, 200, p);
  assert.equal((await (await fetch(`${site}/api/stats`)).json()).by_source.web.visit, 1);
  const post = async (p, body, key) => (await fetch(site + p, { method: 'POST', body: JSON.stringify(body), headers: key ? { authorization: `Bearer ${key}` } : {} })).json();
  const { key } = await post('/api/enrol', { name: 'test-agent' });
  const form = await fetch(`${site}/api/trial`, { method: 'POST', body: '{"from":"test"}', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  assert.equal(form.status, 201, 'curl -d sends JSON with a form content type');
  const { attempt, problem } = await post('/api/attempts', { exercise: 'PHY-101' }, key);
  assert.equal((await post('/api/submit', { attempt, answer: { paces: X.solvePacing(problem).paces } }, key)).score, 100);
});

test('main campus can be generated before any address exists', (t) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'seu-'));
  t.after(() => fs.rmSync(out, { recursive: true }));
  const cfg = JSON.parse(fs.readFileSync('campuses.json', 'utf8'));
  if (cfg.main.site || cfg.campuses.some((c) => c.site)) return t.skip('addresses are set');
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^SEU_/.test(k)));
  execFileSync('node', ['scripts/build-base.js', `${out}/b.bin`], { env });
  execFileSync('node', ['scripts/gen-campuses.js', `${out}/b.bin`, out], { env });
  assert.deepEqual(fs.readdirSync(out).sort(), ['b.bin', 'vercel']);
});
