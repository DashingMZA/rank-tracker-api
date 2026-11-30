# About
Rank tracker API. Track your website rankings across different search engines.

Interested in the step-by-step tutorial? Read this post: [How to build a Rank Tracker API](https://serpapi.com/blog/serp-tracking-api-create-a-whiltelabel-rank-tracker-app/)

## Tech
- NodeJS (Express)
- [SerpApi](https://serpapi.com/) - to check the SERP ranking (all engines go through SerpApi, so one API key is enough)
- Simple web UI (plain HTML, served by the same server)

Make sure to register at serpapi.com first to get your API Key.

## Supported Search engines

| Engine (`name`) | SerpApi engine | Positions checked |
| --- | --- | --- |
| `google` | `google_light` | First page (~10 results). See issue below |
| `bing` | `bing` | Up to 50th position (`count=50`) |
| `duckduckgo` | `duckduckgo` | Up to ~30th position |
| `yahoo` | `yahoo` | First page (~10 results). Uses `p` as the query param (handled for you) |
| `brave` | `brave` | First page, up to 20 results. More pages via `page` (0-5) |
| `baidu` | `baidu` | Up to 50th position (`rn=50`) |

Ranking `0` means the domain was not found in the SERP up to that max position.

Issue:
Google limits its results to 10 per page, so a domain ranking below that shows as `0`. Use the `start` param (e.g. `10` = page 2) to look deeper. The same idea applies to the other engines (see "Checking deeper pages").

## Run locally
```
pnpm install
```
- Add your SerpApi Key in .env
```
cp .env.example .env
```
- Run server `node index` or `nodemon index` or `pnpm dev`
- Open the UI at `http://localhost:3000`

The server reads the key from `.env` (via `dotenv`). If the key is missing it exits with an error message. Set `PORT` in `.env` to use a different port.

## Web UI

Open `http://localhost:3000` in your browser:

- Domain
- Keywords (one per line)
- Search engines (Google, Bing, DuckDuckGo, Yahoo, Brave, Baidu)
- Optional advanced params (JSON) that are sent to all selected engines

Press **Check rankings** to call the API and see a table per engine. Your last inputs are remembered in the browser.

## Mini docs

- Endpoint: POST -> `localhost:3000/api/rankings`
- Parameters:
  - domain (string): `https://`, `www.` and paths are stripped. Subdomains match too (`archive.org` matches `web.archive.org`)
  - keywords (array[string])
  - engines (array[{ name, params? }]): `name` is one of `google`, `bing`, `duckduckgo`, `yahoo`, `brave`, `baidu`

`Params` inside `engines` can be any parameter that is supported by SerpApi for that engine. Please refer to the SerpApi docs: [Google](https://serpapi.com/search-api), [Bing](https://serpapi.com/bing-search-api), [DuckDuckGo](https://serpapi.com/duckduckgo-search-api), [Yahoo](https://serpapi.com/yahoo-search-api), [Brave](https://serpapi.com/brave-search-api), [Baidu](https://serpapi.com/baidu-search-api).

Parameters an engine does not know are ignored by SerpApi, so a shared `params` object won't break other engines. But some params change what is returned (like `page`), so put those inside the one engine object that needs them.

## Response

```
[
  {
    "domain": "archive.org",
    "engine": { "name": "google" },
    "rankingResults": [
      ["internet archive", 1],
      ["digital library", 0],
      ["some keyword", null]
    ],
    "errors": { "some keyword": "Invalid API key" }
  }
]
```

- number: position in the results (`1` = first)
- `0`: domain not found
- `null`: that keyword failed (SerpApi or network error). The reason is in `errors`. The other keywords still return normally
- `errors` is only present when something failed

Invalid requests (missing `domain`, `keywords` or `engines`, unsupported engine, etc.) return `400` with `{ "error": "..." }`.

## Checking deeper pages

The returned position is relative to the page SerpApi returns, so with pagination params the position is inside that page.

| Engine | Pagination param |
| --- | --- |
| `google` | `start` (`0`, `10`, `20`...) |
| `bing` | `first` (`1`, `11`, `21`...) |
| `yahoo` | `b` (`1`, `11`, `21`...) |
| `brave` | `page` (`0` to `5`) |
| `baidu` | `pn` (`0`, `10`, `20`...), `rn` = results per page (max 50) |

## Example usage

Simple sample
```
{
  "domain": "archive.org",
  "keywords": ["internet archive"],
  "engines": [
    {
      "name": "google",
      "params": {
        "google_domain": "google.com",
        "gl": "es"
      }
    }
  ]
}
```

Multiple engines
```
{
  "domain": "archive.org",
  "keywords": ["internet archive", "archived digital library"],
  "engines": [
    {
      "name": "google",
      "params": {
        "google_domain": "google.com",
        "gl": "es"
      }
    },
    {
      "name": "Bing",
      "params": {
        "cc": "gb"
      }
    }
  ]
}
```

All engines
```
{
  "domain": "archive.org",
  "keywords": ["internet archive"],
  "engines": [
    { "name": "google" },
    { "name": "bing" },
    { "name": "duckduckgo" },
    { "name": "yahoo" },
    { "name": "brave", "params": { "country": "us" } },
    { "name": "baidu" }
  ]
}
```

cURL: No params sample
```
curl -X POST http://localhost:3000/api/rankings \
  -H 'Content-Type: application/json' \
  -d '{
    "keywords": ["internet archive"],
    "domain": "archive.org",
    "engines": [
      {
       "name": "google"
     }
    ]
  }'
```

cURL: Sample with params
```
curl -X POST http://localhost:3000/api/rankings \
  -H 'Content-Type: application/json' \
-d '{
    "keywords": ["internet archive", "digital library archived internet"],
    "domain": "archive.org",
    "engines": [
      {
        "name": "google",
        "params": {
            "google_domain": "google.co.id",
            "gl": "id"
        }
      }
    ]
  }'
```

cURL: Yahoo, Brave and Baidu
```
curl -X POST http://localhost:3000/api/rankings \
  -H 'Content-Type: application/json' \
  -d '{
    "keywords": ["internet archive"],
    "domain": "archive.org",
    "engines": [
      { "name": "yahoo" },
      { "name": "brave", "params": { "page": "1" } },
      { "name": "baidu" }
    ]
  }'
```

## Notes
- Baidu (and sometimes Yahoo) return redirect links instead of the real URL, so besides `link` the matcher also checks the displayed URL fields to find your domain.

## Now
- [X] Google ranking
- [X] Bing ranking
- [X] DuckDuckGo ranking
- [X] Yahoo ranking
- [X] Brave ranking
- [X] Baidu ranking
- [X] Better output
- [X] env file instead of manual export
- [X] Web UI

## Later
- [ ] Automatic pagination (check deeper than the first page in one request)
