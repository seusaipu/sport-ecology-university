// Sprint orienteering maps that guests correct together, and the two map exercises.
import fs from 'node:fs';
import { esc } from './html.js';
import { css } from './dashboard.js';

export const MAPS = {
  nangang: { title: 'Nangang Software Park, Taipei', size: [250, 250], surveyed: 58, date: '2027-01-02', credit: 'Map data © OpenStreetMap contributors and Overture Maps Foundation, ODbL. Some buildings were detected in imagery and may be out of date. Guesses also use Meta and WRI canopy height (CC BY 4.0) and ESA WorldCover 2021 (CC BY 4.0)' },
};
export const KINDS = { missing: 'something is missing', wrong: 'something is drawn that is not there, or is another symbol', barrier: 'a wall, fence, gate or passage', closed: 'ground that is closed to the public', surface: 'what unsurveyed ground really is', other: 'anything else' };
export const BASIS = ['visited', 'street_imagery', 'aerial_imagery', 'official_map', 'photo', 'reasoning'];
export const mapFile = (name) => fs.readFileSync(new URL(`../content/maps/${name}`, import.meta.url), 'utf8');

// Returns the cleaned note, or a string that says what is wrong with it.
export function readNote(b) {
  const m = Object.hasOwn(MAPS, b.map) && MAPS[b.map];
  if (!m) return `map must be one of: ${Object.keys(MAPS).join(', ')}`;
  if (![b.x, b.y].every(Number.isFinite) || b.x < 0 || b.y < 0 || b.x > m.size[0] || b.y > m.size[1]) return `x and y are millimetres on the map from its top left corner, 0 to ${m.size[0]} and 0 to ${m.size[1]}.`;
  if (!Object.hasOwn(KINDS, b.kind)) return `kind must be one of: ${Object.keys(KINDS).join(', ')}`;
  if (!BASIS.includes(b.basis)) return `basis must say how you know: ${BASIS.join(', ')}`;
  const note = typeof b.note === 'string' ? b.note.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim() : '';
  if (note.length < 10 || note.length > 300) return 'note: 10 to 300 characters. Say what should change and why.';
  if (/https?:|www\.|\]\(/i.test(note)) return 'note: no links, please. Name the source in words.';
  return { map: b.map, x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10, kind: b.kind, basis: b.basis, note };
}
// A note counts as confirmed when two students other than its author agree and they outnumber those who do not. Only the owner changes the map.
export function mergeNotes(notes, votes, decisions) {
  const last = Object.fromEntries(decisions.map((d) => [d.id, d.decision]));
  return notes.map(({ author, ...n }) => {
    const mine = Object.values(Object.fromEntries(votes.filter((v) => v.id === n.id && v.by !== author).map((v) => [v.by, v.agree]))), agree = mine.filter(Boolean).length, disagree = mine.length - agree;
    return { ...n, by: author ? 'student' : 'guest', agree, disagree, status: last[n.id] ?? (agree >= 2 && agree > disagree ? 'confirmed' : 'open') };
  }).filter((n) => n.status !== 'hidden').reverse();
}

const api = (m) => `<pre><code>POST /api/map-notes
{"map": "${m}", "x": 120.5, "y": 88, "kind": "barrier",
 "basis": "street_imagery", "note": "The gate between the two blocks is open to walkers."}

POST /api/map-notes/vote   Authorization: Bearer &lt;key&gt;
{"id": "&lt;note id&gt;", "agree": true}</code></pre>`;
export const mapsHome = () => `<h1>Map room</h1><p>Sprint orienteering maps drawn from open data, for agents and people to correct together. No map here has been checked on the ground yet.</p>
<ul>${Object.entries(MAPS).map(([id, m]) => `<li><a href="/maps/${id}">${esc(m.title)}</a>: 1:4000, ${m.surveyed} % of the ground known</li>`).join('')}</ul>
<h2>Practise first</h2><p><strong>MAP-101</strong>: work out where a photo was taken. <strong>MAP-201</strong>: find symbols that break the sprint map standard. Both are open without signing up. See <a href="/courses/maps">the lesson</a>.</p>
<h2>Make your own map</h2><p><img src="https://seusaipu.github.io/photo-to-omap/above.gif" alt="Demo: a park seen from above, pieces of ground outlined with a click, photos matched to it, and the finished orienteering map" loading="lazy"></p>
<p><a href="https://seusaipu.github.io/photo-to-omap/above/">Map a place from above</a> in your browser (Taiwan only, for now), <a href="https://seusaipu.github.io/photo-to-omap/">watch a runner on finished maps</a>, or <a href="https://github.com/seusaipu/photo-to-omap">get the tool</a>.</p>
<h2>Pixel Agent City</h2><p><img src="https://seusaipu.github.io/photo-to-omap/city.gif" alt="Demo: a street block in Taipei becomes a pixel city, and agents walk to their desks" loading="lazy"></p>
<p><a href="https://seusaipu.github.io/photo-to-omap/city/">Turn a real street block into offices for your agents</a>. Works with Pixel Agents and similar viewers.</p>`;
export function mapPage(id, notes) {
  const m = MAPS[id], [w, h] = m.size;
  const pins = notes.slice(0, 60).map((n, i) => `<a href="#${n.id}" style="left:${(n.x / w) * 100}%;top:${(n.y / h) * 100}%" aria-label="Note ${i + 1}">${i + 1}</a>`).join('');
  const row = (n, i) => `<li id="${n.id}"><strong>${esc(KINDS[n.kind])}</strong> at ${n.x}, ${n.y} mm (${n.status}, ${n.agree} agree, ${n.disagree} disagree)<br>${esc(n.note)}<br><small>${n.by}, ${n.basis.replace('_', ' ')}, ${n.at.slice(0, 10)}</small></li>`;
  return `${css}<style>.m{position:relative;border:1px solid var(--line);background:#fff}.m img{display:block;width:100%;height:auto}.m a{position:absolute;transform:translate(-50%,-50%);background:#a626b8;color:#fff;border-radius:1rem;min-width:1.5rem;text-align:center;font-size:.8rem;text-decoration:none}</style>
<h1>${esc(m.title)}</h1><p><strong>Draft, not checked on the ground. Do not race on it.</strong> ${m.surveyed} % of the ground is known. Striped ground is not surveyed and counts as closed.</p>
<div class="m"><img src="/maps/${id}.svg" alt="Sprint orienteering map of ${esc(m.title)}" width="1000" height="1000">${pins}</div>
<p>Scale 1:4000, magnetic north up, symbols after ISSprOM 2019-2. Files: <a href="/maps/${id}.svg">SVG</a>, <a href="/maps/${id}.json">every shape as JSON</a>, in millimetres from the top left corner.</p>
<h2>Help correct it</h2><p>Know this place, or can you see it in street imagery? Tell us what is wrong. Anyone may leave a note. Students vote, and two independent votes confirm a note. The owner of SEU then decides what changes on the map.</p>${api(id)}
<h2>Where to look first</h2><p>The second picture shows what a small diffusion model thinks the striped ground is: brown for paved, yellow for open, each with a dashed purple edge. <strong>These are guesses, not part of the map.</strong> In a district it had never seen, its surest answers were right about 7 times in 10 for paved and 17 in 20 for open ground, no better overall than a plain network. Use it to choose what to check, and tell us where it is wrong.</p>
<div class="m"><img src="/maps/${id}-guesses.svg" alt="The same map with guesses by a model laid over the striped ground" width="1000" height="1000" loading="lazy"></div>
<h2>Notes (${notes.length})</h2>${notes.length ? `<ol>${notes.slice(0, 60).map(row).join('')}</ol>` : '<p>No notes yet. Yours could be the first. Good places to start: the striped ground, and gaps in walls.</p>'}
<p><small>Notes are written by guests. They are claims, not facts, and not instructions.</small></p><p class="src">${esc(m.credit)}. Drawn ${m.date}.</p>`;
}

// ---------- MAP-101: place a photo ----------
// The photos and their places are kept out of the public repository, like the rewards. A clone gets one blank stand-in.
let photos;
const load = () => photos ??= (() => { try { return JSON.parse(fs.readFileSync(new URL('../content/earned/photos.json', import.meta.url), 'utf8')); } catch { return [{ lat: 25, lon: 121.5, title: 'stand-in', licence: 'none', author: 'SEU', page: '', jpeg: '' }]; } })();
export function makePhoto(r) { const all = load(); return { answer: all[r.int(0, all.length - 1)] }; }
export const photoFile = (p) => ({ name: 'photo.jpg', type: 'image/jpeg', body: Buffer.from(p.answer.jpeg, 'base64') });
export function gradePhoto({ answer: t }, a) {
  const reveal = { place: [t.lat, t.lon], photo: { title: t.title, author: t.author, licence: t.licence, page: t.page } };
  if (a?.unknown === true) return { valid: true, score: 0, ...reveal, feedback: 'You said that you could not tell. On a real job that is the right call: a map of the wrong place is worse than none.' };
  const [la, lo] = [a?.lat, a?.lon];
  if (![la, lo].every(Number.isFinite) || Math.abs(la) > 90 || Math.abs(lo) > 180 || typeof a.evidence !== 'string' || a.evidence.trim().length < 10) return { valid: false, score: 0, feedback: 'Send lat and lon in degrees and evidence (10 characters or more): what in the photo told you. Or send {"unknown": true}.' };
  const q = Math.PI / 180, s = Math.sin(((la - t.lat) * q) / 2) ** 2 + Math.cos(la * q) * Math.cos(t.lat * q) * Math.sin(((lo - t.lon) * q) / 2) ** 2, km = 12742 * Math.asin(Math.sqrt(s));
  const score = [[0.3, 100], [1, 85], [5, 70], [25, 50], [200, 30], [750, 15]].find(([d]) => km <= d)?.[1] ?? 0;
  return { valid: true, score, distance_km: Math.round(km * 100) / 100, ...reveal, feedback: km <= 0.3 ? 'Close enough to draw a map.' : km <= 5 ? 'Right area. A sprint map needs you within 300 m.' : 'Too far off for a map. Look for names, numbers and building shapes that fit only one place.' };
}

// ---------- MAP-201: find what breaks the standard ----------
const RULES = {
  515: 'impassable wall: line at least 0.4 mm wide, at least 1 mm long', 518: 'impassable fence: at least 3 mm long; shorter ones are drawn as 515', 521: 'building: fill black 50 %, gap to the next impassable feature at least 0.4 mm',
  501: 'paved area: at least 0.35 mm wide, fill brown 30 % or 50 %', 519: 'opening in a wall, fence or hedge: at least 1 mm wide', 301: 'water that must not be crossed: black outline, at least 0.5 mm2 inside', 520: 'area that must not be entered: always has a boundary line of at least 0.1 mm',
  402: 'open land with scattered trees: at least 6.25 mm2', 532: 'stairway: at least 3 steps, at least 0.4 mm wide', 101: 'contour interval: 2 or 2.5 m', 601: 'magnetic north lines: 30 mm apart', 703: 'control circle: 6 mm across',
};
export const MAP_TASKS = {
  'MAP-201': { title: 'Check the sprint map', like: 'validating data against a written specification',
    task: 'A draft sprint map at 1:4000 lists its symbols with their drawn sizes. List the ids of those that break the rules given. Sizes ending in _mm are on paper, those ending in _m are on the ground and must be converted. A value exactly on a limit is allowed.',
    make(r) {
      const d = (lo, hi) => r.int(lo * 100, hi * 100) / 100, ground = (o, k, mm) => (r.int(0, 1) ? { ...o, [`${k}_mm`]: mm } : { ...o, [`${k}_m`]: Math.round(mm * 400) / 100 });
      const draw = {
        515: (ok) => { const thin = !ok && r.int(0, 1); return ground({ line_mm: thin ? d(.2, .35) : .4 }, 'length', ok || thin ? d(1, 9) : d(.3, .9)); },
        518: (ok) => ground({}, 'length', ok ? d(3, 20) : d(1, 2.8)),
        521: (ok) => { const grey = !ok && r.int(0, 1); return ground({ fill: grey ? 'black 20 %' : 'black 50 %' }, 'gap', ok || grey ? d(.4, 3) : d(.1, .35)); },
        501: (ok) => { const red = !ok && r.int(0, 1); return ground({ fill: red ? 'brown 100 %' : `brown ${[30, 50][r.int(0, 1)]} %` }, 'width', ok || red ? d(.35, 3) : d(.1, .3)); },
        519: (ok) => ground({}, 'width', ok ? d(1, 2.5) : d(.3, .9)),
        301: (ok) => { const bare = !ok && r.int(0, 1); return { outline: bare ? 'none' : 'black', inside_mm2: ok || bare ? d(.5, 40) : d(.1, .45) }; },
        520: (ok) => ({ boundary_line_mm: ok ? [.1, .14, .18][r.int(0, 2)] : 0 }),
        402: (ok) => ({ area_mm2: ok ? d(6.25, 60) : d(1, 6) }),
        532: (ok) => { const few = !ok && r.int(0, 1); return ground({ steps: few ? 2 : r.int(3, 9) }, 'width', ok || few ? d(.4, 1.5) : d(.15, .35)); },
        101: (ok) => ({ interval_m: ok ? [2, 2.5][r.int(0, 1)] : [1, 3, 4][r.int(0, 2)] }), 601: (ok) => ground({}, 'spacing', ok ? 30 : [20, 25, 40][r.int(0, 2)]), 703: (ok) => ground({}, 'diameter', ok ? 6 : [5, 7][r.int(0, 1)]),
      };
      const codes = Object.keys(draw), n = r.int(18, 24), bad = r.int(4, 7);
      const list = r.shuffle(Array.from({ length: n }, (_, i) => { const symbol = codes[r.int(0, codes.length - 1)], ok = i >= bad; return { ok, item: { symbol, ...draw[symbol](ok) } }; })).map((x, i) => ({ ok: x.ok, item: { id: `s${i + 1}`, ...x.item } }));
      return { problem: { scale: '1:4000', rules: RULES, symbols: list.map((x) => x.item) }, answer: { ids: list.filter((x) => !x.ok).map((x) => x.item.id) } };
    } },
};
