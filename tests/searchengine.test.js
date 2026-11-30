import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SERPAPI_API_KEY = 'test-serpapi-key';

const { default: getRanking, supportedEngines } =
  await import('../searchengine.js');

const originalFetch = globalThis.fetch;

function mockFetch(data, options = {}) {
  const requests = [];

  globalThis.fetch = async (url, init) => {
    requests.push({ url: String(url), init });

    return {
      ok: options.ok ?? true,
      status: options.status ?? 200,
      json: async () => data,
    };
  };

  return requests;
}

test.after(() => {
  globalThis.fetch = originalFetch;
});

test('exports the supported search engines', () => {
  assert.deepEqual(supportedEngines, [
    'google',
    'bing',
    'duckduckgo',
    'yahoo',
    'brave',
    'baidu',
  ]);
});

test('returns the correct ranking for an exact domain match', async () => {
  mockFetch({
    organic_results: [
      { link: 'https://another-site.com/page' },
      { link: 'https://example.com/article' },
    ],
  });

  const ranking = await getRanking(
    'test keyword',
    { name: 'google' },
    'example.com',
  );

  assert.equal(ranking, 2);
});

test('matches www and subdomains', async () => {
  mockFetch({
    organic_results: [
      { link: 'https://blog.example.com/article' },
    ],
  });

  const ranking = await getRanking(
    'test keyword',
    { name: 'google' },
    'www.example.com',
  );

  assert.equal(ranking, 1);
});

test('does not match a domain with a misleading suffix', async () => {
  mockFetch({
    organic_results: [
      { link: 'https://notexample.com/article' },
      { link: 'https://example.com/article' },
    ],
  });

  const ranking = await getRanking(
    'test keyword',
    { name: 'google' },
    'example.com',
  );

  assert.equal(ranking, 2);
});

test('returns zero when the domain is not ranked', async () => {
  mockFetch({
    organic_results: [
      { link: 'https://another-site.com/' },
    ],
  });

  const ranking = await getRanking(
    'test keyword',
    { name: 'google' },
    'example.com',
  );

  assert.equal(ranking, 0);
});

test('returns zero when SerpApi reports no results', async () => {
  mockFetch({
    error: "Google hasn't returned any results for this query.",
  });

  const ranking = await getRanking(
    'test keyword',
    { name: 'google' },
    'example.com',
  );

  assert.equal(ranking, 0);
});

test('throws when the search engine is unsupported', async () => {
  await assert.rejects(
    getRanking(
      'test keyword',
      { name: 'unknown-engine' },
      'example.com',
    ),
    /not supported/i,
  );
});

test('uses Yahoo parameter p instead of q', async () => {
  const requests = mockFetch({ organic_results: [] });

  await getRanking(
    'test keyword',
    { name: 'yahoo' },
    'example.com',
  );

  const url = new URL(requests[0].url);

  assert.equal(url.searchParams.get('engine'), 'yahoo');
  assert.equal(url.searchParams.get('p'), 'test keyword');
  assert.equal(url.searchParams.has('q'), false);
});

test('does not allow engine params to override the API key', async () => {
  const requests = mockFetch({ organic_results: [] });

  await getRanking(
    'test keyword',
    {
      name: 'google',
      params: {
        api_key: 'attacker-controlled-key',
        safe: 'true',
      },
    },
    'example.com',
  );

  const url = new URL(requests[0].url);

  assert.equal(
    url.searchParams.get('api_key'),
    'test-serpapi-key',
  );

  assert.equal(url.searchParams.get('safe'), 'true');
});
