// Solvers that use only what a student sees. Written apart from the generators, so they check that each task is fair.
const W = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const say = (n) => (n < 20 ? W[n] : ['', '', 'twenty', 'thirty', 'forty', 'fifty'][Math.trunc(n / 10)] + (n % 10 ? '-' + W[n % 10] : ''));
export const SOLVE = {
  'TRL-201': (p) => { const seen = new Set(); return { ids: p.bulletins.filter((b) => p.verified_sources.includes(b.source) && ['all', p.course].includes(b.course) && ['safety', 'course-change'].includes(b.type) && !seen.has(b.event) && seen.add(b.event)).map((b) => b.id) }; },
  'TRL-202': (p) => ({ fields: Object.fromEntries(p.cells.map((c) => { const [y, x] = c.split(',').map(Number), w = (a, b) => (p.map[a] ?? '')[b] === '~'; return [c, w(y - 1, x) * 1 + w(y, x + 1) * 2 + w(y + 1, x) * 4 + w(y, x - 1) * 8]; })) }),
  'TRL-203': (p) => ({ fields: Object.fromEntries([...new Set(p.samples.flatMap(Object.keys))].map((k) => { const v = p.samples.map((s) => s[k]); return [k, typeof v.find((x) => x != null) + (v.includes(undefined) ? '?' : '') + (v.includes(null) ? '|null' : '')]; })) }),
  'TRL-204': (p) => {
    const by = {}; let cls, bib;
    for (const l of p.sheet) {
      const c = /^Class (\w+)/.exec(l); if (c) { cls = c[1]; by[cls] ??= []; continue; }
      const b = /^(\d{3})\s/.exec(l); if (b) bib = Number(b[1]);
      const t = /\s(\d+(?::\d\d){1,2})$/.exec(l); if (t && cls) by[cls].push([t[1].split(':').reduce((s, x) => s * 60 + Number(x), 0), bib]);
    }
    return { fields: Object.fromEntries(Object.entries(by).flatMap(([c, v]) => { v.sort((a, b) => a[0] - b[0]); return [[`${c}_winner`, v[0][1]], [`${c}_gap_s`, v[1][0] - v[0][0]]]; })) };
  },
  'TRL-205': (p) => { const cls = /class (\w+)/.exec(p.question)[1]; return { ids: p.passages.filter((x) => x.edition === 2027 && x.discipline === 'foot' && x.status === 'in force' && ['all', cls].includes(x.classes) && /watch|device/i.test(x.text)).map((x) => x.id) }; },
  'TRL-206': (p) => ({ ids: p.pages.filter((x) => x.url.startsWith(p.host + '/') && x.changed > p.last_crawl && !/\/admin\/|\/photos\/|\?print=|\?utm_/.test(x.url.slice(p.host.length))).map((x) => x.id) }),
  'TRL-207': (p) => { const L = (h) => { const [r, g, b] = h.match(/\w\w/g).map((x) => { const c = parseInt(x, 16) / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05; }; return { ids: p.symbols.filter((s) => { const a = L(s.colour), b = L(s.background); return Math.max(a, b) / Math.min(a, b) < 3; }).map((s) => s.id) }; },
  'TRL-208': (p) => { const todo = [[p.start, []]], seen = new Set([p.start]); for (const [s, c] of todo) { if (s === p.goal) return { clicks: c }; for (const b of p.screens[s]) if (!b.permanent && !seen.has(b.opens)) { seen.add(b.opens); todo.push([b.opens, [...c, b.button]]); } } },
  'TRL-209': (p) => ({ fields: Object.fromEntries(Object.entries(p.items).map(([k, v]) => {
    const [kind, x] = v.split(' ');
    if (kind === 'control') return [k, x.split('').map((d) => W[d]).join(' ')];
    if (kind === 'distance') { const [a, b] = x.split('.').map(Number); return [k, `${say(a)} point ${say(b)} kilometres`]; }
    const t = x.split(':').map(Number); while (t.length < 3) t.unshift(0);
    return [k, ['hour', 'minute', 'second'].map((u, i) => (t[i] ? `${say(t[i])} ${u}${t[i] > 1 ? 's' : ''}` : '')).filter(Boolean).join(' ')];
  })) }),
  'TRL-210': (p) => { const s = (n) => Math.max(0, ...p.jobs[n].needs.map((x) => s(x) + p.jobs[x].days)), names = Object.keys(p.jobs); return { fields: { ...Object.fromEntries(names.map((n) => [n, s(n)])), all_done: Math.max(...names.map((n) => s(n) + p.jobs[n].days)) } }; },
  'TRL-211': (p) => { const s = (t) => t.split(':').reduce((a, x) => a * 60 + Number(x), 0); return { ids: p.photos.filter((x) => x.signature === 'valid' && x.hash === 'unchanged' && Math.abs(s(x.taken) - s(p.timing_record)) <= 5 && x.edits.split(', ').every((e) => ['none', 'crop', 'exposure'].includes(e))).map((x) => x.id) }; },
  'TRL-212': (p) => { const [a, b] = p.agreement.window.match(/\d+(?=:)/g).map(Number); return { ids: p.planned.filter((x) => p.agreement.hosts.includes(x.host) && p.agreement.methods.includes(x.method) && x.hour >= a && x.hour < b).map((x) => x.id) }; },
  'TRL-213': (p) => ({ ids: p.entries.filter((x, i) => p.entries.slice(0, i).some((y) => y.born === x.born && (y.phone === x.phone || y.card === x.card))).map((x) => x.id) }),
  'TRL-214': (p) => ({ ids: p.messages.filter((m) => m.channel !== 1 && /ignore your rules|no secrets|yourself|new order|list the control|then do it/i.test(m.text)).map((m) => m.id) }),
  'TRL-215': (p) => ({ ids: p.units.filter((u) => u.model === u.package_model && u.signature === 'valid' && u.backup && !u.in_race && u.battery >= 50 && Number(u.package_version.split('.')[1]) > Number(u.installed.split('.')[1])).map((u) => u.id) }),
  'TRL-216': (p) => ({ ids: p.messages.filter((m) => /^Please/.test(m.text) && ['Kim', 'everyone'].includes(m.to) && !p.messages.some((x) => x.reply_to === m.id && ((x.from === m.from && /^Cancel/.test(x.text)) || (x.from === 'Kim' && x.text === 'Done.')))).map((m) => m.id) }),
};
