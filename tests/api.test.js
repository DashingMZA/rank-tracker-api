import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SERPAPI_API_KEY = 'test-serpapi-key';

const { app } = await import('../index.js');

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0);

  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });

  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close(error => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
});

test('rejects a missing domain', async () => {
  const response = await fetch(`${baseUrl}/api/rankings`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      keywords: ['test'],
      engines: [{ name: 'google' }],
    }),
  });

  assert.equal(response.status, 400);

  const body = await response.json();
  assert.match(body.error, /domain/i);
});

test('rejects an empty domain', async () => {
  const response = await fetch(`${baseUrl}/api/rankings`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      domain: ' ',
      keywords: ['test'],
      engines: [{ name: 'google' }],
    }),
  });

  assert.equal(response.status, 400);
});

test('rejects missing keywords', async () => {
  const response = await fetch(`${baseUrl}/api/rankings`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      domain: 'example.com',
      engines: [{ name: 'google' }],
    }),
  });

  assert.equal(response.status, 400);
});

test('rejects an empty keywords array', async () => {
  const response = await fetch(`${baseUrl}/api/rankings`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      domain: 'example.com',
      keywords: [],
      engines: [{ name: 'google' }],
    }),
  });

  assert.equal(response.status, 400);
});

test('rejects missing search engines', async () => {
  const response = await fetch(`${baseUrl}/api/rankings`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      domain: 'example.com',
      keywords: ['test'],
    }),
  });

  assert.equal(response.status, 400);
});

test('rejects an invalid engine object', async () => {
  const response = await fetch(`${baseUrl}/api/rankings`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      domain: 'example.com',
      keywords: ['test'],
      engines: [null],
    }),
  });

  assert.equal(response.status, 400);
});

test('rejects invalid engine params', async () => {
  const response = await fetch(`${baseUrl}/api/rankings`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      domain: 'example.com',
      keywords: ['test'],
      engines: [
        {
          name: 'google',
          params: 'invalid',
        },
      ],
    }),
  });

  assert.equal(response.status, 400);
});

test('returns a structured response for an unsupported engine', async () => {
  const response = await fetch(`${baseUrl}/api/rankings`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      domain: 'example.com',
      keywords: ['test keyword'],
      engines: [{ name: 'unsupported' }],
    }),
  });

  assert.equal(response.status, 200);

  const body = await response.json();

  assert.equal(body.length, 1);
  assert.equal(body[0].domain, 'example.com');
  assert.deepEqual(body[0].rankingResults, [
    ['test keyword', null],
  ]);
  assert.ok(body[0].errors);
  assert.match(body[0].errors['test keyword'], /not supported/i);
});

test('returns rankings for a successful request', async () => {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      organic_results: [
        { link: 'https://example.com/article' },
      ],
    }),
  });

  try {
    const response = await fetch(`${baseUrl}/api/rankings`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        domain: 'https://example.com/blog',
        keywords: ['test keyword'],
        engines: [{ name: 'google' }],
      }),
    });

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.length, 1);
    assert.deepEqual(body[0].rankingResults, [
      ['test keyword', 1],
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
