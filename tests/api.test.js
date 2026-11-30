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
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
});

async function postRankings(body) {
  return fetch(`${baseUrl}/api/rankings`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

// Mock ONLY the external SerpApi request. Local calls to the Express app
// must still reach the real server, so any other URL is passed through to
// the original fetch. (Mocking every fetch breaks the success test: the
// local POST would get the SerpApi mock body back instead of a ranking.)
function mockSerpApi(data) {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (url, init) => {
    if (String(url).includes('serpapi.com')) {
      assert.match(String(url), /serpapi\.com/i);

      return {
        ok: true,
        status: 200,
        json: async () => data,
      };
    }

    return originalFetch(url, init);
  };

  return originalFetch;
}

test('rejects a missing domain', async () => {
  const response = await postRankings({
    keywords: ['test'],
    engines: [{ name: 'google' }],
  });

  assert.equal(response.status, 400);

  const body = await response.json();
  assert.match(body.error, /domain/i);
});

test('rejects an empty domain', async () => {
  const response = await postRankings({
    domain: ' ',
    keywords: ['test'],
    engines: [{ name: 'google' }],
  });

  assert.equal(response.status, 400);

  const body = await response.json();
  assert.match(body.error, /domain/i);
});

test('rejects a non-string domain', async () => {
  const response = await postRankings({
    domain: 123,
    keywords: ['test'],
    engines: [{ name: 'google' }],
  });

  assert.equal(response.status, 400);

  const body = await response.json();
  assert.match(body.error, /domain/i);
});

test('rejects missing keywords', async () => {
  const response = await postRankings({
    domain: 'example.com',
    engines: [{ name: 'google' }],
  });

  assert.equal(response.status, 400);

  const body = await response.json();
  assert.match(body.error, /keywords/i);
});

test('rejects an empty keywords array', async () => {
  const response = await postRankings({
    domain: 'example.com',
    keywords: [],
    engines: [{ name: 'google' }],
  });

  assert.equal(response.status, 400);

  const body = await response.json();
  assert.match(body.error, /keywords/i);
});

test('rejects non-array keywords', async () => {
  const response = await postRankings({
    domain: 'example.com',
    keywords: 'test',
    engines: [{ name: 'google' }],
  });

  assert.equal(response.status, 400);

  const body = await response.json();
  assert.match(body.error, /keywords/i);
});

test('rejects missing search engines', async () => {
  const response = await postRankings({
    domain: 'example.com',
    keywords: ['test'],
  });

  assert.equal(response.status, 400);

  const body = await response.json();
  assert.match(body.error, /engines/i);
});

test('rejects non-array search engines', async () => {
  const response = await postRankings({
    domain: 'example.com',
    keywords: ['test'],
    engines: 'google',
  });

  assert.equal(response.status, 400);

  const body = await response.json();
  assert.match(body.error, /engines/i);
});

test('rejects an invalid engine object', async () => {
  const response = await postRankings({
    domain: 'example.com',
    keywords: ['test'],
    engines: [null],
  });

  assert.equal(response.status, 400);

  const body = await response.json();
  assert.match(body.error, /engine/i);
});

test('rejects an engine with a missing name', async () => {
  const response = await postRankings({
    domain: 'example.com',
    keywords: ['test'],
    engines: [{}],
  });

  assert.equal(response.status, 400);

  const body = await response.json();
  assert.match(body.error, /engine/i);
});

test('rejects an engine with an empty name', async () => {
  const response = await postRankings({
    domain: 'example.com',
    keywords: ['test'],
    engines: [{ name: ' ' }],
  });

  assert.equal(response.status, 400);

  const body = await response.json();
  assert.match(body.error, /engine/i);
});

test('rejects invalid engine params', async () => {
  const response = await postRankings({
    domain: 'example.com',
    keywords: ['test'],
    engines: [
      {
        name: 'google',
        params: 'invalid',
      },
    ],
  });

  assert.equal(response.status, 400);

  const body = await response.json();
  assert.match(body.error, /params/i);
});

test('returns a structured response for an unsupported engine', async () => {
  const response = await postRankings({
    domain: 'example.com',
    keywords: ['test keyword'],
    engines: [{ name: 'unsupported' }],
  });

  assert.equal(response.status, 200);

  const body = await response.json();

  assert.equal(body.length, 1);
  assert.equal(body[0].domain, 'example.com');
  assert.deepEqual(body[0].rankingResults, [['test keyword', null]]);
  assert.ok(body[0].errors);
  assert.match(body[0].errors['test keyword'], /not supported/i);
});

test('returns rankings for a successful request', async () => {
  const originalFetch = mockSerpApi({
    organic_results: [{ link: 'https://example.com/article' }],
  });

  try {
    const response = await postRankings({
      domain: 'https://example.com/blog',
      keywords: ['test keyword'],
      engines: [{ name: 'google' }],
    });

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.length, 1);
    assert.equal(body[0].domain, 'https://example.com/blog');
    assert.deepEqual(body[0].rankingResults, [['test keyword', 1]]);
    assert.equal(body[0].errors, undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('returns one result per engine and per keyword', async () => {
  const originalFetch = mockSerpApi({
    organic_results: [
      { link: 'https://another-site.com/page' },
      { link: 'https://example.com/article' },
    ],
  });

  try {
    const response = await postRankings({
      domain: 'example.com',
      keywords: ['first keyword', 'second keyword'],
      engines: [{ name: 'google' }, { name: 'bing' }],
    });

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.length, 2);
    assert.equal(body[0].engine.name, 'google');
    assert.equal(body[1].engine.name, 'bing');

    for (const result of body) {
      assert.deepEqual(result.rankingResults, [
        ['first keyword', 2],
        ['second keyword', 2],
      ]);
      assert.equal(result.errors, undefined);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('returns a null ranking and an error when SerpApi reports an error', async () => {
  const originalFetch = mockSerpApi({ error: 'Invalid API key' });

  try {
    const response = await postRankings({
      domain: 'example.com',
      keywords: ['test keyword'],
      engines: [{ name: 'google' }],
    });

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.length, 1);
    assert.deepEqual(body[0].rankingResults, [['test keyword', null]]);
    assert.ok(body[0].errors);
    assert.match(body[0].errors['test keyword'], /invalid api key/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('strips scheme, www and path from the domain for ranking', async () => {
  const originalFetch = mockSerpApi({
    organic_results: [{ link: 'https://example.com/article' }],
  });

  try {
    const response = await postRankings({
      domain: 'https://www.example.com/blog',
      keywords: ['test keyword'],
      engines: [{ name: 'google' }],
    });

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.length, 1);
    // The response echoes the domain as sent; ranking used the cleaned one.
    assert.equal(body[0].domain, 'https://www.example.com/blog');
    assert.deepEqual(body[0].rankingResults, [['test keyword', 1]]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
