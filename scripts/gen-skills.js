// Copy content/skills/*.md to skills/<name>/SKILL.md, where skill installers look.
import fs from 'node:fs';

for (const f of fs.readdirSync('content/skills')) {
  const dir = `skills/${f.replace('.md', '')}`;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${dir}/SKILL.md`, fs.readFileSync(`content/skills/${f}`, 'utf8').replaceAll('{{origin}}', 'https://sport-ecology-university.vercel.app'));
}
