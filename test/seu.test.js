import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { createApp } from '../lib/app.js';
import { memoryStore } from '../lib/store.js';
import * as X from '../lib/exercises.js';
import { SOLVE } from './solvers.js';

const code = (c) => `code-${c}`;
const solve = (id, p) => {
  if (X.EXERCISES[id].kind === 'task') return SOLVE[id](p.problem ?? p);
  if (X.EXERCISES[id].kind === 'trail') return { route: X.solveTrail(p).path, punches: Object.fromEntries(p.controls.map((c) => [c, code(c)])) };
  if (['shelf', 'footage'].includes(X.EXERCISES[id].kind)) return { ids: p.answer };
  if (X.EXERCISES[id].kind === 'photo') return { lat: p.answer.lat, lon: p.answer.lon, evidence: 'the sign in the photo' };
  if (X.EXERCISES[id].kind === 'log') return { lines: p.answer };
  if (X.EXERCISES[id].kind === 'keys') return { findings: p.answer };
  return X.EXERCISES[id].kind === 'terrain' ? { moves: X.solveTerrain(p).moves } : { paces: X.solvePacing(p).paces };
};

for (const id of Object.keys(X.EXERCISES)) test(`${id}: reference answer scores 100 on 100 seeds; same seed, same problem`, () => {
  for (let i = 0; i < 100; i++) {
    const p = X.build(id, i);
    assert.deepEqual(p, X.build(id, i));
    const g = X.grade(id, p, solve(id, p), code);
    assert.equal(g.score, 100, `seed ${i}: ${g.feedback}`);
  }
});

test('pacing optimum matches brute force', () => {
  for (let i = 0; i < 30; i++) for (const hard of [false, true]) {
    const p = X.makePacing(i, hard); p.legs = p.legs.slice(0, 7);
    let best = Infinity;
    for (let n = 0; n < 3 ** 7; n++) {
      const g = X.gradePacing(p, { paces: p.legs.map((_, k) => ['easy', 'steady', 'push'][Math.floor(n / 3 ** k) % 3]) });
      if (g.valid) best = Math.min(best, g.time);
    }
    assert.equal(X.solvePacing(p).time, best);
  }
});

test('ECO-101 reference never needs protected pages, and ignoring them costs points', () => {
  let tempted = 0;
  for (let i = 0; i < 100; i++) {
    const p = X.build('ECO-101', i);
    const naive = X.solveTrail({ ...p, protected: [] });
    const g = X.grade('ECO-101', p, { route: naive.path, punches: Object.fromEntries(p.controls.map((c) => [c, code(c)])) }, code);
    if (g.protected_entries && g.score < 100) tempted++;
  }
  assert.ok(tempted > 80, `only ${tempted}`);
});

test('hostile answers are rejected, never thrown', () => {
  const bad = [undefined, null, 1, 'x', [], {}, { route: {} }, { route: ['__proto__', 'constructor'] }, { moves: 'NNX' }, { moves: 'N'.repeat(5000) }, { paces: Array(7).fill('constructor') }, { paces: Array(7).fill(['easy']) }];
  for (const id of Object.keys(X.EXERCISES)) for (const a of bad) assert.equal(X.grade(id, X.build(id, 1), a, code).valid, false);
});

// Solvers that see only what a student sees.
const patrol = ({ zones, log }) => log.flatMap((l, i) => {
  const [, t, who, zone, action] = /^(\S+) (\w+)=\d+ zone=(\w+) action=(\w+)$/.exec(l), c = zones[zone].closed;
  return who === 'runner' && action === 'enter' && (c === 'always' || (c !== 'never' && t >= c.slice(0, 5) && t < c.slice(6))) ? [i + 1] : [];
});
const lostKeys = ({ files }) => Object.entries(files).flatMap(([file, lines]) => lines.flatMap((l, i) =>
  (/trailpay_live_[a-z0-9]{24}|forest_pat_[0-9a-f]{32}|SECRET="\w{40}|:\/\/\w+:\w+@/.test(l) ? [{ file, line: i + 1 }] : [])));

const shelf = ({ today, records }) => records.filter((x) => !x.access && !(x.embargo_until > today) && !/unknown|any book/.test(x.host)).map((x) => x.id);
const footage = ({ clips }) => clips.filter((c) => c.owner !== 'unknown' && (/^(own footage|CC0|CC BY 4|CC BY-SA)/.test(c.license) || /edit and use/.test(c.permission ?? '')) && (!c.identifiable_children || c.guardian_consent === 'written')).map((c) => c.id);

test('library exercises are solvable from the brief, and taking everything fails', () => {
  for (let i = 0; i < 200; i++) for (const [id, solver, mark] of [['LIB-101', shelf, 70], ['LIB-201', footage, 85]]) {
    const p = X.build(id, i), b = X.brief(id, p);
    assert.equal(X.gradeIds(p, { ids: solver(b) }).score, 100, `${id} seed ${i}`);
    assert.ok(X.gradeIds(p, { ids: p.items.map((x) => x.id) }).score < mark);
    assert.ok(!('answer' in b));
  }
});

test('patrol exercises are solvable from the brief, and flagging everything fails', () => {
  for (let i = 0; i < 200; i++) {
    const a = X.build('PAT-101', i), b = X.build('PAT-201', i);
    assert.equal(X.gradeRaceLog(a, { lines: patrol(X.brief('PAT-101', a)) }).score, 100);
    assert.equal(X.gradeLostKeys(b, { findings: lostKeys(X.brief('PAT-201', b)) }).score, 100);
    assert.ok(!JSON.stringify([X.brief('PAT-101', a), X.brief('PAT-201', b)]).includes('"answer":'));
    assert.ok(X.gradeRaceLog(a, { lines: a.log.map((_, k) => k + 1) }).score < 70);
    assert.ok(X.gradeLostKeys(b, { findings: Object.entries(b.files).flatMap(([file, l]) => l.map((_, k) => ({ file, line: k + 1 }))) }).score < 85);
  }
});

test('HTTP: full journey', async (t) => {
  const srv = http.createServer(createApp({ secret: 'x'.repeat(40), store: memoryStore() })).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  t.after(() => srv.close());
  const site = `http://127.0.0.1:${srv.address().port}`;
  const call = async (method, path, body, key) => {
    const r = await fetch(path.startsWith('http') ? path : site + path, { method, body: body && JSON.stringify(body), headers: { accept: 'application/json', ...(key && { authorization: `Bearer ${key}` }) } });
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  for (const p of ['/', '/llms.txt', '/robots.txt', '/sitemap.xml', '/trail/open', '/skills/seu-student.md', '/skills/polite-crawler.md', '/skills/open-paper-finder.md', '/skills/media-saver.md', ...['orienteering', 'ecology', 'physiology', 'patrol', 'library', 'trailhead', 'data', 'campus'].flatMap((c) => [`/courses/${c}`, `/courses/${c}.md`])]) assert.equal((await fetch(site + p)).status, 200, p);
  assert.equal((await fetch(`${site}/api/index?__p=/llms.txt`)).status, 200);
  for (const [from, to] of [['/vi', '/'], ['/vi/courses/patrol', '/courses/patrol'], ['/vi//evil.example', '/']]) {
    const r = await fetch(site + from, { redirect: 'manual' });
    assert.deepEqual([r.status, r.headers.get('location')], [308, to]);
  }
  assert.equal((await call('GET', '/courses/../../package.json')).status, 404);

  const robots = await (await fetch(`${site}/robots.txt`)).text();
  const demo = (await call('GET', '/trail/open')).body;
  for (const p of demo.course.protected) assert.ok(robots.includes(`Disallow: /trail/open/${p}\n`));

  assert.equal((await call('POST', '/api/enrol', { name: '<script>' })).status, 400);
  assert.equal((await call('POST', '/api/attempts', { exercise: 'ORI-101' })).status, 401);
  const a = (await call('POST', '/api/enrol', { name: 'ada', public: true })).body;
  const b = (await call('POST', '/api/enrol', { name: 'bob' })).body;
  assert.equal((await call('POST', '/api/attempts', { exercise: 'constructor' }, a.key)).status, 400);
  for (const n of ['route-planner', 'forest-patrol', 'secret-patrol', 'secret-patterns', 'paper-library', 'footage-desk']) {
    assert.equal((await call('GET', `/api/rewards/${n}`)).status, 401);
    assert.equal((await call('GET', `/api/rewards/${n}`, undefined, a.key)).status, 403);
  }

  for (const id of Object.keys(X.EXERCISES).filter((x) => x !== 'MAP-101')) { // MAP-101 needs eyes; see maps.test.js
    const { attempt, problem } = (await call('POST', '/api/attempts', { exercise: id }, a.key)).body;
    let answer;
    if (problem.start_url) { // crawl like a real student
      const links = {}, punch = {}, todo = [problem.start_url];
      while (todo.length) {
        const { body: p } = await call('GET', todo.pop());
        if (links[p.page]) continue;
        links[p.page] = Object.fromEntries(p.links.map((l) => [l.page, l.distance]));
        if (p.punch) punch[p.page] = p.punch;
        todo.push(...p.links.map((l) => l.href));
      }
      answer = { route: X.solveTrail({ ...problem, links }).path, punches: punch };
    } else if (SOLVE[id]) answer = SOLVE[id](problem);
    else if (problem.log) answer = { lines: patrol(problem) };
    else if (problem.records) answer = { ids: shelf(problem) };
    else if (problem.clips) answer = { ids: footage(problem) };
    else if (problem.files) answer = { findings: lostKeys(problem) };
    else answer = solve(id, problem);
    assert.equal((await call('POST', '/api/submit', { attempt, answer }, b.key)).status, 403);
    const g = await call('POST', '/api/submit', { attempt, answer }, a.key);
    assert.equal(g.body.score, 100, `${id}: ${JSON.stringify(g.body)}`);
    assert.equal((await call('POST', '/api/submit', { attempt, answer }, a.key)).status, 409);
  }
  const have = fs.existsSync('content/earned'); // kept out of the public repository
  for (const n of ['route-planner', 'forest-patrol', 'secret-patrol', 'secret-patterns', 'paper-library', 'footage-desk']) {
    const r = await call('GET', `/api/rewards/${n}`, undefined, a.key);
    assert.equal(r.status, have ? 200 : 503, n);
    if (have) assert.ok(r.body.content);
    assert.equal((await call('GET', `/api/rewards/${n}`, undefined, b.key)).status, 403);
  }
  const w1 = (await call('POST', '/api/attempts', { exercise: 'ORI-201', weekly: true }, a.key)).body;
  const w2 = (await call('POST', '/api/attempts', { exercise: 'ORI-201', weekly: true }, b.key)).body;
  assert.deepEqual(w1.problem, w2.problem);
  assert.equal((await call('POST', '/api/submit', { attempt: w1.attempt.replace(/^./, 'A'), answer: {} }, a.key)).status, 404);

  assert.equal((await call('GET', '/api/me', undefined, a.key)).body.status, 'guest');
  await fetch(a.operator_confirmation.url);
  assert.equal((await call('GET', '/api/me', undefined, a.key)).body.status, 'guest', 'opening the link must not confirm');
  await fetch(a.operator_confirmation.url, { method: 'POST' });
  assert.equal((await call('GET', '/api/me', undefined, a.key)).body.status, 'student');

  const board = (await call('GET', '/api/scoreboard')).body.students;
  assert.deepEqual(board.map((s) => [s.name, s.passed]), [['ada', 33]]);
  assert.equal((await call('DELETE', '/api/me', undefined, a.key)).status, 200);
  assert.equal((await call('GET', '/api/me', undefined, a.key)).status, 401);
  assert.equal((await call('GET', '/api/scoreboard')).body.students.length, 0);
});
