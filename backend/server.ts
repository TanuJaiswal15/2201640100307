// server.ts
// Express server setup for URL Shortener Microservice

import express = require('express');
import { Log } from '../frontend/src/loggingMiddleware';
import cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors({ origin: "*" }));

const PORT = process.env.PORT || 4000;

// In-memory store for URLs
const urlStore: Record<string, {
  url: string;
  expiry: string;
  createdAt: string;
  clicks: Array<{ timestamp: string; referrer?: string; geo?: string }>;
}> = {};

function generateShortcode(length = 6) {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

app.get('/', (req, res) => {
  res.send('URL Shortener Microservice is running');
});

app.post('/shorturls', async (req, res) => {
  const { url, validity, shortcode } = req.body;
  if (!url || typeof url !== 'string' || !/^https?:\/\/.+/.test(url)) {
    await Log('backend', 'error', 'route', 'Invalid or missing URL in POST /shorturls');
    return res.status(400).json({ error: 'Invalid or missing URL' });
  }
  let validMinutes = typeof validity === 'number' && validity > 0 ? validity : 30;
  let code = shortcode && typeof shortcode === 'string' ? shortcode : generateShortcode();
  if (urlStore[code]) {
    await Log('backend', 'error', 'route', 'Shortcode already exists in POST /shorturls');
    return res.status(409).json({ error: 'Shortcode already exists' });
  }
  const createdAt = new Date().toISOString();
  const expiry = new Date(Date.now() + validMinutes * 60000).toISOString();
  urlStore[code] = { url, expiry, createdAt, clicks: [] };
  await Log('backend', 'info', 'route', `Short URL created: ${code}`);
  res.status(201).json({ shortLink: `http://localhost:${PORT}/${code}`, expiry });
});

app.get('/:shortcode', async (req, res) => {
  const { shortcode } = req.params;
  const entry = urlStore[shortcode];
  if (!entry) {
    await Log('backend', 'error', 'route', 'Shortcode not found in GET /:shortcode');
    return res.status(404).json({ error: 'Shortcode not found' });
  }
  if (new Date() > new Date(entry.expiry)) {
    await Log('backend', 'warn', 'route', 'Short link expired in GET /:shortcode');
    return res.status(410).json({ error: 'Short link expired' });
  }
  // Record click
  const click: { timestamp: string; referrer?: string; geo?: string } = {
    timestamp: new Date().toISOString()
  };
  const referrer = req.get('referer');
  if (referrer) {
    click.referrer = referrer;
  }
  entry.clicks.push(click);
  await Log('backend', 'info', 'route', `Redirected to original URL for shortcode: ${shortcode}`);
  res.redirect(entry.url);
});

app.get('/shorturls/:shortcode', async (req, res) => {
  const { shortcode } = req.params;
  const entry = urlStore[shortcode];
  if (!entry) {
    await Log('backend', 'error', 'route', 'Shortcode not found in GET /shorturls/:shortcode');
    return res.status(404).json({ error: 'Shortcode not found' });
  }
  await Log('backend', 'info', 'route', `Stats retrieved for shortcode: ${shortcode}`);
  res.json({
    url: entry.url,
    createdAt: entry.createdAt,
    expiry: entry.expiry,
    totalClicks: entry.clicks.length,
    clicks: entry.clicks
  });
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});

// To run the server, use the following command:
// npx ts-node --loader ts-node/esm server.ts
