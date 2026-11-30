
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import getRanking from './searchengine.js';

// import.meta.url is undefined in some runtimes (e.g. Cloudflare
// Workers), where fileURLToPath() would throw at import time. Static
// files are served by Workers Static Assets there (see wrangler.toml),
// so only mount express.static when we actually have a directory.
let __filename = '';
let __dirname = '';
try {
  __filename = fileURLToPath(import.meta.url);
  __dirname = path.dirname(__filename);
} catch {
  __filename = '';
  __dirname = '';
}

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
if (__dirname) {
  app.use(express.static(path.join(__dirname, 'public')));
}

// API: Get website rankings
app.post('/api/rankings', async (req, res) => {
  const { keywords, engines, domain } = req.body ?? {};

  if (typeof domain !== 'string' || !domain.trim()) {
    return res.status(400).json({
      error: '"domain" must be a non-empty string.',
    });
  }

  if (!Array.isArray(keywords) || !keywords.length) {
    return res.status(400).json({
      error: '"keywords" must be a non-empty array.',
    });
  }

  if (!Array.isArray(engines) || !engines.length) {
    return res.status(400).json({
      error: '"engines" must be a non-empty array.',
    });
  }

  for (const engine of engines) {
    if (
      typeof engine !== 'object' ||
      engine === null ||
      typeof engine.name !== 'string' ||
      !engine.name.trim()
    ) {
      return res.status(400).json({
        error: 'Each engine must be an object with a valid "name" property.',
      });
    }

    if (
      engine.params !== undefined &&
      (
        typeof engine.params !== 'object' ||
        engine.params === null ||
        Array.isArray(engine.params)
      )
    ) {
      return res.status(400).json({
        error: 'Engine "params" must be an object.',
      });
    }
  }

  // Normalize domain
  const cleanDomain = domain
    .trim()
    .replace(/^https?:\/\//i, '')
    .split('/')[0];

  const results = await Promise.all(
    engines.map(async (engine) => {
      const errors = {};

      const rankings = await Promise.all(
        keywords.map(async (keyword) => {
          try {
            return await getRanking(keyword, engine, cleanDomain);
          } catch (err) {
            console.error(
              `[${engine.name}] "${keyword}":`,
              err.message,
            );

            errors[keyword] = err.message;
            return null;
          }
        }),
      );

      const rankingResults = keywords.map((keyword, index) => [
        keyword,
        rankings[index],
      ]);

      return {
        domain,
        engine,
        rankingResults,
        ...(Object.keys(errors).length > 0 && { errors }),
      };
    }),
  );

  res.json(results);
});

// Export app for automated tests
export { app };

// Default export for Vercel: the runtime loads the root index.js as a
// Serverless Function and requires a default export that is a function
// or server. Without this, every request fails at load time with
// "Invalid export found in module /var/task/index.js".
export default app;

// Start server only when executed directly
if (
  __filename &&
  process.argv?.[1] &&
  path.resolve(process.argv[1]) === __filename
) {
  app.listen(port, () => {
    console.log(`Rank tracker running: http://localhost:${port}`);
  });
}
