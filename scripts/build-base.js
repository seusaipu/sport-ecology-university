// Step 1: render the shared content once and pack it, with the campus list, into a FlatBuffer.
// Usage: node scripts/build-base.js [out-file]
// Addresses come from campuses.json; SEU_MAIN and SEU_SITE_<ID> (e.g. SEU_SITE_GITHUB_PAGES) override them.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createHash } from 'node:crypto';
import * as flatbuffers from 'flatbuffers';
import { createApp } from '../lib/app.js';
import { memoryStore } from '../lib/store.js';
import { VENUES, recentGuests } from '../lib/campus.js';
import { seu } from '../lib/campus-base.js';

const OUT = process.argv[2] ?? 'dist/seu-base.bin';
const config = JSON.parse(fs.readFileSync('campuses.json', 'utf8'));
const address = (label, v) => {
  if (!/^https?:\/\/[^\s"'<>{}]+$/.test(v)) throw new Error(`${label} must be an http(s) address`);
  return v.replace(/\/+$/, '');
};
const mainSite = process.env.SEU_MAIN || config.main.site;
const main = mainSite ? address('Main campus', mainSite) : '';
if (!/^[a-z0-9-]+$/.test(config.main.id)) throw new Error('Bad main campus id');
const campuses = [];
for (const c of config.campuses) {
  if (!/^[a-z0-9-]+$/.test(c.id) || c.id === config.main.id || campuses.some((x) => x.id === c.id)) throw new Error(`Bad or repeated campus id: ${c.id}`);
  const site = process.env[`SEU_SITE_${c.id.toUpperCase().replaceAll('-', '_')}`] || c.site;
  if (site) campuses.push({ ...c, site: address(c.id, site) });
  else console.log(`Skipped ${c.id}: no address yet`);
}
if (campuses.length && !main) throw new Error('Satellites need the main campus address: set SEU_MAIN or main.site in campuses.json');

const campusList = campuses.map((c) => `- ${c.name}: ${c.site}/llms.txt\n`).join('');

// The open trail is not graded, so its seed may be public. It stays the same from Monday to Sunday.
const trailSecret = createHash('sha256').update(`open-trail-${Math.floor((Date.now() / 86400000 + 3) / 7)}`).digest('hex');
const srv = http.createServer(createApp({ secret: trailSecret, store: memoryStore() })).listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r));
const local = `http://127.0.0.1:${srv.address().port}`;
const get = async (p, accept = 'text/html') => {
  const r = await fetch(local + p, { headers: { accept } });
  if (!r.ok) throw new Error(`${p}: ${r.status}`);
  return r.text();
};
const VENUE_PAGES = ['/campus', ...Object.keys(VENUES).map((v) => `/campus/${v}`)];
const files = [];
const add = (p, body) => {
  if (body.includes(local)) throw new Error(`${p} still contains a local address`);
  files.push(new seu.FileT(p.replace(/^\//, ''), body));
};
const place = (p) => (/^\/(api|data|explore|maps|campus\/\w+\/)/.test(p) ? `{{main}}${p}` : `{{site}}${p}${/\.\w+$/.test(p) || p === '/' ? '' : '/'}`);
const html = async (p) => add(path.posix.join(p, 'index.html'),
  (await get(p)).replaceAll(`href="${local}/`, 'href="/').replace(/href="(\/[^"]*)"/g, (_, h) => `href="${place(h)}"`));

try {
  const courses = ['orienteering', 'ecology', 'physiology', 'patrol', 'library', 'trailhead', 'data', 'campus', 'maps'];
  for (const p of ['/', ...VENUE_PAGES, '/trail/open', ...courses.map((c) => `/courses/${c}`)]) await html(p);
  for (const c of courses) add(`/courses/${c}.md`, await get(`/courses/${c}.md`));

  for (const s of ['seu-student', 'polite-crawler', 'open-paper-finder', 'media-saver']) add(`/skills/${s}.md`, (await get(`/skills/${s}.md`)).replaceAll(local, '{{main}}'));

  // Static hosts cannot negotiate formats, so each trail page also has a .json twin.
  const trailJson = async (p) => {
    const d = JSON.parse(await get(p, 'application/json'));
    d.links.forEach((l) => { l.href = `{{site}}/trail/open/${l.page}.json`; });
    if (d.message) d.message = 'You reached the finish. To have a route graded, enrol: POST {{main}}/api/enrol. See {{site}}/llms.txt.';
    add(`${p}.json`, JSON.stringify(d, null, 2));
    return d.links.map((l) => l.page);
  };
  const seen = new Set(), todo = await trailJson('/trail/open');
  while (todo.length) {
    const id = todo.pop();
    if (seen.has(id)) continue;
    seen.add(id); todo.push(...await trailJson(`/trail/open/${id}`)); await html(`/trail/open/${id}`);
  }
  add('llms.txt', (await get('/llms.txt?from=campus'))
    .replace(`GET ${local}/trail/open with "Accept: application/json". Follow the links. Protected pages are also listed in robots.txt.`,
      'GET {{site}}/trail/open.json and follow the links. Protected pages are marked in the data.')
    .replaceAll(`${local}/api`, '{{main}}/api').replaceAll(`${local}/mcp`, '{{main}}/mcp').replaceAll(`${local}/data`, '{{main}}/data').replaceAll(`${local}/explore`, '{{main}}/explore').replaceAll(`${local}/maps`, '{{main}}/maps').replaceAll(local, '{{site}}')
    + `\n## Campuses\n\nThis is a satellite campus with lessons and the open trail. Enrolment and grading are at the main campus.\n\n- Main: {{main}}/llms.txt\n${campusList}`);
  add('robots.txt', (await get('/robots.txt')).replaceAll(local, '{{site}}').replaceAll('Disallow: /', 'Disallow: {{site_path}}/'));
  add('sitemap.xml', (await get('/sitemap.xml')).replace(/<loc>([^<]*)<\/loc>/g, (_, u) => `<loc>${place(new URL(u).pathname)}</loc>`));
  add('campus/guests.json', JSON.stringify({ note: 'Virtual guests of the last 24 hours, simulated with a diffusion model. Not real people.', updated: new Date().toISOString(), guests: recentGuests(24) }));
  add('.nojekyll', '');
} finally { srv.close(); srv.closeAllConnections(); }

const mainFiles = [];
const pack = (p, edit = (s) => s) => mainFiles.push(new seu.FileT(p, edit(fs.readFileSync(p, 'utf8'))));
for (const p of ['api/index.js', 'vercel.json', 'public/.keep', ...['app', 'exercises', 'html', 'mcp', 'papers', 'store', 'trailhead', 'data', 'dashboard', 'rng', 'campus', 'campus-pages', 'explore', 'insights', 'maps'].map((f) => `lib/${f}.js`)]) pack(p);
for (const f of fs.readdirSync('content', { recursive: true }).map((f) => f.replaceAll('\\', '/')).sort()) {
  if (f.startsWith('marketing') || fs.statSync(`content/${f}`).isDirectory()) continue;
  pack(`content/${f}`, (s) => (f === 'llms.txt' && campusList ? `${s}\n## Campuses\n\nThis is the main campus. Satellites carry the lessons and an open trail:\n\n${campusList}` : s));
}
pack('package.json', (s) => { const { name, version, private: p, type, description, engines } = JSON.parse(s); return JSON.stringify({ name, version, private: p, type, description, engines }, null, 2); });

const base = new seu.BaseT(main, new Date().toISOString(), files,
  campuses.map((c) => new seu.CampusT(c.id, c.name, c.site, Object.entries(c.extra ?? {}).map(([p, b]) => new seu.FileT(p, b)))),
  config.main.id, mainFiles);
const b = new flatbuffers.Builder(1 << 17);
seu.Base.finishBaseBuffer(b, base.pack(b));
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, b.asUint8Array());
console.log(`${OUT}: main campus + ${campuses.length} satellites, ${b.asUint8Array().length} bytes`);
