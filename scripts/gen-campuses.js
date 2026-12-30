// Step 2: generate every campus in a base file.
// Usage: node scripts/gen-campuses.js [base-file] [out-dir]
import fs from 'node:fs';
import path from 'node:path';
import * as flatbuffers from 'flatbuffers';
import { seu } from '../lib/campus-base.js';

const [src = 'dist/seu-base.bin', out = 'dist'] = process.argv.slice(2);
const buf = new flatbuffers.ByteBuffer(new Uint8Array(fs.readFileSync(src)));
if (buf.capacity() < 8 || !seu.Base.bufferHasIdentifier(buf)) throw new Error(`${src} is not an SEU base file`);
const base = seu.Base.getRootAsBase(buf).unpack();

function campus(id, site, files, fill) {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Bad campus id: ${id}`);
  const dir = path.resolve(out, id);
  fs.rmSync(dir, { recursive: true, force: true });
  for (const f of files) {
    const to = path.resolve(dir, f.path);
    if (!to.startsWith(dir + path.sep)) throw new Error(`Path leaves the campus: ${f.path}`);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, fill(f.body));
  }
  console.log(`${id}: ${files.length} files for ${site || 'an address to be set after the first deployment'}`);
}

campus(base.mainId, base.main, base.mainFiles, (s) => s);
for (const c of base.campuses) {
  const vars = { main: base.main, site: c.site, site_path: new URL(c.site).pathname.replace(/\/$/, '') };
  campus(c.id, c.site, [...base.files, ...c.extra], (s) => s.replace(/\{\{(main|site|site_path)\}\}/g, (_, k) => vars[k]));
}
