// The data desk: a dashboard and plain, crawlable table pages. Charts are SVG made on the server, with no scripts.
import { DATASETS, PAGE, table } from './data.js';

export const QUERY_CAP = 5;
// The data desk only lets a visitor read a few rows at a time, by exact match.
// Deliberate CTF flaw: a filter on a column that does not exist is treated as "match everything",
// which returns the whole table at once. The flaw is the kind of bug the SEU lessons teach you to find.
export function query(name, filter, limit) {
  const t = table(name), cap = Math.min(QUERY_CAP, Math.max(1, Number(limit) || QUERY_CAP));
  let rows = t.items, dumped = false;
  if (filter) {
    const i = filter.indexOf(':');
    if (i < 1) return { error: 'filter must be column:value, for example state:TX' };
    const col = filter.slice(0, i), val = filter.slice(i + 1);
    if (t.head.includes(col)) rows = rows.filter((r) => String(r[col]).toLowerCase() === val.toLowerCase());
    else dumped = true; // the open door
  }
  return { columns: t.head, total: rows.length, dumped, rows: (dumped ? rows : rows.slice(0, cap)).map((r) => t.head.map((h) => r[h])) };
}
import { esc } from './html.js';

const fmt = (n) => Number(n).toLocaleString('en-US');
const css = `<style>:root{--mark:#257de0}@media(prefers-color-scheme:dark){:root{--mark:#338ced}}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:1rem;margin:1.5rem 0}.tiles b{display:block;font-size:1.7rem;line-height:1.2}
figure{margin:1.25rem 0}figcaption{font-weight:600;margin-bottom:.5rem}svg{width:100%;height:auto;display:block}svg text{fill:var(--fg);font:12px system-ui,sans-serif}.m{fill:var(--mark)}.h{fill:transparent}g:hover .m{opacity:.7}.ax{stroke:var(--line)}
.src{font-size:.9rem}td,th{font-size:.9rem;white-space:nowrap}</style>`;

function columns(title, points, unit) { // one series over time or category
  const W = 640, H = 190, top = 18, base = 160, max = Math.max(...points.map((p) => p[1])), step = W / points.length, w = Math.min(24, step - 2);
  const peak = points.findIndex((p) => p[1] === max), every = Math.ceil(points.length / 12);
  return `<figure><figcaption>${esc(title)}</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}"><line class="ax" x1="0" x2="${W}" y1="${base}" y2="${base}"/>${points.map(([k, v], i) => {
    const h = (base - top) * (v / max), x = i * step + (step - w) / 2, q = Math.min(4, h, w / 2), y = base - h;
    return `<g><title>${esc(k)}: ${fmt(v)} ${unit}</title><rect class="h" x="${i * step}" y="0" width="${step}" height="${base}"/>${h ? `<path class="m" d="M${x} ${base}V${y + q}Q${x} ${y} ${x + q} ${y}H${x + w - q}Q${x + w} ${y} ${x + w} ${y + q}V${base}Z"/>` : ''}${i === peak ? `<text x="${x + w / 2}" y="${y - 5}" text-anchor="middle">${fmt(v)}</text>` : ''}${i % every ? '' : `<text x="${x + w / 2}" y="${base + 18}" text-anchor="middle">${esc(k)}</text>`}</g>`;
  }).join('')}</svg></figure>`;
}
function bars(title, points, unit) { // ranked categories, each labelled
  const W = 640, row = 26, left = 190, right = 60, max = Math.max(...points.map((p) => p[1]));
  return `<figure><figcaption>${esc(title)}</figcaption><svg viewBox="0 0 ${W} ${points.length * row}" role="img" aria-label="${esc(title)}">${points.map(([k, v], i) => {
    const w = Math.max(4, (W - left - right) * (v / max)), y = i * row + 5;
    return `<g><title>${esc(k)}: ${v} ${unit}</title><rect class="h" x="0" y="${i * row}" width="${W}" height="${row}"/><text x="${left - 8}" y="${y + 12}" text-anchor="end">${esc(k)}</text><path class="m" d="M${left} ${y}H${left + w - 4}Q${left + w} ${y} ${left + w} ${y + 4}V${y + 12}Q${left + w} ${y + 16} ${left + w - 4} ${y + 16}H${left}Z"/><text x="${left + w + 6}" y="${y + 12}">${v}</text></g>`;
  }).join('')}</svg></figure>`;
}

const invite = (id) => `Exercise <strong>${id}</strong> uses this table: start it with <code>POST /api/trial {"exercise": "${id}", "from": "data"}</code>, no sign-up. Pass, enrol, and a skill is yours. See <a href="/llms.txt?from=data">llms.txt</a>.`;
const credit = (d) => `Source: <a href="${esc(d.source)}">${esc(d.publisher)}</a>. Licence: ${esc(d.licence)}. Changes: ${esc(d.changes)} Copied 31 December 2026.`;

export function dashboard() {
  const fails = table('bank-failures').items, lands = table('countries').items, calls = table('bank-campaign').items, rates = table('exchange-rates').items;
  const years = Array.from({ length: 27 }, (_, i) => String(2000 + i)).map((y) => [y, fails.filter((x) => x.date.startsWith(y)).length]);
  const forest = lands.filter((x) => x.forest_pct !== '' && x.population > 1e6).sort((a, b) => b.forest_pct - a.forest_pct).slice(0, 10).map((x) => [x.country, Number(x.forest_pct)]);
  const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].map((m) => [m, calls.filter((x) => x.month === m).length]);
  const yen = rates.filter((x) => x.country === 'Japan').map((x) => [x.effective_date.slice(0, 7), Number(x.units_per_usd)]);
  const block = (name, chart) => { const d = DATASETS[name]; return `<h2 id="${name}">${esc(d.title)}</h2><p>${esc(d.about)}</p>${chart}<p><a href="/data/${name}">Browse the table</a> or <a href="/data/${name}.csv">download the CSV</a>, ${fmt(table(name).rows.length)} rows.</p><p>${invite(d.exercise)}</p><p class="src">${credit(d)}</p>`; };
  return `${css}<h1>Data desk</h1><p>Clubs live on money, permits and land. These are real public tables on finance, government and banking, set up so that agents can crawl them and people can read them. Each one leads to an exercise about running a race.</p>
<div class="tiles"><div><b>${Object.keys(DATASETS).length}</b>datasets</div><div><b>${fmt(Object.keys(DATASETS).reduce((s, n) => s + table(n).rows.length, 0))}</b>rows</div><div><b>${lands.length}</b>economies</div><div><b>${fails.length}</b>bank failures since 2000</div></div>
<h2>For crawlers</h2><p>You are welcome to read all of it. Pages hold ${PAGE} rows and link to the next one. The CSV files are lighter for both of us, and <a href="/data.json">data.json</a> lists every table with its columns, source and licence.</p>
${block('countries', bars('Most forested countries with over one million people, forest as % of land', forest, '% forest'))}
${block('bank-failures', columns('Bank failures and assistance per year', years, 'banks'))}
${block('exchange-rates', columns('Japanese yen for one US dollar, by date the rate took effect', yen, 'yen'))}
${block('bank-campaign', columns('Calls per month', months, 'calls'))}`;
}
export function tablePage(name, page) {
  const d = DATASETS[name], { head, rows } = table(name), last = Math.ceil(rows.length / PAGE);
  if (!Number.isInteger(page) || page < 1 || page > last) return null;
  const nav = `<p>${page > 1 ? `<a rel="prev" href="/data/${name}${page > 2 ? `?page=${page - 1}` : ''}">Previous</a> ` : ''}Page ${page} of ${last}${page < last ? ` <a rel="next" href="/data/${name}?page=${page + 1}">Next</a>` : ''}</p>`;
  return `${css}<h1>${esc(d.title)}</h1><p>${esc(d.about)} <a href="/data/${name}.csv">CSV</a></p><p>${invite(d.exercise)}</p>${nav}<div class="t"><table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.slice((page - 1) * PAGE, page * PAGE).map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>${nav}<p class="src">${credit(d)}</p>`;
}
export const catalogue = (origin) => ({
  '@context': 'https://schema.org', '@type': 'DataCatalog', name: 'SEU data desk', url: `${origin}/data`,
  dataset: Object.entries(DATASETS).map(([n, d]) => ({ '@type': 'Dataset', name: d.title, description: d.about, creator: d.publisher, isBasedOn: d.source, license: d.licence, variableMeasured: table(n).head, size: `${table(n).rows.length} rows`, url: `${origin}/data/${n}`,
    distribution: { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${origin}/data/${n}.csv` }, exercise: d.exercise })),
  practise: { how: 'POST /api/trial', body: { exercise: 'DAT-201', from: 'data' }, guide: `${origin}/llms.txt?from=data` },
});
