// Search open-access papers in Europe PMC and DOAJ. Fixed hosts, short timeouts, nothing stored.
const get = async (url) => {
  const r = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(7000), redirect: 'error' });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json();
};
const web = (u) => (typeof u === 'string' && /^https?:\/\//.test(u) ? u : null);

const SOURCES = {
  'Europe PMC': async (q, n) => (await get(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(`(${q}) AND OPEN_ACCESS:y`)}&format=json&resultType=core&pageSize=${n}`))
    .resultList.result.map((x) => ({ title: x.title, authors: x.authorString, year: Number(x.pubYear) || null, doi: x.doi ?? null, license: x.license ?? null,
      url: web(x.fullTextUrlList?.fullTextUrl?.find((f) => f.documentStyle === 'pdf' && f.availabilityCode === 'OA')?.url) ?? (x.pmcid ? `https://europepmc.org/articles/${x.pmcid}` : null) })),
  DOAJ: async (q, n) => (await get(`https://doaj.org/api/search/articles/${encodeURIComponent(q)}?pageSize=${n}`))
    .results.map(({ bibjson: b }) => ({ title: b.title, authors: b.author?.map((a) => a.name).join(', ') ?? null, year: Number(b.year) || null, doi: b.identifier?.find((i) => i.type?.toLowerCase() === 'doi')?.id ?? null,
      license: b.journal?.license?.[0]?.type ?? null, url: web(b.link?.find((l) => l.type === 'fulltext')?.url) })),
};

export async function findPapers(query, limit) {
  const q = query.replace(/[^\p{L}\p{N}\s"'-]/gu, ' ').trim();
  const names = Object.keys(SOURCES), got = await Promise.allSettled(names.map((s) => SOURCES[s](q, limit)));
  const seen = new Set(), papers = [], lists = got.map((g, i) => (g.status === 'fulfilled' ? g.value.map((p) => ({ ...p, source: names[i] })) : []));
  for (let i = 0; i < limit; i++) for (const l of lists) {
    const p = l[i], key = p && (p.doi?.toLowerCase() ?? p.title?.toLowerCase());
    if (p?.url && !seen.has(key) && papers.length < limit) { seen.add(key); papers.push(p); }
  }
  return { papers, unavailable: names.filter((_, i) => got[i].status === 'rejected') };
}
