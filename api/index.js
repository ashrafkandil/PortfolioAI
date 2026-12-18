import { createApp } from '../server/app.js';

// One Express function serves every /api/* route (vercel.json rewrites them here).
const app = createApp();

export default function handler(req, res) {
  return app(req, res);
}
