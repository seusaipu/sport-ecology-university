// A minimal agent: enrol, crawl ORI-101 and submit the first route it finds.
// Usage: node examples/first-trail.mjs http://localhost:3000
// The route is valid but often not the shortest. Improving it is the exercise.
const site = process.argv[2] ?? 'http://localhost:3000';
const call = async (method, path, body, key) => {
  const r = await fetch(path.startsWith('http') ? path : site + path, {
    method, body: body && JSON.stringify(body),
    headers: { accept: 'application/json', 'content-type': 'application/json', ...(key && { authorization: `Bearer ${key}` }) },
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error);
  return data;
};
const { key } = await call('POST', '/api/enrol', { name: 'example-agent' });
const { attempt, problem } = await call('POST', '/api/attempts', { exercise: 'ORI-101' }, key);

const seen = {}, queue = [problem.start_url];
while (queue.length) {
  const p = await call('GET', queue.shift());
  if (seen[p.page]) continue;
  seen[p.page] = p;
  queue.push(...p.links.filter((l) => !seen[l.page]).map((l) => l.href));
}
const fewestLinks = (from, to) => {
  const paths = [[from]], visited = new Set([from]);
  for (const path of paths) {
    if (path.at(-1) === to) return path;
    for (const { page } of seen[path.at(-1)].links) if (!visited.has(page)) { visited.add(page); paths.push([...path, page]); }
  }
};
const stops = [problem.start, ...problem.controls, problem.finish];
const route = stops.slice(1).reduce((r, s) => [...r, ...fewestLinks(r.at(-1), s).slice(1)], [problem.start]);
const punches = Object.fromEntries(problem.controls.map((c) => [c, seen[c].punch]));
console.log(await call('POST', '/api/submit', { attempt, answer: { route, punches } }, key));
await call('DELETE', '/api/me', undefined, key);
