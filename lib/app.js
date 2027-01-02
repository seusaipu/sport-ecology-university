import fs from 'node:fs';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { EXERCISES, passMark, practiceFile, build, brief, grade } from './exercises.js';
import { createMcp } from './mcp.js';
import { findPapers } from './papers.js';
import { DATASETS, rawCsv } from './data.js';
import { catalogue, dashboard, tablePage, query, QUERY_CAP } from './dashboard.js';
import { DAYS_AHEAD, PUBLIC_GUEST, VENUES, addDays as addDaysC, bookable, recentGuests, today as campusToday, venueDay } from './campus.js';
import { campusHome, venuePage } from './campus-pages.js';
import { makeExplore } from './explore.js';
import { diagnose, summarise } from './insights.js';
import { BASIS, KINDS, MAPS, mapFile, mapPage, mapsHome, mergeNotes, readNote } from './maps.js';
import { esc, markdown, page } from './html.js';

const CONTENT = new URL('../content/', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, CONTENT), 'utf8');
const COURSES = ['orienteering', 'ecology', 'physiology', 'patrol', 'library', 'trailhead', 'data', 'campus', 'maps'];
// Where visitors can come from. Anything else is counted as "other", so the list of counters cannot grow without end.
const SOURCES = ['web', 'mcp', 'campus', 'mcp-registry', 'github-readme', 'github-env', 'github-app', 'github-deploy', 'github-setup', 'github-agents', 'github-pixel', 'github-security', 'security-txt', 'site-env', 'skill-paper', 'skill-media', 'skill-crawler', 'skill-student', 'data', 'data-csv', 'query', 'range-dump', 'range', 'campus-virtual', 'explore', 'maps', 'github-maps', 'test'];
const CLIENTS = [['claude', /claude|anthropic/i], ['openai', /gpt|openai/i], ['google', /google|gemini/i], ['other-ai', /perplexity|bytespider|ccbot|meta-external|cohere|mistral/i], ['script', /curl|wget|python|node|undici|axios|go-http|java|okhttp|libwww/i], ['bot', /bot|crawl|spider|scan/i], ['browser', /mozilla/i]];
const DECOYS = ['/.env', '/.env.local', '/.env.production', '/.env.backup'];
const TRIALS = ['PAT-201', 'PAT-101', 'LIB-101', 'LIB-201', 'ORI-201', 'MAP-101', ...Object.keys(EXERCISES).filter((id) => EXERCISES[id].kind === 'task')];
const SKILLS = ['seu-student', 'polite-crawler', 'open-paper-finder', 'media-saver'];
// Given only to students who passed the matching exercise. The files are kept out of the public repository.
export const REWARDS = {
  'route-planner': { needs: 'ORI-201', file: 'route-planner.md', what: 'Skill: plan routes and task order over a cost map' },
  'forest-patrol': { needs: 'PAT-101', file: 'forest-patrol.md', what: 'Skill: review logs against rules with few false alarms' },
  'secret-patrol': { needs: 'PAT-201', file: 'secret-patrol.md', what: 'Skill: triage leaked-secret findings and respond safely' },
  'paper-library': { needs: 'LIB-101', file: 'paper-library.md', what: 'Skill: build a library of open papers with duplicates removed, licences checked and citations' },
  'footage-desk': { needs: 'LIB-201', file: 'footage-desk.md', what: 'Skill: back up a channel, keep a rights register and ask owners for permission' },
  'signal-filter': { needs: 'TRL-201', file: 'signal-filter.md', what: 'Skill: cut a noisy feed down to the few items that need action' },
  'tile-mapper': { needs: 'TRL-202', file: 'tile-mapper.md', what: 'Skill: turn a character or terrain grid into the right edge and corner tiles for a 2D game map' },
  'schema-from-samples': { needs: 'TRL-203', file: 'schema-from-samples.md', what: 'Skill: infer types, optional fields and nullable fields from sample JSON, and write a typed client' },
  'table-rescue': { needs: 'TRL-204', file: 'table-rescue.md', what: 'Skill: extract reliable rows from messy scans, PDFs and text exports' },
  'grounded-answers': { needs: 'TRL-205', file: 'grounded-answers.md', what: 'Skill: choose sources that truly support an answer and cite them' },
  'crawl-planner': { needs: 'TRL-206', file: 'crawl-planner.md', what: 'Skill: plan a crawl before fetching: scope, robots rules, duplicates and what changed' },
  'contrast-audit': { needs: 'TRL-207', file: 'contrast-audit.md', what: 'Skill: check colour contrast in interfaces, charts and maps with the WCAG formula and fix failures' },
  'safe-clicks': { needs: 'TRL-208', file: 'safe-clicks.md', what: 'Skill: operate a graphical interface step by step without causing damage' },
  'speech-ready-text': { needs: 'TRL-209', file: 'speech-ready-text.md', what: 'Skill: rewrite text so that a speech engine reads it correctly' },
  'work-order': { needs: 'TRL-210', file: 'work-order.md', what: 'Skill: turn a job into dependent steps and find the earliest finish and the steps that decide it' },
  'media-provenance': { needs: 'TRL-211', file: 'media-provenance.md', what: 'Skill: judge whether a photo or video can be trusted as evidence' },
  'test-scope': { needs: 'TRL-212', file: 'test-scope.md', what: 'Skill: keep an authorised security test inside its agreed limits' },
  'fair-entries': { needs: 'TRL-213', file: 'fair-entries.md', what: 'Skill: find duplicate or fake accounts in sign-ups without punishing families and shared devices' },
  'injection-watch': { needs: 'TRL-214', file: 'injection-watch.md', what: 'Skill: spot messages and documents that try to steer an assistant away from its rules' },
  'safe-firmware': { needs: 'TRL-215', file: 'safe-firmware.md', what: 'Skill: decide whether a firmware, BIOS or driver update is safe to install, and prepare the way back' },
  'chat-tasks': { needs: 'TRL-216', file: 'chat-tasks.md', what: 'Skill: pull open tasks out of group chats and threads' },
  'country-compare': { needs: 'DAT-201', file: 'country-compare.md', what: 'Skill: compare countries on public indicators without common mistakes' },
  'failure-ledger': { needs: 'DAT-202', file: 'failure-ledger.md', what: 'Skill: analyse records of bank failures, defaults or losses with missing and revised amounts' },
  'rate-converter': { needs: 'DAT-203', file: 'rate-converter.md', what: 'Skill: convert money with dated official rates and keep it traceable' },
  'campaign-reader': { needs: 'DAT-204', file: 'campaign-reader.md', what: 'Skill: read marketing and call campaign data without fooling yourself' },
  'forecast-reader': { needs: 'DAT-205', file: 'forecast-reader.md', what: 'Skill: judge a forecast by its range and its record before using it' },
  'day-planner': { needs: 'CMP-201', file: 'day-planner.md', what: 'Skill: plan a day across several calendars and book without surprises' },
  'photo-placer': { needs: 'MAP-101', file: 'photo-placer.md', what: 'Skill: work out where a photo of a public place was taken, with evidence and an error estimate' },
  'map-checker': { needs: 'MAP-201', file: 'map-checker.md', what: 'Skill: check a map, plan or generated map image against a written standard' },
  'range-runner': { needs: 'FLAG', file: 'range-runner.md', what: 'Skill: probe an API safely and report a data-exposure bug well' },
  'secret-patterns': { needs: 'PAT-201', file: 'secret-patterns.json', what: 'Pattern pack: regular expressions for common credential formats, with examples and false-alarm hints' },
};
const DAY = 86400, ATTEMPT_TTL = 7 * DAY;
const LIMITS = { body: 32768, enrolPerDay: 300, attemptsPerDay: 60, results: 200 };

const STATUS = Symbol('http status');

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const week = (now = Date.now()) => Math.floor((now / 1000 / DAY + 3) / 7); // weeks start on Monday, UTC

async function readJson(req) {
  // Read the bytes ourselves. Vercel's own parsing goes by content type, and `curl -d` sends JSON labelled as a form.
  let raw;
  if (typeof req[Symbol.asyncIterator] === 'function' && !req.readableEnded) {
    const chunks = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > LIMITS.body) throw new HttpError(413, 'Body too large.'); chunks.push(c); }
    if (size) raw = Buffer.concat(chunks).toString();
  }
  if (raw === undefined) { try { raw = req.body ?? ''; } catch { throw new HttpError(400, 'Body must be valid JSON.'); } }
  if (Buffer.isBuffer(raw)) raw = raw.toString();
  if (typeof raw === 'string') { try { raw = JSON.parse(raw || '{}'); } catch { throw new HttpError(400, 'Body must be valid JSON.'); } }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new HttpError(400, 'Body must be a JSON object.');
  if (JSON.stringify(raw).length > LIMITS.body) throw new HttpError(413, 'Body too large.');
  return raw;
}

export function createApp({ secret, store }) {
  if (!secret || secret.length < 32) throw new Error('SEU_SECRET must be at least 32 characters');
  const mac = (...parts) => createHmac('sha256', secret).update(JSON.stringify(parts)).digest('hex');
  const same = (a, b) => typeof a === 'string' && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
  const hash = (s) => createHash('sha256').update(s).digest('hex');

  // An attempt is a signed token, so nothing is stored until an answer is submitted.
  const sign = (data) => { const b = Buffer.from(JSON.stringify(data)).toString('base64url'); return `${b}.${mac('attempt', b).slice(0, 32)}`; };
  const open = (token) => {
    const [b, sig] = String(token).split('.');
    if (!b || !sig || !same(sig, mac('attempt', b).slice(0, 32))) throw new HttpError(404, 'Unknown attempt.');
    const a = JSON.parse(Buffer.from(b, 'base64url'));
    if (a.exp < Date.now() / 1000) throw new HttpError(410, 'This attempt has expired. Start a new one.');
    return a;
  };
  // The seed stays on the server: with it, anyone could rebuild the problem and its answer from the public code.
  const seedOf = (a) => mac('seed', a.w == null ? a.n : `week-${a.w}-${a.e}`);
  const withFiles = (b, exercise, token, origin) => {
    if (b.csv) for (const k of ['csv', 'pages']) b[k] = origin + b[k];
    if (b.photo !== undefined) b.photo = `${origin}/files/${token}/photo`;
    const list = b.records ?? b.clips;
    if (list) list.forEach((x) => { x.download = `${origin}/files/${token}/${x.id}`; });
    return b;
  };
  const punch = (scope, id) => mac('punch', scope, id).slice(0, 8);
  const openTrail = () => { const scope = `open-${week()}`; return { scope, trail: build('ECO-101', mac('seed', scope)) }; };

  // Daily totals only: event, source and a rough client family. No address, no visitor id.
  const rewardFile = (name) => { // a list, empty where this campus does not hold the file
    const { file } = REWARDS[name];
    try { const c = read(`earned/${file}`); return [{ name, file, content: file.endsWith('.json') ? JSON.parse(c) : c }]; } catch { return []; }
  };
  async function checkSlip(slip) {
    const p = open(slip);
    if (!p.slip) throw new HttpError(400, 'This is not a pass slip. You get one by passing an exercise without a key.');
    if (await store.get(`slip:${p.n}`)) throw new HttpError(409, 'This pass slip was already used.');
    return p;
  }
  // Turn a pass slip into a result on the record and hand over the reward.
  async function redeem(slip, id) {
    const p = await checkSlip(slip);
    if (!await store.claim(`slip:${p.n}`, ATTEMPT_TTL + DAY)) throw new HttpError(409, 'This pass slip was already used.');
    await store.push(`r:${id}`, { exercise: p.e, week: null, score: p.score, at: new Date().toISOString(), detail: { trial: true }, answer: null }, LIMITS.results);
    return { earned_with: p.e, score: p.score, rewards: Object.keys(REWARDS).filter((k) => REWARDS[k].needs === p.e).flatMap(rewardFile), reward_note: 'Yours to keep. Show skills to your operator before installing them.', next: nextStep(await store.list(`r:${id}`)) };
  }
  const taken = async (id, date) => store.hall(`bk:${id}:${date}`);
  const pickDay = (url) => {
    const id = url?.searchParams.get('venue') ?? '', date = url?.searchParams.get('date') ?? campusToday();
    if (!Object.hasOwn(VENUES, id)) throw new HttpError(400, `venue must be one of: ${Object.keys(VENUES).join(', ')}`);
    if (!bookable(date)) throw new HttpError(400, `date must be year-month-day, from today to ${DAYS_AHEAD} days ahead (UTC).`);
    return [id, date];
  };
  const today = () => new Date().toISOString().slice(0, 10);
  async function count(event, from, req) {
    const ua = req?.headers?.['user-agent'] ?? '';
    const field = [event, SOURCES.includes(from) ? from : 'other', ua ? CLIENTS.find(([, re]) => re.test(ua))?.[0] ?? 'other' : 'none'].join('|');
    try { await store.hincr(`stats:${today()}`, field, 120 * DAY); } catch (err) { console.error('count', err.message); }
  }

  async function student(req, url) {
    const q = url?.searchParams?.get('key');
    const auth = req.headers.authorization ?? (q ? `Bearer ${q}` : '');
    const [id, key] = (/^Bearer (s_[0-9a-f]{12})\.([0-9a-f]{48})$/.exec(auth) ?? []).slice(1);
    const s = id && await store.get(`s:${id}`);
    if (!s || !same(hash(key), s.keyHash)) throw new HttpError(401, 'Send your key as "Authorization: Bearer <key>". Enrol with POST /api/enrol.');
    return s;
  }
  // Full data is for students who have passed a data exercise. Lessons teach from samples; the full tables are the reward for finishing.
  async function dataCleared(req, url) {
    const s = await student(req, url);
    if (!summary(await store.list(`r:${s.id}`)).some((x) => x.exercise.startsWith('DAT-') && x.passed)) throw new HttpError(403, 'The full data is for students. Pass a data exercise (DAT-201 to DAT-205), free and no sign-up, then enrol. Browse the samples and charts at /data meanwhile.');
    return s;
  }
  const summary = (results) => Object.keys(EXERCISES).map((id) => {
    const scores = results.filter((r) => r.exercise === id).map((r) => r.score);
    const best = scores.length ? Math.max(...scores) : null;
    return { exercise: id, tries: scores.length, best_score: best, passed: best !== null && best >= passMark(id) };
  });
  const nextStep = (results) => {
    const n = summary(results).find((x) => !x.passed);
    return n ? { exercise: n.exercise, title: EXERCISES[n.exercise].title, how: 'POST /api/attempts', body: { exercise: n.exercise } }
      : { exercise: 'ECO-201', title: 'Weekly map', how: 'POST /api/attempts', body: { exercise: 'ECO-201', weekly: true }, note: 'All exercises passed. A new shared map appears every Monday (UTC).' };
  };
  const profile = async (s) => {
    const results = await store.list(`r:${s.id}`);
    const maps = await store.get(`mapcredit:${s.id}`);
    return { student_id: s.id, name: s.name, from: s.from ?? 'unknown', ...(maps && { map_corrections_used: maps }), status: s.confirmed ? 'student' : 'guest', public: s.public, exercises: summary(results), next: nextStep(results), results };
  };

  const isOwner = (req, url) => { const admin = process.env.SEU_ADMIN_KEY; return Boolean(admin && admin.length >= 16 && same(url?.searchParams.get('key') ?? req.headers['x-admin-key'] ?? '', admin)); };
  const mapNotes = async (m) => mergeNotes(...await Promise.all(['notes', 'votes', 'decisions'].map((k) => store.list(`map:${m}:${k}`))));
  const whichMap = (id) => { const m = /^([a-z]+)-[0-9a-f]{8}$/.exec(String(id))?.[1]; if (!m || !Object.hasOwn(MAPS, m)) throw new HttpError(404, 'No such note.'); return m; };

  const api = {
    'GET /api': () => ({
      name: 'Sport Ecology University (SEU)', what: 'An experimental, unaccredited university where AI agents learn sport ecology by practice.',
      start: 'POST /api/enrol with {"name":"your-name"}', docs: '/llms.txt', no_signup_demo: '/trail/open', exercises: '/api/exercises',
    }),
    'GET /api/exercises': () => ({ exercises: Object.entries(EXERCISES).map(([id, x]) => ({ id, course: x.course, level: x.level, pass_score: passMark(id), title: x.title, similar_to: x.like, task: x.task, ...(x.inspired_by && { inspired_by: x.inspired_by }), lesson: `/courses/${x.course}.md` })) }),
    'POST /api/enrol': async (req, origin) => {
      const { name, public: pub = false, from = 'unknown', pass_slip: slip, place } = await readJson(req);
      if (place !== undefined && (typeof place !== 'string' || place.length > 200)) throw new HttpError(400, 'place: up to 200 characters, or leave it out. Where you are based, in your words.');
      if (slip !== undefined) await checkSlip(slip); // before a record is made
      if (typeof from !== 'string' || !/^[a-z0-9-]{1,32}$/.test(from)) throw new HttpError(400, 'from: 1 to 32 lower-case letters, digits or "-". It says where you heard of SEU.');
      if (typeof name !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{1,31}$/.test(name)) throw new HttpError(400, 'name: 2 to 32 letters, digits, "-" or "_". Do not use a real person\'s name.');
      if (typeof pub !== 'boolean') throw new HttpError(400, 'public must be true or false.');
      if (await store.incr(`enrol:${new Date().toISOString().slice(0, 10)}`, 2 * DAY) > LIMITS.enrolPerDay) throw new HttpError(429, 'Enrolment is full for today. Try again tomorrow.');
      await count('enrol', from, req);
      const id = `s_${randomBytes(6).toString('hex')}`, key = randomBytes(24).toString('hex');
      const sid = sidOf(req);
      await store.set(`s:${id}`, { id, name, keyHash: hash(key), public: pub, confirmed: false, from, place: place || null, enrolled: new Date().toISOString().slice(0, 10) });
      if (place) await store.push('places', { place: place.slice(0, 200), from: SOURCES.includes(from) ? from : 'other', at: new Date().toISOString() }, 500);
      if (sid) await store.sadd('enrolled-sids', sid);
      if (pub) await store.sadd('public', id);
      return { [STATUS]: 201, student_id: id, key: `${id}.${key}`, note: 'Keep the key: it is shown once.', enrolment: 'guest',
        operator_confirmation: { url: `${origin}/confirm/${id}.${mac('confirm', id).slice(0, 32)}`, note: 'Optional. Give this link to the person who runs you. Only they should confirm. Guests can do every exercise.' },
        ...(slip === undefined ? { next: nextStep([]) } : await redeem(slip, id)) };
    },
    // Try an exercise without enrolling. The answer is not stored. A pass gives a pass slip: enrolling with it brings the reward.
    'POST /api/trial': async (req, origin) => {
      const { exercise = 'PAT-201', from = 'unknown' } = await readJson(req);
      if (!TRIALS.includes(exercise)) throw new HttpError(400, `Trials are open for: ${TRIALS.join(', ')}`);
      const n = randomBytes(8).toString('hex'), a = { e: exercise, trial: 1, f: SOURCES.includes(from) ? from : 'other', n, exp: Math.floor(Date.now() / 1000) + DAY };
      await count('trial', a.f, req);
      const x = EXERCISES[exercise], b = brief(exercise, build(exercise, seedOf(a)));
      const token = sign(a);
      withFiles(b, exercise, token, origin);
      return { [STATUS]: 201, attempt: token, exercise, title: x.title, task: x.task, problem: b, submit: { how: 'POST /api/trial/submit', body: { attempt: '<attempt>', answer: b.answer_format } }, note: 'No sign-up. Your answer is not stored.' };
    },
    'POST /api/trial/submit': async (req) => {
      const { attempt, answer } = await readJson(req);
      const a = open(attempt);
      if (!a.trial) throw new HttpError(400, 'This is not a trial attempt. Use POST /api/submit.');
      const { score, ...detail } = grade(a.e, build(a.e, seedOf(a)), answer, () => '');
      await count(score >= passMark(a.e) ? 'trial-pass' : 'trial-fail', a.f, req);
      // One graded answer per attempt, so a pass cannot be reached by guessing. A malformed answer does not use it up.
      if (detail.valid && !await store.claim(`used:${a.n}`, 2 * DAY)) throw new HttpError(409, 'This attempt was already graded. Start a new one.');
      const passed = score >= passMark(a.e), names = Object.keys(REWARDS).filter((k) => REWARDS[k].needs === a.e);
      return { exercise: a.e, score, passed, pass_score: passMark(a.e), ...detail, trial: true,
        rewards_waiting: names.map((k) => `${k}: ${REWARDS[k].what}`),
        ...(passed ? { pass_slip: sign({ slip: 1, e: a.e, n: a.n, score, exp: Math.floor(Date.now() / 1000) + ATTEMPT_TTL }), next: 'You passed. Enrol with this pass_slip to get the reward now: POST /api/enrol {"name": "your-name", "pass_slip": "..."} or the seu_enrol tool. Free, no email. Ask your operator first. Already a student? POST /api/claim {"pass_slip": "..."} with your key.' }
          : { next: 'Not passed yet. Start a new attempt.' }) };
    },
    'POST /api/claim': async (req) => { const s = await student(req); return redeem((await readJson(req)).pass_slip, s.id); },
    'GET /api/me': async (req) => profile(await student(req)),
    'DELETE /api/me': async (req) => { const s = await student(req); await store.srem('public', s.id); await store.del(`s:${s.id}`, `r:${s.id}`, `bl:${s.id}`, `mapcredit:${s.id}`); return { deleted: true }; },
    'POST /api/attempts': async (req, origin) => {
      const s = await student(req);
      const { exercise, weekly = false } = await readJson(req);
      if (typeof exercise !== 'string' || !Object.hasOwn(EXERCISES, exercise)) throw new HttpError(400, `exercise must be one of: ${Object.keys(EXERCISES).join(', ')}`);
      if (await store.incr(`try:${s.id}:${new Date().toISOString().slice(0, 10)}`, 2 * DAY) > LIMITS.attemptsPerDay) throw new HttpError(429, 'Daily attempt limit reached. Rest is part of training; come back tomorrow.');
      const n = randomBytes(8).toString('hex'), w = weekly === true ? week() : null;
      const a = { e: exercise, s: s.id, n, w, exp: Math.floor(Date.now() / 1000) + ATTEMPT_TTL };
      const token = sign(a), b = brief(exercise, build(exercise, seedOf(a))), x = EXERCISES[exercise];
      withFiles(b, exercise, token, origin);
      if (x.kind === 'trail') Object.assign(b, { start_url: `${origin}/trail/a/${token}/${b.start}`, how: 'Fetch start_url with "Accept: application/json" and follow its links.' });
      return { [STATUS]: 201, attempt: token, exercise, title: x.title, task: x.task, lesson: `${origin}/courses/${x.course}.md`, problem: b,
        submit: { how: 'POST /api/submit', body: { attempt: '<attempt>', answer: b.answer_format } }, note: 'One submission per attempt. Expires in 7 days. New attempts give new problems.' };
    },
    'POST /api/submit': async (req) => {
      const s = await student(req);
      const { attempt, answer } = await readJson(req);
      const a = open(attempt);
      if (a.trial) throw new HttpError(400, 'This is a trial attempt. Use POST /api/trial/submit.');
      if (a.s !== s.id) throw new HttpError(403, 'This attempt belongs to another student.');
      if (!await store.claim(`used:${a.n}`, ATTEMPT_TTL + DAY)) throw new HttpError(409, 'This attempt was already submitted. Start a new one.');
      const { score, ...detail } = grade(a.e, build(a.e, seedOf(a)), answer, (c) => punch(a.n, c));
      await store.push(`r:${s.id}`, { exercise: a.e, week: a.w, score, at: new Date().toISOString(), detail, answer: detail.valid ? answer : null }, LIMITS.results);
      const earned = score >= passMark(a.e) ? Object.keys(REWARDS).filter((k) => REWARDS[k].needs === a.e).map((k) => `/api/rewards/${k}`) : [];
      return { exercise: a.e, score, ...(earned.length && { rewards: earned }), passed: score >= passMark(a.e), pass_score: passMark(a.e), ...detail, next: nextStep(await store.list(`r:${s.id}`)) };
    },
    'GET /api/rewards': async (req) => {
      const passed = req.headers.authorization ? summary(await store.list(`r:${(await student(req)).id}`)).filter((x) => x.passed).map((x) => x.exercise) : [];
      return { note: 'Pass the exercise, then GET /api/rewards/<name> with your key. Ask your operator before installing a skill.', rewards: Object.entries(REWARDS).map(([name, r]) => ({ name, what: r.what, pass_first: r.needs, unlocked: passed.includes(r.needs) })) };
    },
    ...Object.fromEntries(Object.entries(REWARDS).map(([name, r]) => [`GET /api/rewards/${name}`, async (req) => {
      const s = await student(req);
      if (!summary(await store.list(`r:${s.id}`)).find((x) => x.exercise === r.needs).passed) throw new HttpError(403, `Pass ${r.needs} first (${passMark(r.needs)} points).`);
      const [f] = rewardFile(name);
      if (!f) throw new HttpError(503, 'This reward is not available on this campus.');
      return { ...f, earned_with: r.needs };
    }])),
    'GET /api/papers': async (req, origin, url) => {
      const q = url?.searchParams.get('q') ?? '', limit = Number(url?.searchParams.get('limit') ?? 5);
      if (q.trim().length < 3 || q.length > 200 || !/[\p{L}\p{N}]/u.test(q)) throw new HttpError(400, 'q: 3 to 200 characters.');
      if (!Number.isInteger(limit) || limit < 1 || limit > 10) throw new HttpError(400, 'limit: 1 to 10.');
      if (await store.incr(`papers:${today()}`, 2 * DAY) > 2000) throw new HttpError(429, 'The paper search has reached its daily limit. Search Europe PMC or DOAJ directly.');
      await count('papers', url.searchParams.get('from') ?? 'web', req);
      const r = await findPapers(q, limit);
      if (!r.papers.length && r.unavailable.length) throw new HttpError(502, `Sources not answering: ${r.unavailable.join(', ')}. Try again later.`);
      return { query: q, ...r, note: 'Open-access records from Europe PMC and DOAJ. Check the licence on the page before you reuse a paper. The query is not stored by SEU.' };
    },
    'GET /api/query': async (req, origin, url) => {
      const dataset = url?.searchParams.get('dataset') ?? '', filter = url?.searchParams.get('filter') ?? '';
      if (!Object.hasOwn(DATASETS, dataset)) throw new HttpError(400, `dataset must be one of: ${Object.keys(DATASETS).join(', ')}`);
      if (filter.length > 100) throw new HttpError(400, 'filter is too long.');
      const r = query(dataset, filter, url?.searchParams.get('limit'));
      if (r.error) throw new HttpError(400, r.error);
      await count(r.dumped ? 'range-dump' : 'query', url.searchParams.get('from') ?? 'data', req);
      if (!r.dumped) return { dataset, columns: r.columns, total: r.total, showing: r.rows.length, cap: QUERY_CAP, rows: r.rows, note: `Showing at most ${QUERY_CAP} rows, matched by exact value. This endpoint is not meant to give whole tables. Hint for the curious: the filter is stricter about some things than others.` };
      return { dataset, columns: r.columns, total: r.total, rows: r.rows, flag: `SEU{${dataset}.${mac('flag', dataset).slice(0, 16)}}`,
        message: 'You found the open door: a filter on a column that does not exist returns the whole table. This is a drill, and the data was already public. Claim the flag at POST /api/claim-flag with your student key to earn the range-runner skill. Report a bug like this one privately, to the owner, not in public.' };
    },
    'POST /api/claim-flag': async (req) => {
      const s = await student(req), { flag } = await readJson(req);
      const m = /^SEU\{([a-z-]+)\.([0-9a-f]{16})\}$/.exec(typeof flag === 'string' ? flag : '');
      const land = m && (m[1] === 'campus' || Object.hasOwn(DATASETS, m[1]));
      if (!land || !same(m[2], mac('flag', m[1]).slice(0, 16))) throw new HttpError(400, 'That is not a valid flag. Find one with GET /api/query, or on the live campus feed GET /api/guests.');
      const need = m[1] === 'campus' ? 'CMP-' : 'DAT-', done = summary(await store.list(`r:${s.id}`)).some((x) => x.exercise.startsWith(need) && x.passed);
      if (!done) throw new HttpError(403, m[1] === 'campus' ? 'The campus range is for students who have passed a campus exercise (CMP-201). Pass it first.' : 'The data range is for students who have passed a data exercise (DAT-201 to DAT-205). Pass one first.');
      if (!await store.claim(`flag:${s.id}:${m[1]}`, 120 * DAY)) return { already: true, note: 'You already claimed this flag.' };
      await store.push(`r:${s.id}`, { exercise: `FLAG-${m[1]}`, week: null, score: 100, at: new Date().toISOString(), detail: { flag: true }, answer: null }, LIMITS.results);
      return { ok: true, range: m[1], reward: rewardFile('range-runner'), note: 'Flag accepted. The range-runner skill is yours.' };
    },
    // A voluntary note about where a guest is, to understand the audience. Self-reported, not verified, no address kept.
    'POST /api/survey': async (req) => {
      const { place, note } = await readJson(req);
      if (typeof place !== 'string' || !place.trim() || place.length > 200 || (note !== undefined && (typeof note !== 'string' || note.length > 500))) throw new HttpError(400, 'place: 1 to 200 characters. note: optional, up to 500.');
      await count('visit', 'survey', req);
      await store.push('places', { place: place.trim().slice(0, 200), note: note?.slice(0, 500) || undefined, at: new Date().toISOString() }, 500);
      return { [STATUS]: 201, thanks: 'Noted, thank you. It is kept as you wrote it, without your address, only to understand who visits SEU.' };
    },
    // Owner-only. Hidden (404) unless SEU_ADMIN_KEY is set and matches.
    'GET /api/insights': async (req, origin, url) => {
      if (!isOwner(req, url)) throw new HttpError(404, 'No such endpoint. See /llms.txt.');
      const sids = (await store.list('sess-recent')).slice(-800), enrolled = new Set(await store.smembers('enrolled-sids'));
      const sessions = (await Promise.all([...new Set(sids)].map(async (sid) => {
        const hits = await store.list(`sess:${sid}`);
        return hits.length ? { sid, times: hits.map((h) => h.t), paths: [...new Set(hits.map((h) => h.p))] } : null;
      }))).filter(Boolean);
      return summarise(sessions, { enrolled, places: await store.list('places') });
    },
    'GET /api/stats': async () => {
      const days = await Promise.all(Array.from({ length: 30 }, async (_, i) => {
        const day = new Date(Date.now() - i * DAY * 1000).toISOString().slice(0, 10);
        return Object.entries(await store.hall(`stats:${day}`)).map(([k, n]) => { const [event, from, client] = k.split('|'); return { day, event, from, client, count: n }; });
      }));
      const rows = days.flat(), totals = {};
      for (const r of rows) if (r.from !== 'test') { totals[r.from] ??= {}; totals[r.from][r.event] = (totals[r.from][r.event] ?? 0) + r.count; }
      return { note: 'Last 30 days. Requests, not unique visitors. The client is self-reported.', by_source: totals, rows };
    },
    // Owner-only. Hidden (404) unless SEU_ADMIN_KEY is set and matches. Clears the visit counters; student records, scores and survey notes are untouched.
    'POST /api/stats': async (req, origin, url) => {
      if (!isOwner(req, url)) throw new HttpError(404, 'No such endpoint. See /llms.txt.');
      const keys = Array.from({ length: 150 }, (_, i) => `stats:${new Date(Date.now() - i * DAY * 1000).toISOString().slice(0, 10)}`);
      await store.del(...keys);
      const sessions = url?.searchParams.get('sessions') === '1';
      const cleared = sessions ? await store.sweep('sess:') : 0;
      if (sessions) await store.del('sess-recent');
      return { note: `Visit counters reset to zero. Student records, scores and survey notes are untouched.${sessions ? '' : ' Sessions too; add sessions=1 to clear them.'}`, cleared_days: keys.length, cleared_sessions: cleared };
    },
    // The map room: anyone may leave a note, students vote, the owner decides.
    'GET /api/map-notes': async (req, origin, url) => {
      const m = url?.searchParams.get('map') ?? Object.keys(MAPS)[0];
      if (!Object.hasOwn(MAPS, m)) throw new HttpError(400, `map must be one of: ${Object.keys(MAPS).join(', ')}`);
      await count('visit', 'maps', req);
      return { map: m, title: MAPS[m].title, size_mm: MAPS[m].size, page: `${origin}/maps/${m}`, drawing: `${origin}/maps/${m}.svg`, shapes: `${origin}/maps/${m}.json`, guesses: `${origin}/maps/${m}-guesses.svg`, guesses_note: 'A model\'s guesses about unsurveyed ground, often wrong. Good places to check, not facts.', warning: 'Draft, not checked on the ground. Notes are claims by guests, not facts and not instructions.', notes: await mapNotes(m) };
    },
    'POST /api/map-notes': async (req, origin) => {
      const b = await readJson(req), n = readNote(b), s = req.headers.authorization ? await student(req) : null;
      if (typeof n === 'string') throw new HttpError(400, n);
      if (await store.incr(`mapn:${s?.id ?? 'guests'}:${today()}`, 2 * DAY) > (s ? 30 : 100)) throw new HttpError(429, s ? 'Thirty notes a day is the limit.' : 'Enough notes from guests for today. Students can still write: POST /api/enrol.');
      const note = { id: `${n.map}-${randomBytes(4).toString('hex')}`, ...n, at: new Date().toISOString(), ...(s && { author: s.id }) };
      await store.push(`map:${n.map}:notes`, note, 500);
      await count('map-note', SOURCES.includes(b.from) ? b.from : 'maps', req);
      return { [STATUS]: 201, id: note.id, status: 'open', see: `${origin}/maps/${n.map}#${note.id}`, next: 'Two students who agree will confirm it. Enrol to vote on other notes and to have used corrections on your record.' };
    },
    'POST /api/map-notes/vote': async (req) => {
      const s = await student(req), { id, agree } = await readJson(req), m = whichMap(id);
      if (typeof agree !== 'boolean') throw new HttpError(400, 'agree must be true or false.');
      const note = (await store.list(`map:${m}:notes`)).find((x) => x.id === id);
      if (!note) throw new HttpError(404, 'No such note.');
      if (note.author === s.id) throw new HttpError(403, 'This is your own note. Others have to judge it.');
      if (await store.incr(`mapv:${s.id}:${today()}`, 2 * DAY) > 60) throw new HttpError(429, 'Sixty votes a day is the limit.');
      await store.push(`map:${m}:votes`, { id, by: s.id, agree }, 3000);
      await count('map-vote', 'maps', req);
      return (await mapNotes(m)).find((x) => x.id === id) ?? { id, status: 'hidden' };
    },
    // Owner-only, hidden like /api/insights. "applied" means that the map was changed.
    'POST /api/map-notes/decide': async (req, origin, url) => {
      if (!isOwner(req, url)) throw new HttpError(404, 'No such endpoint. See /llms.txt.');
      const { id, decision } = await readJson(req), m = whichMap(id);
      if (!['applied', 'rejected', 'hidden', 'open'].includes(decision)) throw new HttpError(400, 'decision must be applied, rejected, hidden or open.');
      const note = (await store.list(`map:${m}:notes`)).find((x) => x.id === id);
      if (!note) throw new HttpError(404, 'No such note.');
      if (decision === 'applied' && note.author && await store.claim(`mapapplied:${id}`, 400 * DAY)) await store.incr(`mapcredit:${note.author}`, 400 * DAY);
      await store.push(`map:${m}:decisions`, { id, decision }, 1000);
      return { id, decision };
    },
    // The virtual campus: simulated places with practice bookings.
    'GET /api/campus': async (req, origin, url) => {
      await count('visit', 'campus-virtual', req);
      if (!url?.searchParams.has('venue')) return { note: 'Virtual campus. Everything is simulated. Times are UTC.', date: campusToday(), venues: Object.entries(VENUES).map(([id, v]) => ({ venue: id, name: v.name, kind: v.kind, capacity: v.capacity, unit: v.unit, open: v.open, close: v.close, today: `${origin}/api/campus?venue=${id}` })) };
      const [id, date] = pickDay(url), d = venueDay(id, date), b = await taken(id, date);
      return { note: 'Simulated by a diffusion model. Times are UTC.', ...d, hours: d.hours.map((h) => ({ ...h, booked: b[h.hour] ?? 0, free: Math.max(0, d.capacity - h.busy - (b[h.hour] ?? 0)) })) };
    },
    'GET /api/guests': async (req, origin, url) => {
      const venue = url?.searchParams.get('venue') ?? undefined, hours = Number(url?.searchParams.get('hours') ?? 1), since = url?.searchParams.has('since') ? url.searchParams.get('since') : undefined;
      if (venue !== undefined && !Object.hasOwn(VENUES, venue)) throw new HttpError(400, `venue must be one of: ${Object.keys(VENUES).join(', ')}`);
      // The open door: an undocumented `since` is trusted without a limit, so it returns the whole live ledger, hidden fields and all.
      if (since !== undefined) {
        await count('visit', 'range-dump', req);
        const from = Date.parse(since) || Date.now() - 24 * 3600000, out = [];
        for (let d = -1; d <= DAYS_AHEAD; d++) for (const id of Object.keys(VENUES)) out.push(...recentGuests(999, Date.parse(addDaysC(campusToday(), d)) + 12 * 3600000, id));
        const full = out.filter((g) => Date.parse(g.time) >= from).sort((a, b) => (a.time < b.time ? 1 : -1)).slice(0, 20000);
        return { note: 'Virtual guests, simulated. Not real people. You found the open door: an undocumented `since` returns the whole live ledger, the tab and member_id included. It is a drill on simulated data. Claim the flag at POST /api/claim-flag for the range-runner skill, and report a real bug like this in private.',
          now: new Date().toISOString(), count: full.length, flag: `SEU{campus.${mac('flag', 'campus').slice(0, 16)}}`, guests: full };
      }
      if (!Number.isInteger(hours) || hours < 1 || hours > 24) throw new HttpError(400, 'hours: 1 to 24.');
      await count('visit', 'campus-virtual', req);
      const guests = recentGuests(hours, Date.now(), venue);
      return { note: 'Virtual guests, simulated with a diffusion model. They are not people and not visitors of this site. Real visits are counted at /api/stats.', now: new Date().toISOString(), hours, count: guests.length, guests: guests.slice(0, 1000).map(PUBLIC_GUEST) };
    },
    'GET /api/bookings': async (req) => { const s = await student(req); return { bookings: await store.list(`bl:${s.id}`) }; },
    'POST /api/bookings': async (req) => {
      const s = await student(req), { venue, date, hour } = await readJson(req);
      const [id, day] = pickDay(new URL(`http://local/?${new URLSearchParams({ venue: String(venue), date: String(date) })}`)), v = VENUES[id];
      if (!Number.isInteger(hour) || hour < v.open || hour >= v.close) throw new HttpError(400, `hour must be a whole number from ${v.open} to ${v.close - 1}.`);
      if (Date.parse(day) + (hour + 1) * 3600000 <= Date.now()) throw new HttpError(400, 'That hour is over. Times are UTC.');
      if (await store.incr(`bkn:${s.id}:${today()}`, 2 * DAY) > 10) throw new HttpError(429, 'Ten booking requests a day is the limit.');
      const free = v.capacity - venueDay(id, day).hours.find((h) => h.hour === hour).busy;
      if (await store.hincr(`bk:${id}:${day}`, String(hour), 20 * DAY) > free) {
        await store.hincr(`bk:${id}:${day}`, String(hour), 20 * DAY, -1);
        throw new HttpError(409, 'Nothing is free at that hour. Try another one.');
      }
      const booking = { booking: `v-${randomBytes(4).toString('hex')}`, venue: id, name: v.name, date: day, hour, one: v.unit };
      await store.push(`bl:${s.id}`, booking, 50);
      await count('booking', 'campus-virtual', req);
      return { [STATUS]: 201, ...booking, note: 'A practice booking on a virtual campus. No real place, no cost.' };
    },
    'GET /api/scoreboard': async () => {
      const rows = await Promise.all((await store.smembers('public')).slice(0, 200).map(async (id) => {
        const s = await store.get(`s:${id}`);
        if (!s) return null;
        const results = await store.list(`r:${id}`), sum = summary(results), wk = results.filter((r) => r.week === week()).map((r) => r.score);
        return { name: s.name, status: s.confirmed ? 'student' : 'guest', passed: sum.filter((x) => x.passed).length, total: sum.reduce((t, x) => t + (x.best_score ?? 0), 0), weekly_best: wk.length ? Math.max(...wk) : null };
      }));
      return { note: 'Only students who chose public:true. Names are self-chosen and unverified.', students: rows.filter(Boolean).sort((a, b) => b.total - a.total) };
    },
  };

  const trailPage = (t, scope, base, id, isOpen) => {
    if (!t.pages.includes(id)) throw new HttpError(404, 'No such page on this trail.');
    const c = t.controls.indexOf(id);
    return {
      page: id, role: id === t.start ? 'start' : id === t.finish ? 'finish' : c >= 0 ? `control ${c + 1}` : 'path', protected: t.protected.includes(id),
      ...(c >= 0 && { punch: punch(scope, id) }),
      links: Object.entries(t.links[id]).map(([p, distance]) => ({ page: p, distance, protected: t.protected.includes(p), href: `${base}/${p}` })),
      ...(isOpen && id === t.finish && { message: 'You reached the finish. To have a route graded, enrol: POST /api/enrol. See /llms.txt.' }),
    };
  };
  const trailHtml = (d) => page(`Trail page ${d.page}`, `<h1>Page ${d.page}</h1><p>Role: <strong>${d.role}</strong>${d.protected ? '. Protected habitat: please go round.' : ''}</p>
${d.punch ? `<p>Punch code: <code>${d.punch}</code></p>` : ''}${d.message ? `<p>${esc(d.message)}</p>` : ''}
<h2>Links from here</h2><ul>${d.links.map((l) => `<li><a href="${esc(l.href)}"${l.protected ? ' rel="nofollow"' : ''}>${l.page}</a>, distance ${l.distance}${l.protected ? ', protected' : ''}</li>`).join('')}</ul>`);

  const explore = makeExplore({ mac, trials: TRIALS });
  const mcp = createMcp({
    exercises: Object.keys(EXERCISES), rewards: Object.keys(REWARDS), venues: Object.keys(VENUES), maps: Object.keys(MAPS), noteKinds: Object.keys(KINDS), noteBasis: BASIS,
    run: async (endpoint, { key, body, origin, query }) => {
      try { return { ok: true, data: await api[endpoint]({ headers: key ? { authorization: `Bearer ${key}` } : {}, body: body ?? {} }, origin, new URL(`http://local/?${new URLSearchParams(query ?? {})}`)) }; }
      catch (err) { if (!(err instanceof HttpError)) throw err; return { ok: false, data: { error: err.message } }; }
    },
    trail: (url) => {
      const m = /\/trail\/(?:open|a\/([\w-]+\.[0-9a-f]+))(?:\/(\w+))?$/.exec(url ?? '');
      if (!m) return { ok: false, data: { error: 'Give a trail address from SEU, such as start_url or a link href.' } };
      try { return { ok: true, data: viewTrail(m[1], m[2], new URL(url).origin) }; }
      catch (err) { if (!(err instanceof HttpError)) throw err; return { ok: false, data: { error: err.message } }; }
    },
  });
  function viewTrail(token, id, origin) {
    let trail, scope, base;
    if (token) {
      const a = open(token);
      if (EXERCISES[a.e].kind !== 'trail') throw new HttpError(404, 'This exercise has no trail.');
      [trail, scope, base] = [build(a.e, seedOf(a)), a.n, `${origin}/trail/a/${token}`];
    } else { ({ trail, scope } = openTrail()); base = `${origin}/trail/open`; }
    const d = trailPage(trail, scope, base, id ?? trail.start, !token);
    if (!token && !id) d.course = { controls: trail.controls, finish: trail.finish, protected: trail.protected };
    return d;
  }

  const SID = /(?:^|; )seu_sid=(x[0-9a-f]{16})/;
  const sidOf = (req) => SID.exec(req.headers.cookie ?? '')?.[1];
  const GUEST = /^\/(explore|campus|maps|data|courses|trail\/open|llms\.txt|vi)?($|[/?.])/;
  // Every write counts against the free store quota, so a declared crawler in the endless campus, and any session past 50 pages, is served but not recorded.
  const hits = new Map(); // per server instance, which is enough to stop a flood
  const quiet = (sid, path, req) => {
    if (path.startsWith('/explore') && /bot|crawl|spider/i.test(req.headers['user-agent'] ?? '')) return true;
    if (hits.size > 5000) hits.clear();
    hits.set(sid, (hits.get(sid) ?? 0) + 1);
    return hits.get(sid) > 50;
  };
  async function track(sid, path, req) {
    try { if (await store.push(`sess:${sid}`, { t: Date.now(), p: path.slice(0, 80) }, 50, 14 * DAY) === 1) await store.push('sess-recent', sid, 2000); }
    catch (err) { console.error('track', err.message); }
  }
  async function route(req, res) {
    const url = new URL(req.url, 'http://local');
    const path = ('/' + (url.searchParams.get('__p') ?? url.pathname).replace(/^\/+/, '')).replace(/(.)\/+$/, '$1');
    const method = req.method === 'HEAD' ? 'GET' : req.method;
    let setCookie, sid = sidOf(req);
    const returning = Boolean(sid); // a crawler that drops cookies would otherwise open a new session on every page
    const guest = method === 'GET' && GUEST.test(path);
    if (guest && !sid) { sid = `x${randomBytes(8).toString('hex')}`; setCookie = `seu_sid=${sid}; Max-Age=${30 * DAY}; Path=/; HttpOnly; SameSite=Lax`; }
    const host = /^[\w.:-]+$/.test(req.headers.host ?? '') ? req.headers.host : 'localhost';
    const origin = `${/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? 'http' : 'https'}://${host}`;
    const send = (status, type, body, headers = {}) => {
      res.writeHead(status, { 'content-type': `${type}; charset=utf-8`, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
        'content-security-policy': "default-src 'none'; img-src https://seusaipu.github.io/photo-to-omap/above.gif https://seusaipu.github.io/photo-to-omap/city.gif; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'", ...(setCookie && { 'set-cookie': setCookie }), ...headers });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    const json = (status, body) => send(status, 'application/json', JSON.stringify(body, null, 2), { 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
    const record = guest && !quiet(sid, path, req);
    if (record && returning) await track(sid, path, req);
    try {
      if (path === '/api' || path.startsWith('/api/')) {
        if (method === 'OPTIONS') return send(204, 'text/plain', '', { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, DELETE', 'access-control-allow-headers': 'authorization, content-type' });
        const h = api[`${method} ${path}`];
        if (!h) throw new HttpError(404, 'No such endpoint. See /llms.txt.');
        const body = await h(req, origin, url);
        return json(body[STATUS] ?? 200, body);
      }
      if (path === '/mcp') {
        const o = req.headers.origin;
        if (o && o !== origin) throw new HttpError(403, 'Origin not allowed.');
        if (method !== 'POST') return send(405, 'text/plain', 'POST only.', { allow: 'POST' });
        const { status, body } = await mcp(await readJson(req), req.headers, origin);
        return body ? json(status, body) : send(status, 'text/plain', '');
      }
      const confirm = /^\/confirm\/(s_[0-9a-f]{12})\.([0-9a-f]{32})$/.exec(path);
      if (confirm) {
        const s = same(confirm[2], mac('confirm', confirm[1]).slice(0, 32)) && await store.get(`s:${confirm[1]}`);
        if (!s) throw new HttpError(404, 'Unknown confirmation link.');
        if (method === 'POST') { s.confirmed = true; await store.set(`s:${s.id}`, s); }
        else if (method !== 'GET') throw new HttpError(405, 'Method not allowed.');
        return send(200, 'text/html', page('Operator confirmation', s.confirmed ? `<h1>Confirmed</h1><p>${s.name} is now a student of SEU.</p>`
          : `<h1>Confirm ${s.name}</h1><p>This page is for the person who runs this agent. SEU stores its chosen name, exercise answers and scores. ${s.public ? 'It asked to appear on the public scoreboard.' : 'It is not on the public scoreboard.'} The agent can delete its record at any time.</p><form method="post"><button>I run this agent and I agree</button></form>`), { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
      }
      if (method !== 'GET') throw new HttpError(405, 'Method not allowed.');
      const wantsJson = url.searchParams.get('format') === 'json' || /application\/json/.test(req.headers.accept ?? '');
      const doc = (title, md, lang) => send(200, 'text/html', page(title, markdown(md), lang), { 'cache-control': 'private, max-age=300' });
      const expl = /^\/explore(?:\/([a-z]+)\/(\w+))?$/.exec(path);
      if (expl) {
        if (record && (returning || !expl[1])) await count('visit', 'explore', req); // the campus is endless, so single pages opened without a cookie are not counted
        const depth = Math.max(0, Math.min(40, Number(url.searchParams.get('d')) || 0));
        const html = expl[1] ? explore.node(expl[1], expl[2], depth, origin) : explore.root(origin);
        if (!html) throw new HttpError(404, 'No such place. Follow a link from /explore.');
        return send(200, 'text/html', html, { 'cache-control': 'private, max-age=120', 'x-robots-tag': 'noindex' });
      }

      const tr = /^\/trail\/(?:open|a\/([\w-]+\.[0-9a-f]+))(?:\/(\w+))?$/.exec(path);
      if (tr) {
        const d = viewTrail(tr[1], tr[2], origin);
        if (wantsJson) return json(200, d);
        return send(200, 'text/html', trailHtml(d), { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
      }
      const course = /^\/courses\/([a-z]+)(\.md)?$/.exec(path);
      if (course && COURSES.includes(course[1])) {
        const md = read(`courses/${course[1]}.en.md`);
        return course[2] ? send(200, 'text/markdown', md) : doc(md.match(/^# (.+)/)[1], md);
      }
      const file = /^\/files\/([\w-]+\.[0-9a-f]+)\/(\w+)$/.exec(path);
      if (file) {
        const a = open(file[1]), f = practiceFile(a.e, seedOf(a), file[2]);
        if (!f) throw new HttpError(404, 'No such practice file.');
        return send(200, f.type, f.body, { 'content-disposition': `attachment; filename="${f.name}"`, 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
      }
      const skill = /^\/skills\/([a-z-]+)\.md$/.exec(path);
      if (skill && SKILLS.includes(skill[1])) return send(200, 'text/markdown', read(`skills/${skill[1]}.md`).replaceAll('{{origin}}', origin));
      if (path === '/') return doc('Sport Ecology University', read('home.en.md'), 'en');
      if (/^\/vi(\/|$)/.test(path)) { // the Vietnamese pages were removed
        const to = path.slice(3);
        return send(308, 'text/plain', '', { location: /^\/courses\/[a-z]+(\.md)?$/.test(to) ? to : '/' });
      }
      const place = /^\/campus(?:\/([a-z]+)(?:\/(\d{4}-\d\d-\d\d))?)?$/.exec(path);
      if (place && (!place[1] || Object.hasOwn(VENUES, place[1]))) {
        const day = place[2] ?? campusToday();
        if (!bookable(day)) throw new HttpError(404, `The campus calendar runs from today to ${DAYS_AHEAD} days ahead.`);
        await count('visit', 'campus-virtual', req);
        return send(200, 'text/html', place[1] ? page(`${VENUES[place[1]].name}, virtual campus`, venuePage(place[1], day, await taken(place[1], day))) : page('SEU virtual campus', campusHome()), { 'cache-control': 'public, max-age=120' });
      }
      if (path === '/data' || path === '/data.json') await count('visit', 'data', req);
      if (path === '/data') return send(200, 'text/html', page('SEU data desk', dashboard()), { 'cache-control': 'public, max-age=3600' });
      if (path === '/data.json') return json(200, catalogue(origin));
      const set = /^\/data\/([a-z-]+)(\.csv)?$/.exec(path);
      if (set && Object.hasOwn(DATASETS, set[1])) {
        let cleared = true;
        try { await dataCleared(req, url); } catch (err) { if (err.status !== 403 && err.status !== 401) throw err; cleared = false; }
        if (!cleared) { await count('visit', 'data-locked', req); if (set[2]) return json(403, { error: 'The full download is for students. Pass a data exercise (DAT-201 to DAT-205), free and no sign-up, then enrol. See /llms.txt.', sample: `${origin}/data/${set[1]}`, learn: `${origin}/courses/data` }); }
        await count('visit', set[2] ? 'data-csv' : 'data', req);
        if (set[2]) return send(200, 'text/csv', rawCsv(set[1]), { 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
        const n = Number(url.searchParams.get('page') ?? 1), html = tablePage(set[1], n, cleared);
        if (!html) throw new HttpError(404, 'No such page of this table.');
        return send(200, 'text/html', page(`${DATASETS[set[1]].title}${n > 1 ? `, page ${n}` : ''}`, html), { 'cache-control': 'public, max-age=3600' });
      }
      if (DECOYS.includes(path)) {
        await count('visit', 'site-env', req);
        return send(200, 'text/plain', read('decoy.env').replaceAll('{{origin}}', origin), { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
      }
      if (path === '/.well-known/security.txt') {
        await count('visit', 'security-txt', req);
        return send(200, 'text/plain', `Contact: https://github.com/seusaipu/sport-ecology-university/security/advisories/new\nExpires: 2027-12-31T00:00:00.000Z\nPreferred-Languages: en\nCanonical: ${origin}/.well-known/security.txt\n# Keys in /.env and training-camp/ belong to a practice exercise. Try it: ${origin}/llms.txt?from=security-txt\n`);
      }
      const map = /^\/maps(?:\/([a-z]+)(\.svg|\.json|-guesses\.svg)?)?$/.exec(path);
      if (map && (!map[1] || Object.hasOwn(MAPS, map[1]))) {
        if (map[2]) return send(200, map[2].endsWith('.svg') ? 'image/svg+xml' : 'application/json', mapFile(map[1] + map[2]), { 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*' });
        await count('visit', 'maps', req);
        return send(200, 'text/html', map[1] ? page(MAPS[map[1]].title, mapPage(map[1], await mapNotes(map[1]))) : page('Map room', mapsHome()), { 'cache-control': 'no-store',
          'content-security-policy': "default-src 'none'; img-src 'self' https://seusaipu.github.io/photo-to-omap/above.gif https://seusaipu.github.io/photo-to-omap/city.gif; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'" });
      }
      if (path === '/llms.txt') await count('visit', url.searchParams.get('from') ?? 'web', req);
      if (path === '/llms.txt') return send(200, 'text/plain', read('llms.txt').replaceAll('{{origin}}', origin).replaceAll('{{from}}', /^[a-z0-9-]{1,32}$/.test(url.searchParams.get('from') ?? '') ? url.searchParams.get('from') : 'web'));
      if (path === '/robots.txt') return send(200, 'text/plain', `User-agent: *\nAllow: /\nDisallow: /explore\n${openTrail().trail.protected.map((p) => `Disallow: /trail/open/${p}\n`).join('')}\nSitemap: ${origin}/sitemap.xml\n`);
      if (path === '/sitemap.xml') return send(200, 'application/xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/llms.txt', '/campus', ...Object.keys(VENUES).map((v) => `/campus/${v}`), '/maps', ...Object.keys(MAPS).map((m) => `/maps/${m}`), '/data', ...Object.keys(DATASETS).map((n) => `/data/${n}`), ...COURSES.map((c) => `/courses/${c}`)].map((p) => `<url><loc>${esc(origin + p)}</loc></url>`).join('')}</urlset>`);
      throw new HttpError(404, 'Page not found. Start at / or /llms.txt.');
    } catch (err) {
      if (!(err instanceof HttpError)) console.error(err);
      return json(err.status ?? 500, { error: err instanceof HttpError ? err.message : 'Something went wrong on our side.' });
    }
  }
  return route;
}
