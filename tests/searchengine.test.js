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

test('matches via displayed_link when link is a redirect', async () => {
  // Baidu (and sometimes Yahoo) return redirect links, so the matcher
  // also checks displayed_link / displayed_brand / source.
  mockFetch({
    organic_results: [
      { link: 'https://www.baidu.com/link?url=abc' },
      {
        link: 'https://www.baidu.com/link?url=def',
        displayed_link: 'https://example.com/article',
      },
    ],
  });

  const ranking = await getRanking(
    'test keyword',
    { name: 'baidu' },
    'example.com',
  );

  assert.equal(ranking, 2);
});

test('throws when SerpApi reports a real error', async () => {
  mockFetch({ error: 'Invalid API key' });

  await assert.rejects(
    getRanking('test keyword', { name: 'google' }, 'example.com'),
    /invalid api key/i,
  );
});

test('sends the engine defaults for Bing and Baidu', async () => {
  const bingRequests = mockFetch({ organic_results: [] });

  await getRanking('test keyword', { name: 'bing' }, 'example.com');

  const bingUrl = new URL(bingRequests[0].url);
  assert.equal(bingUrl.searchParams.get('engine'), 'bing');
  assert.equal(bingUrl.searchParams.get('count'), '50');

  const baiduRequests = mockFetch({ organic_results: [] });

  await getRanking('test keyword', { name: 'baidu' }, 'example.com');

  const baiduUrl = new URL(baiduRequests[0].url);
  assert.equal(baiduUrl.searchParams.get('engine'), 'baidu');
  assert.equal(baiduUrl.searchParams.get('rn'), '50');
});

test('treats the engine name as case-insensitive', async () => {
  mockFetch({
    organic_results: [{ link: 'https://example.com/article' }],
  });

  const ranking = await getRanking(
    'test keyword',
    { name: 'Google' },
    'example.com',
  );

  assert.equal(ranking, 1);
});
