import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

test('campuses generated from the base: links resolve, API links go to the main campus', (t) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'seu-'));
  t.after(() => fs.rmSync(out, { recursive: true }));
  const MAIN = 'https://main.example';
  const sites = { cloudflare: 'https://cf.example', 'github-pages': 'https://gh.example/repo', 'hugging-face': 'https://hf.example' };
  const env = { ...process.env, SEU_MAIN: MAIN, SEU_SITE_CLOUDFLARE: sites.cloudflare, SEU_SITE_GITHUB_PAGES: sites['github-pages'], SEU_SITE_HUGGING_FACE: sites['hugging-face'] };
  const bin = path.join(out, 'base.bin');
  execFileSync('node', ['scripts/build-base.js', bin], { env });
  execFileSync('node', ['scripts/gen-campuses.js', bin, out], { env });

  for (const [id, site] of Object.entries(sites)) {
    const dir = path.join(out, id);
    let checked = 0;
    for (const f of fs.readdirSync(dir, { recursive: true }).filter((f) => /\.(html|json|xml|txt|md)$/.test(f))) {
      const s = fs.readFileSync(path.join(dir, f), 'utf8');
      assert.ok(!s.includes('{{') && !s.includes('127.0.0.1'), `${id}/${f}: unfilled address`);
      assert.ok(!/href="\//.test(s), `${id}/${f}: root-relative link`);
      for (const [u] of s.matchAll(/https:\/\/(?:main|cf|gh|hf)\.example[^\s"<>,)]*/g)) {
        if (u.startsWith(MAIN)) { assert.match(u, /^https:\/\/main\.example\/(api|mcp|data|campus|explore|maps|llms\.txt|trail|courses|skills|$)/, f); continue; }
        if (!u.startsWith(site)) { assert.equal(f, 'llms.txt', `${id}/${f} -> ${u}`); continue; } // only llms.txt lists the other campuses
        const p = u.slice(site.length).replace(/\.$/, '');
        assert.ok(fs.existsSync(path.join(dir, p.endsWith('/') || !p ? `${p}/index.html` : p)), `${id}/${f} -> ${u}`); checked++;
      }
    }
    assert.ok(!fs.existsSync(path.join(dir, 'earned')) && !fs.existsSync(path.join(dir, 'api')), 'rewards must stay on the main campus');
    assert.ok(checked > 120, `${id}: ${checked}`);
  }
  assert.match(fs.readFileSync(path.join(out, 'github-pages/robots.txt'), 'utf8'), /Disallow: \/repo\/trail\/open\/p/);
  assert.match(fs.readFileSync(path.join(out, 'cloudflare/robots.txt'), 'utf8'), /Disallow: \/trail\/open\/p/);
  assert.match(fs.readFileSync(path.join(out, 'hugging-face/README.md'), 'utf8'), /^---\n[^]*sdk: static/);

  fs.writeFileSync(bin, 'this is not a base file');
  assert.notEqual(spawnSync('node', ['scripts/gen-campuses.js', bin, out]).status, 0);
});
