
test('returns rankings for a successful request', async () => {
  const originalFetch = globalThis.fetch;

  // Mock only the external SerpApi request.
  globalThis.fetch = async (url) => {
    assert.match(String(url), /serpapi\.com/i);

    return {
      ok: true,
      status: 200,
      json: async () => ({
        organic_results: [
          { link: 'https://example.com/article' },
        ],
      }),
    };
  };

  try {
    // Use original fetch for the local Express API.
    const response = await originalFetch(`${baseUrl}/api/rankings`, {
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
    assert.equal(body[0].domain, 'https://example.com/blog');

    assert.deepEqual(body[0].rankingResults, [
      ['test keyword', 1],
    ]);

    assert.equal(body[0].errors, undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
