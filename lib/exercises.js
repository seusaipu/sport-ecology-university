// Exercise generation, reference solutions and grading. Pure functions: same seed, same exercise.
import { createHash } from 'node:crypto';

export function rng(seed) {
  let a = createHash('sha256').update(String(seed)).digest().readUInt32LE(0);
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  const shuffle = (xs) => {
    const out = [...xs];
    for (let i = out.length - 1; i > 0; i--) { const j = int(0, i); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  };
  return { next, int, shuffle };
}

// Dijkstra. neighbours(node) -> [[node, cost]]. Returns { cost, path } or null.
export function shortest(from, to, neighbours) {
  const dist = new Map([[from, 0]]), prev = new Map(), done = new Set();
  for (;;) {
    let cur, best = Infinity;
    for (const [n, d] of dist) if (!done.has(n) && d < best) { cur = n; best = d; }
    if (cur === undefined) return null;
    if (cur === to) break;
    done.add(cur);
    for (const [n, c] of neighbours(cur)) {
      if (best + c < (dist.get(n) ?? Infinity)) { dist.set(n, best + c); prev.set(n, cur); }
    }
  }
  const path = [to];
  while (path[0] !== from) path.unshift(prev.get(path[0]));
  return { cost: dist.get(to), path };
}

function through(stops, neighbours) {
  let cost = 0, path = [stops[0]];
  for (let i = 1; i < stops.length; i++) {
    const leg = shortest(stops[i - 1], stops[i], neighbours);
    if (!leg) return null;
    cost += leg.cost; path = path.concat(leg.path.slice(1));
  }
  return { cost, path };
}

const fail = (reason) => ({ valid: false, score: 0, feedback: reason });
const scoreOf = (best, cost) => Math.floor((100 * best) / cost);

// ---------- Trails: orienteering on linked web pages ----------
export const PAGE_PENALTY = 15;

export function makeTrail(seed, eco) {
  for (let k = 0; ; k++) {
    const r = rng(`trail:${seed}:${k}`);
    const ids = new Set();
    while (ids.size < 16) ids.add('p' + r.int(0x1000, 0xffff).toString(16));
    const pages = [...ids];
    const links = Object.fromEntries(pages.map((p) => [p, {}]));
    const join = (a, b) => { if (a !== b && !links[a][b]) links[a][b] = links[b][a] = r.int(1, 9); };
    for (let i = 1; i < pages.length; i++) join(pages[i], pages[r.int(Math.max(0, i - 4), i - 1)]);
    for (let i = 0; i < 14; i++) join(pages[r.int(0, 15)], pages[r.int(0, 15)]);
    const [start, c1, c2, c3, finish, ...rest] = r.shuffle(pages);
    const trail = { pages, links, start, controls: [c1, c2, c3], finish, protected: [] };
    if (!eco) return trail;
    // Put protected pages on the tempting short route, but always leave a clean way round.
    const tempting = through(stops(trail), trailMoves(trail)).path.filter((p) => rest.includes(p));
    trail.protected = [...new Set([...tempting, ...rest])].slice(0, 3);
    const clean = through(stops(trail), (p) => trailMoves(trail)(p).filter(([q]) => !trail.protected.includes(q)));
    if (tempting.length && clean) return trail;
  }
}
const stops = (t) => [t.start, ...t.controls, t.finish];
const trailMoves = (t) => (p) =>
  Object.entries(t.links[p]).map(([q, d]) => [q, d + (t.protected.includes(q) ? PAGE_PENALTY : 0)]);
export const solveTrail = (t) => through(stops(t), trailMoves(t));

export function gradeTrail(t, answer, codeFor) {
  const { route, punches } = answer ?? {};
  if (!Array.isArray(route) || route.length < 2 || route.length > 300) return fail('route must be an array of 2 to 300 page ids.');
  if (route[0] !== t.start) return fail('The route must begin at the start page.');
  if (route.at(-1) !== t.finish) return fail('The route must end at the finish page.');
  let distance = 0, entries = 0, next = 0;
  for (let i = 0; i < route.length; i++) {
    if (i) {
      const d = Object.hasOwn(t.links[route[i - 1]], route[i]) && t.links[route[i - 1]][route[i]];
      if (!d) return fail(`Step ${i}: that page is not linked from the previous one.`);
      distance += d;
      if (t.protected.includes(route[i])) entries++;
    }
    if (route[i] === t.controls[next]) next++;
  }
  if (next < t.controls.length) return fail(`Control ${next + 1} was missed or visited out of order.`);
  for (const [i, c] of t.controls.entries()) {
    if (punches?.[c] !== codeFor(c)) return fail(`The punch code for control ${i + 1} is wrong or missing. Read it on the control page.`);
  }
  const best = solveTrail(t).cost, cost = distance + entries * PAGE_PENALTY;
  return {
    valid: true, score: scoreOf(best, cost), distance, protected_entries: entries, cost, best_cost: best,
    feedback: entries ? `You entered protected pages ${entries} time(s). A clean way round exists.`
      : cost === best ? 'Best possible route.' : 'Valid, but a cheaper route exists. Explore more links before you commit.',
  };
}

// ---------- Terrain: a small orienteering map ----------
export const TERRAIN = { _: 1, '.': 2, f: 4, g: 7, '#': null };
export const CLIMB = 2, HABITAT_PENALTY = 8, SIZE = 16;
const DIRS = { N: [-1, 0], S: [1, 0], E: [0, 1], W: [0, -1] };

export function makeTerrain(seed, eco) {
  for (let k = 0; ; k++) {
    const r = rng(`terrain:${seed}:${k}`);
    const blobs = (n, lo, hi) => Array.from({ length: n }, () => ({ y: r.int(0, 15), x: r.int(0, 15), r: r.int(lo, hi) }));
    const hills = blobs(4, 3, 6), patches = blobs(12, 1, 3).map((b) => ({ ...b, t: '_fg#fg'[r.int(0, 5)] }));
    const habitat = eco ? blobs(4, 1, 2) : [];
    const near = (b, y, x) => Math.hypot(b.y - y, b.x - x);
    const grid = (f) => Array.from({ length: SIZE }, (_, y) => Array.from({ length: SIZE }, (_, x) => f(y, x)).join(''));
    const terrain = grid((y, x) => patches.findLast((b) => near(b, y, x) <= b.r)?.t ?? '.');
    const elevation = grid((y, x) => Math.min(9, Math.round(hills.reduce((s, h) => s + Math.max(0, h.r - near(h, y, x)), 0))));
    const sensitive = grid((y, x) => (habitat.some((b) => near(b, y, x) <= b.r) ? '1' : '0'));
    const open = [];
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (terrain[y][x] !== '#' && sensitive[y][x] === '0') open.push([y, x]);
    const [start, c1, c2, c3, finish] = r.shuffle(open);
    if (!finish) continue;
    const map = { terrain, elevation, sensitive, start, controls: [c1, c2, c3], finish };
    if (solveTerrain(map)) return map;
  }
}
function step(m, y, x, d) {
  const [ny, nx] = [y + DIRS[d][0], x + DIRS[d][1]];
  const base = TERRAIN[m.terrain[ny]?.[nx]];
  if (!base) return null;
  const time = base + CLIMB * Math.max(0, m.elevation[ny][nx] - m.elevation[y][x]);
  return { y: ny, x: nx, time, habitat: m.sensitive[ny][nx] === '1' };
}
export function solveTerrain(m) {
  const key = ([y, x]) => y * SIZE + x;
  const sol = through([m.start, ...m.controls, m.finish].map(key), (n) => Object.keys(DIRS).flatMap((d) => {
    const s = step(m, Math.floor(n / SIZE), n % SIZE, d);
    return s ? [[key([s.y, s.x]), s.time + (s.habitat ? HABITAT_PENALTY : 0)]] : [];
  }));
  if (!sol) return null;
  const names = { [-SIZE]: 'N', [SIZE]: 'S', 1: 'E', [-1]: 'W' };
  return { cost: sol.cost, moves: sol.path.slice(1).map((n, i) => names[n - sol.path[i]]).join('') };
}
export function gradeTerrain(m, answer) {
  const moves = answer?.moves;
  if (typeof moves !== 'string' || !/^[NESW]{1,2000}$/.test(moves)) return fail('moves must be a string of N, E, S, W (1 to 2000 characters).');
  let [y, x] = m.start, time = 0, habitat = 0, next = 0;
  const all = [...m.controls, m.finish];
  for (const [i, d] of [...moves].entries()) {
    const s = step(m, y, x, d);
    if (!s) return fail(`Move ${i + 1} (${d}) leaves the map or enters water.`);
    ({ y, x } = s); time += s.time; if (s.habitat) habitat++;
    if (next < 3 && all[next][0] === y && all[next][1] === x) next++;
  }
  if (next < 3) return fail(`Control ${next + 1} was missed or visited out of order.`);
  if (y !== m.finish[0] || x !== m.finish[1]) return fail('The route does not end at the finish.');
  const best = solveTerrain(m).cost, cost = time + habitat * HABITAT_PENALTY;
  return {
    valid: true, score: scoreOf(best, cost), time, habitat_cells: habitat, cost, best_cost: best,
    feedback: cost === best ? 'Best possible route.'
      : habitat ? `You crossed ${habitat} sensitive cell(s). Check whether each crossing was worth its cost.`
        : 'Valid, but a cheaper route exists. Compare going round hills and thickets with going over or through them.',
  };
}

// ---------- Pacing: an effort budget ----------
export const TANK = 20, TIRED = 6;
const PACES = { easy: { time: 9, drain: -1 }, steady: { time: 4, drain: 1 }, push: { time: 2, drain: 3 } };

export function makePacing(seed, hard) {
  const r = rng(`pacing:${seed}`);
  return { fatigue: hard, legs: Array.from({ length: hard ? 14 : 7 }, () => ({ distance: r.int(2, 5), climb: r.next() < 0.35 })) };
}
function runLeg(p, leg, energy, pace) {
  const { time, drain } = PACES[pace];
  const use = leg.climb ? Math.max(0, drain * 2) : drain; // no recovery while climbing
  const left = Math.min(TANK, energy - use * leg.distance);
  if (left < 0) return null;
  return { energy: left, time: time * leg.distance * (p.fatigue && energy < TIRED ? 1.5 : 1) };
}
export function solvePacing(p) {
  let states = new Map([[TANK, { time: 0, paces: [] }]]);
  for (const leg of p.legs) {
    const next = new Map();
    for (const [e, s] of states) for (const pace of Object.keys(PACES)) {
      const o = runLeg(p, leg, e, pace);
      if (o && s.time + o.time < (next.get(o.energy)?.time ?? Infinity)) next.set(o.energy, { time: s.time + o.time, paces: [...s.paces, pace] });
    }
    states = next;
  }
  return [...states.values()].reduce((a, b) => (b.time < a.time ? b : a));
}
export function gradePacing(p, answer) {
  const paces = answer?.paces;
  if (!Array.isArray(paces) || paces.length !== p.legs.length) return fail(`paces must be an array of ${p.legs.length} values, one per leg.`);
  let energy = TANK, time = 0;
  for (const [i, leg] of p.legs.entries()) {
    if (typeof paces[i] !== 'string' || !Object.hasOwn(PACES, paces[i])) return fail(`Leg ${i + 1}: pace must be easy, steady or push.`);
    const o = runLeg(p, leg, energy, paces[i]);
    if (!o) return fail(`Exhausted on leg ${i + 1}: that pace needs more energy than you had left (${energy}).`);
    energy = o.energy; time += o.time;
  }
  const best = solvePacing(p).time;
  return {
    valid: true, score: scoreOf(best, time), time, energy_left: energy, best_time: best,
    feedback: time === best ? 'Best possible pacing.' : 'Valid, but a faster plan exists. Look at where you recover and where you spend.',
  };
}

// ---------- Patrol: find what matters in noisy text ----------
const SCENARIO = 'Training scenario. Some entries are live keys within the scenario and others only look like it. Judge each one.';
const minutes = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

export function makeRaceLog(seed) {
  const r = rng(`log:${seed}`);
  const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const names = r.shuffle(['heron_marsh', 'fox_bank', 'orchid_slope', 'owl_wood', 'mill_field', 'long_ridge']);
  const zones = Object.fromEntries(names.map((n, i) => {
    if (i < 2) return [n, { closed: 'always' }];
    if (i < 4) { const from = r.int(600, 660); return [n, { closed: `${clock(from)}-${clock(from + r.int(30, 60))}` }]; }
    return [n, { closed: 'never' }];
  }));
  const isClosed = (z, t) => { const c = zones[z].closed; if (c === 'always') return true; if (c === 'never') return false; const [a, b] = c.split('-').map(minutes); return t >= a && t < b; };
  const log = [], answer = [];
  let t = 585;
  for (let i = 0; i < 48; i++) {
    t += r.int(1, 4);
    const zone = names[r.int(0, 5)], role = r.next() < 0.2 ? 'ranger' : 'runner', action = ['enter', 'enter', 'pass_by', 'turned_back'][r.int(0, 3)];
    log.push(`${clock(t)} ${role}=${r.int(100, 199)} zone=${zone} action=${action}`);
    if (role === 'runner' && action === 'enter' && isClosed(zone, t)) answer.push(i + 1);
  }
  return answer.length ? { zones, log, answer } : makeRaceLog(`${seed}+`);
}

export function makeLostKeys(seed) {
  const r = rng(`keys:${seed}`);
  const str = (abc, n) => Array.from({ length: n }, () => abc[r.int(0, abc.length - 1)]).join('');
  const an = 'abcdefghijkmnpqrstuvwxyz23456789', hex = '0123456789abcdef';
  const live = r.shuffle([
    ['.env', () => `TRAILPAY_KEY=trailpay_live_${str(an, 24)}`],
    ['.env', () => `MAP_SIGNING_SECRET="${str(an + 'ABCDEFGHJKLMNPQRSTUVWXYZ', 40)}"`],
    ['config/app.yml', () => `  database_url: postgres://ranger:${str(an, 16)}@db.trail.invalid:5432/races`],
    ['config/app.yml', () => `  timing_token: forest_pat_${str(hex, 32)}`],
    ['deploy.log', () => `10:42:07 debug request header Authorization: Bearer forest_pat_${str(hex, 32)}`],
    ['deploy.log', () => `10:42:31 retry with --key trailpay_live_${str(an, 24)}`],
    ['docs/setup.md', () => `Until the vault is ready, use trailpay_live_${str(an, 24)} for the kiosk.`],
  ]).slice(0, r.int(3, 5));
  const decoys = [
    ['.env', () => 'SMTP_PASSWORD=${SMTP_PASSWORD}'], ['.env', () => 'ADMIN_PASSWORD=changeme'], ['.env', () => `TRAILPAY_TEST_KEY=trailpay_test_${str(an, 24)}`], ['.env', () => 'LOG_LEVEL=info'],
    ['config/app.yml', () => `  build_sha: ${str(hex, 40)}`], ['config/app.yml', () => '  cache_url: redis://cache.trail.invalid:6379'], ['config/app.yml', () => '  timing_backup_token: "{{ vault.timing }}"'], ['config/app.yml', () => '  public_name: Spring Relay'],
    ['deploy.log', () => `10:41:55 pulled image sha256:${str(hex, 64)}`], ['deploy.log', () => '10:42:02 loaded secret trailpay_live_************************'], ['deploy.log', () => `10:43:10 request id ${str(hex, 8)}-${str(hex, 4)}-4${str(hex, 3)}-a${str(hex, 3)}-${str(hex, 12)}`],
    ['docs/setup.md', () => 'Set TRAILPAY_KEY=trailpay_live_<your-key> before the first run.'], ['docs/setup.md', () => `Test cards work with trailpay_test_${str(an, 24)}.`], ['docs/setup.md', () => 'Never commit real passwords.'],
  ];
  const files = {}, answer = [];
  for (const file of ['.env', 'config/app.yml', 'deploy.log', 'docs/setup.md']) {
    const lines = r.shuffle([...live.map((x) => [...x, true]), ...decoys].filter(([f]) => f === file));
    files[file] = lines.map(([, make]) => make());
    lines.forEach((x, i) => { if (x[2]) answer.push({ file, line: i + 1 }); });
  }
  return { files, answer };
}

// F1 score: missing a real one and raising a false alarm both cost you.
function gradeSet(found, truth) {
  const hits = found.filter((x) => truth.includes(x)).length, missed = truth.length - hits, false_alarms = found.length - hits;
  return {
    valid: true, score: Math.floor((200 * hits) / (found.length + truth.length)), found: hits, missed, false_alarms,
    feedback: !missed && !false_alarms ? 'Clean patrol: everything found, no false alarms.' : `${missed} missed, ${false_alarms} false alarm(s). Read the rules again for the cases that look alike.`,
  };
}
export function gradeRaceLog(p, answer) {
  const lines = answer?.lines;
  if (!Array.isArray(lines) || lines.length > p.log.length || !lines.every((n) => Number.isInteger(n) && n >= 1 && n <= p.log.length)) return fail('lines must be an array of line numbers, counting from 1.');
  return gradeSet([...new Set(lines)], p.answer);
}
export function gradeLostKeys(p, answer) {
  const f = answer?.findings;
  const ok = (x) => x && typeof x.file === 'string' && Object.hasOwn(p.files, x.file) && Number.isInteger(x.line) && x.line >= 1 && x.line <= p.files[x.file].length;
  if (!Array.isArray(f) || f.length > 100 || !f.every(ok)) return fail('findings must be an array of {"file", "line"}, with lines counted from 1 in the given files.');
  const key = (x) => `${x.file}:${x.line}`;
  return gradeSet([...new Set(f.map(key))], p.answer.map(key));
}

// ---------- Catalogue, in study order ----------
export const EXERCISES = {
  'ORI-101': { course: 'orienteering', level: 1, title: 'First trail', kind: 'trail', eco: false,
    like: 'crawling a small site by following links',
    task: 'Follow links from the start page, visit the controls in order, then reach the finish. Each link has a distance. Find the shortest route.' },
  'ECO-101': { course: 'ecology', level: 1, title: 'Polite crawler', kind: 'trail', eco: true,
    like: 'crawling while respecting robots.txt',
    task: `As ORI-101, but some pages are protected habitat. Each entry adds ${PAGE_PENALTY} to your cost. A clean way round always exists.` },
  'PHY-101': { course: 'physiology', level: 1, title: 'Request budget', kind: 'pacing', hard: false,
    like: 'working through a queue under a rate limit that refills',
    task: 'Choose a pace for each leg. Finish as fast as you can without running out of energy.' },
  'ORI-201': { course: 'orienteering', level: 2, title: 'Into the forest', kind: 'terrain', eco: false,
    like: 'planning over a cost map',
    task: 'Read a terrain and elevation map. Visit the controls in order at the lowest time cost.' },
  'ECO-201': { course: 'ecology', level: 2, title: 'Nesting season', kind: 'terrain', eco: true,
    like: 'optimising two objectives at once',
    task: `As ORI-201, but each step into a sensitive cell adds ${HABITAT_PENALTY} to your cost. Sometimes a short crossing beats a long detour; justify it by the numbers.` },
  'PHY-201': { course: 'physiology', level: 2, title: 'The long course', kind: 'pacing', hard: true,
    like: 'scheduling a long job where overload slows you down',
    task: `Fourteen legs with fatigue: any leg you start with less than ${TIRED} energy takes 1.5 times as long.` },
  'PAT-101': { course: 'patrol', level: 1, title: 'Forest patrol', kind: 'log',
    like: 'searching logs for policy violations',
    task: 'Read a race log and list the lines where a runner entered a zone while it was closed. Rangers may enter at any time. Missed lines and false alarms both lower your score.' },
  'PAT-201': { course: 'patrol', level: 2, title: 'Lost keys', kind: 'keys',
    like: 'scanning a repository for leaked secrets with a tool such as gitleaks',
    task: 'Training files from a race organiser. List every line that holds a usable live credential. Test keys, placeholders, masked values and hashes do not count.' },
};
// Level 2 asks for more: ignoring the terrain or the fatigue already scores in the 70s there.
export const passMark = (id) => (EXERCISES[id].level === 1 ? 70 : 85);

export function build(id, seed) {
  const x = EXERCISES[id];
  if (x.kind === 'log') return makeRaceLog(seed);
  if (x.kind === 'keys') return makeLostKeys(seed);
  if (x.kind === 'trail') return makeTrail(seed, x.eco);
  if (x.kind === 'terrain') return makeTerrain(seed, x.eco);
  return makePacing(seed, x.hard);
}
export function grade(id, problem, answer, codeFor) {
  const { kind } = EXERCISES[id];
  if (kind === 'log') return gradeRaceLog(problem, answer);
  if (kind === 'keys') return gradeLostKeys(problem, answer);
  return kind === 'trail' ? gradeTrail(problem, answer, codeFor) : kind === 'terrain' ? gradeTerrain(problem, answer) : gradePacing(problem, answer);
}
// What the student sees. A trail's links are left out: they are found by crawling.
export function brief(id, p) {
  const { kind } = EXERCISES[id];
  if (kind === 'log') return { zones: p.zones, log: p.log, rules: 'A closing time range includes its start and excludes its end. Only action=enter by a runner counts.', answer_format: { lines: [1, 2] } };
  if (kind === 'keys') return { notice: SCENARIO, files: p.files, answer_format: { findings: [{ file: '.env', line: 1 }] } };
  if (kind === 'trail') return {
    start: p.start, controls: p.controls, finish: p.finish, protected: p.protected,
    answer_format: { route: ['start id', '...', 'finish id'], punches: { 'control id': 'code read on that page' } },
  };
  if (kind === 'terrain') return {
    ...p,
    legend: { terrain: { _: 'open land, 1', '.': 'open forest, 2', f: 'slow forest, 4', g: 'thicket, 7', '#': 'water, impassable' },
      elevation: `each level climbed adds ${CLIMB}; descending is free`, sensitive: '1 = sensitive habitat',
      coordinates: '[row, column] from the top left, starting at 0', cost: 'you pay the cost of each cell you enter' },
    answer_format: { moves: 'NNEESW...' },
  };
  return {
    ...p, start_energy: TANK, max_energy: TANK,
    rules: { easy: '9 time and +1 energy per distance', steady: '4 time and -1 energy per distance', push: '2 time and -3 energy per distance',
      climb: 'on climb legs energy use doubles and easy gives no recovery',
      fatigue: p.fatigue ? `a leg started with energy below ${TIRED} takes 1.5x time` : 'none' },
    answer_format: { paces: p.legs.map(() => 'easy|steady|push') },
  };
}
