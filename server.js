// Local development server. Data and the signing secret live in .data/.
import http from 'node:http';
import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import { createApp } from './lib/app.js';
import { fileStore } from './lib/store.js';

fs.mkdirSync('.data', { recursive: true });
if (!fs.existsSync('.data/secret')) fs.writeFileSync('.data/secret', randomBytes(32).toString('hex'), { mode: 0o600 });
const app = createApp({ secret: fs.readFileSync('.data/secret', 'utf8'), store: fileStore('.data/store.json') });
const port = Number(process.env.PORT || 3000);
http.createServer(app).listen(port, '127.0.0.1', () => console.log(`SEU at http://localhost:${port}`));
