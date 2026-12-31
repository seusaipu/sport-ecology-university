import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as X from '../lib/exercises.js';
import { TASKS } from '../lib/trailhead.js';
import { SOLVE } from './trailhead-solvers.js';

for (const id of Object.keys(TASKS)) test(`${id} ${TASKS[id].title}: solvable from the brief on 200 seeds; lazy and hostile answers fail`, () => {
  for (let i = 0; i < 200; i++) {
    const p = X.build(id, i), b = X.brief(id, p);
    assert.deepEqual(p, X.build(id, i));
    assert.ok(!('answer' in b) && !JSON.stringify(b).includes('"ok":'), 'the brief must not give answers away');
    const g = X.grade(id, p, SOLVE[id](b));
    assert.equal(g.score, 100, `seed ${i}: ${JSON.stringify(g)}`);
    if (p.answer.ids) assert.ok(X.grade(id, p, { ids: Object.values(b).find((v) => Array.isArray(v) && v[0]?.id).map((x) => x.id) }).score < X.passMark(id), 'taking everything must fail');
    if (p.answer.fields) assert.ok(X.grade(id, p, { fields: Object.fromEntries(Object.keys(p.answer.fields).map((k) => [k, Object.values(p.answer.fields)[0]])) }).score < X.passMark(id), 'one value everywhere must fail');
    if (p.answer.best) assert.equal(X.grade(id, p, { clicks: [b.screens[b.start].find((x) => x.permanent)?.button ?? 'none'] }).score, 0);
  }
  const p = X.build(id, 1);
  for (const a of [undefined, null, [], 'x', { ids: 'x' }, { ids: [{}] }, { fields: [] }, { fields: { __proto__: 1 } }, { clicks: ['__proto__'] }, { clicks: [{}] }]) assert.equal(X.grade(id, p, a).score, 0);
});

test('every trailhead exercise names its repository in the lesson', () => {
  const md = fs.readFileSync('content/courses/trailhead.en.md', 'utf8');
  for (const [id, t] of Object.entries(TASKS)) assert.ok(md.includes(id) && md.includes(t.repo) && md.includes(t.about.replace(/\s+/g, ' ').replaceAll('|', '/')), id);
});

test('each trailhead pass earns its own skill', { skip: !fs.existsSync('content/earned') }, async () => {
  const { REWARDS } = await import('../lib/app.js');
  for (const id of Object.keys(TASKS)) {
    const mine = Object.entries(REWARDS).filter(([, r]) => r.needs === id);
    assert.equal(mine.length, 1, id);
    assert.match(fs.readFileSync(`content/earned/${mine[0][1].file}`, 'utf8'), new RegExp(`^---\\nname: ${mine[0][0]}\\ndescription: .+\\n---`));
    assert.ok(fs.readFileSync('content/courses/trailhead.en.md', 'utf8').includes(`\`${mine[0][0]}\``));
  }
});
