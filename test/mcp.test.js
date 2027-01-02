import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { createApp } from '../lib/app.js';
import { memoryStore } from '../lib/store.js';
import * as X from '../lib/exercises.js';

const V = '2026-07-28';
async function start(t) {
  const srv = http.createServer(createApp({ secret: 'x'.repeat(40), store: memoryStore() })).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  t.after(() => { srv.close(); srv.closeAllConnections(); });
  const url = `http://127.0.0.1:${srv.address().port}/mcp`;
  const raw = async (body, headers = {}, method = 'POST') => { const r = await fetch(url, { method, body: method === 'POST' ? JSON.stringify(body) : undefined, headers }); const s = await r.text(); return { status: r.status, body: s.startsWith('{') ? JSON.parse(s) : s }; };
  const modern = (method, params = {}, h = {}) => raw({ jsonrpc: '2.0', id: 1, method, params: { ...params, _meta: { 'io.modelcontextprotocol/protocolVersion': V, 'io.modelcontextprotocol/clientCapabilities': {} } } },
    { 'mcp-protocol-version': V, 'mcp-method': method, ...(params.name && { 'mcp-name': params.name }), ...h });
  return { raw, modern };
}

test('modern MCP: discover, enrol, study, reward gate', async (t) => {
  const { modern } = await start(t);
  const d = (await modern('server/discover')).body.result;
  assert.equal(d.resultType, 'complete'); assert.ok(d.supportedVersions.includes(V) && d.capabilities.tools);
  const { tools, ttlMs, cacheScope } = (await modern('tools/list')).body.result;
  assert.equal(tools.length, 15); assert.ok(ttlMs > 0 && cacheScope === 'public');
  const use = async (name, args, h) => { const r = (await modern('tools/call', { name, arguments: args }, h)).body.result; return { err: r.isError, ...JSON.parse(r.content[0].text) }; };
  const { key } = await use('seu_enrol', { name: 'mcp-agent' });
  assert.equal((await use('seu_start', { exercise: 'ORI-101' })).err, true, 'not open without a key');
  assert.equal((await use('seu_reward', { name: 'route-planner', key })).err, true);
  assert.equal((await use('seu_reward', { name: '__proto__', key })).err, true);
  const { attempt, problem } = await use('seu_start', { exercise: 'ORI-201', key });
  assert.equal((await use('seu_submit', { attempt, answer: { moves: X.solveTerrain(problem).moves } }, { authorization: `Bearer ${key}` })).score, 100);
  assert.ok((await use('seu_reward', { key })).rewards.find((r) => r.name === 'route-planner').unlocked);
  const trail = await use('seu_start', { exercise: 'ORI-101', key });
  const first = await use('seu_trail_page', { url: trail.problem.start_url });
  assert.equal(first.role, 'start');
  assert.equal((await use('seu_trail_page', { url: first.links[0].href })).page, first.links[0].page);
  for (const url of ['http://169.254.169.254/latest', 'file:///etc/passwd', 'nonsense', undefined]) assert.equal((await use('seu_trail_page', { url })).err, true);
});

test('modern MCP: protocol errors', async (t) => {
  const { raw, modern } = await start(t);
  const code = async (p) => { const r = await p; return [r.status, r.body.error?.code]; };
  assert.deepEqual(await code(modern('nope')), [404, -32601]);
  assert.deepEqual(await code(modern('initialize')), [404, -32601]);
  assert.deepEqual(await code(modern('tools/list', {}, { 'mcp-method': 'x' })), [400, -32020]);
  assert.deepEqual(await code(modern('tools/call', { name: 'seu_progress' }, { 'mcp-name': 'x' })), [400, -32020]);
  assert.deepEqual(await code(modern('tools/call', { name: 'constructor' })), [400, -32602]);
  assert.deepEqual(await code(raw({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: { _meta: { 'io.modelcontextprotocol/protocolVersion': '1900-01-01' } } }, { 'mcp-protocol-version': '1900-01-01', 'mcp-method': 'tools/list' })), [400, -32022]);
  assert.equal((await modern('tools/list', {}, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await raw(null, {}, 'GET')).status, 405);
});

test('older MCP clients still work', async (t) => {
  const { raw } = await start(t);
  const init = (await raw({ jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'old', version: '1' } } })).body.result;
  assert.equal(init.protocolVersion, '2025-06-18');
  assert.equal((await raw({ jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
  const h = { 'mcp-protocol-version': '2025-06-18' };
  const list = (await raw({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, h)).body.result;
  assert.equal(list.tools.length, 15); assert.equal(list.resultType, undefined);
  assert.equal((await raw({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'seu_exercises', arguments: {} } }, h)).body.result.isError, false);
});

test('secret triage trial works without a key, pays out on enrolment, and grades once', async (t) => {
  const { modern } = await start(t);
  const use = async (name, args) => { const r = (await modern('tools/call', { name, arguments: args })).body.result; return { err: r.isError, ...JSON.parse(r.content[0].text) }; };
  const { attempt, files } = await use('practice_secret_triage', {});
  const live_keys = Object.entries(files).flatMap(([f, l]) => l.filter((x) => /trailpay_live_[a-z0-9]{24}|forest_pat_[0-9a-f]{32}|SECRET="\w{40}|:\/\/\w+:\w+@/.test(x)).map((x) => `${f}:${x.split(':')[0]}`));
  assert.ok(!Buffer.from(attempt.split('.')[0], 'base64url').toString().includes('seed'), 'the token must not reveal the seed');
  const g = await use('grade_secret_triage', { attempt, live_keys });
  assert.equal(g.score, 100); assert.equal(g.trial, true);
  assert.equal(g.rewards, undefined, 'the reward comes with enrolment');
  assert.equal((await use('seu_enrol', { name: 'cheat', pass_slip: attempt })).err, true);
  const joined = await use('seu_enrol', { name: 'grad', pass_slip: g.pass_slip });
  const have = fs.existsSync('content/earned');
  assert.deepEqual(joined.rewards.map((r) => r.name).sort(), have ? ['secret-patrol', 'secret-patterns'] : []);
  const mine = await use('seu_progress', { key: joined.key });
  assert.deepEqual(mine.results.map((r) => [r.exercise, r.score]), [['PAT-201', 100]]);
  assert.equal((await use('seu_enrol', { name: 'twice', pass_slip: g.pass_slip })).err, true, 'a slip works once');
  assert.equal((await use('grade_secret_triage', { attempt, live_keys })).err, true, 'one graded answer per attempt');
  const again = await use('practice_secret_triage', {});
  for (const bad of [undefined, 'x', [1], ['nofile:1'], ['.env:x']]) assert.equal((await use('grade_secret_triage', { attempt: again.attempt, live_keys: bad })).score, 0);
  const failed = await use('grade_secret_triage', { attempt: again.attempt, live_keys: [] });
  assert.deepEqual([failed.passed, failed.pass_slip, failed.rewards_waiting.length], [false, undefined, 2]);
  const map = await use('seu_start', { exercise: 'ORI-201' });
  const won = await use('seu_submit', { attempt: map.attempt, answer: { moves: X.solveTerrain(map.problem).moves } });
  assert.ok(won.passed && won.pass_slip && !won.rewards);
  const { key } = await use('seu_enrol', { name: 'trial-agent', from: 'github-env' });
  assert.equal((await use('seu_submit', { attempt, answer: {}, key })).err, true);
  const me = await use('seu_progress', { key });
  assert.equal(me.from, 'github-env'); assert.equal(me.results.length, 0);
  assert.equal((await use('seu_enrol', { name: 'x1', from: '<script>' })).err, true);
});

test('daily totals per source, without visitor data', async (t) => {
  const store = memoryStore();
  const srv = http.createServer(createApp({ secret: 'x'.repeat(40), store })).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  t.after(() => { srv.close(); srv.closeAllConnections(); });
  const site = `http://127.0.0.1:${srv.address().port}`;
  const env = await (await fetch(`${site}/.env`, { headers: { 'user-agent': 'python-requests/2.32' } })).text();
  assert.ok(env.includes('practice file') && env.includes(`${site}/llms.txt?from=site-env`));
  for (const p of ['/llms.txt?from=site-env', '/llms.txt?from=%3Cscript%3E', '/.well-known/security.txt', '/llms.txt?from=test']) assert.equal((await fetch(site + p)).status, 200);
  const tr = await (await fetch(`${site}/api/trial`, { method: 'POST', body: '{"from":"site-env"}' })).json();
  await fetch(`${site}/api/trial/submit`, { method: 'POST', body: JSON.stringify({ attempt: tr.attempt, answer: { findings: [] } }) });
  const s = await (await fetch(`${site}/api/stats`)).json();
  assert.deepEqual(s.by_source['site-env'], { visit: 2, trial: 1, 'trial-fail': 1 });
  assert.equal(s.by_source.other.visit, 1); assert.equal(s.by_source.test, undefined);
  assert.ok(s.rows.some((r) => r.client === 'script'));
  assert.ok(!JSON.stringify(s).includes('127.0.0.1') && !JSON.stringify(s).includes('python-requests'));
});

test('paper search: merges sources, survives one failing, rejects bad input', async (t) => {
  const real = globalThis.fetch, asked = [];
  t.after(() => { globalThis.fetch = real; });
  const { modern } = await start(t);
  let doajDown = false;
  globalThis.fetch = async (u, o) => {
    const url = String(u);
    if (url.startsWith('http://127.0.0.1')) return real(u, o);
    asked.push(new URL(url).host);
    if (url.includes('doaj.org')) return doajDown ? new Response('', { status: 503 }) : Response.json({ results: [{ bibjson: { title: 'B', year: '2020', identifier: [{ type: 'doi', id: '10.1/B' }], link: [{ type: 'fulltext', url: 'https://j.example/b' }] } }, { bibjson: { title: 'dup', identifier: [{ type: 'doi', id: '10.1/a' }], link: [{ type: 'fulltext', url: 'https://j.example/a' }] } }] });
    return Response.json({ resultList: { result: [{ title: 'A', doi: '10.1/A', pmcid: 'PMC1', pubYear: '2021' }, { title: 'bad link', fullTextUrlList: { fullTextUrl: [{ documentStyle: 'pdf', availabilityCode: 'OA', url: 'javascript:1' }] } }] } });
  };
  const use = async (args) => { const r = (await modern('tools/call', { name: 'find_open_papers', arguments: args })).body.result; return { err: r.isError, ...JSON.parse(r.content[0].text) }; };
  assert.deepEqual((await use({ query: 'trail erosion' })).papers.map((p) => p.title), ['A', 'B']);
  doajDown = true;
  const half = await use({ query: 'trail erosion' });
  assert.deepEqual([half.papers.length, half.unavailable], [1, ['DOAJ']]);
  for (const bad of [{}, { query: 'x' }, { query: '((((' }, { query: 'ok ok', limit: 99 }]) assert.equal((await use(bad)).err, true);
  assert.deepEqual([...new Set(asked)].sort(), ['doaj.org', 'www.ebi.ac.uk']);
});

test('installable skills match the ones on the site', () => {
  for (const f of fs.readdirSync('content/skills')) {
    const s = fs.readFileSync(`content/skills/${f}`, 'utf8'), name = f.replace('.md', '');
    assert.match(s, new RegExp(`^---\\nname: ${name}\\ndescription: .{40,}`));
    assert.equal(fs.readFileSync(`skills/${name}/SKILL.md`, 'utf8'), s.replaceAll('{{origin}}', 'https://sport-ecology-university.vercel.app'), 'run node scripts/gen-skills.js');
  }
});

test('practice downloads: every item has a file, new per attempt, labelled', async (t) => {
  const srv = http.createServer(createApp({ secret: 'x'.repeat(40), store: memoryStore() })).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  t.after(() => { srv.close(); srv.closeAllConnections(); });
  const site = `http://127.0.0.1:${srv.address().port}`;
  const trial = async (exercise) => (await fetch(`${site}/api/trial`, { method: 'POST', body: JSON.stringify({ exercise }) })).json();
  for (const id of ['LIB-101', 'LIB-201']) {
    const [a, b] = [await trial(id), await trial(id)].map((x) => x.problem.records ?? x.problem.clips);
    const texts = await Promise.all([...a, ...b].map(async (x) => { const r = await fetch(x.download); assert.equal(r.status, 200); assert.match(r.headers.get('content-disposition'), /^attachment/); return r.text(); }));
    assert.equal(new Set(texts).size, texts.length);
    assert.ok(texts.every((x) => x.includes(`Practice file for ${id}`)));
    assert.equal((await fetch(a[0].download.replace(/\w+$/, 'zz'))).status, 404);
  }
  const p = await trial('PAT-101');
  assert.equal((await fetch(`${site}/files/${p.attempt}/r1`)).status, 404);
});
