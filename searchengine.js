import 'dotenv/config'; // loads .env BEFORE we read process.env

const SERPAPI_API_KEY = process.env.SERPAPI_API_KEY;

if (!SERPAPI_API_KEY || SERPAPI_API_KEY === 'YOUR_ACTUAL_API_KEY') {
  console.error('SERPAPI_API_KEY missing. Create .env file (copy .env.example) and add your SerpApi Key in .env.');
  process.exit(1);
}

// engine name -> SerpApi engine + default params
const ENGINES = {
  google: { engine: 'google_light' },
  bing: { engine: 'bing', count: '50' },
  duckduckgo: { engine: 'duckduckgo' },
};

export const supportedEngines = Object.keys(ENGINES);

// Compare hostnames so "archive.org" doesn't match "notarchive.org" or a URL path
function matchesDomain(link, domain) {
  try {
    const host = new URL(link).hostname.replace(/^www\./, '').toLowerCase();
    const d = domain.replace(/^www\./, '').toLowerCase();
    return host === d || host.endsWith(`.${d}`);
  } catch {
    return false;
  }
}

async function search(engineName, keyword, params, domain) {
  const { engine, ...defaults } = ENGINES[engineName];
  const query = new URLSearchParams({
    q: keyword,
    engine,
    ...defaults,
    ...(params || {}),
    api_key: SERPAPI_API_KEY, // last, so params can't override the key
  });

  const response = await fetch(`https://serpapi.com/search?${query}`);
  const data = await response.json();

  if (data.error) {
    // SerpApi says this when a query simply has no results -> not ranked
    if (/hasn't returned any results|no results/i.test(data.error)) return 0;
    throw new Error(data.error);
  }

  const organic = data.organic_results || [];
  const index = organic.findIndex(r => r.link && matchesDomain(r.link, domain));
  return index + 1; // 0 = not found
}

// Returns a number (0 = not found). Throws on API/network errors.
async function getRanking(keyword, engine, domain) {
  const engineName = engine.name.toLowerCase();

  if (!ENGINES[engineName]) {
    throw new Error(`Engine "${engineName}" is not supported. Use: ${supportedEngines.join(', ')}`);
  }

  return search(engineName, keyword, engine.params, domain);
}

export default getRanking;
