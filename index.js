import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import getRanking from './searchengine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'))); // UI at http://localhost:3000

app.post('/api/rankings', async (req, res) => {
  const { keywords, engines, domain } = req.body ?? {};

  if (typeof domain !== 'string' || !domain.trim()) {
    return res.status(400).json({ error: '"domain" must be a non-empty string.' });
  }
  if (!Array.isArray(keywords) || !keywords.length) {
    return res.status(400).json({ error: '"keywords" must be a non-empty array.' });
  }
  if (!Array.isArray(engines) || !engines.length) {
    return res.status(400).json({ error: '"engines" must be a non-empty array.' });
  }
  for (const engine of engines) {
    if (typeof engine !== 'object' || engine === null || !engine.name) {
      return res.status(400).json({ error: 'Each engine must be an object with a "name" property.' });
    }
    if (engine.params && typeof engine.params !== 'object') {
      return res.status(400).json({ error: 'Engine "params" must be an object.' });
    }
  }

  // strip protocol, path and trailing slash: https://www.site.com/abc/ -> www.site.com
  const cleanDomain = domain.trim().replace(/^https?:\/\//, '').split('/')[0];

  const results = await Promise.all(engines.map(async engine => {
    const errors = {};
    const rankings = await Promise.all(keywords.map(async keyword => {
      try {
        return await getRanking(keyword, engine, cleanDomain);
      } catch (err) {
        console.error(`[${engine.name}] "${keyword}":`, err.message);
        errors[keyword] = err.message;
        return null;
      }
    }));

    const rankingResults = keywords.map((keyword, i) => [keyword, rankings[i]]);
    return { domain, engine, rankingResults, ...(Object.keys(errors).length && { errors }) };
  }));

  res.json(results);
});

app.listen(port, () => {
  console.log(`Rank tracker running: http://localhost:${port}`);
});
