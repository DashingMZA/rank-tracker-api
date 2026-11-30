## What does this change?

<!-- A clear description of the change, and why it is needed. -->

## Which part of rank-tracker-api does it touch?

<!-- e.g. POST /api/rankings (index.js) / searchengine.js / an engine (google, bing, duckduckgo, yahoo, brave, baidu) / Web UI (public/index.html) / Tests / CI / Docs -->

## How was it tested?

<!-- e.g. `pnpm test` — 30/30 passing locally. For ranking changes, note which engine(s) and what the mocked SerpApi response was. -->

## Checklist

- [ ] `pnpm test` passes locally (no real SerpApi calls in tests — SerpApi is mocked, and the mock only intercepts `serpapi.com` URLs)
- [ ] No real SerpApi key, `.env` file, or other secret is committed
- [ ] New behaviour is covered by a test in `tests/api.test.js` or `tests/searchengine.test.js`, or I have explained why not
- [ ] README updated, if the API, an engine, or the Web UI changed
