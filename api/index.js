import { createApp } from '../lib/app.js';
import { createStore } from '../lib/store.js';

let app;
export default async function handler(req, res) {
  try {
    app ??= createApp({ secret: process.env.SEU_SECRET, store: createStore() });
  } catch (err) {
    console.error(err.message);
    res.statusCode = 503;
    return res.end('SEU is not configured yet.');
  }
  return app(req, res);
}
