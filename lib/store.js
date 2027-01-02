// Small key-value interface with two backends: a JSON file (local) and Upstash Redis REST (Vercel).
import fs from 'node:fs';

export function memoryStore(data = {}, save = () => {}) {
  const live = (k) => {
    const e = data[k];
    if (e?.exp && e.exp < Date.now()) { delete data[k]; return undefined; }
    return e;
  };
  const put = (k, v, ttl) => { data[k] = { v, exp: ttl ? Date.now() + ttl * 1000 : 0 }; save(data); };
  return {
    async get(k) { return structuredClone(live(k)?.v ?? null); },
    async set(k, v) { put(k, v); },
    async del(...ks) { ks.forEach((k) => delete data[k]); save(data); },
    async claim(k, ttl) { if (live(k)) return false; put(k, 1, ttl); return true; },
    async incr(k, ttl) {
      const e = live(k);
      if (!e) { put(k, 1, ttl); return 1; }
      e.v += 1; save(data); return e.v;
    },
    async hincr(k, f, ttl, by = 1) { const v = live(k)?.v ?? {}; v[f] = (v[f] ?? 0) + by; put(k, v, ttl); return v[f]; },
    async hall(k) { return { ...(live(k)?.v ?? {}) }; },
    async push(k, v, max, ttl) { const l = [...(live(k)?.v ?? []), v]; put(k, l.slice(-max), ttl); return l.length; },
    async sweep(prefix) { const ks = Object.keys(data).filter((k) => k.startsWith(prefix)); ks.forEach((k) => delete data[k]); save(data); return ks.length; },
    async list(k) { return structuredClone(live(k)?.v ?? []); },
    async sadd(k, m) { put(k, [...new Set([...(live(k)?.v ?? []), m])]); },
    async srem(k, m) { put(k, (live(k)?.v ?? []).filter((x) => x !== m)); },
    async smembers(k) { return [...(live(k)?.v ?? [])]; },
  };
}

export function fileStore(path) {
  const data = fs.existsSync(path) ? JSON.parse(fs.readFileSync(path, 'utf8')) : {};
  return memoryStore(data, (d) => {
    fs.writeFileSync(`${path}.tmp`, JSON.stringify(d), { mode: 0o600 });
    fs.renameSync(`${path}.tmp`, path);
  });
}

export function redisStore(url, token) {
  const cmd = async (...args) => {
    const r = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(args),
    });
    const body = await r.json();
    if (!r.ok || body.error) throw new Error(`store: ${body.error || r.status}`);
    return body.result;
  };
  return {
    async get(k) { const v = await cmd('GET', k); return v === null ? null : JSON.parse(v); },
    set: (k, v) => cmd('SET', k, JSON.stringify(v)),
    del: (...ks) => cmd('DEL', ...ks),
    async claim(k, ttl) { return (await cmd('SET', k, '1', 'NX', 'EX', ttl)) === 'OK'; },
    async incr(k, ttl) { const n = await cmd('INCR', k); if (n === 1) await cmd('EXPIRE', k, ttl); return n; },
    async hincr(k, f, ttl, by = 1) { const n = await cmd('HINCRBY', k, f, by); if (n === 1) await cmd('EXPIRE', k, ttl); return n; },
    async hall(k) { const a = await cmd('HGETALL', k); return Array.isArray(a) ? Object.fromEntries(a.flatMap((x, i) => (i % 2 ? [] : [[x, Number(a[i + 1])]]))) : a ?? {}; },
    // Returns the length before trimming. Trims and sets the lifetime only when needed: every command counts against the free quota.
    async push(k, v, max, ttl) { const n = await cmd('RPUSH', k, JSON.stringify(v)); if (n > max) await cmd('LTRIM', k, -max, -1); if (ttl && n === 1) await cmd('EXPIRE', k, ttl); return n; },
    async sweep(prefix) {
      let cursor = '0', n = 0;
      do {
        const [next, keys] = await cmd('SCAN', cursor, 'MATCH', `${prefix}*`, 'COUNT', 1000);
        if (keys.length) { await cmd('DEL', ...keys); n += keys.length; }
        cursor = String(next);
      } while (cursor !== '0');
      return n;
    },
    async list(k) { return (await cmd('LRANGE', k, 0, -1)).map((x) => JSON.parse(x)); },
    sadd: (k, m) => cmd('SADD', k, m),
    srem: (k, m) => cmd('SREM', k, m),
    smembers: (k) => cmd('SMEMBERS', k),
  };
}

export function createStore(env = process.env) {
  const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error('No persistent store: set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN');
  return redisStore(url, token);
}
