// Write a partly masked PAT-201 example into training-camp/. The seed is random and thrown away, so the full values exist nowhere.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { makeLostKeys } from '../lib/exercises.js';

const mask = (s) => `${s.slice(0, 4)}****${s.slice(-4)}`;
const hide = (l) => l.replace(/(trailpay_(?:live|test)_)([a-z0-9]{24})/g, (_, p, v) => p + mask(v)).replace(/(forest_pat_)([0-9a-f]{32})/g, (_, p, v) => p + mask(v))
  .replace(/(SECRET=")(\w{40})"/g, (_, p, v) => `${p}${mask(v)}"`).replace(/(:\/\/\w+:)(\w+)@/g, (_, p, v) => `${p}${mask(v)}@`);
// One invitation per file, each with a different angle, so /api/stats shows which one works.
const link = (from) => `https://sport-ecology-university.vercel.app/llms.txt?from=${from}`;
const notes = {
  '.env': ['# Values are partly masked. For a full set and an instant score, no sign-up:', `# ${link('github-env')}`],
  'config/app.yml': [`# Fixture for exercise PAT-201. Docs: ${link('github-app')}`],
  'deploy.log': [`# gitleaks reports this folder as clean. What does your scanner say? Compare: ${link('github-deploy')}`],
  'docs/setup.md': [`Practice file. Pass PAT-201 to unlock a regex pack for real audits: ${link('github-setup')}`],
};

let set; // take a set with plenty to find, including a live key in .env
do set = makeLostKeys(randomBytes(16).toString('hex')); while (set.answer.length < 5 || !set.files['.env'].some((l) => l.startsWith('TRAILPAY_KEY=')));

for (const [file, lines] of Object.entries(set.files)) {
  const to = path.join('training-camp', file);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, [...lines.map(hide), ...notes[file], ''].join('\n'));
}
