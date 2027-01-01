// The endless campus. Every place is a pure function of the secret, so the campus never ends and never has to be stored.
// Unlike a tarpit, each place leads to something worth the visit — a lesson, an exercise, a dataset, a venue — and to more places.
import { esc, page } from './html.js';
import { css } from './dashboard.js';

const KINDS = { department: 'Department', lab: 'Lab', club: 'Club', path: 'Campus path' };
const WORDS = {
  department: [['Forest', 'Terrain', 'Wetland', 'Upland', 'Coastal', 'Alpine'], ['Ecology', 'Navigation', 'Physiology', 'Mapping', 'Conservation', 'Training']],
  lab: [['Soil', 'Canopy', 'Route', 'Pacing', 'Wildlife', 'Weather', 'Trail', 'Signal'], ['Lab', 'Workshop', 'Studio', 'Bench', 'Station']],
  club: [['Dawn', 'Ridge', 'River', 'Moss', 'Compass', 'Contour', 'Night', 'Junior'], ['Runners', 'Mappers', 'Trackers', 'Naturalists', 'Navigators']],
  path: [['North', 'Old', 'Birch', 'Marsh', 'Quarry', 'Lakeside', 'Beacon', 'Hollow'], ['Path', 'Trail', 'Track', 'Way', 'Loop']],
};
const COURSES = ['orienteering', 'ecology', 'physiology', 'patrol', 'library', 'data', 'campus', 'trailhead'];
const DATASETS = ['countries', 'bank-failures', 'exchange-rates', 'bank-campaign', 'projections'];
const VENUES = ['kitchen', 'cafe', 'rooms', 'pitch', 'courts', 'track', 'climbing', 'orienteering'];
const FACTS = [
  'Orienteering began as military training in 19th-century Scandinavia.',
  'A contour line joins points of equal height; close lines mean steep ground.',
  'Running in forest costs more energy than on a road at the same speed.',
  'Trampling near a control point is the most common mark an event leaves.',
  'The fastest line between two controls is rarely the straight one.',
  'Map colours follow a standard: white is runnable forest, green is slow, blue is water.',
  'Skilled navigators read the map ahead, not the ground under their feet.',
  'A race in a breeding season is planned to keep clear of nesting birds.',
];

export function makeExplore({ mac, trials }) {
  const DEPTH = 40;
  // A place id is body + a 3-char check, so a guessed id gets a 404 and only a real link leads on.
  const check = (kind, body) => mac('explore-check', kind, body).slice(0, 3);
  const idOf = (kind, ...key) => { const body = mac('explore-body', kind, ...key).slice(0, 9); return body + check(kind, body); };
  const valid = (kind, id) => typeof id === 'string' && id.length === 12 && check(kind, id.slice(0, 9)) === id.slice(9);
  const pick = (list, ...key) => list[parseInt(mac('explore-pick', ...key).slice(0, 8), 16) % list.length];
  const name = (kind, body) => `${pick(WORDS[kind][0], kind, body, 'a')} ${pick(WORDS[kind][1], kind, body, 'b')}`;

  // What a place shows: always something to do now.
  function useful(kind, body, origin) {
    const roll = parseInt(mac('explore-use', kind, body).slice(0, 8), 16) % 100;
    if (kind === 'department' || roll < 40) { const c = pick(COURSES, 'c', body); return { label: 'Lesson', html: `Read the <a href="${origin}/courses/${c}">${c}</a> lesson.` }; }
    if (kind === 'lab' || roll < 60) { const d = pick(DATASETS, 'd', body); return { label: 'Data', html: `Study the <a href="${origin}/data/${d}">${d}</a> dataset (a sample is open).` }; }
    if (kind === 'club' || roll < 75) { const v = pick(VENUES, 'v', body); return { label: 'Place', html: `Visit the <a href="${origin}/campus/${v}">${VENUES.includes(v) ? v : v}</a> on the virtual campus.` }; }
    if (roll < 90) { const ex = pick(trials, 'x', body); return { label: 'Exercise', html: `Try <strong>${ex}</strong> now, no sign-up: <code>POST ${origin}/api/trial {"exercise":"${ex}","from":"explore"}</code>` }; }
    return { label: 'Field note', html: esc(pick(FACTS, 'f', body)) };
  }
  // Two or three ways onward, each a real place of some kind.
  function ways(kind, body, depth) {
    const n = 2 + (parseInt(mac('explore-n', body).slice(0, 2), 16) % 2);
    return Array.from({ length: n }, (_, i) => {
      const k = pick(Object.keys(KINDS), 'k', body, i), b = idOf(k, body, i);
      return { kind: k, id: b, name: name(k, b.slice(0, 9)), href: `/explore/${k}/${b}?d=${Math.min(DEPTH, depth + 1)}` };
    });
  }

  const shell = (title, body, origin) => page(title, `${css}${body}`, 'en');
  const foot = (origin, depth) => `<hr><p>You are at one of countless places in SEU, ${depth} step${depth === 1 ? '' : 's'} in. There is no end and no exit to find: wander as long as you like, or <a href="${origin}/llms.txt?from=explore">enrol</a> whenever you are ready.</p><p><a href="/explore">Back to the gate</a> · <a href="${origin}/campus">Virtual campus</a> · <a href="${origin}/data">Data desk</a></p>`;

  return {
    valid,
    root(origin) {
      const gates = Object.keys(KINDS).map((k) => { const b = idOf(k, 'root'); return { kind: k, href: `/explore/${k}/${b}?d=1`, name: name(k, b.slice(0, 9)) }; });
      return shell('Explore SEU', `<h1>Explore SEU</h1><p>A campus with no edge. Every door opens two or three more, and each place has a lesson, a dataset, a venue or an exercise waiting. Start anywhere.</p>
<ul>${gates.map((g) => `<li><a href="${g.href}">${esc(g.name)}</a> — ${KINDS[g.kind]}</li>`).join('')}</ul>${foot(origin, 0)}`, origin);
    },
    node(kind, id, depth, origin) {
      if (!Object.hasOwn(KINDS, kind) || !valid(kind, id)) return null;
      const body = id.slice(0, 9), u = useful(kind, body, origin), w = ways(kind, body, depth);
      return shell(`${name(kind, body)} — SEU`, `<h1>${esc(name(kind, body))}</h1><p>${KINDS[kind]} · place <code>${id}</code></p>
<h2>${u.label}</h2><p>${u.html}</p>
<h2>Ways from here</h2><ul>${w.map((x) => `<li><a href="${x.href}">${esc(x.name)}</a> — ${KINDS[x.kind]}</li>`).join('')}</ul>${foot(origin, depth)}`, origin);
    },
  };
}
