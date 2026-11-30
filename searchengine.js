import 'dotenv/config'; // loads .env BEFORE we read process.env

const SERPAPI_API_KEY = process.env.SERPAPI_API_KEY;

if (!SERPAPI_API_KEY || SERPAPI_API_KEY === 'YOUR_ACTUAL_API_KEY') {
  console.error('SERPAPI_API_KEY is missing. Create a .env file (copy .env.example) and add your real key.');
  process.exit(1);
}

// engine name -> SerpApi engine, the name of its query parameter, and default params
const ENGINES = {
  google:     { engine: 'google_light', queryParam: 'q' },
  bing:       { engine: 'bing',         queryParam: 'q', defaults: { count: '50' } },
  duckduckgo: { engine: 'duckduckgo',   queryParam: 'q' },
  yahoo:      { engine: 'yahoo',        queryParam: 'p' },                          // Yahoo uses "p", not "q"
  brave:      { engine: 'brave',        queryParam: 'q' },                          // ~20 results per page
  baidu:      { engine: 'baidu',        queryParam: 'q', defaults: { rn: '50' } },  // rn = results per page (max 50)
};

export const supportedEngines = Object.keys(ENGINES);

// "https://www.Site.com/a/b", "baike.baidu.com/", "site.com › a › b" -> "site.com"
function hostOf(value) {
  if (typeof value !== 'string') return '';
  return value
    .trim()
    .replace(/^[a-z]+:\/\//i, '')
    .split(/[\/\s›?#]/)[0]
    .replace(/^www\./i, '')
    .toLowerCase();
}

function sameSite(host, domain) {
  const d = hostOf(domain);
  return !!host && !!d && (host === d || host.endsWith(`.${d}`));
}

// Baidu (and sometimes Yahoo) return redirect links like baidu.com/link?url=...,
// so besides "link" we also check the displayed URL fields.
function resultMatches(result, domain) {
  const candidates = [result.link, result.displayed_link, result.displayed_brand, result.source];
  return candidates.some(c => sameSite(hostOf(c), domain));
}

async function search(engineName, keyword, params, domain) {
  const { engine, queryParam, defaults } = ENGINES[engineName];
  const query = new URLSearchParams({
    engine,
    [queryParam]: keyword,
    ...(defaults || {}),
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
  const index = organic.findIndex(r => resultMatches(r, domain));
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
